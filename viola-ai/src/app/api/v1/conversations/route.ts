import { NextResponse } from 'next/server';
import { authenticateApiKey, auditApiAccess } from '@/lib/api-key';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { ownedConversationScope, hasScopedWorkspaceAI, getWorkspaceClientDirectory } from '@/lib/auth-user';
import { getDefaultModel } from '@/lib/model-defaults';

const createSchema = z.object({ title: z.string().trim().min(1).max(200), modelId: z.string().trim().min(1).max(191), workspaceClientId: z.string().trim().min(1).max(191).optional() });

export async function GET(request: Request) {
  const principal = await authenticateApiKey(request, 'chat:read');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const conversations = await prisma.conversation.findMany({
    where: await ownedConversationScope(principal.user),
    orderBy: { updatedAt: 'desc' },
    select: { id: true, title: true, modelId: true, createdAt: true, updatedAt: true, _count: { select: { messages: true } } },
  });
  await auditApiAccess(principal, 'conversations.list', true);
  return NextResponse.json({ conversations });
}

export async function POST(request: Request) {
  const principal = await authenticateApiKey(request, 'chat:write');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid request.' }, { status: 400 });
  if (hasScopedWorkspaceAI(principal.user) || parsed.data.workspaceClientId) {
    const clients = await getWorkspaceClientDirectory(request.headers.get('cookie') || '').catch(() => []);
    if (!clients.some(client => String(client.id) === parsed.data.workspaceClientId)) return NextResponse.json({ error: 'Select an assigned Workspace client.' }, { status: 403 });
  }
  const model = await prisma.model.findUnique({ where: { id: parsed.data.modelId } });
  const grant = await prisma.modelGrant.findUnique({ where: { userId_modelId: { userId: principal.user.id, modelId: parsed.data.modelId } } });
  const defaultModel = await getDefaultModel(principal.user);
  if (!model?.isActive || (!grant && principal.user.role !== 'SUPER_ADMIN' && defaultModel?.id !== model.id)) {
    await auditApiAccess(principal, 'conversations.create', false);
    return NextResponse.json({ error: 'Model access denied.' }, { status: 403 });
  }
  const conversation = await prisma.conversation.create({ data: { userId: principal.user.id, ...parsed.data } });
  await auditApiAccess(principal, 'conversations.create', true, conversation.id);
  return NextResponse.json({ conversation }, { status: 201 });
}
