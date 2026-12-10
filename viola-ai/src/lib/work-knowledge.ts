export function canShareWork(user: {role: string; workspaceRoles?: string[]}, selectedClient: string, conversationClient: string | null): boolean {
  return ['STAFF', 'SUPER_ADMIN'].includes(user.role) && !user.workspaceRoles?.includes('client') && /^[0-9]{1,12}$/.test(selectedClient) && selectedClient === conversationClient;
}
