import {DatabaseSync} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {z} from 'zod';
async function main(){
const input=z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if(!input.success)throw Error('Usage: npm run recover:admin -- administrator@example.com');
const path=resolve(process.env.ATHLEVO_DB_PATH||'outputs/academy.sqlite');
if(!existsSync(path))throw Error('The local academy database does not exist.');
const url=new URL(process.env.PUBLIC_APP_URL||'http://127.0.0.1:3000');
if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('Use HTTPS or a loopback URL for PUBLIC_APP_URL.');
const db=new DatabaseSync(path);
try{
 if(!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='portal_access_tokens'").get())throw Error('Restart the local API to apply the account-access migration first.');
 const user=db.prepare("SELECT id FROM portal_users WHERE email=? AND role='admin' AND activated=1").get(input.data) as {id:string}|undefined;
 if(!user)throw Error('An active local administrator with this email was not found.');
 const bytes=crypto.getRandomValues(new Uint8Array(32)),token=Buffer.from(bytes).toString('hex'),hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex'),now=new Date().toISOString(),expiresAt=new Date(Date.now()+30*60000).toISOString();
 db.exec('BEGIN IMMEDIATE');
 try{db.prepare("UPDATE portal_access_tokens SET consumed_at=? WHERE user_id=? AND purpose='reset' AND consumed_at IS NULL").run(now,user.id);db.prepare('INSERT INTO portal_access_tokens (id,token_hash,user_id,purpose,expires_at,created_at,created_by) VALUES (?,?,?,?,?,?,?)').run(crypto.randomUUID(),hash,user.id,'reset',expiresAt,now,'local-operator');db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}
 console.log('Private administrator recovery link (single use; expires '+expiresAt+'):\n'+url.origin+'/account-access/#token='+token);
}finally{db.close()}

}
void main().catch(error=>{console.error(error instanceof Error?error.message:String(error));process.exitCode=1});
