import {test} from 'node:test';
import assert from 'node:assert/strict';
import {teamInviteSchema,inviteCodeSchema,inviteAccountPatch} from '../lib/team-invites';

const code='0123456789abcdef0123456789abcdef';
const invite={role:'coach',teamIds:['team-a'],enabled:true,expiresAt:2000};

test('team codes grant exactly the preset staff role and teams',()=>{
 assert.deepEqual(inviteAccountPatch(invite,code,1000),{role:'coach',teamIds:['team-a'],accessCode:code});
 assert.deepEqual(inviteAccountPatch({...invite,role:'viewer'},code,1000).role,'viewer');
});
test('expired, revoked and malformed invitations grant no access',()=>{
 for(const change of [{enabled:false},{expiresAt:1000},{expiresAt:999},{expiresAt:NaN}])assert.throws(()=>inviteAccountPatch({...invite,...change},code,1000));
 for(const invalid of ['','1234','../accounts/admin','g'.repeat(32)])assert.equal(inviteCodeSchema.safeParse(invalid).success,false);
 assert.equal(inviteCodeSchema.parse(' '+code.toUpperCase()+' '),code);
});
test('team codes cannot grant administrator or family access or empty team access',()=>{
 for(const role of ['admin','parent','player'])assert.throws(()=>inviteAccountPatch({...invite,role},code,1000));
 assert.equal(teamInviteSchema.safeParse({role:'viewer',teamIds:[]}).success,false);
 assert.equal(teamInviteSchema.safeParse({role:'viewer',teamIds:['team-a'],athleteIds:['private-child']}).success,false);
 assert.equal(teamInviteSchema.safeParse({role:'viewer',teamIds:Array.from({length:21},(_,i)=>String(i))}).success,false);
});
