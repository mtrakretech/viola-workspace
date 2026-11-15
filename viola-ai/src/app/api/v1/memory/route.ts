import { NextResponse } from 'next/server';
import { authenticateApiKey, auditApiAccess } from '@/lib/api-key';
import { memoryList, memoryRead, memoryWrite, memoryDelete } from '@/lib/memory/tools';
import { z } from 'zod';
import { allowedClientPaths } from '@/lib/memory/workspace-paths';

const writeSchema = z.object({ path: z.string(), content: z.string(), if_version: z.string() });

export async function GET(request: Request) {
  const principal = await authenticateApiKey(request, 'memory:read');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const path = new URL(request.url).searchParams.get('path');
  const allowed = await allowedClientPaths(request);
  if (path && !allowed(path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });
  const result = path ? await memoryRead(principal.user.id, path) : await memoryList(principal.user.id);
  if (!path && Array.isArray(result.data)) result.data = result.data.filter((file: { path: string }) => allowed(file.path));
  await auditApiAccess(principal, path ? 'memory.read' : 'memory.list', result.success, path || undefined);
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 404 });
  return NextResponse.json(path ? { file: result.data } : { files: result.data || [] });
}

export async function POST(request: Request) {
  const principal = await authenticateApiKey(request, 'memory:write');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = writeSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid request.' }, { status: 400 });
  if (!(await allowedClientPaths(request))(parsed.data.path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });
  const result = await memoryWrite(principal.user.id, parsed.data.path, parsed.data.content, parsed.data.if_version, `API_KEY:${principal.apiKeyId}`);
  await auditApiAccess(principal, 'memory.write', result.success, parsed.data.path);
  if (!result.success) return NextResponse.json({ error: result.error, details: result }, { status: 400 });
  return NextResponse.json({ success: true, version: result.current_version });
}

export async function DELETE(request: Request) {
  const principal = await authenticateApiKey(request, 'memory:write');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(request.url);
  const path = url.searchParams.get('path');
  const version = url.searchParams.get('if_version');
  if (!path || !version) return NextResponse.json({ error: 'path and if_version are required.' }, { status: 400 });
  if (!(await allowedClientPaths(request))(path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });
  const result = await memoryDelete(principal.user.id, path, version, `API_KEY:${principal.apiKeyId}`);
  await auditApiAccess(principal, 'memory.delete', result.success, path);
  if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ success: true });
}
