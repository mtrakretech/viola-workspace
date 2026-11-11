import React from 'react';
import { Plus, Search, Bell } from 'lucide-react';

export interface ViolaHeaderProps {
  /** If provided, renders the Plus button on the top-left for creating a new post */
  onAddPost?: () => void;
  /** Callback to trigger Viola's Universal Search modal */
  onOpenSearch: () => void;
  /** Callback to trigger Viola's Notification Center modal */
  onOpenNotifications: () => void;
  /** Unread notifications count to display the badge dot */
  unreadNotifCount?: number;
  /** Optional container class overrides */
  className?: string;
  /** Optional accessible title for add post */
  addPostTitle?: string;
}

export const ViolaHeader: React.FC<ViolaHeaderProps> = ({
  onAddPost,
  onOpenSearch,
  onOpenNotifications,
  unreadNotifCount = 0,
  className = '',
  addPostTitle = 'Create Post',
}) => {
  return (
    <header
      className={`relative h-16 sm:h-18 px-5 sm:px-7 flex items-center justify-between sticky top-0 z-30 bg-[var(--ui-color-9a527891ad,#fafafa)]/90 dark:bg-[var(--ui-color-3666b5f0c6,#0d0d0d)]/90 backdrop-blur-md transition-colors border-b border-zinc-200/80 dark:border-white/10 ${className}`}
    >
      {/* Top Left: Plus Icon Button (shown on Home, omitted on Agency Profile) */}
      <div className="w-11 sm:w-12 h-11 sm:h-12 flex items-center justify-start z-20">
        {onAddPost ? (
          <button
            id="header_create_post_button"
            type="button"
            onClick={onAddPost}
            aria-label="Create new post"
            title={addPostTitle}
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-a2907adfd5,#1c1c1c)] flex items-center justify-center text-zinc-900 dark:text-white shadow-sm hover:scale-105 active:scale-95 hover:border-[var(--workspace-primary,#f4e8be)] dark:hover:border-[var(--workspace-primary,#f4e8be)]/60 transition-all cursor-pointer" data-ui-aria-label="copy-94ebc16770b5"
          >
            <Plus size={20} strokeWidth={2.4} />
          </button>
        ) : (
          <div className="w-11 h-11 sm:w-12 sm:h-12" aria-hidden="true" />
        )}
      </div>

      {/* Screen-Centered Search Capsule Control (visually centered on the screen) */}
      <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center">
        <button
          id="header_universal_search_button"
          type="button"
          onClick={onOpenSearch}
          aria-label="Universal Search"
          title="Search Viola dispatches, clients, files, and inspiration..."
          className="w-32 sm:w-36 h-10 sm:h-11 rounded-full border border-zinc-200 dark:border-white/15 bg-white dark:bg-[var(--ui-color-a2907adfd5,#1c1c1c)] flex items-center justify-end pr-3.5 sm:pr-4 shadow-sm hover:border-[var(--workspace-primary,#f4e8be)] dark:hover:border-[var(--workspace-primary,#f4e8be)]/60 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer group" data-ui-title="copy-b6dee2c45560" data-ui-aria-label="copy-ac7d25a6250e"
        >
          <Search
            size={18}
            strokeWidth={2.4}
            className="text-zinc-700 dark:text-zinc-200 group-hover:scale-110 group-hover:text-[var(--workspace-primary,#f4e8be)] transition-all"
          />
        </button>
      </div>

      {/* Top Right: Notification Bell Icon Button with Gold #f4e8be Badge Dot */}
      <div className="w-11 sm:w-12 h-11 sm:h-12 flex items-center justify-end z-20">
        <button
          id="header_notifications_button"
          type="button"
          onClick={onOpenNotifications}
          aria-label="Notifications"
          title="Activity & Notifications"
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-[var(--ui-color-a2907adfd5,#1c1c1c)] flex items-center justify-center text-zinc-900 dark:text-white shadow-sm hover:scale-105 active:scale-95 hover:border-[var(--workspace-primary,#f4e8be)] dark:hover:border-[var(--workspace-primary,#f4e8be)]/60 transition-all relative cursor-pointer" data-ui-title="copy-2c634a57f5d8" data-ui-aria-label="copy-95e275177007"
        >
          <Bell size={19} strokeWidth={2} />
          {unreadNotifCount > 0 && (
            <span
              className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[var(--workspace-primary,#f4e8be)] ring-2 ring-white dark:ring-[var(--ui-color-a2907adfd5,#1c1c1c)] shadow-[0_0_8px_rgba(244,232,190,0.8)]"
              aria-label={`${unreadNotifCount} unread notifications`}
            />
          )}
        </button>
      </div>
    </header>
  );
};
