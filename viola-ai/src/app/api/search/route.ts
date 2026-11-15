import { NextResponse } from 'next/server';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user || user.status !== 'APPROVED') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const q = new URL(request.url).searchParams.get('q')?.trim() || '';
  if (q.length < 2 || q.length > 100) return NextResponse.json({ error: 'Query must be 2–100 characters.' }, { status: 422 });
  try {
    const conversations = await prisma.conversation.findMany({where:{...await ownedConversationScope(user),title:{startsWith:q}},take:15,orderBy:{updatedAt:'desc'},select:{id:true,title:true}});
    return NextResponse.json({items:conversations.map(c=>({id:'ai-'+c.id,title:c.title,subtitle:'AI conversation',url:'/?tab=ai&conversation='+encodeURIComponent(c.id)}))}, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({error:'AI search unavailable.'},{status:503}); }
}
