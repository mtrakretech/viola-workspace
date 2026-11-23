export function canUseWorkspaceAI(user: { role: string; workspaceRoles?: string[]; workspacePermissions?: string[] }): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.workspaceRoles !== undefined && !user.workspaceRoles.some(role => ['viola-staff', 'client'].includes(role))) return false;
  if (user.workspacePermissions !== undefined) return user.workspacePermissions.includes('workspace-ai');
  return user.workspaceRoles === undefined;
}

export function canUseWorkspaceMemory(user: { role: string; workspaceRoles?: string[]; workspacePermissions?: string[] }): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.workspaceRoles !== undefined) return false;
  if (user.workspacePermissions !== undefined) return user.workspacePermissions.includes('workspace-memory');
  return user.workspaceRoles === undefined;
}

export function canUseWorkspaceDeveloper(user: { role: string; workspaceRoles?: string[]; workspacePermissions?: string[] }): boolean {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.workspaceRoles !== undefined) return false;
  if (user.workspacePermissions !== undefined) return user.workspacePermissions.includes('workspace-developer');
  return user.workspaceRoles === undefined;
}
