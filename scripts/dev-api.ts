import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import app from '../server/index';
import {runAutomations} from '../server/communications';
import { sqliteBinding } from '../server/sqlite';
mkdirSync('outputs', { recursive: true });
const sqlite = new DatabaseSync(process.env.ATHLEVO_DB_PATH || 'outputs/academy.sqlite');
sqlite.exec('PRAGMA journal_mode=WAL');
const version = sqlite.prepare('PRAGMA user_version').get() as {
    user_version: number;
};
if (version.user_version === 0) {
    sqlite.exec('BEGIN');
    try {
        sqlite.exec(readFileSync('migrations/0001_workspace.sql', 'utf8'));
        sqlite.exec('PRAGMA user_version=1; COMMIT');
    }
    catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
    }
}
if (version.user_version < 2) {
    sqlite.exec('BEGIN');
    try {
        sqlite.exec(readFileSync('migrations/0002_portal_auth.sql', 'utf8'));
        sqlite.exec('PRAGMA user_version=2; COMMIT');
    }
    catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
    }
}
if(version.user_version<3){sqlite.exec('BEGIN');try{sqlite.exec(readFileSync('migrations/0003_sport_workspace.sql','utf8'));sqlite.exec('PRAGMA user_version=3; COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}
if(version.user_version<4){sqlite.exec('BEGIN');try{sqlite.exec(readFileSync('migrations/0004_registration_family.sql','utf8'));sqlite.exec('PRAGMA user_version=4; COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}
if(version.user_version<5){sqlite.exec('BEGIN');try{sqlite.exec(readFileSync('migrations/0005_session_comments.sql','utf8'));sqlite.exec('PRAGMA user_version=5; COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}
if(version.user_version<6){sqlite.exec('BEGIN');try{sqlite.exec(readFileSync('migrations/0006_account_access.sql','utf8'));sqlite.exec('PRAGMA user_version=6; COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}
if(version.user_version<7){sqlite.exec('BEGIN');try{sqlite.exec(readFileSync('migrations/0007_operations.sql','utf8'));sqlite.exec('PRAGMA user_version=7; COMMIT')}catch(e){sqlite.exec('ROLLBACK');throw e}}
const DB = sqliteBinding(sqlite);
const port=Number(process.env.ATHLEVO_API_PORT||8787);
const server = createServer(async (req, res) => {
    try {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
            size += chunk.length;
            if (size > 2 * 1024 * 1024) {
                res.writeHead(413);
                res.end('Request too large');
                return;
            }
            chunks.push(chunk);
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers))
            if (value)
                headers.set(key, Array.isArray(value) ? value.join(',') : value);
        const request = new Request(`http://127.0.0.1:${port}` + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : Buffer.concat(chunks) });
        const response = await app.fetch(request, { DB, LOCAL_AUTH: true, PUBLIC_APP_URL: process.env.PUBLIC_APP_URL, RESEND_API_KEY: process.env.RESEND_API_KEY,RESEND_WEBHOOK_SECRET:process.env.RESEND_WEBHOOK_SECRET, EMAIL_FROM: process.env.EMAIL_FROM,TWILIO_ACCOUNT_SID:process.env.TWILIO_ACCOUNT_SID,TWILIO_AUTH_TOKEN:process.env.TWILIO_AUTH_TOKEN,TWILIO_FROM_NUMBER:process.env.TWILIO_FROM_NUMBER,TWILIO_MESSAGING_SERVICE_SID:process.env.TWILIO_MESSAGING_SERVICE_SID });
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
    }
    catch (e) {
        console.error(e);
        res.writeHead(500);
        res.end('Local API error');
    }
});
server.listen(port, '127.0.0.1', () => console.log(`Athlevo API: http://127.0.0.1:${port} | Local database ready`));
let processing=false;const automationTimer=setInterval(async()=>{if(processing)return;processing=true;try{await runAutomations({DB,LOCAL_AUTH:true,PUBLIC_APP_URL:process.env.PUBLIC_APP_URL,RESEND_API_KEY:process.env.RESEND_API_KEY,EMAIL_FROM:process.env.EMAIL_FROM,TWILIO_ACCOUNT_SID:process.env.TWILIO_ACCOUNT_SID,TWILIO_AUTH_TOKEN:process.env.TWILIO_AUTH_TOKEN,TWILIO_FROM_NUMBER:process.env.TWILIO_FROM_NUMBER,TWILIO_MESSAGING_SERVICE_SID:process.env.TWILIO_MESSAGING_SERVICE_SID})}catch{console.error('Reminder processing failed. Check migrations and provider configuration.')}finally{processing=false}},60000);automationTimer.unref();
process.on('SIGINT', () => server.close(() => { sqlite.close(); process.exit(0); }));
