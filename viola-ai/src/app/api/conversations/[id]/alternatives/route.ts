import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  if (!await prisma.conversation.findFirst({ where: { id, ...await ownedConversationScope(user) }, select: { id: true } })) return Response.json({ error: 'Conversation not found.' }, { status: 404 });
  const alternatives = await prisma.chatSnapshot.findMany({ where: { conversationId: id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, label: true, createdAt: true } });
  return Response.json({ alternatives }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: Request, { params }: Context) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const { snapshotId } = await request.json().catch(() => ({}));
  if (typeof snapshotId !== 'string' || !snapshotId) return Response.json({ error: 'Choose a saved alternative.' }, { status: 400 });
  try {
    const result = await prisma.$transaction(async tx => {
      const chat = await tx.conversation.findFirst({ where: { id, ...await ownedConversationScope(user) }, select: { id: true } });
      if (!chat) return null;
      const snapshot = await tx.chatSnapshot.findFirst({ where: { id: snapshotId, conversationId: id } });
      if (!snapshot) return null;
      const incoming = JSON.parse(snapshot.messages) as Array<{ id: string; role: string; content: string; toolCalls: string | null; tokenCount: number | null; createdAt: string; attachmentIds: string[] }>;
      if (!Array.isArray(incoming) || incoming.some(row => !row || typeof row.id !== 'string' || typeof row.content !== 'string' || !Array.isArray(row.attachmentIds))) throw new Error('Invalid saved alternative');
      const current = await tx.message.findMany({ where: { conversationId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { attachments: { select: { id: true } } } });
      const allAttachmentIds = incoming.flatMap(row => row.attachmentIds);
      if (new Set(allAttachmentIds).size !== allAttachmentIds.length) throw new Error('Duplicate attachment');
      if (allAttachmentIds.length && await tx.attachment.count({ where: { id: { in: allAttachmentIds }, conversationId: id, userId: user.id } }) !== allAttachmentIds.length) throw new Error('Saved attachment unavailable');
      const currentAttachmentIds = current.flatMap(row => row.attachments.map(file => file.id));
      await tx.chatSnapshot.create({ data: { conversationId: id, label: 'Previous version', messages: JSON.stringify(current.map(row => ({ id: row.id, role: row.role, content: row.content, toolCalls: row.toolCalls, tokenCount: row.tokenCount, createdAt: row.createdAt, attachmentIds: row.attachments.map(file => file.id) }))) } });
      await tx.message.deleteMany({ where: { conversationId: id } });
      if (currentAttachmentIds.length) await tx.attachment.updateMany({ where: { id: { in: currentAttachmentIds }, conversationId: id, userId: user.id }, data: { messageId: null } });
      for (const row of incoming) {
        await tx.message.create({ data: { id: row.id, conversationId: id, role: row.role, content: row.content, toolCalls: row.toolCalls, tokenCount: row.tokenCount, createdAt: new Date(row.createdAt) } });
        if (row.attachmentIds.length) await tx.attachment.updateMany({ where: { id: { in: row.attachmentIds }, conversationId: id, userId: user.id }, data: { messageId: row.id } });
      }
      await tx.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
      return true;
    }, { timeout: 30000 });
    return result ? Response.json({ success: true }) : Response.json({ error: 'Alternative not found.' }, { status: 404 });
  } catch {
    return Response.json({ error: 'Could not restore this alternative. The current conversation was not changed.' }, { status: 500 });
  }
}
