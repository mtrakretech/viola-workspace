import { NextResponse } from 'next/server';
import { authenticateApiKey, auditApiAccess } from '@/lib/api-key';
import { prisma } from '@/lib/prisma';
import { ownedConversationScope } from '@/lib/auth-user';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const principal = await authenticateApiKey(request, 'chat:read');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, ...await ownedConversationScope(principal.user) },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  const success = Boolean(conversation);
  await auditApiAccess(principal, 'conversations.get', success, id);
  if (!conversation) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  return NextResponse.json({ conversation });
}
