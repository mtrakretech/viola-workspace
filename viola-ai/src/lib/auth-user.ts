import { headers } from 'next/headers';
import type { Prisma } from '@prisma/client';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canUseWorkspaceAI } from './workspace-permissions';
export { canUseWorkspaceMemory, canUseWorkspaceDeveloper } from './workspace-permissions';

export interface AuthenticatedUser {
  workspaceRoles?: string[];
  workspacePermissions?: string[];
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'STAFF';
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED';
}

export const isWorkspaceClient = (user: AuthenticatedUser) => user.role !== 'SUPER_ADMIN' && Boolean(user.workspaceRoles?.some(role => ['client', 'ai-no-client-info'].includes(role)));
export const hasScopedWorkspaceAI = (user: AuthenticatedUser) => user.role !== 'SUPER_ADMIN'
  && Boolean(user.workspaceRoles?.some(role => ['client', 'ai-no-client-info', 'designer', 'production-team'].includes(role)));

export async function ownedConversationScope(user: AuthenticatedUser): Promise<Prisma.ConversationWhereInput> {
  if (!hasScopedWorkspaceAI(user)) return { userId: user.id };
  const allowed = await getWorkspaceClientDirectory((await headers()).get('cookie') || '').catch(() => []);
  const linked = { workspaceClientId: { in: allowed.map(client => String(client.id)) } };
  return { userId: user.id, OR: [linked, { workspaceClientId: null }] };
}

export async function getWorkspaceClientDirectory(cookie: string) {
  const base = process.env.WORKSPACE_CALENDAR_URL;
  if (!base) return [];
  const response = await fetch(`${base}/workspace/clients?for=ai`, {
    headers: { cookie, accept: 'application/json' }, cache: 'no-store',
    redirect: 'error', signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Workspace client directory unavailable.');
  const data = await response.json();
  const sessionResponse = await fetch(base + '/workspace/session', { headers: { cookie, accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) });
  if (!sessionResponse.ok) throw new Error('Workspace session unavailable.');
  const session = await sessionResponse.json();
  if (session.user?.roles?.includes('ai-no-client-info') && !session.user.roles.includes('super-admin')) return [];
  return (Array.isArray(data.clients) ? data.clients : []) as { id: string; name: string; description?: string }[];
}

/**
 * Returns the currently authenticated user verified against MySQL.
 * Sessions never recreate principals or restore access after deletion.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  try {
    const session = await auth();
    const sessionUser = session?.user as any;
    if (!sessionUser) return null;

    if (!sessionUser.id) return null;
    const dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });

    if (!dbUser) return null;
    let workspaceRoles: string[] | undefined;
    let workspacePermissions: string[] | undefined;
    if (process.env.WORKSPACE_CALENDAR_URL) {
      const requestHeaders = await headers();
      const response = await fetch(`${process.env.WORKSPACE_CALENDAR_URL}/workspace/session`, {
        headers: { cookie: requestHeaders.get('cookie') || '', accept: 'application/json' },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const workspace = await response.json();
      if (!Array.isArray(workspace.user?.roles)) return null;
      workspaceRoles = workspace.user.roles.filter((role: unknown) => typeof role === 'string');
      workspacePermissions = Array.isArray(workspace.user?.permissions) ? workspace.user.permissions.filter((permission: unknown) => typeof permission === 'string') : [];
      if (!canUseWorkspaceAI({ role: workspaceRoles?.includes('super-admin') ? 'SUPER_ADMIN' : 'STAFF', workspaceRoles, workspacePermissions })) return null;
      if (!workspace.user?.id || (dbUser.workspaceUserId
        ? dbUser.workspaceUserId !== String(workspace.user.id)
        : workspace.user.email?.trim().toLowerCase() !== dbUser.email.trim().toLowerCase())) return null;
    }

    return {
      id: dbUser.id,
      workspaceRoles,
      workspacePermissions,
      email: dbUser.email,
      name: dbUser.displayName,
      role: workspaceRoles ? (workspaceRoles.includes('super-admin') ? 'SUPER_ADMIN' : 'STAFF') : dbUser.role,
      status: dbUser.status,
    };
  } catch (err) {
    console.error('Error verifying authenticated user:', err);
    return null;
  }
}
