import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

async function main() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'viola-pdf-images-'));
  const originalUploadRoot = process.env.VIOLA_AI_UPLOAD_DIR;
  process.env.VIOLA_AI_UPLOAD_DIR = directory;
  const { prisma } = await import('./prisma');
  const { pdfImageResolver, validatePdfArtifact } = await import('./pdf-images');
  const originalFind = prisma.attachment.findFirst;
  const originalCount = prisma.attachment.count;
  const image = await sharp({
    create: { width: 64, height: 32, channels: 3, background: '#087f8c' },
  })
    .webp()
    .toBuffer();
  await writeFile(path.join(directory, 'sample.webp'), image);
  prisma.attachment.findFirst = (async ({ where }: any) => {
    assert.equal(where.conversationId, 'fixture');
    assert.equal(where.userId, 'owner');
    if (where.id === 'owned') return { storagePath: 'sample.webp', sizeBytes: image.length };
    if (where.id === 'bad-path') return { storagePath: '../outside.webp', sizeBytes: 12 };
    if (where.id === 'oversized')
      return { storagePath: 'sample.webp', sizeBytes: 25 * 1024 * 1024 };
    return null;
  }) as typeof originalFind;
  prisma.attachment.count = (async ({ where }: any) =>
    where.id.in.every((id: string) => id === 'owned') ? 1 : 0) as typeof originalCount;
  try {
    const resolve = pdfImageResolver('fixture', 'owner');
    const decoded = await resolve('owned');
    assert.ok(decoded);
    assert.equal(decoded.width, 64);
    assert.equal(decoded.height, 32);
    assert.equal((await sharp(decoded.data).metadata()).format, 'png');
    assert.equal(await resolve('foreign'), null);
    assert.equal(await resolve('oversized'), null);
    await assert.rejects(resolve('bad-path'), /Invalid attachment path/);
    await validatePdfArtifact(
      JSON.stringify({
        format: 'viola-document',
        version: 1,
        title: 'Synthetic image fixture',
        blocks: [{ type: 'image', attachmentId: 'owned' }],
      }),
      'fixture',
      'owner',
    );
    await assert.rejects(
      validatePdfArtifact(
        JSON.stringify({
          format: 'viola-document',
          version: 1,
          title: 'Foreign',
          blocks: [{ type: 'image', attachmentId: 'foreign' }],
        }),
        'fixture',
        'owner',
      ),
      /belong/,
    );
    console.log(
      'Owned PDF image decoding, pre-render validation, foreign/oversized denial and safe paths passed.',
    );
  } finally {
    prisma.attachment.findFirst = originalFind;
    prisma.attachment.count = originalCount;
    if (originalUploadRoot === undefined) delete process.env.VIOLA_AI_UPLOAD_DIR;
    else process.env.VIOLA_AI_UPLOAD_DIR = originalUploadRoot;
    await rm(directory, { recursive: true, force: true });
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
