import { NextResponse } from 'next/server';
import { getAuthenticatedUser, hasScopedWorkspaceAI, canUseWorkspaceMemory } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { ensureClientSchema } from '@/lib/ensure-client-schema';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();
  const client = await prisma.client.findUnique({ where: { id: (await params).id }, select: { createdById: true, isShared: true, files: { include: { revisions: { orderBy: { createdAt: 'desc' }, take: 20 } } } } });
  if (!client || (user.role !== 'SUPER_ADMIN' && client.createdById !== user.id && (hasScopedWorkspaceAI(user) || !client.isShared))) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return NextResponse.json({ files: client.files });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();
  const client = await prisma.client.findUnique({ where: { id: (await params).id }, include: { files: true } });
  if (!client || (user.role !== 'SUPER_ADMIN' && client.createdById !== user.id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const { fileId, revisionId } = await request.json();
  const file = client.files.find((item) => item.id === fileId);
  if (!file || typeof revisionId !== 'string') return NextResponse.json({ error: 'File or revision not found.' }, { status: 404 });
  const revision = await prisma.clientMemoryRevision.findFirst({ where: { id: revisionId, fileId } });
  if (!revision) return NextResponse.json({ error: 'Revision not found.' }, { status: 404 });
  const version = `${revision.version}-restore`;
  const restored = await prisma.clientMemoryFile.update({ where: { id: fileId }, data: { content: revision.content, version, sizeBytes: Buffer.byteLength(revision.content), revisions: { create: { content: revision.content, version } } } });
  return NextResponse.json({ file: restored });
}
