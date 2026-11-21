import { MetaAdsClientAssignments } from './MetaAdsClientAssignments';
import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

export function MetaAdsSettings() {
  const [baseUrl, setBaseUrl] = useState('');
  const [key, setKey] = useState('');
  const [keySet, setKeySet] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [connection, setConnection] = useState<{connected: boolean; results: {step: string; passed: boolean; error?: string; version?: string; last_run?: string; count?: number}[]} | null>(null);
  useEffect(() => {
    workspaceRequest('meta-ads/settings').then(data => {
      setBaseUrl(data.base_url);
      setKeySet(data.key_set);
    }).catch(error => setError(error.message)).finally(() => setBusy(false));
  }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    setConnection(null);
    try {
      await workspaceRequest('meta-ads/settings', { base_url: baseUrl, api_key: key });
      setKeySet(keySet || Boolean(key));
      setKey('');
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save settings.');
    } finally { setBusy(false); }
  }
  const inputClass = 'w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-white/50 dark:bg-white/5 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary,#f4e8be)]';
  return <div className="space-y-8"><form onSubmit={save} className="space-y-4">
    <h4 className="font-semibold">Meta Ads API</h4>
    <label className="block text-sm space-y-2"><span>API base URL</span><input required type="url" value={baseUrl} onChange={event => { setBaseUrl(event.target.value); setConnection(null); }} className={inputClass} disabled={busy} /></label>
    <label className="block text-sm space-y-2"><span>API key</span><div className="meta-ads-key-field"><input type={visible ? 'text' : 'password'} autoComplete="new-password" value={key} onChange={event => { setKey(event.target.value); setConnection(null); }} placeholder={keySet ? 'Saved • leave empty to keep' : 'Enter API key'} className={inputClass + ' pr-12'} disabled={busy} /><button type="button" aria-label={visible ? 'Hide API key' : 'Show API key'} onClick={() => setVisible(!visible)} className="meta-ads-key-toggle">{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
    {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
    {saved && <p role="status" className="text-sm text-emerald-500">Settings saved securely.</p>}
    <button type="button" disabled={busy || !keySet || Boolean(key)} className="rounded-xl border border-current/20 px-5 py-3 text-sm disabled:opacity-50" onClick={async () => { setBusy(true); setConnection(null); setError(''); try { setConnection(await workspaceRequest('meta-ads/test', {})); } catch (error) { setError(error instanceof Error ? error.message : 'Connection failed'); } finally { setBusy(false); } }}>Test connection</button>
    {connection && <div role="status" className="space-y-2 text-sm"><p className={connection.connected ? 'text-emerald-500' : 'text-red-500'}>{connection.connected ? 'Connected' : 'Connection failed'}</p>{connection.results.map(result => <p key={result.step} className={result.passed ? 'text-emerald-500' : 'text-red-500'}>{result.step} — {result.passed ? 'Passed' : result.error || 'Failed'} {result.version && ` · v${result.version}`} {result.last_run && ` · Last refresh ${result.last_run}`} {result.count != null && ` · ${result.count} found`}</p>)}</div>}
    <button disabled={busy || !baseUrl} className="rounded-xl bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 px-5 py-3 text-sm font-semibold disabled:opacity-50">{busy ? 'Please wait…' : 'Save settings'}</button>
  </form><MetaAdsClientAssignments /></div>;
}
