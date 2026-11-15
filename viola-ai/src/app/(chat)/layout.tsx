import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { redirect } from 'next/navigation';
import { SidebarWrapper } from '@/components/chat/SidebarWrapper';
import { ensureClientSchema } from '@/lib/ensure-client-schema';

export const dynamic = 'force-dynamic';

export default async function ChatLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED') {
    redirect('/login');
  }

  await ensureClientSchema();

  // Fetch conversations for sidebar
  const conversations = await prisma.conversation.findMany({
    where: await ownedConversationScope(user),
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      title: true,
      modelId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const formattedConversations = conversations.map((c) => ({
    id: c.id,
    title: c.title,
    modelId: c.modelId,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <SidebarWrapper
        conversations={formattedConversations}
        user={{
          name: user.name,
          email: user.email,
          role: user.role,
        }}
      />
      <main className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {children}
      </main>
    </div>
  );
}
