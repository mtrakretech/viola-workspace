import assert from 'node:assert/strict';
import { prisma } from './prisma';
import { executeArtifactTool, generateChatFile } from './artifact-tools';
import { PDF_LAYOUT_INSTRUCTIONS } from './pdf-document';

// Test the real save/generation functions against isolated storage and a provider fixture.
// No chats, user records, settings, uploads or credentials are written.
async function main() {
  const original = {
    conversation: prisma.conversation.findFirst,
    upsert: prisma.chatArtifact.upsert,
    setting: prisma.systemSetting.findUnique,
    count: prisma.attachment.count,
    fetch: globalThis.fetch,
    key: process.env.NINEROUTER_API_KEY,
  };
  const stored = new Map<string, string>();
  const document = JSON.stringify({
    format: 'viola-document',
    version: 1,
    title: 'Synthetic fixture',
    blocks: [
      { type: 'heading', text: 'Overview' },
      {
        type: 'chart',
        kind: 'bar',
        title: 'SAMPLE',
        labels: ['A', 'B'],
        series: [{ name: 'Sample', values: [2, 4] }],
        source: 'Synthetic test data',
      },
    ],
  });
  let responseBody = JSON.stringify({ name: 'fixture.pdf', content: document });
  let finishReason = 'stop';
  prisma.conversation.findFirst = (async ({ where }: any) =>
    where.id === 'fixture' && where.userId === 'fixture-owner'
      ? { id: 'fixture' }
      : null) as typeof original.conversation;
  prisma.chatArtifact.upsert = (async ({ create }: any) => {
    stored.set(create.name, create.content);
    return create;
  }) as typeof original.upsert;
  prisma.systemSetting.findUnique = (async () => null) as typeof original.setting;
  prisma.attachment.count = (async () => 0) as typeof original.count;
  process.env.NINEROUTER_API_KEY = 'synthetic-not-a-real-key';
  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body));
    const system = body.messages[0].content;
    assert.equal(
      system.split('The following rules apply ONLY').length - 1,
      1,
      'PDF schema must not be duplicated',
    );
    assert.match(system, /continue answering those normally/);
    assert.match(system, /exactly one JSON object with string fields/);
    return Response.json({
      choices: [{ finish_reason: finishReason, message: { content: responseBody } }],
    });
  };
  try {
    const messages = [
      {
        role: 'system' as const,
        content: 'Ordinary chat stays normal. ' + PDF_LAYOUT_INSTRUCTIONS,
      },
      { role: 'user' as const, content: 'Create a synthetic sample PDF.' },
    ];
    const explicit = await generateChatFile(
      'fixture',
      'fixture-owner',
      'fixture-model',
      messages,
      'pdf',
      new AbortController().signal,
    );
    assert.equal(explicit.name, 'fixture.pdf');
    assert.ok(stored.has('fixture.pdf'));
    const tool = await executeArtifactTool('fixture', 'fixture-owner', 'artifact_save', {
      name: 'tool.pdf',
      content: document,
    });
    assert.equal(tool.saved, true);
    assert.match(tool.downloadUrl || '', /tool.pdf/);
    assert.equal(
      (
        await executeArtifactTool('fixture', 'different-owner', 'artifact_save', {
          name: 'denied.pdf',
          content: document,
        })
      ).error,
      'Chat unavailable',
    );
    assert.match(
      (
        await executeArtifactTool('fixture', 'fixture-owner', 'artifact_save', {
          name: 'plain.pdf',
          content: 'Plain text',
        })
      ).error || '',
      /styled blocks/,
    );
    const imageDocument = JSON.stringify({
      format: 'viola-document',
      version: 1,
      title: 'Image test',
      blocks: [{ type: 'image', attachmentId: 'foreign' }],
    });
    assert.match(
      (
        await executeArtifactTool('fixture', 'fixture-owner', 'artifact_save', {
          name: 'foreign.pdf',
          content: imageDocument,
        })
      ).error || '',
      /belong/,
    );
    responseBody = JSON.stringify({ name: 'table.csv', content: 'Category,Value\nSynthetic,2' });
    assert.equal(
      (
        await generateChatFile(
          'fixture',
          'fixture-owner',
          'fixture-model',
          messages,
          'file',
          new AbortController().signal,
        )
      ).name,
      'table.csv',
    );
    responseBody = '{incomplete';
    await assert.rejects(
      generateChatFile(
        'fixture',
        'fixture-owner',
        'fixture-model',
        messages,
        'pdf',
        new AbortController().signal,
      ),
      /complete file/,
    );
    finishReason = 'length';
    await assert.rejects(
      generateChatFile(
        'fixture',
        'fixture-owner',
        'fixture-model',
        messages,
        'pdf',
        new AbortController().signal,
      ),
      /response limit/,
    );
    assert.deepEqual([...stored.keys()], ['fixture.pdf', 'tool.pdf', 'table.csv']);
    console.log(
      'Explicit PDF/file generation, tool saves, scoped ownership, image denial, truncation and prompt-scope checks passed.',
    );
  } finally {
    prisma.conversation.findFirst = original.conversation;
    prisma.chatArtifact.upsert = original.upsert;
    prisma.systemSetting.findUnique = original.setting;
    prisma.attachment.count = original.count;
    globalThis.fetch = original.fetch;
    if (original.key === undefined) delete process.env.NINEROUTER_API_KEY;
    else process.env.NINEROUTER_API_KEY = original.key;
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
