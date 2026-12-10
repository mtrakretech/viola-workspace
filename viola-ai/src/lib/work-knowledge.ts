export function canShareWork(user: {role: string; workspaceRoles?: string[]}, selectedClient: string, conversationClient: string | null): boolean {
  return ['STAFF', 'SUPER_ADMIN'].includes(user.role) && !user.workspaceRoles?.some(role => ['client', 'ai-no-client-info'].includes(role)) && /^[0-9]{1,12}$/.test(selectedClient) && selectedClient === conversationClient;
}
