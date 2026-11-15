import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { createHash } from 'crypto';

const path = '/ai-instructions.json';
export async function GET(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const target = new URL(req.url).searchParams.get('userId') || user.id;
  if (target !== user.id && user.role !== 'SUPER_ADMIN') return Response.json({ error: 'Forbidden' }, { status: 403 });
  const file = await prisma.memoryFile.findUnique({ where: { userId_path: { userId: target, path } } });
  let instructions = { behavior: '', custom: '' };
  try { if (file) instructions = JSON.parse(file.content); } catch { /* Ignore invalid data. */ }
  const users = user.role === 'SUPER_ADMIN' ? await prisma.user.findMany({ where: { status: 'APPROVED' }, select: { id: true, displayName: true, email: true }, orderBy: { displayName: 'asc' } }) : [];
  return Response.json({ instructions, users, userId: user.id });
}
export async function PUT(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const target = typeof body.userId === 'string' && body.userId ? body.userId : user.id;
  if (target !== user.id && user.role !== 'SUPER_ADMIN') return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (typeof body.behavior !== 'string' || typeof body.custom !== 'string' || body.behavior.length > 6000 || body.custom.length > 6000) return Response.json({ error: 'Instructions must be at most 6000 characters each.' }, { status: 400 });
  if (!await prisma.user.findUnique({ where: { id: target }, select: { id: true } })) return Response.json({ error: 'User not found' }, { status: 404 });
  const content = JSON.stringify({ behavior: body.behavior, custom: body.custom });
  const version = createHash('sha256').update(content).digest('hex').slice(0, 16);
  await prisma.memoryFile.upsert({ where: { userId_path: { userId: target, path } }, create: { userId: target, path, content, version, sizeBytes: Buffer.byteLength(content) }, update: { content, version, sizeBytes: Buffer.byteLength(content) } });
  return Response.json({ success: true });
}
