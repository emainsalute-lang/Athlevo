import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { z } from 'zod';
import type { PortalUser, PortalRole } from '../lib/auth-types';
export type PortalBindings = {
    DB: D1Database;
    LOCAL_AUTH?: boolean;
    PUBLIC_APP_URL?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
    RESEND_WEBHOOK_SECRET?:string;
    TWILIO_ACCOUNT_SID?:string;
    TWILIO_AUTH_TOKEN?:string;
    TWILIO_FROM_NUMBER?:string;
    TWILIO_MESSAGING_SERVICE_SID?:string;
};
export type PortalEnv = {
    Bindings: PortalBindings;
    Variables: {
        user: PortalUser;
        teamIds?:string[];
        teamAthleteIds?:string[];
    };
};
const COOKIE = 'athlevo_local_session';
const encoder = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/.{2}/g) || [], v => parseInt(v, 16));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(s: string) { return hex(await crypto.subtle.digest('SHA-256', encoder.encode(s))); }
// Only used for the local credential mode. Hosted authentication is handled by Sites.
export async function hashPassword(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) { const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']); const result = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unhex(salt), iterations: 600000, hash: 'SHA-256' }, key, 256); return `pbkdf2$${salt}$${hex(result)}`; }
export async function verifyPassword(password: string, stored: string) { const [, salt] = stored.split('$'); if (!salt)
    return false; const calculated = await hashPassword(password, salt); if (calculated.length !== stored.length)
    return false; let difference = 0; for (let i = 0; i < stored.length; i++)
    difference |= stored.charCodeAt(i) ^ calculated.charCodeAt(i); return difference === 0; }
const publicUser = async (c:Context<PortalEnv>, r:PortalUser):Promise<PortalUser> => {const family=await c.env.DB.prepare('SELECT role FROM portal_family_accounts WHERE user_id=?').bind(r.id).first<{role:PortalRole}>();return {id:r.id,name:r.name,email:r.email,role:family?.role||r.role};};
const local = (c: Context<PortalEnv>) => c.env.LOCAL_AUTH === true;
export async function currentUser(c: Context<PortalEnv>): Promise<PortalUser | null> {
    if (local(c)) {
        const token = getCookie(c, COOKIE);
        if (!token)
            return null;
        const user = await c.env.DB.prepare('SELECT u.id,u.name,u.email,u.role FROM portal_users u JOIN portal_sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>? AND u.activated=1').bind(await digest(token), new Date().toISOString()).first<PortalUser>();
        return user ? await publicUser(c,user) : null;
    }
    const id = c.req.header('oai-authenticated-user-id'), email = c.req.header('oai-authenticated-user-email')?.toLowerCase();
    if (!id || !email)
        return null;
    let user = await c.env.DB.prepare('SELECT id,name,email,role FROM portal_users WHERE platform_id=? AND activated=1').bind(id).first<PortalUser>();
    if (user)
        return await publicUser(c,user);
    const rawName = c.req.header('oai-authenticated-user-full-name');
    let name = rawName || email.split('@')[0];
    if (c.req.header('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
        try {
            name = decodeURIComponent(name);
        }
        catch { }
    }
    await c.env.DB.prepare('INSERT OR IGNORE INTO portal_users (id,name,email,role,platform_id,created_at) SELECT ?,?,?,?, ?,? WHERE NOT EXISTS (SELECT 1 FROM portal_users)').bind(crypto.randomUUID(), name, email, 'admin', id, new Date().toISOString()).run();
    // A verified platform email may claim a staff record explicitly added by the administrator.
    await c.env.DB.prepare('UPDATE portal_users SET platform_id=? WHERE email=? AND platform_id IS NULL AND activated=1').bind(id, email).run();
    user = await c.env.DB.prepare('SELECT id,name,email,role FROM portal_users WHERE platform_id=? AND activated=1').bind(id).first<PortalUser>();
    return user ? await publicUser(c,user) : null;
}
async function issueSession(c: Context<PortalEnv>, userId: string) { const token = random(), expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(); await c.env.DB.batch([c.env.DB.prepare('DELETE FROM portal_sessions WHERE expires_at<?').bind(new Date().toISOString()), c.env.DB.prepare('INSERT INTO portal_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').bind(await digest(token), userId, expires)]); setCookie(c, COOKIE, token, { httpOnly: true, secure: new URL(c.req.url).protocol === 'https:', sameSite: 'Lax', path: '/', maxAge: 8 * 60 * 60 }); }
const credentials = z.object({ email: z.email().transform(e => e.toLowerCase().trim()), password: z.string().min(12).max(200) });
const account = credentials.extend({ name: z.string().trim().min(2).max(100) });
export const auth = new Hono<PortalEnv>();
auth.get('/session', async (c) => { const user = await currentUser(c); const exists = await c.env.DB.prepare('SELECT id FROM portal_users LIMIT 1').first(); return c.json({ user, mode: local(c) ? 'local' : 'hosted', setupRequired: local(c) && !exists, recoveryEmailAvailable: !!(local(c)&&c.env.PUBLIC_APP_URL&&c.env.RESEND_API_KEY&&c.env.EMAIL_FROM), denied: !local(c) && !!c.req.header('oai-authenticated-user-id') && !user }); });
auth.post('/setup', async (c) => { if (!local(c))
    return c.json({ error: 'Hosted sign-in is managed by the platform.' }, 403); let parsed; try {
    parsed = account.safeParse(await c.req.json());
}
catch {
    return c.json({ error: 'Invalid request.' }, 400);
} if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || 'Check your account details.' }, 400); const { name, email, password } = parsed.data, id = crypto.randomUUID(); const result = await c.env.DB.prepare('INSERT INTO portal_users (id,name,email,role,password_hash,created_at) SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM portal_users)').bind(id, name, email, 'admin', await hashPassword(password), new Date().toISOString()).run(); if (result.meta.changes !== 1)
    return c.json({ error: 'This workspace already has an administrator. Sign in instead.' }, 409); await issueSession(c, id); return c.json({ user: { id, name, email, role: 'admin' }, mode: 'local', setupRequired: false, recoveryEmailAvailable: !!(c.env.PUBLIC_APP_URL&&c.env.RESEND_API_KEY&&c.env.EMAIL_FROM) }); });
auth.post('/login', async (c) => { if (!local(c))
    return c.json({ error: 'Continue with the hosted sign-in provider.' }, 403); let parsed; try {
    parsed = credentials.safeParse(await c.req.json());
}
catch {
    return c.json({ error: 'Invalid request.' }, 400);
} if (!parsed.success)
    return c.json({ error: 'Enter a valid email and password (at least 12 characters).' }, 400); const { email, password } = parsed.data, now = Date.now(); const rate = await c.env.DB.prepare('SELECT failures,window_start FROM portal_login_attempts WHERE email=?').bind(email).first<{
    failures: number;
    window_start: number;
}>(); if (rate && rate.failures >= 5 && now - rate.window_start < 15 * 60 * 1000)
    return c.json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' }, 429); const row = await c.env.DB.prepare('SELECT id,name,email,role,password_hash FROM portal_users WHERE email=? AND activated=1').bind(email).first<PortalUser & {
    password_hash: string | null;
}>(); const match = row?.password_hash ? await verifyPassword(password, row.password_hash) : await verifyPassword(password, 'pbkdf2$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000'); if (!row || !match) {
    await c.env.DB.prepare('INSERT INTO portal_login_attempts (email,failures,window_start) VALUES (?,1,?) ON CONFLICT(email) DO UPDATE SET failures=CASE WHEN window_start<? THEN 1 ELSE failures+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END').bind(email, now, now - 900000, now - 900000).run();
    return c.json({ error: 'Email or password is incorrect.' }, 401);
} await c.env.DB.prepare('DELETE FROM portal_login_attempts WHERE email=?').bind(email).run(); await issueSession(c, row.id); return c.json({ user: await publicUser(c,row), mode: 'local', setupRequired: false, recoveryEmailAvailable: !!(c.env.PUBLIC_APP_URL&&c.env.RESEND_API_KEY&&c.env.EMAIL_FROM) }); });
auth.post('/logout', async (c) => { if (local(c)) {
    const token = getCookie(c, COOKIE);
    if (token)
        await c.env.DB.prepare('DELETE FROM portal_sessions WHERE token_hash=?').bind(await digest(token)).run();
    deleteCookie(c, COOKIE, { path: '/' });
} return c.json({ ok: true }); });
auth.post('/password', async (c) => { if (!local(c))
    return c.json({ error: 'Manage your password with your sign-in provider.' }, 403); const user = await currentUser(c); if (!user)
    return c.json({ error: 'Sign in to continue.' }, 401); const parsed = z.object({ current: z.string().max(200), password: z.string().min(12).max(200) }).safeParse(await c.req.json()); if (!parsed.success)
    return c.json({ error: 'Use a password of at least 12 characters.' }, 400); const row = await c.env.DB.prepare('SELECT password_hash FROM portal_users WHERE id=?').bind(user.id).first<{
    password_hash: string;
}>(); if (!row || !await verifyPassword(parsed.data.current, row.password_hash))
    return c.json({ error: 'Current password is incorrect.' }, 400); await c.env.DB.batch([c.env.DB.prepare('UPDATE portal_users SET password_hash=? WHERE id=?').bind(await hashPassword(parsed.data.password), user.id), c.env.DB.prepare('DELETE FROM portal_sessions WHERE user_id=?').bind(user.id),c.env.DB.prepare('UPDATE portal_access_tokens SET consumed_at=? WHERE user_id=? AND consumed_at IS NULL').bind(new Date().toISOString(),user.id)]); await issueSession(c, user.id); return c.json({ ok: true }); });
export const staff = new Hono<PortalEnv>();
staff.use('*', async (c, next) => { if (c.get('user').role !== 'admin')
    return c.json({ error: 'Administrator access required.' }, 403); return next(); });
staff.get('/', async (c) => { const result = await c.env.DB.prepare('SELECT id,name,email,role FROM portal_users WHERE id NOT IN (SELECT user_id FROM portal_family_accounts) ORDER BY created_at').all<PortalUser>(); return c.json({ users: result.results }); });
staff.post('/', async (c) => { const schema = z.object({ name: z.string().trim().min(2).max(100), email: z.email().transform(e => e.toLowerCase().trim()), role: z.enum(['coach', 'viewer']), password: z.string().min(12).max(200).optional() }); const parsed = schema.safeParse(await c.req.json()); if (!parsed.success)
    return c.json({ error: parsed.error.issues[0]?.message || 'Invalid account details.' }, 400); if (local(c) && !parsed.data.password)
    return c.json({ error: 'Set an initial password for the local account.' }, 400); const exists = await c.env.DB.prepare('SELECT id FROM portal_users WHERE email=?').bind(parsed.data.email).first(); if (exists)
    return c.json({ error: 'This email already has an account.' }, 409); const { name, email, role, password } = parsed.data, id = crypto.randomUUID(); await c.env.DB.prepare('INSERT INTO portal_users (id,name,email,role,password_hash,created_at) VALUES (?,?,?,?,?,?)').bind(id, name, email, role, local(c) ? await hashPassword(password!) : null, new Date().toISOString()).run(); return c.json({ user: { id, name, email, role } }, 201); });
