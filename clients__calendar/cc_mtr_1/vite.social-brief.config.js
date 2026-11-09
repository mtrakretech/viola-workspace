import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({publicDir:false,
 base: '/clients-calendar/social-brief/build/',
 plugins: [tailwindcss()],
 build: {outDir:'public/social-brief/build',emptyOutDir:false,rollupOptions:{
 input:'resources/social-brief/css/app.css',
 output:{assetFileNames: asset => asset.names?.some(name=>name.endsWith('.css')) ? 'assets/interface.css' : 'assets/[name]-[hash][extname]'}
 }}
});
