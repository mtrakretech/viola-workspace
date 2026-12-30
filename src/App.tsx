import { createPortal } from 'react-dom';
import { lazyNamed } from './lib/lazyComponent';
import { ChristmasSnowOverlay } from './components/ui/ChristmasSnowOverlay';
import { ToolHeader } from './components/common/ToolHeader';
import { GlassButton } from './components/ui/glass-button';
import { WorkspaceFrame } from './components/common/WorkspaceFrame';
import { workspaceAccess, type WorkspaceAccount } from './lib/workspace-access';
import ApprovalNotice from './components/calendar/ApprovalNotice';
import { AppearanceRuntime, type Section } from './components/branding/SectionAppearance';
import { ClientsCalendarIntegration } from './components/calendar/ClientsCalendarIntegration';
import { retryTransient } from './lib/retryTransient';
import { WorkspaceAuth, workspaceRequest } from './components/calendar/WorkspaceAuth';
import React, { Suspense, useState, useEffect, useRef } from 'react';
import { backButton, closeTopWindow, useSwipeBack } from './hooks/useSwipeBack';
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
import { PullRefresh } from './components/PullRefresh';
import { haptic } from './lib/navigationHaptics';
import { onLive, startLive } from './lib/live';
import { clearLiveReminders, onReminderOpened, startLiveReminders } from './lib/liveReminders';
import { WorkspaceTopBar } from './components/navigation/WorkspaceTopBar';
import { ToolBackButton } from './components/common/ToolHeader';
const ScopedMonthlyReports = lazyNamed<React.ComponentProps<typeof import('./components/viola/ScopedMonthlyReports')['ScopedMonthlyReports']>>(() => import('./components/viola/ScopedMonthlyReports'), 'ScopedMonthlyReports');
const ActivityTracker = lazyNamed<React.ComponentProps<typeof import('./components/viola/ActivityTracker')['ActivityTracker']>>(() => import('./components/viola/ActivityTracker'), 'ActivityTracker');
const ContactTeamPanel = lazyNamed<React.ComponentProps<typeof import('./components/overlays/ContactTeamPanel')['ContactTeamPanel']>>(() => import('./components/overlays/ContactTeamPanel'), 'ContactTeamPanel');
const StoryLayer = lazyNamed<React.ComponentProps<typeof import('./components/stories/StoryLayer')['StoryLayer']>>(() => import('./components/stories/StoryLayer'), 'StoryLayer');
const StorySettings = lazyNamed<React.ComponentProps<typeof import('./components/stories/StorySettings')['StorySettings']>>(() => import('./components/stories/StorySettings'), 'StorySettings');
const NotificationsDashboard = lazyNamed<React.ComponentProps<typeof import('./components/overlays/NotificationsDashboard')['NotificationsDashboard']>>(() => import('./components/overlays/NotificationsDashboard'), 'NotificationsDashboard');
const ClientBriefModal = lazyNamed<React.ComponentProps<typeof import('./components/tools/ClientBriefModal')['ClientBriefModal']>>(() => import('./components/tools/ClientBriefModal'), 'ClientBriefModal');
const ClientAssetsModal = lazyNamed<React.ComponentProps<typeof import('./components/tools/ClientAssetsModal')['ClientAssetsModal']>>(() => import('./components/tools/ClientAssetsModal'), 'ClientAssetsModal');
const UniversalSearchModal = lazyNamed<React.ComponentProps<typeof import('./components/overlays/UniversalSearchModal')['UniversalSearchModal']>>(() => import('./components/overlays/UniversalSearchModal'), 'UniversalSearchModal');
const NotificationCenterModal = lazyNamed<React.ComponentProps<typeof import('./components/overlays/NotificationCenterModal')['NotificationCenterModal']>>(() => import('./components/overlays/NotificationCenterModal'), 'NotificationCenterModal');
// Fetch the notification panel once the app is idle, so the first open does not wait for a download.
if (typeof window !== 'undefined') {
  const warm = () => NotificationCenterModal.preload();
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 6000 }); else setTimeout(warm, 4000);
}
const ViolaSocialModal = lazyNamed<React.ComponentProps<typeof import('./components/overlays/ViolaSocialModal')['ViolaSocialModal']>>(() => import('./components/overlays/ViolaSocialModal'), 'ViolaSocialModal');
const ViolaAgencyView = lazyNamed<React.ComponentProps<typeof import('./components/viola/ViolaAgencyView')['ViolaAgencyView']>>(() => import('./components/viola/ViolaAgencyView'), 'ViolaAgencyView', <DeferredLoading />);
const OverTaskModal = lazyNamed<React.ComponentProps<typeof import('./components/viola/ViolaAgencyView')['OverTaskModal']>>(() => import('./components/viola/ViolaAgencyView'), 'OverTaskModal', <DeferredLoading />);
import { WorkspaceActivityHeartbeat } from './components/viola/WorkspaceActivityHeartbeat';
import { playNotificationSound, unlockNotificationAudio } from './notifications/sounds';

// Modals
import { useDeviceAlerts } from './components/overlays/DeviceAlerts';
import { ScrollEnhancer } from './components/common/ScrollEnhancer';
import { PenTool } from 'lucide-react';

import { BackIcon } from './components/common/BackIcon';
const NotesView = lazyNamed<React.ComponentProps<typeof import('./components/viola/NotesView')['NotesView']>>(() => import('./components/viola/NotesView'), 'NotesView', <DeferredLoading />);

const ProfileView = lazyNamed<React.ComponentProps<typeof import('./components/profile/ProfileView')['ProfileView']>>(() => import('./components/profile/ProfileView'), 'ProfileView', <DeferredLoading />);

const ClientInspirationModal = lazyNamed<React.ComponentProps<typeof import('./components/tools/ClientInspirationModal')['ClientInspirationModal']>>(() => import('./components/tools/ClientInspirationModal'), 'ClientInspirationModal', <p className="p-6" role="status">Loading inspiration…</p>);
const ViolaAIIntegration = lazyNamed<React.ComponentProps<typeof import('./components/ai/ViolaAIIntegration')['ViolaAIIntegration']>>(() => import('./components/ai/ViolaAIIntegration'), 'ViolaAIIntegration', <DeferredLoading label="Loading Viola AI…" />);
const FontStudio = lazyNamed<React.ComponentProps<typeof import('./components/fonts/FontStudio')['FontStudio']>>(() => import('./components/fonts/FontStudio'), 'FontStudio', <DeferredLoading />);

function DeferredLoading({ label = "Loading workspace…" }: { label?: string }) {
  return <div role="status" className="workspace-page-canvas flex flex-1 items-center justify-center text-zinc-400" data-ui-copy="copy-ddb1c34e7f46">{label}</div>;
}

function SocialBriefWorkspace({ superAdmin, clientAccount }: { superAdmin: boolean; clientAccount: boolean }) {
  const [view, setView] = useState<'questionnaire' | 'dashboard'>(superAdmin || clientAccount ? 'questionnaire' : 'dashboard');
  const [dashboardOpened, setDashboardOpened] = useState(!superAdmin && !clientAccount);
  return <div className="social-brief-workspace flex flex-col flex-1 min-h-0 bg-[#080b0e]">
    {superAdmin && <nav aria-label="Social brief views" className="social-brief-switch"><button type="button" aria-pressed={view === 'questionnaire'} onClick={() => setView('questionnaire')}>Questionnaire</button><button type="button" aria-pressed={view === 'dashboard'} onClick={() => { setDashboardOpened(true); setView('dashboard'); }}>Designer dashboard</button></nav>}
    {(superAdmin || clientAccount) && <WorkspaceFrame title="Social media questionnaire" src={clientAccount ? "/clients-calendar/social-brief/workspace/questionnaire" : "/clients-calendar/social-brief/admin/questionnaire"} className={view === 'questionnaire' ? 'w-full flex-1 min-h-0 border-0' : 'hidden'} />}
    {dashboardOpened && <WorkspaceFrame title="Social brief designer dashboard" src={superAdmin ? '/clients-calendar/social-brief/admin/submissions' : '/clients-calendar/social-brief/workspace/submissions'} className={view === 'dashboard' ? 'w-full flex-1 min-h-0 border-0' : 'hidden'} />}
  </div>;
}

export default function App() {
  const [taskEditorOpen, setTaskEditorOpen] = useState(false);
  const [daySheetOpen, setDaySheetOpen] = useState(false);
  const [extraTaskOpen, setExtraTaskOpen] = useState(false);
  const [extraTaskDate, setExtraTaskDate] = useState<string>();
  const [storyRequest, setStoryRequest] = useState<React.ComponentProps<typeof StoryLayer>['request'] | null>(null);
  const [reminderCount, setReminderCount] = useState(0);
  const remindersWanted = useRef(0);
  const showReminders = (id?: number) => {
    haptic();
    setActiveTab('feed');
    window.clearInterval(remindersWanted.current);
    // Home may still be hidden or loading: ask until it answers.
    let tries = 0;
    const ask = () => {
      if (++tries > 60) window.clearInterval(remindersWanted.current);
      document.querySelectorAll('iframe').forEach(frame => {
        try { if (frame.contentWindow?.location.pathname === '/clients-calendar/dashboard') frame.contentWindow.postMessage({ type: 'viola:show-reminders', id }, window.location.origin); } catch { /* Another origin. */ }
      });
    };
    remindersWanted.current = window.setInterval(ask, 250);
    if (activeTab === 'feed') ask();
  };
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const frame = Array.from(document.querySelectorAll('iframe')).find(frame => frame.contentWindow === event.source);
      // Home can answer while the welcome screen still covers it.
      if (frame && event.data?.type === 'viola:story-feed' && event.data.feed) { StoryLayer.preload(); void import('./components/stories/storyMedia').then(({ warmStories }) => warmStories(event.data.feed)).catch(() => {}); }
      if (frame && event.data?.type === 'viola:reminders') setReminderCount(Number(event.data.count) || 0);
      if (frame && event.data?.type === 'viola:reminders-shown') window.clearInterval(remindersWanted.current);
      if (!frame || frame.closest('[inert]') || !frame.getClientRects().length) return;
      if (event.data?.type === 'viola:task-editor') setTaskEditorOpen(Boolean(event.data.open));
      if (event.data?.type === 'viola:day-sheet') setDaySheetOpen(Boolean(event.data.open));
      if ((event.data?.type === 'viola:story-open' || event.data?.type === 'viola:story-add') && event.data.feed) {
        setStoryRequest({ mode: event.data.type === 'viola:story-add' ? 'add' : 'view', feed: event.data.feed, person: event.data.person, box: event.data.box, frame: event.source as Window, key: Date.now() });
      }
      if (event.data?.type === 'viola:haptic') haptic(event.data.kind === 'success' ? 'success' : 'light');
      if (event.data?.type === 'viola:extra-task') { setExtraTaskDate(event.data.date); setExtraTaskOpen(true); }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  const [activeTab, setActiveTab] = useSessionNavigation<TabType>('viola_active_tab', 'feed', ['notes', 'feed', 'viola', 'logo-brief', 'social-brief', 'google-maps-review', 'branding-presentation', 'monthly-report', 'bio-link', 'font-studio', 'ai', 'assets', 'profile', 'inspiration', 'calendar', 'production', 'activity-log', 'telegram-settings', 'users', 'roles', 'calendar-settings', 'notifications-dashboard', 'story-settings']);
  const [visitedCalendarTabs, setVisitedCalendarTabs] = useState<string[]>([]);
  useEffect(() => {
    if (activeTab === 'feed' || activeTab === 'calendar') {
      setVisitedCalendarTabs(tabs => tabs.includes(activeTab) ? tabs : [...tabs, activeTab]);
    }
  }, [activeTab]);
  const [announcementsReturn, setAnnouncementsReturn] = useSessionNavigation<TabType>('viola_announcements_return', 'viola', ['viola', 'profile']);
  const [toolsVisited, setToolsVisited] = useState(activeTab === 'viola');
  useEffect(() => { if (activeTab === 'viola') setToolsVisited(true); }, [activeTab]);
  const openedLaunchDestination = useRef(false);
  const [notificationDestination, setNotificationDestination] = useState<{ tab: TabType; url: string } | null>(null);
  const [notificationTool, setNotificationTool] = useState<{ id: string } | null>(null);
  useEffect(() => {
    setNotificationDestination(current => current && current.tab !== activeTab ? null : current);
    if (activeTab !== 'viola') setNotificationTool(null);
    setTaskEditorOpen(false);
    setDaySheetOpen(false);
    setExtraTaskOpen(false);
  }, [activeTab, notificationDestination?.url]);
  const [storyNote, setStoryNote] = useState('');
  useEffect(() => { if (!storyNote) return; const timer = window.setTimeout(() => setStoryNote(''), 4500); return () => window.clearTimeout(timer); }, [storyNote]);
  const openStory = async (id: number) => {
    // Behind the welcome screen a story would play unseen.
    while (document.querySelector('.viola-intro')) await new Promise(resolve => setTimeout(resolve, 200));
    try {
      const { stories: feed } = await workspaceRequest('stories');
      const person = feed?.people.find((item: { stories: { id: number }[] }) => item.stories.some(story => story.id === id));
      if (!person) { setStoryNote('This story is no longer available.'); return; }
      const home = Array.from(document.querySelectorAll('iframe')).find(frame => { try { return frame.contentWindow?.location.pathname === '/clients-calendar/dashboard'; } catch { return false; } });
      setStoryRequest({ mode: 'view', feed, person: person.id, story: id, frame: home?.contentWindow ?? window, key: Date.now() });
    } catch { setStoryNote('The story could not be opened. Check your connection and try again.'); }
  };
  const openNotificationDestination = (value?: string) => {
    if (typeof value !== 'string' || !value) return false;
    let url: URL;
    try { url = new URL(value, window.location.origin); } catch { return false; }
    if (url.origin !== window.location.origin) return false;
    if (url.pathname === '/' && url.searchParams.has('destination')) {
      try { url = new URL(url.searchParams.get('destination')!, window.location.origin); } catch { return false; }
      if (url.origin !== window.location.origin) return false;
    }
    if (url.pathname === '/' && url.searchParams.get('approvals') === '1') {
      url = new URL('/clients-calendar/users?approvals=1', window.location.origin);
    }
    if (url.pathname === '/' && url.searchParams.has('story')) {
      setActiveTab('feed'); setShowNotificationCenter(false);
      void openStory(Number(url.searchParams.get('story')));
      return true;
    }
    if (url.pathname === '/' && url.searchParams.has('support')) {
      setSupportThread(url.searchParams.get('support'));
      setContactReturn(activeTab === 'support' ? 'feed' : activeTab);
      setActiveTab('support');
      setShowNotificationCenter(false);
      return true;
    }
    if (url.pathname === '/' && url.searchParams.has('tool')) {
      const tool=url.searchParams.get('tool')!;
      if (tool==='logo-branding-brief') setActiveTab('logo-brief');
      else if(tool==='inspiration') setActiveTab('inspiration');
      else if (tool === 'stories') setActiveTab('feed');
      else if (['feedback', 'attendance-requests', 'password-manager'].includes(tool)) {
        setActiveTab('viola');
        setNotificationTool({ id: tool });
      } else return false;
      setShowNotificationCenter(false); return true;
    }
    if (!url.pathname.startsWith('/clients-calendar/')) return false;
    const section = url.pathname.slice('/clients-calendar/'.length).split('/')[0];
    const tab: TabType = ({ users: 'users', roles: 'roles', dashboard: 'feed', clients: 'assets', 'production-team': 'calendar', reports: 'calendar' } as Record<string, TabType>)[section] || 'calendar';
    if (section === 'production-team') setCalendarSection('production');
    if (section === 'reports') setCalendarSection('reports');
    if (section === 'calendar') setCalendarSection('calendar');
    url.searchParams.set('workspace_embed', '1');
    setNotificationDestination({ tab, url: url.pathname + url.search + url.hash });
    setActiveTab(tab);
    setShowNotificationCenter(false);
    return true;
  };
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
  const [clientFiles, setClientFiles] = useState<ClientFile[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    try { const saved = localStorage.getItem('viola_calendar_events'); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed.filter(event => event && typeof event.id === 'string' && typeof event.title === 'string'); } } catch {}
    return [];
  });
  useEffect(() => { try { localStorage.setItem('viola_calendar_events', JSON.stringify(calendarEvents)); } catch { console.warn('Calendar changes could not be saved to browser storage.'); } }, [calendarEvents]);
  const [calendarSection, setCalendarSection] = useSessionNavigation<string>('viola_calendar_section', 'calendar', ['calendar', 'spaces', 'production', 'reports']);
  const [clientBrief, setClientBrief] = useState<ClientBriefData>(INITIAL_CLIENT_BRIEF);
  const [account, setAccount] = useState<WorkspaceAccount | null>(null);
  const showRemindersNow = useRef(showReminders);
  showRemindersNow.current = showReminders;
  useEffect(() => account?.id ? startLiveReminders() : undefined, [account?.id]);
  useEffect(() => account?.id ? onReminderOpened(async reminder => {
    // Behind the welcome screen nobody would see which one it is.
    while (document.querySelector('.viola-intro')) await new Promise(resolve => setTimeout(resolve, 200));
    setShowNotificationCenter(false);
    showRemindersNow.current(reminder.startsWith('r') ? Number(reminder.slice(1)) : undefined);
  }) : undefined, [account?.id]);
  useEffect(() => {
    if (!account?.id) return;
    let cancelled = false;
    const load = () => workspaceRequest('clients').then(data => {
      if (!cancelled && Array.isArray(data?.clients)) setClients(data.clients);
    }).catch(() => {});
    void load();
    const stopLive = startLive();
    const stopClients = onLive(['clients'], load);
    return () => { cancelled = true; stopLive(); stopClients(); };
  }, [account?.id]);
  useEffect(() => {
    if (!account) return;
    const url = new URL(window.location.href);
    let destination = url.searchParams.get('destination') || (url.searchParams.has('support') ? '/?support=' + encodeURIComponent(url.searchParams.get('support')!) : url.searchParams.get('approvals') === '1' ? '/?approvals=1' : url.searchParams.has('story') ? '/?story=' + encodeURIComponent(url.searchParams.get('story')!) : url.searchParams.has('tool') ? '/?tool='+encodeURIComponent(url.searchParams.get('tool')!) : undefined);
    if (destination && url.hash && !destination.includes('#')) destination += url.hash;
    if (destination) {
      openedLaunchDestination.current = openNotificationDestination(destination);
      if (!openedLaunchDestination.current) setShowNotificationCenter(true);
      url.hash = '';
      url.searchParams.delete('destination');
      url.searchParams.delete('approvals');
      url.searchParams.delete('support');
      url.searchParams.delete('story');
      url.searchParams.delete('tool');
      window.history.replaceState(window.history.state, '', url);
    }
    const receive = (event: MessageEvent) => {
      if (event.source === navigator.serviceWorker?.controller && event.data?.type === 'viola:notification-destination') openNotificationDestination(event.data.url);
    };
    navigator.serviceWorker?.addEventListener('message', receive);
    return () => navigator.serviceWorker?.removeEventListener('message', receive);
  }, [account?.id]);
  const access = workspaceAccess(account);
  const adminToolBlocked = Boolean(account && ['branding-presentation', 'font-studio', 'bio-link'].includes(activeTab) && !access.canOpenTab(activeTab));
  useEffect(() => {
    if (adminToolBlocked) setActiveTab('viola');
  }, [adminToolBlocked, setActiveTab]);
  useEffect(() => {
    if (!account || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const warm = () => {
      if (document.visibilityState !== 'visible') return;
      ProfileView.preload(); ViolaAgencyView.preload(); UniversalSearchModal.preload(); NotesView.preload();
    };
    const timer = window.setTimeout(warm, 2000);
    return () => window.clearTimeout(timer);
  }, [account?.id]);
  const calendarView = access.canOpenCalendar(calendarSection) ? calendarSection : 'calendar';
  const [sectionResets, setSectionResets] = useState<Partial<Record<TabType, number>>>({});
  const resetSection = (tab: TabType, section = 'calendar') => {
    setNotificationDestination(null);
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
  const deviceAlerts = useDeviceAlerts(notificationUser);
  // This computer's own alert already sounds, so the page stays quiet.
  const deviceSounds = useRef(false);
  deviceSounds.current = deviceAlerts.enabled;

  const [closedDeviceWarning, setClosedDeviceWarning] = useState<number>();
  // Local development: no push service is set up and the service worker can't register,
  // so this prompt would appear on every load. Production behaviour is unchanged.
  const localDevelopment = import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const showDeviceSetup = !localDevelopment && closedDeviceWarning !== notificationUser && notificationUser !== undefined && !deviceAlerts.busy && deviceAlerts.permission !== 'granted' && !deviceAlerts.enabled
    && Boolean(deviceAlerts.needsInstall || deviceAlerts.supported);
  const [notifications, setNotifications] = useState<ViolaNotification[]>([]);
  const shownNotifications = useRef(notifications);
  shownNotifications.current = notifications;
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const [noticeBanner, setNoticeBanner] = useState<ViolaNotification>();
  useEffect(() => {
    const signedIn = (event: Event) => { const user = (event as CustomEvent<WorkspaceAccount>).detail; setAccount(user); setNotificationUser(user.id); };
    const signedOut = () => {
      clearLiveReminders();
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
    let inboxVersion = '';
    let inboxItems: ViolaNotification[] | undefined;
    const seen = new Set<string>();
    const refresh = async () => {
      if (document.visibilityState !== 'visible') return;
      if (pending) { refreshAgain = true; return; }
      pending = true;
      try {
        // Only claim a version while the list on screen is exactly what the server sent.
        const known = inboxVersion && shownNotifications.current === inboxItems ? `?version=${inboxVersion}` : '';
        const data = await workspaceRequest(`notifications/inbox${known}`);
        if (!active) return;
        if (data.unchanged) { setNotificationError(''); return; }
        if (!Array.isArray(data.items)) return;
        const announcements: ViolaNotification[] = data.items.map((item: any) => ({
          id: `announcement-${item.id}`, title: item.title, body: item.body,
          clientLogoUrl: item.client_logo_url, isReminder: Boolean(item.is_reminder),
          createdAt: item.created_at, readAt: item.read_at, kind: 'system', sound: item.sound, actionUrl: item.action_url,
        }));
        const justArrived = announcements.find(item => !seen.has(item.id) && !item.readAt);
        announcements.forEach(item => seen.add(item.id));
        inboxVersion = typeof data.version === 'string' ? data.version : '';
        // Keep the same array when nothing changed so a poll does not re-render the app.
        const shown = shownNotifications.current;
        inboxItems = JSON.stringify(shown) === JSON.stringify(announcements) ? shown : announcements;
        setNotifications(inboxItems);
        setUnreadAnnouncements(data.unreadCount ?? announcements.filter(item => !item.readAt).length);
        setNotificationError('');
        if (justArrived) {
          setNoticeBanner(justArrived);
          if (loadedInbox && document.visibilityState === 'visible' && justArrived.sound && !deviceSounds.current) {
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
    const timer = window.setInterval(refresh, 45000);
    const stopLive = onLive(['inbox'], refresh);
    const enableAudio = () => { void unlockNotificationAudio().catch(() => {}); };
    window.addEventListener('click', enableAudio);
    window.addEventListener('keydown', enableAudio);
    window.addEventListener('focus', refresh);
    window.addEventListener('viola:refresh-notifications', refresh);
    document.addEventListener('visibilitychange', refresh);
    navigator.serviceWorker?.addEventListener('message', worker);
    return () => {
      active = false;
      stopLive();
      window.clearInterval(timer);
      window.removeEventListener('click', enableAudio);
      window.removeEventListener('keydown', enableAudio);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('viola:refresh-notifications', refresh);
      document.removeEventListener('visibilitychange', refresh);
      navigator.serviceWorker?.removeEventListener('message', worker);
    };
  }, [notificationUser]);
  type InspirationBoard = { revision?: number; items: InspirationItem[]; categories: { id: string; name: string }[] };
  const teamInspiration = access.admin || (!access.client && Boolean(account?.roles.includes('viola-staff')));
  const [inspirationBoard, setInspirationBoard] = useState<InspirationBoard>({ items: [], categories: [] });
  const [inspirationError, setInspirationError] = useState('');
  const [inspirationReady, setInspirationReady] = useState(false);
  const inspirationQueue = React.useRef(Promise.resolve());
  const savedInspiration = React.useRef<InspirationBoard>({ items: [], categories: [] });
  const inspirationGeneration = React.useRef(0);
  const inspirationItems = inspirationBoard.items;
  useEffect(() => {
    ++inspirationGeneration.current;
    setInspirationReady(false);
    setInspirationError('');
    setInspirationBoard({ items: [], categories: [] });
  }, [account?.id, teamInspiration]);
  useEffect(() => {
    const generation = ++inspirationGeneration.current;
    if (!account || !access.can('workspace-inspiration') || activeTab !== 'inspiration') return;
    setInspirationError('');
    let mounted = true;
    workspaceRequest(teamInspiration ? 'inspiration?team=1' : 'inspiration').then(({ board }) => {
      if (!mounted) return;
      if (generation !== inspirationGeneration.current) return;
      savedInspiration.current = board ?? { items: [], categories: [] };
      setInspirationBoard(savedInspiration.current);
      setInspirationReady(true);
    }).catch(() => { if (mounted) setInspirationError('Could not load the inspiration board.'); });
    // A teammate's change: taken over only while nothing of mine is being saved.
    const stopLive = onLive(['inspiration'], () => {
      const queue = inspirationQueue.current; const saved = savedInspiration.current;
      void queue.then(() => workspaceRequest(teamInspiration ? 'inspiration?team=1' : 'inspiration')).then(({ board }) => {
        if (!mounted || generation !== inspirationGeneration.current || queue !== inspirationQueue.current || saved !== savedInspiration.current || !board) return;
        savedInspiration.current = board; setInspirationBoard(board);
      }).catch(() => {});
    });
    return () => { mounted = false; stopLive(); };
  }, [account?.id, teamInspiration, activeTab === 'inspiration']);

  // Overlay states
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [showAssetsModal, setShowAssetsModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showUniversalSearch, setShowUniversalSearch] = useState(false);
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [contactReturn, setContactReturn] = useState<TabType>('feed');
  const [supportThread, setSupportThread] = useState<string | null>(null);
  const [trackerReturn, setTrackerReturn] = useState<TabType>('profile');
  const openTracker = () => { setTrackerReturn(activeTab); setActiveTab('screen-time'); };
  const closeSearch = () => { setShowUniversalSearch(false); setHeaderSearchQuery(''); };
  const focusedPage = activeTab === 'support' || activeTab === 'screen-time' || (activeTab === 'calendar' && calendarView === 'spaces');
  useEffect(() => {
    closeSearch();
  }, [focusedPage, activeTab]);
  const [showSocialModal, setShowSocialModal] = useState(false);
  useSwipeBack(frame => {
    if (closeTopWindow(document)) return true;
    if (showUniversalSearch) { closeSearch(); return true; }
    if (showCalendarModal) { setShowCalendarModal(false); return true; }
    if (frame) {
      try {
        const page = frame.contentDocument;
        if (page && closeTopWindow(page)) return true;
        const back = page && backButton(page);
        if (back) { back.click(); return true; }
        // A page that was opened from Home, inside Home's own frame.
        if (activeTab === 'feed' && page && frame.contentWindow?.location.pathname.startsWith('/clients-calendar/') && !/^\/clients-calendar\/(dashboard\/?)?$/.test(frame.contentWindow.location.pathname)) { resetSection('feed'); return true; }
      } catch { /* Return through the workspace for external frames. */ }
    }
    if (activeTab === 'calendar' && frame) {
      try {
        const pathname = frame.contentWindow?.location.pathname.replace(/\/$/, '');
        const root = '/clients-calendar/' + ({ production: 'production-team' }[calendarView] || calendarView);
        if (pathname?.startsWith(root + '/')) { resetSection('calendar', calendarView); return true; }
      } catch { /* Return through the workspace for external frames. */ }
    }
    const main = document.querySelector('main[data-appearance-section]');
    const back = main && backButton(main);
    if (back) { back.click(); return true; }
    // A tool that is still loading has no button yet.
    if (activeTab === 'viola' && !main?.querySelector('.workspace-tools-content:not([inert])')) { resetSection('viola'); return true; }
    if (activeTab === 'calendar' && calendarView !== 'calendar') setCalendarSection('calendar');
    else if (['users', 'roles', 'telegram-settings', 'calendar-settings', 'activity-log', 'story-settings'].includes(activeTab)) setActiveTab('profile');
    else if (activeTab === 'notifications-dashboard') setActiveTab(announcementsReturn);
    else if (['font-studio', 'notes', 'logo-brief', 'social-brief', 'branding-presentation', 'monthly-report', 'google-maps-review', 'bio-link', 'assets', 'inspiration', 'notifications-dashboard'].includes(activeTab)) setActiveTab('viola');
    else if (activeTab !== 'feed') setActiveTab('feed');
    else return false;
    return true;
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
    if (!inspirationReady || !access.can('workspace-inspiration')) return Promise.resolve(false);
    const generation = inspirationGeneration.current;
    const request = inspirationQueue.current.then(async () => {
      if (generation !== inspirationGeneration.current) return false;
      setInspirationError('');
      try {
        const path = teamInspiration ? 'inspiration?team=1' : 'inspiration';
        const submit = () => retryTransient(() => workspaceRequest(path, change(savedInspiration.current)), 3);
        let saved;
        try { saved = await submit(); }
        catch (error) {
          if ((error as { status?: number }).status !== 409) throw error;
          // A teammate saved first. Take their latest board, apply this change on top of it, and save once more.
          const latest = await workspaceRequest(path);
          savedInspiration.current = latest.board ?? { items: [], categories: [] };
          saved = await submit();
        }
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
      const readAt = new Date().toISOString();
      setNotifications(current => current.map(item => ({ ...item, readAt: item.readAt || readAt })));
      setUnreadAnnouncements(0);
      setNotificationError('');
      setNoticeBanner(undefined);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
    } catch { setNotificationError('Could not mark notifications as read. Try again.'); }
  };

  const handleSelectNotification = async (notif: ViolaNotification) => {
    openNotificationDestination(notif.actionUrl);
    try {
      if (!notif.readAt) {
        await workspaceRequest('notifications/read', { id: Number(notif.id.slice('announcement-'.length)) });
        setNotifications(current => current.map(item => item.id === notif.id ? { ...item, readAt: new Date().toISOString() } : item));
        setUnreadAnnouncements(count => Math.max(0, count - 1));
      }
      setNoticeBanner(current => current?.id === notif.id ? undefined : current);
      window.dispatchEvent(new Event('viola:refresh-notifications'));
      setNotificationError('');
    } catch { setNotificationError('Could not mark this notification as read. Try again.'); }
  };

  // Content viewport render
  const renderTabContent = () => {
    if (!account || adminToolBlocked) return null;
    if (!access.canOpenTab(activeTab)) return <div role="status" className="m-auto p-6 text-center">This area is restricted. Ask your admin for access.</div>;
    if (notificationDestination?.tab === activeTab) return <WorkspaceFrame
      title={activeTab === 'assets' ? 'Client Assets' : 'Notification destination'}
      onBack={activeTab === 'assets' ? () => { setNotificationDestination(null); setActiveTab('viola'); } : undefined}
      src={notificationDestination.url} className="h-full min-h-0 w-full flex-1 border-0" />;

    if (activeTab === 'bio-link') return <div className="flex flex-col flex-1 min-h-0">
      <WorkspaceFrame onBack={() => setActiveTab("viola")} title="Bio Link" src={import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname) ? `${window.location.protocol}//${window.location.hostname}:3006/admin` : '/bio-link/admin'} className="w-full flex-1 min-h-0 border-0 bg-[#080808]" data-ui-title="copy-5f41adf328b3" />
    </div>;
    if (activeTab === 'font-studio') return <Suspense fallback={<DeferredLoading />}><FontStudio onClose={() => setActiveTab('viola')} /></Suspense>;
    if (activeTab === 'monthly-report') return <div className="flex flex-col flex-1 min-h-0">
      {access.admin ? <WorkspaceFrame title="Monthly Report" onBack={() => setActiveTab('viola')} src="/monthly-report/" className="w-full flex-1 min-h-0 border-0 bg-[#080808]" data-ui-title="copy-684da74c4ea0" /> : <ScopedMonthlyReports clientAccount={access.client} canExport={access.can('workspace-reports-export')} onBack={() => setActiveTab('viola')} />}
    </div>;
    if (activeTab === 'branding-presentation') return <div className="branding-presentation-workspace flex flex-col flex-1 min-h-0 bg-[#080b0e]">
      <WorkspaceFrame onBack={() => setActiveTab("viola")} title="Branding Presentation" src="/branding-presentation/" className="w-full flex-1 min-h-0 border-0 bg-[#080b0e]" data-ui-title="copy-c1fbc8c2c7e2" />
    </div>;
    if (activeTab === 'google-maps-review') return <div className="flex flex-col flex-1 min-h-0">
      <WorkspaceFrame onBack={() => setActiveTab("viola")} title="Review Google Maps" src="/review-google-maps/index.html" className="w-full flex-1 min-h-0 border-0 bg-[var(--ui-color-613950e400,#f5eabe)]" data-ui-title="copy-2ebd1fd4617f" />
    </div>;
    if (activeTab === 'calendar') return null;
    if (activeTab === 'notifications-dashboard') return <NotificationsDashboard onExit={() => setActiveTab(announcementsReturn)} />;
    if (activeTab === 'story-settings') return <StorySettings onExit={() => setActiveTab('profile')} />;
    if (activeTab === 'production') return <ClientsCalendarIntegration section="production" />;
    if (activeTab === 'social-brief') return <div className="flex flex-col flex-1 min-h-0">
      <SocialBriefWorkspace superAdmin={access.admin} clientAccount={access.client} />
    </div>;
    if (activeTab === 'logo-brief') return <div className="flex flex-col flex-1 min-h-0">
      <WorkspaceFrame key={account?.id} title="Logo Branding Brief" src="/logo-brief/login?workspace=1" className="w-full flex-1 min-h-0 border-0 bg-transparent" data-ui-title="copy-fe7df88886ec" />
    </div>;

    if (activeTab === 'notes') return <NotesView onClose={() => setActiveTab('viola')} />;

    if (activeTab === 'feed') {
      return null;
    }

    if (activeTab === 'ai') return null;

    if (activeTab === 'inspiration') {
      if (!inspirationReady) return <p role="status" className="p-6">{inspirationError || 'Loading inspiration…'}</p>;
      return (
        <div className="flex-1 h-full relative overflow-hidden">
          <Suspense fallback={<p className="p-6" role="status">Loading inspiration…</p>}><ClientInspirationModal
            items={inspirationItems}
            teamBoard={teamInspiration}
            categories={inspirationBoard.categories}
            error={inspirationError}
            onAddCategory={name => saveInspiration(board => ({ ...board, categories: [...board.categories, { id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), name }] }))}
            onRenameCategory={access.admin ? (id, name) => saveInspiration(board => ({
              ...board,
              categories: board.categories.map(category => category.id === id ? { ...category, name } : category),
              items: board.items.map(item => item.clientId === id ? { ...item, category: name, industryName: name } : item),
            })) : undefined}
            onDeleteCategory={access.admin ? id => saveInspiration(board => ({ ...board, categories: board.categories.filter(category => category.id !== id), items: board.items.filter(item => item.clientId !== id) })) : undefined}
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
          <ClientsCalendarIntegration section={activeTab} toolTitle={{users:"Users",roles:"Roles","activity-log":"Activity Log","telegram-settings":"Telegram","calendar-settings":"Calendar Settings"}[activeTab]} onBack={() => setActiveTab("profile")} />
        </div>
      );
    }

    if (activeTab === 'assets') {
      return (
        <div className="flex flex-col flex-1 min-h-0 h-full relative overflow-hidden">
          <ClientsCalendarIntegration section="clients" toolTitle="Client Assets" onBack={() => setActiveTab("viola")} />
        </div>
      );
    }

    if (activeTab === 'profile') {
      return (
        <ProfileView
          key={sectionResets.profile} deviceAlerts={deviceAlerts}
          onLogout={() => window.postMessage({ type: 'viola:signout' }, window.location.origin)}
          onOpenAIAdmin={() => { sessionStorage.setItem('viola_ai_section', 'admin'); setActiveTab('ai'); window.dispatchEvent(new Event('viola:ai-admin')); }}
          onOpenScreenTime={openTracker}
          onOpenWorkspaceAdmin={section => { if (section === 'notifications-dashboard') setAnnouncementsReturn('profile'); setActiveTab(section); }}
        />
      );
    }

    return null;
  };

  return (
    <>
      <AppearanceRuntime section={({feed:'dashboard',viola:'workspace','logo-brief':'logo-brief','social-brief':'social-brief','google-maps-review':'reviews','branding-presentation':'branding','monthly-report':'monthly-report','bio-link':'bio-link','font-studio':'font-studio',ai:'ai',assets:'assets',profile:'profile',inspiration:'inspiration',calendar:'calendar',production:'production','activity-log':'activity','telegram-settings':'telegram',users:'users',roles:'roles','calendar-settings':'calendar'} as Record<string,Section>)[activeTab] || 'workspace'} />
    <WorkspaceAuth onEnterDashboard={() => {
      const params = new URLSearchParams(window.location.search);
      if (!openedLaunchDestination.current && !['destination', 'approvals', 'support', 'tool'].some(key => params.has(key))) setActiveTab('feed');
    }}><WorkspaceActivityHeartbeat account={account} />
      <div className="workspace-app-canvas dark h-[100dvh] w-full flex flex-col overflow-hidden">
        <ScrollEnhancer />
        {extraTaskOpen && <Suspense fallback={<DeferredLoading />}><OverTaskModal initialDate={extraTaskDate} onClose={() => setExtraTaskOpen(false)} /></Suspense>}

      {/* Shared search, notifications, and contact header */}
      {!daySheetOpen && !taskEditorOpen && !extraTaskOpen && activeTab !== 'ai' && !focusedPage && <WorkspaceTopBar
        unreadNotifCount={totalUnreadNotifs}
        searchQuery={headerSearchQuery}
        onSearchChange={value => { setHeaderSearchQuery(value); setShowUniversalSearch(true); }}
        onCloseSearch={closeSearch}
        onOpenSearch={() => setShowUniversalSearch(true)}
        onOpenNotifications={() => setShowNotificationCenter(true)}
        reminderCount={reminderCount}
        onOpenReminders={() => showReminders()}
      />}

      {(activeTab === 'feed' || activeTab === 'viola' || activeTab === 'profile' || activeTab === 'ai') && !notificationDestination && <ChristmasSnowOverlay density={56} />}

      {/* Dynamic Viewport */}
      <main data-appearance-section={({feed:'dashboard',viola:'workspace','google-maps-review':'reviews','branding-presentation':'branding','activity-log':'activity','telegram-settings':'telegram','calendar-settings':'calendar'} as Record<string,string>)[activeTab] || activeTab} className="workspace-page-canvas flex-1 min-h-0 overflow-hidden relative flex flex-col text-zinc-100">
        {['social-brief','logo-brief'].includes(activeTab) && <ToolHeader iconOnly={['logo-brief','social-brief'].includes(activeTab)} title={({ 'google-maps-review':'Review Google Maps','bio-link':'Bio Link','monthly-report':'Monthly Report','branding-presentation':'Branding Presentation','social-brief':'Social Media Brief','logo-brief':'Logo Branding Brief',users:'Users',roles:'Roles','activity-log':'Activity Log','telegram-settings':'Telegram','calendar-settings':'Calendar Settings',assets:'Client Assets'} as Record<string,string>)[activeTab]} onBack={() => setActiveTab('viola')} />}
        {activeTab === 'support' && <ContactTeamPanel threadId={supportThread} client={access.client} onClose={() => setActiveTab(contactReturn)} />}
        {activeTab === 'screen-time' && account && <ActivityTracker team={access.admin || account.roles.includes('manager')} page onClose={() => setActiveTab(trackerReturn)} />}
        <Suspense fallback={<DeferredLoading label="Loading workspace…" />}>{renderTabContent()}</Suspense>
        {account && ['feed', 'calendar'].filter(tab => access.canOpenTab(tab as TabType) && (visitedCalendarTabs.includes(tab) || activeTab === tab)).map(tab => (
          <div key={tab + account.id} className={activeTab === tab && notificationDestination?.tab !== tab ? 'flex min-h-0 flex-1 flex-col' : 'hidden'} inert={activeTab !== tab || notificationDestination?.tab === tab}>
            <ClientsCalendarIntegration key={sectionResets[tab as TabType]} section={tab === 'feed' ? 'dashboard' : calendarView} active={activeTab === tab && notificationDestination?.tab !== tab} />
          </div>
        ))}

        {(toolsVisited || activeTab === 'viola') && account && <div className={activeTab === 'viola' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}><Suspense fallback={<DeferredLoading />}>
          <ViolaAgencyView
            key={sectionResets.viola}
            account={account}
            active={activeTab === 'viola'}
            notificationTool={notificationTool}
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
            onOpenSupport={() => { setContactReturn('viola'); setSupportThread(null); setActiveTab('support'); }}
            onOpenNotificationsDashboard={() => { setAnnouncementsReturn('viola'); setActiveTab('notifications-dashboard'); }}
          />
        </Suspense></div>}
        {activeTab === 'ai' && <GlassButton size="icon" className="ai-exit-button" aria-label="Exit Viola AI"
          onClick={() => {
            const closePreview = new Event('viola:ai-close-preview', { cancelable: true });
            if (!window.dispatchEvent(closePreview)) return;
            const screen = document.querySelector('main[data-appearance-section="ai"]');
            if (screen?.querySelector('.ai-reference-composer') || !screen?.querySelector('.ai-studio-shell')) setActiveTab('feed');
            else resetSection('ai');
          }}><BackIcon size={20} aria-hidden="true" /></GlassButton>}
        {account && (aiVisited || activeTab === 'ai') && <div className={activeTab === 'ai' ? 'flex min-h-0 flex-1' : 'hidden'}><Suspense fallback={<DeferredLoading label="Loading Viola AI…" />}><ViolaAIIntegration clientAccount={access.client || Boolean(account?.roles?.includes('ai-no-client-info'))} resetVersion={sectionResets.ai ?? 0} canUseMemory={access.can('workspace-memory')} canUseDeveloper={access.can('workspace-developer')} workspaceClients={clients} active={activeTab === 'ai'} /></Suspense></div>}
      </main>

      {/* Centered Floating Liquid Glassmorphism Capsule Bar (Desktop + Mobile) */}
      {!daySheetOpen && !taskEditorOpen && !extraTaskOpen && activeTab !== 'notes' && activeTab !== 'ai' && (!focusedPage || (activeTab === 'calendar' && calendarView === 'spaces')) && !showUniversalSearch && <BottomTabBar onResetSection={resetSection} calendarSection={calendarView} onCalendarSectionChange={section => { setNotificationDestination(null); setCalendarSection(section); }} canOpenCalendar={access.canOpenCalendar} canOpenTab={access.canOpenTab}
          activeTab={activeTab}
          onTabChange={(tab) => {
            setNotificationDestination(null);
            if (tab === 'calendar') setCalendarSection('calendar');
            setActiveTab(tab);
          }}
          isDark={isDark}
      />}

      {/* Global Modals & Overlays */}
      {storyNote && createPortal(<p role="status" style={{ position: 'fixed', top: 'max(84px, calc(env(safe-area-inset-top) + 72px))', left: '50%', zIndex: 1400, width: 'max-content', maxWidth: '90vw', transform: 'translateX(-50%)', padding: '12px 20px', border: '1px solid #ffffff26', borderRadius: 24, background: '#27272a', color: '#fff', fontSize: 14 }}>{storyNote}</p>, document.body)}
      {account && activeTab === 'feed' && !storyRequest && !taskEditorOpen && !daySheetOpen && !extraTaskOpen && !showNotificationCenter && <PullRefresh onOffline={() => setStoryNote('No internet connection.')} />}
      {account && storyRequest && <StoryLayer key={account.id} request={storyRequest} onIdle={() => setStoryRequest(null)} />}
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

      {showUniversalSearch && !focusedPage && (
        <UniversalSearchModal
          inlineQuery={headerSearchQuery}
          clientAccount={access.client}
          onOpenDestination={openNotificationDestination}
          canOpenProduction={access.canOpenCalendar('production')}
          canOpenBrief={access.canOpenTab('social-brief')}
          onClose={() => { setShowUniversalSearch(false); setHeaderSearchQuery(''); }}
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

      {showDeviceSetup && !showNotificationCenter && (
        <div className="device-onboarding-backdrop"><aside role="dialog" aria-modal="true" aria-label="Enable notifications" className="device-onboarding-glass notification-warning-red">
          
          <div className="device-onboarding-bell" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><g className="device-bell-body"><path d="M14 45c5-6 5-11 5-20a13 13 0 0 1 26 0c0 9 0 14 5 20H14Z"/><path d="M29 10V7h6v3"/></g><path className="device-bell-clapper" d="M26 50a6 6 0 0 0 12 0"/><path className="device-bell-rings" d="M9 21c-3 5-3 11-1 16M55 21c3 5 3 11 1 16"/></svg></div>
          <h2 className="mb-2 text-lg font-semibold">Enable notifications</h2>
          <p className="mb-3 text-sm text-zinc-400">Hi {account?.name || 'there'}, notifications are disabled on this device. Enable notifications, alerts, and sounds for Viola Workspace so you don’t miss important tasks, reminders, and updates.</p>
          {deviceAlerts.permission === 'denied' && <p className="mb-3 text-sm text-zinc-300">Open your device or browser Settings, select Viola Workspace, then allow notifications, alerts, and sounds. Return here after enabling them.</p>}
          {deviceAlerts.needsInstall && <p className="mb-3 text-sm text-zinc-300">Add Viola Workspace to your Home Screen first.</p>}
          {deviceAlerts.message && <p role="status" className="mb-3 text-sm text-zinc-300">{deviceAlerts.message}</p>}
          <button type="button" disabled={deviceAlerts.busy} onClick={() => {
            sessionStorage.setItem('viola_alerts_intro', '1');


            if (deviceAlerts.needsInstall || deviceAlerts.permission === 'denied') setShowNotificationCenter(true);
            else void deviceAlerts.change('enable');
          }} className="device-notification-control">

            <span>{deviceAlerts.busy ? 'Enabling…' : 'Enable Notifications'}</span>
          </button>
          <button type="button" className="notification-warning-settings" onClick={() => setClosedDeviceWarning(notificationUser)}>Close</button>
        </aside></div>
      )}
      {showNotificationCenter && (
        <NotificationCenterModal
          footer={<ApprovalNotice onReview={() => { setShowNotificationCenter(false); setActiveTab('users'); }} />}
          notifications={notifications.filter((n) => n.kind !== 'message').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())}
          unreadCount={totalUnreadNotifs}
          error={notificationError}
          onClose={() => setShowNotificationCenter(false)}
          onSelectNotification={handleSelectNotification}
          onMarkAllRead={handleMarkAllNotificationsRead}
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
