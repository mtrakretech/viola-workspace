import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { needsAppUpdate, updateLink } from '../lib/appVersion';

/** An old iPhone app shows only this until it is updated. Checked again whenever the app comes back to the front. */
export function AppUpdateGate({ children }: { children: React.ReactNode }) {
  const [old, setOld] = useState(false);
  useEffect(() => {
    const check = () => { if (!document.hidden) void needsAppUpdate().then(setOld); };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  if (!old) return <>{children}</>;
  return (
    <main role="alertdialog" aria-labelledby="app-update-title" style={{ position: 'fixed', inset: 0, zIndex: 2147483000, overflowY: 'auto', background: '#0b0b0b', color: '#f5f5f5', display: 'grid', placeItems: 'center', padding: 'calc(env(safe-area-inset-top) + 24px) 24px calc(env(safe-area-inset-bottom) + 24px)' }}>
      <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, textAlign: 'center' }}>
        <img src="/viola-app-192-v2.png" alt="" width={84} height={84} style={{ borderRadius: 20 }} />
        <div>
          <h1 id="app-update-title" style={{ font: '700 26px/1.2 "Viola Eng", system-ui, sans-serif', color: '#f4e8be', margin: 0 }}>Update Viola</h1>
          <p style={{ font: '400 16px/1.5 "Viola Eng", system-ui, sans-serif', color: '#d0d0d0', margin: '10px 0 0' }}>A new version of the app is ready. Update it to continue.</p>
        </div>
        <div dir="rtl" lang="ckb">
          <h2 style={{ font: '700 22px/1.5 "Viola Krd", system-ui, sans-serif', color: '#f4e8be', margin: 0 }}>ڤیۆلا نوێ بکەرەوە</h2>
          <p style={{ font: '400 16px/1.8 "Viola Krd", system-ui, sans-serif', color: '#d0d0d0', margin: '4px 0 0' }}>وەشانێکی نوێی ئەپەکە ئامادەیە. بۆ بەردەوامبوون نوێی بکەرەوە.</p>
        </div>
        <a href={updateLink} style={{ width: '100%', minHeight: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, background: '#f4e8be', color: '#0b0b0b', font: '700 17px "Viola Eng", system-ui, sans-serif', textDecoration: 'none' }}>
          <Download size={20} aria-hidden /> Update in TestFlight
        </a>
        <p style={{ font: '400 14px/1.5 "Viola Eng", system-ui, sans-serif', color: '#a6a6a6', margin: 0 }}>In TestFlight, choose Viola and tap Update. Then open the app again.</p>
      </div>
    </main>
  );
}
