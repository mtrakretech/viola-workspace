import './auth-neutral-dark.css';
import { WorkspaceIntro } from "./WorkspaceIntro";
import { Camera, Eye, EyeOff, Folder, MessageCircle, Settings } from 'lucide-react';
import { lazyNamed } from '../../lib/lazyComponent';
import PasswordRecovery from './PasswordRecovery';
import { ApprovalTrail } from './ApprovalTrail';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { workspaceRequest } from '../../lib/workspace-request';
export { workspaceRequest };

// Only new accounts need these, so keep them (and the animation library) out of the first download.
const OtpVerificationCard = lazyNamed<React.ComponentProps<typeof import('./OtpVerificationCard')['OtpVerificationCard']>>(() => import('./OtpVerificationCard'), 'OtpVerificationCard');
const BannerCrop = lazyNamed<React.ComponentProps<typeof import('../profile/BannerCrop')['BannerCrop']>>(() => import('../profile/BannerCrop'), 'BannerCrop');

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

const returningAccountKey = 'viola_has_used_account';
const introSeenKey = 'viola_intro_seen_at';
const introInterval = 24 * 60 * 60 * 1000;
function introIsDue() {
  try { return Date.now() - Number(localStorage.getItem(introSeenKey) || 0) >= introInterval; }
  catch { return true; }
}
const sessionUnavailable = 'Could not reach your workspace. Check your connection and try again.';

export function WorkspaceAuth({ children, onEnterDashboard }: { children: React.ReactNode; onEnterDashboard: () => void }) {
  const [user, setUser] = useState<{ id: number; name: string; avatar_url?: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showIntro, setShowIntro] = useState(() => {
    const launch = new URLSearchParams(window.location.search);
    if (launch.has('destination') || launch.get('notifications') === '1') return false;
    try { return localStorage.getItem(returningAccountKey) !== '1' || introIsDue(); }
    catch { return true; }
  });
  const [returning, setReturning] = useState(() => {
    try { return localStorage.getItem(returningAccountKey) === '1'; }
    catch { return false; }
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [loginFailed, setLoginFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false); const [recovery, setRecovery] = useState(false);
  const [verify, setVerify] = useState(false); const [pending, setPending] = useState(false);
  const [approvedUser, setApprovedUser] = useState<{ id: number; name: string; avatar_url?: string | null } | null>(null);
  const [pendingUser, setPendingUser] = useState<{ name: string; avatar_url?: string | null } | null>(null);
  const [pendingAdmin, setPendingAdmin] = useState<{ name: string; avatar_url?: string | null } | null>(null);
  const [name, setName] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarCropSource, setAvatarCropSource] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  async function register(e: React.FormEvent) {
    e.preventDefault(); setValidationAttempted(true); setBusy(true); setError('');
    if (!verify && !avatarFile) { setError('Choose and crop a profile photo to continue.'); setBusy(false); return; }
    if (!verify && password !== confirmation) { setError('Passwords do not match.'); setBusy(false); return; }
    try {
      const result = await workspaceRequest(verify ? 'signup/verify' : 'signup', verify ? { code } : { name, email: email.trim().toLowerCase(), password, password_confirmation: confirmation });
      setNotice(result.message);
      if (verify) {
        if (avatarFile) {
          const form = new FormData(); form.append('avatar', avatarFile);
          const csrf = await fetch('/clients-calendar/workspace/csrf', { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(r => r.json());
          const uploaded = await fetch('/clients-calendar/profile/avatar', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf.token }, body: form });
          if (!uploaded.ok) throw new Error((await uploaded.json()).message || 'The profile photo could not be saved. Please try again.');
        }
        setPending(true); setVerify(false); setSignup(false); setCode(''); setPassword(''); setConfirmation(''); setAvatarFile(null); setAvatarPreview('');
      }
      else setVerify(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Signup failed.'); }
    finally { setBusy(false); }
  }
  const checkingSession = useRef(false);
  const refreshSession = useCallback(async (wasSignedIn = false) => {
    if (checkingSession.current) return;
    checkingSession.current = true;
    if (!wasSignedIn) setLoading(true);
    try {
      const session = await workspaceRequest('session');
      const awaitingApproval = Boolean(session.pending || (session.user && sessionStorage.getItem('viola_waiting_approval') === '1'));
      if (awaitingApproval) sessionStorage.setItem('viola_waiting_approval', '1');
      setApprovedUser(awaitingApproval ? session.user || null : null);
      const confirmedUser = awaitingApproval ? null : session.user || null;
      if (wasSignedIn && !confirmedUser) window.dispatchEvent(new Event('viola:workspace-signed-out'));
      setUser(confirmedUser);
      setPending(awaitingApproval);
      setPendingUser(session.pendingUser || session.user || null);
      setPendingAdmin(session.administrator || null);
      setError(current => current === sessionUnavailable ? '' : current);
    } catch {
      if (wasSignedIn) window.dispatchEvent(new Event('viola:workspace-signed-out'));
      setUser(null);
      setError(sessionUnavailable);
    } finally {
      checkingSession.current = false;
      setLoading(false);
    }
  }, []);
  useEffect(() => { void refreshSession(); }, [refreshSession]);

  useEffect(() => {
    const showOnReturn = () => {
      if (introIsDue()) setShowIntro(true);
      if (user && !loading) void refreshSession(true);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') showOnReturn();

    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) showOnReturn();
    };
    const timer = window.setInterval(() => {
      if (user && document.visibilityState === 'visible' && introIsDue()) setShowIntro(true);
    }, 60000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [user, loading, refreshSession]);

  useEffect(() => {
    if (!user && !pending) return;
    setReturning(true);
    try { localStorage.setItem(returningAccountKey, '1'); } catch { /* Browser storage may be disabled. */ }
  }, [user, pending]);

  useEffect(() => {
    if (!pending || user) return;
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking) return;
      checking = true;
      try {
        const session = await workspaceRequest('session');
        if (!active) return;
        setApprovedUser(session.user || null);
        if (session.pendingUser || session.user) setPendingUser(session.pendingUser || session.user);
        if (session.administrator) setPendingAdmin(session.administrator);
      } catch { /* Keep the last confirmed state during network failures. */ }
      finally { checking = false; }
    };
    void check();
    const timer = window.setInterval(check, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [pending, user]);
  useEffect(() => {
    if (user) window.dispatchEvent(new CustomEvent('viola:workspace-user', { detail: user }));
  }, [user]);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setValidationAttempted(true); setLoginFailed(false); setBusy(true); setError('');
    try {
      await workspaceRequest('login', { email: email.trim().toLowerCase(), password, remember: true });
      const session = await workspaceRequest('session'); setUser(session.user); setPending(Boolean(session.pending)); if (session.pending) sessionStorage.setItem('viola_waiting_approval', '1'); setPendingUser(session.pendingUser || null); setPendingAdmin(session.administrator || null); setPassword('');
    } catch (e) { setLoginFailed(true); setError(e instanceof Error ? e.message : 'Sign in failed.'); }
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
      try {
        const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
        const subscription = await registration?.pushManager?.getSubscription().catch(() => null);
        await workspaceRequest('logout', { pushEndpoint: subscription?.endpoint });
        window.dispatchEvent(new Event('viola:workspace-signed-out'));
        void import('../stories/storyMedia').then(({ forgetStories }) => forgetStories()).catch(() => {});
        setUser(null); setPending(false); setApprovedUser(null); setSignup(false); setRecovery(false); setShowIntro(true); sessionStorage.removeItem('viola_waiting_approval');
        void subscription?.unsubscribe().catch(() => {});
      }
      catch (e) { setError(e instanceof Error ? e.message : 'Sign out failed.'); }
      finally { setLoading(false); }
    };
    window.addEventListener('message', signout);
    return () => window.removeEventListener('message', signout);
  }, []);
  const hasAccount = Boolean(user || pending || returning);
  useEffect(() => {
    if (!showIntro || !hasAccount || loading) return;
    try { localStorage.setItem(introSeenKey, String(Date.now())); } catch {}
  }, [showIntro, hasAccount, loading]);
  const intro = showIntro && <WorkspaceIntro
    returning={hasAccount}
    loading={loading}
    onContinue={() => {
      if (user) onEnterDashboard();
      if (!user && !pending && !verify && !recovery) setSignup(!hasAccount);
      setShowIntro(false);
    }}
  />;

  if (loading && !showIntro) return <div data-appearance-shell="authentication" className="flex min-h-screen items-center justify-center bg-[var(--ui-color-e23ce91f8f,#0e0e0e)] text-white" data-ui-copy="copy-489817bf328b">Loading Workspace…</div>;
  if (!user && !loading && error === sessionUnavailable) return <main className="workspace-login">
    <section className="workspace-login-content"><p role="alert">{error}</p>
      <button type="button" className="workspace-auth-switch" onClick={() => void refreshSession()}>Retry connection</button>
    </section>
  </main>;
  if (user) return <>
    <div className={showIntro ? 'hidden' : 'contents'} inert={showIntro}>
      {error && <div role="alert" className="fixed top-4 right-4 z-[2000] rounded-xl bg-rose-900 p-4 text-white">{error}<button type="button" onClick={() => setError('')} className="ml-3" aria-label="Dismiss">×</button></div>}
      {children}
    </div>
    {intro}
  </>;
  if (intro) return intro;
  if (verify && !user) return <main className="workspace-login"><OtpVerificationCard verifyCode={async code => {
    const csrf = await fetch('/clients-calendar/workspace/csrf', { credentials: 'same-origin', headers: { Accept: 'application/json' } }).then(r => r.json());
    const form = new FormData(); form.append('code', code); if (avatarFile) form.append('avatar', avatarFile);
    const response = await fetch('/clients-calendar/workspace/signup/verify', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf.token }, body: form });
    const result = await response.json(); if (!response.ok) throw new Error(result.message || 'Could not verify your email.');
  }} resend={async () => { await workspaceRequest('signup', { name, email: email.trim().toLowerCase(), password, password_confirmation: confirmation }); }} onVerified={async () => {
    setPendingUser({ name, avatar_url: avatarPreview || null });
    try { const session = await workspaceRequest('session'); setPendingAdmin(session.administrator || null); if (session.pendingUser) setPendingUser({ ...session.pendingUser, avatar_url: session.pendingUser.avatar_url || avatarPreview || null }); } catch { /* Keep the selected photo for this session. */ }
    sessionStorage.setItem('viola_waiting_approval', '1'); setPending(true); setVerify(false); setPassword(''); setConfirmation('');
  }} onBack={() => { setVerify(false); setError(''); }} /></main>;
  if (pending && !user) return <main className="workspace-login pending-approval-shell"><section className="pending-approval-card"><div className="approval-transfer"><ApprovalTrail/><div className="approval-transfer-person"><span className="approval-transfer-avatar">{pendingUser?.avatar_url ? <img src={pendingUser.avatar_url} alt="Your profile photo"/> : <span aria-label="No profile photo">{(pendingUser?.name || name || 'U').trim().slice(0,1).toUpperCase()}</span>}</span><strong>{pendingUser?.name || name || 'Your account'}</strong><small>Viola New User</small></div><div className="approval-transfer-link" aria-hidden="true">
    <span className="approval-transfer-track" />
    {[MessageCircle, Folder, Settings].map((Icon, index) => (
      <span key={index} className="approval-transfer-tile"><Icon size={18} /></span>
    ))}
  </div><div className="approval-transfer-person"><span className="approval-transfer-avatar">{pendingAdmin?.avatar_url ? <img src={pendingAdmin.avatar_url} alt=""/> : <img className="approval-transfer-logo" src="/viola-logo.png" alt=""/>}</span><strong>{pendingAdmin?.name || 'Viola'}</strong><small>Administrator</small></div></div><div className="pending-approval-status"><div><h1>{approvedUser ? 'Account approved' : 'Waiting for approval'}</h1><p role="status">{approvedUser ? 'Your account is ready. Continue to your workspace.' : 'Your email is verified. An administrator will review your account.'}</p></div></div>{error && <p role="alert" className="workspace-login-error">{error}</p>}<div className="pending-approval-actions"><button type="button" className={approvedUser ? 'is-approved' : ''} onClick={async () => { setError(''); try { const session = await workspaceRequest('session'); if (session.user) { sessionStorage.removeItem('viola_waiting_approval'); setPending(false); setApprovedUser(null); setUser(session.user); setError(''); } else setError('Your account is still awaiting approval.'); } catch { setError('Could not check approval. Please try again.'); } }}>{approvedUser ? 'Continue to workspace' : 'Check approval status'}</button></div></section></main>;
  return <main data-appearance-shell="authentication" className="workspace-login"><div className="workspace-login-layout"><section className="workspace-login-content">{recovery ? <PasswordRecovery back={() => setRecovery(false)} /> : <form onSubmit={signup ? register : login} onInvalidCapture={e => { e.preventDefault(); setValidationAttempted(true); setError('Please complete the highlighted fields.'); }} onInputCapture={() => { setError(current => current === 'Please complete the highlighted fields.' || current === 'Passwords do not match.' ? '' : current); setLoginFailed(false); }} className={`workspace-login-form${signup ? ' is-signup' : ''}${validationAttempted ? ' is-validated' : ''}`}><div className="workspace-login-brandmark"><img src="/viola-logo.png" alt="Viola" width="48" height="48"/><span>VIOLA WORKSPACE</span></div>{!signup && <h1>Sign in to Viola</h1>}<p>{signup ? 'Create an account to access your workspace.' : 'Sign in to continue to your workspace.'}</p>{error && <p role="alert" className="workspace-login-error">{error}</p>}{notice && <p role="status">{notice}</p>}{signup && !verify && <><label className={`workspace-avatar-upload${avatarFile ? ' is-selected' : ''}`}><span className="workspace-avatar-banner" aria-hidden="true"/><span className="workspace-avatar-control"><span className="workspace-avatar-photo">{avatarPreview ? <img src={avatarPreview} alt="Profile photo preview"/> : <span aria-hidden="true"><Camera size={22}/></span>}</span></span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose required profile photo" required={!avatarFile} onChange={e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 50 * 1024 * 1024) { setError('Choose an image smaller than 50 MB.'); e.currentTarget.value = ''; return; } setError(''); const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') setAvatarCropSource(reader.result); }; reader.readAsDataURL(file); e.currentTarget.value = ''; }} /></label><label>Name<input required maxLength={255} autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="First and Last name" /></label></>}{verify ? <label>Verification code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{4}" maxLength={4} value={code} onChange={e => setCode(e.target.value.replace(/[^0-9]/g, ''))} /></label> : <><label>Email<input required type="email" autoComplete="username" aria-invalid={loginFailed || undefined} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@viola.com" /></label><label>Password<span className="workspace-password-field"><input required type={showPassword ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} aria-invalid={loginFailed || undefined} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>{!signup && <button className="workspace-forgot" type="button" onClick={() => setRecovery(true)}>Forgot password?</button>}{signup && <label>Confirm password<span className="workspace-password-field"><input required type={showConfirmation ? "text" : "password"} autoComplete="new-password" aria-invalid={validationAttempted && Boolean(confirmation) && password !== confirmation || undefined} value={confirmation} onChange={e => setConfirmation(e.target.value)} /><button type="button" aria-label={showConfirmation ? "Hide confirmation password" : "Show confirmation password"} aria-pressed={showConfirmation} onClick={() => setShowConfirmation(!showConfirmation)}>{showConfirmation ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>}</>}<button disabled={busy}>{busy ? 'Please wait…' : verify ? 'Verify email' : signup ? 'Continue' : 'Sign in'}</button><button className="workspace-auth-switch" type="button" onClick={() => { setSignup(!signup); setVerify(false); setError(''); setNotice(''); setValidationAttempted(false); setLoginFailed(false); }}>{signup ? 'Back to sign in' : 'Create an account'}</button></form>}</section></div>{avatarCropSource && <BannerCrop source={avatarCropSource} ratio={1} avatar onCancel={() => setAvatarCropSource('')} onApply={image => { const [meta, data] = image.split(','); const mime = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg'; const bytes = atob(data); const array = new Uint8Array(bytes.length); for (let i = 0; i < bytes.length; i++) array[i] = bytes.charCodeAt(i); const cropped = new File([array], 'profile-photo.jpg', { type: mime }); setAvatarFile(cropped); setAvatarPreview(image); setAvatarCropSource(''); }} />}</main>;
}
