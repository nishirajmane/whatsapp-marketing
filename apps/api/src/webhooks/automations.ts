import type { ActiveAccount } from '../lib/accounts.js';
import { one, rows } from '../lib/db.js';
import { errText, log } from '../lib/logger.js';
import { buildTemplateOutbound, sendAndPersist, type MessageTarget, type Outbound } from '../lib/messaging.js';
import { supabase } from '../lib/supabase.js';
import type { AutomationRow, ContactRow, TemplateRow } from '../types.js';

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

/** Fire at most one welcome automation and one keyword automation for an inbound message. */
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
      await execute(automation, input);
    } catch (err) {
      log.warn('automation failed', { automationId: automation.id, message: errText(err) });
    }
  }
}

async function execute(automation: AutomationRow, input: AutomationInput): Promise<void> {
  const { workspaceId, account, contact } = input;
  const target: MessageTarget = { workspaceId, contactId: contact.id, phone: contact.phone };

  let outbound: Outbound;
  if (automation.response_type === 'template') {
    if (!automation.template_id) return;
    const template = one<TemplateRow>(
      await supabase
        .from('templates')
        .select('*')
        .eq('id', automation.template_id)
        .eq('workspace_id', workspaceId)
        .maybeSingle(),
      'findAutomationTemplate',
    );
    if (!template || template.status !== 'APPROVED') {
      log.warn('automation template unavailable', { automationId: automation.id });
      return;
    }
    outbound = buildTemplateOutbound(template, automation.template_variables, contact);
  } else {
    const text = automation.response_text?.trim();
    if (!text) return;
    outbound = { type: 'text', text };
  }

  await sendAndPersist(account, target, outbound, { sentBy: null });

  await supabase
    .from('automations')
    .update({ run_count: automation.run_count + 1, last_run_at: new Date().toISOString() })
    .eq('id', automation.id);
}
