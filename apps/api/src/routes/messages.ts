import { Hono } from 'hono';
import { z } from 'zod';
import { requireAccount } from '../lib/accounts.js';
import { one } from '../lib/db.js';
import { HttpError, notFound } from '../lib/errors.js';
import { assertCanSend } from '../lib/plan.js';
import { buildTemplateOutbound, isWindowOpen, sendAndPersist } from '../lib/messaging.js';
import { supabase } from '../lib/supabase.js';
import { TemplateParamError, variableMappingSchema } from '../lib/templateParams.js';
import { parseBody } from '../lib/validate.js';
import type { AppEnv } from '../middleware/auth.js';
import { CONTACT_COLUMNS, type ContactRow, type TemplateRow } from '../types.js';

export const messageRoutes = new Hono<AppEnv>();

const sendSchema = z.discriminatedUnion('type', [
  z.object({ contactId: z.string().uuid(), type: z.literal('text'), text: z.string().trim().min(1).max(4096) }),
  z.object({
    contactId: z.string().uuid(),
    type: z.literal('template'),
    templateId: z.string().uuid(),
    variables: variableMappingSchema.default({}),
  }),
]);

messageRoutes.post('/send', async (c) => {
  const workspaceId = c.get('workspaceId');
  const userId = c.get('userId');
  const body = await parseBody(c, sendSchema);

  const contact = one<ContactRow>(
    await supabase
      .from('contacts')
      .select(CONTACT_COLUMNS)
      .eq('id', body.contactId)
      .eq('workspace_id', workspaceId)
      .maybeSingle(),
    'findContact',
  );
  if (!contact) throw notFound('Contact');

  const account = await requireAccount(workspaceId);
  await assertCanSend(workspaceId, 1);
  const target = { workspaceId, contactId: contact.id, phone: contact.phone };

  if (body.type === 'text') {
    if (!isWindowOpen(contact.last_inbound_at)) {
      throw new HttpError(
        409,
        'WINDOW_CLOSED',
        'The 24-hour customer service window is closed. Send an approved template instead.',
      );
    }
    const message = await sendAndPersist(account, target, { type: 'text', text: body.text }, { sentBy: userId });
    return c.json({ message });
  }

  const template = one<TemplateRow>(
    await supabase.from('templates').select('*').eq('id', body.templateId).eq('workspace_id', workspaceId).maybeSingle(),
    'findTemplate',
  );
  if (!template) throw notFound('Template');
  if (template.status !== 'APPROVED') {
    throw new HttpError(400, 'TEMPLATE_NOT_APPROVED', `Template is ${template.status}; only APPROVED templates can be sent`);
  }
  if (contact.opt_in_status === 'opted_out') {
    throw new HttpError(409, 'OPTED_OUT', 'This contact has opted out of messages');
  }

  let outbound;
  try {
    outbound = buildTemplateOutbound(template, body.variables, contact);
  } catch (err) {
    if (err instanceof TemplateParamError) throw new HttpError(400, err.code ?? 'INVALID_VARIABLES', err.message);
    throw err;
  }

  const message = await sendAndPersist(account, target, outbound, { sentBy: userId });
  return c.json({ message });
});
