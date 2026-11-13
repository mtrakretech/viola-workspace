import { prisma } from '@/lib/prisma';
import type { AuthenticatedUser } from '@/lib/auth-user';
export interface ModelDefaults { global: string; roles: Record<string, string>; users: Record<string, string> }
export function resolveDefault(config: ModelDefaults, user: AuthenticatedUser): string {
  return config.users[user.id] || (user.workspaceRoles || [user.role]).map(role => config.roles[role]).find(Boolean) || config.global;
}
export async function getDefaultModel(user: AuthenticatedUser) {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'MODEL_DEFAULTS' } });
  const config: ModelDefaults = setting ? JSON.parse(setting.value) : { global: 'cx/gpt-6-luna', roles: {}, users: {} };
  const id = resolveDefault(config, user);
  return id ? prisma.model.findFirst({ where: { id, isActive: true } }) : null;
}
