import {createClient} from '@libsql/client/web';
import {api} from './api';
import {libsqlBinding} from './libsql';
import {migrateLibsql} from './migrate-libsql';
import type {PortalBindings} from './auth';
import {firebaseForHostname} from '../lib/firebase-mode';

let database:Promise<D1Database>|undefined;

async function persistentDatabase(){
 if(!database){
  database=(async()=>{
   const url=process.env.TURSO_DATABASE_URL,authToken=process.env.TURSO_AUTH_TOKEN;
   if(!url||!authToken)throw Error('Database configuration missing');
   if(!['libsql:','https:'].includes(new URL(url).protocol))throw Error('A secure remote database URL is required');
   const client=createClient({url,authToken,intMode:'number'});
   try{await migrateLibsql(client);return libsqlBinding(client)}catch(error){client.close();throw error}
  })().catch(error=>{database=undefined;throw error});
 }
 return database;
}

export async function vercelRequest(request:Request,loadDatabase:()=>Promise<D1Database>=persistentDatabase):Promise<Response>{
 const requestUrl=new URL(request.url);
 if(firebaseForHostname(requestUrl.hostname,process.env.NEXT_PUBLIC_AUTH_PROVIDER)){
  const headers={'Cache-Control':'no-store','X-Athlevo-Auth-Provider':'firebase'};
  const path=requestUrl.pathname.replace(/\/$/,'');
  if(path==='/api/auth/session'&&request.method==='GET'){
   // Public bootstrap only. Private records remain protected by Firebase Auth
   // and Firestore rules; this response does not authenticate an HTTP caller.
   return Response.json({user:null,mode:'local',provider:'firebase',setupRequired:false,recoveryEmailAvailable:true},{headers});
  }
  if(path==='/api/health'&&request.method==='GET')return Response.json({ok:true,authProvider:'firebase',storage:'firestore',commit:process.env.VERCEL_GIT_COMMIT_SHA||null},{headers});
  return Response.json({error:'The academy now uses Firebase. Refresh the page to use the updated sign-in and account creation forms.',code:'CLIENT_UPDATE_REQUIRED'},{status:426,headers});
 }
 if(!process.env.TURSO_DATABASE_URL||!process.env.TURSO_AUTH_TOKEN){
  return Response.json({error:'The academy database is not connected. An administrator must configure TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel, then redeploy.',code:'DATABASE_NOT_CONFIGURED'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
 try{
  const headers=new Headers(request.headers);
  // Vercel uses email/password sessions, never caller-supplied platform identities.
  for(const key of [...headers.keys()])if(key.startsWith('oai-authenticated-'))headers.delete(key);
  const safeRequest=new Request(request,{headers});
  const url=new URL(safeRequest.url);url.pathname=url.pathname.replace(/^\/api(?=\/|$)/,'')||'/';
  const bindings:PortalBindings={DB:await loadDatabase(),LOCAL_AUTH:true,
   PUBLIC_APP_URL:process.env.PUBLIC_APP_URL||new URL(request.url).origin,
   RESEND_API_KEY:process.env.RESEND_API_KEY,EMAIL_FROM:process.env.EMAIL_FROM,RESEND_WEBHOOK_SECRET:process.env.RESEND_WEBHOOK_SECRET,
   TWILIO_ACCOUNT_SID:process.env.TWILIO_ACCOUNT_SID,TWILIO_AUTH_TOKEN:process.env.TWILIO_AUTH_TOKEN,TWILIO_FROM_NUMBER:process.env.TWILIO_FROM_NUMBER,TWILIO_MESSAGING_SERVICE_SID:process.env.TWILIO_MESSAGING_SERVICE_SID,
  };
  return await api.fetch(new Request(url,safeRequest),bindings);
 }catch{
  return Response.json({error:'The academy database is unavailable. An administrator should check the Vercel database settings and database access.',code:'DATABASE_UNAVAILABLE'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}
