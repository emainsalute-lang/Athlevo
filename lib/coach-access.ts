import {generateTeamLoginCode,normalizeTeamLoginCode} from './team-login';

type Guard={coachRevision?:number;coachCommitment?:string};
const keys=new Map<string,string>();
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
export async function coachToken(code:string,uid:string,revision:number){
 if(!uid||!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid coach access state.');
 const normalized=normalizeTeamLoginCode(code);
 const raw=Uint8Array.from(normalized.match(/../g)!,byte=>parseInt(byte,16));
 const key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(JSON.stringify(['athlevo-coach-v1',uid,revision]))));
}
export async function coachCommitment(token:string){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))}
export async function newCoachGuard(uid:string){
 const code=generateTeamLoginCode();
 return {code,coachRevision:0,coachCommitment:await coachCommitment(await coachToken(code,uid,0))};
}
export async function verifyCoachCode(uid:string,code:string,guard:Guard){
 if(typeof guard.coachRevision!=='number'||typeof guard.coachCommitment!=='string')return false;
 return await coachCommitment(await coachToken(code,uid,guard.coachRevision))===guard.coachCommitment;
}
export async function unlockCoach(uid:string,code:string,guard:Guard){
 if(!await verifyCoachCode(uid,code,guard))throw Error('The private coach code is incorrect.');
 keys.set(uid,code);
}
export function lockCoach(uid?:string){if(uid)keys.delete(uid);else keys.clear()}
export async function isCoachUnlocked(uid:string,guard:Guard){
 const code=keys.get(uid);return !!code&&await verifyCoachCode(uid,code,guard);
}
export async function nextCoachProof(uid:string,guard:Guard){
 const code=keys.get(uid);
 if(!code||!await verifyCoachCode(uid,code,guard))throw Error('Only the coach can edit. Unlock coach access with your private coach code.');
 const revision=guard.coachRevision!;
 return {coachRevision:revision+1,coachProof:await coachToken(code,uid,revision),coachCommitment:await coachCommitment(await coachToken(code,uid,revision+1))};
}
