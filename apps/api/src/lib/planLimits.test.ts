import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampToRemaining, limitMessage, remainingMessages } from './planLimits.js';

test('remainingMessages', () => {
  assert.equal(remainingMessages({ messages_used: 42, messages_limit: 100 }), 58);
  assert.equal(remainingMessages({ messages_used: 100, messages_limit: 100 }), 0);
  assert.equal(remainingMessages({ messages_used: 130, messages_limit: 100 }), 0);
  assert.equal(remainingMessages({ messages_used: 999, messages_limit: null }), null);
});

test('clampToRemaining', () => {
  assert.equal(clampToRemaining(40, 10), 10);
  assert.equal(clampToRemaining(5, 10), 5);
  assert.equal(clampToRemaining(5, 0), 0);
  assert.equal(clampToRemaining(40, null), 40);
  assert.equal(clampToRemaining(-3, 10), 0);
});

test('limitMessage', () => {
  assert.match(limitMessage({ messages_used: 100, messages_limit: 100 }), /100 messages \(100 used\)/);
});
