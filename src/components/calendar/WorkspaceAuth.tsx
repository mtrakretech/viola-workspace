import { Eye, EyeOff } from 'lucide-react';
import { OtpVerificationCard } from './OtpVerificationCard';
import PasswordRecovery from './PasswordRecovery';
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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false); const [recovery, setRecovery] = useState(false);
  const [verify, setVerify] = useState(false); const [pending, setPending] = useState(false);
  const [name, setName] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  async function register(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const result = await workspaceRequest(verify ? 'signup/verify' : 'signup', verify ? { code } : { name, email: email.trim().toLowerCase(), password, password_confirmation: confirmation });
      setNotice(result.message);
      if (verify) { setPending(true); setVerify(false); setSignup(false); setCode(''); setPassword(''); setConfirmation(''); }
      else setVerify(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Signup failed.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { workspaceRequest('session').then(s => { setUser(s.user); setPending(Boolean(s.pending)); }).catch(() => setError('Calendar service is unavailable. Start the Calendar backend and database.')).finally(() => setLoading(false)); }, []);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await workspaceRequest('login', { email: email.trim().toLowerCase(), password });
      const session = await workspaceRequest('session'); setUser(session.user); setPending(Boolean(session.pending)); setPassword('');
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
  if (verify && !user) return <main className="workspace-login"><OtpVerificationCard verifyCode={async code => { await workspaceRequest('signup/verify', { code }); }} resend={async () => { await workspaceRequest('signup', { name, email: email.trim().toLowerCase(), password, password_confirmation: confirmation }); }} onVerified={() => { setPending(true); setVerify(false); setPassword(''); setConfirmation(''); }} onBack={() => { setVerify(false); setError(''); }} /></main>;
  if (pending && !user) return <main className="workspace-login"><section className="workspace-login-form" style={{textAlign:'center'}}><svg className="approval-clock" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><circle cx="32" cy="32" r="26"/><path className="approval-clock-hour" d="M32 32V17"/><path className="approval-clock-minute" d="M32 32V11"/><circle cx="32" cy="32" r="2" fill="currentColor" stroke="none"/></svg><h1>Waiting for approval</h1><p role="status">Your email is verified. An administrator will review your account. Refresh after approval to enter your workspace.</p><button type="button" onClick={() => window.location.reload()}>Check approval status</button><button className="workspace-auth-switch" type="button" onClick={async () => { try { await workspaceRequest('logout', {}); setPending(false); setUser(null); setError(''); } catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed.'); } }}>Back to sign in</button><footer className="approval-brand"><img src="/viola-logo.png" alt="Viola logo" width="32" height="32"/><span>Viola Marketing Agency</span></footer></section></main>;
  if (user) return <>{error && <div role="alert" className="fixed top-4 right-4 z-[2000] rounded-xl bg-rose-900 p-4 text-white">{error}<button type="button" onClick={() => setError('')} className="ml-3" aria-label="Dismiss">×</button></div>}{children}</>;
  return <main data-appearance-shell="authentication" className="workspace-login"><div className="workspace-login-layout"><section className="workspace-login-content">{recovery ? <PasswordRecovery back={() => setRecovery(false)} /> : <form onSubmit={signup ? register : login} className="workspace-login-form"><div className="workspace-login-brandmark"><img src="/viola-logo.png" alt="Viola" width="56" height="56"/><span>VIOLA WORKSPACE</span></div><h1>{verify ? "Verify your email" : signup ? "Create your account" : "Welcome back"}</h1><p>Sign in to continue to your workspace.</p>{error && <p role="alert" className="workspace-login-error">{error}</p>}{notice && <p role="status">{notice}</p>}{signup && !verify && <label>Name<input required maxLength={255} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>}{verify ? <label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4}" maxLength={4} value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, ''))} /></label> : <><label>Email<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label><label>Password<span className="workspace-password-field"><input required type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>{!signup && <button className="workspace-forgot" type="button" onClick={() => setRecovery(true)}>Forgot password?</button>}{signup && <label>Confirm password<span className="workspace-password-field"><input required type={showConfirmation ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} /><button type="button" aria-label={showConfirmation ? "Hide confirmation password" : "Show confirmation password"} aria-pressed={showConfirmation} onClick={() => setShowConfirmation(!showConfirmation)}>{showConfirmation ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>}</>}<button disabled={busy}>{busy ? 'Please wait…' : verify ? 'Verify email' : signup ? 'Continue' : 'Sign in'}</button><button className="workspace-auth-switch" type="button" onClick={() => { setSignup(!signup); setVerify(false); setError(''); setNotice(''); }}>{signup ? 'Back to sign in' : 'Create an account'}</button><p className="workspace-login-help">Need access or help signing in? Contact your workspace administrator.</p></form>}</section></div></main>;
}
