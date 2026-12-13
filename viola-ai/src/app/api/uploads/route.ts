import { publicErrorMessage } from '@/lib/safe-error';
import { attachmentPath } from '@/lib/attachment-path';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { getUploadSettings, storeUpload, processStoredUpload, UPLOAD_PROCESSING_ERROR } from '@/lib/uploads';
import { unlink } from 'fs/promises';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const formData = await request.formData();
  const file = formData.get('file');
  const conversationId = formData.get('conversationId');
   if (!(file instanceof File) || typeof conversationId !== 'string') return NextResponse.json({ error: 'file and conversationId are required.' }, { status: 400 });
  const conversation = await prisma.conversation.findFirst({ where: { id: conversationId, ...await ownedConversationScope(user) } });
  if (!conversation) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  try {
    const stored = await storeUpload(user.id, file, await getUploadSettings(prisma), true);
    const attachment = await prisma.attachment.create({
      data: { conversationId, userId: user.id, originalName: file.name.slice(0, 191), storagePath: stored.relativePath, mimeType: stored.mimeType, sizeBytes: file.size, width: stored.width, height: stored.height, extractedText: stored.extractedText },
      select: { id: true, originalName: true, mimeType: true, sizeBytes: true, width: true, height: true, createdAt: true },
    }).catch(async error => { await unlink(attachmentPath(stored.relativePath)).catch(() => {}); throw error; });
    const processing = stored.extractedText === undefined;
    if (processing) setImmediate(() => processStoredUpload(stored.relativePath, stored.isPdf ? 'application/pdf' : 'image/*').then((extractedText) => prisma.attachment.update({ where: { id: attachment.id }, data: { extractedText } })).catch(() => prisma.attachment.update({ where: { id: attachment.id }, data: { extractedText: UPLOAD_PROCESSING_ERROR } }).catch(() => {})));
    return NextResponse.json({ attachment: { ...attachment, processing } }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: publicErrorMessage(error, 'Upload failed.') }, { status: 400 });
  }
}
