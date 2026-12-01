import { NextResponse } from 'next/server';
import { getAuthenticatedUser, ownedConversationScope } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const query = new URL(req.url).searchParams;
    const paged = query.get('history') === 'recent';
    const before = query.get('before');
    const conversation = await prisma.conversation.findFirst({where:{id,...await ownedConversationScope(user)}});
    if (!conversation) return NextResponse.json({error:'Conversation not found'}, {status:404});
    if (paged && before && !await prisma.message.findFirst({where:{id:before,conversationId:id},select:{id:true}})) {
      return NextResponse.json({error:'History position not found'}, {status:404});
    }
    const rows = await prisma.message.findMany({
      where:{conversationId:id},
      orderBy:[{createdAt:paged?'desc':'asc'},{id:paged?'desc':'asc'}],
      ...(paged ? {take:41,...(before ? {cursor:{id:before},skip:1} : {})} : {}),
      include:{attachments:{select:{id:true,originalName:true,mimeType:true,sizeBytes:true,width:true,height:true}}},
    });
    const messages = paged ? rows.slice(0,40).reverse() : rows;
    return NextResponse.json({conversation:{...conversation,messages},before:paged && rows.length > 40 ? messages[0].id : null});
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const { title } = body;
    if (typeof title !== 'string' || !title.trim() || title.length > 200) {
      return NextResponse.json({ error: 'Title must be 1-200 characters.' }, { status: 400 });
    }

    const conversation = await prisma.conversation.findFirst({ where: { id, ...await ownedConversationScope(user) } });
    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const updated = await prisma.conversation.update({
      where: { id },
      data: { title: title.trim() },
    });

    return NextResponse.json({ conversation: updated });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to update conversation' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const conversation = await prisma.conversation.findFirst({ where: { id, ...await ownedConversationScope(user) } });
    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    await prisma.conversation.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to delete conversation' }, { status: 500 });
  }
}
