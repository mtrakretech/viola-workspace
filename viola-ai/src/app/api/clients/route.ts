import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser, hasScopedWorkspaceAI, canUseWorkspaceMemory } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/client-create';
import { ensureClientSchema } from '@/lib/ensure-client-schema';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();
  const clients = await prisma.client.findMany({
    where: user.role === 'SUPER_ADMIN' ? undefined : hasScopedWorkspaceAI(user) ? { createdById: user.id } : { OR: [{ createdById: user.id }, { isShared: true }] },
    select: { id: true, name: true, slug: true, description: true, isShared: true }, orderBy: { name: 'asc' },
  });
  return NextResponse.json({ clients });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED' || user.role !== 'SUPER_ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  await ensureClientSchema();
  try {
    const { name, description = '', isShared = false } = await request.json();
    const result = await createClient(user.id, name, { description: String(description), isShared: isShared === true });
    return NextResponse.json(result, { status: result.created ? 201 : 200 });
  } catch (error) { return NextResponse.json({ error: publicErrorMessage(error, 'Unable to create client.') }, { status: 400 }); }
}
