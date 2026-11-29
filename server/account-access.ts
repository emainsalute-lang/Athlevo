import {Hono,type Context} from 'hono';
import {z} from 'zod';
import {hashPassword,type PortalEnv} from './auth';
import {ageOn,type EnrollmentState} from '../lib/enrollment';
import type {Workspace} from '../lib/domain';

const digest=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const tokenInput=z.object({token:z.string().regex(/^[a-f0-9]{64}$/)});
const emailSchema=z.string().trim().pipe(z.email()).transform(value=>value.toLowerCase());
type TokenRow={id:string;user_id:string;purpose:'invite'|'reset';expires_at:string;email:string;name:string;activated:number};

function appOrigin(c:Context<PortalEnv>){
 if(c.env.PUBLIC_APP_URL){const url=new URL(c.env.PUBLIC_APP_URL);if(url.protocol!=='https:'&&!(c.env.LOCAL_AUTH&&['localhost','127.0.0.1'].includes(url.hostname)&&url.protocol==='http:'))throw Error('Invalid PUBLIC_APP_URL');return url.origin;}
 if(c.env.LOCAL_AUTH){const origin=c.req.header('origin');if(origin&&/^http:\/\/(localhost|127\.0\.0\.1):(3000|3001|3002|3003)$/.test(origin))return origin;return 'http://127.0.0.1:3000';}
 throw Error('Configure PUBLIC_APP_URL before creating account links.');
}
export function recoveryEmailAvailable(c:Context<PortalEnv>){return !!(c.env.LOCAL_AUTH&&c.env.RESEND_API_KEY&&c.env.EMAIL_FROM&&c.env.PUBLIC_APP_URL);}
async function body(c:Context<PortalEnv>){try{return await c.req.json()}catch{return {}}}
async function limited(c:Context<PortalEnv>,key:string,maximum:number){
 const now=Date.now();await c.env.DB.prepare('INSERT INTO portal_access_limits (key,count,window_start) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window_start<? THEN 1 ELSE count+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END').bind(key,now,now-3600000,now-3600000).run();
 const rate=await c.env.DB.prepare('SELECT count FROM portal_access_limits WHERE key=?').bind(key).first<{count:number}>();return (rate?.count||0)>maximum;
}
async function activeToken(c:Context<PortalEnv>,token:string){return c.env.DB.prepare('SELECT t.id,t.user_id,t.purpose,t.expires_at,u.email,u.name,u.activated FROM portal_access_tokens t JOIN portal_users u ON u.id=t.user_id WHERE t.token_hash=? AND t.consumed_at IS NULL AND t.expires_at>?').bind(await digest(token),new Date().toISOString()).first<TokenRow>();}
async function makeToken(c:Context<PortalEnv>,userId:string,purpose:'invite'|'reset',createdBy:string){
 const token=random(),id=crypto.randomUUID(),now=new Date().toISOString(),expiresAt=new Date(Date.now()+(purpose==='invite'?48*3600000:30*60000)).toISOString();
 const link=appOrigin(c)+'/account-access/#token='+token;
 await c.env.DB.batch([
  c.env.DB.prepare('UPDATE portal_access_tokens SET consumed_at=? WHERE user_id=? AND purpose=? AND consumed_at IS NULL').bind(now,userId,purpose),
  c.env.DB.prepare('INSERT INTO portal_access_tokens (id,token_hash,user_id,purpose,expires_at,created_at,created_by) VALUES (?,?,?,?,?,?,?)').bind(id,await digest(token),userId,purpose,expiresAt,now,createdBy)
 ]);
 return {id,link,expiresAt};
}
async function emailLink(c:Context<PortalEnv>,email:string,purpose:'invite'|'reset',details:{id:string;link:string}){
 if(!c.env.RESEND_API_KEY||!c.env.EMAIL_FROM)return 'not-configured' as const;
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+c.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'athlevo-access/'+details.id},body:JSON.stringify({from:c.env.EMAIL_FROM,to:[email],subject:purpose==='invite'?'Your Athlevo invitation':'Reset your Athlevo password',text:(purpose==='invite'?'You have been invited to Athlevo.':'A password reset was requested for your Athlevo account.')+'\n\nOpen this single-use link:\n'+details.link+'\n\n'+(purpose==='invite'?'This invitation expires in 48 hours.':'This reset link expires in 30 minutes. If you did not request it, ignore this email.')}),signal:AbortSignal.timeout(10000)});
  return response.ok?'accepted' as const:'failed' as const;
 }catch{return 'failed' as const;}
}
export const publicAccess=new Hono<PortalEnv>();
publicAccess.post('/access/inspect',async c=>{
 const input=tokenInput.safeParse(await body(c));if(!input.success)return c.json({error:'This link is invalid or has expired.'},400);
 const row=await activeToken(c,input.data.token);if(!row)return c.json({error:'This link is invalid, expired, or already used. Ask for a new link.'},400);
 return c.json({purpose:row.purpose,name:row.name,email:row.email,expiresAt:row.expires_at,mode:c.env.LOCAL_AUTH?'local':'hosted'});
});
publicAccess.post('/access/accept',async c=>{
 const input=tokenInput.extend({password:z.string().min(12).max(200).optional()}).safeParse(await body(c));if(!input.success)return c.json({error:'Check your link and use a password of at least 12 characters.'},400);
 const row=await activeToken(c,input.data.token);if(!row)return c.json({error:'This link is invalid, expired, or already used.'},400);
 const local=c.env.LOCAL_AUTH===true;
 if(local&&!input.data.password)return c.json({error:'Choose a password of at least 12 characters.'},400);
 if(!local&&(row.purpose!=='invite'||c.req.header('oai-authenticated-user-email')?.toLowerCase()!==row.email||!c.req.header('oai-authenticated-user-id')))return c.json({error:'Sign in with the invited email using the hosted provider, then reopen this invitation.'},403);
 const now=new Date().toISOString(),hash=await digest(input.data.token);
 const guard='EXISTS (SELECT 1 FROM portal_access_tokens WHERE token_hash=? AND consumed_at IS NULL AND expires_at>?)';
 const update=local?c.env.DB.prepare('UPDATE portal_users SET password_hash=?,activated=1 WHERE id=? AND '+guard).bind(await hashPassword(input.data.password!),row.user_id,hash,now):c.env.DB.prepare('UPDATE portal_users SET platform_id=?,activated=1 WHERE id=? AND '+guard).bind(c.req.header('oai-authenticated-user-id')!,row.user_id,hash,now);
 const results=await c.env.DB.batch([update,
  c.env.DB.prepare('DELETE FROM portal_sessions WHERE user_id=? AND '+guard).bind(row.user_id,hash,now),
  c.env.DB.prepare('DELETE FROM portal_login_attempts WHERE email=? AND '+guard).bind(row.email,hash,now),
  c.env.DB.prepare('UPDATE portal_access_tokens SET consumed_at=? WHERE user_id=? AND token_hash<>? AND consumed_at IS NULL AND '+guard).bind(now,row.user_id,hash,hash,now),
  c.env.DB.prepare('UPDATE portal_access_tokens SET consumed_at=? WHERE token_hash=? AND consumed_at IS NULL AND expires_at>?').bind(now,hash,now)
 ]);
 if(results[0].meta.changes!==1)return c.json({error:'This link has already been used. Request a new link.'},409);
 return c.json({ok:true});
});
publicAccess.post('/recovery/request',async c=>{
 if(!c.env.LOCAL_AUTH)return c.json({error:'Manage your password through your hosted sign-in provider.'},403);
 const input=z.object({email:emailSchema}).safeParse(await body(c));if(!input.success)return c.json({error:'Enter a valid email address.'},400);
 const ip=await digest(c.req.header('cf-connecting-ip')||'local');
 if(await limited(c,'recovery-ip:'+ip,15))return c.json({error:'Too many requests. Try again in an hour.'},429);
 const message='If an active account matches this email and recovery email is configured, a reset link will be sent. You can also contact your academy administrator.';
 if(await limited(c,'recovery-email:'+await digest(input.data.email),3))return c.json({message});
 if(recoveryEmailAvailable(c)){
  const user=await c.env.DB.prepare('SELECT id FROM portal_users WHERE email=? AND activated=1 AND password_hash IS NOT NULL').bind(input.data.email).first<{id:string}>();
  if(user){const details=await makeToken(c,user.id,'reset','self-service');await emailLink(c,input.data.email,'reset',details);}
 }
 return c.json({message});
});

export const accountAccess=new Hono<PortalEnv>();
accountAccess.use('*',async(c,next)=>{if(c.get('user').role!=='admin')return c.json({error:'Administrator access required.'},403);return next()});
accountAccess.get('/',async c=>{
 const tokens=await c.env.DB.prepare('SELECT t.id,t.user_id AS userId,t.purpose,t.expires_at AS expiresAt,t.consumed_at AS consumedAt,t.created_at AS createdAt,u.name,u.email,u.activated,COALESCE(f.role,u.role) AS role FROM portal_access_tokens t JOIN portal_users u ON u.id=t.user_id LEFT JOIN portal_family_accounts f ON f.user_id=u.id ORDER BY t.created_at DESC LIMIT 100').all();
 return c.json({tokens:tokens.results,emailConfigured:!!(c.env.RESEND_API_KEY&&c.env.EMAIL_FROM),recoveryEmailAvailable:recoveryEmailAvailable(c),mode:c.env.LOCAL_AUTH?'local':'hosted'});
});
accountAccess.post('/invite',async c=>{
 const input=z.object({name:z.string().trim().min(2).max(100),email:emailSchema,role:z.enum(['coach','viewer','parent','player']),athleteIds:z.array(z.string()).max(20).default([])}).safeParse(await body(c));
 if(!input.success)return c.json({error:input.error.issues[0]?.message||'Check invitation details.'},400);
 const {name,email,role,athleteIds}=input.data;const family=role==='parent'||role==='player';
 if(!family&&athleteIds.length)return c.json({error:'Staff invitations cannot link family records.'},400);
 if(family){
  const row=await c.env.DB.prepare('SELECT payload FROM academy_workspace WHERE id=1').first<{payload:string}>();const enrollment=await c.env.DB.prepare('SELECT payload FROM portal_enrollment WHERE id=1').first<{payload:string}>();
  const workspace:Workspace|undefined=row?JSON.parse(row.payload):undefined;const state:EnrollmentState|undefined=enrollment?JSON.parse(enrollment.payload):undefined;
  if(!athleteIds.length||new Set(athleteIds).size!==athleteIds.length||athleteIds.some(id=>!workspace?.athletes.some(a=>a.id===id)))return c.json({error:'Choose valid linked registrations.'},400);
  if(role==='player'&&(athleteIds.length!==1||(ageOn(workspace!.athletes.find(a=>a.id===athleteIds[0])!.dob)??-1)<(state?.config.minimumPlayerAge||13)))return c.json({error:'Choose one player who meets the minimum account age.'},400);
 }
 try{appOrigin(c)}catch{return c.json({error:'Configure PUBLIC_APP_URL before creating invitations.'},503)}
 if(await c.env.DB.prepare('SELECT id FROM portal_users WHERE email=?').bind(email).first())return c.json({error:'This email already has an account or pending invitation. Reissue its existing invitation or generate a recovery link.'},409);
 const id=crypto.randomUUID(),now=new Date().toISOString();
 await c.env.DB.batch([c.env.DB.prepare('INSERT INTO portal_users (id,name,email,role,password_hash,created_at,activated) VALUES (?,?,?,?,NULL,?,0)').bind(id,name,email,family?'viewer':role,now),...(family?[c.env.DB.prepare('INSERT INTO portal_family_accounts (user_id,role,athlete_ids) VALUES (?,?,?)').bind(id,role,JSON.stringify(athleteIds))]:[])]);
 const details=await makeToken(c,id,'invite',c.get('user').id);const delivery=await emailLink(c,email,'invite',details);
 return c.json({...details,userId:id,delivery},201);
});
accountAccess.post('/reissue',async c=>{
 const input=z.object({userId:z.string()}).safeParse(await body(c));if(!input.success)return c.json({error:'Choose an account.'},400);
 const user=await c.env.DB.prepare('SELECT id,email FROM portal_users WHERE id=? AND activated=0').bind(input.data.userId).first<{id:string;email:string}>();if(!user)return c.json({error:'Pending invitation not found.'},404);
 const details=await makeToken(c,user.id,'invite',c.get('user').id);return c.json({...details,delivery:await emailLink(c,user.email,'invite',details)});
});
accountAccess.post('/revoke',async c=>{
 const input=z.object({id:z.string()}).safeParse(await body(c));if(!input.success)return c.json({error:'Choose an invitation or reset link.'},400);
 await c.env.DB.prepare('UPDATE portal_access_tokens SET consumed_at=? WHERE id=? AND consumed_at IS NULL').bind(new Date().toISOString(),input.data.id).run();return c.json({ok:true});
});
accountAccess.post('/recovery',async c=>{
 if(!c.env.LOCAL_AUTH)return c.json({error:'Hosted accounts recover passwords through their sign-in provider.'},403);
 const input=z.object({email:emailSchema}).safeParse(await body(c));if(!input.success)return c.json({error:'Enter an account email.'},400);
 const user=await c.env.DB.prepare('SELECT id FROM portal_users WHERE email=? AND activated=1').bind(input.data.email).first<{id:string}>();if(!user)return c.json({error:'Active account not found.'},404);
 const details=await makeToken(c,user.id,'reset',c.get('user').id);return c.json({...details,delivery:await emailLink(c,input.data.email,'reset',details)});
});
