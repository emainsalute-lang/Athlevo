import type {Snapshot} from './domain';
import {readPrivateTeamWorkspace} from './shared-team-workspace';

export type LiveStatus='connecting'|'live'|'offline'|'error';
export type LiveRecord={payload:unknown;pending:boolean;cached:boolean};
export type LiveSubscribe=(path:string,next:(record:LiveRecord)=>void,error:()=>void)=>()=>void;

export function workspaceUpdateDecision(current:Snapshot|null,incoming:Snapshot,editing:boolean,saving:boolean){
 if(current&&incoming.revision<=current.revision)return 'ignore';
 return editing||saving?'defer':'apply';
}

export function listenToPrivateWorkspace(uid:string,subscribe:LiveSubscribe,onUpdate:(snapshot:Snapshot)=>void,onStatus:(status:LiveStatus)=>void){
 if(!uid||uid.includes('/'))throw Error('Invalid team account.');
 let payload:unknown,closed=false;
 const stop=subscribe('preferences/'+uid,record=>{
  if(closed)return;
  onStatus(record.cached?'connecting':'live');
  // Local optimistic writes are not saved coach changes yet.
  if(record.pending||record.payload===undefined||record.payload===payload)return;
  try{const snapshot=readPrivateTeamWorkspace('',record.payload);payload=record.payload;onUpdate(snapshot)}catch{onStatus('error')}
 },()=>{if(!closed)onStatus('error')});
 return ()=>{closed=true;stop()};
}
