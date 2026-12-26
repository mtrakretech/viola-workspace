import type { TabType } from '../types';

export type WorkspaceAccount = { id: number; name?: string; accountType: string; roles: string[]; permissions: string[]; attendanceEmployeeId?: string | null };

export function workspaceAccess(account: WorkspaceAccount | null) {
  const admin = account?.accountType === 'super-admin';
  const client = account?.accountType === 'client';
  const production = account?.accountType === 'production';
  const staff = !client && account?.roles?.includes('viola-staff');
  const designer = account?.roles?.includes('designer');
  // The same rule as the server's: mayEdit in link-violakrd/src/lib/upload.ts.
  const bio = admin || Boolean(!client && account?.roles?.includes('manager'));
  const restricted = Boolean(client || production || designer);
  const can = (permission: string) => Boolean((account && ['workspace-ai','workspace-notes','workspace-profile','workspace-search'].includes(permission)) || (staff && ['workspace-spaces','workspace-inspiration','workspace-assets-download','workspace-assets-upload','workspace-reports-view','view-production-team'].includes(permission)) || (permission === 'workspace-ai' && account) || (permission === 'workspace-inspiration' && !client && account?.roles?.includes('viola-staff')) || admin || (!['workspace-memory', 'workspace-developer'].includes(permission) && (permission !== 'workspace-ai' || client || account?.roles.includes('viola-staff')) && account?.permissions?.includes(permission)));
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
    if (tab === 'bio-link') return bio;
    if (['branding-presentation', 'font-studio'].includes(tab)) return false;
    const permission = toolPermissions[tab];
    if (permission) return can(permission);
    if (tab === 'activity-log') return Boolean(account);
    if (tab === 'production') return !client && can('view-production-team');
    if (['activity-log', 'telegram-settings', 'users', 'roles', 'calendar-settings', 'notifications-dashboard', 'story-settings'].includes(tab)) return false;
    if (tab === 'logo-brief' || tab === 'social-brief') return Boolean(account);
    return Boolean(account);
  };
  const canOpenCalendar = (section: string) => {
    if (admin || section === 'calendar') return true;
    if (section === 'spaces') return !client && Boolean(account?.roles.some(role => ['viola-staff', 'manager', 'content-writer'].includes(role))) && can('workspace-spaces');
    if (section === 'production') return canOpenTab('production');
    if (section === 'reports') return Boolean(account);
    return false;
  };
  return { admin, client, restricted, can, canOpenTab, canOpenCalendar };
}
