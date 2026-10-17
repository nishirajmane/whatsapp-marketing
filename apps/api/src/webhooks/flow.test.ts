import assert from 'node:assert/strict';
import { test } from 'node:test';
import { businessHoursSchema, canSendFreeText, isWithinBusinessHours, legacyToSteps, nextBusinessWindowStart, stepsSchema } from './flow.js';

const weekdays = businessHoursSchema.parse({ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' });
const iso = (d: Date) => d.toISOString();

test('IST: in hours returns now', () => {
  const now = new Date('2026-10-14T06:00:00Z'); // Wed 11:30 IST
  assert.equal(isWithinBusinessHours(now, 'Asia/Kolkata', weekdays), true);
  assert.equal(nextBusinessWindowStart(now, 'Asia/Kolkata', weekdays), now);
});

test('IST: before open -> same day 09:00 IST', () => {
  const now = new Date('2026-10-14T01:00:00Z'); // Wed 06:30 IST
  assert.equal(iso(nextBusinessWindowStart(now, 'Asia/Kolkata', weekdays)), '2026-10-14T03:30:00.000Z');
});

test('IST: after close -> next day 09:00 IST', () => {
  const now = new Date('2026-10-14T14:00:00Z'); // Wed 19:30 IST
  assert.equal(iso(nextBusinessWindowStart(now, 'Asia/Kolkata', weekdays)), '2026-10-15T03:30:00.000Z');
});

test('IST: end boundary is closed, Friday evening skips weekend', () => {
  const now = new Date('2026-10-16T12:30:00Z'); // Fri 18:00 IST exactly
  assert.equal(isWithinBusinessHours(now, 'Asia/Kolkata', weekdays), false);
  assert.equal(iso(nextBusinessWindowStart(now, 'Asia/Kolkata', weekdays)), '2026-10-19T03:30:00.000Z'); // Mon
});

test('UTC workspace: Saturday -> Monday 09:00', () => {
  const now = new Date('2026-10-17T10:00:00Z'); // Sat
  assert.equal(iso(nextBusinessWindowStart(now, 'UTC', weekdays)), '2026-10-19T09:00:00.000Z');
});

test('UTC workspace: null/invalid timezone falls back to UTC', () => {
  const now = new Date('2026-10-14T08:00:00Z');
  assert.equal(iso(nextBusinessWindowStart(now, null, weekdays)), '2026-10-14T09:00:00.000Z');
  assert.equal(iso(nextBusinessWindowStart(now, 'Not/AZone', weekdays)), '2026-10-14T09:00:00.000Z');
});

test('local date differs from UTC date (IST early morning)', () => {
  const now = new Date('2026-10-13T20:00:00Z'); // Wed 01:30 IST
  assert.equal(iso(nextBusinessWindowStart(now, 'Asia/Kolkata', weekdays)), '2026-10-14T03:30:00.000Z');
});

test('business hours schema rejects end <= start and bad days', () => {
  assert.equal(businessHoursSchema.safeParse({ days: [1], start: '18:00', end: '09:00' }).success, false);
  assert.equal(businessHoursSchema.safeParse({ days: [8], start: '09:00', end: '18:00' }).success, false);
});

test('canSendFreeText respects the 24h window', () => {
  const now = new Date('2026-10-14T12:00:00Z');
  assert.equal(canSendFreeText('2026-10-14T00:00:01Z', now), true);
  assert.equal(canSendFreeText('2026-10-13T11:59:59Z', now), false);
  assert.equal(canSendFreeText(null, now), false);
});

const uuid = '11111111-1111-4111-8111-111111111111';

test('steps validation', () => {
  assert.equal(stepsSchema.safeParse([{ type: 'text', text: 'hi' }, { type: 'wait', minutes: 5 }, { type: 'stop' }]).success, true);
  assert.equal(stepsSchema.safeParse([{ type: 'template', template_id: uuid, variables: {} }, { type: 'tag', tag_id: uuid, op: 'add' }]).success, true);
  assert.equal(stepsSchema.safeParse([]).success, false);
  assert.equal(stepsSchema.safeParse([{ type: 'text', text: 'x'.repeat(4097) }]).success, false);
  assert.equal(stepsSchema.safeParse([{ type: 'wait', minutes: 0 }]).success, false);
  assert.equal(stepsSchema.safeParse([{ type: 'wait', minutes: 43201 }]).success, false);
  assert.equal(stepsSchema.safeParse([{ type: 'tag', tag_id: uuid, op: 'toggle' }]).success, false);
  assert.equal(stepsSchema.safeParse(Array.from({ length: 11 }, () => ({ type: 'stop' }))).success, false);
});

test('legacy fields map to a one-step flow', () => {
  assert.deepEqual(legacyToSteps({ response_type: 'text', response_text: ' hi ' }), [{ type: 'text', text: 'hi' }]);
  assert.equal(legacyToSteps({ response_type: 'template', template_id: null }).length, 0);
  assert.equal((legacyToSteps({ response_type: 'template', template_id: uuid, template_variables: {} })[0] as { type: string }).type, 'template');
});
