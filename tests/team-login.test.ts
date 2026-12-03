import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {generateTeamLoginCode,normalizeTeamLoginCode,teamLoginPassword} from '../lib/team-login';
import TeamLoginCode from '../components/team-login-code';

test('generated team login codes have 128 random bits and normalize for copy/paste',()=>{
 const first=generateTeamLoginCode(),second=generateTeamLoginCode();
 assert.match(first,/^[A-F0-9]{8}(-[A-F0-9]{8}){3}$/);assert.notEqual(first,second);
 assert.equal(normalizeTeamLoginCode(' '+first.toLowerCase()+' '),first.replaceAll('-','').toLowerCase());
 for(const bad of ['', '123456','z'.repeat(32)])assert.throws(()=>normalizeTeamLoginCode(bad));
});
test('Firebase credentials require both the correct password and team code',async()=>{
 const code=generateTeamLoginCode(),password='Team-secret-password-2026!';
 const credential=await teamLoginPassword(password,code);
 assert.match(credential,/^[a-f0-9]{64}$/);
 assert.equal(await teamLoginPassword(password,code.toLowerCase().replaceAll('-','')),credential);
 assert.notEqual(await teamLoginPassword(password,generateTeamLoginCode()),credential);
 assert.notEqual(await teamLoginPassword('Wrong-password',code),credential);
 assert.notEqual(await teamLoginPassword(password),credential);
 assert.notEqual(await teamLoginPassword(password,code),code);
 assert.equal(await teamLoginPassword(password),password);
});
test('new account code presentation requires saving the code before continuing',()=>{
 const markup=renderToStaticMarkup(createElement(TeamLoginCode,{code:generateTeamLoginCode(),email:'team@example.test',onContinue:()=>{}}));
 assert.ok(markup.includes('Keep this code safe.'));
 assert.ok(markup.includes('every time you sign in'));
 assert.ok(markup.includes('This code is shown once.'));
 assert.ok(markup.includes('disabled=""'));
});
test('signup code screen can lead to login while account settings keep their own action',()=>{
 const props={code:generateTeamLoginCode(),email:'team@example.test',onContinue:()=>{}};
 const signup=renderToStaticMarkup(createElement(TeamLoginCode,{...props,continueLabel:'Continue to login'}));
 assert.ok(signup.includes('Continue to login'));assert.ok(!signup.includes('Continue to team account'));
 const settings=renderToStaticMarkup(createElement(TeamLoginCode,props));
 assert.ok(settings.includes('Continue to team account'));
});
test('signup separates the shared login code from the private coach editing code',()=>{
 const markup=renderToStaticMarkup(createElement(TeamLoginCode,{code:generateTeamLoginCode(),coachCode:generateTeamLoginCode(),email:'team@example.test',onContinue:()=>{}}));
 assert.ok(markup.includes('Private coach code'));
 assert.ok(markup.includes('Keep this code to yourself'));
 assert.ok(markup.includes('keep the coach code private'));
});
