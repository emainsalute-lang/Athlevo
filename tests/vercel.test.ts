import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@libsql/client';
import {libsqlBinding} from '../server/libsql';
import {migrateLibsql} from '../server/migrate-libsql';
import {vercelRequest} from '../server/vercel';
import type {Snapshot} from '../lib/domain';

test('libSQL adapter preserves atomic batches and D1 result metadata',async()=>{
 const client=createClient({url:'file::memory:'});
 try{
  await client.execute('CREATE TABLE items (id INTEGER PRIMARY KEY,value TEXT NOT NULL UNIQUE)');
  const db=libsqlBinding(client);
  const saved=await db.prepare('INSERT INTO items (value) VALUES (?)').bind('first').run();
  assert.equal(saved.meta.changes,1);
  assert.equal(await db.prepare('SELECT value FROM items WHERE id=?').bind(1).first('value'),'first');
  await assert.rejects(()=>db.batch([db.prepare('INSERT INTO items (value) VALUES (?)').bind('second'),db.prepare('INSERT INTO items (value) VALUES (?)').bind('first')]));
  assert.equal(await db.prepare('SELECT count(*) AS count FROM items').first('count'),1);
  assert.equal((await db.batch<{value:string}>([db.prepare('UPDATE items SET value=? WHERE id=1').bind('updated'),db.prepare('SELECT value FROM items')]))[1].results[0].value,'updated');
 }finally{client.close()}
});

test('production migrations initialize once and preserve existing records on restart',async()=>{
 const client=createClient({url:'file::memory:'});
 try{
  await migrateLibsql(client);
  assert.equal((await client.execute('PRAGMA user_version')).rows[0].user_version,7);
  await client.execute("INSERT INTO portal_users (id,name,email,role,created_at) VALUES ('admin','Admin','admin@example.test','admin','2026-11-30')");
  await migrateLibsql(client);
  assert.equal((await client.execute('SELECT count(*) AS count FROM portal_users')).rows[0].count,1);
  assert.ok((await client.execute("SELECT name FROM sqlite_master WHERE name='portal_deliveries'")).rows.length);
 }finally{client.close()}
});

test('Vercel API returns JSON configuration errors and uses secure email/password sessions',async()=>{
 const previousUrl=process.env.TURSO_DATABASE_URL,previousToken=process.env.TURSO_AUTH_TOKEN,previousProvider=process.env.NEXT_PUBLIC_AUTH_PROVIDER;
 const client=createClient({url:'file::memory:'});
 try{
  process.env.NEXT_PUBLIC_AUTH_PROVIDER='api';
  delete process.env.TURSO_DATABASE_URL;delete process.env.TURSO_AUTH_TOKEN;
  const missing=await vercelRequest(new Request('https://academy.example/api/auth/session'));
  assert.equal(missing.status,503);assert.equal((await missing.json() as {code:string}).code,'DATABASE_NOT_CONFIGURED');
  assert.equal(missing.headers.get('cache-control'),'no-store');
  process.env.TURSO_DATABASE_URL='libsql://example.turso.io';process.env.TURSO_AUTH_TOKEN='test-placeholder';
  await migrateLibsql(client);const db=libsqlBinding(client),load=async()=>db;
  const spoof={'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':'spoof@example.test'};
  const session=await vercelRequest(new Request('https://academy.example/api/auth/session',{headers:spoof}),load);
  assert.equal(session.status,200);assert.deepEqual(await session.json(),{user:null,mode:'local',setupRequired:true,recoveryEmailAvailable:false,denied:false});
  const password='Vercel-private-password-2026!';
  const setup=await vercelRequest(new Request('https://academy.example/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Administrator',email:'admin@example.test',password})}),load);
  assert.equal(setup.status,200,await setup.clone().text());
  const cookie=setup.headers.get('set-cookie')!;assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);
  const privateRequest=()=>new Request('https://academy.example/api/workspace',{headers:{Cookie:cookie.split(';')[0]}});
  const snapshot=await(await vercelRequest(privateRequest(),load)).json() as Snapshot;
  snapshot.data.academy='Persistent academy';
  const save=await vercelRequest(new Request('https://academy.example/api/workspace',{method:'PUT',headers:{Cookie:cookie.split(';')[0],'Content-Type':'application/json'},body:JSON.stringify({data:snapshot.data,revision:snapshot.revision,summary:'Save persistent record'})}),load);
  assert.equal(save.status,200,await save.clone().text());
  assert.equal((await(await vercelRequest(privateRequest(),async()=>libsqlBinding(client))).json() as Snapshot).data.academy,'Persistent academy');
  assert.equal((await vercelRequest(new Request('https://academy.example/api/workspace',{headers:spoof}),load)).status,401);
  const unavailable=await vercelRequest(new Request('https://academy.example/api/auth/session'),async()=>{throw Error('secret credential must not leak')});
  assert.equal(unavailable.status,503);assert.ok(!(await unavailable.text()).includes('secret credential'));
 }finally{
  client.close();
  if(previousUrl===undefined)delete process.env.TURSO_DATABASE_URL;else process.env.TURSO_DATABASE_URL=previousUrl;
  if(previousToken===undefined)delete process.env.TURSO_AUTH_TOKEN;else process.env.TURSO_AUTH_TOKEN=previousToken;
  if(previousProvider===undefined)delete process.env.NEXT_PUBLIC_AUTH_PROVIDER;else process.env.NEXT_PUBLIC_AUTH_PROVIDER=previousProvider;
 }
});

test('Firebase deployment bootstrap does not contact Turso or return its configuration error',async()=>{
 const provider=process.env.NEXT_PUBLIC_AUTH_PROVIDER;
 try{
  delete process.env.NEXT_PUBLIC_AUTH_PROVIDER;
  const unavailable=async():Promise<D1Database>=>{throw Error('SQL backend must not be loaded')};
  const response=await vercelRequest(new Request('https://aathlevo.vercel.app/api/auth/session'),unavailable);
  assert.equal(response.status,200);assert.equal(response.headers.get('x-athlevo-auth-provider'),'firebase');
  const text=await response.text();assert.ok(!text.includes('TURSO'));assert.equal(JSON.parse(text).provider,'firebase');
  const privateEndpoint=await vercelRequest(new Request('https://aathlevo.vercel.app/api/workspace'),unavailable);
  assert.equal(privateEndpoint.status,426);assert.equal((await privateEndpoint.json() as {code:string}).code,'CLIENT_UPDATE_REQUIRED');
  const health=await vercelRequest(new Request('https://aathlevo.vercel.app/api/health'),unavailable);
  assert.equal((await health.json() as {authProvider:string}).authProvider,'firebase');
 }finally{if(provider===undefined)delete process.env.NEXT_PUBLIC_AUTH_PROVIDER;else process.env.NEXT_PUBLIC_AUTH_PROVIDER=provider}
});
