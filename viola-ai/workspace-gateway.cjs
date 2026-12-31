'use strict';

const { request: httpsRequest, Agent } = require('node:https');
const upstreamAgent = new Agent({ keepAlive: true, maxSockets: 8, maxFreeSockets: 2 });
// Report/media requests authenticate through this gateway; never queue their auth behind themselves.
const mediaAgent = new Agent({ keepAlive: true, maxSockets: 2, maxFreeSockets: 1 });
// Large files that PHP has to send itself. However slow the phones are, nobody else waits for them.
const filesAgent = new Agent({ keepAlive: true, maxSockets: 8, maxFreeSockets: 1 });
const authenticationAgent = new Agent({ keepAlive: true, maxSockets: 2, maxFreeSockets: 1 });
const { createReadStream } = require('node:fs');
const { stat, readFile, readdir, mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');

const hop = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'proxy-connection']);
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.ttf':'font/ttf', '.woff2':'font/woff2', '.mp4':'video/mp4', '.apk':'application/vnd.android.package-archive' };

function origin(value, label) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.href !== url.origin + '/') {
    throw new Error(label + ' must be an HTTPS origin');
  }
  return url.origin;
}

function headers(source) {
  const connection = String(source.connection || '').toLowerCase().split(',').map(v => v.trim());
  return Object.fromEntries(Object.entries(source).filter(([name]) => !hop.has(name) && !connection.includes(name)));
}

// Stories and chats: PHP only decides who may watch and names the file; the gateway sends it from disk. Through PHP a slow
// phone held a PHP process and one of the few upstream connections for the whole download, and everyone waited.
const uuid = '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';
const storyRoute = new RegExp(String.raw`^/clients-calendar/workspace/(?:stories/(?:ahead/)?\d+/(?:media|poster|audio)|chats/files/${uuid}(?:/preview)?)(?:[?]|$)`);
const storyFile = new RegExp(String.raw`^(?:stories/\d+|chats/${uuid})/(?:media|poster|audio)[.](mp4|m4a|webp|jpg)$`);
const storyTypes = { mp4:'video/mp4', m4a:'audio/mp4', webp:'image/webp', jpg:'image/jpeg' };

/** The part a player asked for: null for the whole file, false when it lies outside. */
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (match[1] && match[2] && Number(match[2]) < start) return null;
  return start < size && start <= end ? { start, end } : false;
}

/** False when the file is not here, so PHP can send it as before. */
async function sendStory(req, res, directory, name) {
  let file;
  try { file = await stat(path.join(directory, name)); } catch { return false; }
  if (!file.isFile()) return false;
  if (res.destroyed) return true;
  const etag = `"${file.size.toString(16)}-${Math.trunc(file.mtimeMs).toString(16)}"`;
  // Kept by the browser, but asked again each time: a deleted story or a signed-out person gets nothing.
  const head = { 'content-type': storyTypes[storyFile.exec(name)[1]], 'x-content-type-options':'nosniff', 'accept-ranges':'bytes', etag, 'cache-control':'private, no-cache' };
  if (String(req.headers['if-none-match'] || '').split(',').some(tag => tag.trim().replace(/^W\//, '') === etag)) { res.writeHead(304, head).end(); return true; }
  const range = req.headers['if-range'] && req.headers['if-range'] !== etag ? null : byteRange(req.headers.range, file.size);
  if (range === false) { res.writeHead(416, { ...head, 'content-range': `bytes */${file.size}` }).end(); return true; }
  const { start, end } = range || { start: 0, end: file.size - 1 };
  res.writeHead(range ? 206 : 200, { ...head, 'content-length': end - start + 1, ...(range ? { 'content-range': `bytes ${start}-${end}/${file.size}` } : {}) });
  if (req.method === 'HEAD' || !file.size) res.end();
  else await pipeline(createReadStream(path.join(directory, name), { start, end }), res).catch(() => res.destroy()); // players often stop halfway
  return true;
}

function relay(req, res, backend, route, publicOrigin, secret, stories = null, again = false) {
  // The destination comes only from deployment configuration; the request can only select a route.
  const outbound = headers(req.headers);
  for (const name of Object.keys(outbound)) {
    if (name === 'host' || name === 'forwarded' || name.startsWith('x-forwarded-') || name.startsWith('x-viola-')) delete outbound[name];
  }
  outbound['x-viola-workspace-key'] = secret;
  outbound['x-forwarded-host'] = new URL(publicOrigin).host;
  outbound['x-forwarded-proto'] = 'https';
  // The new apps say what they can do with the files of the chats.
  if (req.headers['x-viola-files'] === '2' && route.startsWith('/clients-calendar/workspace/chats')) outbound['x-viola-files'] = '2';
  if (stories) {
    outbound['x-viola-story-file'] = '1';
    outbound['x-viola-again'] = '1';
    for (const name of ['range', 'if-range', 'if-none-match', 'if-modified-since']) delete outbound[name];
  }
  const fail = () => {
    if (res.destroyed || res.writableEnded) return;
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'content-type':'text/plain', 'cache-control':'no-store' });
    res.end('Workspace service unavailable');
  };
  const authentication = /^\/clients-calendar\/workspace\/(?:session|report-clients)(?:[?]|$)/.test(route);
  const upstream = httpsRequest(backend, { path: route, method: req.method, headers: outbound, agent: authentication ? authenticationAgent : route.startsWith("/monthly-report/api/media?") ? mediaAgent : upstreamAgent, ...(again ? { agent: filesAgent } : {}), timeout: 25_000 }, reply => {
    const name = reply.headers['x-viola-story-file'];
    if (stories && reply.statusCode === 200 && storyFile.test(name || '')) {
      reply.resume(); // empty, so the connection is free again at once
      sendStory(req, res, stories, name).then(sent => { if (!sent) relay(req, res, backend, route, publicOrigin, secret, null, true); }).catch(fail);
      return;
    }
    if (stories && reply.statusCode === 200 && reply.headers['x-viola-again'] === '1') {
      reply.resume();
      if (!res.destroyed) relay(req, res, backend, route, publicOrigin, secret, null, true); // now with the part that was asked
      return;
    }
    const response = headers(reply.headers);
    // Never send a staff browser directly to a private backend on an upstream redirect.
    if (typeof response.location === 'string' && response.location.startsWith(backend + '/')) {
      response.location = publicOrigin + response.location.slice(backend.length);
    }
    if (req.headers.cookie || req.headers.authorization || response['set-cookie']) response['cache-control'] = 'private, no-store';
    res.writeHead(reply.statusCode || 502, response);
    pipeline(reply, res).catch(fail);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Upstream timeout')));
  upstream.on('error', fail);
  req.on('aborted', () => upstream.destroy());
  res.on('close', () => { if (!res.writableEnded) upstream.destroy(); });
  req.pipe(upstream);
}

async function staticFile(req, res, root, pathname, cacheControl) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (relative.split('/').some(part => part.startsWith('.'))) return false;
  const filename = path.resolve(root, relative);
  if (!filename.startsWith(root + path.sep)) return false;
  let file;
  try {
    file = await stat(filename);
    if (file.isDirectory() && pathname.endsWith('/')) return staticFile(req, res, root, pathname + 'index.html', cacheControl);
  } catch (error) {
    if (['ENOENT','ENOTDIR'].includes(error.code)) return false;
    throw error;
  }
  if (!file.isFile()) return false;
  const extension = path.extname(filename).toLowerCase();
  const type = types[extension] || ({'.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.avif':'image/avif','.woff':'font/woff'})[extension];
  if (!type) return false;
  // Without a validator, "no-cache" files are downloaded in full on every visit.
  const etag = `W/"${file.size.toString(16)}-${Math.trunc(file.mtimeMs).toString(16)}"`;
  const caching = { etag, 'cache-control': cacheControl || (pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable'
    : ['.ttf','.woff','.woff2'].includes(path.extname(filename)) ? 'public, max-age=86400, stale-while-revalidate=604800' : 'no-cache') };
  // Proxies may mark a compressed copy's tag, e.g. W/"abc-br" or W/"abc;br".
  const known = String(req.headers['if-none-match'] || '').split(',').map(tag => tag.trim().replace(/^W\//, '').replace(/[-;](?:br|gzip|gz|zstd)"$/, '"'));
  if (known.includes(etag.slice(2))) { res.writeHead(304, caching).end(); return true; }
  res.writeHead(200, { 'content-type': type, 'content-length': file.size, 'x-content-type-options':'nosniff', ...caching });
  if (req.method === 'HEAD') res.end();
  else await pipeline(createReadStream(filename), res);
  return true;
}

// When each area last changed (clients__calendar: app/Support/LiveSignal.php). Read from disk at most seven
// times a second for everyone together, so open apps can ask often without PHP or a database connection.
function liveSignal(directory) {
  let read = 0; let areas = Promise.resolve({});
  const look = async () => {
    const names = await readdir(directory).catch(() => []);
    const times = await Promise.all(names.map(name => stat(path.join(directory, name)).then(file => file.mtimeMs, () => 0)));
    return Object.fromEntries(names.map((name, index) => [name, times[index]]));
  };
  return async (req, res) => {
    if (!/(?:^|;\s*)viola_workspace_session=/.test(req.headers.cookie || '')) { res.writeHead(401, { 'cache-control':'no-store' }).end(); return; }
    // Whoever asks while it is being read waits for the same answer.
    if (Date.now() - read > 150) { read = Date.now(); areas = look(); }
    const body = JSON.stringify({ areas: await areas });
    res.writeHead(200, { 'content-type':'application/json', 'cache-control':'private, no-store' });
    res.end(body);
  };
}

// The apps below keep their data outside Laravel, so a successful save passing through here marks their area.
// Sign-ins, drafts, uploads on their own and visit counts are left out: they change nothing on screen.
const changes = [
  [/^\/branding-presentation\/api\.php$/, 'branding'],
  [/^\/monthly-report\/api\/workspace$/, 'report'],
  [/^\/logo-brief\/api\/(?:submissions|admin)(?:\/|$)/, 'logo'],
  [/^\/bio-link\/api\/(?:profile|admin\/profiles)(?:\/|$)/, 'bio'],
  [/^\/api\/(?:chat|conversations|clients|memory)(?:\/|$)/, 'ai'],
];
function markChanges(directory) {
  return (req, res) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return;
    const pathname = (req.url || '').split('?')[0];
    const area = changes.find(([pattern]) => pattern.test(pathname))?.[1];
    if (area) res.once('finish', () => {
      if (res.statusCode < 200 || res.statusCode > 299) return;
      // A missed mark only means the change shows on the next visit.
      mkdir(directory, { recursive: true }).then(() => writeFile(path.join(directory, area), String(Date.now()))).catch(() => {});
    });
  };
}

function workspaceGateway({ env = process.env, root = path.join(__dirname, 'workspace-ui') } = {}) {
  if (!env.VIOLA_WORKSPACE_ORIGIN) return null;
  const publicOrigin = origin(env.VIOLA_WORKSPACE_ORIGIN, 'VIOLA_WORKSPACE_ORIGIN');
  const php = origin(env.VIOLA_PHP_ORIGIN, 'VIOLA_PHP_ORIGIN');
  const bio = origin(env.VIOLA_BIO_ORIGIN, 'VIOLA_BIO_ORIGIN');
  const logo = origin(env.VIOLA_LOGO_ORIGIN, 'VIOLA_LOGO_ORIGIN');
  if (new Set([publicOrigin, php, bio, logo]).size !== 4) throw new Error('Workspace and service origins must be distinct');
  const secret = env.VIOLA_GATEWAY_KEY;
  if (!/^[a-f0-9]{64}$/i.test(secret || '')) throw new Error('VIOLA_GATEWAY_KEY must be a 32-byte hex secret');
  let localLogo = null;
  if (env.VIOLA_LOGO_LOCAL_MODULE) {
    const saved = { ...process.env };
    try { localLogo = require(env.VIOLA_LOGO_LOCAL_MODULE); }
    finally {
      for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  }

  const marks = env.VIOLA_PHP_CODE_ROOT ? path.resolve(env.VIOLA_PHP_CODE_ROOT, 'clients__calendar/cc_mtr_1/storage/app/live') : null;
  const live = marks ? liveSignal(marks) : null;
  const mark = marks ? markChanges(marks) : null;

  return async (req, res) => {
    const raw = req.url || '/';
    if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
      res.writeHead(400).end();
      return true;
    }
    const url = new URL(raw, publicOrigin);
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return true; }
    if (/%(?:2f|5c|00|25)/i.test(url.pathname) || /[\\\x00-\x1f\x7f]/.test(pathname)) {
      res.writeHead(400).end();
      return true;
    }
    const route = url.pathname + url.search;
    mark?.(req, res);
    // Only known public asset directories may bypass their PHP front controllers.
    // Private uploads and application routes continue through authorization.
    if (live && pathname === '/workspace-live' && req.method === 'GET') { await live(req, res); return true; }
    const codeRoot = env.VIOLA_PHP_CODE_ROOT;
    if (codeRoot) {
      const assets = [
        ['/clients-calendar/build/', 'clients__calendar/cc_mtr_1/public/build'],
        ['/clients-calendar/fonts/', 'clients__calendar/cc_mtr_1/public/fonts'],
        ['/clients-calendar/social-brief/', 'clients__calendar/cc_mtr_1/public/social-brief'],
        ['/monthly-report/assets/', 'clientreport_violakrd/assets'],
        ['/branding-presentation/assets/', 'branding-viola/public/assets'],
      ];
      for (const [prefix, directory] of assets) {
        if (pathname.startsWith(prefix) && await staticFile(req, res, path.resolve(codeRoot, directory), '/' + pathname.slice(prefix.length))) return true;
      }
      // Logos and avatars are already public and get a new random name on every upload. Through PHP they
      // queue behind each other and are never cached, which held up every page that shows them.
      const image = /^\/clients-calendar\/storage(\/(?:clients|settings|avatars)\/.+\.(?:png|jpe?g|webp|gif|svg))$/i.exec(pathname);
      if (image && await staticFile(req, res, path.resolve(codeRoot, 'clients__calendar/cc_mtr_1/storage/app/public'), image[1], 'private, max-age=86400, stale-while-revalidate=604800')) return true;
    }
    if (/^\/(?:clients-calendar|flux|livewire(?:-[a-zA-Z0-9]+)?|branding-presentation|monthly-report)(?:\/|$)/.test(url.pathname)) {
      const story = codeRoot && ['GET', 'HEAD'].includes(req.method) && storyRoute.test(route);
      relay(req, res, php, route, publicOrigin, secret, story ? path.resolve(codeRoot, 'clients__calendar/cc_mtr_1/storage/app/private') : null);
      return true;
    }
    if (/^\/bio-link(?:\/|$)/.test(url.pathname)) {
      relay(req, res, bio, route, publicOrigin, secret);
      return true;
    }
    if (/^\/logo-brief(?:\/|$)/.test(url.pathname)) {
      if (localLogo) {
        req.url = (url.pathname.slice('/logo-brief'.length) || '/') + url.search;
        req.headers['x-viola-workspace-key'] = secret;
        localLogo(req, res);
        return true;
      }
      relay(req, res, logo, (url.pathname.slice('/logo-brief'.length) || '/') + url.search, publicOrigin, secret);
      return true;
    }
    if (['/', '/index.html'].includes(pathname) && ['GET', 'HEAD'].includes(req.method)) {
      let page = await readFile(path.join(root, 'index.html'), 'utf8');
      try {
        const seo = await new Promise((resolve, reject) => {
          const upstream = httpsRequest(php, {
            path: '/clients-calendar/workspace/seo',
            headers: { 'x-viola-workspace-key': secret, accept: 'application/json' },
          }, reply => {
            let body = '';
            reply.setEncoding('utf8');
            reply.on('data', chunk => {
              body += chunk;
              if (body.length > 16384) upstream.destroy(new Error('Metadata response too large'));
            });
            reply.on('error', reject);
            reply.on('end', () => {
              try { resolve(reply.statusCode === 200 ? JSON.parse(body) : {}); }
              catch (error) { reject(error); }
            });
          });
          const timer = setTimeout(() => upstream.destroy(new Error('Metadata timeout')), 1500);
          upstream.on('close', () => clearTimeout(timer));
          upstream.on('error', reject);
          upstream.end();
        });
        const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
        const meta = (attribute, name, value) => value ? '<meta '+attribute+'="'+name+'" content="'+escape(value)+'">' : '';
        const safeUrl = value => typeof value === 'string' && value.startsWith('https://') ? value : '';
        const assetUrl = value => typeof value === 'string' && /^\/clients-calendar\/workspace\/seo-image\/[a-f0-9]{64}[.](png|jpg|webp)$/.test(value)
          ? publicOrigin + value : safeUrl(value);
        if (seo.title) {
          page = page.replace(/<title>[^<]*<[/]title>/i, () => '<title>'+escape(seo.title)+'</title>');
          page = page.replace(/<meta property="og:title"[^>]*>/g, '');
          if (seo.description) page = page.replace(/<meta (?:name="description"|property="og:description")[^>]*>/g, '');
          if (assetUrl(seo.favicon)) page = page.replace(/<link rel="icon"[^>]*>/g, '');
        }
        const canonical = safeUrl(seo.canonical) || publicOrigin + '/';
        const image = assetUrl(seo.image);
        page = page.replace(/<meta name="twitter:card"[^>]*>/g, '');
        const tags = [
          meta('name','robots',seo.robots === 'index' ? 'index,follow' : 'noindex,nofollow'),
          meta('name','theme-color',seo.theme_color || '#080808'),
          meta('name','description',seo.description),
          meta('property','og:title',seo.title),
          meta('property','og:description',seo.description),
          meta('property','og:url',canonical),
          meta('property','og:image',image),
          meta('property','og:image:secure_url',image),
          meta('property','og:image:alt',image && seo.image_alt),
          meta('name','twitter:card',image ? 'summary_large_image' : 'summary'),
          meta('name','twitter:title',seo.title),
          meta('name','twitter:description',seo.description),
          meta('name','twitter:image',image),
          meta('name','twitter:image:alt',image && seo.image_alt),
          '<link rel="canonical" href="'+escape(canonical)+'">',
          assetUrl(seo.favicon) ? '<link rel="icon" href="'+escape(assetUrl(seo.favicon))+'">' : '',
        ];
        page = page.replace('</head>', () => tags.join('')+'</head>');
      } catch {
        page = page.replace('</head>', '<meta name="robots" content="noindex,nofollow"></head>');
      }
      res.writeHead(200, { 'content-type':'text/html; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : page);
      return true;
    }
    return staticFile(req, res, root, pathname);
  };
}

module.exports = { workspaceGateway, privateFiles: { route: storyRoute, file: storyFile }, liveSignal, markChanges };
