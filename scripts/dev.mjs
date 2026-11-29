import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const services = [
  ['web', ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1']],
  ['api', ['--env-file-if-exists=.env', '--watch', '--import', 'tsx', 'scripts/dev-api.ts']],
];
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
  process.exitCode = code;
}

for (const [name, args] of services) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
  children.push(child);
  child.on('error', error => {
    console.error(`${name} server failed to start:`, error);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (stopping) return;
    console.error(`${name} server exited${signal ? ` after ${signal}` : ` with code ${code}`}. Stopping the other server.`);
    stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
