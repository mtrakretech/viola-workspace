import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { neededUpdate, useAndroidInstall, type AppUpdate, type InstallStep } from '../lib/appVersion';

const words = (step: InstallStep, ownInstall: boolean): { button: string; help: string; kurdish: string } => {
  if (typeof step === 'number') return { button: `Downloading ${step}%`, help: 'Keep the app open until the download is done.', kurdish: 'تا دابەزاندنەکە تەواو دەبێت ئەپەکە دامەخە.' };
  if (step === 'allow') return { button: 'Continue', help: 'Allow Viola to install apps, come back here and tap Continue.', kurdish: 'ڕێگە بە ڤیۆلا بدە ئەپ دابمەزرێنێت، پاشان بگەڕێوە و کرتە لە Continue بکە.' };
  if (step === 'install') return { button: 'Install', help: 'Tap Update in the window of your phone.', kurdish: 'لە پەنجەرەی مۆبایلەکەت کرتە لە Update بکە.' };
  if (step === 'failed') return { button: 'Try again', help: 'The download did not finish. Check your internet and try again.', kurdish: 'دابەزاندنەکە تەواو نەبوو. ئینتەرنێتەکەت بپشکنە و دووبارە هەوڵبدەرەوە.' };
  return ownInstall
    ? { button: 'Update now', help: 'The app downloads the update and opens the installer.', kurdish: 'ئەپەکە نوێکردنەوەکە دادەبەزێنێت و دەیکاتەوە.' }
    : { button: 'Download the update', help: 'When it is downloaded, open it from your notifications and tap Update.', kurdish: 'کاتێک دابەزی، لە ئاگادارکردنەوەکان بیکەرەوە و کرتە لە Update بکە.' };
};

/** An old phone app shows only this until it is updated. Checked again whenever the app comes back to the front. */
export function AppUpdateGate({ children }: { children: React.ReactNode }) {
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const { step, start } = useAndroidInstall();
  useEffect(() => {
    const check = () => { if (!document.hidden) void neededUpdate().then(setUpdate); };
    check();
    document.addEventListener('visibilitychange', check);
    // An app that stays open all day must hear of it too.
    const timer = setInterval(check, 15 * 60_000);
    return () => { document.removeEventListener('visibilitychange', check); clearInterval(timer); };
  }, []);
  if (!update) return <>{children}</>;
  const text = update.system === 'ios'
    ? { button: 'Update in TestFlight', help: 'In TestFlight, choose Viola and tap Update. Then open the app again.', kurdish: 'لە TestFlight، ڤیۆلا هەڵبژێرە و کرتە لە Update بکە، پاشان ئەپەکە بکەرەوە.' }
    : words(step, !!start);
  const downloading = typeof step === 'number';
  const button: React.CSSProperties = { position: 'relative', overflow: 'hidden', width: '100%', minHeight: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, border: 0, borderRadius: 16, background: '#f4e8be', color: '#0b0b0b', font: '700 17px "Viola Eng", system-ui, sans-serif', textDecoration: 'none' };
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
        {update.system === 'android' && start
          ? <button type="button" disabled={downloading} onClick={() => start(update.link)} style={button}>
              {downloading && <span aria-hidden style={{ position: 'absolute', inset: 0, background: '#cfc08a', transformOrigin: 'left', transform: `scaleX(${step / 100})`, transition: 'transform .3s' }} />}
              <Download size={20} aria-hidden style={{ position: 'relative' }} /> <span style={{ position: 'relative' }}>{text.button}</span>
            </button>
          : <a href={update.link} style={button}><Download size={20} aria-hidden /> {text.button}</a>}
        <div role="status">
          <p style={{ font: '400 14px/1.5 "Viola Eng", system-ui, sans-serif', color: '#a6a6a6', margin: 0 }}>{text.help}</p>
          <p dir="rtl" lang="ckb" style={{ font: '400 14px/1.8 "Viola Krd", system-ui, sans-serif', color: '#a6a6a6', margin: '4px 0 0' }}>{text.kurdish}</p>
        </div>
      </div>
    </main>
  );
}
