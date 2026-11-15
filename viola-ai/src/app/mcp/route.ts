import { NextResponse } from 'next/server';
import { authenticateApiKey, auditApiAccess, type ApiScope } from '@/lib/api-key';
import { prisma } from '@/lib/prisma';
import { memoryList, memoryRead, memoryWrite, memoryDelete } from '@/lib/memory/tools';
import { takeRateLimit } from '@/lib/rate-limit';
import { ownedConversationScope, canUseWorkspaceMemory } from '@/lib/auth-user';
import { allowedClientPaths } from '@/lib/memory/workspace-paths';

type RpcRequest = { id?: string | number | null; method?: string; params?: Record<string, unknown> };

function result(id: RpcRequest['id'], value: unknown) {
  return NextResponse.json({ jsonrpc: '2.0', id: id ?? null, result: value });
}

function error(id: RpcRequest['id'], message: string, code = -32602) {
  return NextResponse.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

function hasScope(scopes: ApiScope[], scope: ApiScope) {
  return scopes.includes(scope);
}

const tools = [
  { name: 'conversations_list', description: 'List your Viola conversations.', inputSchema: { type: 'object', properties: {} } },
  { name: 'memory_list', description: 'List your Markdown memory files.', inputSchema: { type: 'object', properties: {} } },
  { name: 'memory_read', description: 'Read a Markdown memory file.', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'memory_write', description: 'Create or update a Markdown memory file. YAML frontmatter is required.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' }, if_version: { type: 'string' } }, required: ['path', 'content', 'if_version'] } },
  { name: 'memory_delete', description: 'Delete one of your Markdown memory files.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, if_version: { type: 'string' } }, required: ['path', 'if_version'] } },
  { name: 'admin_users_list', description: 'Super admin: list users and account state.', inputSchema: { type: 'object', properties: {} } },
  { name: 'admin_conversations_list', description: 'Super admin: list any user conversations. Requires user_id.', inputSchema: { type: 'object', properties: { user_id: { type: 'string' } }, required: ['user_id'] } },
  { name: 'admin_conversation_get', description: 'Super admin: read any conversation and messages. Requires conversation_id.', inputSchema: { type: 'object', properties: { conversation_id: { type: 'string' } }, required: ['conversation_id'] } },
  { name: 'admin_models_list', description: 'Super admin: list all models and availability.', inputSchema: { type: 'object', properties: {} } },
  { name: 'admin_usage_get', description: 'Super admin: usage totals grouped by user/model/key.', inputSchema: { type: 'object', properties: {} } },
];

export async function GET() {
  return NextResponse.json({ name: 'Viola AI MCP', endpoint: 'https://ai.violakrd.com/mcp', transport: 'streamable-http', authentication: 'Authorization: Bearer viola_...' });
}

export async function POST(request: Request) {
  const principal = await authenticateApiKey(request, 'mcp:use');
  if (!principal) return error(null, 'Unauthorized', -32001);
  if (!takeRateLimit(`mcp:${principal.apiKeyId}`, 60, 60_000).allowed) return error(null, 'Rate limit exceeded.', -32029);
  const rpc = await request.json().catch(() => null) as RpcRequest | null;
  if (!rpc?.method) return error(null, 'Invalid JSON-RPC request.');

  if (rpc.method === 'initialize') {
    await auditApiAccess(principal, 'mcp.initialize', true);
    return result(rpc.id, { protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'Viola AI', version: '0.1.0' } });
  }
  if (rpc.method === 'tools/list') {
    await auditApiAccess(principal, 'mcp.tools.list', true);
    return result(rpc.id, { tools });
  }
  if (rpc.method !== 'tools/call') return error(rpc.id, 'Method not found.', -32601);

  const name = rpc.params?.name;
  const args = (rpc.params?.arguments || {}) as Record<string, string>;
  if (typeof name !== 'string') return error(rpc.id, 'Tool name is required.');
  if (name.startsWith('memory_') && !canUseWorkspaceMemory(principal.user)) return error(rpc.id, 'Ask your admin for access to this feature.');
  const allowed = name.startsWith('memory_') ? await allowedClientPaths(request) : null;
  if (allowed && name !== 'memory_list' && (typeof args.path !== 'string' || !allowed(args.path))) return error(rpc.id, 'Memory path unavailable.');
  let data: unknown;
  let success = true;
  if (name === 'conversations_list' && hasScope(principal.scopes, 'chat:read')) {
    data = await prisma.conversation.findMany({ where: await ownedConversationScope(principal.user), orderBy: { updatedAt: 'desc' }, select: { id: true, title: true, modelId: true, updatedAt: true } });
  } else if (name === 'memory_list' && hasScope(principal.scopes, 'memory:read')) {
    data = await memoryList(principal.user.id);
    const listing = data as { data?: { path: string }[]; files?: { path: string }[] };
    if (allowed && Array.isArray(listing.data)) {
      listing.data = listing.data.filter(file => allowed(file.path));
      listing.files = listing.data;
    }
  } else if (name === 'memory_read' && hasScope(principal.scopes, 'memory:read')) {
    data = await memoryRead(principal.user.id, args.path);
  } else if (name === 'memory_write' && hasScope(principal.scopes, 'memory:write')) {
    data = await memoryWrite(principal.user.id, args.path, args.content, args.if_version, `MCP:${principal.apiKeyId}`);
  } else if (name === 'memory_delete' && hasScope(principal.scopes, 'memory:write')) {
    data = await memoryDelete(principal.user.id, args.path, args.if_version, `MCP:${principal.apiKeyId}`);
  } else if (name === 'admin_users_list' && principal.user.role === 'SUPER_ADMIN' && hasScope(principal.scopes, 'admin:read')) {
    data = await prisma.user.findMany({ select: { id: true, email: true, displayName: true, role: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' } });
  } else if (name === 'admin_conversations_list' && principal.user.role === 'SUPER_ADMIN' && hasScope(principal.scopes, 'admin:read')) {
    data = await prisma.conversation.findMany({ where: { userId: args.user_id }, orderBy: { updatedAt: 'desc' }, select: { id: true, title: true, modelId: true, createdAt: true, updatedAt: true } });
  } else if (name === 'admin_conversation_get' && principal.user.role === 'SUPER_ADMIN' && hasScope(principal.scopes, 'admin:read')) {
    data = await prisma.conversation.findUnique({ where: { id: args.conversation_id }, include: { messages: { orderBy: { createdAt: 'asc' } }, user: { select: { id: true, email: true, displayName: true } } } });
  } else if (name === 'admin_models_list' && principal.user.role === 'SUPER_ADMIN' && hasScope(principal.scopes, 'admin:read')) {
    data = await prisma.model.findMany({ orderBy: { id: 'asc' } });
  } else if (name === 'admin_usage_get' && principal.user.role === 'SUPER_ADMIN' && hasScope(principal.scopes, 'admin:read')) {
    data = await prisma.usageEvent.groupBy({ by: ['userId', 'modelId', 'apiKeyId'], _sum: { promptTokens: true, completionTokens: true, costEstimate: true }, _count: { id: true } });
  } else {
    success = false;
    data = { error: 'Unknown tool or missing API-key scope.' };
  }
  await auditApiAccess(principal, `mcp.${name}`, success, args.path);
  return result(rpc.id, { content: [{ type: 'text', text: JSON.stringify(data) }], isError: !success });
}
