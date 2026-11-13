'use client';

import { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  Key,
  Globe,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Terminal,
  Loader2,
} from 'lucide-react';

export default function AdminSettingsPage() {
  const [showKey, setShowKey] = useState(false);
  const [modelDefaults, setModelDefaults] = useState({ global: 'cx/gpt-6-luna', roles: {} as Record<string, string>, users: {} as Record<string, string> });
  const [ninerouterBaseUrl, setNinerouterBaseUrl] = useState('https://9router.mtrsoft.work/v1');
  const [ninerouterApiKey, setNinerouterApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [appName, setAppName] = useState('Viola AI');
  const [maxUploadMb, setMaxUploadMb] = useState(40);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings');
      if (res.ok) {
        const data = await res.json();
        setNinerouterBaseUrl(data.ninerouterBaseUrl || 'https://9router.mtrsoft.work/v1');
        setHasApiKey(data.hasApiKey);
        setMaskedKey(data.maskedKey || '');
        setAppName(data.appName || 'Viola AI');
        setMaxUploadMb(data.maxUploadMb || 40);
        setModelDefaults(data.modelDefaults);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ninerouterBaseUrl,
          ninerouterApiKey: ninerouterApiKey.trim() || undefined,
          appName,
          maxUploadMb,
          modelDefaults,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: 'System settings saved & encrypted with AES-256-GCM.' });
        setNinerouterApiKey('');
        fetchSettings();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to save settings' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setMessage(null);

    try {
      const res = await fetch('/api/admin/models', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        setMessage({
          type: 'success',
          text: `Connection verified! Successfully synced ${data.models?.length || 0} models from 9router.`,
        });
      } else {
        setMessage({
          type: 'error',
          text: `Connection test failed: ${data.error}`,
        });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-mono">
      {/* Header */}
      <header className="h-12 border-b border-white/10 px-4 flex items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-viola-400" />
          <span className="font-bold text-xs text-white uppercase tracking-wider">
            SYSTEM SETTINGS &amp; 9ROUTER CONFIGURATION
          </span>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6 max-w-3xl space-y-4">
        {message && (
          <div
            className={`p-3 border flex items-start gap-2.5 text-xs ${
              message.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                : 'bg-red-950/40 border-red-500/50 text-red-300'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 mt-0.5" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          {/* 9router Endpoint Card */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2">
              <Globe className="w-3.5 h-3.5 text-viola-400" />
              <span>// 9ROUTER_BASE_URL</span>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                API Base URL
              </label>
              <input
                type="url"
                required
                value={ninerouterBaseUrl}
                onChange={(e) => setNinerouterBaseUrl(e.target.value)}
                placeholder="https://9router.mtrsoft.work/v1"
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-viola-500"
              />
              <p className="mt-1 text-[10px] text-muted-foreground">
                OpenAI-compatible gateway endpoint for inference models.
              </p>
            </div>
          </div>

          {/* 9router API Key Card */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2">
              <Key className="w-3.5 h-3.5 text-viola-400" />
              <span>// 9ROUTER_API_KEY (AES-256-GCM ENCRYPTED AT REST)</span>
            </div>

            {hasApiKey && (
              <div className="p-2 bg-viola-950/40 border border-viola-500/30 text-viola-300 text-[11px] flex items-center justify-between">
                <span>Active Encrypted Key: {maskedKey}</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-viola-900 border border-viola-400 text-white">
                  CONFIGURED
                </span>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                {hasApiKey ? 'Update API Key (Leave empty to keep existing)' : 'Enter 9router API Key'}
              </label>
              <input
                type={showKey ? 'text' : 'password'}
                value={ninerouterApiKey}
                onChange={(e) => setNinerouterApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-viola-500"
              />
            </div>
          </div>

          <section className="border border-white/15 p-4 space-y-3">
            <button type="button" aria-pressed={showKey} onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide entered key' : 'Show entered key'}</button>
            <h2>Default models</h2>
            <p>User override, then workspace role, then global. New users inherit automatically. Sync models first.</p>
            <label className="block">Global model ID<input className="block w-full bg-black p-2" value={modelDefaults.global} onChange={e => setModelDefaults({...modelDefaults, global: e.target.value})}/></label>
            {(['roles', 'users'] as const).map(kind => <label key={kind} className="block">{kind === 'roles' ? 'Workspace role slug' : 'AI user ID'} defaults (JSON mapping to model IDs)<textarea key={JSON.stringify(modelDefaults[kind])} className="block w-full bg-black p-2" defaultValue={JSON.stringify(modelDefaults[kind], null, 2)} onBlur={e => {try { const value = JSON.parse(e.target.value); if (!value || Array.isArray(value) || typeof value !== 'object' || Object.values(value).some(v => typeof v !== 'string')) throw new Error(); setModelDefaults(current => ({...current, [kind]: value})); } catch {setMessage({type: 'error', text: 'Invalid defaults JSON; changes not applied.'});}}}/></label>)}
          </section>
          {/* Workspace Branding */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2"><span>// FILE_UPLOAD_LIMIT</span></div>
            <label className="block text-[10px] text-muted-foreground uppercase">Maximum file size in MB</label>
            <input type="number" min="1" max="100" value={maxUploadMb} onChange={(e) => setMaxUploadMb(Number(e.target.value))} className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white" />
            <p className="text-[10px] text-muted-foreground">Default 40 MB. JPEG, PNG, WebP, GIF, PDF. Local OCR converts files to text before any model request.</p>
          </div>

          {/* Workspace Branding */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2">
              <Settings className="w-3.5 h-3.5 text-viola-400" />
              <span>// WORKSPACE_IDENTITY</span>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-muted-foreground uppercase mb-1">
                Workspace Display Name
              </label>
              <input
                type="text"
                required
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="Viola AI"
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-viola-500"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-viola-600 hover:bg-viola-500 border border-viola-400 text-xs font-bold text-white uppercase tracking-wider disabled:opacity-50 transition flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'SAVING...' : 'SAVE SETTINGS'}</span>
            </button>

            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white uppercase tracking-wider disabled:opacity-50 transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? 'TESTING...' : 'TEST 9ROUTER SYNC'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
