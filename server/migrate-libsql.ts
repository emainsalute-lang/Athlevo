import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import type {Client} from '@libsql/client';

const migrations=['0001_workspace','0002_portal_auth','0003_sport_workspace','0004_registration_family','0005_session_comments','0006_account_access','0007_operations'];

export async function migrateLibsql(client:Client){
 const existing=await client.execute('PRAGMA user_version');
 const initialVersion=Number(existing.rows[0]?.user_version||0);
 if(initialVersion>=migrations.length)return;
 // Load files before taking a database write lock. Next traces these into the function.
 const scripts=await Promise.all(migrations.map(name=>readFile(join(process.cwd(),'migrations',name+'.sql'),'utf8')));
 for(let version=initialVersion+1;version<=scripts.length;version++){
  const tx=await client.transaction('write');
  try{
   const state=await tx.execute('PRAGMA user_version');
   if(Number(state.rows[0]?.user_version||0)<version){
    await tx.executeMultiple(scripts[version-1]);
    await tx.execute('PRAGMA user_version='+version);
   }
   await tx.commit();
  }finally{tx.close()}
 }
}
