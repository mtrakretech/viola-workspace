import { getDefaultModel } from '@/lib/model-defaults';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { ChatArea } from '@/components/chat/ChatArea';
import { redirect, notFound } from 'next/navigation';
import { MessageProps } from '@/components/chat/MessageItem';

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED') {
    redirect('/login');
  }

  const { id } = await params;

  const conversation = await prisma.conversation.findFirst({
    where: { id, ...await ownedConversationScope(user) },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { attachments: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true } } },
      },
    },
  });

  if (!conversation || conversation.userId !== user.id) {
    notFound();
  }

  // Fetch granted models
  let models: { modelId: string; displayName: string; contextSize?: number | null; supportsTools?: boolean }[] = [];

  if (user.role === 'SUPER_ADMIN') {
    const allModels = await prisma.model.findMany({
      where: { isActive: true },
      orderBy: { id: 'asc' },
    });
    models = allModels.map((m) => ({
      modelId: m.id,
      displayName: m.name || m.id,
      contextSize: m.contextSize,
      supportsTools: m.supportsTools,
    }));
  } else {
    const grants = await prisma.modelGrant.findMany({
      where: {
        userId: user.id,
        model: { isActive: true },
      },
      include: { model: true },
      orderBy: { displayName: 'asc' },
    });
    models = grants.map((g) => ({
      modelId: g.modelId,
      displayName: g.displayName,
      contextSize: g.model.contextSize,
      supportsTools: g.model.supportsTools,
    }));
  }

  const formattedMessages: MessageProps[] = conversation.messages.map((m) => {
    let toolCalls = undefined;
    if (m.toolCalls) {
      try {
        toolCalls = JSON.parse(m.toolCalls);
      } catch {
        // ignore
      }
    }

    return {
      id: m.id,
      role: m.role as any,
      content: m.content,
      toolCalls,
      tokens: m.tokenCount ? {
        prompt: 0,
        completion: m.tokenCount,
        total: m.tokenCount,
        cost: (m.tokenCount / 1000000) * 0.15,
      } : undefined,
      modelId: m.role === 'assistant' ? conversation.modelId : undefined,
      createdAt: m.createdAt,
      attachments: m.attachments,
    };
  });

  const defaultModel = await getDefaultModel(user);
  if (defaultModel) {
    models = [{ modelId: defaultModel.id, displayName: defaultModel.name || defaultModel.id, contextSize: defaultModel.contextSize, supportsTools: defaultModel.supportsTools }, ...models.filter(m => m.modelId !== defaultModel.id)];
  }

  return (
    <ChatArea
      conversationId={conversation.id}
      initialModelId={conversation.modelId}
      initialMessages={formattedMessages}
      models={models}
    />
  );
}
