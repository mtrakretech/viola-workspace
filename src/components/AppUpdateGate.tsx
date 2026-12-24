import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { onLive } from '../lib/live';
import { isPhoneApp, neededUpdate, neededUpdateNow, useAndroidInstall, type AppUpdate, type InstallStep } from '../lib/appVersion';

const buttonText = (update: AppUpdate, step: InstallStep) => {
  if (update.system === 'ios') return 'Update in TestFlight';
  if (typeof step === 'number') return `Downloading ${step}%`;
  return step === 'failed' ? 'Try again' : 'Update Now';
};

/** An old phone app shows only this until it is updated. Nothing of the app shows before its version is known. */
export function AppUpdateGate({ children }: { children: React.ReactNode }) {
  const [checked, setChecked] = useState(() => !isPhoneApp());
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const { step, start } = useAndroidInstall();
  useEffect(() => {
    let ended = false; let retry = 0;
    const take = (answer: AppUpdate | null | 'unknown') => {
      if (ended) return;
      setChecked(true);
      // An iPhone that did not say its version may go on, but is asked again soon.
      if (answer === 'unknown') { clearTimeout(retry); retry = window.setTimeout(check, 10_000); } else setUpdate(answer);
    };
    const check = () => { if (isPhoneApp() && !document.hidden) void neededUpdateNow().then(take); };
    if (isPhoneApp()) void neededUpdate().then(take).then(check);
    // An open app hears of a release within seconds: scripts/release-app.sh marks the area "app".
    const stopLive = onLive(['app'], check);
    // Also when it comes back to the front, and every minute where live updates do not run (signed out).
    document.addEventListener('visibilitychange', check);
    const timer = setInterval(check, 60_000);
    return () => { ended = true; stopLive(); clearTimeout(retry); document.removeEventListener('visibilitychange', check); clearInterval(timer); };
  }, []);
  if (!checked) return null;
  if (!update) return <>{children}</>;
  const text = buttonText(update, step);
  const downloading = typeof step === 'number';
  const button: React.CSSProperties = { position: 'relative', overflow: 'hidden', width: '100%', minHeight: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, border: 0, borderRadius: 16, background: '#f4e8be', color: '#0b0b0b', font: '700 17px "Viola Eng", system-ui, sans-serif', textDecoration: 'none' };
  return (
    <main role="alertdialog" aria-labelledby="app-update-title" style={{ position: 'fixed', inset: 0, zIndex: 2147483000, overflowY: 'auto', background: '#0b0b0b', color: '#f5f5f5', display: 'grid', placeItems: 'center', padding: 'calc(env(safe-area-inset-top) + 24px) 24px calc(env(safe-area-inset-bottom) + 24px)' }}>
      <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, textAlign: 'center' }}>
        <img src="/viola-app-192-v2.png" alt="" width={84} height={84} style={{ borderRadius: 20 }} />
        <div>
          <h1 id="app-update-title" style={{ font: '700 26px/1.2 "Viola Eng", system-ui, sans-serif', color: '#f4e8be', margin: 0 }}>Update Viola</h1>
          <p style={{ font: '400 16px/1.5 "Viola Eng", system-ui, sans-serif', color: '#d0d0d0', margin: '10px 0 0' }}>New version of the app is ready.</p>
        </div>
        <div dir="rtl" lang="ckb">
          <h2 style={{ font: '700 22px/1.5 "Viola Krd", system-ui, sans-serif', color: '#f4e8be', margin: 0 }}>ڤیۆلا نوێ بکەرەوە</h2>
          <p style={{ font: '400 16px/1.8 "Viola Krd", system-ui, sans-serif', color: '#d0d0d0', margin: '4px 0 0' }}>وەشانێکی نوێی ئەپەکە ئامادەیە.</p>
        </div>
        {update.system === 'android' && start
          ? <button type="button" disabled={downloading} onClick={() => start(update.link)} style={button}>
              {downloading && <span aria-hidden style={{ position: 'absolute', inset: 0, background: '#cfc08a', transformOrigin: 'left', transform: `scaleX(${step / 100})`, transition: 'transform .3s' }} />}
              <Download size={20} aria-hidden style={{ position: 'relative' }} /> <span style={{ position: 'relative' }}>{text}</span>
            </button>
          : <a href={update.link} style={button}><Download size={20} aria-hidden /> {text}</a>}
      </div>
    </main>
  );
}
