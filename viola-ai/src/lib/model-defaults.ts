import { prisma } from '@/lib/prisma';
import type { AuthenticatedUser } from '@/lib/auth-user';

export type ChatMode = 'chat' | 'work';
export interface ModelDefaults {
  global: string; roles: Record<string, string>; users: Record<string, string>;
  /** Work has its own choices; an empty one means the same as Chat on that level. */
  work?: { global?: string; roles: Record<string, string>; users: Record<string, string> };
  /** Answers when the chosen model fails. */
  backup?: string;
}
export const FIRST_DEFAULTS: ModelDefaults = { global: 'cx/gpt-6-luna', roles: {}, users: {} };

/** Someone with several roles gets the first of these that has its own model (same order as the Models page). */
export const ROLE_ORDER = ['super-admin', 'manager', 'content-writer', 'designer', 'production-team', 'viola-staff', 'employee', 'client'];
const rank = (role: string) => { const index = ROLE_ORDER.indexOf(role); return index < 0 ? ROLE_ORDER.length : index; };

/** Person, then role, then everyone; on each level Work looks at its own choice first. */
export function resolveDefault(config: ModelDefaults, user: AuthenticatedUser, mode: ChatMode = 'chat'): string {
  const work = mode === 'work' ? config.work : undefined;
  const roles = [...(user.workspaceRoles || [user.role])].sort((a, b) => rank(a) - rank(b));
  return work?.users[user.id] || config.users[user.id]
    || roles.map(role => work?.roles[role] || config.roles[role]).find(Boolean)
    || work?.global || config.global;
}

/** Every model the settings point at, so none of them is switched off by accident. */
export function modelsInUse(config: ModelDefaults): string[] {
  return [...new Set([config.global, config.backup, config.work?.global, ...[config.roles, config.users, config.work?.roles, config.work?.users].flatMap(entries => Object.values(entries || {}))].filter((id): id is string => Boolean(id)))];
}

export async function readDefaults(): Promise<ModelDefaults> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: 'MODEL_DEFAULTS' } });
  return setting ? JSON.parse(setting.value) : FIRST_DEFAULTS;
}

/** The model for this person, and the one to try when it fails. */
export async function getModels(user: AuthenticatedUser, mode: ChatMode = 'chat') {
  const config = await readDefaults();
  const ids = [...new Set([resolveDefault(config, user, mode), config.backup, config.global].filter((id): id is string => Boolean(id)))];
  const active = await prisma.model.findMany({ where: { id: { in: ids }, isActive: true } });
  const [model = null] = ids.flatMap(id => active.find(item => item.id === id) || []);
  const backup = active.find(item => item.id === config.backup && item.id !== model?.id) || null;
  return { model, backup };
}
export async function getDefaultModel(user: AuthenticatedUser, mode: ChatMode = 'chat') {
  return (await getModels(user, mode)).model;
}
