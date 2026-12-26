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
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid request.' }, { status: 400 });
  if (hasScopedWorkspaceAI(principal.user) || parsed.data.workspaceClientId) {
    const clients = await getWorkspaceClientDirectory(request.headers.get('cookie') || '').catch(() => []);
    if (!clients.some(client => String(client.id) === parsed.data.workspaceClientId)) return NextResponse.json({ error: 'Select an assigned Workspace client.' }, { status: 403 });
  }
  // The admin decides the model; only an administrator can ask for another one.
  const asked = principal.user.role === 'SUPER_ADMIN' ? await prisma.model.findFirst({ where: { id: parsed.data.modelId, isActive: true } }) : null;
  const model = asked || await getDefaultModel(principal.user, parsed.data.workspaceClientId ? 'work' : 'chat');
  if (!model) {
    await auditApiAccess(principal, 'conversations.create', false);
    return NextResponse.json({ error: 'No AI model is switched on.' }, { status: 503 });
  }
  const conversation = await prisma.conversation.create({ data: { userId: principal.user.id, ...parsed.data, modelId: model.id } });
  await auditApiAccess(principal, 'conversations.create', true, conversation.id);
  return NextResponse.json({ conversation }, { status: 201 });
}
