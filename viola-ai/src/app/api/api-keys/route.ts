import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthenticatedUser, canUseWorkspaceDeveloper } from '@/lib/auth-user';
import { API_SCOPES, createApiKeyValue } from '@/lib/api-key';
import { prisma } from '@/lib/prisma';

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  scopes: z.array(z.enum(API_SCOPES)).min(1).max(API_SCOPES.length),
  neverExpires: z.boolean().optional(),
});

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceDeveloper(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  const keys = await prisma.apiKey.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, prefix: true, scopes: true, expiresAt: true, lastUsedAt: true, revokedAt: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ keys: keys.map((key) => ({ ...key, scopes: JSON.parse(key.scopes) })) });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceDeveloper(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid API key request.' }, { status: 400 });
  if ((parsed.data.scopes.includes('admin:read') || parsed.data.scopes.includes('admin:write')) && user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Only super admins can create admin-scoped keys.' }, { status: 403 });
  }

  const generated = createApiKeyValue();
  const expiresAt = parsed.data.neverExpires ? null : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const key = await prisma.apiKey.create({
    data: { userId: user.id, name: parsed.data.name, prefix: generated.prefix, keyHash: generated.keyHash, scopes: JSON.stringify(parsed.data.scopes), expiresAt },
    select: { id: true, name: true, prefix: true, scopes: true, expiresAt: true, createdAt: true },
  });
  return NextResponse.json({ key: { ...key, scopes: JSON.parse(key.scopes), value: generated.value } }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceDeveloper(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'API key id is required.' }, { status: 400 });
  const result = await prisma.apiKey.updateMany({ where: { id, userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!result.count) return NextResponse.json({ error: 'API key not found.' }, { status: 404 });
  return NextResponse.json({ success: true });
}
