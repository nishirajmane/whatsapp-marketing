import { Hono } from 'hono';
import { getPlanUsage } from '../lib/plan.js';
import type { AppEnv } from '../middleware/auth.js';

export const planRoutes = new Hono<AppEnv>();

planRoutes.get('/', async (c) => c.json(await getPlanUsage(c.get('workspaceId'), { fresh: true })));
