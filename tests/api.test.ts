import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { api } from '../server/api';
function database() { const sqlite = new DatabaseSync(':memory:'); sqlite.exec(readFileSync('migrations/0001_workspace.sql', 'utf8')); const wrap = (sql: string, args: unknown[] = []) => ({ bind(...values: unknown[]) { return wrap(sql, values); }, async first() { return sqlite.prepare(sql).get(...args as never[]) || null; }, async all() { return { results: sqlite.prepare(sql).all(...args as never[]) }; }, async run() { const meta = sqlite.prepare(sql).run(...args as never[]); return { success: true, meta: { changes: Number(meta.changes) } }; }, _sql: sql, _args: args }); const db = { prepare: (sql: string) => wrap(sql), async batch(statements: ReturnType<typeof wrap>[]) { sqlite.exec('BEGIN'); try {
        const result = statements.map(s => { const statement = sqlite.prepare(s._sql); if (s._sql.startsWith('SELECT'))
            return { results: statement.all(...s._args as never[]) }; return { meta: { changes: Number(statement.run(...s._args as never[]).changes) } }; });
        sqlite.exec('COMMIT');
        return result;
    }
    catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
    } } }; return { DB: db as unknown as D1Database, close: () => sqlite.close() }; }
async function setup() { const env = database(); const r = await api.request('http://localhost/workspace', {}, env); assert.equal(r.status, 200); const snap = await r.json() as {
    data: unknown;
    revision: number;
}; return { env, snap }; }
test('database-backed saves survive another GET and generate an audit entry', async () => { const { env, snap } = await setup(); try {
    const data = { ...snap.data as object, academy: 'Professional Academy' };
    const r = await api.request('http://localhost/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, revision: 0, summary: 'Updated academy' }) }, env);
    assert.equal(r.status, 200);
    const saved = await (await api.request('http://localhost/workspace', {}, env)).json() as {
        revision: number;
        data: {
            academy: string;
        };
    };
    assert.equal(saved.revision, 1);
    assert.equal(saved.data.academy, 'Professional Academy');
    const audit = await (await api.request('http://localhost/audit', {}, env)).json() as {
        entries: unknown[];
    };
    assert.equal(audit.entries.length, 1);
}
finally {
    env.close();
} });
test('stale sessions cannot overwrite records or create false audit entries', async () => { const { env, snap } = await setup(); try {
    const write = (name: string) => api.request('http://localhost/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: { ...snap.data as object, academy: name }, revision: 0, summary: 'Changed academy' }) }, env);
    assert.equal((await write('First')).status, 200);
    assert.equal((await write('Stale')).status, 409);
    const audit = await (await api.request('http://localhost/audit', {}, env)).json() as {
        entries: unknown[];
    };
    assert.equal(audit.entries.length, 1);
}
finally {
    env.close();
} });
test('API rejects malformed records and untrusted origins', async () => { const { env } = await setup(); try {
    const bad = await api.request('http://localhost/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: {}, revision: 0, summary: 'Bad' }) }, env);
    assert.equal(bad.status, 400);
    const csrf = await api.request('http://localhost/workspace', { method: 'PUT', headers: { Origin: 'https://untrusted.example', 'Content-Type': 'application/json' }, body: '{}' }, env);
    assert.equal(csrf.status, 403);
}
finally {
    env.close();
} });
