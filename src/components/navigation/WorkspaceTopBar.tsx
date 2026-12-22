import '../ui/liquid-glass-material.css';
import React, { useEffect, useState } from 'react';
import { Search, AlarmClock, Bell, X } from 'lucide-react';

interface WorkspaceTopBarProps {
  unreadNotifCount: number;
  onOpenSearch: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onCloseSearch: () => void;
  onOpenNotifications: () => void;
  reminderCount: number;
  onOpenReminders: () => void;
}

export const WorkspaceTopBar: React.FC<WorkspaceTopBarProps> = ({
  unreadNotifCount,
  onOpenSearch,
  searchQuery,
  onSearchChange,
  onCloseSearch,
  onOpenNotifications,
  reminderCount,
  onOpenReminders,
}) => {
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
  return (
    <header data-appearance-shell="header" data-scroll-hidden={accountEditorOpen} className="workspace-header-glass workspace-utility-header relative sticky top-0 z-20 shrink-0 select-none">
      <label className="workspace-header-search liquid-glass-material workspace-header-search-field">
        <Search size={20} aria-hidden="true" />
        <input type="search" aria-label="Search workspace" placeholder="Search" value={searchQuery}
          onFocus={onOpenSearch} onBlur={event => { if (!searchQuery && !event.currentTarget.parentElement?.contains(event.relatedTarget)) onCloseSearch(); }} onChange={event => onSearchChange(event.target.value)}
          onKeyDown={event => { if (event.key === 'Escape') { onCloseSearch(); event.currentTarget.blur(); } }} />
        {searchQuery && <button type="button" aria-label="Clear search" onClick={onCloseSearch}><X size={16} /></button>}
      </label>
      <button type="button" onClick={onOpenNotifications} title="Notices & Announcements"
        aria-label={unreadNotifCount > 0 ? 'Notices & Announcements, ' + unreadNotifCount + ' unread' : 'Notices & Announcements'}
        className="workspace-header-action liquid-glass-material">
        <Bell size={23} aria-hidden="true" />
        {unreadNotifCount > 0 && <span aria-hidden="true" className="workspace-header-badge">{unreadNotifCount > 99 ? '99+' : unreadNotifCount}</span>}
      </button>
      <button type="button" onClick={onOpenReminders} title="Reminders" aria-label={reminderCount > 0 ? reminderCount + ' active reminders. Show reminders' : 'Show reminders'} className="workspace-header-action liquid-glass-material">
        <AlarmClock size={23} aria-hidden="true" color={reminderCount > 0 ? '#ff8790' : undefined} />
        {reminderCount > 0 && <span aria-hidden="true" className="workspace-header-badge">{reminderCount > 99 ? '99+' : reminderCount}</span>}
      </button>
    </header>
  );
};
