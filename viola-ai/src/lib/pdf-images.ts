import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { attachmentPath } from '@/lib/attachment-path';
import { structuredPdf } from './pdf-document';
import { renderPdf } from './pdf-export';

export async function validatePdfArtifact(content: string, conversationId: string, userId: string) {
  const document = structuredPdf(content);
  if (!document)
    throw new Error(
      'PDF content must be a version-1 viola-document JSON string with styled blocks, not plain text.',
    );
  const ids = [
    ...new Set(
      document.blocks.flatMap((block) => (block.type === 'image' ? [block.attachmentId] : [])),
    ),
  ];
  if (ids.length > 12) throw new Error('Use at most 12 images per PDF.');
  if (ids.length) {
    const count = await prisma.attachment.count({
      where: {
        id: { in: ids },
        conversationId,
        userId,
        mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] },
      },
    });
    if (count !== ids.length)
      throw new Error('PDF images must belong to this user and conversation.');
  }
  // Fail before saving or promising a download if an image or layout cannot render.
  await renderPdf(content, document.title, {
    resolveImage: pdfImageResolver(conversationId, userId),
  });
}

export function pdfImageResolver(conversationId: string, userId: string) {
  return async (id: string) => {
    const attachment = await prisma.attachment.findFirst({
      where: {
        id,
        conversationId,
        userId,
        mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] },
      },
      select: { storagePath: true, sizeBytes: true },
    });
    if (!attachment || attachment.sizeBytes > 24 * 1024 * 1024) return null;
    const input = await readFile(attachmentPath(attachment.storagePath));
    const { data, info } = await sharp(input, { limitInputPixels: 32_000_000 })
      .rotate()
      .resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  };
}
