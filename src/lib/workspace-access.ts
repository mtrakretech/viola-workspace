import type { TabType } from '../types';

export type WorkspaceAccount = { id: number; accountType: string; roles: string[]; permissions: string[] };

export function workspaceAccess(account: WorkspaceAccount | null) {
  const admin = account?.accountType === 'super-admin';
  const client = account?.accountType === 'client';
  const production = account?.accountType === 'production';
  const designer = account?.roles?.includes('designer');
  const restricted = Boolean(client || production || designer);
  const can = (permission: string) => Boolean(admin || account?.permissions?.includes(permission));
  const toolPermissions: Partial<Record<TabType, string>> = {
    inspiration: 'workspace-inspiration',
    'font-studio': 'workspace-fonts',
    'monthly-report': 'workspace-reports-view',
    notes: 'workspace-notes',
    ai: 'workspace-ai',
    assets: 'workspace-assets-download',
    profile: 'workspace-profile',
  };
  const canOpenTab = (tab: TabType) => {
    if (admin) return true;
    if (['branding-presentation', 'font-studio', 'bio-link'].includes(tab)) return false;
    const permission = toolPermissions[tab];
    if (permission) return can(permission);
    if (tab === 'production') return Boolean(production || (!restricted && account?.permissions?.includes('view-production-team')));
    if (['activity-log', 'telegram-settings', 'users', 'roles', 'calendar-settings', 'notifications-dashboard', 'bio-link'].includes(tab)) return false;
    if (restricted && ['logo-brief', 'social-brief', 'branding-presentation'].includes(tab)) return false;
    return Boolean(account);
  };
  const canOpenCalendar = (section: string) => {
    if (admin || section === 'calendar') return true;
    if (section === 'spaces') return can('workspace-spaces');
    if (section === 'production') return canOpenTab('production');
    return false;
  };
  return { admin, client, restricted, can, canOpenTab, canOpenCalendar };
}
