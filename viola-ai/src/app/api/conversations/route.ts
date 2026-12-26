import { NextResponse } from 'next/server';
import { getAuthenticatedUser, ownedConversationScope, getWorkspaceClientDirectory } from '@/lib/auth-user';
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
  const { title = 'New Conversation', modelId: requested, workspaceClientId } = body;
    if (workspaceClientId != null) {
      const allowed = await getWorkspaceClientDirectory(req.headers.get('cookie') || '').catch(() => []);
      if (typeof workspaceClientId !== 'string' || !allowed.some(client => String(client.id) === workspaceClientId)) return NextResponse.json({ error: 'Select an assigned Workspace client.' }, { status: 403 });
    }

    if (typeof title !== 'string' || !title.trim() || title.length > 200) {
      return NextResponse.json({ error: 'Title must be 1-200 characters.' }, { status: 400 });
    }

    // The admin decides the model; only an administrator can ask for another one.
    const chosen = user.role === 'SUPER_ADMIN' && typeof requested === 'string' && requested ? await prisma.model.findFirst({ where: { id: requested, isActive: true } }) : null;
    const modelId = (chosen || await getDefaultModel(user, workspaceClientId ? 'work' : 'chat'))?.id;
    if (!modelId) return NextResponse.json({ error: 'No AI model is switched on. Ask your admin.' }, { status: 503 });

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
