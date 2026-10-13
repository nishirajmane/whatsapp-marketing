/** Pure helpers for turning a raw inbound WhatsApp message into a type + display body. */

interface Media {
  id?: string;
  caption?: string;
  filename?: string;
}

export interface InboundMessage {
  id: string;
  from: string;
  timestamp: string;
  type: string;
  text?: { body?: string };
  image?: Media;
  video?: Media;
  document?: Media;
  audio?: Media;
  sticker?: Media;
  location?: { latitude?: number; longitude?: number; name?: string; address?: string };
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string };
    nfm_reply?: { name?: string; body?: string; response_json?: string };
  };
  reaction?: { emoji?: string; message_id?: string };
  contacts?: Array<{ name?: { formatted_name?: string } }>;
}

export interface MessageContent {
  type: string;
  body: string | null;
}

const clean = (v: string | undefined | null): string | null => {
  const t = v?.trim();
  return t ? t : null;
};

export function extractContent(msg: InboundMessage): MessageContent {
  const type = msg.type || 'unsupported';
  switch (type) {
    case 'text':
      return { type, body: clean(msg.text?.body) };
    case 'image':
    case 'video':
    case 'document':
    case 'audio':
    case 'sticker':
      return { type, body: clean(msg[type]?.caption) };
    case 'location': {
      const l = msg.location;
      const place = [clean(l?.name), clean(l?.address)].filter(Boolean).join(', ');
      const coords = l?.latitude !== undefined && l?.longitude !== undefined ? `${l.latitude},${l.longitude}` : null;
      return { type, body: [place, coords].filter(Boolean).join(' ') || null };
    }
    case 'button':
      return { type, body: clean(msg.button?.text) };
    case 'interactive': {
      const i = msg.interactive;
      const body =
        clean(i?.button_reply?.title) ??
        clean(i?.list_reply?.title) ??
        (i?.nfm_reply ? (clean(i.nfm_reply.body) ?? clean(i.nfm_reply.name) ?? 'Form response') : null);
      return { type, body };
    }
    case 'reaction':
      return { type, body: clean(msg.reaction?.emoji) };
    case 'contacts': {
      const names = (msg.contacts ?? []).map((c) => clean(c.name?.formatted_name)).filter(Boolean);
      return { type, body: names.length > 0 ? names.join(', ') : null };
    }
    default:
      return { type, body: null };
  }
}

/** Types whose body is something the user typed or tapped, i.e. eligible for keyword matching. */
export const isKeywordType = (type: string): boolean => type === 'text' || type === 'button' || type === 'interactive';

/** trim, uppercase, collapse whitespace. */
export const normalizeKeyword = (s: string): string => s.trim().replace(/\s+/g, ' ').toUpperCase();
