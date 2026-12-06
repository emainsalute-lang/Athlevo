import test from 'node:test';
import assert from 'node:assert/strict';
import {athleteSchema,initialAthlete,emptyWorkspace,workspaceSchema} from '../lib/domain';

test('profile photos survive a workspace save and reload',()=>{
 const workspace=emptyWorkspace();
 const player={...initialAthlete(workspace.sports[0]),name:'Photo player',photoData:'data:image/png;base64,aGVsbG8='};
 workspace.athletes.push(athleteSchema.parse(player));
 assert.equal(workspaceSchema.parse(JSON.parse(JSON.stringify(workspace))).athletes[0].photoData,player.photoData);
});
test('profile photos reject executable URLs and oversized payloads',()=>{
 const player={...initialAthlete(emptyWorkspace().sports[0]),name:'Photo player'};
 assert.equal(athleteSchema.safeParse({...player,photoData:'javascript:alert(1)'}).success,false);
 assert.equal(athleteSchema.safeParse({...player,photoData:'data:image/png;base64,'+'A'.repeat(100001)}).success,false);
});
