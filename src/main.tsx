import './escapeCancel';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { RoleProvider } from './context/RoleContext';
import './index.css';
import { BrandingProvider } from './components/branding/WorkspaceBranding';

async function mount() {
await Promise.race([Promise.all([400,700,900].map(weight => document.fonts.load(weight + ' 16px "Viola Eng"'))), new Promise(resolve => setTimeout(resolve, 1500))]);
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/service-worker.js').catch(() => {});
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrandingProvider><RoleProvider><App /></RoleProvider></BrandingProvider>
  </StrictMode>,
);

}
void mount();
