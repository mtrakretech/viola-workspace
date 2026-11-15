import { NextResponse } from 'next/server';
import { getAuthenticatedUser, ownedConversationScope, getWorkspaceClientDirectory, hasScopedWorkspaceAI } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { getDefaultModel } from '@/lib/model-defaults';

export async function GET() {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const conversations = await prisma.conversation.findMany({
      where: await ownedConversationScope(user),
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        modelId: true,
        workspaceClientId: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { messages: true },
        },
      },
    });

    return NextResponse.json({ conversations });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch conversations' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
  const { title = 'New Conversation', modelId, workspaceClientId } = body;
    if (workspaceClientId != null || hasScopedWorkspaceAI(user)) {
      const allowed = await getWorkspaceClientDirectory(req.headers.get('cookie') || '').catch(() => []);
      if (typeof workspaceClientId !== 'string' || !allowed.some(client => String(client.id) === workspaceClientId)) return NextResponse.json({ error: 'Select an assigned Workspace client.' }, { status: 403 });
    }

    if (!modelId) {
      return NextResponse.json({ error: 'modelId is required' }, { status: 400 });
    }

    if (typeof title !== 'string' || !title.trim() || title.length > 200) {
      return NextResponse.json({ error: 'Title must be 1-200 characters.' }, { status: 400 });
    }

    const model = await prisma.model.findUnique({ where: { id: modelId } });
    const grant = await prisma.modelGrant.findUnique({ where: { userId_modelId: { userId: user.id, modelId } } });
    if (!model?.isActive || (user.role !== 'SUPER_ADMIN' && !grant && (await getDefaultModel(user))?.id !== modelId)) {
      return NextResponse.json({ error: 'You do not have access to this active model.' }, { status: 403 });
    }

    const conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: title.trim(),
        workspaceClientId,
        modelId,
      },
    });

    return NextResponse.json({ conversation });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to create conversation' }, { status: 500 });
  }
}
