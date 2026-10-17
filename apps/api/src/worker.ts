/**
 * Campaign dispatcher. A single in-process loop (no overlapping ticks) that:
 *   1. activates due scheduled campaigns
 *   2. recovers recipients stuck in 'sending'
 *   3. claims queued recipients and sends them (concurrency + global rate limit)
 *   4. completes campaigns that have nothing left to send
 */
import { getAccount, markAccountError, type ActiveAccount } from './lib/accounts.js';
import { rows } from './lib/db.js';
import { errText, log } from './lib/logger.js';
import { buildTemplateOutbound, describeSendError, persistOutbound, sendToMeta, type Outbound } from './lib/messaging.js';
import { MetaError } from './lib/meta.js';
import { localDate } from './lib/pacing.js';
import { clampToRemaining, getPlanUsage, remainingMessages } from './lib/plan.js';
import { supabase } from './lib/supabase.js';
import { TemplateParamError } from './lib/templateParams.js';
import { processDueRuns } from './webhooks/flowRunner.js';
import { CONTACT_COLUMNS, type CampaignRow, type ContactRow, type RecipientRow } from './types.js';

const TICK_MS = 3_000;
const CLAIM_BATCH = 40;
const CONCURRENCY = 8;
const MAX_PER_SECOND = 20;
const STUCK_AFTER_MS = 5 * 60_000;
const MAX_ATTEMPTS = 3;
const RATE_LIMIT_PAUSE_MS = 10_000;

const RETRYABLE_CODES = new Set([130429, 131056, 131000, 80007]);
const RATE_LIMIT_CODES = new Set([130429, 131056, 80007]);
const AUTH_CODES = new Set([190, 10, 200]);

export type SendFailureKind = 'auth' | 'retry' | 'fatal';

export function classifySendError(err: unknown): SendFailureKind {
  if (!(err instanceof MetaError)) return 'retry';
  if (err.code !== null && AUTH_CODES.has(err.code)) return 'auth';
  if (err.isNetworkError || err.httpStatus >= 500 || err.httpStatus === 429) return 'retry';
  if (err.code !== null && RETRYABLE_CODES.has(err.code)) return 'retry';
  return 'fatal';
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Evenly spaces sends so the whole process stays under MAX_PER_SECOND. */
class Throttle {
  private nextSlot = 0;
  async wait(): Promise<void> {
    const now = Date.now();
    const slot = Math.max(now, this.nextSlot);
    this.nextSlot = slot + 1000 / MAX_PER_SECOND;
    if (slot > now) await sleep(slot - now);
  }
  pause(ms: number): void {
    this.nextSlot = Math.max(this.nextSlot, Date.now() + ms);
  }
}

async function runPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  const lane = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
      try {
        await fn(item);
      } catch (err) {
        log.error('worker task failed', { message: errText(err) });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
}

interface CampaignContext {
  campaign: CampaignRow;
  account: ActiveAccount;
  contacts: Map<string, ContactRow>;
  aborted: boolean;
}

export class CampaignWorker {
  lastTickAt: string | null = null;

  private running = false;
  private loopDone: Promise<void> = Promise.resolve();
  private wake: (() => void) | null = null;
  private kicked = false;
  private readonly throttle = new Throttle();
  private readonly lastLogged = new Map<string, number>();

  start(): void {
    if (this.running) return;
    this.running = true;
    this.loopDone = this.loop();
    log.info('campaign worker started');
  }

  async stop(timeoutMs = 15_000): Promise<void> {
    this.running = false;
    this.wake?.();
    await Promise.race([this.loopDone, sleep(timeoutMs)]);
  }

  /** Run a tick as soon as possible (idempotent; safe to call from anywhere). */
  kick(): void {
    this.kicked = true;
    this.wake?.();
  }

  // ───────────────────────── loop ─────────────────────────

  private async loop(): Promise<void> {
    while (this.running) {
      let busy = false;
      this.kicked = false;
      try {
        busy = await this.tick();
      } catch (err) {
        this.logThrottled('tick', 'worker tick failed', errText(err));
      }
      this.lastTickAt = new Date().toISOString();
      if (!this.running) break;
      if (busy || this.kicked) continue;
      await this.sleepUntilKicked();
    }
  }

  private sleepUntilKicked(): Promise<void> {
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.wake = null;
        resolve();
      };
      const timer = setTimeout(done, TICK_MS);
      this.wake = done;
    });
  }

  /** Log an error at most once a minute per key so an outage doesn't flood the logs. */
  private logThrottled(key: string, message: string, detail: string): void {
    const last = this.lastLogged.get(key) ?? 0;
    if (Date.now() - last < 60_000) return;
    this.lastLogged.set(key, Date.now());
    log.error(message, { detail });
  }

  private async step<T>(name: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      this.logThrottled(name, `worker step failed: ${name}`, errText(err));
      return fallback;
    }
  }

  /** Returns true when a full batch was processed (more work is probably waiting). */
  private async tick(): Promise<boolean> {
    await this.step('activateScheduled', () => this.activateScheduled(), undefined);
    await this.step('recoverStuck', () => this.recoverStuck(), undefined);
    const claimed = await this.step('dispatch', () => this.dispatch(), 0);
    await this.step('completeFinished', () => this.completeFinished(), undefined);
    const flowRuns = await this.step('automationRuns', () => processDueRuns(), 0);
    return claimed >= CLAIM_BATCH || flowRuns >= 50;
  }

  // ───────────────────────── steps ─────────────────────────

  private async activateScheduled(): Promise<void> {
    const now = new Date().toISOString();
    const activated = rows<{ id: string }>(
      await supabase
        .from('campaigns')
        .update({ status: 'sending', started_at: now })
        .eq('status', 'scheduled')
        .lte('scheduled_at', now)
        .select('id'),
      'activateScheduled',
    );
    if (activated.length > 0) log.info('activated scheduled campaigns', { count: activated.length });
  }

  private async recoverStuck(): Promise<void> {
    const cutoff = new Date(Date.now() - STUCK_AFTER_MS).toISOString();
    const recovered = rows<{ id: string }>(
      await supabase
        .from('campaign_recipients')
        .update({ status: 'queued' })
        .eq('status', 'sending')
        .lt('claimed_at', cutoff)
        .select('id'),
      'recoverStuck',
    );
    if (recovered.length > 0) log.warn('recovered stuck recipients', { count: recovered.length });
  }

  private async dispatch(): Promise<number> {
    const sending = rows<{ workspace_id: string }>(
      await supabase.from('campaigns').select('workspace_id').eq('status', 'sending').limit(500),
      'listSendingWorkspaces',
    );
    const workspaces = [...new Set(sending.map((c) => c.workspace_id))];

    const tasks: Array<() => Promise<void>> = [];
    let total = 0;
    for (const workspaceId of workspaces) {
      total += await this.claimForWorkspace(workspaceId, tasks);
    }
    if (tasks.length === 0) return total;

    const results = { sent: 0 };
    await runPool(tasks, CONCURRENCY, async (task) => {
      await task();
      results.sent += 1;
    });
    log.info('dispatched campaign messages', { workspaces: workspaces.length, attempted: results.sent });
    return total;
  }

  /** Reserve daily quota, claim that many recipients and queue their send tasks. Returns the number claimed. */
  private async claimForWorkspace(workspaceId: string, tasks: Array<() => Promise<void>>): Promise<number> {
    const granted = Number(
      (await supabase.rpc('reserve_daily_sends', { p_workspace: workspaceId, p_want: CLAIM_BATCH })).data ?? 0,
    );
    if (!Number.isFinite(granted) || granted <= 0) return 0;

    let claimed: RecipientRow[];
    try {
      claimed = rows<RecipientRow>(
        await supabase.rpc('claim_campaign_recipients', { p_limit: granted, p_workspace: workspaceId }),
        'claimRecipients',
      );
    } catch (err) {
      await this.refundQuota(workspaceId, granted);
      throw err;
    }
    let unused = granted - claimed.length; // frequency-capped or nothing queued
    if (claimed.length === 0) {
      await this.refundQuota(workspaceId, unused);
      return 0;
    }

    const byCampaign = new Map<string, RecipientRow[]>();
    for (const r of claimed) {
      const list = byCampaign.get(r.campaign_id) ?? [];
      list.push(r);
      byCampaign.set(r.campaign_id, list);
    }

    let planLeft: number | null | undefined; // messages the plan still allows this tick
    for (const [campaignId, recipients] of byCampaign) {
      const ctx = await this.loadContext(campaignId, recipients);
      if (!ctx) {
        unused += recipients.length;
        continue;
      }
      if (planLeft === undefined) {
        planLeft = await getPlanUsage(workspaceId, { fresh: true })
          .then(remainingMessages)
          .catch(() => null); // fail open: never strand a campaign on a transient usage lookup
      }
      const allowed = clampToRemaining(recipients.length, planLeft);
      if (planLeft !== null) planLeft -= allowed;
      const toSend = recipients.slice(0, allowed);
      const over = recipients.slice(allowed);
      if (over.length > 0) {
        await this.skipForPlanLimit(campaignId, over.map((r) => r.id));
        unused += over.length;
      }
      for (const r of toSend) tasks.push(() => this.sendOne(ctx, r));
    }
    await this.refundQuota(workspaceId, unused);
    return claimed.length;
  }

  /** Give back reserved-but-unused quota (optimistic update; best effort). */
  private async refundQuota(workspaceId: string, count: number): Promise<void> {
    if (count <= 0) return;
    try {
      const ws = await supabase.from('workspaces').select('timezone').eq('id', workspaceId).maybeSingle();
      const day = localDate((ws.data as { timezone: string | null } | null)?.timezone);
      for (let i = 0; i < 3; i++) {
        const cur = await supabase
          .from('daily_sends')
          .select('sent')
          .eq('workspace_id', workspaceId)
          .eq('day', day)
          .maybeSingle();
        const sent = (cur.data as { sent: number } | null)?.sent;
        if (sent === undefined) return;
        const res = await supabase
          .from('daily_sends')
          .update({ sent: Math.max(0, sent - count) })
          .eq('workspace_id', workspaceId)
          .eq('day', day)
          .eq('sent', sent)
          .select('sent');
        if (!res.error && (res.data?.length ?? 0) > 0) return;
      }
    } catch (err) {
      this.logThrottled('refund', 'quota refund failed', errText(err));
    }
  }

  private async completeFinished(): Promise<void> {
    const sending = rows<{ id: string }>(
      await supabase.from('campaigns').select('id').eq('status', 'sending').limit(100),
      'listSendingCampaigns',
    );
    for (const { id } of sending) {
      const pending = await supabase
        .from('campaign_recipients')
        .select('id', { count: 'exact', head: true })
        .eq('campaign_id', id)
        .in('status', ['queued', 'sending']);
      if (pending.error || pending.count !== 0) continue;

      const done = await supabase
        .from('campaigns')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', id)
        .eq('status', 'sending');
      if (!done.error) log.info('campaign completed', { campaignId: id });
    }
  }

  // ───────────────────────── sending ─────────────────────────

  /** Load everything needed to send a campaign's claimed recipients, or release them if impossible. */
  private async loadContext(campaignId: string, recipients: RecipientRow[]): Promise<CampaignContext | null> {
    const ids = recipients.map((r) => r.id);

    const campaignRes = await supabase.from('campaigns').select('*').eq('id', campaignId).maybeSingle();
    const campaign = (campaignRes.data as CampaignRow | null) ?? null;

    if (campaignRes.error) {
      // Transient DB problem: put them back so a later tick retries.
      await this.release(ids, 'queued');
      return null;
    }
    if (!campaign || campaign.status !== 'sending') {
      await this.release(ids, 'skipped'); // cancelled/removed while claimed
      return null;
    }

    const account = await getAccount(campaign.workspace_id).catch(() => null);
    if (!campaign.template_snapshot || !account || account.status === 'disconnected') {
      const reason = !campaign.template_snapshot ? 'Campaign has no template snapshot' : 'WhatsApp account is not connected';
      await this.release(ids, 'skipped');
      await this.failCampaign(campaign, reason);
      return null;
    }

    const contactRes = await supabase
      .from('contacts')
      .select(CONTACT_COLUMNS)
      .in('id', recipients.map((r) => r.contact_id));
    if (contactRes.error) {
      await this.release(ids, 'queued');
      return null;
    }
    const contacts = new Map((contactRes.data as ContactRow[]).map((c) => [c.id, c]));
    return { campaign, account, contacts, aborted: false };
  }

  /** Trial limit reached: skip this recipient batch and everything still queued for the campaign. */
  private async skipForPlanLimit(campaignId: string, claimedIds: string[]): Promise<void> {
    const patch = { status: 'skipped', error_code: 'PLAN_LIMIT', error_message: 'Trial message limit reached' };
    await supabase.from('campaign_recipients').update(patch).in('id', claimedIds).eq('status', 'sending');
    await supabase.from('campaign_recipients').update(patch).eq('campaign_id', campaignId).eq('status', 'queued');
    log.warn('trial message limit reached; skipped recipients', { campaignId });
  }

  private async release(ids: string[], status: 'queued' | 'skipped'): Promise<void> {
    await supabase.from('campaign_recipients').update({ status }).in('id', ids).eq('status', 'sending');
  }

  private async setRecipient(id: string, patch: Record<string, unknown>): Promise<void> {
    const res = await supabase.from('campaign_recipients').update(patch).eq('id', id).eq('status', 'sending');
    if (res.error) log.error('recipient update failed', { recipientId: id, message: res.error.message });
  }

  private async sendOne(ctx: CampaignContext, r: RecipientRow): Promise<void> {
    const { campaign, account } = ctx;
    const snapshot = campaign.template_snapshot;
    if (!snapshot) return;

    if (ctx.aborted) return this.setRecipient(r.id, { status: 'skipped' });

    const contact = ctx.contacts.get(r.contact_id);
    if (!contact || contact.opt_in_status === 'opted_out') {
      return this.setRecipient(r.id, {
        status: 'skipped',
        error_message: contact ? 'Contact opted out' : 'Contact no longer exists',
      });
    }

    let outbound: Outbound;
    try {
      outbound = buildTemplateOutbound(snapshot, campaign.variables, contact);
    } catch (err) {
      if (!(err instanceof TemplateParamError)) throw err;
      return this.setRecipient(r.id, {
        status: 'failed',
        error_code: 'INVALID_VARIABLES',
        error_message: err.message,
        failed_at: new Date().toISOString(),
      });
    }

    await this.throttle.wait();

    let waMessageId: string;
    try {
      waMessageId = await sendToMeta(account, r.phone, outbound);
    } catch (err) {
      return this.handleSendError(ctx, r, outbound, err);
    }

    // A fast delivery webhook may already have advanced the recipient; only claim 'sending' -> 'sent'.
    const advanced = rows<{ id: string }>(
      await supabase
        .from('campaign_recipients')
        .update({ status: 'sent', wa_message_id: waMessageId, sent_at: new Date().toISOString() })
        .eq('id', r.id)
        .eq('status', 'sending')
        .select('id'),
      'markRecipientSent',
    );
    let messageStatus: 'sent' | 'delivered' | 'read' = 'sent';
    if (advanced.length === 0) {
      const current = await supabase
        .from('campaign_recipients')
        .update({ wa_message_id: waMessageId })
        .eq('id', r.id)
        .is('wa_message_id', null)
        .select('status')
        .maybeSingle();
      const status = (current.data as { status: string } | null)?.status;
      if (status === 'delivered' || status === 'read') messageStatus = status;
    }

    try {
      await persistOutbound({
        target: { workspaceId: campaign.workspace_id, contactId: contact.id, phone: r.phone },
        outbound,
        status: messageStatus,
        waMessageId,
        campaignId: campaign.id,
        sentBy: null,
      });
    } catch (err) {
      log.error('failed to store campaign message', { campaignId: campaign.id, message: errText(err) });
    }
  }

  private async handleSendError(ctx: CampaignContext, r: RecipientRow, outbound: Outbound, err: unknown): Promise<void> {
    const { campaign } = ctx;
    const info = describeSendError(err);
    const kind = classifySendError(err);

    if (err instanceof MetaError && err.code !== null && RATE_LIMIT_CODES.has(err.code)) {
      this.throttle.pause(RATE_LIMIT_PAUSE_MS);
    }

    if (kind === 'retry' && r.attempts < MAX_ATTEMPTS) {
      return this.setRecipient(r.id, { status: 'queued', error_code: info.code, error_message: info.message });
    }

    await this.setRecipient(r.id, {
      status: 'failed',
      error_code: info.code ?? 'SEND_FAILED',
      error_message: info.message,
      failed_at: new Date().toISOString(),
    });

    if (kind === 'auth') {
      ctx.aborted = true;
      await markAccountError(campaign.workspace_id, info.message);
      await this.failCampaign(campaign, info.message);
      return;
    }

    try {
      await persistOutbound({
        target: { workspaceId: campaign.workspace_id, contactId: r.contact_id, phone: r.phone },
        outbound,
        status: 'failed',
        error: info,
        campaignId: campaign.id,
        sentBy: null,
      });
    } catch (persistErr) {
      log.error('failed to store failed campaign message', { message: errText(persistErr) });
    }
  }

  /** Stop a campaign that cannot continue (bad credentials, disconnected account, ...). */
  private async failCampaign(campaign: CampaignRow, reason: string): Promise<void> {
    log.error('campaign failed', { campaignId: campaign.id, reason });
    await supabase
      .from('campaigns')
      .update({ status: 'failed', completed_at: new Date().toISOString() })
      .eq('id', campaign.id)
      .eq('status', 'sending');
    await supabase
      .from('campaign_recipients')
      .update({ status: 'skipped', error_message: reason.slice(0, 500) })
      .eq('campaign_id', campaign.id)
      .eq('status', 'queued');
  }
}

export const worker = new CampaignWorker();
