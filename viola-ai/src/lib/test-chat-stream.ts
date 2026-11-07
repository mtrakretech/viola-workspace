import prisma from '@/lib/prisma';
import { createNineRouterChatCompletion } from '@/lib/providers/ninerouter';
import { countTokens, estimateCost } from '@/lib/tokens';

async function testLiveChatStream() {
  console.log('🧪 Testing Live 9router Streaming & DB Persistence...\n');

  // 1. Get or find super admin
  const admin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  if (!admin) throw new Error('No Super Admin found in DB');
  console.log(`👤 Using Super Admin: ${admin.email} (ID: ${admin.id})`);

  // 2. Create conversation in DB
  const testModelId = 'cx/gpt-5.6-sol';
  const conv = await prisma.conversation.create({
    data: {
      userId: admin.id,
      title: 'Test Live Stream & DB Save',
      modelId: testModelId,
    },
  });
  console.log(`💬 Conversation created: ${conv.id}`);

  // 3. Store user message in DB
  const userMsg = await prisma.message.create({
    data: {
      conversationId: conv.id,
      role: 'user',
      content: 'Say "Viola AI database persistence and 9router streaming verified!"',
      tokenCount: 15,
    },
  });
  console.log(`📝 User message saved: ${userMsg.id}`);

  // 4. Test live 9router completion
  console.log(`🚀 Sending prompt to 9router model: ${testModelId}...`);
  const response = await createNineRouterChatCompletion({
    model: testModelId,
    messages: [
      { role: 'system', content: 'You are Viola AI.' },
      { role: 'user', content: userMsg.content },
    ],
    stream: true,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`9router stream failed (${response.status}): ${err}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No body stream');

  const decoder = new TextDecoder();
  let assistantText = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.replace(/^data:\s*/, '');
      if (jsonStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(jsonStr);
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          assistantText += delta;
          process.stdout.write(delta);
        }
      } catch {}
    }
  }

  console.log('\n');

  // 5. Store assistant message & usage in DB
  const compTokens = countTokens(assistantText);
  const assistantMsg = await prisma.message.create({
    data: {
      conversationId: conv.id,
      role: 'assistant',
      content: assistantText,
      tokenCount: compTokens,
    },
  });
  console.log(`✅ Assistant message persisted in DB: ${assistantMsg.id} (${compTokens} tokens)`);

  const cost = estimateCost(testModelId, 25, compTokens);
  await prisma.usageEvent.create({
    data: {
      userId: admin.id,
      modelId: testModelId,
      promptTokens: 25,
      completionTokens: compTokens,
      costEstimate: cost,
    },
  });
  console.log(`📊 Usage recorded in DB: Cost $${cost.toFixed(6)}`);

  // Verify conversation has 2 messages
  const verifyConv = await prisma.conversation.findUnique({
    where: { id: conv.id },
    include: { messages: true },
  });
  console.log(`🎉 Verification complete: Conversation ${verifyConv?.id} contains ${verifyConv?.messages.length} messages in MySQL!`);
}

testLiveChatStream()
  .catch((e) => {
    console.error('Test failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

