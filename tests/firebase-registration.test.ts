import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import Login from '../components/login';
import {firebaseSignupSchema,signupAccountRecord} from '../lib/firebase-registration';
import type {AuthState} from '../lib/auth-types';

const registration={name:'New Coach',email:' Coach@Example.test ',password:'New-user-password-2026!',requestedTeam:'Team A',requestedRole:'coach'};

test('public Firebase signup stores a pending viewer and no team or family access',()=>{
 const parsed=firebaseSignupSchema.parse(registration),record=signupAccountRecord(parsed);
 assert.equal(record.email,'coach@example.test');assert.equal(record.role,'viewer');
 assert.deepEqual(record.teamIds,[]);assert.deepEqual(record.athleteIds,[]);
 assert.equal(record.requestedTeam,'Team A');assert.equal(record.requestedRole,'coach');
 assert.ok(!('password' in record));
});
test('signup rejects requests to choose privileged roles or access other teams',()=>{
 for(const fields of [{role:'admin'},{teamIds:['other-team']},{athleteIds:['private-player']},{requestedRole:'admin'},{password:'short'}])assert.equal(firebaseSignupSchema.safeParse({...registration,...fields}).success,false);
 const parsed=firebaseSignupSchema.parse(registration);
 const malicious={...parsed,role:'admin',teamIds:['other-team']};
 assert.deepEqual(signupAccountRecord(malicious).teamIds,[]);assert.equal(signupAccountRecord(malicious).role,'viewer');
});
test('Firebase login offers team signup and requires a saved code for new account sign-in',()=>{
 const auth:AuthState={user:null,mode:'local',provider:'firebase',setupRequired:false};
 const props={auth,onSignedIn:()=>{},onRetry:()=>{}};
 const signin=renderToStaticMarkup(createElement(Login,props));
 assert.ok(signin.includes('New user? Create account'));assert.ok(!signin.includes('name="confirm"'));
 const signup=renderToStaticMarkup(createElement(Login,{...props,initialMode:'create-account'}));
 for(const field of ['name','email','password','confirm'])assert.ok(signup.includes('name="'+field+'"'),field);
 assert.ok(signin.includes('name="loginCode"'));assert.ok(signin.includes('My account does not have a login code yet'));
 assert.ok(signup.includes('Create your team account'));assert.ok(signup.includes('team login code'));
 assert.ok(!signup.includes('Create administrator account'));
 const hosted=renderToStaticMarkup(createElement(Login,{...props,auth:{user:null,mode:'hosted',setupRequired:false}}));
 assert.ok(!hosted.includes('New user? Create account'));
});
