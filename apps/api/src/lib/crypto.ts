import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../env.js';

// 64 hex chars are used as raw key bytes; any other secret (e.g. Render's generated values) is hashed to 32 bytes.
const key = /^[0-9a-fA-F]{64}$/.test(env.ENCRYPTION_KEY)
  ? Buffer.from(env.ENCRYPTION_KEY, 'hex')
  : createHash('sha256').update(env.ENCRYPTION_KEY, 'utf8').digest();

/** AES-256-GCM. Output format: base64(iv):base64(tag):base64(ciphertext). */
export function encrypt(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext].map((b) => b.toString('base64')).join(':');
}

export function decrypt(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) throw new Error('Malformed encrypted payload');
  const [iv, tag, ciphertext] = parts.map((p) => Buffer.from(p, 'base64')) as [Buffer, Buffer, Buffer];
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/** Constant-time check of Meta's `X-Hub-Signature-256` header against the raw request body. */
export function verifyMetaSignature(rawBody: string, header: string | undefined | null): boolean {
  if (!header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', env.META_WHATSAPP_APP_SECRET).update(rawBody, 'utf8').digest();
  const given = Buffer.from(header.slice('sha256='.length), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
