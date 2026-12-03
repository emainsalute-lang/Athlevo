'use client';
import {doc,onSnapshot} from 'firebase/firestore';
import {getFirebaseServices} from './firebase';
import {listenToPrivateWorkspace,type LiveStatus} from './live-workspace';
import type {Snapshot} from './domain';

export function watchPrivateWorkspace(uid:string,onUpdate:(snapshot:Snapshot)=>void,onStatus:(status:LiveStatus)=>void){
 const {auth,db}=getFirebaseServices();
 if(auth.currentUser?.uid!==uid)throw Error('Sign in to your team account.');
 return listenToPrivateWorkspace(uid,(path,next,error)=>onSnapshot(doc(db,path),{includeMetadataChanges:true},snapshot=>next({payload:snapshot.data()?.sharedWorkspace,pending:snapshot.metadata.hasPendingWrites,cached:snapshot.metadata.fromCache}),error),onUpdate,onStatus);
}
