import { lazy, Suspense } from 'react';
const SectionAppearanceEditor = lazy(() => import('../branding/SectionAppearanceEditor').then(module => ({default:module.SectionAppearanceEditor})));
import { BannerCrop } from './BannerCrop';
import { BrandingSettings } from '../branding/WorkspaceBranding';
import React, { useState, useRef, useEffect } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { useOptionalSessionNavigation } from '../../hooks/useSessionNavigation';
import { SatisfyingDeleteButton } from '../common/SatisfyingDeleteButton';
import { SatisfyingDeleteModal } from '../common/SatisfyingDeleteModal';
import { SatisfyingDownloadButton } from '../common/SatisfyingDownloadButton';
import { 
  User, 
  Bookmark, 
  Calendar,
  CalendarClock, 
  Database, 
  ShieldCheck, 
  Lock, 
  Bell, 
  LogOut, 
  ChevronRight, 
  Sun, 
  Moon, 
  Laptop, 
  X, 
  Check, 
  Trash2, 
  UsersRound,
  Sparkles,
  Camera,
  Edit3,
  ArrowLeft,
  KeyRound,
  Globe,
  Smartphone,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Shield,
  Clock,
  Radio,
  Sliders,
  Folder,
  Mail,
  Phone,
  AtSign,
  Briefcase
} from 'lucide-react';

interface ProfileViewProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSetThemeMode?: (mode: 'system' | 'light' | 'dark') => void;
  onOpenBrief: () => void;
  onOpenBranding: () => void;
  onOpenAIAdmin: () => void;
  onOpenWorkspaceAdmin: (section: 'users' | 'roles' | 'telegram-settings' | 'calendar-settings' | 'activity-log') => void;
  onOpenReport: () => void;
  onOpenAssets: () => void;
  onOpenCalendar: () => void;
  onOpenInspiration?: () => void;
  onRestartOnboarding?: () => void;
  onLogout?: () => void;
  onOpenSocial?: () => void;
}

type SubScreenType = 
  | null 
  | 'appearance' 
  | 'language' 
  | 'notifications' 
  | 'security' 
  | 'change-password' 
  | 'privacy' 
  | 'permissions' 
  | 'cache' 
  | 'scheduled' 
  | 'people'
  | 'social-brief-access'
  | 'password-manager';

export const ProfileView: React.FC<ProfileViewProps> = ({
  isDark,
  onToggleTheme,
  onSetThemeMode,
  onOpenBrief,
  onOpenBranding,
  onOpenAIAdmin,
  onOpenWorkspaceAdmin,
  onOpenReport,
  onOpenAssets,
  onOpenCalendar,
  onOpenInspiration,
  onRestartOnboarding,
  onLogout,
  onOpenSocial,
}) => {
  // Navigation
  const [storedSubScreen, setStoredSubScreen] = useOptionalSessionNavigation('viola_profile_section', null, ['appearance', 'language', 'notifications', 'security', 'change-password', 'privacy', 'permissions', 'cache', 'scheduled', 'people', 'password-manager', 'social-brief-access']);
  const activeSubScreen = storedSubScreen as SubScreenType;
  const setActiveSubScreen = (section: SubScreenType) => setStoredSubScreen(section);
  const [briefAccessPage, setBriefAccessPage] = useState<'users' | 'roles' | null>(null);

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
  const canEditAccount = account?.accountType === 'super-admin' || account?.accountType === 'employee';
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

  const [profileBanner, setProfileBanner] = useState(() => localStorage.getItem('viola_profile_banner') || 'linear-gradient(120deg, #303030 0%, #191919 54%, #4c3518 100%)');

  // Edit Mode
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ ...profile });
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Avatar Modal
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const [bannerCrop, setBannerCrop] = useState<string | null>(null);

  // Logout Modal
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Settings State
  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('viola_theme_mode') as 'system' | 'light' | 'dark' | null;
      if (saved) return saved;
    } catch {}
    return isDark ? 'dark' : 'light';
  });

  useEffect(() => {
    try {
      const stored = localStorage.getItem('viola_theme_mode') as 'system' | 'light' | 'dark' | null;
      if (stored) {
        setThemeMode(stored);
        return;
      }
    } catch {}
    setThemeMode(isDark ? 'dark' : 'light');
  }, [isDark]);

  const [language, setLanguage] = useState<'en' | 'ku_sorani' | 'ku_badini' | 'ar'>('en');

  // Notifications toggles
  const [notifications, setNotifications] = useState({
    clientUpdates: true,
    calendar: true,
    contentReviews: true,
    assignments: true,
    announcements: true,
  });

  // Privacy toggles
  const [privacy, setPrivacy] = useState({
    profileVisibility: 'studio', // 'studio' | 'contacts'
    onlineStatus: true,
  });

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
  const [cacheCleared, setCacheCleared] = useState(false);
  const [cacheToast, setCacheToast] = useState(false);

  // Active Sessions
  const sessions = [
    {
      id: 'sess_1',
      device: 'MacBook Pro 16" · macOS Sequoia',
      client: 'Chrome 129 · Erbil Studio HQ',
      ip: '185.193.18.42',
      isCurrent: true,
      lastActive: 'Active Now',
    },
    {
      id: 'sess_2',
      device: 'iPhone 15 Pro · iOS 18.2',
      client: 'Viola Mobile App · Erbil',
      ip: '185.193.18.89',
      isCurrent: false,
      lastActive: '2 hours ago',
    },
  ];

  const handleStartEdit = () => {
    setEditForm({ ...profile });
    setProfileError('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setEditForm({ ...profile });
    setIsEditing(false);
  };

  const handleSaveProfile = async () => {
    if (!account) return;
    setIsSaving(true);
    setProfileError('');
    try {
      if (canEditAccount) await accountRequest('workspace/profile', 'POST', { name: editForm.displayName.trim(), email: editForm.email.trim().toLowerCase(), username: editForm.username.trim(), phone: editForm.phone.trim(), job_title: editForm.jobTitle.trim() });
      setProfile({ ...editForm, email: editForm.email.trim().toLowerCase() });
      setIsEditing(false);
      setSaveToast('Profile updated successfully');
      setTimeout(() => setSaveToast(null), 3000);
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Unable to save your profile.'); }
    finally { setIsSaving(false); }
  };

  const handleBannerChange = (banner: string) => {
    setProfileBanner(banner);
    try {
      localStorage.setItem('viola_profile_banner', banner);
    } catch {
      setSaveToast('Could not save this background. Try a smaller image.');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    setSaveToast('Profile background updated');
    setTimeout(() => setSaveToast(null), 2500);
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
    } catch (error) { setProfileError(error instanceof Error ? error.message : 'Could not update your photo.'); }
  };

  const handleThemeChange = (mode: 'system' | 'light' | 'dark') => {
    setThemeMode(mode);
    try {
      localStorage.setItem('viola_theme_mode', mode);
    } catch (e) {}
    if (onSetThemeMode) {
      onSetThemeMode(mode);
    } else {
      if (mode === 'dark' && !isDark) {
        onToggleTheme();
      } else if (mode === 'light' && isDark) {
        onToggleTheme();
      } else if (mode === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark !== isDark) {
          onToggleTheme();
        }
      }
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password');
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters');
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

  const handleClearCache = () => {
    setCacheCleared(true);
    setCacheToast(true);
    setTimeout(() => setCacheToast(false), 3500);
  };

  // Count active notifications
  const activeNotificationCount = Object.values(notifications).filter(Boolean).length;

  return (
    <div className="flex flex-col h-full bg-[var(--ui-color-b646516228,#fafafa)] dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] overflow-y-auto pb-32 transition-colors">
      {/* Hidden file inputs for avatar upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleFileChange}
        accept="image/*"
        capture="user"
        className="hidden"
      />
      <input
        type="file"
        ref={bannerInputRef}
        onChange={handleBannerFileChange}
        accept="image/*"
        className="hidden"
      />

      {/* Global Toast Notification */}
      {saveToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-bold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 size={16} className="text-emerald-400 dark:text-emerald-600" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="profile-settings-header sticky top-0 z-30 px-5 sm:px-8 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)]/90 backdrop-blur-md flex items-center justify-between">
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
              aria-label="Back" data-ui-aria-label="copy-87f503f96500"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <div>
            <h1 className="font-display font-extrabold text-base sm:text-lg tracking-tight text-zinc-950 dark:text-white">
              {activeSubScreen === 'appearance' && <span data-ui-copy="copy-a56794e13aee">{"Appearance"}</span>}
              {activeSubScreen === 'language' && <span data-ui-copy="copy-1b5ee3ae096c">{"Language"}</span>}
              {activeSubScreen === 'notifications' && <span data-ui-copy="copy-f91a922a98ed">{"Notifications"}</span>}
              {activeSubScreen === 'security' && <span data-ui-copy="copy-4d1d907eee17">{"Security"}</span>}
              {activeSubScreen === 'change-password' && <span data-ui-copy="copy-1c5db35f4097">{"Change Password"}</span>}
              {activeSubScreen === 'privacy' && <span data-ui-copy="copy-e20fcbc950af">{"Privacy"}</span>}
              {activeSubScreen === 'permissions' && <span data-ui-copy="copy-6b04e80adeda">{"Role & Permissions"}</span>}
              {activeSubScreen === 'cache' && <span data-ui-copy="copy-a66795fcb643">{"Cache & Storage"}</span>}
              {activeSubScreen === 'scheduled' && <span data-ui-copy="copy-f75cf5433edc">{"Scheduled Deliveries"}</span>}
              {activeSubScreen === 'people' && <span data-ui-copy="copy-2b25476e9ef7">{"People & Access Desk"}</span>}
              {activeSubScreen === 'social-brief-access' && <span data-ui-copy="copy-70b5921afc6e">{"Social Media Brief access"}</span>}
              {!activeSubScreen && <span data-ui-copy="copy-0506e7f4a8eb">{"Profile & Settings"}</span>}
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {activeSubScreen === 'appearance' && <span data-ui-copy="copy-c56220cbbb48">{"Customize theme & visual display mode"}</span>}
              {activeSubScreen === 'language' && <span data-ui-copy="copy-4000af47437a">{"Select your preferred studio interface language"}</span>}
              {activeSubScreen === 'notifications' && <span data-ui-copy="copy-79ada28a6409">{"Configure alerts for briefs & deadlines"}</span>}
              {activeSubScreen === 'security' && <span data-ui-copy="copy-825677c39afd">{"Manage passwords, active sessions & node encryption"}</span>}
              {activeSubScreen === 'change-password' && <span data-ui-copy="copy-5e782f20337a">{"Update your account access credentials"}</span>}
              {activeSubScreen === 'privacy' && <span data-ui-copy="copy-351876da015c">{"Control online presence and read receipt visibility"}</span>}
              {activeSubScreen === 'permissions' && <span data-ui-copy="copy-4a5c12a1c1f6">{"View your verified studio authorization matrix"}</span>}
              {activeSubScreen === 'cache' && <span data-ui-copy="copy-19860cc908a6">{"Manage local media cache & offline storage"}</span>}
              {activeSubScreen === 'scheduled' && <span data-ui-copy="copy-ebfe4a857f53">{"Pending automated agency dispatches"}</span>}
              {activeSubScreen === 'people' && <span data-ui-copy="copy-1aee496062e0">{"Studio members, assigned clients & permissions"}</span>}
              {activeSubScreen === 'social-brief-access' && <span data-ui-copy="copy-1e4aa48e31d9">{"Manage the workspace users and roles who can access briefs"}</span>}
              {!activeSubScreen && <span data-ui-copy="copy-8b505a901691">{"Manage your account and preferences"}</span>}
            </p>
          </div>
        </div>

      </div>

      {/* MAIN CONTAINER (Responsive Web Desktop Layout) */}
      <div className="w-full max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-8 pt-4 md:pt-6 space-y-6">

        {/* =========================================================================
            ROOT PROFILE & SETTINGS VIEW (When activeSubScreen === null)
        ========================================================================== */}
        {!activeSubScreen && (
          <>
            {/* 1. PROFILE HEADER CARD (Inspired by Reference Layout) */}
            <div className="relative rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] overflow-hidden shadow-sm">
              {/* Top Curved Banner with Viola Brand Aesthetic */}
              <div ref={coverRef} className="h-28 sm:h-32 w-full relative flex items-center justify-center overflow-hidden" style={profileBanner.startsWith('data:image/') ? { backgroundImage: `url("${profileBanner}")`, backgroundPosition: 'center', backgroundSize: 'cover' } : { background: profileBanner }}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent opacity-70" />
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-violet-500/20 rounded-full blur-2xl" />
                <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-amber-500/20 rounded-full blur-2xl" />
              </div>

              {/* Overlapping Profile Photo & Info */}
              <div className="relative px-6 pb-6 pt-0 flex flex-col items-center text-center -mt-14 sm:-mt-16">
                <div className="relative inline-block mb-3">
                  {profile.avatar ? <img src={profile.avatar} alt={profile.displayName} className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white dark:border-[var(--ui-color-bc254dc297,#141819)] shadow-xl shadow-black/10" /> : <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-zinc-800 text-white grid place-items-center text-2xl font-bold border-4 border-white dark:border-[var(--ui-color-bc254dc297,#141819)]">{profile.displayName.slice(0, 1).toUpperCase()}</div>}
                  {/* Pen button that opens Personal Information edit modal */}
                  <button
                    onClick={handleStartEdit}
                    title="Edit Personal Information"
                    className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all border-2 border-white dark:border-[var(--ui-color-bc254dc297,#141819)]"
                    aria-label="Edit personal information" data-ui-aria-label="copy-26b24c665b1d" data-ui-title="copy-594ec869e128"
                  >
                    <Edit3 size={14} />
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

            {/* 2. SETTINGS GROUPS (Grouped Minimal Layout from Reference) */}
            
            {account?.accountType === 'super-admin' && <><Suspense fallback={<p role="status" data-ui-copy="copy-cc999377ac0a">Loading appearance controls…</p>}><SectionAppearanceEditor /></Suspense><BrandingSettings /><button type="button" onClick={onOpenAIAdmin} className="w-full rounded-3xl border border-zinc-500/30 p-5 text-left"><h3 className="font-bold" data-ui-copy="copy-52323b05d0e3">AI administration & models</h3><p className="mt-1 text-sm text-zinc-400" data-ui-copy="copy-cec1d66a59e1">Models, visibility, user grants, memory, clients, usage and provider settings. Requires AI super-admin access.</p></button></>}
            {account && (() => {
              const isAdmin = account.accountType === 'super-admin';
              const can = (permission: string) => isAdmin || (account.accountType === 'employee' && account.permissions.includes(permission));
              const sections = [
                { id: 'users' as const, title: 'Users', description: 'Workspace accounts and access', visible: can('view-users'), icon: UsersRound },
                { id: 'roles' as const, title: 'Roles', description: 'Roles and permissions', visible: can('view-roles'), icon: ShieldCheck },
                { id: 'telegram-settings' as const, title: 'Telegram', description: 'Production alerts and recipients', visible: isAdmin, icon: Bell },
                { id: 'calendar-settings' as const, title: 'Calendar Settings', description: 'Calendar text and appearance', visible: can('view-settings'), icon: Calendar },
                { id: 'activity-log' as const, title: 'Activity Log', description: 'Workspace activity and sign-ins', visible: isAdmin, icon: Clock },
              ].filter(section => section.visible);
              return sections.length > 0 && <section aria-label="Workspace administration" className="space-y-3" data-ui-aria-label="copy-8001ed782c5c"><h3 className="px-1 text-sm font-semibold" data-ui-copy="copy-2abc1790b0bc">Workspace administration</h3><div className="overflow-hidden rounded-2xl border border-zinc-500/20 divide-y divide-zinc-500/15">{sections.map(section => <button key={section.id} type="button" onClick={() => onOpenWorkspaceAdmin(section.id)} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-zinc-500/10"><section.icon size={18} className="shrink-0 text-zinc-400"/><div className="flex-1"><span className="block text-sm font-medium" data-ui-label={section.title}>{section.title}</span><span className="text-xs text-zinc-500" data-ui-label={section.description}>{section.description}</span></div><ChevronRight size={16} className="text-zinc-500"/></button>)}</div></section>;
            })()}
            {/* GROUP A: GENERAL */}
            <div className="space-y-2">
              <div className="rounded-[24px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800/60 shadow-sm">
                <button type="button" onClick={onOpenBranding} className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <div><h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-973d30742dc6">Branding Presentation access</h4><p className="text-[11px] text-zinc-500" data-ui-copy="copy-d054b4891c2c">Workspace super admins; clients use presentation links</p></div><ChevronRight size={16} className="text-zinc-400" />
                </button>
                <button type="button" onClick={onOpenReport} className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <div><h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-0209ebfdd72a">Monthly Report access</h4><p className="text-[11px] text-zinc-500" data-ui-copy="copy-b5ba5f0aa344">Shared reporting workspace for signed-in users</p></div><ChevronRight size={16} className="text-zinc-400" />
                </button>
                {(account?.accountType === 'super-admin' || account?.permissions.includes('view-users') || account?.permissions.includes('view-roles')) && <button type="button" onClick={() => { setBriefAccessPage(null); setActiveSubScreen('social-brief-access'); }} className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <div><h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-688044b2c14f">Social Media Brief access</h4><p className="text-[11px] text-zinc-500" data-ui-copy="copy-59746dc5d2ac">Manage users and roles for client briefs</p></div><ChevronRight size={16} className="text-zinc-400" />
                </button>}
                
                {/* Row: Language */}
                <button
                  onClick={() => setActiveSubScreen('language')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                      <Globe size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-6659c6b734f0">Language</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-b5ebf341cc21">Studio interface localization</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-zinc-400">
                      {language === 'en' ? <span data-ui-copy="copy-0fb17f5efe43">{"English (US)"}</span> : language === 'ku_sorani' ? 'کوردی' : language === 'ku_badini' ? 'بادینی' : 'العربية'}
                    </span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Row: Notifications */}
                <button
                  onClick={() => setActiveSubScreen('notifications')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-500 flex items-center justify-center">
                      <Bell size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-410d87c24823">Notifications</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-a2b004317748">Calendar deadlines & agency dispatches</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono font-bold">
                      {activeNotificationCount}<span data-ui-copy="copy-ccddfeffdc63">Active
                    </span></span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              </div>
            </div>

            {/* GROUP B: ACCOUNT & SECURITY */}
            <div className="space-y-2">
              <div className="rounded-[24px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800/60 shadow-sm">
                
                {/* Row: Security */}
                <button
                  onClick={() => setActiveSubScreen('security')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                      <Lock size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-ac711d92f2f5">Security</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-3bd1435fd4e3">Password, active sessions & TLS status</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-emerald-500 font-bold" data-ui-copy="copy-dd68f4d2e9f8">VERIFIED</span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Row: Privacy */}
                <button
                  onClick={() => setActiveSubScreen('privacy')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                      <ShieldCheck size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-fda39951d1c2">Privacy</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-6188f6b1ca03">Online status, read receipts & visibility</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-zinc-400" data-ui-copy="copy-b429953bd5b4">Configured</span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Row: Role & Permissions */}
                <button
                  onClick={() => setActiveSubScreen('permissions')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                      <KeyRound size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-4e2dbb09f2fa">Role & Permissions</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-89c78b93bfb1">Staff owner authorization matrix</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-mono font-bold" data-ui-copy="copy-6318b71dcd22">
                      OWNER
                    </span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              </div>
            </div>

            {/* GROUP C: VIOLA WORKSPACE */}
            <div className="space-y-2">
              <div className="rounded-[24px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800/60 shadow-sm">
                
                {/* Row: People & Access Desk */}
                <button
                  onClick={() => setActiveSubScreen('people')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                      <UsersRound size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-d6a9042e78d1">People & Access Desk</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-712a3eaa81bc">Manage user roles, overrides & group memberships</p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                <button
                  onClick={() => setActiveSubScreen('password-manager')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center"><KeyRound size={17} /></div>
                    <div><h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-3b5fdfece8df">Password Manager</h4><p className="text-[11px] text-zinc-500" data-ui-copy="copy-4b29f9c2da06">Open saved vault references for studio accounts</p></div>
                  </div>
                  <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* Row: Scheduled Deliveries */}
                <button
                  onClick={() => setActiveSubScreen('scheduled')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                      <CalendarClock size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-fce02e0ce3d5">Scheduled Deliveries</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-0f73f77a909b">Pending automated delivery queue</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-zinc-400" data-ui-copy="copy-4cd4c9c8e025">1 Pending</span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Row: Daily Routine & Studio Calendar */}
                {onOpenCalendar && (
                  <button
                    id="profile_calendar_row"
                    onClick={onOpenCalendar}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                        <Calendar size={17} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-9210cec39cd8">Daily Routine & Calendar</h4>
                        <p className="text-[11px] text-zinc-500" data-ui-copy="copy-1824382c7270">Scheduled studio agenda, deadlines & milestones</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md" data-ui-copy="copy-0b7d10912d3f">
                        AGENDA
                      </span>
                      <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                )}

                {/* Row: Cache & Offline Storage */}
                <button
                  onClick={() => setActiveSubScreen('cache')}
                  className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                      <Database size={17} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-a1c6c6fa422a">Cache & Offline Storage</h4>
                      <p className="text-[11px] text-zinc-500" data-ui-copy="copy-9fcb6b0f1989">Downloaded media, local SQLite cache</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-zinc-400">
                      {cacheCleared ? <span data-ui-copy="copy-872eaf963ccc">{"0 KB"}</span> : <span data-ui-copy="copy-67b543b68162">{"61.7 MB"}</span>}
                    </span>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Row: Replay Onboarding */}
                {onRestartOnboarding && (
                  <button
                    onClick={onRestartOnboarding}
                    className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-500 flex items-center justify-center">
                        <Sparkles size={17} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-bad60032f41b">Viola Onboarding Experience</h4>
                        <p className="text-[11px] text-zinc-500" data-ui-copy="copy-c39fbeaadbc8">Replay the 5-step guided setup & domain selection</p>
                      </div>
                    </div>
                    <ChevronRight size={16} className="text-zinc-400 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                )}
              </div>
            </div>

            {/* 4. LOGOUT BUTTON (Near Bottom, Destructive Treatment with Dialog) */}
            <div className="pt-2">
              <button
                onClick={() => setShowLogoutModal(true)}
                className="w-full p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/10 active:bg-rose-500/15 text-rose-500 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <LogOut size={16} />
                <span data-ui-copy="copy-2842ef6eabb2">Log Out</span>
              </button>
            </div>
            {onOpenSocial && <button type="button" onClick={onOpenSocial} className="flex w-full items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 text-left transition-colors hover:bg-zinc-50 dark:border-zinc-800/80 dark:bg-[var(--ui-color-bc254dc297,#141819)] dark:hover:bg-zinc-800/50">
              <Globe size={18} className="shrink-0 text-zinc-400" />
              <div className="flex-1"><span className="block text-sm font-semibold" data-ui-copy="copy-ec7ab5cd7185">Viola Social Media</span><span className="text-xs text-zinc-500" data-ui-copy="copy-b98d3bf48375">Official channels and profiles</span></div>
              <ChevronRight size={16} className="text-zinc-400" />
            </button>}
          </>
        )}

        {/* =========================================================================
            NESTED SCREEN 1: APPEARANCE
        ========================================================================== */}
        {activeSubScreen === 'appearance' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-48b893725beb">
                  Theme Preference
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-7ed71df34ad0">
                  Choose your interface theme. System default automatically adapts with your OS setting.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'system' as const,
                    title: 'System Default',
                    desc: 'Automatically matches your device dark or light appearance',
                    icon: Laptop,
                  },
                  {
                    id: 'light' as const,
                    title: 'Light Mode',
                    desc: 'Clean, high-contrast crisp off-white canvas with balanced contrast',
                    icon: Sun,
                  },
                  {
                    id: 'dark' as const,
                    title: 'Dark Luxury Mode',
                    desc: 'Viola signature deep dark canvas with ambient gold and violet lighting',
                    icon: Moon,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const isSelected = themeMode === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleThemeChange(item.id)}
                      className={`w-full p-4 rounded-2xl border text-left flex items-start justify-between transition-all ${
                        isSelected
                          ? 'border-[var(--workspace-primary,#f4e8be)] bg-[var(--workspace-primary,#f4e8be)]/10 dark:bg-[var(--workspace-primary,#f4e8be)]/15 shadow-sm'
                          : 'border-zinc-200/80 dark:border-zinc-800/80 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div className={`p-2.5 rounded-xl ${isSelected ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'}`}>
                          <Icon size={18} />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                            {item.title}
                            {isSelected && (
                              <span className="px-2 py-0.5 rounded-md bg-[var(--workspace-primary,#f4e8be)]/30 text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)] text-[10px] font-mono font-bold" data-ui-copy="copy-01489bf50452">
                                ACTIVE
                              </span>
                            )}
                          </h4>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center mt-0.5 ${
                        isSelected
                          ? 'border-[var(--workspace-primary,#f4e8be)] bg-[var(--workspace-primary,#f4e8be)] text-zinc-950'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}>
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 2: LANGUAGE
        ========================================================================== */}
        {activeSubScreen === 'language' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-41de922bbee4">
                  Interface Language
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-d668c7f81326">
                  Select your primary language for studio menus, client briefs, and typography displays.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  { id: 'en' as const, name: 'English (US)', native: 'English', sub: 'Standard Studio Dialect' },
                  { id: 'ku_sorani' as const, name: 'Kurdish (Sorani)', native: 'کوردی سۆرانی', sub: 'Erbil & Sulaymaniyah Region' },
                  { id: 'ku_badini' as const, name: 'Kurdish (Badini)', native: 'کوردی بادینی', sub: 'Duhok & Zakho Region' },
                  { id: 'ar' as const, name: 'Arabic', native: 'العربية الفصحى', sub: 'Regional Middle East Commerce' },
                ].map((item) => {
                  const isSelected = language === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setLanguage(item.id);
                        setSaveToast(`Language set to ${item.name}`);
                        setTimeout(() => setSaveToast(null), 2500);
                      }}
                      className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10 shadow-sm'
                          : 'border-zinc-200/80 dark:border-zinc-800/80 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-zinc-950 dark:text-white">{item.name}</h4>
                          <span className="text-xs font-semibold text-zinc-400 font-mono">({item.native})</span>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">{item.sub}</p>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        isSelected
                          ? 'border-indigo-500 bg-indigo-500 text-white'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}>
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 3: NOTIFICATIONS
        ========================================================================== */}
        {activeSubScreen === 'notifications' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-5">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-b5c17b7d6479">
                  Notification Delivery Settings
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-ff93eff83470">
                  Control push notifications and alert sounds across your active devices.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: 'clientUpdates' as const,
                    title: 'Client Updates & Directives',
                    desc: 'Brand brief approvals, client comments, and review notes',
                  },
                  {
                    key: 'calendar' as const,
                    title: 'Calendar & Production Deadlines',
                    desc: 'Shooting schedules, reel deliverables & milestone countdowns',
                  },
                  {
                    key: 'contentReviews' as const,
                    title: 'Content Reviews & Approvals',
                    desc: 'Key art reviews, caption edits, and media revisions',
                  },
                  {
                    key: 'assignments' as const,
                    title: 'Task & Role Assignments',
                    desc: 'When assigned to new client campaigns or retainers',
                  },
                  {
                    key: 'announcements' as const,
                    title: 'Agency Announcements & Dispatches',
                    desc: 'Viola Erbil HQ broadcast alerts and studio releases',
                  },
                ].map((item) => {
                  const isChecked = notifications[item.key];
                  return (
                    <div
                      key={item.key}
                      className="p-3.5 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5">
                        <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-label={item.title}>{item.title}</h4>
                        <p className="text-[11px] text-zinc-500 leading-relaxed">{item.desc}</p>
                      </div>

                      {/* Native Style Switch */}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifications((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
                        }}
                        className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer p-0.5 ${
                          isChecked ? 'bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                        aria-label={item.title}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                            isChecked ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 4: SECURITY
        ========================================================================== */}
        {activeSubScreen === 'security' && (
          <div className="space-y-4">
            {/* Change Password Card */}
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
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
                  disabled={!canEditAccount}
                  className="px-3.5 py-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Lock size={13} />
                  <span data-ui-copy="copy-f7927bab0dfd">Change Password</span>
                </button>
              </div>
            </div>

            {/* Zero-Knowledge Status */}
            <div className="rounded-[28px] border border-emerald-500/20 bg-emerald-500/5 p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck size={20} />
                  <h3 className="font-bold text-xs uppercase tracking-wider font-mono" data-ui-copy="copy-504bae7e745c">
                    Zero-Knowledge Node Security
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-bold" data-ui-copy="copy-01489bf50452">
                  ACTIVE
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed" data-ui-copy="copy-cff6b154a4d8">
                Sessions use cryptographically signed ephemeral tokens. Agency data and client briefs travel over TLS 1.3 with AES-256-GCM symmetric ciphers.
              </p>
              <div className="p-3 rounded-xl bg-black/5 dark:bg-black/30 border border-emerald-500/10 text-[10px] font-mono text-zinc-500 dark:text-zinc-400 space-y-1">
                <div data-ui-copy="copy-9a443a7c49a6">PROTOCOL: TLS 1.3 / ECDHE-RSA-AES256-GCM-SHA384</div>
                <div data-ui-copy="copy-a74218a3a1c9">NODE VERIFICATION: verified_mesh_erbil_01</div>
                <div data-ui-copy="copy-9f211b08a43d">KEY ROTATION: Automated 72h cycle</div>
              </div>
            </div>

            {/* Active Sessions */}
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400" data-ui-copy="copy-640d8f714aad">
                  Active Sessions
                </h3>
                <span className="text-[10px] font-mono text-zinc-400" data-ui-copy="copy-080b8c4ca907">2 Devices Connected</span>
              </div>

              <div className="space-y-2.5">
                {sessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3.5 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {sess.device.includes('iPhone') ? <Smartphone size={16} /> : <Laptop size={16} />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-zinc-950 dark:text-white">{sess.device}</h4>
                          {sess.isCurrent && (
                            <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[9px] font-mono font-bold" data-ui-copy="copy-d3dc65d2a83c">
                              THIS DEVICE
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-0.5">{sess.client} · {sess.lastActive}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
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
                  Enter your current password followed by a secure new password of at least 8 characters.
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
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-f67cc14f2a99">
                    New Password (min 8 characters)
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
                        {passwordForm.newPassword.length >= 12 ? <span data-ui-copy="copy-a349c43a5e06">{"Strong"}</span> : passwordForm.newPassword.length >= 8 ? <span data-ui-copy="copy-0e8856b2b881">{"Good"}</span> : <span data-ui-copy="copy-884544704949">{"Too short"}</span>}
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
                    className="px-5 py-2.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-bold text-xs hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-md shadow-black/10"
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

        {/* =========================================================================
            NESTED SCREEN 6: PRIVACY
        ========================================================================== */}
        {activeSubScreen === 'privacy' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-96b1ec16087d">
                  Privacy Settings
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed" data-ui-copy="copy-2ae5d3a1ec8f">
                  Control how your activity and profile information appear to other Viola users across the studio.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {/* Online Status Toggle */}
                <div className="p-3.5 rounded-2xl border border-zinc-200/70 dark:border-zinc-800/70 bg-zinc-50/50 dark:bg-zinc-900/40 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-zinc-950 dark:text-white" data-ui-copy="copy-493657fe69e2">Online Status</h4>
                    <p className="text-[11px] text-zinc-500" data-ui-copy="copy-cd0be4ae218c">
                      Show green active dot when you are actively inside Viola
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrivacy((prev) => ({ ...prev, onlineStatus: !prev.onlineStatus }))}
                    className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 cursor-pointer p-0.5 ${
                      privacy.onlineStatus ? 'bg-amber-500' : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                    aria-label="Online Status" data-ui-aria-label="copy-2f7cb2e9816a"
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                        privacy.onlineStatus ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 7: ROLE & PERMISSIONS
        ========================================================================== */}
        {activeSubScreen === 'social-brief-access' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-300" data-ui-copy="copy-a8f016d461f4">Give a role the “Manage Social Media Briefs” permission, then assign that role to the appropriate workspace users.</p>
              <div className="flex flex-wrap gap-2">
                {(account?.accountType === 'super-admin' || account?.permissions.includes('view-users')) && <button type="button" onClick={() => setBriefAccessPage('users')} className="px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm font-semibold" data-ui-copy="copy-a34d3e4f4e79">Manage users</button>}
                {(account?.accountType === 'super-admin' || account?.permissions.includes('view-roles')) && <button type="button" onClick={() => setBriefAccessPage('roles')} className="px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm font-semibold" data-ui-copy="copy-5be16de9a4e4">Manage roles</button>}
              </div>
            </div>
            {briefAccessPage && <iframe key={briefAccessPage} title={briefAccessPage === 'users' ? 'Workspace users' : 'Workspace roles'} src={`/clients-calendar/${briefAccessPage}`} className="w-full h-[65vh] min-h-[360px] border-0 rounded-2xl bg-white" />}
          </div>
        )}
        {activeSubScreen === 'permissions' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 pb-3.5">
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400" data-ui-copy="copy-da4293990d1e">
                    Staff Owner Matrix
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5" data-ui-copy="copy-bef70657e925">Full Studio Administrative Rights</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-mono font-bold" data-ui-copy="copy-3dc7d24d2212">
                  CREATIVE DIRECTOR
                </span>
              </div>

              <div className="space-y-3 pt-1">
                <div className="space-y-2">
                  <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider" data-ui-copy="copy-19cb08e29c27">
                    Authorized Scope
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { label: 'Content Create & Edit', verified: true },
                      { label: 'Client Strategy & Directives', verified: true },
                      { label: 'Cloud UDrive Asset Upload', verified: true },
                      { label: 'Calendar Manage & Deadlines', verified: true },
                      { label: '4K Reel & Story Publishing', verified: true },
                      { label: 'Client Retainer Override', verified: true },
                      { label: 'Studio User Access Control', verified: true },
                      { label: 'Financial & Billing Scope', verified: true },
                    ].map((perm, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl border border-zinc-200/60 dark:border-zinc-800/60 bg-zinc-50/60 dark:bg-zinc-900/40 flex items-center justify-between"
                      >
                        <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{perm.label}</span>
                        <Check size={14} className="text-emerald-500" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-zinc-100 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed" data-ui-copy="copy-8036419bc6f8">
                  Permissions are determined by the agency master node. Regular studio members cannot modify their own authorization tier.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 8: CACHE & OFFLINE STORAGE
        ========================================================================== */}
        {activeSubScreen === 'cache' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-d1d72f5e308d">
                  Cache & Local Storage
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-9a4b2bbbb495">
                  Manage locally cached media files and cloud UDrive buffers.
                </p>
              </div>

              {cacheToast && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} />
                  <span data-ui-copy="copy-cc282d20f462">Local storage and offline media cache successfully cleared!</span>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-23ec4448b8e3">Offline Cached Assets</span>
                  <span className="font-mono text-zinc-950 dark:text-white font-bold">
                    {cacheCleared ? <span data-ui-copy="copy-872eaf963ccc">{"0 KB"}</span> : <span data-ui-copy="copy-4f338d3c93af">{"1.2 MB"}</span>}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-0eb241914fa7">Downloaded 4K Production Media</span>
                  <span className="font-mono text-zinc-950 dark:text-white font-bold">
                    {cacheCleared ? <span data-ui-copy="copy-2c1a6230d452">{"0 MB"}</span> : <span data-ui-copy="copy-ae4eff5b2b7d">{"48.5 MB"}</span>}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400" data-ui-copy="copy-bf4caa29ce75">Cloud UDrive Chunk Buffers</span>
                  <span className="font-mono text-zinc-950 dark:text-white font-bold">
                    {cacheCleared ? <span data-ui-copy="copy-2c1a6230d452">{"0 MB"}</span> : <span data-ui-copy="copy-d4e4ea239a91">{"12.0 MB"}</span>}
                  </span>
                </div>
                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center text-xs font-bold">
                  <span className="text-zinc-800 dark:text-zinc-200" data-ui-copy="copy-b6fb3655735a">Total Storage Consumed</span>
                  <span className="font-mono text-amber-500">
                    {cacheCleared ? <span data-ui-copy="copy-872eaf963ccc">{"0 KB"}</span> : <span data-ui-copy="copy-67b543b68162">{"61.7 MB"}</span>}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-col items-center justify-center gap-2.5">
                <span className="text-[11px] text-zinc-500">
                  {cacheCleared ? <span data-ui-copy="copy-29bfe1d4bfdc">{"Storage flushed successfully"}</span> : <span data-ui-copy="copy-49cff967ba4d">{"Tap below to trigger satisfying deletion:"}</span>}
                </span>

                {cacheCleared ? (
                  <div className="w-full py-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-400 font-bold text-xs flex items-center justify-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span data-ui-copy="copy-ee47e43b15a0">Cache is Clean (0 KB)</span>
                  </div>
                ) : (
                  <SatisfyingDeleteButton
                    label="Delete"
                    size="md"
                    onDelete={async () => {
                      handleClearCache();
                    }}
                  />
                )}
              </div>
            </div>

            {/* Satisfying Delete Animation Sandbox Card */}
            <div className="rounded-[28px] border border-purple-500/20 bg-purple-500/5 dark:bg-[var(--ui-color-cbc8c1c34b,#151515)] p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-purple-400" data-ui-copy="copy-d3a5e0349af3">
                    Satisfying Delete Animation
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5" data-ui-copy="copy-0c24f7dda355">
                    Matches the video animation: lid tilts, text gets sucked in, morphs to circle with tracing ring &amp; checkmark pop.
                  </p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30" data-ui-copy="copy-b97f376dc61a">
                  INTERACTIVE
                </span>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-left space-y-1">
                  <div className="text-xs font-bold text-white" data-ui-copy="copy-d952c79fdd17">Interactive Test Button</div>
                  <div className="text-[11px] text-zinc-400" data-ui-copy="copy-3b002d988426">Tap to test the animation sequence anytime.</div>
                </div>
                <SatisfyingDeleteButton
                  label="Delete"
                  size="md"
                  onDelete={async () => {
                    setSaveToast('Satisfying delete animation completed!');
                    setTimeout(() => setSaveToast(null), 3000);
                  }}
                />
              </div>
            </div>

            {/* Satisfying Download Animation Showcase Card (Matching the user video) */}
            <div className="rounded-[28px] border border-sky-500/20 bg-sky-500/5 dark:bg-[var(--ui-color-dbf8d6bc5d,#161616)] p-5 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-sky-400" data-ui-copy="copy-fc749c9eab6e">
                    Satisfying Asset Download Animation
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5" data-ui-copy="copy-a02a8895c6d2">
                    Matches the video reference: Dark capsule with blue knob, expanding liquid progress bar with live percentage, arrow rider, and green checkmark &quot;Done&quot; finish.
                  </p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30" data-ui-copy="copy-0b2022252717">
                  NEW INTERACTION
                </span>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-black/40 border border-white/10">
                <div className="text-left space-y-1">
                  <div className="text-xs font-bold text-white" data-ui-copy="copy-df2cbd474ec2">Interactive Download Button</div>
                  <div className="text-[11px] text-zinc-400" data-ui-copy="copy-0511c76614cf">Tap to test the exact download animation anytime.</div>
                </div>
                <SatisfyingDownloadButton
                  fileName="Viola_Brand_Package_2026.zip"
                  fileSize="24.5 MB"
                  size="md"
                  onDownload={() => {
                    setSaveToast('Download completed with satisfying animation!');
                    setTimeout(() => setSaveToast(null), 3000);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 10: SCHEDULED DELIVERIES
        ========================================================================== */}
        {activeSubScreen === 'scheduled' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-0696cc318412">
                  Scheduled Automated Queue
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-73f8fe06bc2e">
                  Client deliverables queued for automatic dispatch.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded" data-ui-copy="copy-6158da5362b0">
                      DISPATCH: SEP 22, 11:00 AM
                    </span>
                    <h4 className="text-xs font-bold text-zinc-900 dark:text-white mt-1" data-ui-copy="copy-9d2b9611887a">
                      Smart City billboard lighting & print approval checklist
                    </h4>
                    <p className="text-[11px] text-zinc-500 font-mono" data-ui-copy="copy-d8941767a935">
                      Delivery: Smart City client workspace
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSaveToast('Scheduled dispatch removed from queue');
                      setTimeout(() => setSaveToast(null), 2500);
                    }}
                    className="text-zinc-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    title="Cancel scheduled dispatch" data-ui-title="copy-e756135ac0e2"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            NESTED SCREEN 11: PEOPLE & ACCESS DESK
        ========================================================================== */}
        {activeSubScreen === 'people' && (
          <div className="space-y-4">
            <div className="rounded-[28px] border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] p-5 sm:p-6 shadow-sm space-y-4">
              <div>
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-400 mb-1" data-ui-copy="copy-d6a9042e78d1">
                  People & Access Desk
                </h3>
                <p className="text-xs text-zinc-500" data-ui-copy="copy-8177ea42bea5">
                  Owner control plane: team members, assigned clients & feature permissions.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  { name: 'Jomaa Akreyi', role: 'Staff Lead', rights: 'Full Studio Rights', status: 'ACTIVE', color: 'emerald' },
                  { name: 'Ahmed (Smart City)', role: 'Key Client', rights: 'Client Partner · Assigned to Sarah', status: 'ASSIGNED', color: 'amber' },
                  { name: 'Sarah Jenkins', role: 'Video Lead', rights: 'Reel & 4K Upload Rights', status: 'ACTIVE', color: 'emerald' },
                  { name: 'Marcus Vance', role: 'Brand Strategist', rights: 'Strategy & Brief Authoring', status: 'ACTIVE', color: 'emerald' },
                ].map((member, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center"
                  >
                    <div>
                      <span className="font-bold text-xs text-zinc-900 dark:text-white block">{member.name}</span>
                      <span className="text-zinc-500 font-mono text-[10px]">{member.rights}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      member.color === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}>
                      {member.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>

      {/* =========================================================================
          EDIT PERSONAL INFORMATION POPUP MODAL ("OPEN THE BOX")
      ========================================================================== */}
      {bannerCrop && <BannerCrop source={bannerCrop} ratio={coverRef.current ? coverRef.current.clientWidth / coverRef.current.clientHeight : 8} onCancel={() => setBannerCrop(null)} onApply={image => { handleBannerChange(image); setBannerCrop(null); }} />}
      {isEditing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1200] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit profile" data-ui-aria-label="copy-23b0feffc62a">
          <div className="profile-edit-dialog bg-white dark:bg-[var(--ui-color-bc254dc297,#141819)] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/80 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Edit3 size={18} />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-950 dark:text-white" data-ui-copy="copy-09377cd08b41">
                    Edit profile
                  </h3>
                  <p className="text-[11px] text-zinc-500" data-ui-copy="copy-10ae1b048a5b">Your name and contact details.</p>
                </div>
              </div>
              <button
                onClick={handleCancelEdit}
                className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                aria-label="Close dialog" data-ui-aria-label="copy-4a7f908cc78a"
              >
                <X size={16} />
              </button>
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
                <button type="button" onClick={() => bannerInputRef.current?.click()} className="shrink-0 px-3 py-1.5 rounded-xl bg-zinc-200/70 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-bold transition-colors" data-ui-copy="copy-af862e45fd7d">
                  Upload image
                </button>
              </div>

            </div>

            {/* Editable Form Inputs */}
            <form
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
                  disabled={!canEditAccount}
                  value={editForm.displayName}
                  onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                  placeholder="Your name" data-ui-placeholder="copy-6138371c6cfb"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      placeholder="Username" data-ui-placeholder="copy-bc05d1b17ae0"
                    />
                  </div>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-d05379740a1d">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!canEditAccount}
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                    placeholder="Email address" data-ui-placeholder="copy-0c2627fc0cdf"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1" data-ui-copy="copy-e0748ac05e56">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-2xl text-xs font-medium bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[var(--workspace-primary)]/30 focus:border-[var(--workspace-primary)] transition-all"
                    placeholder="Phone number" data-ui-placeholder="copy-5c1725773f95"
                  />
                </div>
              </div>

              <p className="text-[11px] text-zinc-500" data-ui-copy="copy-f5748b78f5ca">Profile details sync to your account. Background stays on this device.</p>
              {!canEditAccount && <p className="text-[11px] text-zinc-500" data-ui-copy="copy-76306aeccb73">Your account type can update its photo; contact an administrator to change your name or email.</p>}
              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                 data-ui-copy="copy-da646145f809">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-[var(--workspace-primary)] hover:brightness-105 text-zinc-950 font-bold text-xs active:scale-95 transition-all flex items-center gap-2 shadow-sm"
                >
                  {isSaving ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                      <span data-ui-copy="copy-445a5e1cc3e5">Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} strokeWidth={2.5} />
                      <span data-ui-copy="copy-8a487fa5198d">Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          CHANGE PROFILE PHOTO MODAL / SHEET
      ========================================================================== */}
      {showAvatarModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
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
      )}

      {/* =========================================================================
          LOGOUT CONFIRMATION MODAL
      ========================================================================== */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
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
      )}
    </div>
  );
};
