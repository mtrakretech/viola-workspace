import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const stage = mkdtempSync(path.join(tmpdir(), 'viola-hostinger-'));
const tracked = (repo) => execFileSync('git', ['-C', repo, 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).toString().split('\0').filter(Boolean);

function copyTracked(repo, destination, include = () => true) {
  for (const name of tracked(repo)) {
    if (!include(name)) continue;
    const source = path.join(repo, name);
    if (!statSync(source).isFile()) continue;
    const target = path.join(destination, name);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(source, target);
  }
}

const nodeFiles = name => /^(?:src\/|public\/|prisma\/|ocr-data\/|package(?:-lock)?\.json$|(?:next|vite|tailwind|postcss)\.config\.|tsconfig(?:\.[a-z]+)?\.json$|server\.js$|workspace-gateway\.cjs$|index\.html$)/.test(name)
  && !/(?:^|\/)(?:\.env[^/]*|[^/]+\.(?:key|pem|sqlite|db|sql|zip))$/i.test(name);
const copyApp = (name, dir) => copyTracked(root, path.join(stage, dir), file => file.startsWith(name + '/') && nodeFiles(file.slice(name.length + 1)));
copyApp('viola-ai', 'node');
copyApp('link-violakrd', 'node');
copyApp('logo-viola', 'node');
for (const dir of ['viola-ai','link-violakrd','logo-viola']) {
  // Upload the app directory itself, not the containing node directory.
  if (!statSync(path.join(stage,'node',dir,'server.js')).isFile()) throw new Error('Missing entry file: ' + dir);
  const app = path.join(stage,'node',dir);
  const packageFile = path.join(app,'package.json');
  const pkg = JSON.parse(readFileSync(packageFile,'utf8'));
  const load = `const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const file = path.join(os.homedir(), '.viola-workspace', 'config', '${dir}.json');
const values = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [key, value] of Object.entries(values)) if (/^[A-Z_]+$/.test(key) && typeof value === 'string' && key !== 'PORT' && key !== 'NODE_OPTIONS') process.env[key] = value;
`;
  writeFileSync(path.join(app,'hostinger-env.cjs'),load);
  const entry = path.join(app,'server.js');
  writeFileSync(entry, (pkg.type === 'module' ? "import './hostinger-env.cjs';\n" : "require('./hostinger-env.cjs');\n") + readFileSync(entry,'utf8'));
  pkg.scripts.build = "NODE_OPTIONS=--require=./hostinger-env.cjs " + pkg.scripts.build.replace('&& next build','&& NODE_OPTIONS=--require=./hostinger-env.cjs next build');
  if (dir === 'viola-ai') pkg.scripts.build += ' --webpack';
  // Shared Logo components are already compiled into the local dist build.
  if (dir === 'logo-viola') pkg.scripts.build = `node -e "require('node:fs').accessSync('dist/index.html')"`;
  writeFileSync(packageFile,JSON.stringify(pkg,null,2)+'\n');
}
const copyBuild = (source, destination) => cpSync(path.join(root, source), path.join(stage, destination), {
  recursive: true,
  filter: source => !path.basename(source).startsWith('.'),
});
copyBuild('dist', 'node/viola-ai/workspace-ui');
copyBuild('logo-viola/dist', 'node/logo-viola/dist');

const calendar = 'clients__calendar/cc_mtr_1/';
copyTracked(root, path.join(stage,'php/code'), name => name.startsWith(calendar)
  && /^(?:app\/|bootstrap\/|config\/|database\/(?:migrations|seeders)\/|public\/|resources\/views\/|routes\/|artisan$|composer\.(?:json|lock)$)/.test(name.slice(calendar.length))
  && !/(?:^|\/)(?:\.env[^/]*|[^/]+\.(?:key|pem|sqlite|db|sql|zip))$/i.test(name));
copyBuild(calendar + 'public/build', 'php/code/' + calendar + 'public/build');
copyTracked(path.join(root,'branding-viola'), path.join(stage,'php/code/branding-viola'), name => /^(?:app|public)\//.test(name));
copyTracked(path.join(root,'clientreport_violakrd'), path.join(stage,'php/code/clientreport_violakrd'), name => /^(?:app\/|assets\/|index\.(?:php|html)$|tailwind\.css$)/.test(name));
mkdirSync(path.join(stage,'php/code/scripts'), {recursive:true});
cpSync(path.join(root,'scripts/report-router.php'),path.join(stage,'php/code/scripts/report-router.php'));
cpSync(path.join(root,'deploy/hostinger/php'),path.join(stage,'php/site'),{recursive:true});
console.log(stage);
