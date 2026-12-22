import { onLive } from '../../lib/live';
import { ChevronDown, Sparkles } from 'lucide-react';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
export const defaults = { app_name: 'Viola Workspace', app_tagline: 'Marketing and Technology Agency', footer_text: '', primary_color: '#f4e8be', secondary_color: '#c2c2c2', background_color: '#0e0e0e', surface_color: '#181818', text_color: '#f5f5f5', border_color: '#373737', dashboard_title: '{greeting}, {name}!', dashboard_subtitle: "Here's your work overview.", dashboard_title_color: '#f4e8be', dashboard_subtitle_color: '#a6a6a6', dashboard_use_primary: '1', header_logo_size: '40', header_text_size: '13', header_gap: '12', header_show_name: '1', logo: null as string | null };
type Branding = typeof defaults;
const Context = createContext({ branding: defaults, refresh: (_value: Branding) => {} });
export const useBranding = () => useContext(Context);
function applyTheme(doc: Document, value: Branding) {
  const root = doc.documentElement;
  for (const [key, token] of [['background_color','--color-bg-primary'],['surface_color','--color-bg-secondary'],['text_color','--color-text-primary'],['border_color','--color-border']] as const) {
    if (/^#[0-9a-f]{6}$/i.test(value[key])) root.style.setProperty(token, value[key]);
  }
  for (const key of ['--color-text-gold', '--color-text-gold-light', '--color-border-focus', '--color-warning', '--color-primary-dark', '--color-primary-light']) root.style.setProperty(key, value.primary_color);
  for (const shade of [50,100,200,300,400,500,600,700,800,900]) root.style.setProperty('--gold-' + shade, value.primary_color);


  for (const name of ['primary', 'secondary'] as const) {
    const color = value[name === 'primary' ? 'primary_color' : 'secondary_color'];
    if (!/^#[0-9a-f]{6}$/i.test(color)) continue;
    for (const prefix of ['--workspace-', '--color-', '--color-viola-']) doc.documentElement.style.setProperty(prefix + name, color);
  }
  for (const [key, mix] of [['hover', '85%, white'], ['active', '85%, black'], ['glow', '12%, transparent'], ['glow-strong', '25%, transparent']]) {
    doc.documentElement.style.setProperty('--color-primary-' + key, 'color-mix(in srgb, ' + value.primary_color + ' ' + mix + ')');
  }
  doc.defaultView?.dispatchEvent(new CustomEvent('workspace-theme', { detail: value }));
}
export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, refresh] = useState(defaults);
  useEffect(() => {
    const load = () => { if (document.hidden) return; workspaceRequest('branding').then(value => refresh(previous => JSON.stringify(previous) === JSON.stringify(value) ? previous : value)).catch(e => console.error('Branding unavailable', e)); };
    load(); const timer = setInterval(load, 60000); window.addEventListener('focus', load); const stopLive = onLive(['settings'], load);
    return () => { stopLive(); clearInterval(timer); window.removeEventListener('focus', load); };
  }, []);
  useEffect(() => {
    applyTheme(document, branding);
    const frames = () => document.querySelectorAll('iframe').forEach(frame => {
      try { if (frame.contentDocument) applyTheme(frame.contentDocument, branding); } catch { /* Cross-origin client content retains its branding. */ }
    });
    const frameLoaded = (event: Event) => { if (event.target instanceof HTMLIFrameElement) frames(); };
    frames(); document.addEventListener('load', frameLoaded, true);
    return () => document.removeEventListener('load', frameLoaded, true);
  }, [branding]);
  return <Context.Provider value={{ branding, refresh }}>{children}</Context.Provider>;
}
export function BrandingSettings() {
  const { branding, refresh } = useBranding();
  const [draft, setDraft] = useState(branding);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => setDraft(branding), [branding]);
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { refresh(await workspaceRequest('branding', draft)); setMessage('Shared branding saved for all users.'); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Save failed.'); }
    finally { setBusy(false); }
  }
  return <details className="settings-panel branding-settings" aria-label="Workspace branding">
    <summary className="branding-summary"><span className="settings-entry-icon" aria-hidden="true"><Sparkles size={20}/></span><span className="settings-entry-copy"><strong>Workspace branding</strong><small>Logo, name and shared theme</small></span><ChevronDown className="branding-chevron" aria-hidden="true" /></summary><div className="branding-settings-content space-y-5">
    <label className="block text-sm">Workspace logo<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="block mt-2" onChange={async event => {
      const file = event.target.files?.[0]; if (!file) return;
      setBusy(true); setMessage('');
      try {
        const csrf = await workspaceRequest('csrf'); const body = new FormData(); body.append('logo', file);
        const response = await fetch('/clients-calendar/workspace/branding/logo', { method: 'POST', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf.token }, body });
        const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Upload failed.'); refresh(data); setMessage('Shared logo saved.');
      } catch (error) { setMessage(error instanceof Error ? error.message : 'Upload failed.'); } finally { setBusy(false); }
    }} /></label>
    <form onSubmit={save} className="space-y-4">
      <fieldset className="space-y-4 rounded-xl border border-zinc-500/30 p-4"><legend className="px-2 text-sm font-semibold">Dashboard welcome</legend>
        <p className="text-xs text-zinc-400">Use {'{greeting}'} and {'{name}'} to personalize the welcome.</p>
        {(['dashboard_title','dashboard_subtitle'] as const).map(key => <label key={key} className="block text-sm">{key === 'dashboard_title' ? 'Heading' : 'Subtitle'}<input maxLength={255} value={draft[key]} onChange={event => setDraft({...draft,[key]:event.target.value})} className="mt-2 block w-full rounded-xl border border-zinc-500/40 bg-transparent p-3" /></label>)}
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={draft.dashboard_use_primary === '1'} onChange={event => setDraft({...draft,dashboard_use_primary:event.target.checked ? '1':'0'})} />Use primary color for heading</label>
        {(['dashboard_title_color','dashboard_subtitle_color'] as const).map(key => <label key={key} className="flex items-center justify-between text-sm">{key === 'dashboard_title_color' ? 'Custom heading color' : 'Subtitle color'}<input type="color" value={draft[key]} disabled={key === 'dashboard_title_color' && draft.dashboard_use_primary === '1'} onChange={event => setDraft({...draft,[key]:event.target.value})} /></label>)}
        <div className="rounded-xl border border-zinc-500/20 p-4"><strong style={{color:draft.dashboard_use_primary === '1' ? draft.primary_color : draft.dashboard_title_color}}>{draft.dashboard_title.replaceAll('{greeting}','Good Morning').replaceAll('{name}','Alex')}</strong><p style={{color:draft.dashboard_subtitle_color}}>{draft.dashboard_subtitle}</p></div>
      </fieldset>
      <fieldset className="space-y-4 rounded-xl border border-zinc-500/30 p-4"><legend className="px-2 text-sm font-semibold">Header logo & name</legend>
        <p className="text-xs text-zinc-400">Upload a replacement logo above. Adjust its size, title size and spacing below.</p>
        {([['header_logo_size', 'Logo size', 20, 52], ['header_text_size', 'Name size', 10, 22], ['header_gap', 'Logo–name spacing', 0, 24]] as const).map(([key, label, min, max]) => <label key={key} className="flex items-center justify-between gap-4 text-sm">{label} (px)<input type="number" min={min} max={max} required value={draft[key]} onChange={event => setDraft({ ...draft, [key]: event.target.value })} className="w-24 rounded-lg border border-zinc-500/40 bg-transparent p-2" /></label>)}
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={draft.header_show_name === '1'} onChange={event => setDraft({ ...draft, header_show_name: event.target.checked ? '1' : '0' })} />Show workspace name</label>
        <div aria-label="Header preview" className="flex min-w-0 items-center overflow-hidden rounded-xl bg-black/20 p-3" style={{ gap: Number(draft.header_gap) || 0 }}><img src={draft.logo || '/viola-logo.png'} alt="Logo preview" className="shrink-0 object-contain" style={{ width: Number(draft.header_logo_size) || 40, height: Number(draft.header_logo_size) || 40 }} />{draft.header_show_name === '1' && <span className="truncate font-bold uppercase" style={{ fontSize: Number(draft.header_text_size) || 13, color: draft.primary_color }}>{draft.app_name}</span>}</div>
      </fieldset>

      {(['app_name', 'app_tagline', 'footer_text'] as const).map(key => <label key={key} className="block text-sm">{{ app_name: 'Workspace name', app_tagline: 'Tagline', footer_text: 'Footer text' }[key]}<input required={key === 'app_name'} maxLength={key === 'footer_text' ? 500 : 255} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className="block mt-2 w-full rounded-xl border border-zinc-500/40 bg-transparent p-3" /></label>)}
      <div className="grid gap-4 sm:grid-cols-2">{(['primary_color', 'secondary_color', 'background_color', 'surface_color', 'text_color', 'border_color'] as const).map(key => <fieldset key={key}><legend className="mb-2 text-sm">{key.replace('_', ' ')}</legend><div className="flex gap-3"><input aria-label={key + ' picker'} type="color" value={/^#[0-9a-f]{6}$/i.test(draft[key]) ? draft[key] : defaults[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className="h-11 w-14" /><input aria-label={key + ' hex'} required pattern="#[0-9a-fA-F]{6}" value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} className="min-w-0 w-full rounded-xl border border-zinc-500/40 bg-transparent px-3" /></div></fieldset>)}</div>
      <div className="rounded-xl border border-zinc-500/30 p-4" aria-label="Theme preview"><strong style={{ color: draft.primary_color }}>{draft.app_name}</strong><p>{draft.app_tagline}</p><span className="inline-block mt-3 rounded-lg px-4 py-2 text-black" style={{ background: draft.primary_color }}>Primary</span><span className="inline-block ml-3 rounded-lg px-4 py-2 text-black" style={{ background: draft.secondary_color }}>Secondary</span><p className="mt-3 text-xs">{draft.footer_text}</p></div>
      <p role="status" className="text-sm">{message}</p>
      <div className="flex flex-wrap gap-3"><button disabled={busy} className="rounded-xl bg-primary px-4 py-3 text-black disabled:opacity-50">{busy ? 'Saving…' : 'Save for everyone'}</button><button disabled={busy} type="button" onClick={() => setDraft(branding)} className="rounded-xl border border-zinc-500/40 px-4 py-3">Discard changes</button><button disabled={busy} type="button" onClick={() => setDraft({ ...defaults, logo: branding.logo })} className="rounded-xl border border-zinc-500/40 px-4 py-3">Reset defaults</button></div>
    </form></div>
  </details>;
}
