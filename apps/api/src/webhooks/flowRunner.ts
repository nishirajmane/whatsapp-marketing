/**
 * Executes due automation runs (called from the worker tick). Every flow, whatever its trigger,
 * goes through here: the trigger only inserts an `automation_runs` row.
 */
import { getAccount, type ActiveAccount } from '../lib/accounts.js';
import { isUniqueViolation, one, rows } from '../lib/db.js';
import { HttpError } from '../lib/errors.js';
import { errText, log } from '../lib/logger.js';
import { buildTemplateOutbound, describeSendError, sendAndPersist } from '../lib/messaging.js';
import { assertCanSend } from '../lib/plan.js';
import { supabase } from '../lib/supabase.js';
import { TemplateParamError } from '../lib/templateParams.js';
import { CONTACT_COLUMNS, type AutomationRow, type ContactRow, type TemplateRow } from '../types.js';
import { fireTagAdded } from './automations.js';
import { businessHoursSchema, canSendFreeText, nextBusinessWindowStart, stepsSchema, type FlowStep } from './flow.js';

const BATCH = 50;

export interface RunRow {
  id: string;
  workspace_id: string;
  automation_id: string;
  contact_id: string;
  step_index: number;
}

class RunFailure extends Error {}

interface TickCache {
  automations: Map<string, AutomationRow | null>;
  timezones: Map<string, string | null>;
  accounts: Map<string, ActiveAccount | null>;
}

async function patchRun(id: string, patch: Record<string, unknown>): Promise<void> {
  const res = await supabase
    .from('automation_runs')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'active'); // never resurrect a run cancelled meanwhile (opt-out)
  if (res.error) throw new Error(`update run: ${res.error.message}`);
}

const finish = (id: string, status: 'completed' | 'cancelled' | 'failed', lastError?: string) =>
  patchRun(id, { status, ...(lastError ? { last_error: lastError } : {}) });

/** Process runs whose time has come. Returns how many were selected (BATCH means more may wait). */
export async function processDueRuns(): Promise<number> {
  const due = rows<RunRow>(
    await supabase
      .from('automation_runs')
      .select('id, workspace_id, automation_id, contact_id, step_index')
      .eq('status', 'active')
      .lte('next_run_at', new Date().toISOString())
      .order('next_run_at', { ascending: true })
      .limit(BATCH),
    'dueAutomationRuns',
  );
  if (due.length === 0) return 0;

  const cache: TickCache = { automations: new Map(), timezones: new Map(), accounts: new Map() };
  for (const run of due) {
    try {
      await processRun(run, cache);
    } catch (err) {
      if (err instanceof RunFailure) {
        await finish(run.id, 'failed', err.message).catch(() => undefined);
        log.info('automation run failed', { runId: run.id, reason: err.message });
      } else {
        // Transient problem (DB/network): retry this run in a minute instead of failing it.
        log.warn('automation run errored', { runId: run.id, message: errText(err) });
        await patchRun(run.id, { next_run_at: new Date(Date.now() + 60_000).toISOString() }).catch(() => undefined);
      }
    }
  }
  return due.length;
}

async function loadAutomation(id: string, cache: TickCache): Promise<AutomationRow | null> {
  if (cache.automations.has(id)) return cache.automations.get(id) ?? null;
  const a = one<AutomationRow>(await supabase.from('automations').select('*').eq('id', id).maybeSingle(), 'findAutomation');
  cache.automations.set(id, a);
  return a;
}

async function loadTimezone(workspaceId: string, cache: TickCache): Promise<string | null> {
  if (cache.timezones.has(workspaceId)) return cache.timezones.get(workspaceId) ?? null;
  const ws = one<{ timezone: string | null }>(
    await supabase.from('workspaces').select('timezone').eq('id', workspaceId).maybeSingle(),
    'findWorkspaceTimezone',
  );
  cache.timezones.set(workspaceId, ws?.timezone ?? null);
  return ws?.timezone ?? null;
}

async function processRun(run: RunRow, cache: TickCache): Promise<void> {
  const automation = await loadAutomation(run.automation_id, cache);
  if (!automation || !automation.is_active) return finish(run.id, 'cancelled', 'automation_inactive');

  const contact = one<ContactRow>(
    await supabase.from('contacts').select(CONTACT_COLUMNS).eq('id', run.contact_id).maybeSingle(),
    'findRunContact',
  );
  if (!contact || contact.opt_in_status === 'opted_out') return finish(run.id, 'cancelled', 'contact_unavailable');

  const parsed = stepsSchema.safeParse(automation.steps);
  if (!parsed.success) throw new RunFailure('invalid_steps');
  const steps = parsed.data;
  const hours = automation.business_hours ? businessHoursSchema.safeParse(automation.business_hours) : null;

  if (!cache.accounts.has(run.workspace_id)) cache.accounts.set(run.workspace_id, await getAccount(run.workspace_id));
  const account = cache.accounts.get(run.workspace_id) ?? null;

  let i = run.step_index;
  while (i < steps.length) {
    const step = steps[i] as FlowStep;
    const sends = step.type === 'text' || step.type === 'template';

    if (sends && hours?.success) {
      const tz = await loadTimezone(run.workspace_id, cache);
      const open = nextBusinessWindowStart(new Date(), tz, hours.data);
      if (open.getTime() > Date.now()) {
        return patchRun(run.id, { next_run_at: open.toISOString() });
      }
    }

    if (i === 0) {
      automation.run_count += 1;
      await supabase
        .from('automations')
        .update({ run_count: automation.run_count, last_run_at: new Date().toISOString() })
        .eq('id', automation.id);
    }

    switch (step.type) {
      case 'text':
        if (!canSendFreeText(contact.last_inbound_at)) throw new RunFailure('window_closed');
        await deliver(account, run, contact, { type: 'text', text: step.text });
        break;
      case 'template': {
        const template = one<TemplateRow>(
          await supabase.from('templates').select('*').eq('id', step.template_id).eq('workspace_id', run.workspace_id).maybeSingle(),
          'findStepTemplate',
        );
        if (!template || template.status !== 'APPROVED') throw new RunFailure('template_unavailable');
        let outbound;
        try {
          outbound = buildTemplateOutbound(template, step.variables, contact);
        } catch (err) {
          if (err instanceof TemplateParamError) throw new RunFailure('invalid_variables');
          throw err;
        }
        await deliver(account, run, contact, outbound);
        break;
      }
      case 'tag':
        await applyTag(run, contact.id, step.tag_id, step.op);
        break;
      case 'wait': {
        i += 1;
        if (i >= steps.length) break; // trailing wait: nothing left to do
        log.info('automation step', { runId: run.id, step: i - 1, type: 'wait' });
        return patchRun(run.id, {
          step_index: i,
          next_run_at: new Date(Date.now() + step.minutes * 60_000).toISOString(),
        });
      }
      case 'stop':
        log.info('automation step', { runId: run.id, step: i, type: 'stop' });
        return finish(run.id, 'completed');
    }

    if (step.type !== 'wait') log.info('automation step', { runId: run.id, step: i, type: step.type });
    i += 1;
    if (i < steps.length) await patchRun(run.id, { step_index: i });
  }
  return finish(run.id, 'completed');
}

async function deliver(
  account: ActiveAccount | null,
  run: RunRow,
  contact: ContactRow,
  outbound: Parameters<typeof sendAndPersist>[2],
): Promise<void> {
  if (!account) throw new RunFailure('no_account');
  try {
    // Counts toward the trial message limit; deliberately not tied to the campaign daily quota.
    await assertCanSend(run.workspace_id);
    await sendAndPersist(account, { workspaceId: run.workspace_id, contactId: contact.id, phone: contact.phone }, outbound, {
      sentBy: null,
    });
  } catch (err) {
    if (err instanceof HttpError && err.code === 'PLAN_LIMIT_MESSAGES') throw new RunFailure('plan_limit');
    if (err instanceof HttpError) throw err; // DB trouble: transient
    throw new RunFailure(describeSendError(err).message.slice(0, 300));
  }
}

async function applyTag(run: RunRow, contactId: string, tagId: string, op: 'add' | 'remove'): Promise<void> {
  const tag = one<{ id: string }>(
    await supabase.from('tags').select('id').eq('id', tagId).eq('workspace_id', run.workspace_id).maybeSingle(),
    'findStepTag',
  );
  if (!tag) throw new RunFailure('tag_missing');

  if (op === 'remove') {
    const res = await supabase.from('contact_tags').delete().eq('contact_id', contactId).eq('tag_id', tagId);
    if (res.error) throw new Error(`remove tag: ${res.error.message}`);
    return;
  }
  const ins = await supabase.from('contact_tags').insert({ contact_id: contactId, tag_id: tagId, workspace_id: run.workspace_id });
  if (ins.error) {
    if (isUniqueViolation(ins.error)) return; // already tagged: not a new "tag added" event
    throw new Error(`add tag: ${ins.error.message}`);
  }
  await fireTagAdded(run.workspace_id, contactId, tagId).catch((err) =>
    log.warn('tag_added trigger failed', { runId: run.id, message: errText(err) }),
  );
}
