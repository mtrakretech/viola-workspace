import { useBranding } from '../branding/WorkspaceBranding';
import React from 'react';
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
  return (
    <header data-appearance-shell="header" className="relative h-16 px-4 sm:px-6 flex items-center justify-between border-b border-zinc-200/90 dark:border-white/10 bg-white/90 dark:bg-[var(--ui-color-3666b5f0c6,#0C0812)]/90 backdrop-blur-md sticky top-0 z-20 shrink-0 select-none transition-colors">
      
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
        <button onClick={onOpenSearch} aria-label="Open search" className="rounded-xl p-2.5 text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/10 sm:hidden" data-ui-aria-label="copy-492a00ea48f7"><Search size={19}/></button>
        {/* Notification Bell */}
        <button
          onClick={onOpenNotifications}
          title="Notices & Announcements"
          className="p-2 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors relative cursor-pointer" data-ui-title="copy-a3fcc200ce74"
        >
          <Bell size={18} />
          {unreadNotifCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] ring-2 ring-white dark:ring-[var(--ui-color-3666b5f0c6,#0C0812)] shadow-xs" />
          )}
        </button>
      </div>

    </header>
  );
};
