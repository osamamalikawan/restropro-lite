// Builds the web app as a standalone Node server for the RestroPro Server app.
//   npm run build:server   ->   .next/standalone/  (run with:  node server.js)
// Next's standalone output does not copy .next/static and public/, so this script does.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const run = spawnSync('npx', ['next', 'build'], {
  cwd: root, stdio: 'inherit', shell: true,
  env: { ...process.env, RP_STANDALONE: '1', NEXT_PUBLIC_RP_LOCAL: '1' },   // NEXT_PUBLIC_RP_LOCAL: only the server build skips the owner login
});
if (run.status !== 0) process.exit(run.status || 1);

const out = path.join(root, '.next', 'standalone');
if (!fs.existsSync(path.join(out, 'server.js'))) {
  console.error('Build finished but .next/standalone/server.js was not found.');
  process.exit(1);
}
fs.cpSync(path.join(root, '.next', 'static'), path.join(out, '.next', 'static'), { recursive: true });
if (fs.existsSync(path.join(root, 'public'))) fs.cpSync(path.join(root, 'public'), path.join(out, 'public'), { recursive: true });
console.log('\nServer build ready: ' + out);
