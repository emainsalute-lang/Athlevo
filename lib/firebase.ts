'use client';

import {getApps,initializeApp,type FirebaseOptions} from 'firebase/app';
import {getAuth,sendPasswordResetEmail,signInWithEmailAndPassword,signOut} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

// Firebase web configuration is public. Access is controlled by Authentication
// and Firestore rules, never by keeping this API key secret.
export const firebaseConfig:FirebaseOptions={
 apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY||'AIzaSyAQCnmXw8xzAS9fspmnasfqTbxnVRto_4Q',
 authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN||'athlevo-15468.firebaseapp.com',
 projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID||'athlevo-15468',
 storageBucket:process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET||'athlevo-15468.firebasestorage.app',
 messagingSenderId:process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID||'961580004611',
 appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID||'1:961580004611:web:7e8f9be834a16d77aea536',
};

export function getFirebaseServices(){
 if(typeof window==='undefined')throw Error('Firebase client services must be used in the browser.');
 const app=getApps().find(value=>value.name==='athlevo-firebase')||initializeApp(firebaseConfig,'athlevo-firebase');
 return {app,auth:getAuth(app),db:getFirestore(app)};
}

export function firebaseSignIn(email:string,password:string){
 return signInWithEmailAndPassword(getFirebaseServices().auth,email.trim(),password);
}
export function firebaseSignOut(){return signOut(getFirebaseServices().auth)}
export function firebaseResetPassword(email:string){
 return sendPasswordResetEmail(getFirebaseServices().auth,email.trim());
}
