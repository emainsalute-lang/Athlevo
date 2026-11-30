import {enforceTeamAccess} from './team-access';
import {assignedTeamIds,teamWorkspace,mergeTeamWorkspace} from '../lib/team-access';
import {communications,scheduleChangeStatements} from './communications';
import {deliveryWebhooks} from './delivery-webhooks';
import {accountAccess,publicAccess} from './account-access';
import { Hono } from 'hono';
import {HTTPException} from 'hono/http-exception';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { auth, staff, currentUser, type PortalEnv, type PortalBindings } from './auth';
import { enrollment, publicEnrollment, enrollmentRead } from './enrollment';
import { stampSessionCreators } from '../lib/session-feedback';
import { transferChanges } from '../lib/enrollment';
import { emptyWorkspace, workspaceSchema } from '../lib/domain';
export type Bindings = PortalBindings;
export const api = new Hono<PortalEnv>();
function allowed(origin: string, requestUrl: string) { const u = new URL(requestUrl); return origin === u.origin || (['127.0.0.1', 'localhost'].includes(u.hostname) && /^http:\/\/(127\.0\.0\.1|localhost):(3000|3001|3002|3003)$/.test(origin)); }
api.use('*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !allowed(origin, c.req.url))
        return c.json({ error: 'Origin not allowed.' }, 403);
    if (origin)
        c.header('Access-Control-Allow-Origin', origin);
    c.header('Vary', 'Origin');
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Allow-Methods', 'GET, PUT, POST, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type');
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    if (c.req.method === 'OPTIONS')
        return c.body(null, 204);
    return next();
});
api.use('*', bodyLimit({ maxSize: 2 * 1024 * 1024, onError: c => c.json({ error: 'Workspace exceeds the 2 MB request limit.' }, 413) }));
api.get('/health', c => c.json({ ok: true, apiVersion:7, features:['sport-workspaces','registration','family-portal','session-comments','onboarding','account-invitations','communication-delivery'], framework: 'Next.js + React + TypeScript', storage: 'D1 / SQLite' }));
api.route('/webhooks',deliveryWebhooks);
api.route('/auth', auth);
api.route('/auth', publicAccess);
api.route('/enrollment/public',publicEnrollment);
api.use('*', async (c, next) => { const user = await currentUser(c); if (!user)
    return c.json({ error: 'Sign in to access this workspace.' }, 401); c.set('user', user); return next(); });
api.use('*',enforceTeamAccess);
api.route('/enrollment',enrollment);
api.route('/communications',communications);
api.use('*',async(c,next)=>{if(!['admin','coach','viewer'].includes(c.get('user').role))return c.json({error:'Staff access is required.'},403);return next()});
api.route('/staff', staff);
api.route('/access',accountAccess);
async function read(db: D1Database) {
    return db.prepare('SELECT payload, revision, updated_at FROM academy_workspace WHERE id = 1').first<{
        payload: string;
        revision: number;
        updated_at: string;
    }>();
}
api.get('/workspace', async (c) => {
    const now = new Date().toISOString();
    await c.env.DB.prepare('INSERT OR IGNORE INTO academy_workspace (id,payload,revision,updated_at,operation) VALUES (1,?,0,?,?)').bind(JSON.stringify(emptyWorkspace()), now, 'initialize').run();
    const row = await read(c.env.DB);
    if (!row)
        throw Error('Workspace not found');
    const data=JSON.parse(row.payload) as import('../lib/domain').Workspace;
    const photos=await c.env.DB.prepare("SELECT id,athlete_id FROM portal_documents WHERE kind='photo' ORDER BY created_at DESC").all<{id:string;athlete_id:string}>();
    const enrollmentState=(await enrollmentRead(c.env.DB)).data;
    for(const athlete of data.athletes){if(athlete.photoId===undefined)athlete.photoId=photos.results.find(p=>p.athlete_id===athlete.id)?.id;const profile=enrollmentState.profiles.find(p=>p.athleteId===athlete.id);if(profile){athlete.homeAddress??=profile.address;athlete.emergencyContacts??=profile.emergencyContacts;}}
    return c.json({ data:c.get('teamIds')!==undefined?teamWorkspace(data,c.get('teamIds')!):data, revision: row.revision, updatedAt: row.updated_at });
});
const requestSchema = z.object({ data: workspaceSchema, revision: z.number().int().nonnegative(), summary: z.string().trim().min(1).max(200), sportId:z.string().min(1).max(200).optional() });
api.put('/workspace', async (c) => {
    if (c.get('user').role === 'viewer')
        return c.json({ error: 'Your account has read-only access.' }, 403);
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
    if(input.data.sportId&&!input.data.data.sports.some(s=>s.id===input.data.sportId))return c.json({error:'Choose a valid sport.'},400);
    const previousRow=await read(c.env.DB);
    if(c.get('teamIds')!==undefined){
        if(!previousRow)return c.json({error:'Workspace unavailable.'},503);
        try{input.data.data=mergeTeamWorkspace(JSON.parse(previousRow.payload),input.data.data,c.get('user').id)}catch(error){return c.json({error:error instanceof Error?error.message:'Team access required.'},403)}
        const valid=workspaceSchema.safeParse(input.data.data);if(!valid.success)return c.json({error:valid.error.issues[0]?.message||'Invalid team records.'},400);
    }
    const events=previousRow?transferChanges(JSON.parse(previousRow.payload),input.data.data,c.get('user').name):[];
    const { data, revision, summary, sportId } = input.data, now = new Date().toISOString(), operation = crypto.randomUUID();
    stampSessionCreators(previousRow?JSON.parse(previousRow.payload):undefined,data,c.get('user'),now);
    const alerts=previousRow?await scheduleChangeStatements(c.env.DB,JSON.parse(previousRow.payload),data,operation):[];
    const results = await c.env.DB.batch([
        c.env.DB.prepare('UPDATE academy_workspace SET payload=?, revision=revision+1, updated_at=?, operation=? WHERE id=1 AND revision=?').bind(JSON.stringify(data), now, operation, revision),
        c.env.DB.prepare('INSERT INTO academy_audit (id, summary, created_at, revision, sport_id) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM academy_workspace WHERE id=1 AND operation=?)').bind(operation, c.get('user').name + ': ' + summary, now, revision + 1, sportId||null, operation),
        ...(events.length?[c.env.DB.prepare('INSERT INTO portal_transfers (id,events,created_at) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM academy_workspace WHERE id=1 AND operation=?)').bind(operation,JSON.stringify(events),now,operation)]:[]),
        ...alerts,
        c.env.DB.prepare('SELECT revision, updated_at FROM academy_workspace WHERE id=1')
    ]);
    if (results[0].meta.changes !== 1)
        return c.json({ error: 'This workspace changed in another session. Reload the latest records before saving.', code: 'CONFLICT' }, 409);
    return c.json({ data:c.get('teamIds')!==undefined?teamWorkspace(data,assignedTeamIds(data,c.get('user').id)):data, revision: revision + 1, updatedAt: now });
});
api.get('/audit',async c=>{if(c.get('teamIds')!==undefined)return c.json({entries:[]});const sportId=c.req.query('sport');const sql='SELECT id,summary,created_at AS createdAt,revision FROM academy_audit'+(sportId?' WHERE sport_id=?':'')+' ORDER BY revision DESC LIMIT 25';const statement=c.env.DB.prepare(sql);const result=await(sportId?statement.bind(sportId):statement).all();return c.json({entries:result.results})});
api.get('/preferences',async c=>{const row=await c.env.DB.prepare('SELECT sport_id FROM portal_sport_preferences WHERE user_id=?').bind(c.get('user').id).first<{sport_id:string}>();return c.json({sportId:row?.sport_id||null})});
api.put('/preferences',async c=>{let parsed;try{parsed=z.object({sportId:z.string().min(1).max(200)}).safeParse(await c.req.json())}catch{return c.json({error:'Invalid request.'},400)}if(!parsed.success)return c.json({error:'Choose a sport.'},400);const workspace=await read(c.env.DB);const sports=workspace?JSON.parse(workspace.payload).sports:emptyWorkspace().sports;if(!sports.some((s:{id:string})=>s.id===parsed.data.sportId))return c.json({error:'This sport is not available.'},400);await c.env.DB.prepare('INSERT INTO portal_sport_preferences (user_id,sport_id,updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET sport_id=excluded.sport_id,updated_at=excluded.updated_at').bind(c.get('user').id,parsed.data.sportId,new Date().toISOString()).run();return c.json({sportId:parsed.data.sportId})});
api.onError((error, c) => { if(error instanceof HTTPException)return c.json({error:error.message},error.status); console.error('Academy API error:', error.message); return c.json({ error: 'The database is unavailable. Check database migrations and retry.' }, 503); });
