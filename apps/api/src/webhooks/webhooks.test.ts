import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifySendError } from '../worker.js';
import { MetaError } from '../lib/meta.js';
import { automationMatches } from './automations.js';
import { extractContent, normalizeKeyword } from './messageContent.js';

const base = { id: 'wamid.X', from: '919876543210', timestamp: '1700000000' };

describe('extractContent', () => {
  it('maps common message types', () => {
    assert.deepEqual(extractContent({ ...base, type: 'text', text: { body: ' hello ' } }), { type: 'text', body: 'hello' });
    assert.deepEqual(extractContent({ ...base, type: 'image', image: { id: '1', caption: 'pic' } }), { type: 'image', body: 'pic' });
    assert.deepEqual(extractContent({ ...base, type: 'audio', audio: { id: '1' } }), { type: 'audio', body: null });
    assert.deepEqual(extractContent({ ...base, type: 'button', button: { text: 'Yes' } }), { type: 'button', body: 'Yes' });
    assert.deepEqual(extractContent({ ...base, type: 'reaction', reaction: { emoji: '👍' } }), { type: 'reaction', body: '👍' });
    assert.deepEqual(
      extractContent({ ...base, type: 'interactive', interactive: { list_reply: { title: 'Option A' } } }),
      { type: 'interactive', body: 'Option A' },
    );
    assert.deepEqual(
      extractContent({ ...base, type: 'location', location: { latitude: 1, longitude: 2, name: 'Shop' } }),
      { type: 'location', body: 'Shop 1,2' },
    );
    assert.deepEqual(extractContent({ ...base, type: 'weird' }), { type: 'weird', body: null });
  });
});

describe('keywords', () => {
  it('normalises opt keywords', () => {
    assert.equal(normalizeKeyword('  opt   out '), 'OPT OUT');
  });

  it('matches automation rules per match_type', () => {
    assert.ok(automationMatches({ keywords: ['price'], match_type: 'contains' }, 'What is the PRICE?'));
    assert.ok(!automationMatches({ keywords: ['price'], match_type: 'exact' }, 'what is the price'));
    assert.ok(automationMatches({ keywords: ['hi', 'hello'], match_type: 'starts_with' }, 'Hello there'));
    assert.ok(!automationMatches({ keywords: [''], match_type: 'contains' }, 'anything'));
  });
});

describe('classifySendError', () => {
  it('classifies Meta errors for the worker', () => {
    assert.equal(classifySendError(new MetaError('x', 190, null, 401)), 'auth');
    assert.equal(classifySendError(new MetaError('x', 130429, null, 400)), 'retry');
    assert.equal(classifySendError(new MetaError('x', null, null, 0)), 'retry');
    assert.equal(classifySendError(new MetaError('x', null, null, 503)), 'retry');
    assert.equal(classifySendError(new MetaError('x', 131026, null, 400)), 'fatal');
  });
});
