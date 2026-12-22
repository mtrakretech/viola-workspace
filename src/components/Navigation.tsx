import { onLive } from '../lib/live';
import { navigationStretch } from '../lib/navigationStretch';
import { navigationHaptic } from '../lib/navigationHaptics';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { workspaceRequest } from '../lib/workspace-request';
import { TabType } from '../types';
import { Home, BarChart3, BriefcaseBusiness, HardDrive, User, Bell, Sun, Moon, Smartphone, Maximize2, Calendar, Sparkles, Clapperboard, Workflow, MessageSquare, Brain, KeyRound, ShieldCheck, History } from 'lucide-react';

const ViolaAIIcon = ({ size = 18, className, strokeWidth = 2, fill = 'none', children }: { size?: number; className?: string; strokeWidth?: number; fill?: string; children?: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="100 100 880 880" fill={fill} stroke="currentColor" strokeWidth={strokeWidth * 880 / 24} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
    <path d="M751.63 409.91c33.9-22.41 152.48-100.88 188.36-124.62v320.49L541.6 862 140.01 605.78V285.29c26.57 17.44 166.64 109.39 189.85 124.62" />
    <polyline points="751.58 409.88 751.58 218.74 541.64 351.97 329.84 218.62 329.84 409.88" />
    <g fill={fill === 'none' ? 'currentColor' : 'var(--navigation-icon-detail,#222225)'} stroke="none">
      <rect x="605.76" y="461.52" width="65.76" height="109.61" rx="32.88" />
      <rect x="408.47" y="461.52" width="65.76" height="109.61" rx="32.88" />
    </g>
    {children}
  </svg>
);

// Solid companions share the outline icons' proportions, with real negative space.
const FilledNavigationIcon = ({ id, active = true }: { id: string; active?: boolean }) => {
  const body = active ? 'currentColor' : 'none';
  const detail = active ? 'var(--navigation-icon-detail,#222225)' : 'currentColor';
  const line = { stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const inside = { stroke: detail, strokeWidth: 1.8, strokeLinecap: 'round' as const, fill: 'none' };
  const paths: Record<string, React.ReactNode> = {
    feed: <path {...line} fill={body} d="M4 10a3 3 0 0 1 1.15-2.36l5-3.9a3 3 0 0 1 3.7 0l5 3.9A3 3 0 0 1 20 10v8a2.5 2.5 0 0 1-2.5 2.5H15v-5a3 3 0 0 0-6 0v5H6.5A2.5 2.5 0 0 1 4 18Z"/>,
    calendar: <><rect {...line} fill={body} x="3" y="5" width="18" height="16" rx="4.5"/><path {...line} fill="none" d="M8 3v4m8-4v4"/><g fill={detail} stroke="none"><circle cx="7.5" cy="13" r="1.15"/><circle cx="12" cy="13" r="1.15"/><circle cx="16.5" cy="13" r="1.15"/></g></>,
    viola: <><path {...line} fill="none" d="M8 6V5a4 4 0 0 1 8 0v1"/><rect {...line} fill={body} x="2.5" y="6" width="19" height="15" rx="4.5"/><path {...inside} d="M3 11c0 3 3 4 7 4m4 0c4 0 7-1 7-4"/><rect x="10" y="13" width="4" height="4" rx="1.3" fill={active ? detail : 'none'} stroke={detail} strokeWidth="1.8"/></>,
    profile: <><circle {...line} fill={body} cx="12" cy="6.7" r="4"/><path {...line} fill={body} d="M4 19a8 6.5 0 0 1 16 0v.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5Z"/></>,
    spaces: <><rect {...line} fill={body} x="3" y="3" width="7" height="7" rx="2"/><rect {...line} fill={body} x="14" y="14" width="7" height="7" rx="2"/><path {...line} fill="none" d="M6.5 10v5a2.5 2.5 0 0 0 2.5 2.5h5M10 6.5h5a2.5 2.5 0 0 1 2.5 2.5v5"/></>,
    production: <><path {...line} fill={body} d="m5 5 12-2.6a2.5 2.5 0 0 1 3 1.9l.6 2.7L3 11l-.5-2.5A3 3 0 0 1 5 5Z"/><path {...line} fill={body} d="M3 11.5h18V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path {...inside} d="m7 5 2 4m5-5 2 3.5"/></>,
    reports: <><path {...line} fill="none" d="M3 3v18h18"/><rect {...line} fill={body} x="7" y="12" width="2" height="5" rx="1"/><rect {...line} fill={body} x="12" y="6" width="2" height="11" rx="1"/><rect {...line} fill={body} x="17" y="9" width="2" height="8" rx="1"/></>,

  };

  if (id === 'ai') return <ViolaAIIcon size={22} strokeWidth={2} fill={active ? 'currentColor' : 'none'} />;
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="none" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[id]}</svg>;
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
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);
  const [productionUpdates, setProductionUpdates] = useState({count:0, through:0});
  const canViewProduction = !canOpenCalendar || canOpenCalendar('production');
  useEffect(() => {
    if (!canViewProduction) return;
    let active = true;
    const refresh = () => {
      if (document.hidden) return;
      void workspaceRequest('section-updates').then(result => { if (active) setProductionUpdates({count:result.counts?.production || 0, through:result.through?.production || 0}); }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    const stopLive = onLive(['updates'], () => { void refresh(); });
    window.addEventListener('focus', refresh);
    return () => { active = false; stopLive(); window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [canViewProduction, activeTab, calendarSection]);
  useEffect(() => {
    if (activeTab !== 'calendar' || calendarSection !== 'production' || !productionUpdates.count) return;
    let active = true;
    void workspaceRequest('section-updates', {section:'production', through:productionUpdates.through}).then(() => { if (active) setProductionUpdates(previous => ({...previous, count:0})); }).catch(() => {});
    return () => { active = false; };
  }, [activeTab, calendarSection, productionUpdates.through, productionUpdates.count]);
  useEffect(() => {
    if (!calendarMenuOpen) return;
    const close = (event: PointerEvent) => {
      if (!(event.target as Element).closest('nav[data-appearance-shell="navigation"]')) setCalendarMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setCalendarMenuOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [calendarMenuOpen]);
  const [editing, setEditing] = useState(false);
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
            { strokeDasharray: '20', strokeDashoffset: '20', opacity: .4 },
            { strokeDasharray: '20', strokeDashoffset: '0', opacity: 1 },
          ], { duration: 500, easing: 'cubic-bezier(.4,0,.2,1)' }));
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
  }, [activeTab, calendarSection, collapsed, calendarMenuOpen]);
  useEffect(() => {
    setCollapsed(false);
    setEditing(false);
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
      const checkEditing = () => {
        const focused = (root: Document): boolean => {
          const active = root.activeElement as HTMLElement | null;
          if (active?.matches('textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), [contenteditable="true"], [role="textbox"]')) return true;
          if (active?.tagName === 'IFRAME') {
            try { const child = (active as HTMLIFrameElement).contentDocument; return child ? focused(child) : false; } catch { return false; }
          }
          return false;
        };
        setEditing(focused(document));
      };
      const onFocusOut = () => { queueMicrotask(checkEditing); };
      checkEditing();
      doc.addEventListener('focusin', checkEditing);
      doc.addEventListener('focusout', onFocusOut);
      doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
      attached.set(doc, () => {
        doc.removeEventListener('scroll', onScroll, true);
        doc.removeEventListener('focusin', checkEditing);
        doc.removeEventListener('focusout', onFocusOut);
      });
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
    const dock = capsule.current?.closest<HTMLElement>('nav');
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
      { transform: `translate(${dx}px, ${dy}px) ${base === 'none' ? '' : base}`, transformOrigin: '0 0' },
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
      const lens = pill.getBoundingClientRect();
      root.querySelectorAll<HTMLButtonElement>('button[data-nav-active]').forEach(button => {
        const icon = button.querySelector('svg');
        const bounds = (icon || button).getBoundingClientRect();
        const centerX = bounds.left + bounds.width / 2;
        button.dataset.lensCovered = String(!pill.hidden && centerX >= lens.left && centerX <= lens.right);
      });
      if (running.current?.playState === 'running') {
        colorFrame.current = requestAnimationFrame(syncCoveredIcons);
      }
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
      const showName = matchMedia('(min-width:768px)').matches;
      const diameter = Math.min(selected.offsetWidth, selected.offsetHeight);
      const rootBounds = root.getBoundingClientRect();
      const buttonBounds = selected.getBoundingClientRect();
      const scaleX = rootBounds.width ? root.offsetWidth / rootBounds.width : 1;
      const scaleY = rootBounds.height ? root.offsetHeight / rootBounds.height : 1;
      const width = showName ? selected.offsetWidth : diameter;
      const height = showName ? selected.offsetHeight : diameter;
      const to = {
        left: (buttonBounds.left - rootBounds.left) * scaleX + (selected.offsetWidth - width) / 2,
        top: (buttonBounds.top - rootBounds.top) * scaleY + (selected.offsetHeight - height) / 2,
        width,
        height,
      };
      const last = previous.current;
      // Observers can report the same layout immediately after a tab change.
      if (last && Math.abs(last.left - to.left) < .75 && Math.abs(last.top - to.top) < .75 && Math.abs(last.width - to.width) < .75 && Math.abs(last.height - to.height) < .75) {
        if (preference.matches) running.current?.cancel();
        return;
      }
      let from = last;
      if (running.current?.playState === 'running') {
        const current = getComputedStyle(pill);
        from = { ...to, left: parseFloat(current.left), top: parseFloat(current.top), width: parseFloat(current.width) };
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
    const settle = () => place(running.current?.playState === 'running');
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      settle();
    });
    resize?.observe(root);
    root.querySelectorAll('button').forEach(button => resize?.observe(button));
    const changes = new MutationObserver(settle);
    changes.observe(root, { childList: true, attributes: true, subtree: true, attributeFilter: ['data-nav-active'] });
    preference.addEventListener('change', settle);
    return () => { cancelAnimationFrame(colorFrame.current); resize?.disconnect(); changes.disconnect(); preference.removeEventListener('change', settle); };
  }, [activeTab, calendarSection, collapsed, calendarMenuOpen]);
  useLayoutEffect(() => () => running.current?.cancel(), []);
  const tabs = [
    { id: 'feed' as TabType, icon: Home, ariaLabel: 'Home' },
    { id: 'calendar' as TabType, icon: Calendar, ariaLabel: 'Calendar' },
    { id: 'ai' as TabType, icon: ViolaAIIcon, ariaLabel: 'Viola AI' },
    { id: 'viola' as TabType, icon: BriefcaseBusiness, ariaLabel: 'Tools' },
    { id: 'profile' as TabType, icon: User, ariaLabel: 'Profile' },
  ];

  return (
    <nav data-editing={editing} data-appearance-shell="navigation" data-collapsed={collapsed && !calendarMenuOpen} data-menu-open={calendarMenuOpen} style={contentLeft === undefined ? undefined : { '--navigation-content-left': `${contentLeft}px` } as React.CSSProperties}
      onClickCapture={event => {
        const button = (event.target as Element).closest('button[aria-label]');
        if (button && !button.hasAttribute('disabled') && event.nativeEvent.isTrusted) navigationHaptic();
        if (button) setIconPress(previous => ({ label: button.getAttribute('aria-label') || '', sequence: (previous?.sequence || 0) + 1 }));
        if (collapsed && !calendarMenuOpen) { event.preventDefault(); event.stopPropagation(); setCollapsed(false); }
      }}
      aria-label="Main Navigation"
      className="z-[1000] pointer-events-auto select-none" data-ui-aria-label="copy-a59c839b3fb2"
    >
      <div className="navigation-dock-surface liquid-glass-material">
        <div className="navigation-menu-reveal" inert={!calendarMenuOpen} aria-hidden={!calendarMenuOpen}>
          <div className="navigation-menu-clip">
            <div id="navigation-calendar-sections" className="navigation-calendar-menu" role="group" aria-label="Calendar sections">
              {[
                { id: 'calendar', label: 'Calendar' },
                { id: 'production', label: 'Production' },
                { id: 'spaces', label: 'Spaces' },
                { id: 'reports', label: 'Reports' },
              ].filter(item => !canOpenCalendar || canOpenCalendar(item.id)).map(item => <button
                key={item.id} type="button" aria-label={item.label}
                aria-pressed={activeTab === 'calendar' && calendarSection === item.id}
                onClick={() => { onTabChange('calendar'); onCalendarSectionChange?.(item.id); setCalendarMenuOpen(false); }}
              ><span className="navigation-tile-icon"><FilledNavigationIcon id={item.id} active />{item.id === 'production' && productionUpdates.count > 0 && <span className="production-update-badge" aria-label={`${productionUpdates.count} new XAM updates`}>{productionUpdates.count > 99 ? '99+' : productionUpdates.count}</span>}</span><span className="navigation-tile-label">{item.label}</span></button>)}
            </div>
          </div>
        </div>
      {/* Floating Liquid Glassmorphism Capsule Bar */}
      <div ref={capsule} className="liquid-navigation-glass glass-surface composer-glass relative isolate rounded-full p-1 sm:p-1.5 md:p-2 flex items-center gap-1 sm:gap-1.5 md:gap-2 transition-colors">
        <span ref={highlight} aria-hidden="true" className={'navigation-selection' + (activeTab === 'calendar' ? '' : ' navigation-selection-main')} />

        {tabs.filter(tab => tab.id !== 'ai' && (!canOpenTab || canOpenTab(tab.id))).map((tab) => {
          const Icon = tab.icon;
          const section = tab.id === 'calendar' && activeTab === 'calendar' ? calendarSection : undefined;
          const destinationIcon = section && ['production', 'spaces', 'reports'].includes(section) ? section : tab.id;
          const sectionLabels: Record<string, string> = { production: 'Production', spaces: 'Spaces', reports: 'Reports' };
          const destinationLabel = tab.id === 'calendar' ? (sectionLabels[section || ''] || tab.ariaLabel) : tab.ariaLabel;
          const isActive = calendarMenuOpen ? tab.id === 'calendar' : activeTab === tab.id || (['logo-brief', 'social-brief', 'notes', 'google-maps-review', 'branding-presentation', 'monthly-report', 'bio-link', 'font-studio', 'assets', 'inspiration', 'notifications-dashboard'].includes(activeTab) && tab.id === 'viola') || (['users', 'roles', 'telegram-settings', 'calendar-settings', 'activity-log'].includes(activeTab) && tab.id === 'profile');

          return (
            <button
              key={tab.id}
              onClick={() => { if (tab.id === 'calendar') { setCalendarMenuOpen(open => !open); setCollapsed(false); } else { setCalendarMenuOpen(false); onTabChange(tab.id); } }}
              onDoubleClick={() => onResetSection(tab.id)}
              data-nav-active={isActive}
              aria-pressed={isActive}
              aria-label={destinationLabel}
              aria-expanded={tab.id === 'calendar' ? calendarMenuOpen : undefined}
              aria-controls={tab.id === 'calendar' ? 'navigation-calendar-sections' : undefined}
              type="button"
              className={`shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer relative group ${
                isActive
                  ? 'text-zinc-950 font-bold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 active:scale-90'
              }`}
            >

              <span className="navigation-icon"><FilledNavigationIcon id={destinationIcon} active={isActive || (tab.id === 'calendar' && calendarMenuOpen)} /></span>
              <span aria-hidden="true" className="navigation-active-label">{destinationLabel}</span>
            </button>
          );
        })}
      </div>
      </div>
      {(!canOpenTab || canOpenTab('ai')) && <button type="button" className="navigation-ai-button liquid-glass-material"
        aria-label="Viola AI" onClick={() => { setCalendarMenuOpen(false); onTabChange('ai'); }}>
        <FilledNavigationIcon id="ai" active={activeTab === 'ai'}/>
      </button>}
    </nav>
  );
};
