import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

const ViolaAIIcon = ({ size = 18, className, strokeWidth = 2, fill = 'none', children }: { size?: number; className?: string; strokeWidth?: number; fill?: string; children?: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="100 100 880 880" fill={fill} stroke="currentColor" strokeWidth={strokeWidth * 880 / 24} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
    <path d="M751.63 409.91c33.9-22.41 152.48-100.88 188.36-124.62v320.49L541.6 862 140.01 605.78V285.29c26.57 17.44 166.64 109.39 189.85 124.62" />
    <polyline points="751.58 409.88 751.58 218.74 541.64 351.97 329.84 218.62 329.84 409.88" />
    <g fill={fill === 'none' ? 'currentColor' : 'var(--workspace-primary,#f4e8be)'} stroke="none">
      <rect x="605.76" y="461.52" width="65.76" height="109.61" rx="32.88" />
      <rect x="408.47" y="461.52" width="65.76" height="109.61" rx="32.88" />
    </g>
    {children}
  </svg>
);

// Solid companions share the outline icons' proportions, with real negative space.
const FilledNavigationIcon = ({ id }: { id: string }) => {
  const paths: Record<string, React.ReactNode> = {
    feed: <><path fillRule="evenodd" d="m13.3 3.2 6.5 5.5A3.3 3.3 0 0 1 21 11.2v7.3a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7.3a3.3 3.3 0 0 1 1.2-2.5l6.5-5.5a2 2 0 0 1 2.6 0ZM10 13a1 1 0 0 0-1 1v7.5h6V14a1 1 0 0 0-1-1h-4Z" /><path data-home-door="" d="M10 14h4v7.5h-4Z" opacity="0" /></>,
    profile: <><circle cx="12" cy="7.25" r="4.25" /><path d="M4 20.25a8 8 0 0 1 16 0c0 .7-.55 1.25-1.25 1.25H5.25C4.55 21.5 4 20.95 4 20.25Z" /></>,
    calendar: <><path fillRule="evenodd" d="M6 4h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm-1 5v1.75h14V9H5Zm2 4v2h2v-2H7Zm4 0v2h2v-2h-2Zm4 0v2h2v-2h-2Zm-8 4v2h2v-2H7Zm4 0v2h2v-2h-2Z" /><path d="M7 2a1 1 0 0 1 1 1v3H6V3a1 1 0 0 1 1-1Zm10 0a1 1 0 0 1 1 1v3h-2V3a1 1 0 0 1 1-1Z" /></>,
    viola: <><path fillRule="evenodd" d="M8 3h8a2 2 0 0 1 2 2v2h-2V5H8v2H6V5a2 2 0 0 1 2-2Z" /><path d="M5 7h14a3 3 0 0 1 3 3v2.4a22 22 0 0 1-9 2.5V13h-2v1.9a22 22 0 0 1-9-2.5V10a3 3 0 0 1 3-3Zm-3 7.6a24 24 0 0 0 9 2.3V18h2v-1.1a24 24 0 0 0 9-2.3V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-4.4Z" /></>,
    spaces: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /><path d="M5.5 9h2v7a1 1 0 0 0 1 1H15v2H8.5a3 3 0 0 1-3-3V9Zm4-3h7a3 3 0 0 1 3 3v6h-2V9a1 1 0 0 0-1-1h-7V6Z" /></>,
    production: <><path fillRule="evenodd" d="m5 5 12-2.6a3 3 0 0 1 3.6 2.3l.5 2.3L3 11l-.5-2.4A3 3 0 0 1 5 5Zm2.5 1.3 1.6 2.2 2.1-.5-1.6-2.2-2.1.5Zm6-1.3 1.6 2.2 2.1-.5-1.6-2.2-2.1.5Z"/><path fillRule="evenodd" d="M3 12h18v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-7Zm7 2.5v5l5-2.5-5-2.5Z"/></>,
    reports: <><rect x="3" y="13" width="4" height="8" rx="1.5" /><rect x="10" y="8" width="4" height="13" rx="1.5" /><rect x="17" y="3" width="4" height="18" rx="1.5" /></>,
  };
  if (id === 'ai') return <svg width="22" height="22" viewBox="100 100 880 880" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M140 285 330 410V219l212 133 210-133v191l188-125v321L542 862 140 606V285Z" /><g fill="var(--workspace-primary,#f4e8be)"><rect x="408" y="461" width="66" height="110" rx="33"/><rect x="606" y="461" width="66" height="110" rx="33"/></g></svg>;
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">{paths[id]}</svg>;
};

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
  const [collapsed, setCollapsed] = useState(false);
  const [contentLeft, setContentLeft] = useState<number>();
  const [iconPress, setIconPress] = useState<{ label: string; sequence: number } | null>(null);
  useEffect(() => {
    if (!iconPress || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    const motions: Animation[] = [];
    const frame = requestAnimationFrame(async () => {
      // The lens owns the first beat; the glyph reveal starts only on arrival.
      await Promise.all([running.current, dockMotion.current]
        .filter((animation): animation is Animation => Boolean(animation))
        .map(animation => animation.finished.catch(() => undefined)));
      if (cancelled) return;
      const button = capsule.current?.querySelector<HTMLButtonElement>('button[data-nav-active="true"]');
      const icon = button?.querySelector('svg');
      if (!icon || !button) return;
      const label = button.getAttribute('aria-label') || '';
      const gestures: Record<string, { transform?: string; opacity?: number }[]> = {
        Home: [{}, { transform: 'rotateY(-75deg)' }],
        Calendar: [{ transform: 'rotateX(-24deg)' }, { transform: 'translateY(-2px)' }],
        Profile: [{ transform: 'rotate(-12deg)' }, { transform: 'translateY(1px)' }],
        Tools: [{ transform: 'translateY(-3px)' }, { transform: 'rotate(5deg)' }],
        Spaces: [{ transform: 'translate(2px,2px)' }, { transform: 'translate(-2px,-2px)' }, { opacity: 0 }],
        'Production team': [{ transform: 'rotate(-18deg)' }],
        'Reports and analytics': [{ transform: 'scaleY(.45)' }, { transform: 'scaleY(.3)' }, { transform: 'scaleY(.6)' }],
        'Viola AI': [{ transform: 'rotate(-4deg)' }, { transform: 'scaleY(.08)' }],
      };
      const gesturesForIcon = gestures[label] || [];
      Array.from(icon.children).forEach((piece, index) => {
        const gesture = gesturesForIcon[index];
        if (!gesture) return;
        const part = piece as SVGElement;
        const origin = label === 'Reports and analytics' ? '50% 100%' : label === 'Home' && index === 1 ? '0% 50%'
          : label === 'Production team' ? '0% 100%'
          : label === 'Calendar' ? '50% 0%' : '50% 50%';
        if (label === 'Home') {
          if (index === 0) return;
          motions.push(part.animate([
            { opacity: 0, transform: 'rotateY(0deg)', offset: 0 },
            { opacity: .65, transform: 'rotateY(0deg)', offset: .15 },
            { opacity: .65, transform: 'rotateY(-75deg)', offset: .55 },
            { opacity: 0, transform: 'rotateY(0deg)', offset: 1 },
          ].map(keyframe => ({ ...keyframe, transformOrigin: '10px 18px' })),
          { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' }));
          return;
        }
        const motion = part.animate([
          { transform: 'none', opacity: 1, offset: 0 },
          { transform: gesture.transform || 'none', opacity: gesture.opacity ?? 1, offset: .42 },
          { transform: 'none', opacity: 1, offset: 1 },
        ].map(keyframe => ({ ...keyframe, transformOrigin: origin, transformBox: 'fill-box' })),
        { delay: index * 90, duration: 620, easing: 'cubic-bezier(.65,0,.25,1)' });
        motions.push(motion);
      });
    });
    return () => { cancelled = true; cancelAnimationFrame(frame); motions.forEach(motion => motion.cancel()); };
  }, [iconPress, activeTab, calendarSection]);
  useLayoutEffect(() => {
    const main = document.querySelector('main.workspace-page-canvas');
    if (!main) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = main.querySelector<HTMLElement>('.profile-settings-content, .workspace-tools-content .tool-directory');
        if (target?.getClientRects().length) {
          const left = target.getBoundingClientRect().left + parseFloat(getComputedStyle(target).paddingLeft || '0');
          setContentLeft(previous => previous !== undefined && Math.abs(previous - left) < .5 ? previous : left);
        } else setContentLeft(undefined);
      });
    };
    const resize = new ResizeObserver(measure);
    resize.observe(main);
    const mutations = new MutationObserver(measure);
    mutations.observe(main, { childList:true, subtree:true });
    window.addEventListener('resize', measure);
    measure();
    return () => { cancelAnimationFrame(frame); resize.disconnect(); mutations.disconnect(); window.removeEventListener('resize', measure); };
  }, [activeTab, calendarSection, collapsed]);
  useEffect(() => {
    setCollapsed(false);
    const attached = new Map<Document, () => void>();
    const frames = new Map<HTMLIFrameElement, () => void>();
    const attach = (doc: Document, frame?: HTMLIFrameElement) => {
      if (attached.has(doc)) return;
      const positions = new WeakMap<object, number>();
      let distance = 0;
      const onScroll = (event: Event) => {
        if (frame && !frame.getClientRects().length) return;
        const target = event.target as Document | HTMLElement;
        const element = target === doc ? doc.scrollingElement : target as HTMLElement;
        if (!element || /^(TEXTAREA|INPUT)$/.test(element.tagName)) return;
        const top = Math.max(0, element.scrollTop);
        const previous = positions.get(element) ?? 0;
        positions.set(element, top);
        const delta = top - previous;
        if (Math.abs(delta) < 2) return;
        distance = Math.sign(distance) === Math.sign(delta) ? distance + delta : delta;
        if (top < 32 || distance < -16) setCollapsed(false);
        else if (top > 80 && distance > 24) setCollapsed(true);
      };
      doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
      attached.set(doc, () => doc.removeEventListener('scroll', onScroll, true));
    };
    const discover = () => {
      document.querySelectorAll('iframe').forEach(frame => {
        if (frames.has(frame)) return;
        let previousDoc: Document | null = null;
        const load = () => {
          if (previousDoc) { attached.get(previousDoc)?.(); attached.delete(previousDoc); }
          try { previousDoc = frame.contentDocument; if (previousDoc) attach(previousDoc, frame); } catch { /* External tools own their scrolling. */ }
        };
        frames.set(frame, load);
        frame.addEventListener('load', load);
        load();
      });
      frames.forEach((load, frame) => {
        if (frame.isConnected) return;
        frame.removeEventListener('load', load);
        frames.delete(frame);
      });
    };
    attach(document);
    discover();
    const observer = new MutationObserver(discover);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      attached.forEach(remove => remove());
      frames.forEach((load, frame) => frame.removeEventListener('load', load));
    };
  }, [activeTab, calendarSection]);
  const capsule = useRef<HTMLDivElement>(null);
  const dockLayout = useRef<DOMRect | null>(null);
  const dockMotion = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const dock = capsule.current?.parentElement;
    if (!dock) return;
    const before = dockLayout.current;
    dockMotion.current?.cancel();
    const after = dock.getBoundingClientRect();
    dockLayout.current = after;
    if (!before || !after.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    if (Math.abs(dx) < .5 && Math.abs(dy) < .5 && Math.abs(before.width - after.width) < .5) return;
    const base = getComputedStyle(dock).transform;
    dockMotion.current = dock.animate([
      { transform: `translate(${dx}px, ${dy}px) ${base === 'none' ? '' : base} scale(${before.width / after.width}, ${before.height / after.height})`, transformOrigin: '0 0' },
      { transform: base, transformOrigin: '0 0' },
    ], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
    return () => {
      dockLayout.current = dock.getBoundingClientRect();
      dockMotion.current?.cancel();
    };
  }, [collapsed, activeTab, calendarSection, contentLeft]);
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
    place(!collapsed);
    const settle = () => place();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      settle();
    });
    resize?.observe(root);
    const changes = new MutationObserver(settle);
    changes.observe(root, { childList: true, attributes: true, subtree: true, attributeFilter: ['data-nav-active'] });
    preference.addEventListener('change', settle);
    return () => { cancelAnimationFrame(colorFrame.current); resize?.disconnect(); changes.disconnect(); preference.removeEventListener('change', settle); };
  }, [activeTab, calendarSection, collapsed]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
  const tabs = [
    { id: 'feed' as TabType, icon: Home, ariaLabel: 'Home' },
    { id: 'calendar' as TabType, icon: Calendar, ariaLabel: 'Calendar' },
    { id: 'ai' as TabType, icon: ViolaAIIcon, ariaLabel: 'Viola AI' },
    { id: 'viola' as TabType, icon: BriefcaseBusiness, ariaLabel: 'Tools' },
    { id: 'profile' as TabType, icon: User, ariaLabel: 'Profile' },
  ];

  return (
    <nav data-appearance-shell="navigation" data-collapsed={collapsed} style={contentLeft === undefined ? undefined : { '--navigation-content-left': `${contentLeft}px` } as React.CSSProperties}
      onClickCapture={event => {
        const button = (event.target as Element).closest('button[aria-label]');
        if (button) setIconPress(previous => ({ label: button.getAttribute('aria-label') || '', sequence: (previous?.sequence || 0) + 1 }));
        if (collapsed) { event.preventDefault(); event.stopPropagation(); setCollapsed(false); }
      }}
      aria-label="Main Navigation"
      className="z-[1000] pointer-events-auto select-none" data-ui-aria-label="copy-a59c839b3fb2"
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
              className={`relative group shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${calendarSection === id ? 'text-zinc-950' : 'text-zinc-500 dark:text-zinc-300 hover:bg-white/10'}`}>{calendarSection === id ? <FilledNavigationIcon id={id} /> : <Icon size={18}/>}<span aria-hidden="true" className="navigation-active-label">{id === 'production' ? 'Production' : id === 'reports' ? 'Reports' : label}</span><span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-3 whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span></button>) : tabs.filter(tab => !canOpenTab || canOpenTab(tab.id)).map((tab) => {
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
              {isActive ? <FilledNavigationIcon id={tab.id} /> : <Icon size={18} strokeWidth={1.9} className="transition-transform group-hover:scale-110" />}
              <span aria-hidden="true" className="navigation-active-label">{tab.ariaLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
