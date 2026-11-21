import { useEffect, useState } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

const defaults = { title: 'Viola Workspace', description: '', favicon: '', image: '', image_alt: '', canonical: '', theme_color: '#080808', robots: 'noindex' };
const fields = { title: 'Page title', description: 'Meta description', favicon: 'Tab icon URL', image: 'Share image URL', image_alt: 'Share image description', canonical: 'Canonical URL' } as const;

export function WorkspaceSeo() {
  const [form, setForm] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    workspaceRequest('seo').then(data => {
      setForm(Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, data[key] ?? value])) as typeof defaults);
      setReady(true);
    }).catch(() => setStatus('Could not load SEO settings.'));
  }, []);
  return <details className="profile-disclosure">
    <summary className="profile-action"><span className="profile-action-icon"><Globe size={18}/></span><span className="profile-action-copy"><strong>SEO &amp; sharing</strong><small>Browser tab, search metadata and link previews</small></span><ChevronDown className="profile-disclosure-chevron"/></summary>
    <form className="p-4 grid gap-4 border-t border-white/10" onSubmit={async event => {
      event.preventDefault();
      setSaving(true);
      setStatus('');
      try { await workspaceRequest('seo', form); setStatus('SEO settings saved.'); }
      catch (error) { setStatus(error instanceof Error ? error.message : 'Could not save SEO settings.'); }
      finally { setSaving(false); }
    }}>
      <fieldset disabled={!ready || saving} className="grid gap-3 sm:grid-cols-2">
        {Object.entries(fields).map(([key, label]) => {
          const name = key as keyof typeof fields;
          return <label key={name} className="grid min-w-0 gap-1 text-sm">{label}<input className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2" type={['favicon','image','canonical'].includes(name) ? 'url' : 'text'} required={name === 'title'} value={form[name]} onChange={event => setForm({...form, [name]: event.target.value})}/></label>;
        })}
        <label className="grid gap-1 text-sm">Browser theme color<input type="color" value={form.theme_color} onChange={event => setForm({...form, theme_color:event.target.value})}/></label>
        <label className="grid gap-1 text-sm">Search indexing<select className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2" value={form.robots} onChange={event => setForm({...form, robots:event.target.value})}><option value="noindex">Hide from search</option><option value="index">Allow indexing</option></select></label>
      </fieldset>
      <div className="overflow-hidden rounded-xl border border-white/15 bg-white/5">
        {form.image.startsWith('https://') && <img key={form.image} src={form.image} alt={form.image_alt} referrerPolicy="no-referrer" className="aspect-[1.91] w-full object-cover" onError={event => { event.currentTarget.hidden = true; }} />}
        <div className="grid gap-1 p-4">
          <p className="text-xs text-zinc-400">Link preview</p>
          <strong className="break-words">{form.title}</strong>
          <p className="break-words text-sm text-zinc-400">{form.description}</p>
        </div>
      </div>
      <button disabled={!ready || saving} className="justify-self-start rounded-xl bg-[#f4e8be] px-4 py-2 text-zinc-950 disabled:opacity-50">{saving ? 'Saving…' : 'Save SEO settings'}</button>
      <p role="status" className="text-sm">{status}</p>
    </form>
  </details>;
}
