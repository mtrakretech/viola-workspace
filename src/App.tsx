import { ScopedMonthlyReports } from './components/viola/ScopedMonthlyReports';
import { workspaceAccess, type WorkspaceAccount } from './lib/workspace-access';
import ApprovalNotice from './components/calendar/ApprovalNotice';
import { AppearanceRuntime, type Section } from './components/branding/SectionAppearance';
import { ClientsCalendarIntegration } from './components/calendar/ClientsCalendarIntegration';
import { WorkspaceAuth, workspaceRequest } from './components/calendar/WorkspaceAuth';
import React, { lazy, Suspense, useState, useEffect } from 'react';
import { useSwipeBack } from './hooks/useSwipeBack';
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
} from './data/mockData';
import { BottomTabBar } from './components/Navigation';
import { WorkspaceTopBar } from './components/navigation/WorkspaceTopBar';
import { ViolaAgencyView } from './components/viola/ViolaAgencyView';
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
import { UniversalSearchModal } from './components/overlays/UniversalSearchModal';
import { NotificationCenterModal } from './components/overlays/NotificationCenterModal';
import { ViolaSocialModal } from './components/overlays/ViolaSocialModal';
import { ScrollEnhancer } from './components/common/ScrollEnhancer';
import { ArrowLeft, PenTool } from 'lucide-react';

const NotesView = lazy(() => import('./components/viola/NotesView').then(module => ({ default: module.NotesView })));

const ProfileView = lazy(() => import('./components/profile/ProfileView').then(module => ({ default: module.ProfileView })));

const ClientInspirationModal = lazy(() => import('./components/tools/ClientInspirationModal').then(module => ({ default: module.ClientInspirationModal })));
const ViolaAIIntegration = lazy(() => import('./components/ai/ViolaAIIntegration').then(module => ({ default: module.ViolaAIIntegration })));
const FontStudio = lazy(() => import('./components/fonts/FontStudio').then(module => ({ default: module.FontStudio })));

function DeferredLoading({ label = "Loading Font Studio…" }: { label?: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 1000);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? <div role="status" className="flex flex-1 items-center justify-center text-zinc-400" data-ui-copy="copy-ddb1c34e7f46">{label}</div> : null;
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
  const [activeTab, setActiveTab] = useSessionNavigation<TabType>('viola_active_tab', 'feed', ['notes', 'feed', 'viola', 'logo-brief', 'social-brief', 'google-maps-review', 'branding-presentation', 'monthly-report', 'bio-link', 'font-studio', 'ai', 'assets', 'profile', 'inspiration', 'calendar', 'production', 'activity-log', 'telegram-settings', 'users', 'roles', 'calendar-settings', 'notifications-dashboard']);
  const [aiVisited, setAiVisited] = useState(activeTab === 'ai');
  useEffect(() => { if (activeTab === 'ai') setAiVisited(true); }, [activeTab]);
  const isDark = true;
  useEffect(() => { try { localStorage.setItem('viola_theme_mode', 'dark'); } catch {} }, []);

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
  const [account, setAccount] = useState<WorkspaceAccount | null>(null);
  const access = workspaceAccess(account);
  const calendarView = access.canOpenCalendar(calendarSection) ? calendarSection : 'calendar';
  const [sectionResets, setSectionResets] = useState<Partial<Record<TabType, number>>>({});
  const resetSection = (tab: TabType, section = 'calendar') => {
    if (!access.canOpenTab(tab) || (tab === 'calendar' && !access.canOpenCalendar(section))) return;
    try {
      if (tab === 'profile') sessionStorage.removeItem('viola_profile_section');
      if (tab === 'calendar' || tab === 'feed') sessionStorage.removeItem('viola_calendar_current_path');
    } catch { /* The section can still reset without storage. */ }
    if (tab === 'calendar') setCalendarSection(section);
    setActiveTab(tab);
    setSectionResets(previous => ({ ...previous, [tab]: (previous[tab] ?? 0) + 1 }));
  };

  const [notificationUser, setNotificationUser] = useState<number>();
  const [notifications, setNotifications] = useState<ViolaNotification[]>([]);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const [noticeBanner, setNoticeBanner] = useState<ViolaNotification>();
  useEffect(() => {
    const signedIn = (event: Event) => { const user = (event as CustomEvent<WorkspaceAccount>).detail; setAccount(user); setNotificationUser(user.id); };
    const signedOut = () => {
      setAccount(null); setNotificationUser(undefined); setNotifications([]); setUnreadAnnouncements(0);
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
          createdAt: item.created_at, readAt: item.read_at, kind: 'system', sound: item.sound, actionUrl: item.action_url,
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
  type InspirationBoard = { items: InspirationItem[]; categories: { id: string; name: string }[] };
  const [inspirationBoard, setInspirationBoard] = useState<InspirationBoard>({ items: [], categories: [] });
  const [inspirationError, setInspirationError] = useState('');
  const [inspirationReady, setInspirationReady] = useState(false);
  const inspirationQueue = React.useRef(Promise.resolve());
  const savedInspiration = React.useRef<InspirationBoard>({ items: [], categories: [] });
  const inspirationGeneration = React.useRef(0);
  const inspirationItems = inspirationBoard.items;
  useEffect(() => {
    const generation = ++inspirationGeneration.current;
    setInspirationReady(false);
    setInspirationError('');
    setInspirationBoard({ items: [], categories: [] });
    if (!account || access.client) return;
    let mounted = true;
    workspaceRequest('inspiration').then(({ board }) => {
      if (!mounted) return;
      if (generation !== inspirationGeneration.current) return;
      savedInspiration.current = board ?? { items: [], categories: [] };
      setInspirationBoard(savedInspiration.current);
      setInspirationReady(true);
    }).catch(() => { if (mounted) setInspirationError('Could not load the inspiration board.'); });
    return () => { mounted = false; };
  }, [account?.id, access.client]);

  // Overlay states
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [showAssetsModal, setShowAssetsModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showUniversalSearch, setShowUniversalSearch] = useState(false);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  useSwipeBack(frame => {
    const dialog = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], dialog[open], #ai-chat-settings'))
      .filter(element => element.getClientRects().length).at(-1);
    const buttons = (root: ParentNode) => Array.from(root.querySelectorAll<HTMLButtonElement>('[data-workspace-back], button[aria-label^="Back"], button[aria-label^="Close"], button[aria-label^="Exit"]'))
      .find(button => !button.disabled && button.getClientRects().length);
    if (dialog) {
      if (dialog.id === 'ai-chat-settings') document.querySelector<HTMLButtonElement>('[aria-controls="ai-chat-settings"][aria-expanded="true"]')?.click();
      else buttons(dialog)?.click();
      return;
    }
    if (showUniversalSearch) { setShowUniversalSearch(false); return; }
    if (showCalendarModal) { setShowCalendarModal(false); return; }
    if (frame) {
      const back = frame.contentDocument && buttons(frame.contentDocument);
      if (back) { back.click(); return; }
    }
    if (activeTab === 'calendar' && frame) {
      try {
        const pathname = frame.contentWindow?.location.pathname.replace(/\/$/, '');
        const root = '/clients-calendar/' + ({ production: 'production-team', management: 'tasks' }[calendarView] || calendarView);
        if (pathname?.startsWith(root + '/')) { resetSection('calendar', calendarView); return; }
      } catch { /* Return through the workspace for external frames. */ }
    }
    const main = document.querySelector('#root > div > main');
    const back = main && buttons(main);
    if (back) { back.click(); return; }
    if (activeTab === 'calendar' && calendarView !== 'calendar') setCalendarSection('calendar');
    else if (['users', 'roles', 'telegram-settings', 'calendar-settings', 'activity-log'].includes(activeTab)) setActiveTab('profile');
    else if (['font-studio', 'notes', 'logo-brief', 'social-brief', 'branding-presentation', 'monthly-report', 'google-maps-review', 'bio-link', 'assets', 'inspiration', 'notifications-dashboard'].includes(activeTab)) setActiveTab('viola');
    else if (activeTab !== 'feed') setActiveTab('feed');
  });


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

  const handleOpenInspiration = () => setActiveTab('inspiration');
  const saveInspiration = (change: (board: InspirationBoard) => InspirationBoard): Promise<boolean> => {
    if (!inspirationReady || access.client) return Promise.resolve(false);
    const generation = inspirationGeneration.current;
    const request = inspirationQueue.current.then(async () => {
      if (generation !== inspirationGeneration.current) return false;
      setInspirationError('');
      try {
        const board = change(savedInspiration.current);
        const saved = await workspaceRequest('inspiration', board);
        if (generation !== inspirationGeneration.current) return false;
        savedInspiration.current = saved.board;
        setInspirationBoard(saved.board);
        return true;
      } catch (error) {
        if (generation === inspirationGeneration.current) setInspirationError(error instanceof Error ? error.message : 'Could not save the board.');
        return false;
      }
    });
    inspirationQueue.current = request.then(() => {});
    return request;
  };
  const handleAddInspiration = (item: InspirationItem) => saveInspiration(board => ({ ...board, items: [item, ...board.items] }));
  const handleUpdateInspiration = (item: InspirationItem) => saveInspiration(board => ({ ...board, items: board.items.map(current => current.id === item.id ? item : current) }));
  const handleDeleteInspiration = (id: string) => saveInspiration(board => ({ ...board, items: board.items.filter(item => item.id !== id) }));
  const handleTogglePinInspiration = (id: string) => {
    const item = inspirationItems.find(item => item.id === id);
    if (item) handleUpdateInspiration({ ...item, isPinned: !item.isPinned });
  };
  const handleToggleLikeInspiration = (id: string) => {
    const item = inspirationItems.find(item => item.id === id);
    if (item) handleUpdateInspiration({ ...item, viewerLiked: !item.viewerLiked, likeCount: Math.max(0, (item.likeCount ?? item.likes ?? 0) + (item.viewerLiked ? -1 : 1)) });
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await workspaceRequest('notifications/read-all', {});
      setNoticeBanner(undefined);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
    } catch { setNotificationError('Could not mark notifications as read. Try again.'); }
  };

  const handleSelectNotification = async (notif: ViolaNotification) => {
    try {
      if (!notif.readAt) await workspaceRequest('notifications/read', { id: Number(notif.id.slice('announcement-'.length)) });
      setNoticeBanner(current => current?.id === notif.id ? undefined : current);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
      if (notif.actionUrl?.startsWith('/clients-calendar/') && !notif.actionUrl.startsWith('//')) window.location.assign(notif.actionUrl);
    } catch { setNotificationError('Could not mark this notification as read. Try again.'); }
  };

  // Content viewport render
  const renderTabContent = () => {
    if (!account) return null;
    if (!access.canOpenTab(activeTab)) return <div role="status" className="m-auto p-6 text-center">This area is restricted. Ask your admin for access.</div>;
    if (activeTab === 'bio-link') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-6521c59ba217">Bio Link</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-3f877764a1e5">Workspace super administrator access</p></div>
      </header>
      <iframe title="Bio Link" src={import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname) ? `${window.location.protocol}//${window.location.hostname}:3006/admin` : '/bio-link/admin'} className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-5f41adf328b3" />
    </div>;
    if (activeTab === 'font-studio') return <Suspense fallback={<DeferredLoading />}><FontStudio onClose={() => setActiveTab('viola')} /></Suspense>;
    if (activeTab === 'monthly-report') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-dfe55b84a6b8">Monthly Report</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-869b471873ca">Shared workspace for signed-in users</p></div>
      </header>
      {access.admin ? <iframe title="Monthly Report" src="/monthly-report/" className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-684da74c4ea0" /> : <ScopedMonthlyReports canExport={access.can('workspace-reports-export')} />}
    </div>;
    if (activeTab === 'branding-presentation') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-777936f6fb62">Branding Presentation</h1><p className="text-xs text-zinc-500" data-ui-copy="copy-3f877764a1e5">Workspace super administrator access</p></div>
      </header>
      <iframe title="Branding Presentation" src="/branding-presentation/" className="w-full flex-1 min-h-0 border-0 bg-white" data-ui-title="copy-c1fbc8c2c7e2" />
    </div>;
    if (activeTab === 'google-maps-review') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <h1 className="text-base font-bold" data-ui-copy="copy-c0628c0301ea">Review Google Maps</h1>
        <a href="https://g.page/r/CcstW-vvSOsYEBM/review" target="_blank" rel="noopener noreferrer" className="ml-auto text-sm underline" data-ui-copy="copy-4cfb2d86e488">Open Google Reviews</a>
      </header>
      <iframe title="Review Google Maps" src="/review-google-maps/index.html" className="w-full flex-1 min-h-0 border-0 bg-[var(--ui-color-613950e400,#f5eabe)]" data-ui-title="copy-2ebd1fd4617f" />
    </div>;
    if (activeTab === 'calendar') return <ClientsCalendarIntegration key={sectionResets.calendar} section={calendarView} />;
    if (activeTab === 'notifications-dashboard') return <NotificationsDashboard onExit={() => setActiveTab('viola')} />;
    if (activeTab === 'production') return <ClientsCalendarIntegration section="production" />;
    if (activeTab === 'social-brief') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to workspace" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-bb352c8bdc4b"><ArrowLeft size={20} /></button>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-bcb75a363681">Social Media Brief</h1><p className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-685529a91113">Manage client briefs and invitation links</p></div>
      </header>
      <SocialBriefWorkspace />
    </div>;
    if (activeTab === 'logo-brief') return <div className="flex flex-col flex-1 min-h-0">
      <header className="flex items-center gap-3 px-4 sm:px-7 py-4 border-b border-white/10 bg-transparent">
        <button type="button" onClick={() => setActiveTab('viola')} aria-label="Back to studio tools" className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10" data-ui-aria-label="copy-6a6589082770"><ArrowLeft size={20} /></button>
        <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-100 dark:bg-[var(--ui-color-3a093f76d3,#2d2118)] text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)]"><PenTool size={19} /></span>
        <div><h1 className="text-base font-bold" data-ui-copy="copy-421fb661f819">Logo Branding Brief</h1><p className="text-xs text-zinc-500 dark:text-zinc-400" data-ui-copy="copy-2747bb1cb3b6">Manage client briefs and questionnaire links</p></div>
      </header>
      <iframe title="Logo Branding Brief" src="/logo-brief/login?workspace=1" className="w-full flex-1 min-h-0 border-0 bg-[var(--ui-color-0e3005ddfa,#f8f7f4)]" data-ui-title="copy-fe7df88886ec" />
    </div>;

    if (activeTab === 'notes') return <NotesView onClose={() => setActiveTab('viola')} />;

    if (activeTab === 'feed') {
      return (
        <ClientsCalendarIntegration key={sectionResets.feed} section="dashboard" />
      );
    }

    if (activeTab === 'ai') return null;

    if (activeTab === 'inspiration') {
      if (!inspirationReady) return <p role="status" className="p-6">{inspirationError || 'Loading inspiration…'}</p>;
      return (
        <div className="flex-1 h-full relative overflow-hidden">
          <Suspense fallback={<p className="p-6" role="status">Loading inspiration…</p>}><ClientInspirationModal
            items={inspirationItems}
            categories={inspirationBoard.categories}
            error={inspirationError}
            onAddCategory={name => saveInspiration(board => ({ ...board, categories: [...board.categories, { id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), name }] }))}
            onClose={() => setActiveTab('viola')}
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
          /></Suspense>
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
          <button type="button" onClick={event => {
            const frame = event.currentTarget.parentElement?.querySelector('iframe')?.contentWindow;
            const path = frame?.location.pathname;
            if (frame && path && /^\/clients-calendar\/clients\/\d+/.test(path)) {
              frame.location.assign(frame.location.search ? path : '/clients-calendar/clients');
            } else setActiveTab('viola');
          }} aria-label="Back" className="absolute top-4 left-4 z-10 rounded-xl bg-white/10 px-3 py-2 text-white" data-ui-copy="copy-8dfc1b848ab2">←</button>
          <ClientsCalendarIntegration section="clients" />
        </div>
      );
    }

    if (activeTab === 'profile') {
      return (
        <ProfileView
          key={sectionResets.profile}
          onLogout={() => window.postMessage({ type: 'viola:signout' }, window.location.origin)}
          onOpenAIAdmin={() => { sessionStorage.setItem('viola_ai_section', 'admin'); setActiveTab('ai'); window.dispatchEvent(new Event('viola:ai-admin')); }}
          onOpenWorkspaceAdmin={section => setActiveTab(section)}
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
      {!(activeTab === 'notes' || activeTab === 'calendar' && calendarView === 'spaces') && <WorkspaceTopBar
        unreadNotifCount={totalUnreadNotifs}
        onOpenSearch={() => setShowUniversalSearch(true)}
        onOpenNotifications={() => setShowNotificationCenter(true)}
      />}

      {/* Dynamic Viewport */}
      <main data-appearance-section={({feed:'dashboard',viola:'workspace','google-maps-review':'reviews','branding-presentation':'branding','activity-log':'activity','telegram-settings':'telegram','calendar-settings':'calendar'} as Record<string,string>)[activeTab] || activeTab} className={`flex-1 min-h-0 overflow-hidden relative flex flex-col ${isDark ? 'bg-[var(--ui-color-0345b83006,#0A0A0B)] text-zinc-100' : 'bg-[var(--ui-color-9a527891ad,#fafafa)] text-zinc-900'} transition-colors`}>
        <Suspense fallback={<DeferredLoading label="Loading workspace…" />}>{renderTabContent()}</Suspense>
        <div className={activeTab === 'viola' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          <ViolaAgencyView
            key={sectionResets.viola}
            account={account}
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
            onOpenNotes={() => setActiveTab('notes')}
            onOpenNotificationsDashboard={() => setActiveTab('notifications-dashboard')}
          />
        </div>
        {account && (aiVisited || activeTab === 'ai') && <div className={activeTab === 'ai' ? 'flex min-h-0 flex-1' : 'hidden'}><Suspense fallback={<DeferredLoading label="Loading Viola AI…" />}><ViolaAIIntegration resetVersion={sectionResets.ai ?? 0} canUseMemory={access.can('workspace-memory')} canUseDeveloper={access.can('workspace-developer')} workspaceClients={clients} active={activeTab === 'ai'} /></Suspense></div>}
      </main>

      {/* Centered Floating Liquid Glassmorphism Capsule Bar (Desktop + Mobile) */}
      {activeTab !== 'notes' && <BottomTabBar onResetSection={resetSection} calendarSection={calendarView} onCalendarSectionChange={setCalendarSection} canOpenCalendar={access.canOpenCalendar}
          activeTab={activeTab}
          onTabChange={(tab) => {
            if (tab === 'calendar') setCalendarSection('calendar');
            setActiveTab(tab);
          }}
          isDark={isDark}
      />}

      {/* Global Modals & Overlays */}
      {showBriefModal && access.canOpenTab('social-brief') && (
        <ClientBriefModal
          initialData={clientBrief}
          onClose={() => setShowBriefModal(false)}
          onSave={handleSaveBrief}
        />
      )}

      {showAssetsModal && access.admin && (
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
          canOpenProduction={access.canOpenCalendar('production')}
          canOpenBrief={access.canOpenTab('social-brief')}
          onClose={() => setShowUniversalSearch(false)}
          files={clientFiles}
          feedItems={feedItems}
          inspirationItems={inspirationItems}
          onOpenBrief={() => setActiveTab('social-brief')}
          onOpenAssets={() => setActiveTab('assets')}
          onOpenCalendar={() => { setCalendarSection('calendar'); setActiveTab('calendar'); }}
          onOpenProduction={() => { setCalendarSection('production'); setActiveTab('calendar'); }}
          onOpenInspiration={handleOpenInspiration}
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
