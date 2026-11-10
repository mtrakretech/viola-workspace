import React, { useEffect, useState } from 'react';

export async function workspaceRequest(path: string, body?: object) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body) {
    const csrf = await fetch('/clients-calendar/workspace/csrf', { credentials: 'same-origin', headers }).then(r => r.json());
    headers['X-CSRF-TOKEN'] = csrf.token;
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(`/clients-calendar/workspace/${path}`, {
    method: body ? 'POST' : 'GET', credentials: 'same-origin', headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to complete the request.');
  return data;
}

let aiConnection: Promise<void> | null = null;
export function connectWorkspaceAI() {
  if (aiConnection) return aiConnection;
  const attempt = connectWorkspaceAIOnce();
  aiConnection = attempt;
  void attempt.finally(() => { if (aiConnection === attempt) aiConnection = null; }).catch(() => {});
  return attempt;
}

async function connectWorkspaceAIOnce() {
  const health = await fetch('/api/health', { signal: AbortSignal.timeout(8000), cache: 'no-store' }).catch(() => { throw new Error('AI service is not responding. Run npm start from the workspace folder.'); });
  if (!health.ok) throw new Error('AI service or its database is unavailable. Check the workspace server logs.');
  const { csrfToken } = await fetch('/api/auth/csrf', { signal: AbortSignal.timeout(12000) }).then(r => { if (!r.ok) throw new Error('AI service is unavailable.'); return r.json(); });
  const response = await fetch('/api/auth/callback/workspace', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' },
    body: new URLSearchParams({ csrfToken, callbackUrl: window.location.origin, json: 'true' }),
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok || result.url?.includes('error=')) throw new Error('Your Workspace account has no active matching AI account. Contact your administrator to review the account match.');
}

export function WorkspaceAuth({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<{ name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { workspaceRequest('session').then(s => setUser(s.user)).catch(() => setError('Calendar service is unavailable. Start the Calendar backend and database.')).finally(() => setLoading(false)); }, []);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await workspaceRequest('login', { email: email.trim().toLowerCase(), password });
      const session = await workspaceRequest('session'); setUser(session.user); setPassword('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const signout = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'viola:signout') return;
      setLoading(true);
      try {
        const { csrfToken } = await fetch('/api/auth/csrf').then(r => r.json());
        await fetch('/api/auth/signout', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' }, body: new URLSearchParams({ csrfToken, callbackUrl: window.location.origin, json: 'true' }) });
      } catch { /* Calendar logout must also work when the AI service is offline. */ }
      try { await workspaceRequest('logout', {}); setUser(null); }
      catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed.'); }
      finally { setLoading(false); }
    };
    window.addEventListener('message', signout);
    return () => window.removeEventListener('message', signout);
  }, []);
  if (loading) return <div data-appearance-shell="authentication" className="flex min-h-screen items-center justify-center bg-[var(--ui-color-e23ce91f8f,#0c0b10)] text-white" data-ui-copy="copy-489817bf328b">Loading Workspace…</div>;
  if (user) return <>{children}</>;
  return <main data-appearance-shell="authentication" className="flex min-h-screen items-center justify-center bg-[var(--ui-color-e23ce91f8f,#0c0b10)] p-6 text-white"><form onSubmit={login} className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-[var(--ui-color-26bba39ec2,#15141b)] p-8"><h1 className="text-2xl font-bold" data-ui-copy="copy-9c7ac856231d">Sign in to Viola Workspace</h1><p className="text-sm text-zinc-400" data-ui-copy="copy-513adb2c995a">Use your existing Calendar account. Matching AI accounts connect automatically.</p>{error && <p role="alert" className="text-sm text-rose-400">{error}</p>}<label className="block text-sm"><span data-ui-copy="copy-4682537069b5">Email</span><input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/20 p-3" /></label><label className="block text-sm"><span data-ui-copy="copy-4f1b1a446794">Password</span><input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/20 p-3" /></label><button disabled={busy} className="w-full rounded-xl bg-[var(--workspace-primary,#f4e8be)] p-3 font-semibold text-black disabled:opacity-50">{busy ? <span data-ui-copy="copy-6e7f4df825a1">{"Signing in…"}</span> : <span data-ui-copy="copy-de8278131aa9">{"Sign in"}</span>}</button></form></main>;
}
