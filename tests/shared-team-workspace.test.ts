import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withPrivateTeamWorkspace,privateWorkspacePath,readPrivateTeamWorkspace,checkPrivateWorkspaceSize} from '../lib/shared-team-workspace';
import type {FirebaseAccount} from '../lib/firebase-workspace';

const pending:FirebaseAccount={id:'team-owner',name:'Invictus Basketball Academy',email:'owner@example.test',role:'viewer',teamIds:[],athleteIds:[]};

test('unassigned accounts manage their private workspace without global role changes',()=>{
 const shared=withPrivateTeamWorkspace(pending);
 assert.equal(shared.workspaceMode,'shared');assert.equal(shared.role,'viewer');assert.equal(withPrivateTeamWorkspace(pending,true).role,'admin');
 assert.equal(pending.role,'viewer');assert.deepEqual(pending.teamIds,[]);
 assert.equal(privateWorkspacePath(shared.id),'preferences/team-owner');
 for(const user of [{...pending,role:'admin' as const},{...pending,role:'coach' as const,teamIds:['team-a']},{...pending,role:'parent' as const,athleteIds:['child-a']},{...pending,teamIds:['team-a']}]){
  assert.equal(withPrivateTeamWorkspace(user),user);assert.equal(withPrivateTeamWorkspace(user).workspaceMode,undefined);
 }
});
test('private team workspaces start empty and cannot load another account namespace',()=>{
 const documents=new Map<string,string>();
 const first=readPrivateTeamWorkspace(pending.name);first.data.athletes=[];first.data.academy='Private team A';first.revision=1;
 documents.set(privateWorkspacePath('owner-a'),JSON.stringify(first));
 const a=readPrivateTeamWorkspace('A',documents.get(privateWorkspacePath('owner-a')));
 const b=readPrivateTeamWorkspace('B',documents.get(privateWorkspacePath('owner-b')));
 assert.equal(a.data.academy,'Private team A');assert.equal(b.data.academy,'B');assert.equal(b.revision,0);
 assert.deepEqual(b.data.teams,[]);assert.deepEqual(b.data.athletes,[]);
 assert.throws(()=>privateWorkspacePath('../academy/main'));
 assert.throws(()=>privateWorkspacePath(''));
});
test('private workspace reads validate saved records instead of replacing corrupt data',()=>{
 for(const value of ['bad json',JSON.stringify({revision:-1,updatedAt:'',data:{}}),42])assert.throws(()=>readPrivateTeamWorkspace('Team',value));
 const original=readPrivateTeamWorkspace('My Team');
 assert.deepEqual(readPrivateTeamWorkspace('Ignored',JSON.stringify(original)),original);
 checkPrivateWorkspaceSize({sportId:'basketball',sharedWorkspace:JSON.stringify(original)});
 assert.throws(()=>checkPrivateWorkspaceSize({payload:'x'.repeat(900001)}),/storage limit/);
});
