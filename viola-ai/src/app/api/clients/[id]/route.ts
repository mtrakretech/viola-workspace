import { NextResponse } from 'next/server';
import { getAuthenticatedUser, hasScopedWorkspaceAI, canUseWorkspaceMemory } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { generateShortHash } from '@/lib/utils';
import { ensureClientSchema } from '@/lib/ensure-client-schema';

async function access(id: string) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!canUseWorkspaceMemory(user)) return { error: NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 }) };
  await ensureClientSchema();
  const client = await prisma.client.findUnique({ where: { id }, include: { files: { orderBy: { path: 'asc' }, include: { revisions: { orderBy: { createdAt: 'desc' }, take: 30 } } } } });
  if (!client || (user.role !== 'SUPER_ADMIN' && client.createdById !== user.id && (hasScopedWorkspaceAI(user) || !client.isShared))) return { error: NextResponse.json({ error: 'Client not found.' }, { status: 404 }) };
  return { user, client };
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await access((await params).id); if ('error' in result) return result.error;
  return NextResponse.json({ client: result.client });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await access((await params).id); if ('error' in result) return result.error;
  if (result.user.role !== 'SUPER_ADMIN' && result.client.createdById !== result.user.id) return NextResponse.json({ error: 'Only the owner or admin can change sharing.' }, { status: 403 });
  const body = await request.json();
  const client = await prisma.client.update({ where: { id: result.client.id }, data: { ...(typeof body.name === 'string' ? { name: body.name.trim() } : {}), ...(typeof body.description === 'string' ? { description: body.description.slice(0, 2000) } : {}), ...(typeof body.isShared === 'boolean' ? { isShared: body.isShared } : {}) } });
  return NextResponse.json({ client });
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await access((await params).id); if ('error' in result) return result.error;
  if (result.user.role !== 'SUPER_ADMIN' && result.client.createdById !== result.user.id) return NextResponse.json({ error: 'Only the owner or admin can edit client files.' }, { status: 403 });
  const { path, content, if_version } = await request.json();
  if (typeof path !== 'string' || typeof content !== 'string' || !path.endsWith('.md')) return NextResponse.json({ error: 'Markdown path and content are required.' }, { status: 400 });
  const file = result.client.files.find((item) => item.path === path);
  if (file && file.version !== if_version) return NextResponse.json({ error: 'Version mismatch.', current: file }, { status: 409 });
  const version = generateShortHash(content + Date.now());
  const saved = file ? await prisma.clientMemoryFile.update({ where: { id: file.id }, data: { content, version, sizeBytes: Buffer.byteLength(content), revisions: { create: { content, version } } } }) : await prisma.clientMemoryFile.create({ data: { clientId: result.client.id, path, content, version, sizeBytes: Buffer.byteLength(content), revisions: { create: { content, version } } } });
  return NextResponse.json({ file: saved, version });
}
