import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import app from '../server/index';
import { sqliteBinding } from '../server/sqlite';
mkdirSync('outputs', { recursive: true });
const sqlite = new DatabaseSync('outputs/academy.sqlite');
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
const DB = sqliteBinding(sqlite);
const server = createServer(async (req, res) => { try {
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
    const request = new Request('http://127.0.0.1:8787' + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : Buffer.concat(chunks) });
    const response = await app.fetch(request, { DB });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
}
catch (e) {
    console.error(e);
    res.writeHead(500);
    res.end('Local API error');
} });
server.listen(8787, '127.0.0.1', () => console.log('Athlevo API: http://127.0.0.1:8787 | SQLite: outputs/academy.sqlite'));
process.on('SIGINT', () => server.close(() => { sqlite.close(); process.exit(0); }));
