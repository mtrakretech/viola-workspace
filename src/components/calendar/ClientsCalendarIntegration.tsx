import React from 'react';

const sections: Record<string, string> = {
  calendar: 'calendar', spaces: 'spaces', dashboard: 'dashboard', production: 'production-team',
  management: 'tasks', reports: 'reports', clients: 'clients', 'activity-log': 'activity-logs', 'telegram-settings': 'settings/telegram', users: 'users', roles: 'roles', 'calendar-settings': 'settings',
};

export function ClientsCalendarIntegration({ section = 'calendar' }: { section?: string }) {
  return <iframe key={section} title="Clients Calendar" src={`/clients-calendar/${sections[section] || 'calendar'}`}
    className="h-full min-h-0 w-full flex-1 border-0 bg-[#080b10]" data-ui-title="copy-0ab6c6ee0cc0" />;
}
