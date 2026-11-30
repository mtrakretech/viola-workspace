import { attachmentPath } from '@/lib/attachment-path';
import { readFile, unlink } from 'fs/promises';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { UPLOAD_PROCESSING_ERROR } from '@/lib/uploads';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return new Response('Unauthorized', { status: 401 });
  const { id } = await params;
  const attachment = await prisma.attachment.findFirst({ where: { id, userId: user.id, conversation: await ownedConversationScope(user) } });
  if (!attachment) return new Response('Not found', { status: 404 });
  const query = new URL(request.url).searchParams;
  if (query.get('meta') === 'true') return Response.json({ attachment: { id: attachment.id, originalName: attachment.originalName, mimeType: attachment.mimeType, sizeBytes: attachment.sizeBytes, extractedText: attachment.extractedText, processing: attachment.extractedText === null, processingError: attachment.extractedText === UPLOAD_PROCESSING_ERROR } });
  try {
    const file = await readFile(attachmentPath(attachment.storagePath));
    return new Response(file, { headers: { 'Content-Type': attachment.mimeType, 'Content-Disposition': `${query.get('download') === '1' || attachment.mimeType === 'text/plain' ? 'attachment' : 'inline'}; filename="${attachment.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`, 'Cache-Control': 'private, no-store' } });
  } catch { return new Response('Not found', { status: 404 }); }
}

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return new Response('Unauthorized', { status: 401 });
  const { id } = await params;
  const attachment = await prisma.attachment.findFirst({ where: { id, userId: user.id, conversation: await ownedConversationScope(user), messageId: null } });
  if (!attachment) return new Response('Not found', { status: 404 });
  await prisma.attachment.delete({ where: { id } });
  await unlink(attachmentPath(attachment.storagePath)).catch(() => {});
  return Response.json({ success: true });
}
