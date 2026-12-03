import {emptyWorkspace,workspaceSchema,type Snapshot} from './domain';
import type {FirebaseAccount} from './firebase-workspace';

// A private team workspace is owned by the authenticated account UID. Its
// manager role applies only to that workspace, never to the legacy academy.
export function withPrivateTeamWorkspace(account:FirebaseAccount,coachUnlocked=false):FirebaseAccount{
 return account.role==='viewer'&&!account.teamIds.length&&!account.athleteIds.length
  ?{...account,role:coachUnlocked?'admin':'viewer',workspaceMode:'shared'}:account;
}
export function privateWorkspacePath(uid:string){
 if(!uid||uid.includes('/'))throw Error('Invalid team account.');
 return 'preferences/'+uid;
}
export function readPrivateTeamWorkspace(name:string,payload?:unknown):Snapshot{
 if(payload!==undefined){
  if(typeof payload!=='string')throw Error('Your saved team records could not be opened.');
  const saved=JSON.parse(payload) as Snapshot;
  if(!Number.isSafeInteger(saved.revision)||saved.revision<0||typeof saved.updatedAt!=='string')throw Error('Your saved team records could not be opened.');
  return {...saved,data:workspaceSchema.parse(saved.data)};
 }
 return {data:{...emptyWorkspace(),academy:name||'My team'},revision:0,updatedAt:new Date(0).toISOString()};
}
export function checkPrivateWorkspaceSize(record:Record<string,unknown>){
 // Leave room for document metadata below the storage provider's 1 MiB limit.
 if(new TextEncoder().encode(JSON.stringify(record)).byteLength>900000)throw Error('This team workspace has reached its storage limit. Export a backup before adding more records.');
}
