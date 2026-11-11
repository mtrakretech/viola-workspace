import React, { useRef, useState } from 'react';

const sections: Record<string, string> = {
  calendar: 'calendar', spaces: 'spaces', dashboard: 'dashboard', production: 'production-team',
  management: 'tasks', reports: 'reports', clients: 'clients', 'activity-log': 'activity-logs', 'telegram-settings': 'settings/telegram', users: 'users', roles: 'roles', 'calendar-settings': 'settings',
};

export function ClientsCalendarIntegration({ section = 'calendar' }: { section?: string }) {
  const [loadedSection, setLoadedSection] = useState('');
  const lastSection = useRef(section);
  const initialPath = useRef<string | null>(null);
  if (lastSection.current !== section) { lastSection.current = section; initialPath.current = null; }
  if (initialPath.current === null) {
    const prefix = '/clients-calendar/' + (sections[section] || 'calendar');
    try {
      const path = sessionStorage.getItem('viola_calendar_current_path');
      initialPath.current = path && (path === prefix || path.startsWith(prefix + '/') || path.startsWith(prefix + '?') || path.startsWith(prefix + '#')) ? path : prefix;
    } catch { initialPath.current = prefix; }
  }
  return <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    {loadedSection !== section && <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-[#0c0c0c] text-sm text-zinc-400">Loading workspace…</div>}
    <iframe onLoad={event => { setLoadedSection(section); try { const win = event.currentTarget.contentWindow; if (win && win.location.origin === window.location.origin && win.location.pathname.startsWith('/clients-calendar/')) sessionStorage.setItem('viola_calendar_current_path', win.location.pathname + win.location.search + win.location.hash); } catch {} }} key={section} title="Clients Calendar" src={initialPath.current}
    className="h-full min-h-0 w-full flex-1 border-0 bg-[#0c0c0c]" data-ui-title="copy-0ab6c6ee0cc0" /></div>;
}
