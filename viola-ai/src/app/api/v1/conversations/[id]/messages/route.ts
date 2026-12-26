import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateApiKey, auditApiAccess } from '@/lib/api-key';
import { prisma } from '@/lib/prisma';
import { createNineRouterChatCompletion, type ChatMessage } from '@/lib/providers/ninerouter';
import { countTokens, estimateCost } from '@/lib/tokens';
import { ownedConversationScope } from '@/lib/auth-user';
import { getDefaultModel } from '@/lib/model-defaults';

const inputSchema = z.object({ message: z.string().trim().min(1).max(20_000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const principal = await authenticateApiKey(request, 'chat:write');
  if (!principal) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = inputSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid message.' }, { status: 400 });
  const { id } = await params;
  const conversation = await prisma.conversation.findFirst({ where: { id, ...await ownedConversationScope(principal.user) } });
  if (!conversation) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
  // The admin decides the model; an administrator keeps the one the conversation was made with.
  const kept = principal.user.role === 'SUPER_ADMIN' ? await prisma.model.findFirst({ where: { id: conversation.modelId, isActive: true } }) : null;
  const model = kept || await getDefaultModel(principal.user, conversation.workspaceClientId ? 'work' : 'chat');
  if (!model) return NextResponse.json({ error: 'No AI model is switched on.' }, { status: 503 });

  await prisma.message.create({ data: { conversationId: id, role: 'user', content: parsed.data.message, tokenCount: countTokens(parsed.data.message) } });
  await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
  const history = (await prisma.message.findMany({ where: { conversationId: id }, orderBy: { createdAt: 'desc' }, take: 16 })).reverse();
  const messages: ChatMessage[] = [
    { role: 'system', content: 'You are Viola AI. Be accurate, direct, and concise.' },
    ...history.map((message) => ({ role: message.role as ChatMessage['role'], content: message.content })),
  ];
  const abortController = new AbortController();
  request.signal.addEventListener('abort', () => abortController.abort(), { once: true });
  const upstream = await createNineRouterChatCompletion({ model: model.id, messages, stream: true }, abortController.signal);
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text();
    await auditApiAccess(principal, 'conversations.messages.create', false, id);
    return NextResponse.json({ error: `Inference failed: ${detail}` }, { status: upstream.status || 502 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let output = '';
      try {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'init', conversationId: id })}\n\n`));
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const data = line.trim().replace(/^data:\s*/, '');
            if (!data || data === '[DONE]') continue;
            try {
              const delta = JSON.parse(data).choices?.[0]?.delta?.content;
              if (delta) {
                output += delta;
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'content', delta })}\n\n`));
              }
            } catch { /* Ignore malformed provider chunks. */ }
          }
        }
        const completionTokens = countTokens(output);
        const assistant = await prisma.message.create({ data: { conversationId: id, role: 'assistant', content: output, tokenCount: completionTokens } });
        const promptTokens = messages.reduce((total, message) => total + countTokens(typeof message.content === 'string' ? message.content : ''), 0);
        const cost = estimateCost(model.id, promptTokens, completionTokens);
        await prisma.usageEvent.create({ data: { userId: principal.user.id, apiKeyId: principal.apiKeyId, modelId: model.id, promptTokens, completionTokens, costEstimate: cost } });
        await auditApiAccess(principal, 'conversations.messages.create', true, id);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'done', messageId: assistant.id, tokens: { prompt: promptTokens, completion: completionTokens, total: promptTokens + completionTokens, cost } })}\n\n`));
      } catch (error) {
        await auditApiAccess(principal, 'conversations.messages.create', false, id).catch(() => {});
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'error', error: publicErrorMessage(error, 'Stream failed.') })}\n\n`));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' } });
}
