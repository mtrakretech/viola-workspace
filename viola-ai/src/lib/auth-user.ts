import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export interface AuthenticatedUser {
  workspaceRoles?: string[];
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'STAFF';
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED';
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
    if (process.env.WORKSPACE_CALENDAR_URL) {
      const requestHeaders = await headers();
      const response = await fetch(`${process.env.WORKSPACE_CALENDAR_URL}/workspace/session`, {
        headers: { cookie: requestHeaders.get('cookie') || '', accept: 'application/json' },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return null;
      const workspace = await response.json();
      workspaceRoles = Array.isArray(workspace.user?.roles) ? workspace.user.roles.filter((role: unknown) => typeof role === 'string') : undefined;
      if (workspace.user?.email?.trim().toLowerCase() !== dbUser.email.trim().toLowerCase()) return null;
    }

    return {
      id: dbUser.id,
      workspaceRoles,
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
