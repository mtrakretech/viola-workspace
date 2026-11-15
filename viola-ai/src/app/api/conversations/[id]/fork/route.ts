import { attachmentRoot } from '@/lib/attachment-path';
import type { Attachment } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { copyFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request, { params }: { params: Promise<{id:string}> }) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return Response.json({error:'Unauthorized'}, {status:401});
  const { id } = await params;
  const { messageId, edit = false } = await request.json().catch(() => ({}));
  if (typeof messageId !== 'string') return Response.json({error:'Select a saved message.'}, {status:400});
  const copied: string[] = [];
  const root = attachmentRoot;
  try {
    const source = await prisma.conversation.findFirst({
      where: {id, ...await ownedConversationScope(user)},
      include: {messages:{orderBy:[{createdAt:'asc'},{id:'asc'}],include:{attachments:true}}},
    });
    const end = source?.messages.findIndex(message => message.id === messageId) ?? -1;
    if (!source || end < 0) return Response.json({error:'Message not found.'}, {status:404});
    if (edit === true && source.messages[end].role !== "user") return Response.json({error:"Only prompts can be edited."}, {status:400});
    const prefix = source.messages.slice(0,end+1);
    if (prefix.flatMap(message => message.attachments).reduce((total, file) => total + file.sizeBytes, 0) > 200 * 1024 * 1024) {
      return Response.json({error:'This branch contains more than 200 MB of attachments.'}, {status:413});
    }
    type FileCopy = Pick<Attachment, "userId" | "originalName" | "storagePath" | "mimeType" | "sizeBytes" | "width" | "height" | "extractedText">;
    const messages: {message: typeof prefix[number]; attachments: FileCopy[]}[] = [];
    for (const message of prefix) {
      const attachments: FileCopy[] = [];
      for (const file of message.attachments) {
        const from = path.resolve(root,file.storagePath);
        if (file.userId !== user.id || file.conversationId !== id || !from.startsWith(root + path.sep)) throw new Error('Invalid attachment');
        const storagePath = randomUUID();
        const destination = path.join(root,storagePath);
        await copyFile(from,destination);
        copied.push(destination);
        attachments.push({userId:user.id,originalName:file.originalName,storagePath,mimeType:file.mimeType,sizeBytes:file.sizeBytes,width:file.width,height:file.height,extractedText:file.extractedText});
      }
      messages.push({message,attachments});
    }
    const fork = await prisma.$transaction(async tx => {
      const branch = await tx.conversation.create({data:{userId:user.id,modelId:source.modelId,workspaceClientId:source.workspaceClientId,title:('Fork: ' + source.title).slice(0,200)}});
      const draftAttachments = [];
      for (const {message,attachments} of messages) {
        if (edit === true && message.id === messageId) {
          for (const file of attachments) draftAttachments.push(await tx.attachment.create({data:{...file,conversationId:branch.id},select:{id:true,originalName:true,mimeType:true}}));
          continue;
        }
        const saved = await tx.message.create({data:{conversationId:branch.id,role:message.role,content:message.content,toolCalls:message.toolCalls,tokenCount:message.tokenCount,createdAt:message.createdAt}});
        if (attachments.length) await tx.attachment.createMany({data:attachments.map(file=>({...file,conversationId:branch.id,messageId:saved.id}))});
      }
      return {conversationId:branch.id,draftAttachments};
    }, {timeout:30000});
    return Response.json(fork, {status:201});
  } catch {
    await Promise.allSettled(copied.map(file=>unlink(file)));
    return Response.json({error:'Could not fork this conversation.'}, {status:500});
  }
}
