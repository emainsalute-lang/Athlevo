import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {api} from '../server/api';
import app from '../server/index';
import {sqliteBinding} from '../server/sqlite';
import {emptyWorkspace,initialAthlete,type Snapshot} from '../lib/domain';
import {mergeTeamWorkspace,teamWorkspace} from '../lib/team-access';
import {sportTactics} from '../lib/sport-tactics';
import {emptyEnrollment,profileFor} from '../lib/enrollment';

function data(){
 const w=emptyWorkspace(),sport=w.sports.find(s=>s.id==='football')!;
 w.athletes=['a','b'].map(id=>({...initialAthlete(sport),id,name:'Private player '+id}));
 w.teams=['a','b'].map(id=>({id:'team-'+id,name:'Private team '+id,sport:sport.id,category:sport.categories[0],coach:'Private coach '+id,members:[id]}));
 w.sessions=['a','b'].map(id=>({id:'session-'+id,team:'team-'+id,title:'Private session '+id,date:'2026-12-01',time:'17:00',location:'Pitch',notes:'Private notes '+id,attendance:{[id]:'Present' as const}}));
 w.matches=['a','b'].map(id=>({id:'match-'+id,team:'team-'+id,sport:sport.id,date:'2026-12-01',time:'18:00',opponent:'Opponent',competition:'League',venue:'Pitch',playerStats:[{athleteId:id,played:true,stats:{goals:id==='a'?1:99}}]}));
 w.staffTeams={coach:['team-a'],viewer:['team-b']};
 w.communications=[{id:'secret',channel:'Announcement',audience:'All',subject:'Private academy message',message:'PRIVATE',createdAt:new Date().toISOString()}];
 return w;
}

test('team workspace omits every other team and private academy collection',()=>{
 const w=data(),visible=teamWorkspace(w,['team-a']);
 assert.deepEqual(visible.athletes.map(a=>a.id),['a']);
 assert.deepEqual(visible.matches?.map(m=>m.id),['match-a']);
 assert.deepEqual(visible.sessions.map(s=>s.id),['session-a']);
 assert.equal(visible.staffTeams,undefined);assert.equal(visible.communications,undefined);
 assert.ok(!JSON.stringify(visible).includes('Private team b'));
 assert.equal(teamWorkspace(w,[]).athletes.length,0);
});

test('team saves preserve hidden data and reject forged ownership and permissions',()=>{
 const w=data(),visible=teamWorkspace(w,['team-a']);
 visible.matches![0].playerStats![0].stats.goals=2;
 assert.equal(mergeTeamWorkspace(w,visible,'coach').matches!.find(m=>m.id==='match-b')!.playerStats![0].stats.goals,99);
 for(const forge of [
  (v:typeof visible)=>{v.staffTeams={coach:['team-b']}},
  (v:typeof visible)=>{v.athletes.push(w.athletes[1])},
  (v:typeof visible)=>{v.matches!.push(w.matches![1])},
  (v:typeof visible)=>{v.sessions[0].id='session-b'},
  (v:typeof visible)=>{v.teams[0].members.push('b')},
 ]){const next=structuredClone(visible);forge(next);assert.throws(()=>mergeTeamWorkspace(w,next,'coach'));}
 w.staffTeams!.coach=[];
 assert.throws(()=>mergeTeamWorkspace(w,visible,'coach'));
});

test('team API filters reads, blocks other-team IDs and responds privately after saves',async()=>{
 const db=new DatabaseSync(':memory:');
 for(const name of ['0001_workspace','0002_portal_auth','0003_sport_workspace','0004_registration_family','0005_session_comments','0006_account_access','0007_operations'])db.exec(readFileSync('migrations/'+name+'.sql','utf8'));
 const env={DB:sqliteBinding(db),LOCAL_AUTH:false};
 const headers=(id:string)=>({'oai-authenticated-user-id':id,'oai-authenticated-user-email':id+'@example.test'});
 const call=(id:string,path:string,body?:unknown,method=body?'POST':'GET')=>api.request('http://localhost'+path,{method,headers:{...headers(id),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})},env);
 try{
  await call('admin','/auth/session');
  for(const [id,role] of [['coach','coach'],['viewer','viewer'],['unassigned','coach']])db.prepare('INSERT INTO portal_users (id,name,email,role,platform_id,created_at) VALUES (?,?,?,?,?,?)').run(id,id,id+'@example.test',role,id,new Date().toISOString());
  const w=data();await call('admin','/workspace');
  db.prepare('UPDATE academy_workspace SET payload=? WHERE id=1').run(JSON.stringify(w));
  const enrollmentState=emptyEnrollment();
  enrollmentState.profiles=['a','b'].map(id=>({...profileFor(enrollmentState,id),address:'PRIVATE ADDRESS '+id}));
  db.prepare('UPDATE portal_enrollment SET payload=? WHERE id=1').run(JSON.stringify(enrollmentState));
  for(const id of ['a','b'])db.prepare('INSERT INTO portal_documents (id,athlete_id,name,kind,mime_type,size,data,created_at) VALUES (?,?,?,?,?,?,?,?)').run('doc-'+id,id,'PRIVATE DOCUMENT '+id,'identification','application/pdf',1,'AA==',new Date().toISOString());
  const mounted=await app.request('http://localhost/api/workspace',{headers:headers('coach')},env);assert.equal(mounted.status,200);assert.equal((await mounted.json() as Snapshot).data.teams.length,1);
  const snapshot=await(await call('coach','/workspace')).json() as Snapshot;
  assert.deepEqual(snapshot.data.teams.map(t=>t.id),['team-a']);
  assert.deepEqual((await(await call('viewer','/workspace')).json() as Snapshot).data.teams.map(t=>t.id),['team-b']);
  assert.equal((await(await call('unassigned','/workspace')).json() as Snapshot).data.athletes.length,0);
  for(const path of ['/staff','/access','/communications/messages','/enrollment/documents/other','/enrollment/session-comments?sessionId=session-b'])assert.equal((await call('coach',path)).status,403,path);
  assert.deepEqual(await(await call('coach','/audit')).json(),{entries:[]});
  assert.equal((await call('coach','/enrollment/players',{athlete:w.athletes[1],revision:0})).status,403);
  assert.equal((await call('coach','/enrollment/profile',{athleteId:'b'})).status,403);
  snapshot.data.matches![0].playerStats![0].stats.goals=3;
  const saved=await call('coach','/workspace',{data:snapshot.data,revision:0,summary:'Own result'},'PUT');
  assert.equal(saved.status,200,await saved.clone().text());
  assert.deepEqual((await saved.json() as Snapshot).data.teams.map(t=>t.id),['team-a']);
  const full=await(await call('admin','/workspace')).json() as Snapshot;
  assert.equal(full.data.matches!.find(m=>m.id==='match-b')!.playerStats![0].stats.goals,99);
  assert.equal((await call('viewer','/workspace',{data:snapshot.data,revision:1,summary:'Forbidden'},'PUT')).status,403);
  snapshot.data.staffTeams={coach:['team-b']};
  assert.equal((await call('coach','/workspace',{data:snapshot.data,revision:1,summary:'Escalate'},'PUT')).status,403);
  // Enrollment reads and profile-save responses must also stay inside the team boundary.
  const enrollment=await call('coach','/enrollment/staff');assert.equal(enrollment.status,200);
  const enrollmentText=await enrollment.text();
  assert.ok(enrollmentText.includes('PRIVATE ADDRESS a'));assert.ok(!enrollmentText.includes('PRIVATE ADDRESS b'));assert.ok(!enrollmentText.includes('PRIVATE DOCUMENT b'));
  assert.equal((await call('coach','/enrollment/documents/doc-b')).status,403);
  assert.equal((await call('coach','/enrollment/documents/doc-a')).status,200);
  const playerSaved=await call('coach','/enrollment/players',{athlete:w.athletes[0],revision:1});
  assert.equal(playerSaved.status,200);assert.deepEqual((await playerSaved.json() as Snapshot).data.athletes.map(a=>a.id),['a']);
  const result=await(await call('coach','/workspace')).json() as Snapshot;
  assert.equal(result.data.athletes.length,1);
  const current=JSON.parse(db.prepare('SELECT payload FROM academy_workspace WHERE id=1').get()!.payload as string);current.staffTeams.coach=[];
  db.prepare('UPDATE academy_workspace SET payload=? WHERE id=1').run(JSON.stringify(current));
  assert.equal((await(await call('coach','/workspace')).json() as Snapshot).data.athletes.length,0);
  assert.equal((await call('coach','/enrollment/players',{athlete:w.athletes[0],revision:2})).status,403);
 }finally{db.close()}
});

test('tactical boards use sport formations only for suitable sports',()=>{
 assert.equal(Object.values(sportTactics('football').formations)[0].length,11);
 assert.equal(Object.values(sportTactics('basketball').formations)[0].length,5);
 assert.equal(sportTactics('tennis').surface,'net');
 assert.equal(sportTactics('swimming'),undefined);
});
