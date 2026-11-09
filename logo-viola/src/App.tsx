import { appPath, basePath } from './base';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Building2,
  Sparkles,
  Users,
  Palette,
  Lightbulb,
  Paintbrush,
  Image as ImageIcon,
  Target,
  MonitorSmartphone,
  MessageSquareText,
  PlusCircle,
  UserCheck,
  ChevronRight,
  ChevronLeft,
  Send,
  CheckCircle2,
  RotateCcw,
  Inbox,
  FileText,
  Clock,
  ExternalLink,
  ShieldAlert,
  Save,
} from 'lucide-react';

import { LogoQuestionnaire, SubmittedBrief } from './types';
import { INITIAL_FORM_DATA, SECTIONS, LANGUAGE_OPTIONS, PERSONALITY_OPTIONS, LOGO_TYPE_OPTIONS, LOGO_STYLE_OPTIONS, LOGO_INCLUSION_OPTIONS, SYMBOL_OPTIONS, COLOR_FEELING_OPTIONS, LOGO_LIKE_OPTIONS, USAGE_OPTIONS, CONTACT_METHOD_OPTIONS } from './data';
import { GlassCard } from './components/GlassCard';
import { FileUploader } from './components/FileUploader';
import { SubmissionDetail } from './components/SubmissionDetail';
import { Dashboard } from './components/Dashboard';
import { BrandboardSandbox } from './components/BrandboardSandbox';
import { ShareView } from './components/ShareView';
import { FormAccessGate } from './components/FormAccessGate';
import { FormLinkManager } from './components/FormLinkManager';
import { baghdadYear } from './time';

const normalizeSubmission = (submission: SubmittedBrief): SubmittedBrief => {
  const data = { ...submission.data };
  for (const field of ['languages', 'personalityTraits', 'logoStyle', 'symbolsIncluded', 'colorFeelings', 'uploadedLogos', 'logoLikes', 'usagePlacements'] as const) {
    if (!Array.isArray(data[field])) data[field] = [] as never;
  }
  return { ...submission, data };
};

export default function App() {
  if (window.location.pathname.startsWith(appPath('/share/'))) return <ShareView />;
  return <AppShell />;
}

function AppShell() {
  const inWorkspace = new URLSearchParams(window.location.search).get('workspace') === '1' && window.location.pathname === appPath('/login');
  const formToken = window.location.pathname.slice(basePath.length).match(/^\/form\/([^/]+)/)?.[1] || '';
  const loginPath = window.location.pathname === appPath('/login');
  const [formUnlocked, setFormUnlocked] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [loggingOutForm, setLoggingOutForm] = useState(false);
  const [formLogoutError, setFormLogoutError] = useState('');
  const logoutStarted = useRef(false);
  const draftSave = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (!formToken) return;
    fetch(appPath(`/api/form-access/${formToken}/status`), { credentials: 'same-origin' }).then((response) => response.json()).then((result) => setFormUnlocked(Boolean(result.unlocked)));
  }, [formToken]);
  if (!formToken && !loginPath) return <main className="min-h-screen flex items-center justify-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)] px-4"><div className="max-w-md bg-white rounded-2xl shadow-xl p-8 text-center border border-viola-gold/30"><img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-24 h-24 object-contain mx-auto rounded-2xl" /><h1 className="text-3xl font-serif font-bold mt-4" data-ui-copy="copy-ad186b704643">Private questionnaire</h1><p className="mt-3 text-stone-500" data-ui-copy="copy-ef39e26c4c60">This form is available only through a private Viola link and 6-digit PIN.</p><button onClick={() => { window.history.pushState({}, '', appPath('/login')); window.location.reload(); }} className="mt-6 text-sm underline" data-ui-copy="copy-b997c922bb8f">Designer Portal</button></div></main>;
  const [admin, setAdmin] = useState<{ email: string; role: string; workspace?: boolean } | null>(null);
  const [workspaceAuth, setWorkspaceAuth] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(loginPath);
  const [loginEmail, setLoginEmail] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  // State for form data
  const [formData, setFormData] = useState<LogoQuestionnaire>(INITIAL_FORM_DATA);

  // State for all submitted briefs
  const [submissions, setSubmissions] = useState<SubmittedBrief[]>(() => {
    return [];
  });

  // View state
  const [viewMode, setViewMode] = useState<'fill-form' | 'dashboard' | 'success-view' | 'view-brief'>(() => {
    return loginPath ? 'dashboard' : 'fill-form';
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [hasStartedBrief, setHasStartedBrief] = useState(false);
  const [activeBrief, setActiveBrief] = useState<SubmittedBrief | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [latestSubmittedId, setLatestSubmittedId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [sharePassword, setSharePassword] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  useEffect(() => {
    if (!loginPath) return;
    fetch(appPath('/api/auth/session'), { credentials: 'same-origin', cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => { setWorkspaceAuth(Boolean(result?.workspace)); if (result?.admin) setAdmin(result.admin); })
      .catch(() => {})
      .finally(() => setCheckingAdmin(false));
  }, [loginPath]);

  useEffect(() => {
    if (!admin) return;
    fetch(appPath('/api/admin/submissions')).then((response) => response.json()).then((result) => {
      if (Array.isArray(result.submissions)) setSubmissions(result.submissions.map(normalizeSubmission));
    });
  }, [admin]);

  useEffect(() => {
    if (!formToken || !formUnlocked) return;
    setDraftReady(false);
    fetch(appPath(`/api/form-drafts/${formToken}`), { credentials: 'same-origin' }).then((response) => {
      if (!response.ok) throw new Error('Could not restore draft');
      return response.json();
    }).then((result) => {
      if (result.draft) {
        const gender = result.draft.audienceGender;
        const audienceGender = gender === 'Male' || gender === 'Female' || gender === 'Both' ? gender : /female/i.test(gender || '') ? 'Female' : /male|men/i.test(gender || '') ? 'Male' : /all|both/i.test(gender || '') ? 'Both' : '';
        setFormData({ ...INITIAL_FORM_DATA, ...result.draft, audienceGender });
        setHasStartedBrief(true);
      }
      setDraftReady(true);
    }).catch(() => { setFormUnlocked(false); });
  }, [formToken, formUnlocked]);

  useEffect(() => {
    if (!formToken || !formUnlocked || !draftReady || viewMode !== 'fill-form' || loggingOutForm) return;
    setDraftStatus('saving');
    const timer = setTimeout(() => {
      if (logoutStarted.current) return;
      draftSave.current = fetch(appPath(`/api/form-drafts/${formToken}`), { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: formData }) })
        .then((response) => { if (!response.ok) throw new Error('Could not save draft'); setDraftStatus('saved'); })
        .catch(() => { setDraftStatus('error'); });
    }, 600);
    return () => clearTimeout(timer);
  }, [formData, formToken, formUnlocked, draftReady, viewMode, loggingOutForm]);

  const handleFormLogout = async () => {
    if (!formToken || loggingOutForm) return;
    logoutStarted.current = true;
    setLoggingOutForm(true);
    setFormLogoutError('');
    try {
      await draftSave.current;
      if (viewMode === 'fill-form' && draftReady) {
        const saved = await fetch(appPath(`/api/form-drafts/${formToken}`), { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: formData }) });
        if (!saved.ok) throw new Error('Your draft could not be saved. Please try again before logging out.');
      }
      const response = await fetch(appPath(`/api/form-access/${formToken}/logout`), { method: 'POST', credentials: 'same-origin' });
      if (!response.ok) throw new Error('Could not log out. Please try again.');
      setFormUnlocked(false);
      setDraftReady(false);
      setFormData(INITIAL_FORM_DATA);
      setHasStartedBrief(false);
      setCurrentStep(1);
      setActiveBrief(null);
      setValidationErrors({});
      setViewMode('fill-form');
      setDraftStatus('idle');
    } catch (error) { setFormLogoutError(error instanceof Error ? error.message : 'Could not log out.'); }
    finally { logoutStarted.current = false; setLoggingOutForm(false); }
  };

  if (formToken && !formUnlocked) return <FormAccessGate token={formToken} onUnlocked={() => setFormUnlocked(true)} />;
  if (formToken && !draftReady) return <main className="min-h-screen grid place-items-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)]">Restoring your saved draft…</main>;

  // Validate current step before proceeding
  const validateStep = (step: number): boolean => {
    const errors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.brandNameEnglish.trim()) {
        errors.brandNameEnglish = 'Brand Name (English) is required exactly as it should appear in the logo.';
      }
      if (formData.languages.length === 0) {
        errors.languages = 'Please select at least one language to appear in the logo.';
      }
      if (!formData.industry.trim()) {
        errors.industry = 'Please specify your industry (e.g., Restaurant, Medical, Tech).';
      }
      if (!formData.aboutBusiness.trim()) {
        errors.aboutBusiness = 'A short description of your business helps our designers tremendously.';
      }
    }

    if (step === 3) {
      if (!formData.logoType) {
        errors.logoType = 'Please select your preferred type of logo (or select "I\'m not sure").';
      }
    }

    if (step === 5) {
      if (!formData.fullName.trim()) {
        errors.fullName = 'Please enter your full name.';
      }
      if (!formData.phoneWhatsApp.trim()) {
        errors.phoneWhatsApp = 'Phone / WhatsApp is required for design presentation.';
      }
      if (!formData.email.trim()) {
        errors.email = 'Please provide a valid email address.';
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        errors.email = 'Please enter a valid email address.';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 5));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetForm = () => {
    if (confirm('Are you sure you want to discard your draft and start over?')) {
      if (formToken) fetch(appPath(`/api/form-drafts/${formToken}`), { method: 'DELETE', credentials: 'same-origin' });
      setFormData(INITIAL_FORM_DATA);
      setCurrentStep(1);
      setValidationErrors({});
      setHasStartedBrief(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(5)) return;
    fetch(appPath('/api/submissions'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: formData }) })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Submission failed');
        const newSubmission = normalizeSubmission(result.submission as SubmittedBrief);
        setSubmissions((prev) => [newSubmission, ...prev]);
        setLatestSubmittedId(newSubmission.id);
        setActiveBrief(newSubmission);
        setFormData(INITIAL_FORM_DATA);
        setCurrentStep(1);
        setViewMode('success-view');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch((error) => alert(error.message));
  };

  const handleDeleteSubmission = (id: string) => {
    fetch(appPath(`/api/admin/submissions/${id}`), { method: 'DELETE' }).then((response) => {
      if (response.ok) setSubmissions((prev) => prev.filter((s) => s.id !== id));
    });
  };

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();
    setLoginError('');
    fetch(appPath('/api/auth/login'), { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }) })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Login failed');
        setAdmin(result.admin);
        setLoginPassword('');
      })
      .catch((error) => setLoginError(error.message || 'Login failed. Check the username and password.'));
  };

  if (checkingAdmin && loginPath) return <main className="min-h-screen grid place-items-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)]">Restoring your admin session…</main>;
  if (viewMode === 'dashboard' || viewMode === 'view-brief') {
    if (!admin && workspaceAuth) return <main className="min-h-screen grid place-items-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)] px-4"><p className="text-center text-stone-600" data-ui-copy="copy-328f8a98820a">A signed-in Viola Workspace super admin account is required to access logo briefs.</p></main>;
    if (!admin) return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)] px-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-8 rounded-2xl shadow-xl border border-viola-gold/30 space-y-4">
          <img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-20 h-20 object-contain mx-auto rounded-2xl" />
          <h1 className="text-2xl font-serif font-bold text-stone-900" data-ui-copy="copy-b997c922bb8f">Designer Portal</h1>
          <p className="text-sm text-stone-500"><span data-ui-copy="copy-bdfc7ea87b3d">Administrator login required. Use username </span><strong data-ui-copy="copy-608ff1a3f316">admin</strong>.</p>
          <input aria-label="Email or username" autoComplete="username" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="Email or username" className="w-full rounded-xl border p-3" data-ui-placeholder="copy-9dd33741c76d" data-ui-aria-label="copy-2a0f6050abde" />
          <input aria-label="Password" autoComplete="current-password" type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Password" className="w-full rounded-xl border p-3" data-ui-placeholder="copy-5243fc406380" data-ui-aria-label="copy-fbed42da399e" />
          {loginError && <p className="text-sm text-red-600">{loginError}</p>}
          <button className="w-full rounded-xl bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] p-3 font-bold" data-ui-copy="copy-d564ef474038">Sign in</button>
        </form>
      </div>
    );
  }

  // Helper to toggle checkbox values in arrays
  const handleCheckboxToggle = (field: keyof LogoQuestionnaire, value: string) => {
    const currentList = formData[field] as string[];
    if (currentList.includes(value)) {
      setFormData({
        ...formData,
        [field]: currentList.filter((item) => item !== value),
      });
    } else {
      setFormData({
        ...formData,
        [field]: [...currentList, value],
      });
    }
  };

  // Steps definitions with icons and descriptions
  const stepMeta = [
    { num: 1, title: 'Business Info', desc: 'Define your brand name, languages, and core business model.' },
    { num: 2, title: 'Brand Persona', desc: 'Identify your brand voice traits and target customer profiles.' },
    { num: 3, title: 'Art Direction', desc: 'Select preferred logotypes, styling, and creative concepts.' },
    { num: 4, title: 'Colors & Inspo', desc: 'Define color palettes, upload references, and write inspirations.' },
    { num: 5, title: 'Finalize & Contact', desc: 'Add competitors, slogans, and submit your contact details.' },
  ];

  const STEP_TIPS = [
    "Clear language requirements help designers map out cohesive localized wordmarks.",
    "Your brand voice and traits dictate the weight, rounding, and spacing of custom typography.",
    "Focusing on custom logotypes gives our design team ample freedom to sculpt iconic motifs.",
    "Upload 2–10 visual examples of logos you like to align the aesthetic and art direction.",
    "Double check your contact details so we can present concepts without any delay."
  ];

  return (
    <div className={`relative min-h-screen overflow-x-hidden px-4 md:px-8 selection:bg-viola-gold-dark selection:text-viola-dark ${inWorkspace ? 'workspace-embedded pt-7 pb-32' : 'py-10'}`}>
      {/* Absolute Ambient Background Blobs for Glassmorphism pop */}
      <div className="absolute top-10 right-[-10%] w-[45vw] h-[45vw] rounded-full bg-gradient-to-tr from-[var(--ui-color-24afd39ef2,#f4e8be)]/40 to-[var(--ui-color-8eaa6a33ab,#d5c38c)]/15 blur-[120px] pointer-events-none animate-pulse-slow" />
      <div className="absolute bottom-10 left-[-15%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-tr from-[var(--ui-color-8eaa6a33ab,#d5c38c)]/20 to-[var(--ui-color-b09f2430b8,#fdfaf0)]/40 blur-[140px] pointer-events-none animate-pulse-slow-reverse" />

      {/* Top Navbar Header */}
      <header className="max-w-5xl mx-auto mb-10 relative z-10 print:hidden">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b border-viola-gold/40 pb-6">
          {/* Brand logo */}
          <div className="text-center sm:text-left flex items-center gap-3 group">
            <img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-10 h-10 object-contain rounded-xl bg-white/70 group-hover:scale-105 transition-transform duration-300" />
            <div>
            <h1 className="text-2xl font-serif font-bold tracking-wide text-slate-900 flex items-center gap-1.5"><span data-ui-copy="copy-bb8e31148d25">Viola </span><span className="text-[9px] font-sans font-extrabold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] uppercase tracking-widest bg-slate-950/5 px-2 py-0.5 rounded-full" data-ui-copy="copy-1fb99668714e">Studio</span>
              </h1>
              <p className="text-[9px] tracking-[0.25em] uppercase opacity-50 font-bold block mt-0.5 text-slate-800" data-ui-copy="copy-69f90404ef33">
                Creative Design Brief
              </p>
            </div>
          </div>

          {/* Nav Mode Controls */}
          <div className="flex items-center gap-1.5 bg-white/40 backdrop-blur-md p-1.5 rounded-full border border-white/60">
            {formToken && <button
              onClick={() => {
                setViewMode('fill-form');
                setActiveBrief(null);
              }}
              className={`px-5 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase transition-all duration-300 ${
                viewMode === 'fill-form'
                  ? 'bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] shadow-lg shadow-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
              }`}
             data-ui-copy="copy-2414780c1deb">
              Logo Questionnaire
            </button>}
            <a
              href={appPath('/login')}
              className={`px-5 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase transition-all duration-300 flex items-center gap-2 ${
                viewMode === 'dashboard' || viewMode === 'view-brief'
                  ? 'bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] shadow-lg shadow-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" /><span data-ui-copy="copy-5f2a5cac3af4">Designer Portal
              </span>{submissions.length > 0 && (
                <span className="bg-[var(--ui-color-24afd39ef2,#f4e8be)] text-slate-900 font-bold px-1.5 py-0.2 rounded-full text-[10px]">
                  {submissions.length}
                </span>
              )}
            </a>
            {formToken && <button type="button" disabled={loggingOutForm} onClick={handleFormLogout} className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-red-700 disabled:opacity-50">{loggingOutForm ? <span data-ui-copy="copy-668956a129f8">{"Saving draft…"}</span> : <span data-ui-copy="copy-515f9522b177">{"Log out of form"}</span>}</button>}
            {admin && !admin.workspace && <button onClick={() => fetch(appPath('/api/auth/logout'), { method: 'POST', credentials: 'same-origin' }).finally(() => { setAdmin(null); setSubmissions([]); setViewMode('dashboard'); })} className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-red-700" data-ui-copy="copy-23093041ddae">Log out</button>}
          </div>
        </div>
      </header>
      {formLogoutError && <p role="alert" className="max-w-5xl mx-auto mb-4 text-sm text-red-700 relative z-10">{formLogoutError}</p>}

      {/* Main Content Stage */}
      <main className="relative z-10 max-w-5xl mx-auto">
        <AnimatePresence mode="wait">
          {/* VIEW: Dashboard / Designer Portal */}
          {(viewMode === 'dashboard') && (
            <motion.div
              key="dashboard-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            >
              <Dashboard
                submissions={submissions}
                onSelect={(sub) => {
                  setActiveBrief(sub);
                  setViewMode('view-brief');
                }}
                onDelete={handleDeleteSubmission}
              />
              <FormLinkManager />
            </motion.div>
          )}

          {/* VIEW: Inspect Brief Dossier */}
          {viewMode === 'view-brief' && activeBrief && (
            <motion.div
              key="view-brief-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.3 }}
            >
              <>
                <div className="max-w-4xl mx-auto mb-4 bg-white rounded-xl border border-viola-gold/30 p-4 flex flex-wrap gap-2 items-center print:hidden">
                  <select value={activeBrief.status || 'new'} onChange={(event) => fetch(appPath(`/api/admin/submissions/${activeBrief.id}/status`), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: event.target.value }) }).then((response) => response.json()).then((result) => { if (result.submission) { setActiveBrief(result.submission); setSubmissions((items) => items.map((item) => item.id === result.submission.id ? result.submission : item)); } })} className="rounded-lg border p-2 text-sm">
                    {['new', 'reviewing', 'contacted', 'in_progress', 'awaiting_client', 'approved', 'completed', 'archived', 'rejected'].map((status) => <option key={status}>{status}</option>)}
                  </select>
                  <input value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Internal note" className="rounded-lg border p-2 text-sm flex-1 min-w-[180px]" data-ui-placeholder="copy-bac2f05d230f" />
                  <button onClick={() => { fetch(appPath(`/api/admin/submissions/${activeBrief.id}/notes`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: noteText }) }).then((response) => { if (response.ok) setNoteText(''); }); }} className="rounded-lg bg-slate-900 text-white px-3 py-2 text-sm" data-ui-copy="copy-208423a0f274">Add note</button>
                  <input type="password" value={sharePassword} onChange={(event) => setSharePassword(event.target.value)} placeholder="Customer link password" className="rounded-lg border p-2 text-sm" data-ui-placeholder="copy-95a2fa2730e8" />
                  <button onClick={() => fetch(appPath(`/api/admin/submissions/${activeBrief.id}/share-link`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: sharePassword }) }).then((response) => response.json()).then((result) => result.url && setShareUrl(result.url))} className="rounded-lg bg-viola-gold px-3 py-2 text-sm" data-ui-copy="copy-220b7c1b1d3a">Create link</button>
                  {shareUrl && <input readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} className="basis-full rounded-lg border p-2 text-xs" />}
                </div>
                <SubmissionDetail submission={activeBrief} onBack={() => setViewMode('dashboard')} />
              </>
            </motion.div>
          )}

          {/* VIEW: Submission success card */}
          {viewMode === 'success-view' && activeBrief && (
            <motion.div
              key="success-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-2xl mx-auto"
            >
              <GlassCard className="text-center py-12 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-viola-gold" />
                <div className="w-16 h-16 bg-viola-gold-light border border-viola-gold rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <CheckCircle2 className="w-8 h-8 text-viola-charcoal" />
                </div>

                <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-viola-gold-dark block mb-2" data-ui-copy="copy-cba9c0fc2c55">
                  Dossier Submitted Successfully
                </span>
                <h1 className="text-3xl font-serif font-bold text-stone-900 tracking-tight" data-ui-copy="copy-9409cb8e360b">
                  Thank You!
                </h1>
                <p className="text-stone-600 text-sm max-w-md mx-auto mt-3"><span data-ui-copy="copy-d47f25ef0587">Your logo design brief for </span><strong className="text-stone-800 font-semibold">{activeBrief.data.brandNameEnglish}</strong><span data-ui-copy="copy-77ef1ed30132">has been successfully received by the Viola Agency creative team.
                </span></p>

                <div className="mt-8 bg-viola-gold-light/40 border border-viola-gold/30 rounded-xl p-4 text-left max-w-sm mx-auto space-y-2 text-xs text-stone-700">
                  <div className="flex justify-between">
                    <span className="font-semibold uppercase text-[10px] text-stone-500" data-ui-copy="copy-f822a1b8cb0c">Contact:</span>
                    <span className="font-medium text-stone-900">{activeBrief.data.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold uppercase text-[10px] text-stone-500" data-ui-copy="copy-81f5fa2210e9">WhatsApp:</span>
                    <span className="font-medium text-stone-900">{activeBrief.data.phoneWhatsApp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold uppercase text-[10px] text-stone-500" data-ui-copy="copy-7b5f87cb0cf6">Email:</span>
                    <span className="font-medium text-stone-900">{activeBrief.data.email}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-center items-center mt-10">
                  <button
                    onClick={() => setViewMode('view-brief')}
                    className="w-full sm:w-auto px-6 py-2.5 bg-viola-dark hover:bg-viola-charcoal text-white rounded-xl text-sm font-bold shadow-md tracking-wide transition-all border border-viola-gold/25"
                   data-ui-copy="copy-b494105dc795">
                    View Completed Brief
                  </button>
                  <button
                    onClick={() => {
                      setFormData(INITIAL_FORM_DATA);
                      setCurrentStep(1);
                      setHasStartedBrief(false);
                      setViewMode('fill-form');
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" /><span data-ui-copy="copy-8e21287909ff">Fill Another Brief
                  </span></button>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {/* VIEW: Fill Questionnaire Multi-step Form */}
          {viewMode === 'fill-form' && (
            <AnimatePresence mode="wait">
              {!hasStartedBrief ? (
                <motion.div
                  key="brief-welcome-screen"
                  initial={{ opacity: 0, scale: 0.98, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -15 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-4xl mx-auto space-y-6"
                >
                  {/* Grand Intro Banner */}
                  <div className="bg-gradient-to-br from-white/60 to-white/30 backdrop-blur-xl border border-white/80 rounded-[36px] p-8 md:p-14 shadow-2xl shadow-stone-900/5 relative overflow-hidden text-center">
                    {/* Decorative Top Line */}
                    <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-slate-900 via-[var(--ui-color-8eaa6a33ab,#d5c38c)] to-slate-900" />

                    {/* Floating subtle radial glare */}
                    <div className="absolute -top-12 -right-12 w-48 h-48 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/15 rounded-full blur-2xl pointer-events-none" />

                     <img src={appPath('/Viola-Logo.png')} alt="Viola" className="w-12 h-12 object-contain rounded-2xl shadow-md mx-auto mb-6" />

                    <span className="text-[10px] tracking-[0.3em] uppercase font-extrabold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] block mb-3" data-ui-copy="copy-af452dff349d">
                      Viola Studio Protocol
                    </span>
                    <h2 className="text-3xl md:text-5xl font-serif font-bold text-slate-950 tracking-tight leading-tight max-w-2xl mx-auto" data-ui-copy="copy-96272ebc0b97">
                      Let's Construct Your Brand Legacy.
                    </h2>

                    <div className="w-12 h-0.5 bg-slate-950/10 mx-auto my-6" />

                    <p className="text-slate-600 text-xs md:text-sm max-w-xl mx-auto leading-relaxed font-medium" data-ui-copy="copy-2796673a1906">
                      Welcome to the Viola Corporate Identity Blueprint. This guided exploration operates at the intersection of strategic intent, high-fashion typography, and architectural geometry.
                    </p>

                    {/* Quick Guide Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-10 text-left">
                      {[
                        { step: "01", title: "Discovery", desc: "Brand name, languages & markets" },
                        { step: "02", title: "Personality", desc: "Aesthetic tone & voice indicators" },
                        { step: "03", title: "Structure", desc: "Logotype mechanics & concepts" },
                        { step: "04", title: "Chroma", desc: "Inspiration boards & palettes" },
                        { step: "05", title: "Dossier", desc: "Contact details & final review" }
                      ].map((item, idx) => (
                        <div key={idx} className="bg-white/40 border border-white/60 backdrop-blur-sm p-4 rounded-2xl shadow-sm flex flex-col justify-between hover:border-slate-300 transition-colors duration-250">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] mb-3">{item.step}</span>
                          <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 leading-tight mb-1">{item.title}</h4>
                            <p className="text-[9px] text-slate-500 font-medium leading-tight">{item.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Creative Manifesto Block */}
                    <div className="mt-10 bg-[var(--ui-color-b09f2430b8,#fdfaf0)]/70 border border-[var(--ui-color-24afd39ef2,#f4e8be)]/35 rounded-2xl p-5 md:p-7 max-w-2xl mx-auto relative shadow-inner">
                      <p className="text-xs md:text-sm font-sans text-slate-700 leading-relaxed font-normal" data-ui-copy="copy-d4d2b1fbc529">
                        "We believe brand design is the visual anchor of human connection. This questionnaire isn't just a form; it's an immersive discovery session to define your narrative."
                      </p>
                      <span className="text-[8px] tracking-widest uppercase font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] block mt-3" data-ui-copy="copy-9d7c0e1bfea8">— Viola Design Directorate</span>
                    </div>

                    {/* Launch Action */}
                    <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center items-center">
                      <button
                        type="button"
                        onClick={() => setHasStartedBrief(true)}
                        className="w-full sm:w-auto px-10 py-4 bg-slate-950 hover:bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded-2xl text-[11px] font-bold tracking-[0.15em] uppercase shadow-lg shadow-slate-950/10 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0"
                       data-ui-copy="copy-c574857b7e75">
                        Initiate Creative Protocol ✦
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="brief-form-active"
                  initial={{ opacity: 0, scale: 0.99 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-8"
                >
                  {/* Form Intro Banner (Compact when active) */}
                  <div className="text-center max-w-xl mx-auto mb-8">
                    <span className="px-3 py-1 bg-viola-gold text-[10px] tracking-widest font-bold text-stone-700 uppercase rounded-full border border-viola-gold-dark/30 shadow-sm inline-block mb-3" data-ui-copy="copy-2414780c1deb">
                      Logo Questionnaire
                    </span>
                    <h2 className="text-2xl md:text-3xl font-serif text-stone-900 font-semibold tracking-tight" data-ui-copy="copy-7ae4679ac498">
                      Brand Identity Brief
                    </h2>
                  </div>

                  {/* Step Navigation Progress Tracker (Simplified for top of mobile to keep it lightweight) */}
                  <div className="flex lg:hidden items-center justify-between px-4 py-2.5 bg-slate-950/5 border border-slate-950/10 rounded-2xl text-xs text-slate-700">
                    <span className="font-semibold text-slate-800"><span data-ui-copy="copy-51d15c327191">Step </span>{currentStep}<span data-ui-copy="copy-00354ed55918">of 5: </span>{stepMeta[currentStep - 1]?.title}
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold uppercase tracking-wider">
                      <Save className="w-3.5 h-3.5 text-slate-400" />
                       {draftStatus === 'saving' ? <span data-ui-copy="copy-ef98c33d76bd">{"Saving…"}</span> : draftStatus === 'error' ? <span data-ui-copy="copy-3c0bf0ef7a69">{"Save failed"}</span> : draftStatus === 'saved' ? <span data-ui-copy="copy-b6baf7329338">{"Saved"}</span> : <span data-ui-copy="copy-c273fedc5a72">{"Draft"}</span>}
                    </span>
                  </div>

              {/* Form Entry Area */}
              <form onSubmit={handleSubmit} className="space-y-6" id="logo-design-brief-form">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column (Desktop Sidebar & Live Sandbox) */}
                  <div className="lg:col-span-4 hidden lg:flex flex-col gap-6 sticky top-6">
                    <aside className="bg-white/40 backdrop-blur-md border border-white/60 rounded-[32px] p-8 flex flex-col shadow-xl shadow-stone-900/5">
                      <div className="mb-10 flex items-center gap-2.5">
                         <img src={appPath('/Viola-Logo.png')} alt="" className="w-8 h-8 rounded-lg object-contain shadow-sm" />
                        <div>
                          <h1 className="text-lg font-serif font-bold tracking-wide text-slate-900 leading-none" data-ui-copy="copy-00f8ab6ceffc">Viola</h1>
                          <p className="text-[8px] tracking-widest uppercase opacity-50 font-extrabold text-slate-600 mt-0.5" data-ui-copy="copy-107181c086bb">Design Brief</p>
                        </div>
                      </div>

                      <nav className="space-y-6 flex-grow">
                        {stepMeta.map((s) => {
                          const isActive = s.num === currentStep;
                          const isDone = s.num < currentStep;
                          return (
                            <div
                              key={s.num}
                              onClick={() => {
                                if (s.num !== currentStep) {
                                  if (s.num > currentStep && !validateStep(currentStep)) {
                                    return; // Don't allow forward if invalid
                                  }
                                  setCurrentStep(s.num);
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }
                              }}
                              className={`flex items-center gap-4 group cursor-pointer transition-all duration-200 ${
                                isActive ? 'opacity-100' : 'opacity-50 hover:opacity-90'
                              }`}
                            >
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                                isActive
                                  ? 'bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] shadow-md shadow-slate-900/20 ring-4 ring-slate-900/5'
                                  : isDone
                                  ? 'bg-white border border-slate-300 text-slate-800 shadow-sm'
                                  : 'border border-slate-300/60 text-slate-400'
                              }`}>
                                {isDone ? '✓' : `0${s.num}`}
                              </div>
                              <div className="flex flex-col">
                                <span className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                                  isActive ? 'text-slate-950' : isDone ? 'text-slate-700 font-medium' : 'text-slate-400 font-normal'
                                }`}>
                                  {s.title}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </nav>

                      <div className="pt-8 border-t border-white/40 mt-10">
                        <div className="w-full bg-slate-900/10 h-1 rounded-full overflow-hidden">
                          <div className="bg-slate-900 h-1 rounded-full transition-all duration-300" style={{ width: `${(currentStep / 5) * 100}%` }}></div>
                        </div>
                        <p className="mt-3 text-[10px] font-semibold opacity-50 uppercase tracking-widest text-slate-600"><span data-ui-copy="copy-7ea67f91bc15">Progress </span>{Math.round((currentStep / 5) * 100)}%</p>

                        {/* Autosave on sidebar */}
                        <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase tracking-wider mt-4">
                          <Save className="w-3.5 h-3.5 text-slate-400" />
                           <span className="font-semibold">{draftStatus === 'saving' ? <span data-ui-copy="copy-ef98c33d76bd">{"Saving…"}</span> : draftStatus === 'error' ? <span data-ui-copy="copy-3c0bf0ef7a69">{"Save failed"}</span> : draftStatus === 'saved' ? <span data-ui-copy="copy-b6baf7329338">{"Saved"}</span> : <span data-ui-copy="copy-c273fedc5a72">{"Draft"}</span>}</span>
                        </div>
                      </div>
                    </aside>

                    {/* Live Creative Sandbox Preview Widget */}
                    <BrandboardSandbox formData={formData} />
                  </div>

                  {/* Right Content Area */}
                  <div className="lg:col-span-8 space-y-6">
                <AnimatePresence mode="wait">
                  {/* STEP 1: Business Information */}
                  {currentStep === 1 && (
                    <motion.div
                      key="step-1"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-6"
                    >
                      {/* Step 1 Editorial Intro Block */}
                      <div className="bg-gradient-to-br from-white/50 to-white/30 backdrop-blur-md border border-white/60 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] tracking-wider uppercase" data-ui-copy="copy-d7bd01df63ed">Protocol Step 01</span>
                          <div className="h-px bg-slate-950/10 flex-grow" />
                          <span className="px-2 py-0.5 bg-slate-950 text-[8px] tracking-[0.2em] font-extrabold uppercase text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded" data-ui-copy="copy-bf72d31ac09c">Anchor Stage</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-950 tracking-tight leading-tight" data-ui-copy="copy-a9b4fa368b44">
                          The Identity Foundation & Lexicon
                        </h3>
                        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-2xl leading-relaxed" data-ui-copy="copy-03260162f607">
                          Every timeless brand mark begins with a robust linguistic foundation. Here, we outline your brand names across English, Kurdish, and Arabic scripts. This allows our typographic designers to establish proper visual balance, character alignment, and phonics across languages, tailored specifically to your business sector.
                        </p>
                      </div>

                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Building2 className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-2b2cf78578bc">1. Business Information
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-fe58fc2b5b13">Please write your brand specifications exactly as desired.</p>
                        </div>

                        {/* Brand Names Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-b3960d46967b">
                              Brand Name (English) *
                            </label>
                            <input
                              type="text"
                              value={formData.brandNameEnglish}
                              onChange={(e) => setFormData({ ...formData, brandNameEnglish: e.target.value })}
                              placeholder="e.g., Viola Agency"
                              className={`w-full p-3 rounded-xl border text-sm glass-input ${
                                validationErrors.brandNameEnglish ? 'border-red-400 focus:border-red-500' : ''
                              }`} data-ui-placeholder="copy-e21f56d568a0"
                            />
                            {validationErrors.brandNameEnglish && (
                              <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3 shrink-0" />
                                {validationErrors.brandNameEnglish}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-4c6966cf4836">
                              Brand Name (Kurdish)
                            </label>
                            <input
                              type="text"
                              value={formData.brandNameKurdish}
                              onChange={(e) => setFormData({ ...formData, brandNameKurdish: e.target.value })}
                              placeholder="e.g., ڤیۆلا"
                              className="w-full p-3 rounded-xl border text-sm glass-input"
                              dir="auto" data-ui-placeholder="copy-fcd45774c657"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-859a928f8fd1">
                              Brand Name (Arabic)
                            </label>
                            <input
                              type="text"
                              value={formData.brandNameArabic}
                              onChange={(e) => setFormData({ ...formData, brandNameArabic: e.target.value })}
                              placeholder="e.g., وكالة فيولا"
                              className="w-full p-3 rounded-xl border text-sm glass-input"
                              dir="auto" data-ui-placeholder="copy-e80b59108a61"
                            />
                          </div>
                        </div>

                        {/* Logo Languages Checkboxes */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-f966e3dc24f2">
                            Which language(s) should appear in the logo? *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {LANGUAGE_OPTIONS.map((lang) => {
                              const isChecked = formData.languages.includes(lang);
                              return (
                                <button
                                  type="button"
                                  key={lang}
                                  onClick={() => handleCheckboxToggle('languages', lang)}
                                  className={`p-3 text-xs font-medium rounded-xl text-left border transition-all duration-200 flex items-center justify-between ${
                                    isChecked
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 font-semibold shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  {lang}
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all ${
                                      isChecked
                                        ? 'bg-viola-charcoal border-viola-charcoal text-white'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isChecked && <div className="w-1.5 h-1.5 bg-viola-gold rounded-full" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {validationErrors.languages && (
                            <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              {validationErrors.languages}
                            </p>
                          )}
                        </div>

                        {/* Industry */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-9a432b5a7be3">
                            Industry *
                          </label>
                          <input
                            type="text"
                            value={formData.industry}
                            onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                            placeholder="Restaurant, Construction, Medical, Technology, Automotive, etc."
                            className={`w-full p-3 rounded-xl border text-sm glass-input ${
                              validationErrors.industry ? 'border-red-400' : ''
                            }`} data-ui-placeholder="copy-d1850dff8d87"
                          />
                          {validationErrors.industry && (
                            <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              {validationErrors.industry}
                            </p>
                          )}
                        </div>

                        {/* Tell us about business */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-6840a67c056b">
                            Tell us about your business *
                          </label>
                          <textarea
                            value={formData.aboutBusiness}
                            onChange={(e) => setFormData({ ...formData, aboutBusiness: e.target.value })}
                            placeholder="Describe your company, main products, or services offered..."
                            rows={4}
                            className={`w-full p-3 rounded-xl border text-sm glass-input ${
                              validationErrors.aboutBusiness ? 'border-red-400' : ''
                            }`} data-ui-placeholder="copy-a200f727b30d"
                          />
                          {validationErrors.aboutBusiness && (
                            <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              {validationErrors.aboutBusiness}
                            </p>
                          )}
                        </div>
                      </GlassCard>
                    </motion.div>
                  )}

                  {/* STEP 2: Brand Personality & Target Audience */}
                  {currentStep === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-6"
                    >
                      {/* Step 2 Editorial Intro Block */}
                      <div className="bg-gradient-to-br from-white/50 to-white/30 backdrop-blur-md border border-white/60 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] tracking-wider uppercase" data-ui-copy="copy-92b84660b77d">Protocol Step 02</span>
                          <div className="h-px bg-slate-950/10 flex-grow" />
                          <span className="px-2 py-0.5 bg-slate-950 text-[8px] tracking-[0.2em] font-extrabold uppercase text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded" data-ui-copy="copy-7602082a3f55">Aesthetic Voice</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-950 tracking-tight leading-tight" data-ui-copy="copy-bc8616f7abc7">
                          The Persona & Market Resonance
                        </h3>
                        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-2xl leading-relaxed" data-ui-copy="copy-c3ee8472bd94">
                          A brand mark is a direct translation of personality. Choosing traits like "Elegant" or "Heritage" directs our team to utilize fluid serifs, while "Modern" and "Bold" point us to pure geometry and high-contrast forms. Aligning these traits with your target customer guarantees immediate subconscious recognition.
                        </p>
                      </div>

                      {/* Brand Personality card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-c28facf3a735">2. Brand Personality
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-92c273d5da4d">If your brand were a person, how would you describe it? (Select all that apply)</p>
                        </div>

                        {/* Personality tags grid selector */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {PERSONALITY_OPTIONS.map((trait) => {
                            const isChecked = formData.personalityTraits.includes(trait);
                            return (
                              <button
                                type="button"
                                key={trait}
                                onClick={() => handleCheckboxToggle('personalityTraits', trait)}
                                className={`p-3 rounded-xl text-left border text-xs font-medium transition-all duration-200 flex items-center gap-2.5 ${
                                  isChecked
                                    ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 font-semibold shadow-inner'
                                    : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-all ${
                                    isChecked
                                      ? 'bg-viola-charcoal border-viola-charcoal text-viola-gold'
                                      : 'border-stone-300 bg-white'
                                  }`}
                                >
                                  {isChecked && <span className="text-[10px] font-bold" data-ui-copy="copy-4dcd65f32d19">✓</span>}
                                </span>
                                {trait}
                              </button>
                            );
                          })}
                        </div>
                      </GlassCard>

                      {/* Target Audience card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Users className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-963ca9197861">3. Target Audience
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-ac63eaa4d658">Who are your customers? Complete as many indicators as relevant.</p>
                        </div>

                        {/* Audience demographics inputs */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-bcc682424f25">
                              Age Group
                            </label>
                            <input
                              type="text"
                              value={formData.audienceAge}
                              onChange={(e) => setFormData({ ...formData, audienceAge: e.target.value })}
                              placeholder="e.g., 25-45, Teenagers, Seniors, etc."
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-57fa4d4219e9"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-6e3a9db31a9c">
                              Gender
                            </label>
                             <select
                               value={formData.audienceGender}
                               onChange={(e) => setFormData({ ...formData, audienceGender: e.target.value as LogoQuestionnaire['audienceGender'] })}
                               className="w-full p-3 rounded-xl border text-sm glass-input"
                             >
                               <option value="" data-ui-copy="copy-162005268a50">Select gender</option>
                               <option value="Male" data-ui-copy="copy-2f3735c38a9c">Male</option>
                               <option value="Female" data-ui-copy="copy-08ce98123e3c">Female</option>
                               <option value="Both" data-ui-copy="copy-6430a6371770">Both</option>
                             </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-2fc062661dc1">
                              Location
                            </label>
                            <input
                              type="text"
                              value={formData.audienceLocation}
                              onChange={(e) => setFormData({ ...formData, audienceLocation: e.target.value })}
                              placeholder="e.g., Erbil, Sulaymaniyah, National, Global"
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-983722e63825"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-796a15dce259">
                              Profession
                            </label>
                            <input
                              type="text"
                              value={formData.audienceProfession}
                              onChange={(e) => setFormData({ ...formData, audienceProfession: e.target.value })}
                              placeholder="e.g., Students, Business owners, Medical experts"
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-10a4e6d18a7e"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-03b7e7cdbd2c">
                              Income Level
                            </label>
                            <input
                              type="text"
                              value={formData.audienceIncome}
                              onChange={(e) => setFormData({ ...formData, audienceIncome: e.target.value })}
                              placeholder="e.g., Premium, Middle, Economical, All levels"
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-61dc1155be65"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-5a9d8b3f8426">
                              Other Audience Information
                            </label>
                            <input
                              type="text"
                              value={formData.audienceOther}
                              onChange={(e) => setFormData({ ...formData, audienceOther: e.target.value })}
                              placeholder="Tech-savvy individuals, active social media users, etc."
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-2476a9356ca2"
                            />
                          </div>
                        </div>
                      </GlassCard>
                    </motion.div>
                  )}

                  {/* STEP 3: Logo Preferences & Concept */}
                  {currentStep === 3 && (
                    <motion.div
                      key="step-3"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-6"
                    >
                      {/* Step 3 Editorial Intro Block */}
                      <div className="bg-gradient-to-br from-white/50 to-white/30 backdrop-blur-md border border-white/60 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] tracking-wider uppercase" data-ui-copy="copy-0aac9cd5ad32">Protocol Step 03</span>
                          <div className="h-px bg-slate-950/10 flex-grow" />
                          <span className="px-2 py-0.5 bg-slate-950 text-[8px] tracking-[0.2em] font-extrabold uppercase text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded" data-ui-copy="copy-7b92c5017207">Architecture Stage</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-950 tracking-tight leading-tight" data-ui-copy="copy-eb48c7736d2b">
                          The Structural Archetypes
                        </h3>
                        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-2xl leading-relaxed" data-ui-copy="copy-118cb860b824">
                          Visual composition governs brand memorability. Here, you specify the structural configuration of your brand’s seal. Whether choosing a classic Wordmark (typographic purity), a majestic Monogram (distilled initials), or a responsive Combination Mark, you configure the spatial geometry and style grid that guides our sketchpad.
                        </p>
                      </div>

                      {/* Logo preferences card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Palette className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-0324aa49b6e7">3. Logo Preferences
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-d81c2b4fe858">Specify layout structures and formatting requirements.</p>
                        </div>

                        {/* Preferred Logo Type (Radio list) */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-92e750a877bb">
                            What type of logo do you prefer? *
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {LOGO_TYPE_OPTIONS.map((type) => {
                              const isSelected = formData.logoType === type;
                              return (
                                <button
                                  type="button"
                                  key={type}
                                  onClick={() => setFormData({ ...formData, logoType: type })}
                                  className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all duration-200 flex items-center justify-between ${
                                    isSelected
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  {type}
                                  <span
                                    className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected
                                        ? 'bg-viola-charcoal border-viola-charcoal text-white'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isSelected && <div className="w-1.5 h-1.5 bg-viola-gold rounded-full" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {validationErrors.logoType && (
                            <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              {validationErrors.logoType}
                            </p>
                          )}
                        </div>

                        {/* Which logo style do you like most (Checkboxes) */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-7e68da4af692">
                            Which logo style do you like most?
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {LOGO_STYLE_OPTIONS.map((style) => {
                              const isChecked = formData.logoStyle.includes(style);
                              return (
                                <button
                                  type="button"
                                  key={style}
                                  onClick={() => handleCheckboxToggle('logoStyle', style)}
                                  className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all duration-200 flex items-center justify-between ${
                                    isChecked
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  {style}
                                  <span
                                    className={`w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center transition-all ${
                                      isChecked
                                        ? 'bg-viola-charcoal border-viola-charcoal text-viola-gold'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isChecked && <span className="text-[10px] font-bold" data-ui-copy="copy-4dcd65f32d19">✓</span>}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Should the logo include... (Radio) */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-11e533158389">
                            Should the logo include:
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {LOGO_INCLUSION_OPTIONS.map((inc) => {
                              const isSelected = formData.logoInclusion === inc;
                              return (
                                <button
                                  type="button"
                                  key={inc}
                                  onClick={() => setFormData({ ...formData, logoInclusion: inc })}
                                  className={`p-3 rounded-xl border text-[11px] font-semibold text-center transition-all duration-200 flex flex-col gap-1.5 justify-between items-center ${
                                    isSelected
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  <span className="text-center w-full leading-tight">{inc}</span>
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected
                                        ? 'bg-viola-charcoal border-viola-charcoal text-white'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isSelected && <div className="w-1.5 h-1.5 bg-viola-gold rounded-full" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </GlassCard>

                      {/* Logo Concept card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Lightbulb className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-998c5f43b6bb">3. Logo Concept
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-db3e7ac5c6d0">Let us know if you already have some creative concepts in mind.</p>
                        </div>

                        {/* Do you already have an idea */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-d29e7209274f">
                            Do you already have an idea for your logo?
                          </label>
                          <textarea
                            value={formData.logoIdea}
                            onChange={(e) => setFormData({ ...formData, logoIdea: e.target.value })}
                            placeholder="Please describe your vision in your own words..."
                            rows={4}
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-d4091f3ba8fd"
                          />
                        </div>
                      </GlassCard>
                    </motion.div>
                  )}

                  {/* STEP 4: Colors & Inspirations */}
                  {currentStep === 4 && (
                    <motion.div
                      key="step-4"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-6"
                    >
                      {/* Step 4 Editorial Intro Block */}
                      <div className="bg-gradient-to-br from-white/50 to-white/30 backdrop-blur-md border border-white/60 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] tracking-wider uppercase" data-ui-copy="copy-d9cfb006262e">Protocol Step 04</span>
                          <div className="h-px bg-slate-950/10 flex-grow" />
                          <span className="px-2 py-0.5 bg-slate-950 text-[8px] tracking-[0.2em] font-extrabold uppercase text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded" data-ui-copy="copy-fe68cd4afe5d">Chroma Stage</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-950 tracking-tight leading-tight" data-ui-copy="copy-c222191d3a04">
                          The Color Psychology & Aesthetics
                        </h3>
                        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-2xl leading-relaxed" data-ui-copy="copy-e249d2b284a6">
                          Color speaks to human emotion instantly, bypassing rational thoughts. Choosing warm slate-blacks, cosmic golds, or crisp off-whites conveys trust, authority, or creative elegance respectively. Here, you define your brand’s chromatic direction and upload custom reference imagery so our artists can capture your visual frequency.
                        </p>
                      </div>

                      {/* Colors card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Paintbrush className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-278b35c85a80">4. Colors & Vibe
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-65bce444a167">Specify color aesthetics and brand visual tone.</p>
                        </div>

                        {/* Preferred colors */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-94572856108d">
                            Do you have preferred colors?
                          </label>
                          <input
                            type="text"
                            value={formData.preferredColors}
                            onChange={(e) => setFormData({ ...formData, preferredColors: e.target.value })}
                            placeholder="Please write the color names or HEX codes (e.g. Gold & Emerald Green, #f4e8be)"
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-2ee4b7b31b68"
                          />
                        </div>

                        {/* Colors that should NOT be used */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-bfaae4222822">
                            Are there any colors that should NOT be used?
                          </label>
                          <input
                            type="text"
                            value={formData.avoidedColors}
                            onChange={(e) => setFormData({ ...formData, avoidedColors: e.target.value })}
                            placeholder="e.g., No neon pink, avoid harsh black"
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-b56d83e3df22"
                          />
                        </div>
                      </GlassCard>

                      {/* Visual inspiration card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <ImageIcon className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-ec81fa6fa9e8">4. Inspirations & Logo Uploads
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-ac851be67b35">Please upload logos you like. (2–10 examples are highly recommended to align art direction)</p>
                        </div>

                        {/* Image file uploader */}
                        <FileUploader
                          files={formData.uploadedLogos}
                          onChange={(files) => setFormData({ ...formData, uploadedLogos: files })}
                          maxFiles={10}
                        />

                        {/* What do you like about these logos (Checkboxes) */}
                        <div className="space-y-2 pt-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-fbe381d6c34e">
                            What do you like about these logos?
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {LOGO_LIKE_OPTIONS.map((like) => {
                              const isChecked = formData.logoLikes.includes(like);
                              return (
                                <button
                                  type="button"
                                  key={like}
                                  onClick={() => handleCheckboxToggle('logoLikes', like)}
                                  className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all duration-200 flex items-center justify-between ${
                                    isChecked
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  {like}
                                  <span
                                    className={`w-3.5 h-3.5 rounded border shrink-0 flex items-center justify-center transition-all ${
                                      isChecked
                                        ? 'bg-viola-charcoal border-viola-charcoal text-viola-gold'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isChecked && <span className="text-[10px] font-bold" data-ui-copy="copy-4dcd65f32d19">✓</span>}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Custom logo likes details */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-eb1bed1ef0e6">
                            Other details you like about those logos
                          </label>
                          <input
                            type="text"
                            value={formData.customLogoLikes}
                            onChange={(e) => setFormData({ ...formData, customLogoLikes: e.target.value })}
                            placeholder="e.g. Elegant contrast, custom gold gradients, editorial typography layout..."
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-d4656255958c"
                          />
                        </div>

                        {/* Brands visual identity inspires */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-88463952ba06">
                            Are there brands whose visual identity inspires you?
                          </label>
                          <input
                            type="text"
                            value={formData.inspiringBrands}
                            onChange={(e) => setFormData({ ...formData, inspiringBrands: e.target.value })}
                            placeholder="Please write their names (e.g. Apple, Rolex, Zara, Airbnb)"
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-9d927fd20a77"
                          />
                        </div>
                      </GlassCard>
                    </motion.div>
                  )}

                  {/* STEP 5: Finalize & Contact Details */}
                  {currentStep === 5 && (
                    <motion.div
                      key="step-5"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-6"
                    >
                      {/* Step 5 Editorial Intro Block */}
                      <div className="bg-gradient-to-br from-white/50 to-white/30 backdrop-blur-md border border-white/60 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ui-color-24afd39ef2,#f4e8be)]/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-[10px] font-mono font-bold text-[var(--ui-color-8eaa6a33ab,#d5c38c)] tracking-wider uppercase" data-ui-copy="copy-22c1cbe2e5ba">Protocol Step 05</span>
                          <div className="h-px bg-slate-950/10 flex-grow" />
                          <span className="px-2 py-0.5 bg-slate-950 text-[8px] tracking-[0.2em] font-extrabold uppercase text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded" data-ui-copy="copy-9503ebcaa5ab">Synthesis Stage</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-950 tracking-tight leading-tight" data-ui-copy="copy-06313064fcb7">
                          The Competitive Moat & Contact
                        </h3>
                        <p className="text-xs md:text-sm text-slate-500 mt-2 max-w-2xl leading-relaxed" data-ui-copy="copy-9cabd4a8a38c">
                          Contrast is the definition of visual clarity. By identifying your close competitors, our design laboratory maps out their color palettes and font styles to construct a completely distinct visual moat for your brand. Provide your slogans and secure contact details so we can transfer your complete identity dossier and coordinate sketches.
                        </p>
                      </div>

                      {/* Competitors & slogan card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <Target className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-3fe104f045e2">5. Brand Differentiation & Competitors
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-7e39cac78eec">Tell us about competitors and tags to help us build a distinctive identity.</p>
                        </div>

                        {/* Who are your main competitors */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-49958eb755cd">
                            Who are your main competitors?
                          </label>
                          <textarea
                            value={formData.competitorNames}
                            onChange={(e) => setFormData({ ...formData, competitorNames: e.target.value })}
                            placeholder="Please list their names..."
                            rows={2}
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-01174d9808b2"
                          />
                        </div>

                        {/* Competitor links */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-a7484d18d9ba">
                            Competitor website or social media links
                          </label>
                          <input
                            type="text"
                            value={formData.competitorLinks}
                            onChange={(e) => setFormData({ ...formData, competitorLinks: e.target.value })}
                            placeholder="e.g., www.competitor-a.com, instagram.com/competitor-b"
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-962bf095028f"
                          />
                        </div>

                        {/* Competitor likes or dislikes */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-093b238f2b28">
                            What do you like or dislike about their branding?
                          </label>
                          <textarea
                            value={formData.competitorLikesDislikes}
                            onChange={(e) => setFormData({ ...formData, competitorLikesDislikes: e.target.value })}
                            placeholder="e.g. I like competitor A's simple icon but dislike their colors. I hate competitor B's cluttered design..."
                            rows={3}
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-097f15f4b7cc"
                          />
                        </div>

                        {/* Slogan */}
                        <div className="space-y-1.5 pt-2 border-t border-viola-gold/20">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block flex items-center gap-1">
                            <MessageSquareText className="w-4 h-4 text-viola-gold-dark shrink-0" /><span data-ui-copy="copy-c8909b62dbde">Slogan or Tagline
                          </span></label>
                          <input
                            type="text"
                            value={formData.slogan}
                            onChange={(e) => setFormData({ ...formData, slogan: e.target.value })}
                            placeholder="Do you have a slogan? If yes, write it exactly as it should appear."
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-23435f30013d"
                          />
                        </div>

                        {/* Additional info */}
                        <div className="space-y-1.5 pt-2 border-t border-viola-gold/20">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block flex items-center gap-1">
                            <PlusCircle className="w-4 h-4 text-viola-gold-dark shrink-0" /><span data-ui-copy="copy-cdd4e59a164a">Additional Information
                          </span></label>
                          <textarea
                            value={formData.additionalInfo}
                            onChange={(e) => setFormData({ ...formData, additionalInfo: e.target.value })}
                            placeholder="Is there anything else our design team should know before beginning design sketches?"
                            rows={3}
                            className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-2ab68daea52b"
                          />
                        </div>
                      </GlassCard>

                      {/* Contact details card */}
                      <GlassCard className="space-y-6 bg-white/50">
                        <div>
                          <h3 className="text-lg font-serif font-semibold text-stone-900 pb-2 border-b border-viola-gold/40 flex items-center gap-2">
                            <UserCheck className="w-5 h-5 text-viola-gold-dark" /><span data-ui-copy="copy-788602197ba2">5. Contact Information
                          </span></h3>
                          <p className="text-xs text-stone-500 mt-1" data-ui-copy="copy-c44547ee19e1">Provide your details so our design lead can present concepts.</p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {/* Full Name */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-4871257ce61b">
                              Full Name *
                            </label>
                            <input
                              type="text"
                              value={formData.fullName}
                              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                              placeholder="e.g., Karwan Ahmed"
                              className={`w-full p-3 rounded-xl border text-sm glass-input ${
                                validationErrors.fullName ? 'border-red-400' : ''
                              }`} data-ui-placeholder="copy-a6a9a6e9db1b"
                            />
                            {validationErrors.fullName && (
                              <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3 text-red-500" />
                                {validationErrors.fullName}
                              </p>
                            )}
                          </div>

                          {/* Company Name */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-b81dccb81264">
                              Company Name
                            </label>
                            <input
                              type="text"
                              value={formData.companyName}
                              onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                              placeholder="If different from Brand Name"
                              className="w-full p-3 rounded-xl border text-sm glass-input" data-ui-placeholder="copy-4719050a2a24"
                            />
                          </div>

                          {/* Phone / WhatsApp */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-89c5648062fc">
                              Phone / WhatsApp *
                            </label>
                            <input
                              type="text"
                              value={formData.phoneWhatsApp}
                              onChange={(e) => setFormData({ ...formData, phoneWhatsApp: e.target.value })}
                              placeholder="e.g., +964 750 123 4567"
                              className={`w-full p-3 rounded-xl border text-sm glass-input ${
                                validationErrors.phoneWhatsApp ? 'border-red-400' : ''
                              }`} data-ui-placeholder="copy-a9bbb0755fb9"
                            />
                            {validationErrors.phoneWhatsApp && (
                              <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3" />
                                {validationErrors.phoneWhatsApp}
                              </p>
                            )}
                          </div>

                          {/* Email Address */}
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-b1cdfb84318f">
                              Email Address *
                            </label>
                            <input
                              type="text"
                              value={formData.email}
                              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                              placeholder="e.g., contact@brand.com"
                              className={`w-full p-3 rounded-xl border text-sm glass-input ${
                                validationErrors.email ? 'border-red-400' : ''
                              }`} data-ui-placeholder="copy-83b4cb23c94e"
                            />
                            {validationErrors.email && (
                              <p className="text-[11px] text-red-500 font-medium flex items-center gap-1">
                                <ShieldAlert className="w-3 h-3" />
                                {validationErrors.email}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Preferred contact method (Radio list) */}
                        <div className="space-y-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-stone-600 block" data-ui-copy="copy-ff8e463d31c8">
                            Preferred Contact Method
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2.5">
                            {CONTACT_METHOD_OPTIONS.map((method) => {
                              const isSelected = formData.preferredContact === method;
                              return (
                                <button
                                  type="button"
                                  key={method}
                                  onClick={() => setFormData({ ...formData, preferredContact: method as any })}
                                  className={`flex-1 p-3.5 rounded-xl border text-xs font-semibold text-left transition-all duration-200 flex items-center justify-between ${
                                    isSelected
                                      ? 'bg-viola-gold/15 border-viola-gold-dark text-stone-900 shadow-inner'
                                      : 'bg-white/40 border-viola-gold/20 text-stone-600 hover:bg-viola-gold/5'
                                  }`}
                                >
                                  {method}
                                  <span
                                    className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                                      isSelected
                                        ? 'bg-viola-charcoal border-viola-charcoal text-white'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {isSelected && <div className="w-1.5 h-1.5 bg-viola-gold rounded-full" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </GlassCard>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 100% High-Fidelity Custom Bottom Progress Card Dashboard (Exact replica of reference) */}
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                  className="bg-white/80 border border-slate-200/50 backdrop-blur-md rounded-[32px] p-6 md:p-8 shadow-xl shadow-stone-900/5 mt-8 mb-6 select-none"
                >
                  <div className="flex flex-col md:flex-row justify-between items-center gap-3 mb-5">
                    <div>
                      <h4 className="text-base md:text-lg font-bold text-slate-900 tracking-tight text-center md:text-left" data-ui-copy="copy-8dfe4f345caa">
                        You're almost there!
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5 text-center md:text-left" data-ui-copy="copy-36c05d925c4e">
                        Your questionnaire progress is tracked in real-time.
                      </p>
                    </div>
                    {/* Status Pill matching the reference */}
                    <div className="flex items-center gap-2 bg-[var(--ui-color-b09f2430b8,#fdfaf0)]/90 border border-viola-gold/25 rounded-2xl px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-viola-gold-dark animate-pulse" />
                      <span><span data-ui-copy="copy-3d485b44704c">Active: </span>{stepMeta[currentStep - 1]?.title}</span>
                    </div>
                  </div>

                  {/* Horizontal Capsule Progress Bar (Exact replica of reference) */}
                  <div className="relative w-full h-12 bg-slate-100 rounded-full flex items-center p-1 border border-slate-200/50 shadow-inner">
                    {/* Progress Fill (Uses beautiful Slate color as requested instead of green) */}
                    <motion.div
                      className="absolute left-1 top-1 bottom-1 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-800 rounded-full shadow-md"
                      initial={{ width: '16%' }}
                      animate={{
                        width: `${
                          currentStep === 1
                            ? 16
                            : currentStep === 2
                            ? 38
                            : currentStep === 3
                            ? 60
                            : currentStep === 4
                            ? 82
                            : 100
                        }%`,
                      }}
                      transition={{ type: 'spring', stiffness: 90, damping: 14 }}
                    />

                    {/* Step Circles Distributed Across Bar */}
                    <div className="flex justify-between items-center w-full px-2 md:px-6 relative z-10">
                      {stepMeta.map((s) => {
                        const isDone = s.num < currentStep;
                        const isActive = s.num === currentStep;
                        return (
                          <motion.button
                            key={s.num}
                            type="button"
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.94 }}
                            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                            onClick={() => {
                              if (s.num < currentStep) {
                                setCurrentStep(s.num);
                              } else if (s.num > currentStep) {
                                if (validateStep(currentStep)) {
                                  setCurrentStep(s.num);
                                }
                              }
                            }}
                            className={`w-7 h-7 md:w-9 md:h-9 rounded-full flex items-center justify-center font-bold text-xs md:text-sm transition-all duration-300 ${
                              isDone
                                ? 'bg-white text-slate-950 shadow-md border border-slate-200'
                                : isActive
                                ? 'bg-[var(--ui-color-24afd39ef2,#f4e8be)] border-2 border-slate-950 text-slate-950 shadow-lg ring-4 ring-[var(--ui-color-b09f2430b8,#fdfaf0)] scale-110'
                                : 'bg-slate-200/50 border border-slate-300/30 text-slate-400'
                            }`}
                            title={s.title}
                          >
                            {isDone ? (
                              <motion.span
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 350, damping: 12 }}
                                className="font-extrabold text-[11px] md:text-xs"
                              >
                                ✓
                              </motion.span>
                            ) : s.num === 5 ? (
                              <span data-ui-copy="copy-d55ffd3a116c">+</span>
                            ) : (
                              <span>{s.num}</span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Labels Row */}
                  <div className="flex justify-between w-full text-[9px] md:text-xs font-semibold mt-3 px-1 md:px-4">
                    {stepMeta.map((s) => {
                      const isActive = s.num === currentStep;
                      const isDone = s.num < currentStep;
                      return (
                        <div
                          key={s.num}
                          className={`text-center w-16 md:w-24 transition-colors duration-300 ${
                            isActive
                              ? 'text-slate-950 font-extrabold scale-105'
                              : isDone
                              ? 'text-slate-700 font-medium'
                              : 'text-slate-400 font-normal'
                          }`}
                        >
                          {isActive ? `(${s.title})` : s.title}
                        </div>
                      );
                    })}
                  </div>

                  {/* Interactive Helpful Tip pill */}
                  <div className="flex items-center gap-2 justify-center bg-[var(--ui-color-b09f2430b8,#fdfaf0)] border border-viola-gold/20 rounded-full px-4 py-2 mt-5 max-w-xl mx-auto text-[10px] md:text-xs font-medium text-slate-700 shadow-sm overflow-hidden">
                    <span className="text-viola-gold-dark font-bold text-sm" data-ui-copy="copy-ae13f75e286e">✦</span>
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={currentStep}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.18 }}
                        className="italic text-center leading-normal"
                      >
                        <strong data-ui-copy="copy-5869fbe06517">Design Tip:</strong> {STEP_TIPS[currentStep - 1]}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                </motion.div>

                {/* Form Nav Buttons bar */}
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t border-viola-gold/30">
                  {/* Reset/Start fresh button */}
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="w-full sm:w-auto px-4 py-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl text-xs font-semibold tracking-wide uppercase transition-all"
                   data-ui-copy="copy-9685b6f82a35">
                    Reset & Start Fresh
                  </button>

                  <div className="flex gap-2.5 w-full sm:w-auto">
                    {currentStep > 1 && (
                      <button
                        type="button"
                        onClick={handlePrev}
                        className="w-1/2 sm:w-auto px-6 py-3.5 bg-white/60 hover:bg-white/80 border border-white/80 rounded-full text-xs font-bold uppercase tracking-widest text-slate-600 transition-all flex items-center justify-center gap-1.5"
                      >
                        <ChevronLeft className="w-4 h-4" /><span data-ui-copy="copy-9fdcd3cfd369">Previous
                      </span></button>
                    )}

                    {currentStep < 5 ? (
                      <button
                        type="button"
                        onClick={handleNext}
                        className="flex-1 sm:flex-none px-8 py-3.5 bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded-full text-xs font-bold uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:scale-105 transition-all flex items-center justify-center gap-1.5"
                      ><span data-ui-copy="copy-fe6933b2755b">Next Step
                        </span><ChevronRight className="w-4 h-4 text-[var(--ui-color-24afd39ef2,#f4e8be)]" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        className="flex-1 sm:flex-none px-8 py-3.5 bg-slate-900 text-[var(--ui-color-24afd39ef2,#f4e8be)] rounded-full text-xs font-bold uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:scale-105 transition-all flex items-center justify-center gap-1.5 border border-slate-700"
                      ><span data-ui-copy="copy-1c3f2b5bf8a1">Submit Logo Brief
                        </span><Send className="w-4 h-4 text-[var(--ui-color-24afd39ef2,#f4e8be)]" />
                      </button>
                    )}
                  </div>
                </div>
                </div>
                </div>
              </form>
            </motion.div>
              )}
            </AnimatePresence>
          )}
        </AnimatePresence>
      </main>

      {/* Elegant minimalist bottom footer */}
      <footer className="max-w-5xl mx-auto mt-16 pt-6 border-t border-viola-gold/30 text-center text-stone-400 text-xs tracking-wide relative z-10 print:hidden">
        <p>© {baghdadYear()}<span data-ui-copy="copy-a73d52dd76a6">Viola Agency. All rights reserved.</span></p>
        <p className="mt-1 text-stone-400/60" data-ui-copy="copy-7fbb40e589b6">Marketing • Branding • Design • Technology</p>
      </footer>
    </div>
  );
}
