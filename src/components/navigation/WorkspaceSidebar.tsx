import React, { useEffect, useState } from 'react';
import { TabType } from '../../types';
import { CURRENT_USER } from '../../data/mockData';
import { 
  Home, 
  Briefcase, 
  Bot, 
  Lightbulb, 
  Settings, 
  Calendar, 
  FileText, 
  Bell, 
  Sun, 
  Moon, 
  Search, 
  X,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles
} from 'lucide-react';

interface WorkspaceSidebarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  unreadNotifCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenCalendar: () => void;
  onOpenBrief: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  onTabChange,
  unreadNotifCount,
  isDark,
  onToggleTheme,
  onOpenSearch,
  onOpenNotifications,
  onOpenCalendar,
  onOpenBrief,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const [accountUser, setAccountUser] = useState<{ name: string; avatar_url?: string | null } | null>(null);
  useEffect(() => {
    const update = (event: Event) => setAccountUser((event as CustomEvent<{ name: string; avatar_url?: string | null }>).detail);
    window.addEventListener('viola:workspace-user', update);
    return () => window.removeEventListener('viola:workspace-user', update);
  }, []);
  const profileName = accountUser?.name || CURRENT_USER.displayName;
  const profileAvatar = accountUser?.avatar_url || CURRENT_USER.avatar;
  const mainNavItems = [
    { 
      id: 'feed' as TabType, 
      label: 'Dispatches & Stories', 
      icon: Home, 
      desc: 'Studio drops & client updates' 
    },
    { 
      id: 'viola' as TabType, 
      label: 'Agency Studio', 
      icon: Briefcase, 
      desc: 'Services, packages & reviews' 
    },
    { 
      id: 'ai' as TabType, 
      label: 'Viola AI Studio', 
      icon: Bot, 
      desc: 'Generative 3D art & directives' 
    },
    { 
      id: 'inspiration' as TabType, 
      label: 'Inspiration Boards', 
      icon: Lightbulb, 
      desc: 'Creative benchmarks & moodboards' 
    },
    { 
      id: 'profile' as TabType, 
      label: 'Workspace Settings', 
      icon: Settings, 
      desc: 'Profile, display & security' 
    },
  ];

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] border-r border-zinc-200/90 dark:border-white/10 select-none transition-colors">
      
      {/* 1. BRAND EMBLEM & WORKSPACE HEADER */}
      <div className="p-4 sm:p-5 border-b border-zinc-200/80 dark:border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Signature Luxury Logo */}
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--workspace-primary,#f4e8be)] via-amber-300 to-[var(--ui-color-04f61fea99,#e8d99f)] p-[1.5px] shadow-sm shadow-[var(--workspace-primary,#f4e8be)]/30 shrink-0">
              <div className="w-full h-full rounded-[14px] bg-white dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)] flex items-center justify-center">
                <span className="font-display font-black text-lg text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" data-ui-copy="copy-c4625b847657">
                  V
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display font-extrabold text-[15px] tracking-tight text-zinc-950 dark:text-white truncate" data-ui-copy="copy-592b5ad8db72">
                  Viola Workspace
                </h1>
                <span className="px-1.5 py-0.2 rounded-md bg-[var(--workspace-primary,#f4e8be)]/30 dark:bg-[var(--workspace-primary,#f4e8be)]/20 border border-[var(--workspace-primary,#f4e8be)]/50 text-amber-900 dark:text-[var(--workspace-primary,#f4e8be)] font-mono text-[9px] font-bold" data-ui-copy="copy-f0316f859772">
                  PRO
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate" data-ui-copy="copy-88287fccba40">
                  Erbil Studio HQ · Active
                </p>
              </div>
            </div>
          </div>

          {/* Close button for mobile drawer */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-500 cursor-pointer"
              aria-label="Close menu" data-ui-aria-label="copy-1c6695b5ebca"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Universal Search Quick Button */}
        <button
          onClick={() => {
            onOpenSearch();
            onCloseMobile?.();
          }}
          className="mt-4 w-full px-3 py-2 rounded-xl bg-zinc-100 dark:bg-[var(--ui-color-494988f5bf,#1a1a1a)] border border-zinc-200/90 dark:border-white/10 hover:border-[var(--workspace-primary,#f4e8be)]/60 dark:hover:border-[var(--workspace-primary,#f4e8be)]/50 text-left flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-all cursor-pointer group shadow-2xs"
        >
          <div className="flex items-center gap-2">
            <Search size={15} className="text-zinc-400 group-hover:text-amber-700 dark:group-hover:text-[var(--workspace-primary,#f4e8be)] transition-colors" />
            <span className="font-medium" data-ui-copy="copy-957df6dd5065">Search workspace...</span>
          </div>
          <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white dark:bg-black/40 border border-zinc-300 dark:border-zinc-700 text-zinc-500">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* 2. PRIMARY WORKSPACE NAVIGATION */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-1">
        <div className="px-3 py-1.5">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500" data-ui-copy="copy-1c2d0e9c33fd">
            Workspace Navigation
          </span>
        </div>

        {mainNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => {
                onTabChange(item.id);
                onCloseMobile?.();
              }}
              className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between transition-all duration-150 cursor-pointer group ${
                isActive
                  ? 'bg-[var(--workspace-primary,#f4e8be)] text-zinc-950 font-bold shadow-sm shadow-[var(--workspace-primary,#f4e8be)]/25'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100/80 dark:hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                  isActive
                    ? 'bg-zinc-950/10 text-zinc-950'
                    : 'bg-zinc-100 dark:bg-white/5 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white'
                }`}>
                  <Icon size={17} strokeWidth={isActive ? 2.4 : 1.9} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate leading-tight">
                    {item.label}
                  </div>
                  <div className={`text-[10px] truncate leading-tight mt-0.5 ${
                    isActive ? 'text-zinc-800' : 'text-zinc-400 dark:text-zinc-500'
                  }`}>
                    {item.desc}
                  </div>
                </div>
              </div>

            </button>
          );
        })}

        {/* 3. QUICK EXECUTIVE TOOLS */}
        <div className="pt-4 px-3 pb-1">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500" data-ui-copy="copy-55a385e9ee8c">
            Quick Tools
          </span>
        </div>

        <div className="space-y-0.5">
          <button
            onClick={() => {
              onOpenCalendar();
              onCloseMobile?.();
            }}
            className="w-full px-3 py-2 rounded-xl text-left flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Calendar size={15} className="text-amber-700 dark:text-[var(--workspace-primary,#f4e8be)]" />
              <span className="font-semibold" data-ui-copy="copy-5180d1329525">Calendar & Deadlines</span>
            </div>
            <ChevronRight size={13} className="text-zinc-400" />
          </button>

          <button
            onClick={() => {
              onOpenBrief();
              onCloseMobile?.();
            }}
            className="w-full px-3 py-2 rounded-xl text-left flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <FileText size={15} className="text-violet-600 dark:text-violet-400" />
              <span className="font-semibold" data-ui-copy="copy-6370366ffa03">Client Brief Wizard</span>
            </div>
            <ChevronRight size={13} className="text-zinc-400" />
          </button>

        </div>
      </div>

      {/* 4. USER PROFILE & THEME FOOTER DOCK */}
      <div className="p-3 sm:p-4 border-t border-zinc-200/90 dark:border-white/10 bg-zinc-50/70 dark:bg-black/20">
        <div className="flex items-center justify-between gap-2">
          
          {/* User Info (Clicking opens Profile tab) */}
          <button
            onClick={() => {
              onTabChange('profile');
              onCloseMobile?.();
            }}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer flex-1"
          >
            <div className="relative shrink-0">
              <img
                src={profileAvatar}
                alt={profileName}
                className="w-9 h-9 rounded-xl object-cover border border-zinc-200 dark:border-white/10"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[var(--ui-color-3666b5f0c6,#0d0d0d)]" />
            </div>

            <div className="min-w-0">
              <div className="font-bold text-xs text-zinc-950 dark:text-white truncate">
                {profileName}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate" data-ui-copy="copy-2fd81b6845bc">
                Creative Director · Viola
              </div>
            </div>
          </button>

          {/* Theme Switcher Button */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onOpenNotifications}
              title="Notices & Alerts"
              className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer" data-ui-title="copy-9d15ee7fd0d7"
            >
              <Bell size={16} />
              {unreadNotifCount > 0 && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--workspace-primary,#f4e8be)] ring-1 ring-white dark:ring-[var(--ui-color-3666b5f0c6,#0d0d0d)]" />
              )}
            </button>

            <button
              onClick={onToggleTheme}
              title={`Switch to ${isDark ? 'Light' : 'Dark'} mode`}
              className="p-2 rounded-xl text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Toggle theme" data-ui-aria-label="copy-5736b1b45ce7"
            >
              {isDark ? (
                <Sun size={16} className="text-[var(--workspace-primary,#f4e8be)]" />
              ) : (
                <Moon size={16} className="text-zinc-800" />
              )}
            </button>
          </div>

        </div>
      </div>

    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar (hidden on mobile, visible from md:) */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 shrink-0 h-full z-30">
        {content}
      </aside>

      {/* Mobile Sliding Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
            onClick={onCloseMobile}
          />
          {/* Drawer container */}
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
