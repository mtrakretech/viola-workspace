import { getDefaultModel } from '@/lib/model-defaults';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { ChatArea } from '@/components/chat/ChatArea';
import { redirect } from 'next/navigation';

export default async function ChatPage() {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED') {
    redirect('/login');
  }

  // Fetch granted models for this user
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

  const defaultModel = await getDefaultModel(user);
  if (defaultModel) {
    models = [{ modelId: defaultModel.id, displayName: defaultModel.name || defaultModel.id, contextSize: defaultModel.contextSize, supportsTools: defaultModel.supportsTools }, ...models.filter(m => m.modelId !== defaultModel.id)];
  }

  const clients = await prisma.client.findMany({
    where: user.role === 'SUPER_ADMIN' ? undefined : { OR: [{ createdById: user.id }, { isShared: true }] },
    select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' },
  });
  return <ChatArea models={models} clients={clients} />;
}
