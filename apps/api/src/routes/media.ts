import { Hono } from 'hono';
import { requireAccount } from '../lib/accounts.js';
import { HttpError } from '../lib/errors.js';
import { metaDownload, metaGet } from '../lib/meta.js';
import type { AppEnv } from '../middleware/auth.js';

export const mediaRoutes = new Hono<AppEnv>();

interface MediaInfo {
  url?: string;
  mime_type?: string;
}

mediaRoutes.get('/:mediaId', async (c) => {
  const mediaId = c.req.param('mediaId');
  if (!/^\d{1,30}$/.test(mediaId)) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid media id');

  const account = await requireAccount(c.get('workspaceId'));
  const info = await metaGet<MediaInfo>(account.accessToken, `/${mediaId}`);
  if (!info.url || !info.url.startsWith('https://')) throw new HttpError(404, 'NOT_FOUND', 'Media not found');

  const upstream = await metaDownload(account.accessToken, info.url);
  const headers = new Headers({
    'Content-Type': info.mime_type ?? upstream.headers.get('content-type') ?? 'application/octet-stream',
    'Cache-Control': 'private, max-age=3600',
  });
  const length = upstream.headers.get('content-length');
  if (length) headers.set('Content-Length', length);

  return new Response(upstream.body, { status: 200, headers });
});
