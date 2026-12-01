import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const children = new Map();
let stopping = false;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function listening(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.setTimeout(1000);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => { socket.destroy(); resolve(false); });
  });
}

async function checkHttp(url, valid) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: 'manual' });
    return response.ok && await valid(response);
  } catch { return false; }
}

const services = [
  { name: 'Database', port: 3307, script: 'dev:db', check: () => {
    const admin = path.join(root, '.local-runtime/mysql/bin/mysqladmin');
    if (!existsSync(admin)) return false;
    return spawnSync(admin, ['--no-defaults', `--socket=${path.join(root, '.local-runtime/mysql.sock')}`, 'ping'], { stdio: 'ignore', timeout: 2000 }).status === 0;
  } },
  { name: 'Calendar', port: 3002, script: 'dev:calendar', check: () => checkHttp('http://127.0.0.1:3002/clients-calendar/workspace/session', async (r) => Object.hasOwn(await r.json(), 'user')) },
  { name: 'AI', port: 3001, script: 'start:ai', check: () => checkHttp('http://127.0.0.1:3001/api/health', async (r) => (await r.json()).status === 'ok') },
  { name: 'Logo', port: 3003, script: 'dev:logo', check: () => checkHttp('http://127.0.0.1:3003/api/health', async (r) => (await r.json()).database === true) },
  { name: 'Branding', port: 3004, script: 'dev:branding', check: async () => { try { const r = await fetch('http://127.0.0.1:3004/', { signal: AbortSignal.timeout(2000) }); return r.status === 403 && (await r.text()).includes('Viola Workspace super administrators'); } catch { return false; } } },
  { name: 'Report', port: 3005, script: 'dev:report', check: async () => { try { const r = await fetch('http://127.0.0.1:3005/', { signal: AbortSignal.timeout(2000) }); return r.status === 401 && (await r.json()).error === 'Sign in again before saving.'; } catch { return false; } } },
  { name: 'Bio Link', port: 3006, script: 'start:bio', check: () => checkHttp('http://127.0.0.1:3006/admin', async (r) => (await r.text()).includes('Workspace super administrator access required')) },
  { name: 'Workspace', port: 3000, script: 'dev:web', check: () => checkHttp('http://127.0.0.1:3000/', async (r) => (await r.text()).includes('Viola Workspace')) },
];

function stop() {
  if (stopping) return;
  stopping = true;
  console.log('\nStopping services started by this command…');
  for (const child of children.values()) {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* Already stopped. */ }
  }
  const timer = setTimeout(() => {
    for (const child of children.values()) { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }
    process.exit(process.exitCode || 0);
  }, 3000);
  timer.unref();
  if (!children.size) process.exit(process.exitCode || 0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

async function start(service, attempt = 0) {
  if (await listening(service.port)) {
    if (await service.check()) { console.log(`[${service.name}] Reusing existing service on ${service.port}`); return; }
    throw new Error(`Port ${service.port} is occupied, but the expected ${service.name} service did not respond. Stop the conflicting process and retry.`);
  }
  console.log(`[${service.name}] Starting on ${service.port}…`);
  const child = spawn('npm', ['run', service.script], { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  children.set(service.name, child);
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => process.stdout.write(`[${service.name}] ${data}`));
  child.on('error', (error) => { if (!stopping) console.error(`[${service.name}] ${error.message}`); });
  child.on('exit', (code, signal) => {
    children.delete(service.name);
    if (!stopping) {
      console.error(`[${service.name}] Stopped unexpectedly (${signal || code}).`);
      if (service.name === 'AI' || attempt < 3) {
        const delay = service.name === 'AI' ? Math.min(30000, 2000 * 2 ** Math.min(attempt, 4)) : 2000;
        setTimeout(() => { if (!stopping) start(service, attempt + 1).catch(error => console.error(error.message)); }, delay);
      }
      else console.error(`[${service.name}] Restart limit reached. Other services remain available.`);
    }
    else if (!children.size) process.exit(process.exitCode || 0);
  });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !stopping) {
    if (await service.check()) { console.log(`[${service.name}] Ready`); return; }
    await pause(500);
  }
  throw new Error(`${service.name} did not become ready. Check its output above and the local setup instructions.`);
}

try {
  for (const file of ['node_modules/vite/bin/vite.js', 'viola-ai/node_modules/next/dist/bin/next', 'logo-viola/node_modules/better-sqlite3', 'clients__calendar/cc_mtr_1/vendor/autoload.php', '.local-runtime/php/php', '.local-runtime/mysql/bin/mysqld']) {
    if (!existsSync(path.join(root, file))) throw new Error(`Missing ${file}. Install or restore the local dependencies; see CALENDAR_INTEGRATION.md.`);
  }
  if (!existsSync(path.join(process.env.HOME, 'branding-viola-local-data/branding.sqlite'))) throw new Error('Branding local data missing. Restore it outside the checkout; see branding-viola/README.md.');
  if (!existsSync(path.join(process.env.HOME, 'viola-report-local-data/report-studio.sqlite'))) throw new Error('Report local data missing. Restore it outside the checkout; see clientreport_violakrd/README.md.');
  if (!existsSync(path.join(root, 'viola-ai/.next/BUILD_ID'))) {
    const aiBuild = spawnSync('npm', ['run', 'build:ai'], { cwd: root, stdio: 'inherit' });
    if (aiBuild.status !== 0) throw new Error('AI build failed.');
  }
  console.log('[Logo] Building the logo app…');
  if (!existsSync(path.join(root, 'link-violakrd/.next/BUILD_ID'))) {
    const bioBuild = spawnSync('npm', ['run', 'build:bio'], { cwd: root, stdio: 'inherit' });
    if (bioBuild.status !== 0) throw new Error('Bio Link build failed.');
  }
  const build = spawnSync('npx', ['-y', '-p', 'node@22', '-c', 'npm run build'], { cwd: path.join(root, 'logo-viola'), stdio: 'inherit', env: { ...process.env, LOGO_BASE_PATH: '/logo-brief/' } });
  if (build.status !== 0) throw new Error('Logo app build failed. Check the output above.');
  if (!existsSync(path.join(root, 'clients__calendar/cc_mtr_1/public/build/manifest.json'))) {
    console.log('[Calendar] Building missing frontend assets…');
    const calendarBuild = spawnSync('npm', ['run', 'build'], { cwd: path.join(root, 'clients__calendar/cc_mtr_1'), stdio: 'inherit' });
    if (calendarBuild.status !== 0) throw new Error('Calendar frontend build failed. Check the output above.');
  }
  const failures = [];
  for (const service of services) {
    try { await start(service); } catch (error) { failures.push(service.name); console.error(error.message); }
  }
  if (failures.length) throw new Error('Unavailable services: ' + failures.join(', ') + '. Healthy services remain running.');
  const scheduler = spawn(path.join(root, '.local-runtime/php/php'), ['artisan', 'schedule:work'], { cwd: path.join(root, 'clients__calendar/cc_mtr_1'), detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  children.set('Scheduler', scheduler);
  scheduler.on('error', error => console.error('[Scheduler]', error.message));
  scheduler.on('exit', () => { children.delete('Scheduler'); if (!stopping) console.error('[Scheduler] Stopped; restart the workspace.'); });
  const queue = spawn('npm', ['run', 'dev:workspace-push'], { cwd: root, detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  children.set('Workspace Push', queue);
  queue.on('error', error => { console.error('[Workspace Push]', error.message); });
  queue.on('exit', () => {
    children.delete('Workspace Push');
    if (!stopping) console.error('[Workspace Push] Worker stopped. Restart it with npm run dev:workspace-push.');
    else if (!children.size) process.exit(process.exitCode || 0);
  });
  console.log('\nAll services are ready. Open http://localhost:3000/ (Ctrl+C stops services started here).');
} catch (error) {
  console.error(`\nStartup failed: ${error.message}`);
  process.exitCode = 1;
  if (!children.size) process.exit(1);
}
