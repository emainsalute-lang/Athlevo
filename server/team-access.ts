import type {Context,Next} from 'hono';
import type {PortalEnv} from './auth';
import type {EnrollmentSnapshot} from '../lib/enrollment';
import type {SessionComment} from '../lib/session-feedback';
import type {Snapshot,Workspace} from '../lib/domain';
import {assignedTeamIds,teamWorkspace} from '../lib/team-access';

/** Team staff use an explicit allowlist so new endpoints default to private. */
export async function enforceTeamAccess(c:Context<PortalEnv>,next:Next){
 const user=c.get('user');
 if(!['coach','viewer'].includes(user.role))return next();
 const row=await c.env.DB.prepare('SELECT payload FROM academy_workspace WHERE id=1').first<{payload:string}>();
 const workspace:Workspace|undefined=row?JSON.parse(row.payload):undefined;
 const teamIds=workspace?assignedTeamIds(workspace,user.id):[];
 const athleteIds=workspace?teamWorkspace(workspace,teamIds).athletes.map(a=>a.id):[];
 c.set('teamIds',teamIds);c.set('teamAthleteIds',athleteIds);
 const path=c.req.path.replace(/^\/api(?=\/|$)/,'');
 const deny=()=>c.json({error:'Access is limited to your assigned teams. Contact an administrator for academy-wide records.'},403);
 const core=['/workspace','/preferences','/audit'];
 const enrollment=['/enrollment/staff','/enrollment/players','/enrollment/profile','/enrollment/session-comments'];
 if(!core.includes(path)&&!enrollment.includes(path)&&!path.startsWith('/enrollment/documents/'))return deny();
 if(path.startsWith('/enrollment/documents/')){
  const document=await c.env.DB.prepare('SELECT athlete_id FROM portal_documents WHERE id=?').bind(decodeURIComponent(path.slice('/enrollment/documents/'.length))).first<{athlete_id:string|null}>();
  if(!document?.athlete_id||!athleteIds.includes(document.athlete_id))return deny();
 }
 if(path==='/enrollment/session-comments'&&c.req.method==='GET'){
  const sessionId=c.req.query('sessionId');
  if(!workspace?.sessions.some(s=>s.id===sessionId&&teamIds.includes(s.team)))return deny();
 }
 if(path.startsWith('/enrollment/')&&c.req.method!=='GET'){
  if(user.role==='viewer')return deny();
  let input;try{input=await c.req.json()}catch{return c.json({error:'Invalid JSON.'},400)}
  const athleteId=path==='/enrollment/players'?input.athlete?.id:input.athleteId;
  if(!athleteIds.includes(athleteId))return deny();
  if(path==='/enrollment/players'){const previous=workspace?.athletes.find(a=>a.id===athleteId);if(input.athlete.sport!==previous?.sport||input.athlete.category!==previous?.category)return deny();}
  if(path==='/enrollment/session-comments'&&!workspace?.sessions.some(s=>s.id===input.sessionId&&teamIds.includes(s.team)))return deny();
 }
 await next();
 if(!c.res.ok||!c.res.headers.get('content-type')?.includes('application/json'))return;
 if(path==='/enrollment/players'){
  const result=await c.res.json() as Snapshot;
  if(result.data)result.data=teamWorkspace(result.data,teamIds);
  c.res=c.json(result);
 }
 if(path==='/enrollment/staff'){
  const result=await c.res.json() as EnrollmentSnapshot;
  const data=result.data;
  data.applications=data.applications.filter(item=>!!item.athleteId&&athleteIds.includes(item.athleteId));
  data.profiles=data.profiles.filter(item=>athleteIds.includes(item.athleteId));
  data.availability=data.availability.filter(item=>athleteIds.includes(item.athleteId));
  data.absences=data.absences.filter(item=>athleteIds.includes(item.athleteId)&&!!workspace?.sessions.some(s=>s.id===item.sessionId&&teamIds.includes(s.team)));
  data.receipts=data.receipts.filter(item=>athleteIds.includes(item.athleteId));
  data.playbookAcknowledgements=data.playbookAcknowledgements?.filter(item=>athleteIds.includes(item.athleteId)&&!!workspace?.matches?.some(m=>m.id===item.matchId&&teamIds.includes(m.team)));
  if(result.data?.config)result.data.config={...result.data.config,capacities:{}};
  result.accounts=[];
  result.documents=(result.documents||[]).filter((item)=>!!item.athleteId&&athleteIds.includes(item.athleteId));
  result.transfers=[];
  c.res=c.json(result);
 }
 if(path==='/enrollment/session-comments'){
  const result=await c.res.json() as {comments?:SessionComment[]};
  if(result.comments)result.comments=result.comments.filter((item:{athleteId:string})=>athleteIds.includes(item.athleteId));
  c.res=c.json(result);
 }
}
