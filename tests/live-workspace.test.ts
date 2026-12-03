import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listenToPrivateWorkspace,workspaceUpdateDecision,type LiveRecord,type LiveSubscribe,type LiveStatus} from '../lib/live-workspace';
import {readPrivateTeamWorkspace} from '../lib/shared-team-workspace';
import type {Snapshot} from '../lib/domain';

const saved=(revision:number,name='Coach update'):Snapshot=>({...readPrivateTeamWorkspace(name),revision,updatedAt:'2026-12-03T18:00:00Z'});

test('one saved coach change reaches two subscribed teammates but not another academy',()=>{
 const subscribers=new Map<string,Set<(record:LiveRecord)=>void>>();
 const subscribe:LiveSubscribe=(path,next)=>{const set=subscribers.get(path)||new Set();set.add(next);subscribers.set(path,set);return()=>{set.delete(next)}};
 const first:Snapshot[]=[],second:Snapshot[]=[],other:Snapshot[]=[];
 const stop=listenToPrivateWorkspace('academy-a',subscribe,snapshot=>first.push(snapshot),()=>{});
 listenToPrivateWorkspace('academy-a',subscribe,snapshot=>second.push(snapshot),()=>{});
 listenToPrivateWorkspace('academy-b',subscribe,snapshot=>other.push(snapshot),()=>{});
 const emit=(snapshot:Snapshot)=>{for(const next of subscribers.get('preferences/academy-a')||[])next({payload:JSON.stringify(snapshot),pending:false,cached:false})};
 emit(saved(1));assert.equal(first.at(-1)?.revision,1);assert.equal(second.at(-1)?.revision,1);assert.equal(other.length,0);
 stop();emit(saved(2));assert.equal(first.length,1);assert.equal(second.at(-1)?.revision,2);
});
test('only committed valid workspace changes update the view; metadata and local writes do not repeat updates',()=>{
 let receive!:(record:LiveRecord)=>void,error!:()=>void;const updates:Snapshot[]=[],statuses:LiveStatus[]=[];
 const stop=listenToPrivateWorkspace('academy-a',(_path,next,onError)=>{receive=next;error=onError;return()=>{}},snapshot=>updates.push(snapshot),status=>statuses.push(status));
 const payload=JSON.stringify(saved(1));
 receive({payload,pending:true,cached:true});assert.equal(updates.length,0);
 receive({payload,pending:false,cached:false});assert.equal(updates.length,1);
 receive({payload,pending:false,cached:false});assert.equal(updates.length,1);
 receive({payload:'not valid JSON',pending:false,cached:false});assert.equal(statuses.at(-1),'error');assert.equal(updates.length,1);
 receive({payload:JSON.stringify(saved(2)),pending:false,cached:false});assert.equal(updates.at(-1)?.revision,2);assert.equal(statuses.at(-1),'live');
 error();assert.equal(statuses.at(-1),'error');const count=statuses.length;stop();error();assert.equal(statuses.length,count);
});
test('live sync never replaces unsaved forms or rolls records back to an older revision',()=>{
 const current=saved(2),incoming=saved(3);
 assert.equal(workspaceUpdateDecision(current,incoming,false,false),'apply');
 assert.equal(workspaceUpdateDecision(current,incoming,true,false),'defer');
 assert.equal(workspaceUpdateDecision(current,incoming,false,true),'defer');
 assert.equal(workspaceUpdateDecision(incoming,incoming,true,false),'ignore');
 assert.equal(workspaceUpdateDecision(incoming,current,false,false),'ignore');
 assert.equal(workspaceUpdateDecision(null,incoming,false,false),'apply');
 assert.throws(()=>listenToPrivateWorkspace('../other-team',()=>()=>{},()=>{},()=>{}));
});
