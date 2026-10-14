import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildImageHeader, withHeaderFirst } from './mediaAssets.js';
import { checkUploadable } from './metaUpload.js';

describe('checkUploadable', () => {
  it('accepts jpeg/png/webp under 16MB', () => {
    assert.deepEqual(checkUploadable('image/png', 1000), { ok: true });
    assert.deepEqual(checkUploadable('IMAGE/JPEG; charset=x', 1000), { ok: true });
  });
  it('rejects other types and oversize', () => {
    assert.deepEqual(checkUploadable('video/mp4', 10), { ok: false, reason: 'UNSUPPORTED_MEDIA' });
    assert.deepEqual(checkUploadable('image/webp', 16 * 1024 * 1024 + 1), { ok: false, reason: 'TOO_LARGE' });
  });
});

describe('header builders', () => {
  it('builds image header with handle', () => {
    assert.deepEqual(buildImageHeader('h1'), { type: 'HEADER', format: 'IMAGE', example: { header_handle: ['h1'] } });
  });
  it('puts header first and removes client header', () => {
    const out = withHeaderFirst([{ type: 'HEADER' }, { type: 'BODY' }], buildImageHeader('h'));
    assert.equal(out.length, 2);
    assert.equal((out[0] as { format: string }).format, 'IMAGE');
    assert.equal((out[1] as { type: string }).type, 'BODY');
  });
});
