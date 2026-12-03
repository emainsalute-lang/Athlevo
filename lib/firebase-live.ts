'use client';
import {doc,onSnapshot,collection,query,orderBy,limit} from 'firebase/firestore';
import {getFirebaseServices} from './firebase';
import {listenToPrivateWorkspace,type LiveStatus} from './live-workspace';
import type {Snapshot} from './domain';

export function watchPrivateWorkspace(uid:string,onUpdate:(snapshot:Snapshot)=>void,onStatus:(status:LiveStatus)=>void){
 const {auth,db}=getFirebaseServices();
 if(auth.currentUser?.uid!==uid)throw Error('Sign in to your team account.');
 return listenToPrivateWorkspace(uid,(path,next,error)=>onSnapshot(doc(db,path),{includeMetadataChanges:true},snapshot=>next({payload:snapshot.data()?.sharedWorkspace,pending:snapshot.metadata.hasPendingWrites,cached:snapshot.metadata.fromCache}),error),onUpdate,onStatus);
}

export type TeamMessage={id:string;author:string;body:string;kind:'comment'|'question';createdAt:string};
export function watchTeamComments(uid:string,onUpdate:(messages:TeamMessage[])=>void,onError:()=>void){
 const {auth,db}=getFirebaseServices();
 if(auth.currentUser?.uid!==uid)throw Error('Sign in to your team account.');
 const comments=query(collection(doc(db,'preferences',uid),'comments'),orderBy('createdAt','desc'),limit(100));
 return onSnapshot(comments,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.hasPendingWrites)return;
  onUpdate(snapshot.docs.map(row=>{const value=row.data();return {id:row.id,author:value.author,body:value.body,kind:value.kind,createdAt:value.createdAt?.toDate?.().toISOString()||''} as TeamMessage}).reverse());
 },onError);
}
