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
    return file ? Response.json({file},{headers}) : Response.json({error:'File not found'},{status:404,headers});
  }
  const files = await prisma.chatArtifact.findMany({where:{conversationId:chat.id},orderBy:{name:'asc'},select:{name:true,updatedAt:true}});
  return Response.json({files},{headers});
}

export async function PUT(request: Request, context: Context) {
  const chat = await ownedConversation(context);
  if (!chat) return Response.json({error:'Chat unavailable'}, {status:404});
  const {name,content} = await request.json().catch(() => ({})) ?? {};
  if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9_.-]{0,110}\.(html|css|js|json|md|txt)$/i.test(name) ||
      typeof content !== 'string' || Buffer.byteLength(content) > 256 * 1024) {
    return Response.json({error:'Use a supported file name and up to 256 KB of text.'},{status:400});
  }
  const key = {conversationId:chat.id,name:name.toLowerCase()};
  const file = await prisma.chatArtifact.upsert({where:{conversationId_name:key},create:{...key,content},update:{content}});
  return Response.json({file},{headers:{'Cache-Control':'private, no-store'}});
}
