import ApprovalNotice from './components/calendar/ApprovalNotice';
import { AppearanceRuntime, type Section } from './components/branding/SectionAppearance';
import { ClientsCalendarIntegration } from './components/calendar/ClientsCalendarIntegration';
import { WorkspaceAuth, workspaceRequest } from './components/calendar/WorkspaceAuth';
import React, { lazy, Suspense, useState, useEffect } from 'react';
import { useSessionNavigation } from './hooks/useSessionNavigation';
import { 
  TabType, 
  FeedItem, 
  ClientFile, 
  CalendarEvent, 
  ClientBriefData, 
  ViolaNotification, 
  InspirationItem,
  ViolaClient,
} from './types';
import { 
  CURRENT_USER, 
  VIOLA_CLIENTS,
  INITIAL_FEED_ITEMS, 
  INITIAL_CLIENT_FILES, 
  INITIAL_CALENDAR_EVENTS, 
  INITIAL_CLIENT_BRIEF, 
  INITIAL_INSPIRATION_ITEMS 
} from './data/mockData';
import { BottomTabBar } from './components/Navigation';
import { WorkspaceTopBar } from './components/navigation/WorkspaceTopBar';
import { ProfileView } from './components/profile/ProfileView';
import { ViolaAgencyView } from './components/viola/ViolaAgencyView';
import { ViolaAIIntegration } from './components/ai/ViolaAIIntegration';
import { ViolaAIAuthWrapper } from './components/ai/ViolaAIAuthWrapper';
import { ProductionTeamView } from './components/production/ProductionTeamView';
import { NotificationsDashboard } from './components/overlays/NotificationsDashboard';
import { playNotificationSound, unlockNotificationAudio } from './notifications/sounds';

// Modals
import { ClientBriefModal } from './components/tools/ClientBriefModal';
import { ClientAssetsModal } from './components/tools/ClientAssetsModal';
import { CalendarReports } from './components/tools/CalendarReports';
import { RoleWorkspaceView } from './components/roles/RoleWorkspaceView';
import { CalendarModal } from './components/tools/CalendarModal';
import { ClientInspirationModal } from './components/tools/ClientInspirationModal';
import { UniversalSearchModal } from './components/overlays/UniversalSearchModal';
import { NotificationCenterModal } from './components/overlays/NotificationCenterModal';
import { ViolaSocialModal } from './components/overlays/ViolaSocialModal';
import { ScrollEnhancer } from './components/common/ScrollEnhancer';
import { ArrowLeft, PenTool } from 'lucide-react';

const FontStudio = lazy(() => import('./components/fonts/FontStudio').then(module => ({ default: module.FontStudio })));

function DeferredLoading() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 1000);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? <div role="status" className="flex flex-1 items-center justify-center text-zinc-400" data-ui-copy="copy-ddb1c34e7f46">Loading Font Studio…</div> : null;
}

function SocialBriefWorkspace() {
  const [view, setView] = useState<'questionnaire' | 'dashboard'>('questionnaire');
  const [dashboardOpened, setDashboardOpened] = useState(false);
  return <div className="flex flex-col flex-1 min-h-0 bg-[#101010]">
    <nav aria-label="Social brief views" className="social-brief-switch"><button type="button" aria-pressed={view === 'questionnaire'} onClick={() => setView('questionnaire')}>Questionnaire</button><button type="button" aria-pressed={view === 'dashboard'} onClick={() => { setDashboardOpened(true); setView('dashboard'); }}>Designer dashboard</button></nav>
    <iframe title="Social media questionnaire" src="/clients-calendar/social-brief/admin/questionnaire" className={view === 'questionnaire' ? 'w-full flex-1 min-h-0 border-0' : 'hidden'} />
    {dashboardOpened && <iframe title="Social brief designer dashboard" src="/clients-calendar/social-brief/admin/submissions" className={view === 'dashboard' ? 'w-full flex-1 min-h-0 border-0' : 'hidden'} />}
  </div>;
}

export default function App() {
  const [activeTab, setActiveTab] = useSessionNavigation<TabType>('viola_active_tab', 'feed', ['feed', 'viola', 'logo-brief', 'social-brief', 'google-maps-review', 'branding-presentation', 'monthly-report', 'bio-link', 'font-studio', 'ai', 'assets', 'profile', 'inspiration', 'calendar', 'production', 'activity-log', 'telegram-settings', 'users', 'roles', 'calendar-settings', 'notifications-dashboard']);
  const [aiVisited, setAiVisited] = useState(activeTab === 'ai');
  useEffect(() => { if (activeTab === 'ai') setAiVisited(true); }, [activeTab]);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('viola_theme_mode');
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
      if (saved === 'system') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    } catch {
      // fallback
    }
    return true; // Default dark mode everywhere
  });

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('viola_theme_mode', next ? 'dark' : 'light');
      } catch (e) {
        console.warn('LocalStorage not available', e);
      }
      return next;
    });
  };

  const handleSetThemeMode = (mode: 'system' | 'light' | 'dark') => {
    try {
      localStorage.setItem('viola_theme_mode', mode);
    } catch (e) {
      console.warn('LocalStorage not available', e);
    }
    if (mode === 'dark') {
      setIsDark(true);
    } else if (mode === 'light') {
      setIsDark(false);
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setIsDark(prefersDark);
    }
  };

  // Core domain states
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [clients, setClients] = useState<ViolaClient[]>(() => {
    try {
      const saved = localStorage.getItem('viola_clients');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as ViolaClient[];
      }
    } catch {
      // Fall back to the bundled client list if local data is unavailable.
    }
    return [];
  });
  useEffect(() => {
    let cancelled = false;
    fetch('/clients-calendar/workspace/clients').then(response => response.ok ? response.json() : null).then(data => {
      if (!cancelled && Array.isArray(data?.clients)) setClients(data.clients);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const [clientFiles, setClientFiles] = useState<ClientFile[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    try { const saved = localStorage.getItem('viola_calendar_events'); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed.filter(event => event && typeof event.id === 'string' && typeof event.title === 'string'); } } catch {}
    return [];
  });
  useEffect(() => { try { localStorage.setItem('viola_calendar_events', JSON.stringify(calendarEvents)); } catch { console.warn('Calendar changes could not be saved to browser storage.'); } }, [calendarEvents]);
  const [calendarSection, setCalendarSection] = useSessionNavigation<string>('viola_calendar_section', 'calendar', ['calendar', 'spaces', 'production', 'management', 'reports']);
  const [clientBrief, setClientBrief] = useState<ClientBriefData>(INITIAL_CLIENT_BRIEF);
  const [notificationUser, setNotificationUser] = useState<number>();
  const [notifications, setNotifications] = useState<ViolaNotification[]>([]);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const [noticeBanner, setNoticeBanner] = useState<ViolaNotification>();
  useEffect(() => {
    const signedIn = (event: Event) => setNotificationUser((event as CustomEvent<{ id: number }>).detail.id);
    const signedOut = () => {
      setNotificationUser(undefined); setNotifications([]); setUnreadAnnouncements(0);
      setNoticeBanner(undefined); setShowNotificationCenter(false); setNotificationError('');
    };
    window.addEventListener('viola:workspace-user', signedIn);
    window.addEventListener('viola:workspace-signed-out', signedOut);
    return () => {
      window.removeEventListener('viola:workspace-user', signedIn);
      window.removeEventListener('viola:workspace-signed-out', signedOut);
    };
  }, []);
  useEffect(() => {
    if (!notificationUser) return;
    let active = true;
    let pending = false;
    let refreshAgain = false;
    let loadedInbox = false;
    const seen = new Set<string>();
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      if (pending) { refreshAgain = true; return; }
      pending = true;
      try {
        const data = await workspaceRequest('notifications/inbox');
        if (!active || !Array.isArray(data.items)) return;
        const announcements: ViolaNotification[] = data.items.map((item: any) => ({
          id: `announcement-${item.id}`, title: item.title, body: item.body,
          createdAt: item.created_at, readAt: item.read_at, kind: 'system', sound: item.sound,
        }));
        const justArrived = announcements.find(item => !seen.has(item.id) && !item.readAt);
        announcements.forEach(item => seen.add(item.id));
        setNotifications(announcements);
        setUnreadAnnouncements(data.unreadCount ?? announcements.filter(item => !item.readAt).length);
        setNotificationError('');
        if (justArrived) {
          setNoticeBanner(justArrived);
          if (loadedInbox && document.visibilityState === 'visible' && justArrived.sound) {
            playNotificationSound(justArrived.sound);
          }
        }
        loadedInbox = true;
      } catch {
        if (active) setNotificationError('Could not refresh the inbox. We’ll try again.');
      } finally {
        pending = false;
        if (active && refreshAgain) {
          refreshAgain = false;
          void refresh();
        }
      }
    };
    const worker = (event: MessageEvent) => {
      if (event.data?.type === 'viola:open-notifications') setShowNotificationCenter(true);
      if (['viola:open-notifications', 'viola:notification-received'].includes(event.data?.type)) void refresh();
    };
    const url = new URL(window.location.href);
    if (url.searchParams.get('notifications') === '1') {
      setShowNotificationCenter(true);
      url.searchParams.delete('notifications');
      window.history.replaceState(window.history.state, '', url);
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    const enableAudio = () => { void unlockNotificationAudio().catch(() => {}); };
    window.addEventListener('click', enableAudio);
    window.addEventListener('keydown', enableAudio);
    window.addEventListener('focus', refresh);
    window.addEventListener('viola:refresh-notifications', refresh);
    document.addEventListener('visibilitychange', refresh);
    navigator.serviceWorker?.addEventListener('message', worker);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('click', enableAudio);
      window.removeEventListener('keydown', enableAudio);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('viola:refresh-notifications', refresh);
      document.removeEventListener('visibilitychange', refresh);
      navigator.serviceWorker?.removeEventListener('message', worker);
    };
  }, [notificationUser]);
  const [inspirationItems, setInspirationItems] = useState<InspirationItem[]>(INITIAL_INSPIRATION_ITEMS);

  // Overlay states
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [showAssetsModal, setShowAssetsModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showInspirationModal, setShowInspirationModal] = useState(false);
  const [activeInspirationClientId, setActiveInspirationClientId] = useState<string>('pl_restaurant');
  const [showUniversalSearch, setShowUniversalSearch] = useState(false);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);

  // Dark/Light document class synchronization
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Global Keyboard Shortcuts (⌘K / Ctrl+K for Universal Search)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowUniversalSearch((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Derived counts
  const totalUnreadNotifs = unreadAnnouncements;

  // Feed handlers
  const handleToggleFeedLike = (itemId: string) => {
    setFeedItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const isLiked = !item.viewerLiked;
          const currentCount = item.likeCount ?? item.likes ?? 0;
          return {
            ...item,
            viewerLiked: isLiked,
            likeCount: Math.max(0, currentCount + (isLiked ? 1 : -1)),
          };
        }
        return item;
      })
    );
  };

  const handlePublishFeed = (newItem: Omit<FeedItem, 'id' | 'likeCount' | 'commentCount' | 'viewerLiked' | 'comments'>) => {
    const created: FeedItem = {
      ...newItem,
      id: `feed_${Date.now()}`,
      likeCount: 1,
      commentCount: 0,
      viewerLiked: true,
      comments: [],
    };
    setFeedItems([created, ...feedItems]);
  };

  // Tools handlers
  const handleUploadFile = (newFile: ClientFile) => {
    setClientFiles([newFile, ...clientFiles]);
  };

  const handleUploadNewVersion = (fileId: string, note: string) => {
    setClientFiles((prev) =>
      prev.map((f) => {
        if (f.id === fileId) {
          const nextVersion = f.version + 1;
          return {
            ...f,
            version: nextVersion,
            updatedAt: new Date().toISOString(),
            versions: [
              { version: nextVersion, author: CURRENT_USER.displayName, date: 'Just now', note },
              ...(f.versions || [])
            ]
          };
        }
        return f;
      })
    );
  };

  const handleToggleArchiveFile = (fileId: string) => {
    setClientFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, archived: !f.archived } : f))
    );
  };

  const handleAddCalendarEvent = (newEvent: CalendarEvent) => {
    setCalendarEvents(prev => prev.some(event => event.id === newEvent.id) ? prev.map(event => event.id === newEvent.id ? newEvent : event) : [...prev, newEvent]);
  };

  const handleDeleteCalendarEvent = (eventId: string) => {
    setCalendarEvents(calendarEvents.filter((ev) => ev.id !== eventId));
  };

  const handleSaveBrief = (updatedBrief: ClientBriefData) => {
    setClientBrief(updatedBrief);
  };

  // Inspiration Handlers
  const handleOpenInspiration = (clientId?: string) => {
    if (clientId) setActiveInspirationClientId(clientId);
    setShowInspirationModal(true);
  };

  const handleAddInspiration = (newItem: InspirationItem) => {
    setInspirationItems((prev) => [newItem, ...prev]);
  };

  const handleUpdateInspiration = (updatedItem: InspirationItem) => {
    setInspirationItems((prev) =>
      prev.map((item) => (item.id === updatedItem.id ? updatedItem : item))
    );
  };

  const handleDeleteInspiration = (itemId: string) => {
    setInspirationItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleTogglePinInspiration = (itemId: string) => {
    setInspirationItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, isPinned: !item.isPinned } : item
      )
    );
  };

  const handleToggleLikeInspiration = (itemId: string) => {
    setInspirationItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const viewerLiked = !item.viewerLiked;
        const currentLikes = item.likeCount ?? item.likes ?? 0;
        return {
          ...item,
          viewerLiked,
          likeCount: viewerLiked ? currentLikes + 1 : Math.max(0, currentLikes - 1),
        };
      })
    );
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await workspaceRequest('notifications/read-all', {});
      setNoticeBanner(undefined);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
    } catch { setNotificationError('Could not mark notifications as read. Try again.'); }
  };

  const handleSelectNotification = async (notif: ViolaNotification) => {
    if (notif.readAt) return;
    try {
      await workspaceRequest('notifications/read', { id: Number(notif.id.slice('announcement-'.length)) });
      setNoticeBanner(current => current?.id === notif.id ? undefined : current);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
    } catch { setNotificationError('Could not mark this notification as read. Try again.'); }
  };

  // Content viewport render
  const renderTabContent = () => {
    if (activeTab === 'bio-link') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-6521c59ba217">Bio Link</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-3f877764a1e5">Workspace super administrator access</p></div>
      </header>
      <iframe title="Bio Link" src={import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname) ? `${window.location.protocol}//${window.location.hostname}:3006/admin` : '/bio-link/admin'} className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-5f41adf328b3" />
    </div>;
    if (activeTab === 'font-studio') return <Suspense fallback={<DeferredLoading />}><FontStudio onClose={() => setActiveTab('viola')} /></Suspense>;
    if (activeTab === 'monthly-report') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-dfe55b84a6b8">Monthly Report</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-869b471873ca">Shared workspace for signed-in users</p></div>
      </header>
      <iframe title="Monthly Report" src="/monthly-report/" className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-684da74c4ea0" />
    </div>;
    if (activeTab === 'branding-presentation') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-777936f6fb62">Branding Presentation</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-3f877764a1e5">Workspace super administrator access</p></div>
      </header>
      <iframe title="Branding Presentation" src="/branding-presentation/" className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-c1fbc8c2c7e2" />
    </div>;
    if (activeTab === 'google-maps-review') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <h1 className="text-base font-bold" data-ui-copy="copy-c0628c0301ea">Review Google Maps</h1>
        <a href="https://g.page/r/CcstW-vvSOsYEBM/review" target="_blank" rel="noopener noreferrer" className="ml-auto text-sm underline" data-ui-copy="copy-4cfb2d86e488">Open Google Reviews</a>
      </header>
      <iframe title="Review Google Maps" src="/review-google-maps/index.html" className="w-full flex-1 min-h-0 border-0 bg-[var(--ui-color-613950e400,#f5eabe)]" data-ui-title="copy-2ebd1fd4617f" />
    </div>;
    if (activeTab === 'calendar') return <ClientsCalendarIntegration section={calendarSection} />;
    if (activeTab === 'notifications-dashboard') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio dashboard" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold">Notifications</h1><p className="text-xs text-zinc-500">Workspace announcements and delivery history</p></div>
      </header>
      <NotificationsDashboard />
    </div>;
    if (activeTab === 'production') return <ClientsCalendarIntegration section="production" />;
    if (activeTab === 'social-brief') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to workspace" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-bb352c8bdc4b"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-bcb75a363681">Social Media Brief</h1><p className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-685529a91113">Manage client briefs and invitation links</p></div>
      </header>
      <SocialBriefWorkspace />
    </div>;
    if (activeTab === 'logo-brief') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-1c2d6f158c,#121212)]">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-100 dark:bg-[var(--ui-color-3a093f76d3,#2d2118)] text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]"><PenTool size={19} /></span>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-421fb661f819">Logo Branding Brief</h1><p className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-2747bb1cb3b6">Manage client briefs and questionnaire links</p></div>
      </header>
      <iframe title="Logo Branding Brief" src="/logo-brief/login?workspace=1" className="w-full flex-1 min-h-0 border-0 bg-[var(--ui-color-0e3005ddfa,#f8f7f4)]" data-ui-title="copy-fe7df88886ec" />
    </div>;

    if (activeTab === 'feed') {
      return (
        <ClientsCalendarIntegration section="dashboard" />
      );
    }

    if (activeTab === 'ai') return null;

    if (activeTab === 'inspiration') {
      return (
        <div className="flex-1 h-full relative overflow-hidden">
          <ClientInspirationModal
            items={inspirationItems}
            initialClientId={activeInspirationClientId}
            onClose={() => setActiveTab('feed')}
            onAddItem={handleAddInspiration}
            onUpdateItem={handleUpdateInspiration}
            onDeleteItem={handleDeleteInspiration}
            onTogglePin={handleTogglePinInspiration}
            onToggleLike={handleToggleLikeInspiration}
            currentUser={{
              id: CURRENT_USER.id,
              displayName: CURRENT_USER.displayName,
              username: CURRENT_USER.username,
              avatar: CURRENT_USER.avatar,
              role: 'owner',
            }}
            embedded={true}
          />
        </div>
      );
    }

    if (activeTab === 'activity-log' || activeTab === 'telegram-settings' || activeTab === 'users' || activeTab === 'roles' || activeTab === 'calendar-settings') {
      return (
        <div className="flex flex-col flex-1 min-h-0 h-full relative overflow-hidden">
          <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to workspace" className="absolute top-4 left-4 z-10 rounded-xl bg-white/10 px-3 py-2 text-white" data-ui-copy="copy-8dfc1b848ab2" data-ui-aria-label="copy-bb352c8bdc4b">←</button>
          <ClientsCalendarIntegration section={activeTab} />
        </div>
      );
    }

    if (activeTab === 'assets') {
      return (
        <div className="flex flex-col flex-1 min-h-0 h-full relative overflow-hidden">
          <button type="button" onClick={() => setActiveTab('feed')} aria-label="Back to home" className="absolute top-4 left-4 z-10 rounded-xl bg-white/10 px-3 py-2 text-white" data-ui-copy="copy-8dfc1b848ab2" data-ui-aria-label="copy-9909e0232172">←</button>
          <ClientsCalendarIntegration section="clients" />
        </div>
      );
    }

    if (activeTab === 'profile') {
      return (
        <ProfileView
          isDark={isDark}
          onLogout={() => window.postMessage({ type: 'viola:signout' }, window.location.origin)}
          onToggleTheme={handleToggleTheme}
          onSetThemeMode={handleSetThemeMode}
          onOpenBrief={() => setActiveTab('social-brief')}
          onOpenBranding={() => setActiveTab('branding-presentation')}
          onOpenAIAdmin={() => { sessionStorage.setItem('viola_ai_section', 'admin'); setActiveTab('ai'); window.dispatchEvent(new Event('viola:ai-admin')); }}
          onOpenWorkspaceAdmin={section => setActiveTab(section)}
          onOpenReport={() => setActiveTab('monthly-report')}
          onOpenAssets={() => setShowAssetsModal(true)}
          onOpenCalendar={() => setShowCalendarModal(true)}
          onOpenInspiration={() => handleOpenInspiration()}
          onOpenSocial={() => setShowSocialModal(true)}
        />
      );
    }

    return null;
  };

  return (
    <>
      <AppearanceRuntime section={({feed:'dashboard',viola:'workspace','logo-brief':'logo-brief','social-brief':'social-brief','google-maps-review':'reviews','branding-presentation':'branding','monthly-report':'monthly-report','bio-link':'bio-link','font-studio':'font-studio',ai:'ai',assets:'assets',profile:'profile',inspiration:'inspiration',calendar:'calendar',production:'production','activity-log':'activity','telegram-settings':'telegram',users:'users',roles:'roles','calendar-settings':'calendar'} as Record<string,Section>)[activeTab] || 'workspace'} />
    <WorkspaceAuth><ApprovalNotice onReview={() => setActiveTab('users')} />
      <div className={`h-[100dvh] w-full flex flex-col overflow-hidden ${isDark ? 'dark bg-[var(--ui-color-0345b83006,#0A0A0B)]' : 'bg-[var(--ui-color-bd97df11e6,#f8f8f8)]'}`}>
        <ScrollEnhancer />

      {/* Top Bar with brand monogram, breadcrumbs, search, tools, notifications */}
      {!(activeTab === 'calendar' && calendarSection === 'spaces') && <WorkspaceTopBar
        unreadNotifCount={totalUnreadNotifs}
        onOpenSearch={() => setShowUniversalSearch(true)}
        onOpenNotifications={() => setShowNotificationCenter(true)}
      />}

      {/* Dynamic Viewport */}
      <main data-appearance-section={({feed:'dashboard',viola:'workspace','google-maps-review':'reviews','branding-presentation':'branding','activity-log':'activity','telegram-settings':'telegram','calendar-settings':'calendar'} as Record<string,string>)[activeTab] || activeTab} className={`flex-1 min-h-0 overflow-hidden relative flex flex-col ${isDark ? 'bg-[var(--ui-color-0345b83006,#0A0A0B)] text-zinc-100' : 'bg-[var(--ui-color-9a527891ad,#fafafa)] text-zinc-900'} transition-colors`}>
        {renderTabContent()}
        <div className={activeTab === 'viola' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          <ViolaAgencyView
            onOpenSearch={() => setShowUniversalSearch(true)}
            onOpenNotifications={() => setShowNotificationCenter(true)}
            onOpenSocial={() => setShowSocialModal(true)}
            onOpenBioLink={() => setActiveTab('bio-link')}
            unreadNotifCount={totalUnreadNotifs}
            workspaceProps={{ inspirationItems, clientFiles, clientBrief, onOpenInspiration: handleOpenInspiration, onOpenBrief: () => setShowBriefModal(true), onOpenAssets: () => setShowAssetsModal(true) }}
            onOpenUDrive={() => setActiveTab('assets')}
            onOpenActivityLog={() => setActiveTab('activity-log')}
            onOpenTelegram={() => setActiveTab('telegram-settings')}
            onOpenUsers={() => setActiveTab('users')}
            onOpenRoles={() => setActiveTab('roles')}
            onOpenCalendarSettings={() => setActiveTab('calendar-settings')}
            onOpenLogoBrief={() => setActiveTab('logo-brief')}
            onOpenSocialBrief={() => setActiveTab('social-brief')}
            onOpenGoogleMapsReview={() => setActiveTab('google-maps-review')}
            onOpenBrandingPresentation={() => setActiveTab('branding-presentation')}
            onOpenMonthlyReport={() => setActiveTab('monthly-report')}
            onOpenFontStudio={() => setActiveTab('font-studio')}
            onOpenNotificationsDashboard={() => setActiveTab('notifications-dashboard')}
          />
        </div>
        {(aiVisited || activeTab === 'ai') && <div className={activeTab === 'ai' ? 'flex min-h-0 flex-1' : 'hidden'}><ViolaAIIntegration workspaceClients={clients} active={activeTab === 'ai'} /></div>}
      </main>

      {/* Centered Floating Liquid Glassmorphism Capsule Bar (Desktop + Mobile) */}
      <BottomTabBar calendarSection={calendarSection} onCalendarSectionChange={setCalendarSection}
          activeTab={activeTab}
          onTabChange={(tab) => {
            if (tab === 'calendar') setCalendarSection('calendar');
            setActiveTab(tab);
          }}
          isDark={isDark}
      />

      {/* Global Modals & Overlays */}
      {showBriefModal && (
        <ClientBriefModal
          initialData={clientBrief}
          onClose={() => setShowBriefModal(false)}
          onSave={handleSaveBrief}
        />
      )}

      {showAssetsModal && (
        <ClientAssetsModal
          files={clientFiles}
          onClose={() => setShowAssetsModal(false)}
          onUploadFile={handleUploadFile}
          onUploadNewVersion={handleUploadNewVersion}
          onToggleArchive={handleToggleArchiveFile}
        />
      )}

      {showCalendarModal && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-[var(--ui-color-f194555aaa,#131313)] p-3">
          <button className="self-end p-3 text-white" onClick={() => setShowCalendarModal(false)} data-ui-copy="copy-cdf99a5e6ed7">Close Calendar</button>
          <ClientsCalendarIntegration />
        </div>
      )}

      {showUniversalSearch && (
        <UniversalSearchModal
          onClose={() => setShowUniversalSearch(false)}
          files={clientFiles}
          feedItems={feedItems}
          inspirationItems={inspirationItems}
          onOpenBrief={() => setActiveTab('social-brief')}
          onOpenAssets={() => setShowAssetsModal(true)}
          onOpenCalendar={() => { setCalendarSection('calendar'); setActiveTab('calendar'); }}
          onOpenProduction={() => { setCalendarSection('production'); setActiveTab('calendar'); }}
          onOpenInspiration={handleOpenInspiration}
        />
      )}

      {/* Client Inspiration Board Modal */}
      {showInspirationModal && (
        <ClientInspirationModal
          items={inspirationItems}
          initialClientId={activeInspirationClientId}
          onClose={() => setShowInspirationModal(false)}
          onAddItem={handleAddInspiration}
          onUpdateItem={handleUpdateInspiration}
          onDeleteItem={handleDeleteInspiration}
          onTogglePin={handleTogglePinInspiration}
          onToggleLike={handleToggleLikeInspiration}
          currentUser={{
            id: CURRENT_USER.id,
            displayName: CURRENT_USER.displayName,
            username: CURRENT_USER.username,
            avatar: CURRENT_USER.avatar,
            role: 'owner',
          }}
        />
      )}

      {noticeBanner && !showNotificationCenter && (
        <aside role="status" className="fixed top-20 right-3 sm:right-6 z-[1100] w-[min(24rem,calc(100%-1.5rem))] rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-white/15 dark:bg-zinc-900 dark:text-white">
          <div className="flex items-start justify-between gap-3"><strong className="min-w-0 break-words text-sm">{noticeBanner.title}</strong><button type="button" aria-label="Dismiss announcement" onClick={() => setNoticeBanner(undefined)} className="shrink-0 text-zinc-500">×</button></div>
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-xs text-zinc-600 dark:text-zinc-300">{noticeBanner.body}</p>
          <button type="button" className="mt-3 text-xs font-bold underline" onClick={() => { setNoticeBanner(undefined); setShowNotificationCenter(true); }}>Open notifications</button>
        </aside>
      )}
      {showNotificationCenter && (
        <NotificationCenterModal
          notifications={notifications.filter((n) => n.kind !== 'message').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())}
          unreadCount={totalUnreadNotifs}
          error={notificationError}
          onClose={() => setShowNotificationCenter(false)}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onSelectNotification={handleSelectNotification}
        />
      )}

      {showSocialModal && (
        <ViolaSocialModal
          onClose={() => setShowSocialModal(false)}
        />
      )}

    </div>
    </WorkspaceAuth>
    </>
  );
}
