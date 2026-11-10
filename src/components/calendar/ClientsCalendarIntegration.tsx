import React, { useState } from 'react';

const sections: Record<string, string> = {
  calendar: 'calendar', spaces: 'spaces', dashboard: 'dashboard', production: 'production-team',
  management: 'tasks', reports: 'reports', clients: 'clients', 'activity-log': 'activity-logs', 'telegram-settings': 'settings/telegram', users: 'users', roles: 'roles', 'calendar-settings': 'settings',
};

export function ClientsCalendarIntegration({ section = 'calendar' }: { section?: string }) {
  const [loadedSection, setLoadedSection] = useState('');
  return <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    {loadedSection !== section && <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-[#080b10] text-sm text-zinc-400">Loading workspace…</div>}
    <iframe onLoad={() => setLoadedSection(section)} key={section} title="Clients Calendar" src={`/clients-calendar/${sections[section] || 'calendar'}`}
    className="h-full min-h-0 w-full flex-1 border-0 bg-[#080b10]" data-ui-title="copy-0ab6c6ee0cc0" /></div>;
}
