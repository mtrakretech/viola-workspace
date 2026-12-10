import { publicErrorMessage } from '@/lib/safe-error';
import { validArtifact } from '@/lib/artifact-tools';
import { renderPdf } from '@/lib/pdf-export';
import { renderOffice } from '@/lib/office-files';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { pdfImageResolver, validatePdfArtifact } from '@/lib/pdf-images';

type Context = { params: Promise<{id:string}> };

async function ownedConversation({params}: Context) {
  const user = await getAuthenticatedUser();
  if (user?.status !== 'APPROVED') return null;
  return prisma.conversation.findFirst({where:{id:(await params).id,...await ownedConversationScope(user)},select:{id:true,userId:true}});
}

export async function GET(request: Request, context: Context) {
  const chat = await ownedConversation(context);
  if (!chat) return Response.json({error:'Chat unavailable'}, {status:404});
  const name = new URL(request.url).searchParams.get('name');
  const headers = {'Cache-Control':'private, no-store'};
  if (name !== null) {
    const file = await prisma.chatArtifact.findUnique({where:{conversationId_name:{conversationId:chat.id,name}}});
    if (!file) return Response.json({error:'File not found'},{status:404,headers});
    if (new URL(request.url).searchParams.get('download') === '1') {
      const pdf = file.name.endsWith('.pdf');
      const office = /\.(docx|xlsx)$/.test(file.name);
      let content:string|Uint8Array<ArrayBuffer>;
      try { content = pdf ? new Uint8Array(await renderPdf(file.content, file.name,{resolveImage:pdfImageResolver(chat.id,chat.userId)})) : office ? new Uint8Array(await renderOffice(file.name,file.content)) : file.content; }
      catch(error){return Response.json({error:publicErrorMessage(error,'Document could not be rendered. Regenerate the document.')},{status:422,headers});}
      return new Response(content, { headers: {
        ...headers, 'Content-Type': pdf ? 'application/pdf' : office ? (file.name.endsWith('.docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') : 'text/plain; charset=utf-8',
        'Content-Disposition': 'attachment; filename="' + file.name + '"',
        'X-Content-Type-Options': 'nosniff',
      } });
    }
    return Response.json({file},{headers});
  }
  const files = await prisma.chatArtifact.findMany({where:{conversationId:chat.id},orderBy:{name:'asc'},select:{name:true,updatedAt:true}});
  return Response.json({files},{headers});
}

export async function PUT(request: Request, context: Context) {
  const chat = await ownedConversation(context);
  if (!chat) return Response.json({error:'Chat unavailable'}, {status:404});
  const {name,content} = await request.json().catch(() => ({})) ?? {};
  if (!validArtifact(name, content)) {
    return Response.json({error:'Use a supported file name and up to 256 KB of text.'},{status:400});
  }
  const key = {conversationId:chat.id,name:name.toLowerCase()};
  if (/\.(docx|xlsx)$/.test(key.name)) {
    try { await renderOffice(key.name, content); }
    catch { return Response.json({error:'Invalid Office document content.'},{status:400}); }
  }
  if(key.name.endsWith('.pdf')) {
    try { await validatePdfArtifact(content,chat.id,chat.userId); }
    catch(error){return Response.json({error:publicErrorMessage(error,'Invalid PDF layout')},{status:400});}
  }
  const file = await prisma.chatArtifact.upsert({where:{conversationId_name:key},create:{...key,content},update:{content}});
  return Response.json({file},{headers:{'Cache-Control':'private, no-store'}});
}
