import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newCoachGuard,coachCommitment,coachToken,verifyCoachCode,unlockCoach,isCoachUnlocked,nextCoachProof,lockCoach} from '../lib/coach-access';

test('shared login does not unlock coaching and wrong private codes cannot unlock it',async()=>{
 lockCoach();const guard=await newCoachGuard('academy-a');
 assert.equal(await isCoachUnlocked('academy-a',guard),false);
 assert.equal(await verifyCoachCode('academy-a',guard.code,guard),true);
 const wrong=await newCoachGuard('academy-a');
 await assert.rejects(unlockCoach('academy-a',wrong.code,guard));
 await assert.rejects(nextCoachProof('academy-a',guard));
 assert.equal(await verifyCoachCode('academy-b',guard.code,guard),false);
});
test('coach writes consume a proof and prevent replay of a previously visible proof',async()=>{
 lockCoach();const guard=await newCoachGuard('academy-a');
 await unlockCoach('academy-a',guard.code,guard);
 const first=await nextCoachProof('academy-a',guard);
 assert.equal(await coachCommitment(first.coachProof),guard.coachCommitment);
 assert.equal(first.coachRevision,1);
 assert.notEqual(first.coachCommitment,guard.coachCommitment);
 assert.notEqual(await coachCommitment(first.coachProof),first.coachCommitment);
 assert.equal(await isCoachUnlocked('academy-a',first),true);
 const second=await nextCoachProof('academy-a',first);
 assert.equal(await coachCommitment(second.coachProof),first.coachCommitment);
 assert.notEqual(first.coachProof,second.coachProof);
 assert.notEqual(await coachCommitment(first.coachProof),second.coachCommitment);
 lockCoach('academy-a');assert.equal(await isCoachUnlocked('academy-a',second),false);
 await assert.rejects(nextCoachProof('academy-a',second));
});
test('proofs are scoped to an account and revision and code unlock does not persist after locking',async()=>{
 const guard=await newCoachGuard('academy-a');
 assert.notEqual(await coachToken(guard.code,'academy-a',0),await coachToken(guard.code,'academy-a',1));
 assert.notEqual(await coachToken(guard.code,'academy-a',0),await coachToken(guard.code,'academy-b',0));
 await unlockCoach('academy-a',guard.code,guard);lockCoach();
 assert.equal(await isCoachUnlocked('academy-a',guard),false);
 await assert.rejects(coachToken(guard.code,'academy-a',-1));
});
