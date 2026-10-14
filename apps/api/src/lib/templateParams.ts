/**
 * Pure helpers that turn a Meta template (`components`) plus a variable mapping and a contact
 * into the `components` array expected by the Cloud API send endpoint.
 * No I/O here so everything is unit-testable.
 */
import { z } from 'zod';

// ───────────────────────── template shape (Meta) ─────────────────────────

export interface TemplateButton {
  type: string; // URL | QUICK_REPLY | PHONE_NUMBER | COPY_CODE | ...
  text?: string;
  url?: string;
  example?: string[];
}

export interface TemplateComponent {
  type: string; // HEADER | BODY | FOOTER | BUTTONS
  format?: string; // HEADER: TEXT | IMAGE | VIDEO | DOCUMENT | LOCATION
  text?: string;
  buttons?: TemplateButton[];
  example?: unknown;
}

// ───────────────────────── variable mapping (PLAN §4) ─────────────────────────

export const variableSpecSchema = z.object({
  source: z.enum(['field', 'attribute', 'static']),
  key: z.string().nullish(),
  value: z.string().nullish(),
  fallback: z.string().nullish(),
});

export const variableMappingSchema = z.object({
  body: z.array(variableSpecSchema).optional(),
  header: z.array(variableSpecSchema).optional(),
  headerMedia: z
    .object({ type: z.enum(['image', 'video', 'document']), url: z.string().url() })
    .nullish(),
  buttons: z.array(variableSpecSchema.extend({ index: z.number().int().min(0) })).optional(),
});

export type VariableSpec = z.infer<typeof variableSpecSchema>;
export type VariableMapping = z.infer<typeof variableMappingSchema>;

export interface ContactData {
  name?: string | null;
  phone: string;
  email?: string | null;
  attributes?: Record<string, unknown> | null;
}

/** Thrown when a template cannot be filled from the given mapping. Message is user-presentable. */
export class TemplateParamError extends Error {
  constructor(
    message: string,
    /** Optional API error code overriding the default INVALID_VARIABLES. */
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'TemplateParamError';
  }
}

// ───────────────────────── placeholders ─────────────────────────

const PLACEHOLDER_RE = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

/** Placeholder names in order of first appearance, de-duplicated. */
export function extractPlaceholders(text: string | null | undefined): string[] {
  if (!text) return [];
  const seen = new Set<string>();
  for (const m of text.matchAll(PLACEHOLDER_RE)) {
    const name = m[1];
    if (name) seen.add(name);
  }
  return [...seen];
}

const component = (components: TemplateComponent[], type: string) =>
  components.find((c) => c.type?.toUpperCase() === type);

// ───────────────────────── value resolution ─────────────────────────

function attributeToString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/** Meta rejects empty params, newlines/tabs and runs of 4+ spaces in text parameters. */
export function sanitizeParam(value: string): string {
  const cleaned = value.replace(/\s*[\r\n\t]+\s*/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, 1024);
  return cleaned || '-';
}

export function resolveVariable(spec: VariableSpec | undefined, contact: ContactData): string {
  let raw = '';
  if (spec) {
    switch (spec.source) {
      case 'field': {
        const key = spec.key ?? 'name';
        if (key === 'name') raw = contact.name ?? '';
        else if (key === 'phone') raw = contact.phone;
        else if (key === 'email') raw = contact.email ?? '';
        break;
      }
      case 'attribute':
        raw = spec.key ? attributeToString(contact.attributes?.[spec.key]) : '';
        break;
      case 'static':
        raw = spec.value ?? '';
        break;
    }
  }
  if (!raw.trim()) raw = spec?.fallback ?? '';
  return sanitizeParam(raw);
}

// ───────────────────────── send components ─────────────────────────

export type SendParameter = Record<string, unknown>;
export interface SendComponent {
  type: 'header' | 'body' | 'button';
  sub_type?: 'url' | 'copy_code';
  index?: string;
  parameters: SendParameter[];
}

export interface BuiltTemplate {
  components: SendComponent[];
  /** Body text with values substituted — used for inbox preview / messages.body. */
  renderedBody: string;
}

export interface BuildInput {
  components: TemplateComponent[];
  parameterFormat?: 'POSITIONAL' | 'NAMED' | null;
  mapping?: VariableMapping | null;
  contact: ContactData;
}

/** Map placeholders (by order of appearance) to values from `specs`. */
function resolveNamed(names: string[], specs: VariableSpec[] | undefined, contact: ContactData, where: string) {
  if (names.length > 0 && (specs?.length ?? 0) < names.length) {
    throw new TemplateParamError(
      `Template ${where} has ${names.length} variable(s) but ${specs?.length ?? 0} mapping(s) were provided`,
    );
  }
  return new Map(names.map((n, i) => [n, resolveVariable(specs?.[i], contact)] as const));
}

/** Parameters in the order Meta expects: positional → numeric order, named → order of appearance. */
function toTextParams(values: Map<string, string>, named: boolean): SendParameter[] {
  let entries = [...values.entries()];
  if (!named && entries.every(([n]) => /^\d+$/.test(n))) {
    entries = entries.sort((a, b) => Number(a[0]) - Number(b[0]));
  }
  return entries.map(([name, text]) =>
    named ? { type: 'text', parameter_name: name, text } : { type: 'text', text },
  );
}

export function renderText(text: string, values: Map<string, string>): string {
  return text.replace(PLACEHOLDER_RE, (whole, name: string) => values.get(name) ?? whole);
}

export function buildTemplateComponents(input: BuildInput): BuiltTemplate {
  const { components, contact } = input;
  const mapping = input.mapping ?? {};
  const named = input.parameterFormat === 'NAMED';
  const out: SendComponent[] = [];

  // HEADER
  const header = component(components, 'HEADER');
  if (header) {
    const format = (header.format ?? 'TEXT').toUpperCase();
    if (format === 'TEXT') {
      const values = resolveNamed(extractPlaceholders(header.text), mapping.header, contact, 'header');
      if (values.size > 0) out.push({ type: 'header', parameters: toTextParams(values, named) });
    } else if (format === 'IMAGE' || format === 'VIDEO' || format === 'DOCUMENT') {
      const kind = format.toLowerCase();
      const media = mapping.headerMedia;
      if (!media?.url) throw new TemplateParamError(`Template requires a ${kind} header (headerMedia.url)`, 'HEADER_MEDIA_REQUIRED');
      if (media.type !== kind) {
        throw new TemplateParamError(`Template header is ${kind} but headerMedia.type is ${media.type}`);
      }
      out.push({ type: 'header', parameters: [{ type: kind, [kind]: { link: media.url } }] });
    } else {
      throw new TemplateParamError(`Templates with a ${format} header are not supported`);
    }
  }

  // BODY
  const body = component(components, 'BODY');
  const bodyValues = resolveNamed(extractPlaceholders(body?.text), mapping.body, contact, 'body');
  if (bodyValues.size > 0) out.push({ type: 'body', parameters: toTextParams(bodyValues, named) });
  const renderedBody = body?.text ? renderText(body.text, bodyValues) : '';

  // BUTTONS
  const buttons = component(components, 'BUTTONS')?.buttons ?? [];
  buttons.forEach((button, index) => {
    const type = button.type?.toUpperCase();
    const spec = mapping.buttons?.find((b) => b.index === index);
    if (type === 'URL' && extractPlaceholders(button.url).length > 0) {
      if (!spec) throw new TemplateParamError(`Button ${index} (URL) requires a variable`);
      out.push({
        type: 'button',
        sub_type: 'url',
        index: String(index),
        parameters: [{ type: 'text', text: resolveVariable(spec, contact) }],
      });
    } else if (type === 'COPY_CODE') {
      const code = spec ? resolveVariable(spec, contact) : button.example?.[0];
      if (!code) throw new TemplateParamError(`Button ${index} (COPY_CODE) requires a code`);
      out.push({
        type: 'button',
        sub_type: 'copy_code',
        index: String(index),
        parameters: [{ type: 'coupon_code', coupon_code: code }],
      });
    }
  });

  return { components: out, renderedBody };
}

/** Sample contact used to validate a mapping before queueing thousands of sends. */
export const SAMPLE_CONTACT: ContactData = { name: 'Sample', phone: '15550000000', email: 'sample@example.com', attributes: {} };
