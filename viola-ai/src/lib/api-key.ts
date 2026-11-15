import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { takeRateLimit } from '@/lib/rate-limit';
import { getAuthenticatedUser, canUseWorkspaceDeveloper, canUseWorkspaceMemory } from '@/lib/auth-user';

export const API_SCOPES = [
  'chat:read',
  'chat:write',
  'memory:read',
  'memory:write',
  'mcp:use',
  'admin:read',
  'admin:write',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export interface ApiPrincipal {
  apiKeyId: string;
  user: { id: string; email: string; name: string; role: 'SUPER_ADMIN' | 'STAFF'; status: 'APPROVED'; workspaceRoles?: string[]; workspacePermissions?: string[] };
  scopes: ApiScope[];
}

export function createApiKeyValue() {
  const secret = crypto.randomBytes(32).toString('base64url');
  const value = `viola_${secret}`;
  return { value, prefix: value.slice(0, 14), keyHash: crypto.createHash('sha256').update(value).digest('hex') };
}

export async function authenticateApiKey(request: Request, scope: ApiScope): Promise<ApiPrincipal | null> {
  const value = request.headers.get('authorization')?.match(/^Bearer (viola_[A-Za-z0-9_-]+)$/)?.[1];
  if (!value) return null;

  const key = await prisma.apiKey.findUnique({
    where: { keyHash: crypto.createHash('sha256').update(value).digest('hex') },
    include: { user: true },
  });
  if (!key || key.revokedAt || (key.expiresAt && key.expiresAt <= new Date()) || key.user.status !== 'APPROVED') return null;
  // Integrated keys cannot outlive Workspace approval or a role change.
  const workspaceUser = process.env.WORKSPACE_CALENDAR_URL ? await getAuthenticatedUser() : null;
  if (process.env.WORKSPACE_CALENDAR_URL && (!workspaceUser || workspaceUser.id !== key.user.id || workspaceUser.status !== 'APPROVED' || !canUseWorkspaceDeveloper(workspaceUser))) return null;
  const role = workspaceUser?.role ?? key.user.role;
  if (scope.startsWith('memory:') && workspaceUser && !canUseWorkspaceMemory(workspaceUser)) return null;
  if (scope.startsWith('admin:') && role !== 'SUPER_ADMIN') return null;

  const scopes = JSON.parse(key.scopes) as ApiScope[];
  if (!scopes.includes(scope)) return null;
  const limit = scope === 'chat:write' ? 20 : 120;
  if (!takeRateLimit(`api-key:${key.id}`, limit, 60_000).allowed) return null;
  await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return {
    apiKeyId: key.id,
    user: { id: key.user.id, email: key.user.email, name: key.user.displayName, role, status: 'APPROVED', workspaceRoles: workspaceUser?.workspaceRoles, workspacePermissions: workspaceUser?.workspacePermissions },
    scopes,
  };
}

export async function auditApiAccess(principal: ApiPrincipal, action: string, success: boolean, targetId?: string) {
  await prisma.apiAccessLog.create({
    data: { userId: principal.user.id, apiKeyId: principal.apiKeyId, action, targetId, success },
  });
}
