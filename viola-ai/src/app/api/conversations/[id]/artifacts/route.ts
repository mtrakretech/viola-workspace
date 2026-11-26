import { validArtifact } from '@/lib/artifact-tools';
import { renderPdf } from '@/lib/pdf-export';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';

type Context = { params: Promise<{id:string}> };

async function ownedConversation({params}: Context) {
  const user = await getAuthenticatedUser();
  if (user?.status !== 'APPROVED') return null;
  return prisma.conversation.findFirst({where:{id:(await params).id,...await ownedConversationScope(user)},select:{id:true}});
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
      const content = pdf ? new Uint8Array(await renderPdf(file.content, file.name)) : file.content;
      return new Response(content, { headers: {
        ...headers, 'Content-Type': pdf ? 'application/pdf' : 'text/plain; charset=utf-8',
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
  const file = await prisma.chatArtifact.upsert({where:{conversationId_name:key},create:{...key,content},update:{content}});
  return Response.json({file},{headers:{'Cache-Control':'private, no-store'}});
}
