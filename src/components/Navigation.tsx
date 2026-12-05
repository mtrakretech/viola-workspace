import React, { useLayoutEffect, useRef } from 'react';
import { navigationStretch } from '../lib/navigationStretch';
import { TabType } from '../types';
import { 
  Home,
  BarChart3,
  ArrowLeft,
  BriefcaseBusiness,
  HardDrive,
  User,
  Bell, 
  Sun, 
  Moon, 
  Smartphone, 
  Maximize2,
  Calendar,
  Sparkles,
  Clapperboard,
  Workflow,
  MessageSquare, Brain, KeyRound, ShieldCheck, History,
} from 'lucide-react';

const ViolaAIIcon = ({ size = 18, className, strokeWidth = 2 }: { size?: number; className?: string; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="100 100 880 880" fill="none" stroke="currentColor" strokeWidth={strokeWidth * 880 / 24} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
    <path d="M751.63 409.91c33.9-22.41 152.48-100.88 188.36-124.62v320.49L541.6 862 140.01 605.78V285.29c26.57 17.44 166.64 109.39 189.85 124.62" />
    <polyline points="751.58 409.88 751.58 218.74 541.64 351.97 329.84 218.62 329.84 409.88" />
    <g fill="currentColor" stroke="none">
      <rect x="605.76" y="461.52" width="65.76" height="109.61" rx="32.88" />
      <rect x="408.47" y="461.52" width="65.76" height="109.61" rx="32.88" />
    </g>
  </svg>
);

export const TopHeader: React.FC<{
  title?: string;
  subtitle?: string;
  unreadNotifCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenSocial: () => void;
  onOpenCalendar?: () => void;
  isMobileFrame: boolean;
  onToggleFrame: () => void;
}> = ({
  title = 'Viola',
  subtitle = 'Agency Workspace',
  unreadNotifCount,
  isDark,
  onToggleTheme,
  onOpenNotifications,
  onOpenCalendar,
  isMobileFrame,
  onToggleFrame,
}) => {
  return (
    <header className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[var(--ui-color-0345b83006,#0A0A0B)]/90 backdrop-blur-md sticky top-0 z-30 transition-colors">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--workspace-primary,#f4e8be)] via-amber-300 to-[var(--ui-color-04f61fea99,#e8d99f)] p-[1.5px] shadow-sm shadow-[var(--workspace-primary,#f4e8be)]/25">
          <div className="w-full h-full rounded-[14px] bg-white dark:bg-[var(--ui-color-0345b83006,#0A0A0B)] flex items-center justify-center">
            <span className="font-display font-black text-lg text-amber-600 dark:text-[var(--workspace-primary,#f4e8be)]" data-ui-copy="copy-b224cf2ef5d5">
              V
            </span>
          </div>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display font-extrabold text-base tracking-tight text-zinc-950 dark:text-white">
              {title}
            </h1>
            <span className="px-1.5 py-0.5 rounded-full bg-[var(--workspace-primary,#f4e8be)]/25 border border-[var(--workspace-primary,#f4e8be)]/50 text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)] font-mono text-[9px] font-bold uppercase tracking-wider" data-ui-copy="copy-9a9b8375fdbf">
              PRO
            </span>
          </div>
          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 -mt-0.5">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          onClick={onToggleTheme}
          title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
          className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
          aria-label="Toggle theme" data-ui-aria-label="copy-8106fef2835d"
        >
          {isDark ? <Sun size={18} className="text-[var(--workspace-primary,#f4e8be)]" /> : <Moon size={18} className="text-zinc-700" />}
        </button>

        <button
          onClick={onToggleFrame}
          title={isMobileFrame ? "Switch to Fullscreen" : "Switch to Mobile Viewport"}
          className="hidden md:flex p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
        >
          {isMobileFrame ? <Maximize2 size={17} /> : <Smartphone size={17} />}
        </button>

        <button
          onClick={onOpenNotifications}
          title="Notices & Activity"
          className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer" data-ui-title="copy-4b68f9daf20f"
        >
          <Bell size={18} />
          {unreadNotifCount > 0 && (
            <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] ring-2 ring-white dark:ring-[var(--ui-color-0345b83006,#0A0A0B)]" />
          )}
        </button>

        {onOpenCalendar && (
          <button
            onClick={onOpenCalendar}
            title="Daily Routine & Calendar Deadlines"
            className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer" data-ui-title="copy-6ef5bd0a225d"
          >
            <Calendar size={18} />
          </button>
        )}
      </div>
    </header>
  );
};

export const BottomTabBar: React.FC<{
  calendarSection?: string;
  onCalendarSectionChange?: (section: string) => void;
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onResetSection: (tab: TabType, calendarSection?: string) => void;
  isDark?: boolean;
  onAiAction?: (action: string) => void;
  canOpenCalendar?: (section: string) => boolean;
  canOpenTab?: (tab: TabType) => boolean;
}> = ({ activeTab, onTabChange, onResetSection, onAiAction, calendarSection, onCalendarSectionChange, canOpenCalendar, canOpenTab }) => {
  const capsule = useRef<HTMLDivElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);
  const previous = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const running = useRef<Animation | null>(null);
  const colorFrame = useRef(0);
  useLayoutEffect(() => {
    const root = capsule.current;
    const pill = highlight.current;
    if (!root || !pill) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const syncCoveredIcons = () => {
      const rect = pill.getBoundingClientRect();
      root.querySelectorAll<HTMLElement>('button[data-nav-active]').forEach(button => {
        const icon = button.querySelector('svg');
        const bounds = (icon || button).getBoundingClientRect();
        const x = bounds.left + bounds.width / 2;
        button.dataset.lensCovered = String(!pill.hidden && x >= rect.left && x <= rect.right);
      });
      if (running.current?.playState === 'running') colorFrame.current = requestAnimationFrame(syncCoveredIcons);
    };
    const place = (animate = false) => {
      const selected = root.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!selected) {
        running.current?.cancel();
        pill.hidden = true;
        previous.current = null;
        return;
      }
      pill.hidden = false;
      const to = {
        left: selected.offsetLeft, top: selected.offsetTop,
        width: selected.offsetWidth, height: selected.offsetHeight,
      };
      const last = previous.current;
      // Observers can report the same layout immediately after a tab change.
      if (last && last.left === to.left && last.top === to.top && last.width === to.width && last.height === to.height) {
        if (preference.matches) running.current?.cancel();
        return;
      }
      let from = last;
      if (running.current?.playState === 'running') {
        const current = getComputedStyle(pill);
        from = { ...to, left: parseFloat(current.left), width: parseFloat(current.width) };
      }
      running.current?.cancel();
      Object.assign(pill.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
      if (animate && from && (from.left !== to.left || from.width !== to.width) && !preference.matches && pill.animate) {
        running.current = pill.animate(navigationStretch(from, to), { duration: 460 });
      }
      cancelAnimationFrame(colorFrame.current);
      syncCoveredIcons();
      previous.current = to;
    };
    place(true);
    const settle = () => place();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      settle();
    });
    resize?.observe(root);
    const changes = new MutationObserver(settle);
    changes.observe(root, { childList: true, attributes: true, subtree: true, attributeFilter: ['data-nav-active'] });
    preference.addEventListener('change', settle);
    return () => { cancelAnimationFrame(colorFrame.current); resize?.disconnect(); changes.disconnect(); preference.removeEventListener('change', settle); };
  }, [activeTab, calendarSection]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
  const tabs = [
    { id: 'feed' as TabType, icon: Home, ariaLabel: 'Home' },
    { id: 'calendar' as TabType, icon: Calendar, ariaLabel: 'Calendar' },
    { id: 'ai' as TabType, icon: ViolaAIIcon, ariaLabel: 'Viola AI' },
    { id: 'viola' as TabType, icon: BriefcaseBusiness, ariaLabel: 'Tools' },
    { id: 'profile' as TabType, icon: User, ariaLabel: 'Profile' },
  ];

  return (
    <nav data-appearance-shell="navigation" 
      aria-label="Main Navigation" 
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[1000] max-w-[98vw] pointer-events-auto select-none" data-ui-aria-label="copy-a59c839b3fb2"
    >
      {/* Floating Liquid Glassmorphism Capsule Bar */}
      <div ref={capsule} className="liquid-navigation-glass glass-surface composer-glass relative isolate rounded-full p-1 sm:p-1.5 md:p-2 flex items-center gap-1 sm:gap-1.5 md:gap-2 transition-colors">
        <span ref={highlight} aria-hidden="true" className={'navigation-selection' + (activeTab === 'calendar' ? '' : ' navigation-selection-main')} />
        
        {activeTab === 'calendar' ? [
              { id: 'back', icon: ArrowLeft, label: 'Back to main navigation' },
              { id: 'calendar', icon: Calendar, label: 'Calendar' },
              { id: 'production', icon: Clapperboard, label: 'Production team' },
              { id: 'spaces', icon: Workflow, label: 'Spaces' },
              { id: 'reports', icon: BarChart3, label: 'Reports and analytics' },
            ].filter(({ id }) => id === 'back' || !canOpenCalendar || canOpenCalendar(id)).map(({id, icon: Icon, label}) => <button key={id} type="button" onDoubleClick={() => id === 'back' ? onResetSection('feed') : onResetSection('calendar', id)} data-nav-active={calendarSection === id} aria-label={label} aria-pressed={id !== 'back' ? calendarSection === id : undefined}
              onClick={() => id === 'back' ? onTabChange('feed') : onCalendarSectionChange?.(id)}
              className={`relative group shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${calendarSection === id ? 'text-zinc-950' : 'text-zinc-500 dark:text-zinc-300 hover:bg-white/10'}`}><Icon size={18}/><span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-3 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span></button>) : tabs.filter(tab => !canOpenTab || canOpenTab(tab.id)).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id || (['logo-brief', 'social-brief', 'notes', 'google-maps-review', 'branding-presentation', 'monthly-report', 'bio-link', 'font-studio', 'assets', 'inspiration', 'notifications-dashboard'].includes(activeTab) && tab.id === 'viola') || (['users', 'roles', 'telegram-settings', 'calendar-settings', 'activity-log'].includes(activeTab) && tab.id === 'profile');

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              onDoubleClick={() => onResetSection(tab.id)}
              data-nav-active={isActive}
              aria-pressed={isActive}
              aria-label={tab.ariaLabel}
              type="button"
              className={`shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer relative group ${
                isActive
                  ? 'text-zinc-950 font-bold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-90'
              }`}
            >
              <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-3 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{tab.ariaLabel}</span>
              <Icon 
                size={18} 
                strokeWidth={isActive ? 2.5 : 1.9} 
                className="transition-transform group-hover:scale-110"
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
};
