import type { ActiveAccount } from '../lib/accounts.js';
import { isUniqueViolation, one, rows } from '../lib/db.js';
import { errText, log } from '../lib/logger.js';
import { supabase } from '../lib/supabase.js';
import type { AutomationRow, ContactRow } from '../types.js';

/** Case-insensitive keyword match per the rule's `match_type`. */
export function automationMatches(
  rule: Pick<AutomationRow, 'keywords' | 'match_type'>,
  text: string,
): boolean {
  const haystack = text.trim().toLowerCase();
  if (!haystack) return false;
  return rule.keywords.some((raw) => {
    const kw = raw.trim().toLowerCase();
    if (!kw) return false;
    switch (rule.match_type) {
      case 'exact':
        return haystack === kw;
      case 'starts_with':
        return haystack.startsWith(kw);
      case 'contains':
        return haystack.includes(kw);
    }
  });
}

export interface AutomationInput {
  workspaceId: string;
  account: ActiveAccount;
  contact: ContactRow;
  /** First inbound message ever received from this contact. */
  isFirstInbound: boolean;
  /** Text to match keywords against; null when the message has no keyword-eligible text. */
  text: string | null;
}

/**
 * Start a flow run for a contact. Skipped when the contact already has an active run for this
 * automation, or the automation last ran for them within `cooldown_hours`. The worker executes it.
 */
export async function startRun(automation: AutomationRow, workspaceId: string, contactId: string): Promise<boolean> {
  const latest = one<{ status: string; created_at: string }>(
    await supabase
      .from('automation_runs')
      .select('status, created_at')
      .eq('automation_id', automation.id)
      .eq('contact_id', contactId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    'latestAutomationRun',
  );
  if (latest) {
    if (latest.status === 'active') return false;
    const cooldownMs = automation.cooldown_hours * 3_600_000;
    if (cooldownMs > 0 && Date.now() - new Date(latest.created_at).getTime() < cooldownMs) return false;
  }
  const ins = await supabase.from('automation_runs').insert({
    workspace_id: workspaceId,
    automation_id: automation.id,
    contact_id: contactId,
    step_index: 0,
    status: 'active',
    next_run_at: new Date().toISOString(),
  });
  if (ins.error) {
    if (isUniqueViolation(ins.error)) return false; // raced with another active run
    throw new Error(`could not start automation run: ${ins.error.message}`);
  }
  return true;
}

/** Start at most one welcome automation and one keyword automation for an inbound message. */
export async function runAutomations(input: AutomationInput): Promise<void> {
  const list = rows<AutomationRow>(
    await supabase
      .from('automations')
      .select('*')
      .eq('workspace_id', input.workspaceId)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: true }),
    'listAutomations',
  );

  const welcome = input.isFirstInbound ? list.find((a) => a.trigger_type === 'welcome') : undefined;
  const keyword = input.text
    ? list.find((a) => a.trigger_type === 'keyword' && automationMatches(a, input.text as string))
    : undefined;

  for (const automation of [welcome, keyword]) {
    if (!automation) continue;
    try {
      await startRun(automation, input.workspaceId, input.contact.id);
    } catch (err) {
      log.warn('automation start failed', { automationId: automation.id, message: errText(err) });
    }
  }
}

/** Start every active `tag_added` automation watching this tag (call after a tag is added to a contact). */
export async function fireTagAdded(workspaceId: string, contactId: string, tagId: string): Promise<void> {
  const list = rows<AutomationRow>(
    await supabase
      .from('automations')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .eq('trigger_type', 'tag_added')
      .eq('trigger_tag_id', tagId),
    'listTagAutomations',
  );
  for (const automation of list) {
    try {
      await startRun(automation, workspaceId, contactId);
    } catch (err) {
      log.warn('automation start failed', { automationId: automation.id, message: errText(err) });
    }
  }
}
