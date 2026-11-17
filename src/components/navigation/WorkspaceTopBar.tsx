import { useBranding } from '../branding/WorkspaceBranding';
import React, { useEffect, useState } from 'react';
import { Search, Bell } from 'lucide-react';

interface WorkspaceTopBarProps {
  unreadNotifCount: number;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  unreadNotifCount,
  onOpenSearch,
  onOpenNotifications,
}) => {
  const { branding } = useBranding();
  const [hidden, setHidden] = useState(false);
  const [accountEditorOpen, setAccountEditorOpen] = useState(false);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'viola:account-editor' || typeof event.data.open !== 'boolean') return;
      const frame = Array.from(document.querySelectorAll('iframe')).find(frame => frame.contentWindow === event.source && frame.getClientRects().length);
      if (frame) setAccountEditorOpen(event.data.open);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useEffect(() => {
    const main = document.querySelector('main[data-appearance-section]');
    if (!main) return;
    const observer = new MutationObserver(() => setHidden(false));
    observer.observe(main, { attributes: true, attributeFilter: ['data-appearance-section'] });
    return () => observer.disconnect();
  }, []);
  const [navigationWidth, setNavigationWidth] = useState<number>();
  useEffect(() => {
    const navigation = document.querySelector('[data-appearance-shell="navigation"]');
    if (!navigation) return;
    const observer = new ResizeObserver(() => setNavigationWidth(navigation.getBoundingClientRect().width));
    observer.observe(navigation);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const message = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'viola:header-scroll' || typeof event.data.hidden !== 'boolean') return;
      const frame = Array.from(document.querySelectorAll('iframe')).find(frame => frame.contentWindow === event.source && frame.getClientRects().length);
      if (frame) setHidden(event.data.hidden);
    };
    window.addEventListener('message', message);
    const positions = new WeakMap<EventTarget, number>();
    const scroll = (event: Event) => {
      const target = event.target;
      if (!target) return;
      const element = (target as Node).nodeType === 9 ? (target as Document).scrollingElement : target as Element;
      if (!element) return;
      const y = element.scrollTop;
      const previous = positions.get(target) ?? 0;
      if (y < 16 || Math.abs(y - previous) > 6) {
        setHidden(y > 16 && y > previous);
        positions.set(target, y);
      }
    };
    const docs = new Set<Document>();
    const attach = () => {
      for (const frame of document.querySelectorAll('iframe')) {
        try {
          const doc = frame.contentDocument;
          if (doc && !docs.has(doc)) { doc.addEventListener('scroll', scroll, true); docs.add(doc); }
        } catch { /* Cross-origin embeds cannot expose their scroll position. */ }
      }
    };
    document.addEventListener('scroll', scroll, true);
    document.addEventListener('load', attach, true);
    const observer = new MutationObserver(attach);
    observer.observe(document.body, { childList: true, subtree: true });
    attach();
    return () => {
      window.removeEventListener('message', message);
      observer.disconnect();
      document.removeEventListener('scroll', scroll, true);
      document.removeEventListener('load', attach, true);
      docs.forEach(doc => doc.removeEventListener('scroll', scroll, true));
    };
  }, []);
  return (
    <header data-appearance-shell="header" data-scroll-hidden={hidden || accountEditorOpen} style={{ width: navigationWidth }} className="liquid-navigation-glass workspace-header-glass relative h-16 px-4 sm:px-6 flex items-center justify-between border-b border-zinc-200/90 dark:border-white/10 sticky top-0 z-20 shrink-0 select-none transition-colors">
      
      {/* Left: Viola Brand Monogram + Breadcrumb Title */}
      <div className="flex items-center min-w-0 max-w-[calc(100%-6rem)] sm:max-w-[30%]" style={{ gap: Number(branding.header_gap) }}>
        <div className="flex items-center justify-center shrink-0" style={{ width: Number(branding.header_logo_size), height: Number(branding.header_logo_size) }}>
          <img src={branding.logo || "/viola-logo.png"} alt="Viola logo" className="w-full h-full object-contain" />
        </div>

        {branding.header_show_name === '1' && <div className="min-w-0">
          <div className="flex items-center">
            <span style={{ fontSize: Number(branding.header_text_size) }} className="block truncate font-mono font-bold uppercase tracking-wider text-amber-800 dark:text-[var(--workspace-primary,#f4e8be)]">{branding.app_name}</span>
          </div>
        </div>}
      </div>

      {/* Search control anchored to the exact viewport center at every size. */}
      <div className="absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 sm:block">
        <button
          onClick={onOpenSearch}
          aria-label="Open search"
          className="w-10 h-10 sm:w-[min(34vw,420px)] sm:h-9 sm:px-3.5 rounded-full bg-zinc-100/70 dark:bg-white/[0.035] border border-zinc-200/80 dark:border-white/10 hover:border-[var(--workspace-primary,#f4e8be)]/50 text-left flex items-center justify-center sm:justify-between text-xs text-zinc-500 dark:text-zinc-400 transition-all cursor-pointer group backdrop-blur-xl shadow-inner shadow-white/[0.025]" data-ui-aria-label="copy-492a00ea48f7"
        >
          <div className="flex items-center gap-2">
            <Search size={16} className="shrink-0 text-zinc-400 group-hover:text-amber-700 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] transition-colors" />
            <span className="hidden sm:inline" data-ui-copy="copy-8ddbdf7077e3">Search or Ask</span>
          </div>
        </button>
      </div>

      {/* Right: Quick Action Controls */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button onClick={onOpenSearch} aria-label="Open search" className="rounded-xl p-2.5 text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/10" data-ui-aria-label="copy-492a00ea48f7"><Search size={19}/></button>
        {/* Notification Bell */}
        <button
          onClick={onOpenNotifications}
          title="Notices & Announcements"
          aria-label={unreadNotifCount > 0 ? 'Notices & Announcements, ' + unreadNotifCount + ' unread' : 'Notices & Announcements'}
          className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors relative cursor-pointer" data-ui-title="copy-a3fcc200ce74"
        >
          <Bell size={18} />
          {unreadNotifCount > 0 && (
            <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-bold leading-none ring-2 ring-[var(--ui-color-3666b5f0c6,#0d0d0d)]">{unreadNotifCount > 99 ? '99+' : unreadNotifCount}</span>
          )}
        </button>
      </div>

    </header>
  );
};
