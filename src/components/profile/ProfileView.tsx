import { useWorkspaceDialog } from "../../lib/useWorkspaceDialog";
import { WorkspaceStorage } from './WorkspaceStorage';
import { ActivityTracker } from '../viola/ActivityTracker';
import { WorkspaceSeo } from "./WorkspaceSeo";
import { DeviceAlerts, type useDeviceAlerts } from '../overlays/DeviceAlerts';

import { useProfileContentMotion } from './useProfileContentMotion';
import './profile-motion.css';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { calendarPanel } from '../ai/calendarMotion';
import { ToolMotionLayer } from '../viola/ToolMotionLayer';
import { AIInstructions } from './AIInstructions';
import { observeArrival } from '../../lib/observeArrival';
import { lazy, Suspense } from 'react';
const AIProviderSettings = lazy(() => import('../ai/admin/Settings'));
import { BannerCrop } from './BannerCrop';
import React, { useState, useRef, useEffect } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { useOptionalSessionNavigation } from '../../hooks/useSessionNavigation';
import { Activity, Megaphone, Trash2, Calendar, ShieldCheck, Lock, Bell, LogOut, ChevronRight, X, Check, UsersRound, Camera, UserRoundPen, ArrowLeft, KeyRound, Globe, Eye, EyeOff, CheckCircle2, AlertCircle, Shield, Clock, Sliders, Phone, Folder, ChevronDown, type LucideIcon } from 'lucide-react';

interface ProfileViewProps {
  deviceAlerts: ReturnType<typeof useDeviceAlerts>;
  onOpenAIAdmin: () => void;
  onOpenWorkspaceAdmin: (section: 'users' | 'roles' | 'telegram-settings' | 'calendar-settings' | 'activity-log' | 'notifications-dashboard') => void;
  onLogout?: () => void;
}

function ProfileAction({ icon: Icon, title, description, onClick, iconTone }: { icon: LucideIcon; title: string; description: string; onClick: () => void; iconTone?: 'telegram' }) {
  return <button type="button" className="profile-action profile-action-card" onClick={onClick}>
    <span className={`profile-action-icon${iconTone ? ` profile-action-icon--${iconTone}` : ''}`}><Icon size={18} /></span>
    <span className="profile-action-copy"><strong>{title}</strong><small>{description}</small></span>
    <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-zinc-400" />
  </button>;
}

type SubScreenType = 'security' | 'change-password' | null;
const defaultBanner = 'linear-gradient(120deg, #303030 0%, #191919 54%, #4c3518 100%)';

export const ProfileView: React.FC<ProfileViewProps> = ({
  deviceAlerts,
  onOpenAIAdmin,
  onOpenWorkspaceAdmin,
  onLogout,
}) => {
  const [showTracker, setShowTracker] = useState(false);
  const reduced = useReducedMotion();
  // Navigation
  const [storedSubScreen, setStoredSubScreen] = useOptionalSessionNavigation('viola_profile_section', null, ['security', 'change-password']);
  const activeSubScreen = storedSubScreen as SubScreenType;
  const setActiveSubScreen = (section: SubScreenType) => setStoredSubScreen(section);
  const [showProvider, setShowProvider] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useProfileContentMotion(root);
  useEffect(() => root.current ? observeArrival(root.current, '.profile-identity, .profile-action-card, .profile-disclosure > summary, .settings-entry, .branding-settings > summary, .profile-identity img, .profile-identity h2, .profile-identity p, .profile-settings-content form > div, .profile-disclosure label, .branding-settings label', root.current) : undefined, [activeSubScreen]);

  useEffect(() => root.current ? observeArrival(root.current, '.profile-edit-dialog label') : undefined, []);

  // Profile data
  const [profile, setProfile] = useState({
    displayName: '',
    username: '',
    email: '',
    phone: '',
    jobTitle: '',
    avatar: '',
    isOnline: true,
  });
  const [account, setAccount] = useState<{ id: number; accountType: string; permissions: string[] } | null>(null);
  const [profileError, setProfileError] = useState('');
  const canEditAccount = Boolean(account);
  useEffect(() => {
    let active = true;
    workspaceRequest('session').then(({ user }) => {
      if (!active || !user) return;
      setAccount({ id: user.id, accountType: user.accountType, permissions: user.permissions || [] });
      let extra: { username?: string; phone?: string; jobTitle?: string } = {};
      try { extra = JSON.parse(localStorage.getItem(`viola_profile_details_${user.id}`) || '{}'); } catch { /* Use empty fields. */ }
      setProfile(prev => ({ ...prev, displayName: user.name, email: user.email, avatar: user.avatar_url || '', username: user.username ?? extra.username ?? '', phone: user.phone ?? extra.phone ?? '', jobTitle: user.jobTitle ?? extra.jobTitle ?? '' }));
    }).catch(() => { if (active) setProfileError('Could not load your account.'); });
    return () => { active = false; };
  }, []);

  const accountRequest = async (path: string, method: string, body: object | FormData) => {
    const { token } = await workspaceRequest('csrf');
    const headers: Record<string, string> = { Accept: 'application/json', 'X-CSRF-TOKEN': token };
    if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/clients-calendar/${path}`, { method, headers, credentials: 'same-origin', body: body instanceof FormData ? body : JSON.stringify(body) });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(Object.values(result.errors || {}).flat().join(' ') || result.message || 'Unable to save your changes.');
    }
  };

  const [profileBanner, setProfileBanner] = useState(() => localStorage.getItem('viola_profile_banner') || defaultBanner);

  // Edit Mode
  const [isEditing, setIsEditing] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const [focusEmail, setFocusEmail] = useState(false);
  useEffect(() => {
    if (isEditing && focusEmail) emailInput.current?.focus();
  }, [isEditing, focusEmail]);
  const [editForm, setEditForm] = useState({ ...profile });
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [usernameAvailability, setUsernameAvailability] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'>('idle');

  // Avatar Modal
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const [bannerCrop, setBannerCrop] = useState<string | null>(null);
  const [avatarCrop, setAvatarCrop] = useState<string | null>(null);
  const avatarUploading = useRef(false);

  // Logout Modal
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Settings State

  // Change Password state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Cache & Storage state

  const handleStartEdit = () => {
    setFocusEmail(false);
    setEmailCode('');
    setEmailCodeSent(false);
    setEditForm({ ...profile });
    setUsernameAvailability('idle');
    setProfileError('');
    setIsEditing(true);
  };

  useEffect(() => {
    const username = editForm.username.trim().replace(/^@/, '').toLowerCase();
    if (!isEditing || !username || username === (profile.username || '').toLowerCase()) { setUsernameAvailability('idle'); return; }
    if (username.length < 4 || !/^[a-z0-9_.-]+$/.test(username)) { setUsernameAvailability('invalid'); return; }
    setUsernameAvailability('checking');
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/clients-calendar/workspace/profile/username-availability?username=${encodeURIComponent(username)}`, { signal: controller.signal, credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(response => response.ok ? response.json() : Promise.reject(new Error('check failed')))
        .then(result => setUsernameAvailability(result.available ? 'available' : 'taken'))
        .catch(() => { if (!controller.signal.aborted) setUsernameAvailability('error'); });
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [editForm.username, isEditing, profile.username]);

  const handleCancelEdit = () => {
    setEditForm({ ...profile });
    setIsEditing(false);
  };

  const [emailCode, setEmailCode] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const requestEmailCode = async () => {
    setIsSaving(true);
    setProfileError('');
    try {
      await accountRequest('workspace/profile/email-code', 'POST', { email: editForm.email.trim().toLowerCase() });
      setEmailCodeSent(true);
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Unable to send code.'); }
    finally { setIsSaving(false); }
  };

  const handleSaveProfile = async () => {
    if (!account) return;
    const normalizedUsername = editForm.username.trim().replace(/^@/, '').toLowerCase();
    if (normalizedUsername && (normalizedUsername.length < 4 || usernameAvailability === 'taken' || usernameAvailability === 'invalid' || usernameAvailability === 'checking')) {
      setProfileError(usernameAvailability === 'taken' ? 'That username is already in use.' : 'Choose a username with at least 4 valid characters.');
      return;
    }
    setIsSaving(true);
    setProfileError('');
    try {
      if (canEditAccount) await accountRequest('workspace/profile', 'POST', { name: editForm.displayName.trim(), email: editForm.email.trim().toLowerCase(), email_code: emailCode, username: normalizedUsername, phone: editForm.phone.trim(), job_title: editForm.jobTitle.trim() });
      setProfile({ ...editForm, username: normalizedUsername, email: editForm.email.trim().toLowerCase() });
      setIsEditing(false);
      setSaveToast('Profile updated successfully');
      setTimeout(() => setSaveToast(null), 3000);
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Unable to save your profile.'); }
    finally { setIsSaving(false); }
  };

  const handleBannerChange = (banner: string) => {
    try {
      localStorage.setItem('viola_profile_banner', banner);
    } catch {
      setSaveToast('Could not save this background. Try a smaller image.');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    setProfileBanner(banner);
    setSaveToast('Profile background updated');
    setTimeout(() => setSaveToast(null), 2500);
  };

  const removeBanner = () => {
    try {
      localStorage.removeItem('viola_profile_banner');
      setProfileBanner(defaultBanner);
    } catch {
      setProfileError('Could not remove the profile background.');
    }
  };

  const handleBannerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSaveToast('Choose an image file to continue.');
      setTimeout(() => setSaveToast(null), 3000);
      return;
    }

    if (file.size > 15 * 1024 * 1024) { setSaveToast('Choose an image smaller than 15 MB.'); return; }
    const reader = new FileReader();
    reader.onerror = () => setSaveToast('This image could not be opened.');
    reader.onload = () => { if (typeof reader.result === 'string') setBannerCrop(reader.result); };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || avatarUploading.current) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setProfileError('Choose a JPEG, PNG or WebP photo.'); return; }
    if (file.size > 50 * 1024 * 1024) { setProfileError('Choose an image smaller than 50 MB.'); return; }
    setProfileError('');
    const reader = new FileReader();
    reader.onerror = () => setProfileError('This image could not be opened.');
    reader.onload = () => { if (typeof reader.result === 'string') { setShowAvatarModal(false); setAvatarCrop(reader.result); } };
    reader.readAsDataURL(file);
  };

  const applyAvatarCrop = async (image: string) => {
    if (avatarUploading.current) return;
    avatarUploading.current = true;
    setIsSaving(true);
    setAvatarCrop(null);
    const bytes = atob(image.split(',')[1]);
    const array = Uint8Array.from(bytes, character => character.charCodeAt(0));
    const file = new File([array], 'profile-photo.jpg', { type: 'image/jpeg' });
    const form = new FormData();
    form.append('avatar', file);
    try {
      await accountRequest('profile/avatar', 'POST', form);
      const { user } = await workspaceRequest('session');
      setProfile(prev => ({ ...prev, avatar: user.avatar_url || '' }));
      setEditForm(prev => ({ ...prev, avatar: user.avatar_url || '' }));
      setShowAvatarModal(false);
      setSaveToast('Profile photo updated');
      setTimeout(() => setSaveToast(null), 3000);
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Could not update your photo.'); setShowAvatarModal(true); }
    finally { avatarUploading.current = false; setIsSaving(false); }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password');
      return;
    }
    if (!passwordForm.newPassword) {
      setPasswordError('Enter a new password');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      await accountRequest('password', 'PUT', { current_password: passwordForm.currentPassword, password: passwordForm.newPassword, password_confirmation: passwordForm.confirmPassword });
      setPasswordSuccess(true);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => { setPasswordSuccess(false); setActiveSubScreen('security'); }, 1500);
    } catch (error) { setPasswordError(error instanceof Error ? error.message : 'Could not update your password.'); }
    finally { setIsChangingPassword(false); }
  };


  const editorPanel = useRef<HTMLDivElement>(null);
  useWorkspaceDialog(editorPanel, isEditing, () => {
    if (!isSaving && !showAvatarModal && !bannerCrop && !avatarCrop) handleCancelEdit();
  });

  return (
    <MotionConfig reducedMotion="user"><div ref={root} className="profile-view flex flex-col h-full bg-[var(--ui-color-b646516228,#fafafa)] dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-y-auto transition-colors">
      {/* Hidden file inputs for avatar upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp"
        capture="user"
        className="hidden"
      />
      <input
        type="file"
        ref={bannerInputRef}
        onChange={handleBannerFileChange}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
      />

      {/* Global Toast Notification */}
      <AnimatePresence>{saveToast && (
        <motion.div key={saveToast} {...(reduced ? {} : calendarPanel)} role="status" className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-bold text-xs shadow-2xl flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400 dark:text-emerald-600" />
          <span>{saveToast}</span>
        </motion.div>
      )}</AnimatePresence>

      {/* TOP HEADER */}
      <div className="profile-settings-header" data-subscreen={Boolean(activeSubScreen)}>
        <div className="flex items-center gap-3">
          {activeSubScreen && (
            <button
              onClick={() => {
                if (activeSubScreen === 'change-password') {
                  setActiveSubScreen('security');
                } else {
                  setActiveSubScreen(null);
                }
              }}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition-colors"
              aria-label="Back" data-workspace-back data-ui-aria-label="copy-87f503f96500"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <div>
            <h1 className="font-display font-extrabold text-base sm:text-lg tracking-tight text-zinc-950 dark:text-white">
              {activeSubScreen === 'security' && <span data-ui-copy="copy-4d1d907eee17">{"Security"}</span>}
              {activeSubScreen === 'change-password' && <span data-ui-copy="copy-1c5db35f4097">{"Change Password"}</span>}
              {!activeSubScreen && <span data-ui-copy="copy-0506e7f4a8eb">{"Profile & Settings"}</span>}
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {activeSubScreen === 'security' && <span data-ui-copy="copy-825677c39afd">{"Manage your password and email security"}</span>}
              {activeSubScreen === 'change-password' && <span data-ui-copy="copy-5e782f20337a">{"Update your account access credentials"}</span>}
              {!activeSubScreen && <span data-ui-copy="copy-8b505a901691">{"Manage your account and preferences"}</span>}
            </p>
          </div>
        </div>

      </div>

      {/* MAIN CONTAINER (Responsive Web Desktop Layout) */}
      <AnimatePresence mode="wait" initial={false}><motion.div key={activeSubScreen || "profile"} {...(reduced ? {} : calendarPanel)} className={`profile-settings-content w-full mx-auto space-y-4 ${activeSubScreen ? "profile-settings-narrow" : "max-w-4xl"}`}>

        {/* =========================================================================
        ========================================================================== */}
        {!activeSubScreen && (
          <>
            {/* 1. PROFILE HEADER CARD (Inspired by Reference Layout) */}
            <div className="profile-identity relative rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] overflow-hidden shadow-sm">
              {/* Top Curved Banner with Viola Brand Aesthetic */}
              <div ref={coverRef} className="h-20 sm:h-24 w-full relative flex items-center justify-center overflow-hidden" style={profileBanner.startsWith('data:image/') ? { backgroundImage: `url("${profileBanner}")`, backgroundPosition: 'center', backgroundSize: 'cover' } : { background: profileBanner }}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent opacity-70" />
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-violet-500/20 rounded-full blur-2xl" />
                <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-amber-500/20 rounded-full blur-2xl" />
              </div>

              {/* Overlapping Profile Photo & Info */}
              <div className="relative px-6 pb-6 pt-0 flex flex-col items-center text-center -mt-10 sm:-mt-12">
                <div className="relative inline-block mb-3">
                  {profile.avatar ? <img src={profile.avatar} alt={profile.displayName} className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-white dark:border-[var(--ui-color-bc254dc297,#141819)] shadow-xl shadow-black/10" /> : <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-zinc-800 text-white grid place-items-center text-2xl font-bold border-4 border-white dark:border-[var(--ui-color-bc254dc297,#141819)]">{profile.displayName.slice(0, 1).toUpperCase()}</div>}
                  {/* Pen button that opens Personal Information edit modal */}
                  <button
                    disabled={!canEditAccount || isSaving}
                    onClick={handleStartEdit}
                    title="Edit Personal Information"
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shadow-lg transition-all border-2 border-white dark:border-[var(--ui-color-bc254dc297,#141819)]"
                    aria-label="Edit personal information" data-ui-aria-label="copy-26b24c665b1d" data-ui-title="copy-594ec869e128"
                  >
                    <UserRoundPen size={14} />
                  </button>
                </div>

                <h2 className="font-display font-extrabold text-xl sm:text-2xl text-zinc-950 dark:text-white tracking-tight">
                  {profile.displayName}
                </h2>
                <p className="text-xs font-mono font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {profile.username ? `@${profile.username}` : profile.email}
                </p>
              </div>
            </div>

            <section aria-labelledby="profile-account-title" className="space-y-3">
              <h3 id="profile-account-title" className="profile-group-title">Account preferences</h3>
              <div className="profile-card-grid">
                <div className="profile-action profile-action-card profile-action-static"><span className="profile-action-icon"><Globe size={18} /></span><span className="profile-action-copy"><strong data-ui-copy="copy-6659c6b734f0">Language</strong><small>English</small></span></div>
                <ProfileAction icon={Lock} title="Security" description="Account password" onClick={() => setActiveSubScreen('security')} />
                <details className="profile-disclosure notification-preferences"><summary className="profile-action profile-action-card"><span className="profile-action-icon profile-action-icon--notifications"><Bell size={18} /></span><span className="profile-action-copy"><strong data-ui-copy="copy-410d87c24823">Notifications</strong><small>{deviceAlerts.enabled ? 'Enabled on this device' : 'Device alerts & permissions'}</small></span><ChevronDown size={16} className="profile-disclosure-chevron" aria-hidden="true" /></summary><div className="notification-preferences-content"><DeviceAlerts device={deviceAlerts} compact /></div></details>

              </div>
            </section>

            {account && <section id="super-admin-tools" aria-labelledby="profile-super-admin-title" className="space-y-3">
              <h3 id="profile-super-admin-title" className="profile-group-title">Advanced Features</h3>
              <div className="profile-card-grid">
                <ProfileAction icon={Clock} title="Activity log" description="Your workspace actions" onClick={() => onOpenWorkspaceAdmin('activity-log')} />
                <ProfileAction icon={Clock} title="Screen Time" description="Team workspace screen time" onClick={() => setShowTracker(true)} />
                {account?.accountType === 'super-admin' && <ProfileAction icon={Megaphone} title="Announcements" description="Manage workspace announcements" onClick={() => onOpenWorkspaceAdmin('notifications-dashboard')} />}
              </div>
            </section>}
            {account?.accountType === 'super-admin' && <section aria-labelledby="profile-admin-title" className="space-y-3">
              <h3 id="profile-admin-title" className="profile-group-title" data-ui-copy="copy-2abc1790b0bc">Workspace administration</h3>
              <div className="profile-card-grid">
                <ProfileAction icon={UsersRound} title="Users" description="Manage workspace accounts" onClick={() => onOpenWorkspaceAdmin('users')} />
                <ProfileAction icon={Shield} title="Roles" description="Manage roles and permissions" onClick={() => onOpenWorkspaceAdmin('roles')} />
                <ProfileAction icon={Clock} title="Activity log" description="Review sign-ins and workspace activity" onClick={() => onOpenWorkspaceAdmin('activity-log')} />
              </div>

              <WorkspaceSeo />

            </section>}

            <WorkspaceStorage />
            <button type="button" onClick={() => setShowLogoutModal(true)} className="w-full p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/10 text-rose-400 font-bold text-xs flex items-center justify-center gap-2">
              <LogOut size={16} />
              <span data-ui-copy="copy-2842ef6eabb2">Log Out</span>
            </button>
          </>
        )}

        {/* =========================================================================
            NESTED SCREEN 4: SECURITY
        ========================================================================== */}
        {activeSubScreen === 'security' && (
          <div className="space-y-4">
            {/* Change Password Card */}
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <KeyRound size={18} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-d82258233c0d">Account Password</h3>
                    <p className="text-[11px] text-zinc-500" data-ui-copy="copy-6444b53b69f8">Update your account password</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveSubScreen('change-password')}
                  disabled={!canEditAccount || isSaving}
                  className="px-3.5 py-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Lock size={13} />
                  <span data-ui-copy="copy-f7927bab0dfd">Change Password</span>
                </button>
              </div>
            </div>

            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h3 className="text-xs font-bold">Account Email</h3><p className="text-[11px] text-zinc-500">{profile.email}</p><p className="mt-1 text-[11px] text-zinc-500">Changes require a code sent to your current email.</p></div>
                <button type="button" disabled={!canEditAccount || isSaving} onClick={() => { handleStartEdit(); setFocusEmail(true); }} className="px-3.5 py-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold disabled:opacity-50">Change Email</button>
              </div>
            </div>

            <section className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
              <div className="flex items-start gap-3"><span className="profile-action-icon"><ShieldCheck size={18} /></span><div className="min-w-0"><h3 className="text-sm font-semibold">Connection security</h3><p className="mt-1 text-xs leading-relaxed text-zinc-400">{window.location.protocol === 'https:' ? 'This page is connected over HTTPS.' : 'This page is using HTTP. Open the workspace over trusted HTTPS before entering sensitive information.'}</p></div></div>
            </section>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 5: CHANGE PASSWORD
        ========================================================================== */}
        {activeSubScreen === 'change-password' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-f7927bab0dfd">
                  Change Password
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-90956cbdfd87">
                  Enter your current password followed by your new password.
                </p>
              </div>

              {passwordError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-500 text-xs font-medium flex items-center gap-2">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="flex-shrink-0" />
                  <span data-ui-copy="copy-70fb58c4b858">Password updated successfully! Redirecting...</span>
                </div>
              )}

              <form onSubmit={handleChangePasswordSubmit} className="space-y-3.5">
                {/* Current Password */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-fd897c1b1a56">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full px-4 py-2.5 pr-10 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30" data-ui-placeholder="copy-02171b30b99f"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw(!showCurrentPw)}
                      aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      aria-pressed={showCurrentPw}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-f67cc14f2a99">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full px-4 py-2.5 pr-10 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30" data-ui-placeholder="copy-02171b30b99f"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw(!showNewPw)}
                      aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                      aria-pressed={showNewPw}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {/* Strength Meter */}
                  {passwordForm.newPassword && (
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <div className={`h-1 flex-1 rounded-full ${passwordForm.newPassword.length >= 8 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                      <div className={`h-1 flex-1 rounded-full ${passwordForm.newPassword.length >= 12 ? 'bg-emerald-500' : 'bg-zinc-200 dark:bg-zinc-800'}`} />
                      <div className={`h-1 flex-1 rounded-full ${passwordForm.newPassword.length >= 14 ? 'bg-emerald-500' : 'bg-zinc-200 dark:bg-zinc-800'}`} />
                      <span className="text-[10px] font-mono text-zinc-400 ml-1">
                        {passwordForm.newPassword.length >= 12 ? <span data-ui-copy="copy-a349c43a5e06">{"Strong"}</span> : passwordForm.newPassword.length >= 8 ? <span data-ui-copy="copy-0e8856b2b881">{"Good"}</span> : <span data-ui-copy="copy-884544704949">{"Weak"}</span>}
                      </span>
                    </div>
                  )}
                </div>

                {/* Confirm New Password */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-c91dbea35481">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPw ? 'text' : 'password'}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full px-4 py-2.5 pr-10 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30" data-ui-placeholder="copy-02171b30b99f"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw(!showConfirmPw)}
                      aria-label={showConfirmPw ? 'Hide password confirmation' : 'Show password confirmation'}
                      aria-pressed={showConfirmPw}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showConfirmPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSubScreen('security')}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                   data-ui-copy="copy-da646145f809">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-5 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-bold text-xs hover:opacity-90 transition-all flex items-center gap-2 shadow-md shadow-black/10"
                  >
                    {isChangingPassword ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                        <span data-ui-copy="copy-eafb9f3b851b">Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <Lock size={14} />
                        <span data-ui-copy="copy-f7927bab0dfd">Change Password</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </motion.div></AnimatePresence>

      {/* =========================================================================
          EDIT PERSONAL INFORMATION POPUP MODAL ("OPEN THE BOX")
      ========================================================================== */}
<AnimatePresence>{bannerCrop && <ToolMotionLayer key="crop" panelSelector=".crop-card"><BannerCrop source={bannerCrop} ratio={coverRef.current ? coverRef.current.clientWidth / coverRef.current.clientHeight : 8} onCancel={() => setBannerCrop(null)} onApply={image => { handleBannerChange(image); setBannerCrop(null); }} /></ToolMotionLayer>}</AnimatePresence>
      <AnimatePresence>{isEditing && (<ToolMotionLayer key="edit" panelSelector=".profile-edit-dialog">
        <div onClick={event => { if (event.target === event.currentTarget && !isSaving && !showAvatarModal && !bannerCrop && !avatarCrop) handleCancelEdit(); }} className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1200] flex items-center justify-center profile-edit-overlay workspace-centered-overlay" role="dialog" aria-modal="true" aria-label="Edit profile" data-ui-aria-label="copy-23b0feffc62a">
          <div ref={editorPanel} className="profile-edit-dialog workspace-centered-panel glass-surface composer-glass rounded-2xl space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 pb-3.5">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-09377cd08b41">
                    Edit profile
                  </h3>
                  <p className="text-[11px] text-zinc-500" data-ui-copy="copy-10ae1b048a5b">Your name and contact details.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="submit" form="profile-edit-form" disabled={isSaving} aria-label={isSaving ? 'Saving profile' : 'Save changes'} title="Save changes" className="profile-edit-action bg-[var(--workspace-primary)] text-zinc-950 disabled:opacity-50">
                  {isSaving ? <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <Check size={18} />}
                </button>
                <button type="button" onClick={handleCancelEdit} disabled={isSaving} aria-label="Cancel and close dialog" title="Cancel and close" data-workspace-back className="workspace-editor-close glass-surface glass-button profile-edit-action text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"><X size={18} /></button>
              </div>
            </div>

            {profileError && <p role="alert" className="text-xs text-rose-500">{profileError}</p>}
            {/* Quick Avatar Row */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60">
              <div className="flex items-center gap-3">
                <div className="relative">
                  {editForm.avatar ? <img src={editForm.avatar} alt={editForm.displayName} className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-zinc-800 shadow-sm" /> : <div className="w-12 h-12 rounded-full bg-zinc-800 text-white grid place-items-center font-bold">{editForm.displayName.slice(0, 1).toUpperCase()}</div>}
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center text-[10px] font-bold shadow-sm">
                    <Camera size={10} />
                  </div>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-d77706c97ad7">Profile Photo</h4>
                  <p className="text-[11px] text-zinc-500" data-ui-copy="copy-94eef64e7486">Visible to team members & clients</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAvatarModal(true)}
                className="px-3 py-1.5 rounded-xl bg-zinc-200/70 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold transition-colors"
               data-ui-copy="copy-b3553a85a37b">
                Change Photo
              </button>
            </div>

            <div className="space-y-2 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-xs font-bold text-zinc-900 dark:text-white" data-ui-copy="copy-62cd6be4e1fd">Profile background</h4>
                <div className="flex items-center gap-2">
                {profileBanner !== defaultBanner && <button type="button" aria-label="Remove background" title="Remove background" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-rose-400/20 text-rose-300 hover:bg-rose-400/10" onClick={removeBanner}><Trash2 size={16} /></button>}
                <button type="button" onClick={() => bannerInputRef.current?.click()} className="shrink-0 px-3 py-1.5 rounded-xl bg-zinc-200/70 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold transition-colors" data-ui-copy="copy-af862e45fd7d">
                  Upload image
                </button></div>
              </div>
              <div aria-label="Current profile background preview" className="h-20 sm:h-24 overflow-hidden rounded-xl border border-white/10" style={profileBanner.startsWith('data:image/') ? { backgroundImage: `url("${profileBanner}")`, backgroundPosition: 'center', backgroundSize: 'cover' } : { background: profileBanner }}>
                <span className="sr-only">Current profile background preview</span>
              </div>
              <p className="text-[11px] text-zinc-500">Upload an image to crop and position it before applying.</p>
              <div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 text-xs">Solid color<input aria-label="Profile background color" type="color" value={/^#[0-9a-f]{6}$/i.test(profileBanner) ? profileBanner : '#303030'} onChange={event => handleBannerChange(event.target.value)} className="profile-color-picker" /></label></div>


            </div>

            {/* Editable Form Inputs */}
            <form
              id="profile-edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveProfile();
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-8447712bd9b8">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  disabled={!canEditAccount || isSaving}
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                  placeholder="Your name" data-ui-placeholder="copy-6138371c6cfb"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-7aa7e44f38ea">
                    Username
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-400" data-ui-copy="copy-79f6450bc3a4">@</span>
                    <input
                      type="text"
                      value={editForm.username}
                      onChange={(e) => setEditForm({ ...editForm, username: e.target.value.replace(/^@/, '') })}
                      className="w-full pl-8 pr-4 py-2.5 rounded-2xl text-xs font-mono font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                      placeholder="Username" data-ui-placeholder="copy-bc05d1b17ae0" minLength={4} maxLength={40} autoCapitalize="none" autoCorrect="off" aria-describedby="profile-username-hint" aria-invalid={usernameAvailability === 'invalid' || usernameAvailability === 'taken'}
                    />
                  </div>
                  <p id="profile-username-hint" aria-live="polite" className={`mt-1 text-[10px] ${usernameAvailability === 'taken' || usernameAvailability === 'invalid' ? 'text-rose-400' : usernameAvailability === 'available' ? 'text-emerald-400' : 'text-zinc-500'}`}>
                    {usernameAvailability === 'invalid' ? 'Use at least 4 characters: letters, numbers, . _ or -.' : usernameAvailability === 'checking' ? 'Checking username…' : usernameAvailability === 'taken' ? 'That username is already in use. Choose another.' : usernameAvailability === 'available' ? 'Username is available.' : usernameAvailability === 'error' ? 'Could not check now; availability will be verified when saved.' : 'At least 4 characters; usernames must be unique.'}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-9c875cfba763">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={editForm.jobTitle}
                    onChange={(e) => setEditForm({ ...editForm, jobTitle: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                    placeholder="Job title" data-ui-placeholder="copy-586a58411438"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-d05379740a1d">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!canEditAccount || isSaving}
                    ref={emailInput}
                    value={editForm.email}
                    onChange={(e) => { setEditForm({ ...editForm, email: e.target.value }); setEmailCodeSent(false); setEmailCode(''); }}
                    className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                    placeholder="Email address" data-ui-placeholder="copy-0c2627fc0cdf"
                  />
                </div>

              </div>

              {canEditAccount && editForm.email.trim().toLowerCase() !== profile.email.trim().toLowerCase() && <div className="space-y-2">
                <p className="text-xs text-zinc-500">Verify this change with a code sent to your current email address.</p>
                <button type="button" disabled={isSaving} onClick={requestEmailCode} className="rounded-full px-3 py-2 text-xs bg-zinc-100 dark:bg-zinc-800">{emailCodeSent ? 'Resend code' : 'Send verification code'}</button>
                {emailCodeSent && <label className="block text-xs">Verification code<input value={emailCode} onChange={event => setEmailCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="mt-1 w-full border rounded-xl px-3 py-2" /><span className="block mt-1 text-zinc-500">Check your current email inbox. The code expires in 10 minutes.</span></label>}
              </div>}
              {!canEditAccount && <p className="text-[11px] text-zinc-500" data-ui-copy="copy-76306aeccb73">Your account type can update its photo; contact an administrator to change your name or email.</p>}
            </form>
          </div>
        </div>
      </ToolMotionLayer>)}</AnimatePresence>

      {/* =========================================================================
          CHANGE PROFILE PHOTO MODAL / SHEET
      ========================================================================== */}
      <AnimatePresence>{showAvatarModal && (<ToolMotionLayer key="avatar" panelSelector=".fixed > div:first-child">
        <div className="profile-avatar-overlay fixed inset-0 bg-black/75 backdrop-blur-sm z-[1250] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-sm p-5 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <h3 className="font-display font-bold text-sm text-zinc-950 dark:text-white" data-ui-copy="copy-b114e7a92024">
                Change Profile Photo
              </h3>
              <button
                onClick={() => setShowAvatarModal(false)}
                className="text-zinc-400 hover:text-zinc-950 dark:hover:text-white p-1"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              {profileError && <p role="alert" className="text-xs text-rose-500">{profileError}</p>}
              <button
                onClick={() => cameraInputRef.current?.click()}
                className="w-full p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold flex items-center gap-3 transition-colors"
              >
                <Camera size={18} className="text-amber-500" />
                <span data-ui-copy="copy-cd1077b38473">Take Photo</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-bold flex items-center gap-3 transition-colors"
              >
                <Folder size={18} className="text-indigo-500" />
                <span data-ui-copy="copy-494efa0aaf21">Choose From Library</span>
              </button>

            </div>

            <button
              onClick={() => setShowAvatarModal(false)}
              className="w-full py-2.5 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white text-xs font-semibold"
             data-ui-copy="copy-da646145f809">
              Cancel
            </button>
          </div>
        </div>
      </ToolMotionLayer>)}</AnimatePresence>

      {/* =========================================================================
          LOGOUT CONFIRMATION MODAL
      ========================================================================== */}
      <AnimatePresence>{showLogoutModal && (<ToolMotionLayer key="logout" panelSelector=".fixed > div:first-child">
        <div className="profile-avatar-overlay fixed inset-0 bg-black/75 backdrop-blur-sm z-[1250] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200 dark:border-zinc-800 rounded-3xl w-full max-w-sm p-6 space-y-4 shadow-2xl text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
              <LogOut size={22} />
            </div>

            <div>
              <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-0710a6b88de9">
                Log out of Viola?
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed" data-ui-copy="copy-06dea2008b5b">
                You will need to sign in again to access your workspace and client communication channels.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 font-bold text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
               data-ui-copy="copy-da646145f809">
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowLogoutModal(false);
                  if (onLogout) {
                    onLogout();
                  } else {
                    setSaveToast('Signed out of Viola node session');
                    setTimeout(() => setSaveToast(null), 3000);
                  }
                }}
                className="py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-500/20 transition-all"
               data-ui-copy="copy-2842ef6eabb2">
                Log Out
              </button>
            </div>
          </div>
        </div>
      </ToolMotionLayer>)}</AnimatePresence>
    {showTracker && account && <ActivityTracker onClose={() => setShowTracker(false)} />}
    <AnimatePresence>{avatarCrop && <ToolMotionLayer key="avatar-crop" panelSelector=".crop-card"><BannerCrop source={avatarCrop} ratio={1} avatar onCancel={() => setAvatarCrop(null)} onApply={image => { void applyAvatarCrop(image); }} /></ToolMotionLayer>}</AnimatePresence>
    </div></MotionConfig>
  );
};
