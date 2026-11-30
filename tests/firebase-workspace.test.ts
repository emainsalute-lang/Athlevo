import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,initialAthlete,workspaceSchema} from '../lib/domain';
import {teamWorkspace} from '../lib/team-access';
import {blankFirebaseWorkspace,combineTeamSnapshots,applyTeamProjection,firebaseFamilyMember} from '../lib/firebase-workspace';
import {emptyEnrollment,profileFor} from '../lib/enrollment';
import {usesFirebase} from '../lib/firebase-mode';

function fixture(){
 const w=emptyWorkspace(),sport=w.sports[0];
 w.athletes=['a','b'].map(id=>({...initialAthlete(sport),id,name:'Player '+id}));
 w.teams=['a','b'].map(id=>({id:'team-'+id,name:'Team '+id,sport:sport.id,category:sport.categories[0],coach:'Coach '+id,members:[id]}));
 w.matches=['a','b'].map(id=>({id:'match-'+id,team:'team-'+id,sport:sport.id,date:'2026-11-30',time:'17:00',opponent:'Opponent',competition:'League',venue:'Home',playerStats:[{athleteId:id,played:true,stats:{goals:id==='a'?1:99}}]}));
 w.staffTeams={staff:['team-a']};return w;
}

test('unassigned Firebase accounts receive a valid workspace with no private records',()=>{
 const empty=combineTeamSnapshots([]);
 assert.equal(workspaceSchema.safeParse(empty.data).success,true);
 assert.equal(empty.data.athletes.length,0);assert.equal(empty.data.teams.length,0);
 assert.equal(empty.revision,0);assert.equal(blankFirebaseWorkspace().data.academy,'Athlevo');
});
test('Firebase team snapshots keep statistics isolated and aggregate revisions',()=>{
 const w=fixture(),a={data:teamWorkspace(w,['team-a']),revision:2,updatedAt:'2026-11-30T10:00:00Z'},b={data:teamWorkspace(w,['team-b']),revision:3,updatedAt:'2026-11-30T11:00:00Z'};
 const own=combineTeamSnapshots([a],{academy:w.academy,sports:w.sports});
 assert.deepEqual(own.data.athletes.map(p=>p.id),['a']);assert.equal(own.data.matches?.[0].playerStats?.[0].stats.goals,1);
 assert.ok(!JSON.stringify(own).includes('Player b'));
 assert.equal(combineTeamSnapshots([a,b]).revision,5);
 assert.equal(own.data.drills,undefined);
});
test('coach Firebase projections merge without changing other teams or access',()=>{
 const w=fixture(),projection={data:teamWorkspace(w,['team-a']),revision:1,updatedAt:'2026-11-30T12:00:00Z'};
 projection.data.athletes[0].name='Updated own player';projection.data.matches![0].playerStats![0].stats.goals=4;
 const merged=applyTeamProjection(w,projection,'team-a');
 assert.equal(merged.athletes.find(p=>p.id==='a')?.name,'Updated own player');
 assert.equal(merged.matches?.find(m=>m.id==='match-b')?.playerStats?.[0].stats.goals,99);
 assert.deepEqual(merged.staffTeams,w.staffTeams);
 projection.data.athletes.push(w.athletes[1]);assert.throws(()=>applyTeamProjection(w,projection,'team-a'));
});

test('Firebase family projections omit private notes, other registrations, and unpublished reports',()=>{
 const w=fixture();w.athletes[0].notes='PRIVATE COACH NOTES';
 w.sessions=[{id:'session-a',team:'team-a',title:'Own training',date:'2026-11-30',time:'17:00',location:'Pitch',notes:'PRIVATE SESSION NOTES',attendance:{a:'Present',b:'Absent'}}];
 const profile={...profileFor(emptyEnrollment(),'a'),customValues:{private:'PRIVATE CUSTOM VALUE'},report:{text:'PRIVATE DEVELOPMENT REPORT',shared:false,author:'Coach',updatedAt:'2026-11-30'}};
 const member=firebaseFamilyMember(w,'a',profile)!;
 const serialized=JSON.stringify(member);
 for(const secret of ['PRIVATE COACH NOTES','PRIVATE SESSION NOTES','PRIVATE CUSTOM VALUE','PRIVATE DEVELOPMENT REPORT','Player b'])assert.ok(!serialized.includes(secret),secret);
 assert.equal(member.sessions[0].attendance,'Present');
 assert.equal(member.development,null);
 profile.report.shared=true;assert.equal(firebaseFamilyMember(w,'a',profile)?.development?.report?.text,'PRIVATE DEVELOPMENT REPORT');
});

test('removing a player from a Firebase team roster preserves the academy registration',()=>{
 const w=fixture(),data=teamWorkspace(w,['team-a']);
 data.teams[0].members=[];data.athletes=[];data.matches=[];
 const next=applyTeamProjection(w,{data,revision:1,updatedAt:'2026-11-30T12:00:00Z'},'team-a');
 assert.ok(next.athletes.some(a=>a.id==='a'));
 assert.equal(next.teams.find(t=>t.id==='team-a')?.members.length,0);
});

test('Vercel login selects Firebase while local development retains its existing API',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'window'),provider=process.env.NEXT_PUBLIC_AUTH_PROVIDER;
 try{
  delete process.env.NEXT_PUBLIC_AUTH_PROVIDER;
  Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{hostname:'aathlevo.vercel.app'}}});
  assert.equal(usesFirebase(),true);
  Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{hostname:'localhost'}}});assert.equal(usesFirebase(),false);
  process.env.NEXT_PUBLIC_AUTH_PROVIDER='firebase';assert.equal(usesFirebase(),true);
 }finally{
  if(previous)Object.defineProperty(globalThis,'window',previous);else Reflect.deleteProperty(globalThis,'window');
  if(provider===undefined)delete process.env.NEXT_PUBLIC_AUTH_PROVIDER;else process.env.NEXT_PUBLIC_AUTH_PROVIDER=provider;
 }
});
