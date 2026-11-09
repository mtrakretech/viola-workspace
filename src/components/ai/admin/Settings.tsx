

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
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[var(--ui-color-99caaa3535,#07060a)] font-sans">
      {/* Header */}
      <header className="min-h-12 border-b border-white/10 px-4 py-3 flex flex-wrap gap-3 items-center justify-between bg-[var(--ui-color-dfb660dae9,#0b0a12)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-amber-700" />
          <span className="font-bold text-xs text-white uppercase tracking-wider" data-ui-copy="copy-02e83b6b7101">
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
              <Globe className="w-3.5 h-3.5 text-[var(--workspace-primary,#f4e8be)]" />
              <span data-ui-copy="copy-683d787721a5">// 9ROUTER_BASE_URL</span>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1" data-ui-copy="copy-407cc67b1327">
                API Base URL
              </label>
              <input
                type="url"
                required
                value={ninerouterBaseUrl}
                onChange={(e) => setNinerouterBaseUrl(e.target.value)}
                placeholder="https://9router.mtrsoft.work/v1"
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-e5abef74c11d"
              />
              <p className="mt-1 text-[10px] text-zinc-400" data-ui-copy="copy-00d10364e57a">
                OpenAI-compatible gateway endpoint for inference models.
              </p>
            </div>
          </div>

          {/* 9router API Key Card */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2">
              <Key className="w-3.5 h-3.5 text-[var(--workspace-primary,#f4e8be)]" />
              <span data-ui-copy="copy-09d9503a13e9">// 9ROUTER_API_KEY (AES-256-GCM ENCRYPTED AT REST)</span>
            </div>

            {hasApiKey && (
              <div className="p-2 bg-amber-950/40 border border-amber-500/30 text-amber-200 text-[11px] flex items-center justify-between">
                <span><span data-ui-copy="copy-981ff246fc74">Active Encrypted Key: </span>{maskedKey}</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-amber-950 border border-amber-300 text-white" data-ui-copy="copy-ffe665509523">
                  CONFIGURED
                </span>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                {hasApiKey ? <span data-ui-copy="copy-d822eeda33c8">{"Update API Key (Leave empty to keep existing)"}</span> : <span data-ui-copy="copy-edb143ab0044">{"Enter 9router API Key"}</span>}
              </label>
              <input
                type="password"
                value={ninerouterApiKey}
                onChange={(e) => setNinerouterApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-eb70801fc355"
              />
            </div>
          </div>

          {/* Workspace Branding */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2"><span data-ui-copy="copy-6874165ad688">// FILE_UPLOAD_LIMIT</span></div>
            <label className="block text-[10px] text-zinc-400 uppercase" data-ui-copy="copy-1123dfd9fce0">Maximum file size in MB</label>
            <input type="number" min="1" max="100" value={maxUploadMb} onChange={(e) => setMaxUploadMb(Number(e.target.value))} className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white" />
            <p className="text-[10px] text-zinc-400" data-ui-copy="copy-81970a48c7c5">Default 40 MB. JPEG, PNG, WebP, GIF, PDF. Local OCR converts files to text before any model request.</p>
          </div>

          {/* Workspace Branding */}
          <div className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4 space-y-3">
            <div className="text-xs font-bold text-white uppercase flex items-center gap-2 border-b border-white/10 pb-2">
              <Settings className="w-3.5 h-3.5 text-[var(--workspace-primary,#f4e8be)]" />
              <span data-ui-copy="copy-03f56a1ecd05">// WORKSPACE_IDENTITY</span>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase mb-1" data-ui-copy="copy-aacd2c5ad200">
                Workspace Display Name
              </label>
              <input
                type="text"
                required
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="Viola AI"
                className="w-full p-2 bg-[var(--ui-color-5053fddbe1,#06050a)] border border-white/15 text-xs text-white placeholder-muted-foreground/40 focus:outline-none focus:border-amber-500" data-ui-placeholder="copy-7d4ac3458b77"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-amber-900 hover:bg-amber-800 border border-amber-300 text-xs font-bold text-white uppercase tracking-wider disabled:opacity-50 transition flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? <span data-ui-copy="copy-a4063dca40d0">{"SAVING..."}</span> : <span data-ui-copy="copy-abdab9ecdf24">{"SAVE SETTINGS"}</span>}</span>
            </button>

            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white uppercase tracking-wider disabled:opacity-50 transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              <span>{testing ? <span data-ui-copy="copy-cce9568436d4">{"TESTING..."}</span> : <span data-ui-copy="copy-73796b4d4254">{"TEST 9ROUTER SYNC"}</span>}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
