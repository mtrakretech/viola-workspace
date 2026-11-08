import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
          '@': import.meta.dirname,
      },
    },
    server: {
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
