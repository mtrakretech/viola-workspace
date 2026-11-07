import React, { useState, useEffect } from 'react';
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
  INITIAL_NOTIFICATIONS,
  INITIAL_INSPIRATION_ITEMS 
} from './data/mockData';
import { BottomTabBar } from './components/Navigation';
import { WorkspaceTopBar } from './components/navigation/WorkspaceTopBar';
import { HomeDashboard } from './components/home/HomeDashboard';
import { ProfileView } from './components/profile/ProfileView';
import { ViolaAgencyView } from './components/viola/ViolaAgencyView';
import { ViolaAIIntegration } from './components/ai/ViolaAIIntegration';
import { ViolaAIAuthWrapper } from './components/ai/ViolaAIAuthWrapper';
import { OnboardingScreen, OnboardingData } from './components/onboarding/OnboardingScreen';
import { ProductionTeamView } from './components/production/ProductionTeamView';

// Modals
import { ClientBriefModal } from './components/tools/ClientBriefModal';
import { ClientAssetsModal } from './components/tools/ClientAssetsModal';
import { UDriveView } from './components/udrive/UDriveView';
import { CalendarReports } from './components/tools/CalendarReports';
import { RoleWorkspaceView } from './components/roles/RoleWorkspaceView';
import { CalendarModal } from './components/tools/CalendarModal';
import { ClientInspirationModal } from './components/tools/ClientInspirationModal';
import { UniversalSearchModal } from './components/overlays/UniversalSearchModal';
import { NotificationCenterModal } from './components/overlays/NotificationCenterModal';
import { ViolaSocialModal } from './components/overlays/ViolaSocialModal';
import { ScrollEnhancer } from './components/common/ScrollEnhancer';

export default function App() {
  const [activeTab, setActiveTab] = useSessionNavigation<TabType>('viola_active_tab', 'feed', ['feed', 'viola', 'ai', 'assets', 'profile', 'inspiration', 'calendar', 'production']);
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
  const [feedItems, setFeedItems] = useState<FeedItem[]>(INITIAL_FEED_ITEMS);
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
    return VIOLA_CLIENTS;
  });
  const [clientFiles, setClientFiles] = useState<ClientFile[]>(INITIAL_CLIENT_FILES);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(() => {
    try { const saved = localStorage.getItem('viola_calendar_events'); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed.filter(event => event && typeof event.id === 'string' && typeof event.title === 'string'); } } catch {}
    return INITIAL_CALENDAR_EVENTS;
  });
  useEffect(() => { try { localStorage.setItem('viola_calendar_events', JSON.stringify(calendarEvents)); } catch { console.warn('Calendar changes could not be saved to browser storage.'); } }, [calendarEvents]);
  const [calendarSection, setCalendarSection] = useSessionNavigation<string>('viola_calendar_section', 'calendar', ['calendar', 'dashboard', 'production', 'management', 'reports']);
  const [clientBrief, setClientBrief] = useState<ClientBriefData>(INITIAL_CLIENT_BRIEF);
  const [notifications, setNotifications] = useState<ViolaNotification[]>(INITIAL_NOTIFICATIONS);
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

  // Onboarding state: first-time visitors see the 5-step onboarding flow
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem('viola_onboarding_completed') === 'true';
    } catch {
      return false;
    }
  });

  const handleCompleteOnboarding = (data: OnboardingData) => {
    try {
      localStorage.setItem('viola_onboarding_completed', 'true');
      localStorage.setItem('viola_user_persona', data.persona);
      localStorage.setItem('viola_user_interests', JSON.stringify(data.interests));
      localStorage.setItem('viola_user_challenge', data.challenge);
      localStorage.setItem('viola_user_services', JSON.stringify(data.services));
    } catch (e) {
      console.warn('LocalStorage not available', e);
    }
    setHasCompletedOnboarding(true);
  };

  const handleSkipOnboarding = () => {
    try {
      localStorage.setItem('viola_onboarding_completed', 'true');
    } catch (e) {
      console.warn('LocalStorage not available', e);
    }
    setHasCompletedOnboarding(true);
  };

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
  const totalUnreadNotifs = notifications.filter((n) => !n.readAt).length;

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

  const handleAddClient = (newClient: ViolaClient) => {
    setClients((prev) => {
      const next = [...prev, newClient];
      try {
        localStorage.setItem('viola_clients', JSON.stringify(next));
      } catch {
        // Keep the new client for the current session when storage is unavailable.
      }
      return next;
    });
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

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: new Date().toISOString() }))
    );
  };

  const handleSelectNotification = (notif: ViolaNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, readAt: new Date().toISOString() } : n))
    );
    setShowNotificationCenter(false);
  };

  // Content viewport render
  const renderTabContent = () => {
    if (activeTab === 'calendar') {
      if (calendarSection === 'reports') return <CalendarReports events={calendarEvents} />;
      if (calendarSection === 'dashboard') return <HomeDashboard onOpenCalendar={() => setCalendarSection('calendar')} />;
      if (calendarSection === 'production') return <ProductionTeamView />;
      if (calendarSection === 'management') return <RoleWorkspaceView />;
      return (
        <CalendarModal
          isInline={true}
          events={calendarEvents}
          onClose={() => setActiveTab('feed')}
          onAddEvent={handleAddCalendarEvent}
          onDeleteEvent={handleDeleteCalendarEvent}
        />
      );
    }

    if (activeTab === 'production') {
      return <ProductionTeamView />;
    }

    if (activeTab === 'feed') {
      return (
        <HomeDashboard onOpenCalendar={() => { setCalendarSection('calendar'); setActiveTab('calendar'); }} />
      );
    }

    if (activeTab === 'viola') {
      return (
        <ViolaAgencyView
          onOpenSearch={() => setShowUniversalSearch(true)}
          onOpenNotifications={() => setShowNotificationCenter(true)}
          onOpenSocial={() => setShowSocialModal(true)}
          unreadNotifCount={totalUnreadNotifs}
          workspaceProps={{
            inspirationItems,
            clientFiles,
            clientBrief,
            onOpenInspiration: handleOpenInspiration,
            onOpenBrief: () => setShowBriefModal(true),
            onOpenAssets: () => setShowAssetsModal(true),
          }}
          onOpenClients={() => setShowBriefModal(true)}
          onOpenUDrive={() => setActiveTab('assets')}
        />
      );
    }

    if (activeTab === 'ai') {
      return <ViolaAIIntegration workspaceClients={clients} />;
    }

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

    if (activeTab === 'assets') {
      return (
        <div className="flex-1 h-full relative overflow-hidden">
          <UDriveView
            clients={clients}
            files={clientFiles}
            onClose={() => setActiveTab('feed')}
            onUploadFile={handleUploadFile}
            onUploadNewVersion={handleUploadNewVersion}
            onToggleArchive={handleToggleArchiveFile}
            onAddClient={handleAddClient}
          />
        </div>
      );
    }

    if (activeTab === 'profile') {
      return (
        <ProfileView
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onSetThemeMode={handleSetThemeMode}
          onOpenBrief={() => setShowBriefModal(true)}
          onOpenAssets={() => setShowAssetsModal(true)}
          onOpenCalendar={() => setShowCalendarModal(true)}
          onOpenInspiration={() => handleOpenInspiration()}
          onRestartOnboarding={() => setHasCompletedOnboarding(false)}
          onOpenSocial={() => setShowSocialModal(true)}
        />
      );
    }

    return null;
  };

  if (!hasCompletedOnboarding) {
    return (
      <ViolaAIAuthWrapper>
        <div className={`h-[100dvh] w-full flex flex-col overflow-hidden ${isDark ? 'dark bg-[#0A0A0B]' : 'bg-[#F6F7FB]'}`}>
          <ScrollEnhancer />
          <div className="w-full h-full flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#0C0812]">
            <OnboardingScreen
              onComplete={handleCompleteOnboarding}
              onSkip={handleSkipOnboarding}
            />
          </div>
        </div>
      </ViolaAIAuthWrapper>
    );
  }

  return (
    <ViolaAIAuthWrapper>
      <div className={`h-[100dvh] w-full flex flex-col overflow-hidden ${isDark ? 'dark bg-[#0A0A0B]' : 'bg-[#F6F7FB]'}`}>
        <ScrollEnhancer />

      {/* Top Bar with brand monogram, breadcrumbs, search, tools, notifications */}
      <WorkspaceTopBar
        unreadNotifCount={totalUnreadNotifs}
        onOpenSearch={() => setShowUniversalSearch(true)}
        onOpenNotifications={() => setShowNotificationCenter(true)}
      />

      {/* Dynamic Viewport */}
      <main className={`flex-1 overflow-hidden relative flex flex-col ${isDark ? 'bg-[#0A0A0B] text-zinc-100' : 'bg-[#FAF7FC] text-zinc-900'} transition-colors`}>
        {renderTabContent()}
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
        <CalendarModal
          events={calendarEvents}
          onClose={() => setShowCalendarModal(false)}
          onAddEvent={handleAddCalendarEvent}
          onDeleteEvent={handleDeleteCalendarEvent}
        />
      )}

      {showUniversalSearch && (
        <UniversalSearchModal
          onClose={() => setShowUniversalSearch(false)}
          files={clientFiles}
          feedItems={feedItems}
          inspirationItems={inspirationItems}
          onOpenBrief={() => setShowBriefModal(true)}
          onOpenAssets={() => setShowAssetsModal(true)}
          onOpenCalendar={() => { setCalendarSection('calendar'); setActiveTab('calendar'); }}
          onOpenProduction={() => setActiveTab('production')}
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

      {showNotificationCenter && (
        <NotificationCenterModal
          notifications={notifications.filter((n) => n.kind !== 'message')}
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
    </ViolaAIAuthWrapper>
  );
}
