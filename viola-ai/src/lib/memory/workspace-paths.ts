import { getWorkspaceClientDirectory } from '@/lib/auth-user';
import { validateMemoryPath } from './guardrails';

export async function allowedClientPaths(req: Request) {
  const clients = await getWorkspaceClientDirectory(req.headers.get('cookie') || '').catch(() => []);
  const prefixes = clients.map(client => `/clients/${client.id}/`);
  return (path: string) => {
    const normalized = validateMemoryPath(path);
    return normalized.valid && (!normalized.normalized.startsWith('/clients/') || prefixes.some(prefix => normalized.normalized.startsWith(prefix)));
  };
}
