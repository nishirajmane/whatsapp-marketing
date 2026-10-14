import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effectiveDailyCap, localDate, warmupDay } from './pacing.js';

const start = new Date('2026-01-01T00:00:00Z');
const at = (days: number, extraSec = 0) => new Date(start.getTime() + (days * 86400 + extraSec) * 1000);

test('warmupDay floors whole days', () => {
  assert.equal(warmupDay(start, at(0, 86399)), 0);
  assert.equal(warmupDay(start, at(1)), 1);
  assert.equal(warmupDay(start.toISOString(), at(14, 5)), 14);
});

test('effectiveDailyCap ramps 20 -> 50 -> limit', () => {
  const w = { daily_limit: 500, warmup_enabled: true, warmup_started_at: start };
  assert.equal(effectiveDailyCap(w, at(0)), 20);
  assert.equal(effectiveDailyCap(w, at(6, 86399)), 20);
  assert.equal(effectiveDailyCap(w, at(7)), 50);
  assert.equal(effectiveDailyCap(w, at(13, 86399)), 50);
  assert.equal(effectiveDailyCap(w, at(14)), 500);
});

test('effectiveDailyCap respects a lower limit and disabled/unstarted warm-up', () => {
  assert.equal(effectiveDailyCap({ daily_limit: 10, warmup_enabled: true, warmup_started_at: start }, at(1)), 10);
  assert.equal(effectiveDailyCap({ daily_limit: 100, warmup_enabled: false, warmup_started_at: start }, at(1)), 100);
  assert.equal(effectiveDailyCap({ daily_limit: 100, warmup_enabled: true, warmup_started_at: null }, at(1)), 100);
});

test('localDate uses the workspace timezone', () => {
  const t = new Date('2026-03-01T20:00:00Z');
  assert.equal(localDate('UTC', t), '2026-03-01');
  assert.equal(localDate('Asia/Kolkata', t), '2026-03-02');
  assert.equal(localDate('Not/AZone', t), '2026-03-01');
});
