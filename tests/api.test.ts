import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { api } from '../server/api';
import { sqliteBinding } from '../server/sqlite';
import type { Snapshot } from '../lib/domain';
import { ApiError, request } from '../lib/api';
const password = 'Local-test-password-2026!';
function fixture(local = true) { const sqlite = new DatabaseSync(':memory:'); sqlite.exec(readFileSync('migrations/0001_workspace.sql', 'utf8')); sqlite.exec(readFileSync('migrations/0002_portal_auth.sql', 'utf8'));sqlite.exec(readFileSync('migrations/0003_sport_workspace.sql','utf8')); sqlite.exec(readFileSync('migrations/0004_registration_family.sql','utf8'));sqlite.exec(readFileSync('migrations/0005_session_comments.sql','utf8'));sqlite.exec(readFileSync('migrations/0006_account_access.sql','utf8'));sqlite.exec(readFileSync('migrations/0007_operations.sql','utf8')); const env = { DB: sqliteBinding(sqlite), LOCAL_AUTH: local }; const call = (path: string, init: RequestInit = {}) => api.request('http://localhost' + path, init, env); return { sqlite, call, close: () => sqlite.close() }; }
const json = (data: unknown, cookie?: string): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(data) });
async function setup() { const f = fixture(); const r = await f.call('/auth/setup', json({ name: 'Test Admin', email: 'admin@example.test', password })); assert.equal(r.status, 200); const cookie = r.headers.get('set-cookie')!.split(';')[0]; const headers = { Cookie: cookie }; const snapshot = await (await f.call('/workspace', { headers })).json() as Snapshot; return { ...f, cookie, headers, snapshot }; }
test('records require authentication; first-run setup creates a private session', async () => { const f = fixture(); try {
    assert.equal((await f.call('/workspace')).status, 401);
    const state = await (await f.call('/auth/session')).json() as {
        setupRequired: boolean;
    };
    assert.equal(state.setupRequired, true);
    const r = await f.call('/auth/setup', json({ name: 'Administrator', email: 'admin@example.test', password }));
    assert.equal(r.status, 200);
    assert.match(r.headers.get('set-cookie') || '', /HttpOnly/);
    assert.match(r.headers.get('set-cookie') || '', /SameSite=Lax/i);
    assert.equal((await f.call('/auth/setup', json({ name: 'Other Admin', email: 'other@example.test', password }))).status, 409);
}
finally {
    f.close();
} });
test('database saves persist and stale sessions cannot overwrite records or audit history', async () => { const f = await setup(); try {
    const write = (name: string) => f.call('/workspace', { ...json({ data: { ...f.snapshot.data, academy: name }, revision: 0, summary: 'Updated academy' }, f.cookie), method: 'PUT' });
    assert.equal((await write('Professional Academy')).status, 200);
    assert.equal((await write('Stale Name')).status, 409);
    const saved = await (await f.call('/workspace', { headers: f.headers })).json() as Snapshot;
    assert.equal(saved.revision, 1);
    assert.equal(saved.data.academy, 'Professional Academy');
    const log = await (await f.call('/audit', { headers: f.headers })).json() as {
        entries: {
            summary: string;
        }[];
    };
    assert.equal(log.entries.length, 1);
    assert.match(log.entries[0].summary, /Test Admin/);
}
finally {
    f.close();
} });
test('rejects malformed records and cross-origin writes', async () => { const f = await setup(); try {
    assert.equal((await f.call('/workspace', { ...json({ data: {}, revision: 0, summary: 'Bad' }, f.cookie), method: 'PUT' })).status, 400);
    assert.equal((await f.call('/workspace', { method: 'PUT', headers: { Cookie: f.cookie, Origin: 'https://untrusted.example', 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
}
finally {
    f.close();
} });
test('logout revokes the server session and login restores access', async () => { const f = await setup(); try {
    assert.equal((await f.call('/auth/logout', json({}, f.cookie))).status, 200);
    assert.equal((await f.call('/workspace', { headers: f.headers })).status, 401);
    const wrong = await f.call('/auth/login', json({ email: 'admin@example.test', password: 'Wrong-password-2026!' }));
    assert.equal(wrong.status, 401);
    const login = await f.call('/auth/login', json({ email: 'admin@example.test', password }));
    assert.equal(login.status, 200);
    const token = login.headers.get('set-cookie')!.split(';')[0];
    assert.equal((await f.call('/workspace', { headers: { Cookie: token } })).status, 200);
    f.sqlite.exec("UPDATE portal_sessions SET expires_at='2000-01-01T00:00:00.000Z'");
    assert.equal((await f.call('/workspace', { headers: { Cookie: token } })).status, 401);
}
finally {
    f.close();
} });
test('viewer and coach permissions are enforced by the API', async () => { const f = await setup(); try {
    for (const role of ['viewer', 'coach']) {
        const email = role + '@example.test';
        assert.equal((await f.call('/staff', json({ name: role + ' User', email, role, password }, f.cookie))).status, 201);
        const login = await f.call('/auth/login', json({ email, password })), cookie = login.headers.get('set-cookie')!.split(';')[0];
        assert.equal((await f.call('/staff', { headers: { Cookie: cookie } })).status, 403);
        const r = await f.call('/workspace', { ...json({ data: { ...f.snapshot.data, academy: 'Unauthorized change' }, revision: 0, summary: 'Attempt' }, cookie), method: 'PUT' });
        assert.equal(r.status, 403);
    }
}
finally {
    f.close();
} });
test('password changes invalidate old sessions; new password works', async () => { const f = await setup(); try {
    const r = await f.call('/auth/password', json({ current: password, password: 'Replacement-password-2026!' }, f.cookie));
    assert.equal(r.status, 200);
    assert.equal((await f.call('/workspace', { headers: f.headers })).status, 401);
    assert.equal((await f.call('/auth/login', json({ email: 'admin@example.test', password }))).status, 401);
    assert.equal((await f.call('/auth/login', json({ email: 'admin@example.test', password: 'Replacement-password-2026!' }))).status, 200);
}
finally {
    f.close();
} });
test('failed local logins are rate limited', async () => { const f = await setup(); try {
    for (let i = 0; i < 5; i++)
        assert.equal((await f.call('/auth/login', json({ email: 'admin@example.test', password: 'Wrong-password-2026!' }))).status, 401);
    assert.equal((await f.call('/auth/login', json({ email: 'admin@example.test', password }))).status, 429);
}
finally {
    f.close();
} });
test('hosted mode uses verified platform identity and rejects local credential endpoints', async () => { const f = fixture(false); try {
    assert.equal((await f.call('/workspace')).status, 401);
    assert.equal((await f.call('/auth/setup', json({ name: 'Local User', email: 'local@example.test', password }))).status, 403);
    const headers = { 'oai-authenticated-user-id': 'platform-owner', 'oai-authenticated-user-email': 'owner@example.test' };
    const session = await (await f.call('/auth/session', { headers })).json() as {
        user: {
            role: string;
        };
    };
    assert.equal(session.user.role, 'admin');
    assert.equal((await f.call('/workspace', { headers })).status, 200);
    const unknown = { 'oai-authenticated-user-id': 'other', 'oai-authenticated-user-email': 'other@example.test' };
    assert.equal((await f.call('/workspace', { headers: unknown })).status, 401);
    assert.equal((await f.call('/auth/login', json({ email: 'owner@example.test', password }))).status, 403);
}
finally {
    f.close();
} });
test('sport selection is validated, saved per user, and available to viewers',async()=>{const f=await setup();try{assert.equal((await f.call('/preferences')).status,401);const empty=await(await f.call('/preferences',{headers:f.headers})).json() as {sportId:string|null};assert.equal(empty.sportId,null);assert.equal((await f.call('/preferences',{...json({sportId:'missing'},f.cookie),method:'PUT'})).status,400);assert.equal((await f.call('/preferences',{...json({sportId:'football'},f.cookie),method:'PUT'})).status,200);await f.call('/staff',json({name:'Swim Viewer',email:'swimmer@example.test',role:'viewer',password},f.cookie));const login=await f.call('/auth/login',json({email:'swimmer@example.test',password}));const cookie=login.headers.get('set-cookie')!.split(';')[0];assert.equal((await f.call('/preferences',{...json({sportId:'swimming'},cookie),method:'PUT'})).status,200);const admin=await(await f.call('/preferences',{headers:f.headers})).json() as {sportId:string};const viewer=await(await f.call('/preferences',{headers:{Cookie:cookie}})).json() as {sportId:string};assert.equal(admin.sportId,'football');assert.equal(viewer.sportId,'swimming')}finally{f.close()}});
test('sport activity queries exclude updates from other sports',async()=>{const f=await setup();try{for(const [index,sportId]of ['football','swimming'].entries()){assert.equal((await f.call('/workspace',{...json({data:f.snapshot.data,revision:index,summary:'Updated '+sportId,sportId},f.cookie),method:'PUT'})).status,200)}const rows=await(await f.call('/audit?sport=football',{headers:f.headers})).json() as {entries:{summary:string}[]};assert.equal(rows.entries.length,1);assert.match(rows.entries[0].summary,/football/);assert.ok(!rows.entries[0].summary.includes('swimming'))}finally{f.close()}});

test('API client gives an actionable error for an unreadable login response',async()=>{
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async()=>new Response('<html>Server unavailable</html>',{status:503,headers:{'Content-Type':'text/html'}});
    try{
        await assert.rejects(()=>request('/auth/login',{method:'POST',body:'{}'}),(error:unknown)=>{
            assert.ok(error instanceof ApiError);
            assert.equal(error.status,503);
            assert.match(error.message,/API server is unavailable|unreadable response/i);
            return true;
        });
    }finally{
        globalThis.fetch=originalFetch;
    }
});
