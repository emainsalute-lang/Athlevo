'use client';

import {deleteApp,initializeApp} from 'firebase/app';
import {createUserWithEmailAndPassword,deleteUser,EmailAuthProvider,getAuth,reauthenticateWithCredential,updatePassword,updateProfile} from 'firebase/auth';
import {collection,doc,getDoc,getDocs,runTransaction,setDoc,Timestamp,addDoc,serverTimestamp,query,orderBy,limit,type DocumentReference,type Transaction} from 'firebase/firestore';
import {newCoachGuard,isCoachUnlocked,unlockCoach,lockCoach,nextCoachProof} from './coach-access';
import {teamInviteSchema,inviteCodeSchema,inviteAccountPatch} from './team-invites';
import {generateTeamLoginCode,teamLoginPassword} from './team-login';
import {z} from 'zod';
import {firebaseConfig,firebaseResetPassword,firebaseSignIn,firebaseSignOut,getFirebaseServices} from './firebase';
import {blankFirebaseWorkspace,combineTeamSnapshots,applyTeamProjection,firebaseFamilyMember,type FirebaseAccount} from './firebase-workspace';
import {emptyWorkspace,workspaceSchema,athleteSchema,updateAthlete,type Snapshot,type Workspace} from './domain';
import {teamWorkspace,mergeTeamWorkspace} from './team-access';
import {stampSessionCreators} from './session-feedback';
import {emptyEnrollment,profileFor,duplicates,ageOn,type EnrollmentState} from './enrollment';
import type {AuthState} from './auth-types';
import {firebaseSignupSchema,signupAccountRecord} from './firebase-registration';
import {withPrivateTeamWorkspace,privateWorkspacePath,readPrivateTeamWorkspace,checkPrivateWorkspaceSize} from './shared-team-workspace';

class PortalFailure extends Error{constructor(message:string,public status=400){super(message)}}
function fail(message:string,status=400):never{throw new PortalFailure(message,status)}
const clean=(value:unknown)=>JSON.parse(JSON.stringify(value));
const now=()=>new Date().toISOString();
const ref=(path:string)=>doc(getFirebaseServices().db,path);
const json=<T>(value:T,status=200)=>Response.json(value,{status});
type Manifest={parts:number;revision:number;updatedAt:string};
const rootPath='academy/main';

async function readSnapshot(path:string,tx?:Transaction):Promise<Snapshot|undefined>{
 if(!tx)return runTransaction(getFirebaseServices().db,current=>readSnapshot(path,current));
 const target=ref(path),meta=tx?await tx.get(target):await getDoc(target);
 if(!meta.exists())return;
 const manifest=meta.data() as Manifest;
 if(!Number.isInteger(manifest.parts)||manifest.parts<1||manifest.parts>16)fail('The saved academy records are invalid. Contact an administrator.');
 const parts=await Promise.all(Array.from({length:manifest.parts},(_,i)=>tx?tx.get(doc(target,'parts',String(i))):getDoc(doc(target,'parts',String(i)))));
 if(parts.some(p=>!p.exists()))fail('The academy records could not be loaded. Refresh and retry.',409);
 return {data:workspaceSchema.parse(JSON.parse(parts.map(p=>p.data()!.payload as string).join(''))),revision:manifest.revision,updatedAt:manifest.updatedAt};
}
function writeSnapshot(tx:Transaction,path:string,snapshot:Snapshot){
 const payload=JSON.stringify(snapshot.data),parts:string[]=[];
 // Split by Unicode characters; each part stays safely below Firestore's 1 MiB limit.
 let part='',bytes=0;
 for(const character of payload){const point=character.codePointAt(0)!;const size=point<128?1:point<2048?2:point<65536?3:4;if(bytes+size>500000){parts.push(part);part='';bytes=0}part+=character;bytes+=size}
 if(part)parts.push(part);
 if(parts.length>16)fail('This academy backup exceeds the supported record size.');
 const target=ref(path);tx.set(target,{parts:parts.length,revision:snapshot.revision,updatedAt:snapshot.updatedAt});
 parts.forEach((payload,index)=>tx.set(doc(target,'parts',String(index)),{payload}));
}

async function account():Promise<FirebaseAccount>{
 const {auth}=getFirebaseServices();await auth.authStateReady();const user=auth.currentUser;
 if(!user)fail('Sign in to continue.',401);
 const role=await getDoc(ref('accounts/'+user.uid));
 const record=role.data();
 const parsed=z.object({role:z.enum(['admin','coach','viewer','parent','player']),name:z.string().optional(),teamIds:z.array(z.string()).default([]),athleteIds:z.array(z.string()).default([])}).safeParse(record);
 const member=withPrivateTeamWorkspace({id:user.uid,name:parsed.success?parsed.data.name||user.displayName||user.email||'User':user.displayName||user.email||'User',email:user.email||'',role:parsed.success?parsed.data.role:'viewer',teamIds:parsed.success?parsed.data.teamIds:[],athleteIds:parsed.success?parsed.data.athleteIds:[]});
 if(member.workspaceMode==='shared'&&await isCoachUnlocked(user.uid,(await getDoc(ref(privateWorkspacePath(user.uid)))).data()||{}))member.role='admin';
 return member;
}
const administrator=(user:FirebaseAccount)=>{if(user.role!=='admin'||user.workspaceMode==='shared')fail('This action requires a separate academy staff account. Teammates can use your shared team login.',403)};
const editor=(user:FirebaseAccount)=>{if(!['admin','coach'].includes(user.role))fail('Your account has read-only access.',403)};

function privateRef(user:FirebaseAccount){
 if(user.workspaceMode!=='shared'||getFirebaseServices().auth.currentUser?.uid!==user.id)fail('Sign in to your team account.',401);
 return ref(privateWorkspacePath(user.id));
}
async function privateRecord(user:FirebaseAccount){return (await getDoc(privateRef(user))).data()||{}}

async function loadWorkspace(user:FirebaseAccount):Promise<Snapshot>{
 if(user.workspaceMode==='shared')return readPrivateTeamWorkspace(user.name,(await privateRecord(user)).sharedWorkspace);
 if(user.role==='admin'){
  const base=await readSnapshot(rootPath)||blankFirebaseWorkspace();
  const snapshots=await Promise.all(base.data.teams.map(async team=>({id:team.id,snapshot:await readSnapshot('teamWorkspaces/'+team.id)})));
  for(const {id,snapshot} of snapshots.filter(item=>!!item.snapshot).sort((a,b)=>a.snapshot!.updatedAt.localeCompare(b.snapshot!.updatedAt)))base.data=applyTeamProjection(base.data,snapshot!,id);
  base.revision+=snapshots.reduce((sum,item)=>sum+(item.snapshot?.revision||0),0);
  const members=await getDocs(collection(getFirebaseServices().db,'accounts'));
  base.data.staffTeams=Object.fromEntries(members.docs.filter(member=>['coach','viewer'].includes(member.data().role)).map(member=>[member.id,member.data().teamIds||[]]));
  return base;
 }
 if(!['coach','viewer'].includes(user.role))fail('Staff access required.',403);
 const catalog=await getDoc(ref('catalog/main'));
 const snapshots=(await Promise.all(user.teamIds.map(id=>readSnapshot('teamWorkspaces/'+id)))).filter((s):s is Snapshot=>!!s);
 return combineTeamSnapshots(snapshots,catalog.exists()?catalog.data() as {academy:string;sports:Workspace['sports']}:undefined);
}

async function saveWorkspace(user:FirebaseAccount,input:Snapshot['data'],revision:number,summary:string){
 editor(user);const next=workspaceSchema.parse(input);const db=getFirebaseServices().db;
 if(user.workspaceMode==='shared')return runTransaction(db,async tx=>{
  const target=privateRef(user),record=(await tx.get(target)).data()||{};
  const previous=readPrivateTeamWorkspace(user.name,record.sharedWorkspace);
  if(previous.revision!==revision)fail('Records changed in another session. Reload before saving.',409);
  const timestamp=now();stampSessionCreators(previous.data,next,user,timestamp);
  const result={data:next,revision:revision+1,updatedAt:timestamp};
  const sharedAudit=[{summary:user.name+': '+summary,createdAt:timestamp,revision:result.revision},...(record.sharedAudit||[])].slice(0,50);
  const updated={...record,sharedWorkspace:JSON.stringify(result),sharedAudit,...await nextCoachProof(user.id,record)};checkPrivateWorkspaceSize(updated);
  tx.set(target,updated);return result;
 });
 return runTransaction(db,async tx=>{
  // Re-read permissions inside the transaction so revocation invalidates a pending save.
  const permission=await tx.get(ref('accounts/'+user.id));
  if(!permission.exists()||permission.data().role!==user.role)fail('Your access changed. Sign in again.',403);
  if(user.role==='admin'){
   const root=await readSnapshot(rootPath,tx)||blankFirebaseWorkspace();
   const existing=await Promise.all(root.data.teams.map(async team=>({id:team.id,snapshot:await readSnapshot('teamWorkspaces/'+team.id,tx)})));
   if(root.revision+existing.reduce((sum,item)=>sum+(item.snapshot?.revision||0),0)!==revision)fail('Records changed in another session. Reload before saving.',409);
   const accounts=await getDocs(collection(db,'accounts'));
   const accountRecords=await Promise.all(accounts.docs.map(member=>tx.get(member.ref)));
   const profiles=await Promise.all(next.athletes.map(a=>tx.get(ref('profiles/'+a.id))));
   let previous=root.data;for(const item of existing)if(item.snapshot)previous=applyTeamProjection(previous,item.snapshot,item.id);
   const timestamp=now();stampSessionCreators(previous,next,user,timestamp);
   const result={data:next,revision:revision+1,updatedAt:timestamp};
   writeSnapshot(tx,rootPath,result);
   tx.set(ref('catalog/main'),clean({academy:next.academy,sports:next.sports,language:next.language}));
   for(const [index,athlete] of next.athletes.entries()){
    tx.set(ref('playerAccess/'+athlete.id),{teamIds:next.teams.filter(team=>team.members.includes(athlete.id)).map(team=>team.id)});
    tx.set(ref('familyPlayers/'+athlete.id),{payload:JSON.stringify(firebaseFamilyMember(next,athlete.id,profiles[index].data()?.profile)),active:true});
   }
   for(const old of root.data.athletes)if(!next.athletes.some(a=>a.id===old.id)){tx.delete(ref('familyPlayers/'+old.id));tx.delete(ref('playerAccess/'+old.id));}
   for(const team of next.teams)writeSnapshot(tx,'teamWorkspaces/'+team.id,{data:teamWorkspace(next,[team.id]),revision:0,updatedAt:timestamp});
   // Team access is managed independently of workspace snapshots. A stale
   // workspace save must never erase an invite accepted in another session.
   for(const member of accountRecords){const value=member.data();if(value&&['coach','viewer'].includes(value.role))tx.update(member.ref,{teamIds:(value.teamIds as string[]||[]).filter(id=>next.teams.some(t=>t.id===id))})}
   tx.set(ref('audit/'+crypto.randomUUID()),{summary:user.name+': '+summary,createdAt:timestamp,revision:result.revision});
   return result;
  }
  const ids=z.array(z.string()).parse(permission.data().teamIds||[]);
  const snapshots=(await Promise.all(ids.map(id=>readSnapshot('teamWorkspaces/'+id,tx)))).filter((s):s is Snapshot=>!!s);
  if(!snapshots.length)fail('An administrator must assign your team before you can save records.',403);
  const current=combineTeamSnapshots(snapshots,{academy:next.academy,sports:next.sports,language:next.language});
  if(current.revision!==revision)fail('Records changed in another session. Reload before saving.',409);
  const merged=mergeTeamWorkspace({...current.data,staffTeams:{[user.id]:ids}},next,user.id);
  const timestamp=now();stampSessionCreators(current.data,merged,user,timestamp);
  // Increment a single team revision so the aggregate revision advances once.
  for(const id of ids){const old=snapshots.find(s=>s.data.teams.some(t=>t.id===id));if(old)writeSnapshot(tx,'teamWorkspaces/'+id,{data:teamWorkspace(merged,[id]),revision:old.revision+(old===snapshots[0]?1:0),updatedAt:timestamp})}
  return {...combineTeamSnapshots(ids.map(id=>({data:teamWorkspace(merged,[id]),revision:0,updatedAt:timestamp})),{academy:next.academy,sports:next.sports,language:next.language}),revision:revision+1};
 });
}

async function createAccount(user:FirebaseAccount,input:Record<string,unknown>){
 administrator(user);
 const value=z.object({name:z.string().trim().min(2).max(100),email:z.email(),password:z.string().min(12).max(200),role:z.enum(['coach','viewer','parent','player']),athleteIds:z.array(z.string()).default([])}).parse(input);
 if(['parent','player'].includes(value.role)){
  const snapshot=await loadWorkspace(user);
  if(!value.athleteIds.length||value.athleteIds.some(id=>!snapshot.data.athletes.some(a=>a.id===id)))fail('Choose valid linked registrations.');
  if(value.role==='player'&&(value.athleteIds.length!==1||(ageOn(snapshot.data.athletes.find(a=>a.id===value.athleteIds[0])!.dob)??-1)<13))fail('Player accounts require one linked player aged 13 or older.');
 }
 const app=initializeApp(firebaseConfig,'create-user-'+crypto.randomUUID()),auth=getAuth(app);
 try{
  const created=await createUserWithEmailAndPassword(auth,value.email,value.password);
  try{await updateProfile(created.user,{displayName:value.name});await setDoc(ref('accounts/'+created.user.uid),{name:value.name,email:value.email,role:value.role,teamIds:[],athleteIds:value.athleteIds})}catch(error){await deleteUser(created.user);throw error}
  return {id:created.user.uid,name:value.name,email:value.email,role:value.role};
 }finally{await deleteApp(app)}
}

export async function firebaseRequest(path:string,init?:RequestInit):Promise<Response>{
 try{
  const url=new URL(path,window.location.origin),route=url.pathname,method=init?.method||'GET';
  const input=typeof init?.body==='string'?JSON.parse(init.body):{};
  const {auth,db}=getFirebaseServices();await auth.authStateReady();
  if(route==='/auth/session'){
   const user=auth.currentUser?await account():null;
   return json({user,mode:'local',provider:'firebase',setupRequired:false,recoveryEmailAvailable:true} satisfies AuthState);
  }
  if(route==='/auth/login'){
   lockCoach();
   try{await firebaseSignIn(String(input.email),await teamLoginPassword(String(input.password),input.loginCode))}catch(error){if(['auth/invalid-credential','auth/wrong-password'].includes((error as {code:string}).code))fail('The email, password or team login code is incorrect.',401);throw error}
   return json({user:await account(),mode:'local',provider:'firebase',setupRequired:false,recoveryEmailAvailable:true} satisfies AuthState);
  }
  if(route==='/auth/signup'){
   if(auth.currentUser)fail('Sign out before creating another account.',409);
   const registration=firebaseSignupSchema.parse(input);
   const createdLoginCode=generateTeamLoginCode();
   const created=await createUserWithEmailAndPassword(auth,registration.email,await teamLoginPassword(registration.password,createdLoginCode));
   try{
    await updateProfile(created.user,{displayName:registration.name});
    await setDoc(ref('accounts/'+created.user.uid),signupAccountRecord(registration));
   }catch(error){await deleteUser(created.user).catch(()=>{});throw error}
   const guard=await newCoachGuard(created.user.uid);
   await setDoc(ref(privateWorkspacePath(created.user.uid)),{coachRevision:guard.coachRevision,coachCommitment:guard.coachCommitment},{merge:true});
   const createdUser=await account();
   // Account creation must not leave a signed-in session behind. The creator
   // saves the generated code, then authenticates through the login form.
   await firebaseSignOut();
   return json({user:createdUser,mode:'local',provider:'firebase',setupRequired:false,recoveryEmailAvailable:true,createdLoginCode,createdCoachCode:guard.code},201);
  }
  if(route==='/auth/logout'){lockCoach();await firebaseSignOut();return json({ok:true})}
  if(route==='/auth/recovery/request'){try{await firebaseResetPassword(String(input.email))}catch(error){if(!['auth/user-not-found','auth/invalid-email'].includes((error as {code:string}).code))throw error}return json({message:'If this email has an account, Firebase will send password reset instructions.'})}
  const user=await account();
  if(route==='/auth/coach'){
   if(user.workspaceMode!=='shared')fail('Coach codes are used with shared team accounts.');
   if(method==='GET')return json({configured:!!(await privateRecord(user)).coachCommitment,unlocked:user.role==='admin'});
   if(method==='DELETE'){lockCoach(user.id);return json({ok:true})}
   if(input.setup===true){
    const guard=await newCoachGuard(user.id);
    await runTransaction(db,async tx=>{const target=privateRef(user),record=(await tx.get(target)).data()||{};if(record.coachCommitment)fail('A coach code already exists. Use the private code saved by your coach.');tx.set(target,{...record,coachRevision:guard.coachRevision,coachCommitment:guard.coachCommitment})});
    return json({createdCoachCode:guard.code});
   }
   try{await unlockCoach(user.id,z.string().min(1).parse(input.code),await privateRecord(user))}catch{fail('The private coach code is incorrect.',403)}
   return json({ok:true});
  }
  if(route==='/team/comments'){
   if(user.workspaceMode!=='shared')fail('Team discussion is available for shared team accounts.');
   const comments=collection(privateRef(user),'comments');
   if(method==='GET'){const rows=await getDocs(query(comments,orderBy('createdAt','desc'),limit(100)));return json({comments:rows.docs.map(row=>({id:row.id,...row.data(),createdAt:row.data().createdAt?.toDate?.().toISOString()||''})).reverse()})}
   const value=z.object({author:z.string().trim().min(1).max(100),body:z.string().trim().min(1).max(2000),kind:z.enum(['comment','question'])}).strict().parse(input);
   await addDoc(comments,{...value,createdAt:serverTimestamp()});return json({ok:true},201);
  }
  if(user.workspaceMode==='shared'&&user.role!=='admin'&&['/auth/team-code','/auth/password'].includes(route))fail('Only the coach can change account settings.',403);
  if(route==='/access/join'){
   const code=inviteCodeSchema.parse(input.code);
   await runTransaction(db,async tx=>{
    const target=ref('accounts/'+user.id),member=await tx.get(target),invitation=await tx.get(ref('teamInvites/'+code));
    if(!member.exists()||member.data().role!=='viewer'||member.data().teamIds?.length||member.data().athleteIds?.length)fail('This account already has access. Ask your administrator to change its teams.');
    if(!invitation.exists())fail('Invite code not found. Check the code with your academy.');
    const invite=invitation.data();
    const patch=inviteAccountPatch({role:invite.role,teamIds:invite.teamIds,enabled:invite.enabled,expiresAt:invite.expiresAt?.toMillis?.()},code);
    tx.update(target,patch);
   });
   return json({user:await account(),mode:'local',provider:'firebase',setupRequired:false,recoveryEmailAvailable:true} satisfies AuthState);
  }
  if(route==='/access/team-invites'){
   administrator(user);
   if(method==='POST'){
    const invite=teamInviteSchema.parse(input),snapshot=await loadWorkspace(user);
    if(invite.teamIds.some(id=>!snapshot.data.teams.some(team=>team.id===id)))fail('Choose existing teams.');
    const code=crypto.randomUUID().replaceAll('-',''),expiresAt=Timestamp.fromMillis(Date.now()+7*24*60*60*1000);
    await setDoc(ref('teamInvites/'+code),{...invite,enabled:true,expiresAt,createdBy:user.id});
    return json({code,role:invite.role,teamIds:invite.teamIds,enabled:true,expiresAt:expiresAt.toDate().toISOString()},201);
   }
   if(method==='DELETE'){
    const code=inviteCodeSchema.parse(input.code);
    await runTransaction(db,async tx=>{const target=ref('teamInvites/'+code);if(!(await tx.get(target)).exists())fail('Invite not found.');tx.update(target,{enabled:false})});
    return json({ok:true});
   }
   const invites=await getDocs(collection(db,'teamInvites'));
   return json({invites:invites.docs.map(row=>({code:row.id,...row.data(),expiresAt:row.data().expiresAt.toDate().toISOString()}))});
  }
  if(route==='/staff/teams'){
   administrator(user);
   const change=z.object({userId:z.string().min(1),teamIds:z.array(z.string().min(1)).max(100)}).strict().parse(input);
   const snapshot=await loadWorkspace(user);
   if(change.teamIds.some(id=>!snapshot.data.teams.some(team=>team.id===id)))fail('Choose existing teams.');
   await runTransaction(db,async tx=>{const target=ref('accounts/'+change.userId),member=await tx.get(target);if(!member.exists()||!['coach','viewer'].includes(member.data().role))fail('Choose a staff account.');tx.update(target,{teamIds:change.teamIds})});
   return json({ok:true});
  }
  if(route==='/auth/team-code'){
   if(!auth.currentUser?.email)fail('Sign in again.',401);
   const current=z.string().min(1).max(200).parse(input.current);
   await reauthenticateWithCredential(auth.currentUser,EmailAuthProvider.credential(auth.currentUser.email,await teamLoginPassword(current,input.loginCode)));
   const createdLoginCode=generateTeamLoginCode();
   await updatePassword(auth.currentUser,await teamLoginPassword(current,createdLoginCode));
   return json({createdLoginCode});
  }
  if(route==='/auth/password'){
   if(!auth.currentUser?.email)fail('Sign in again.',401);
   const password=z.string().min(12).max(200).parse(input.password);
   await reauthenticateWithCredential(auth.currentUser,EmailAuthProvider.credential(auth.currentUser.email,await teamLoginPassword(String(input.current),input.loginCode)));
   await updatePassword(auth.currentUser,await teamLoginPassword(password,input.loginCode));return json({ok:true});
  }
  if(route==='/auth/setup')fail('Create a team account from the sign-in page.',403);
  if(route==='/preferences'){
   const target=ref('preferences/'+user.id);
   if(method==='GET')return json({sportId:(await getDoc(target)).data()?.sportId||null});
   const sportId=z.string().min(1).parse(input.sportId);const w=await loadWorkspace(user);if(!w.data.sports.some(s=>s.id===sportId))fail('Choose a valid sport.');await setDoc(target,{sportId},{merge:true});return json({sportId});
  }
  if(route==='/workspace'){if(method==='GET')return json(await loadWorkspace(user));return json(await saveWorkspace(user,input.data,input.revision,input.summary))}
  if(route==='/audit'){if(user.workspaceMode==='shared')return json({entries:(await privateRecord(user)).sharedAudit||[]});if(user.role!=='admin')return json({entries:[]});const rows=await getDocs(collection(db,'audit'));return json({entries:rows.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>Number((b as Record<string,unknown>).revision||0)-Number((a as Record<string,unknown>).revision||0)).slice(0,25)})}
  if(route==='/staff'){if(user.workspaceMode==='shared'&&method==='GET')return json({users:[user]});administrator(user);if(method==='POST')return json({user:await createAccount(user,input)},201);const rows=await getDocs(collection(db,'accounts'));return json({users:rows.docs.map(d=>({id:d.id,...d.data()})).filter(d=>['admin','coach','viewer'].includes((d as FirebaseAccount).role))})}
  if(route==='/staff/role'){
   administrator(user);
   const change=z.object({userId:z.string().min(1),role:z.enum(['coach','viewer','parent','player'])}).strict().parse(input);
   await runTransaction(db,async tx=>{
    const target=ref('accounts/'+change.userId),record=await tx.get(target);
    if(!record.exists()||record.data().role==='admin')fail('Choose a non-administrator account.',403);
    tx.update(target,{role:change.role,...(['parent','player'].includes(change.role)?{teamIds:[],athleteIds:[]}:{athleteIds:[]})});
   });
   return json({ok:true});
  }
  if(route==='/enrollment/players'){
   editor(user);const snapshot=await loadWorkspace(user);if(snapshot.revision!==input.revision)fail('Records changed. Reload before saving.',409);
   const athlete=athleteSchema.parse(input.athlete);if(user.role!=='admin'&&!snapshot.data.athletes.some(a=>a.id===athlete.id))fail('This player is outside your assigned teams.',403);
   const previous=snapshot.data.athletes.find(a=>a.id===athlete.id);
   if(user.role!=='admin'&&previous&&(previous.sport!==athlete.sport||previous.category!==athlete.category))fail('An administrator must handle transfers between sports or age groups.',403);
   if(duplicates(snapshot.data,athlete,athlete.id).length&&!input.allowDuplicate)fail('A matching registration already exists.');
   athlete.photoId=previous?.photoId;athlete.photoData=previous?.photoData;
   if(input.photo){
    const photo=z.object({type:z.enum(['image/jpeg','image/png','image/webp']),data:z.string().max(90000).regex(/^[A-Za-z0-9+/]+=*$/)}).parse(input.photo);
    athlete.photoData='data:'+photo.type+';base64,'+photo.data;athlete.photoId=undefined;
   }else if(input.removePhoto){athlete.photoId=undefined;athlete.photoData=undefined;}
   updateAthlete(snapshot.data,athlete);return json(await saveWorkspace(user,snapshot.data,snapshot.revision,'Updated player profile'));
  }
  if(route==='/enrollment/staff'){
   const snapshot=await loadWorkspace(user),data=emptyEnrollment();
   if(user.workspaceMode==='shared'){
    const record=await privateRecord(user);
    if(record.sharedEnrollment)Object.assign(data,JSON.parse(record.sharedEnrollment));
    return json({data,revision:record.enrollmentRevision||0,accounts:[],documents:[],transfers:[]});
   }
   const rows=await Promise.all(snapshot.data.athletes.map(a=>getDoc(ref('profiles/'+a.id))));data.profiles=rows.filter(d=>d.exists()).map(d=>d.data()!.profile);
   let accounts:Record<string,unknown>[]=[];
   if(user.role==='admin'){const settings=await getDoc(ref('registration/main'));if(settings.exists())Object.assign(data,settings.data().state);accounts=(await getDocs(collection(db,'accounts'))).docs.filter(d=>['parent','player'].includes(d.data().role)).map(d=>({userId:d.id,...d.data()}));}
   return json({data,revision:0,accounts,documents:[],transfers:[]});
  }
  if(route==='/enrollment/accounts')return json({id:(await createAccount(user,input)).id},201);
  if(route==='/enrollment/accounts/links'){
   administrator(user);const ids=z.array(z.string()).parse(input.athleteIds),w=await loadWorkspace(user);if(ids.some(id=>!w.data.athletes.some(a=>a.id===id)))fail('Choose valid registrations.');
   const target=ref('accounts/'+String(input.userId)),entry=await getDoc(target);if(!entry.exists()||!['parent','player'].includes(entry.data().role))fail('Family account not found.');
   if(entry.data().role==='player'&&(ids.length>1||ids.some(id=>(ageOn(w.data.athletes.find(a=>a.id===id)!.dob)??-1)<13)))fail('Choose one player aged 13 or older.');
   await setDoc(target,{...entry.data(),athleteIds:ids});return json({ok:true});
  }
  if(route==='/enrollment/family'){
   if(!['parent','player'].includes(user.role))fail('A family account is required.',403);
   const rows=await Promise.all(user.athleteIds.map(id=>getDoc(ref('familyPlayers/'+id))));
   return json({academy:'Athlevo',members:rows.filter(row=>row.exists()&&row.data().active).map(row=>({...JSON.parse(row.data()!.payload),canEditContacts:false})),sessionComments:[],availability:[],absences:[],receipts:[],consents:[],applications:[],renewalNoticeDays:30});
  }
  if(route==='/enrollment/playbook/acknowledgements')return json({acknowledgements:[]});
  if(route==='/enrollment/profile'){
   editor(user);const snapshot=await loadWorkspace(user);if(!snapshot.data.athletes.some(a=>a.id===input.athleteId))fail('This player is outside your assigned teams.',403);
   if(user.workspaceMode==='shared'){
    await runTransaction(db,async tx=>{
     const target=privateRef(user),record=(await tx.get(target)).data()||{};
     const state:EnrollmentState=record.sharedEnrollment?JSON.parse(record.sharedEnrollment):emptyEnrollment();
     const profile={...profileFor(state,input.athleteId),...input};
     const index=state.profiles.findIndex(p=>p.athleteId===input.athleteId);
     if(index<0)state.profiles.push(profile);else state.profiles[index]=profile;
     const updated={...record,sharedEnrollment:JSON.stringify(state),enrollmentRevision:(record.enrollmentRevision||0)+1,...await nextCoachProof(user.id,record)};
     checkPrivateWorkspaceSize(updated);tx.set(target,updated);
    });return json({ok:true});
   }
   const state=emptyEnrollment();const profile={...profileFor(state,input.athleteId),...input};
   await runTransaction(db,async tx=>{tx.set(ref('profiles/'+input.athleteId),clean({teamIds:snapshot.data.teams.filter(t=>t.members.includes(input.athleteId)).map(t=>t.id),profile}));tx.set(ref('familyPlayers/'+input.athleteId),{payload:JSON.stringify(firebaseFamilyMember(snapshot.data,input.athleteId,profile)),active:true});});return json({ok:true});
  }
  if(route==='/enrollment/session-comments')return method==='GET'?json({comments:[]}):fail('Session comments are not available yet.');
  if(route==='/access')return json({tokens:[],emailConfigured:false,recoveryEmailAvailable:true,mode:'local'});
  if(route.startsWith('/access/'))fail('Use your shared team login. You can reset your password from the sign-in page.');
  fail('This feature is not available yet. Your saved records remain unchanged.',501);
 }catch(error){
  if(error instanceof PortalFailure)return json({error:error.message},error.status);
  if(error instanceof z.ZodError)return json({error:error.issues[0]?.message||'Check the form details.'},400);
  const code=(error as {code?:string}).code||'';
  if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found'].includes(code))return json({error:'The email, password or team login code is incorrect.'},401);
  if(error instanceof Error&&error.message==='Enter your complete team login code.')return json({error:error.message},400);
  if(code==='auth/email-already-in-use')return json({error:'An account already uses this email. Sign in or reset your password.'},409);
  if(['auth/invalid-email','auth/weak-password','auth/password-does-not-meet-requirements'].includes(code))return json({error:'Enter a valid email and a password that meets the account requirements.'},400);
  if(code==='auth/operation-not-allowed')return json({error:'Account creation is temporarily unavailable. Please contact support.'},503);
  if(code==='auth/too-many-requests')return json({error:'Too many sign-in attempts. Please try again later.'},429);
  if(code==='permission-denied')return json({error:'Your team records could not be opened. Sign out and sign in again, or contact support.'},403);
  if(error instanceof Error&&error.message.startsWith('This team workspace has reached its storage limit.'))return json({error:error.message},413);
  return json({error:'Could not complete this request. Check your connection and retry.'},503);
 }
}
