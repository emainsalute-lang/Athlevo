import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { emptyWorkspace, workspaceSchema } from '../lib/domain';
export type Bindings = {
    DB: D1Database;
};
export const api = new Hono<{
    Bindings: Bindings;
}>();
function allowed(origin: string, requestUrl: string) { const u = new URL(requestUrl); return origin === u.origin || (['127.0.0.1', 'localhost'].includes(u.hostname) && /^http:\/\/(127\.0\.0\.1|localhost):(3000|3001)$/.test(origin)); }
api.use('*', async (c, next) => { const origin = c.req.header('origin'); if (origin && !allowed(origin, c.req.url))
    return c.json({ error: 'Origin not allowed.' }, 403); if (origin)
    c.header('Access-Control-Allow-Origin', origin); c.header('Vary', 'Origin'); c.header('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS'); c.header('Access-Control-Allow-Headers', 'Content-Type'); c.header('Cache-Control', 'no-store'); c.header('X-Content-Type-Options', 'nosniff'); if (c.req.method === 'OPTIONS')
    return c.body(null, 204); return next(); });
api.use('*', bodyLimit({ maxSize: 2 * 1024 * 1024, onError: c => c.json({ error: 'Workspace exceeds the 2 MB request limit.' }, 413) }));
api.get('/health', c => c.json({ ok: true, framework: 'Next.js + React + TypeScript', storage: 'D1 / SQLite' }));
async function read(db: D1Database) { return db.prepare('SELECT payload, revision, updated_at FROM academy_workspace WHERE id = 1').first<{
    payload: string;
    revision: number;
    updated_at: string;
}>(); }
api.get('/workspace', async (c) => { const now = new Date().toISOString(); await c.env.DB.prepare('INSERT OR IGNORE INTO academy_workspace (id,payload,revision,updated_at,operation) VALUES (1,?,0,?,?)').bind(JSON.stringify(emptyWorkspace()), now, 'initialize').run(); const row = await read(c.env.DB); if (!row)
    throw Error('Workspace not found'); return c.json({ data: JSON.parse(row.payload), revision: row.revision, updatedAt: row.updated_at }); });
const requestSchema = z.object({ data: workspaceSchema, revision: z.number().int().nonnegative(), summary: z.string().trim().min(1).max(200) });
api.put('/workspace', async (c) => {
    if (!c.req.header('content-type')?.includes('application/json'))
        return c.json({ error: 'Use application/json.' }, 415);
    let input;
    try {
        input = requestSchema.safeParse(await c.req.json());
    }
    catch {
        return c.json({ error: 'Invalid JSON.' }, 400);
    }
    if (!input.success)
        return c.json({ error: input.error.issues[0]?.message || 'Invalid workspace.' }, 400);
    const { data, revision, summary } = input.data, now = new Date().toISOString(), operation = crypto.randomUUID();
    const results = await c.env.DB.batch([
        c.env.DB.prepare('UPDATE academy_workspace SET payload=?, revision=revision+1, updated_at=?, operation=? WHERE id=1 AND revision=?').bind(JSON.stringify(data), now, operation, revision),
        c.env.DB.prepare('INSERT INTO academy_audit (id, summary, created_at, revision) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM academy_workspace WHERE id=1 AND operation=?)').bind(operation, summary, now, revision + 1, operation),
        c.env.DB.prepare('SELECT revision, updated_at FROM academy_workspace WHERE id=1')
    ]);
    if (results[0].meta.changes !== 1)
        return c.json({ error: 'This workspace changed in another session. Reload the latest records before saving.', code: 'CONFLICT' }, 409);
    return c.json({ data, revision: revision + 1, updatedAt: now });
});
api.get('/audit', async (c) => { const result = await c.env.DB.prepare('SELECT id,summary,created_at AS createdAt,revision FROM academy_audit ORDER BY revision DESC LIMIT 25').all(); return c.json({ entries: result.results }); });
api.onError((error, c) => { console.error('Academy API error:', error.message); return c.json({ error: 'The database is unavailable. Check database migrations and retry.' }, 503); });
