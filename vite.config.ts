import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import { createReadStream, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { liveSignal, markChanges } = createRequire(import.meta.url)('./viola-ai/workspace-gateway.cjs');

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), {
      name: 'calendar-public-assets',
      configureServer(server) {
        const roots = {
          '/clients-calendar/storage/clients/': path.resolve('clients__calendar/cc_mtr_1/storage/app/public/clients'),
          '/clients-calendar/storage/settings/': path.resolve('clients__calendar/cc_mtr_1/storage/app/public/settings'),
          '/clients-calendar/storage/avatars/': path.resolve('clients__calendar/cc_mtr_1/storage/app/public/avatars'),
          '/clients-calendar/build/assets/': path.resolve('clients__calendar/cc_mtr_1/public/build/assets'),
          '/build/assets/': path.resolve('clients__calendar/cc_mtr_1/public/build/assets'),
        };
        const types: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mjs': 'application/javascript' };
        const marks = path.resolve('clients__calendar/cc_mtr_1/storage/app/live');
        const live = liveSignal(marks); const mark = markChanges(marks);
        server.middlewares.use((req, res, next) => { mark(req, res); next(); });
        server.middlewares.use('/workspace-live', (req, res) => { void live(req, res); });
        server.middlewares.use((req, res, next) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') return next();
          let pathname: string;
          try { pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname); } catch { return next(); }
          const entry = Object.entries(roots).find(([prefix]) => pathname.startsWith(prefix));
          if (!entry) return next();
          try {
            const [prefix, base] = entry;
            const root = realpathSync(base);
            const file = realpathSync(path.resolve(root, pathname.slice(prefix.length)));
            const type = types[path.extname(file).toLowerCase()];
            if (!file.startsWith(root + path.sep) || !type) return next();
            const stat = statSync(file);
            if (!stat.isFile()) return next();
            const etag = `"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
            res.setHeader('Content-Type', type);
            res.setHeader('ETag', etag);
            res.setHeader('Cache-Control', prefix.includes('/build/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
            if (req.headers['if-none-match'] === etag) { res.statusCode = 304; return res.end(); }
            res.setHeader('Content-Length', stat.size);
            if (req.method === 'HEAD') return res.end();
            createReadStream(file).on('error', () => res.destroy()).pipe(res);
          } catch { next(); }
        });
      },
    }],
    // src/lib/appVersion.ts: which phone apps are too old, known without asking the server.
    define: { __APP_VERSIONS__: readFileSync(path.resolve('public/app-versions.json'), 'utf8') },
    resolve: {
      alias: {
          '@': import.meta.dirname,
      },
    },
    server: {
      https: process.env.VIOLA_LAN_TLS_CERT && process.env.VIOLA_LAN_TLS_KEY ? {
        cert: readFileSync(process.env.VIOLA_LAN_TLS_CERT),
        key: readFileSync(process.env.VIOLA_LAN_TLS_KEY),
      } : undefined,
      // Serve the embedded AI app through the workspace origin in local development.
      // Next.js owns these routes; the workspace itself is a single-page Vite app.
      proxy: { '/clients-calendar': { target: 'http://127.0.0.1:3002' }, '/logo-brief': { target: 'http://127.0.0.1:3003', rewrite: (path) => path.replace(/^\/logo-brief/, '') }, '/branding-presentation': { target: 'http://127.0.0.1:3004', rewrite: (path) => path.replace(/^\/branding-presentation/, '') || '/' }, '/monthly-report': { target: 'http://127.0.0.1:3005', rewrite: (path) => path.replace(/^\/monthly-report/, '') || '/' }, '/flux': { target: 'http://127.0.0.1:3002' }, '/livewire': { target: 'http://127.0.0.1:3002' }, ...Object.fromEntries(
        ['^/chat(?:/|\\?|$)', '^/login(?:/|\\?|$)', '^/signup(?:/|\\?|$)', '^/pending-approval(?:/|\\?|$)', '^/memory(?:/|\\?|$)', '^/developer(?:/|\\?|$)', '^/admin(?:/|\\?|$)', '^/api(?:/|\\?|$)', '^/mcp(?:/|\\?|$)', '^/_next(?:/|\\?|$)']
          .map((route) => [route, { target: 'http://127.0.0.1:3001', ws: true }]),
      ) },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
