import { appPath, basePath } from '../base';
import React, { useState } from 'react';

export const FormAccessGate: React.FC<{ token: string; onUnlocked: () => void }> = ({ token, onUnlocked }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const unlock = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch(appPath(`/api/form-access/${token}/unlock`), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
      if (!response.ok) return setError('Invalid or expired link or PIN');
      setPin('');
      onUnlocked();
    } catch { setError('Could not connect. Please try again.'); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen flex items-center justify-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)] px-4"><form onSubmit={unlock} className="w-full max-w-sm bg-white p-8 rounded-2xl shadow-xl border border-viola-gold/30 space-y-4"><img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-24 h-24 object-contain mx-auto rounded-2xl" /><h1 className="text-2xl font-serif font-bold text-stone-900 text-center" data-ui-copy="copy-f0ed16a52773">Private Logo Questionnaire</h1><p className="text-sm text-stone-500 text-center" data-ui-copy="copy-5ef591d61394">Enter the 6-digit PIN provided by Viola.</p><input autoFocus inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))} className="w-full rounded-xl border p-3 text-center tracking-[0.4em]" placeholder="000000" data-ui-placeholder="copy-c8008a0252f5" />{error && <p role="alert" className="text-sm text-red-600 text-center">{error}</p>}<button disabled={busy} className="w-full rounded-xl bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] p-3 font-bold disabled:opacity-50">{busy ? <span data-ui-copy="copy-bd6ea0a0266d">{"Checking…"}</span> : <span data-ui-copy="copy-40c99efb9491">{"Unlock questionnaire"}</span>}</button></form></main>;
};
