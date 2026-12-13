import { attachmentPath } from '@/lib/attachment-path';
import crypto from 'crypto';
import { readOffice } from './office-files';
import path from 'path';
import sharp from 'sharp';
import { mkdir, writeFile, readFile, unlink } from 'fs/promises';
import { existsSync } from 'fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createWorker } from 'tesseract.js';
import { createCanvas } from '@napi-rs/canvas';

export const DEFAULT_MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;
export const UPLOAD_PROCESSING_ERROR = '[Viola: text extraction failed]';
const MAX_OCR_TEXT_CHARS = 100_000;
const MAX_PDF_OCR_PAGES = 5;
const ocrLanguagePath = process.env.OCR_LANG_PATH || path.join(process.cwd(), 'ocr-data');

export type UploadSettings = { maxBytes: number; allowedMimeTypes: string[] };
export const DEFAULT_UPLOAD_SETTINGS: UploadSettings = {
  maxBytes: DEFAULT_MAX_UPLOAD_BYTES,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain'],
};

async function extractImageText(buffer: Buffer) {
  if (!existsSync(path.join(ocrLanguagePath, 'eng.traineddata.gz'))) {
    throw new Error('Local OCR language data is missing. Run npm run setup:ocr before enabling uploads.');
  }
  const worker = await createWorker('eng', 1, { langPath: ocrLanguagePath, cachePath: path.join(process.cwd(), '.ocr-cache') });
  try {
    const { data } = await worker.recognize(buffer);
    return data.text.trim().slice(0, MAX_OCR_TEXT_CHARS);
  } finally {
    await worker.terminate();
  }
}

export async function getUploadSettings(prisma: { systemSetting: any }): Promise<UploadSettings> {
  const stored = await prisma.systemSetting.findUnique({ where: { key: 'UPLOAD_SETTINGS' } });
  if (!stored?.value) return DEFAULT_UPLOAD_SETTINGS;
  try {
    const parsed = JSON.parse(stored.value);
    return { maxBytes: Number.isInteger(parsed.maxBytes) && parsed.maxBytes > 0 ? parsed.maxBytes : DEFAULT_MAX_UPLOAD_BYTES, allowedMimeTypes: DEFAULT_UPLOAD_SETTINGS.allowedMimeTypes };
  } catch { return DEFAULT_UPLOAD_SETTINGS; }
}

export async function storeUpload(userId: string, file: File, settings: UploadSettings, asyncOcr = false) {
  if (file.size === 0 || file.size > settings.maxBytes) throw new Error(`File must be between 1 byte and ${Math.floor(settings.maxBytes / 1024 / 1024)} MB.`);
  const office = /\.(docx|xlsx)$/i.test(file.name);
  const textExtension = /\.(txt|md|markdown|csv|tsv|json|jsonl|yaml|yml|xml|html|css|js|jsx|ts|tsx|py|sql|log|svg|ini|toml|rtf|srt|vtt|sh|php|rb|go|java|rs|c|cpp|h)$/i.test(file.name);
  const extensionType = /\.png$/i.test(file.name) ? 'image/png' : /\.jpe?g$/i.test(file.name) ? 'image/jpeg' : /\.webp$/i.test(file.name) ? 'image/webp' : /\.gif$/i.test(file.name) ? 'image/gif' : /\.pdf$/i.test(file.name) ? 'application/pdf' : textExtension ? 'text/plain' : '';
  const declaredType = settings.allowedMimeTypes.includes(file.type) && file.type !== 'text/plain' ? file.type : extensionType || (file.type === 'text/plain' ? 'text/plain' : '');
  if (!office && !settings.allowedMimeTypes.includes(declaredType)) throw new Error('Supported files: images, PDF, DOCX, XLSX and UTF-8 text.');
  const buffer = Buffer.from(await file.arrayBuffer());
  let width: number | undefined;
  let height: number | undefined;
  let extractedText: string | undefined;
  const isPdf = declaredType === 'application/pdf';
  if (office) {
    extractedText = await readOffice(buffer, file.name.toLowerCase());
  } else if (declaredType.startsWith('image/')) {
    const image = sharp(buffer, { limitInputPixels: MAX_IMAGE_PIXELS, animated: false, failOn: 'error' });
    const metadata = await image.metadata();
    const expected = ({ 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' } as Record<string, string>)[declaredType];
    if (metadata.format !== expected || !metadata.width || !metadata.height) throw new Error('Image content does not match its file type.');
    // Decode the image to reject truncated or invalid bytes; the original is stored unchanged.
    await image.stats();
    width = metadata.width; height = metadata.height;
    if (!asyncOcr) extractedText = await extractImageText(buffer);
  } else if (isPdf) {
    if (buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error('File content does not match its PDF type.');
    const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise;
    try { if (pdf.numPages > 50) throw new Error('PDFs are limited to 50 pages.'); } finally { await pdf.destroy(); }
    if (!asyncOcr) extractedText = await extractPdfText(buffer);
  } else {
    try { extractedText = new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { throw new Error('Text files must use UTF-8 encoding.'); }
    if (extractedText.includes('\0')) throw new Error('Binary files are not supported as text.');
    extractedText = extractedText.slice(0, MAX_OCR_TEXT_CHARS);
  }
  const extension = office ? (file.name.toLowerCase().endsWith(".docx") ? ".docx" : ".xlsx") : isPdf ? '.pdf' : declaredType === 'image/png' ? '.png' : declaredType === 'image/gif' ? '.gif' : declaredType === 'image/webp' ? '.webp' : declaredType === 'image/jpeg' ? '.jpg' : '.txt';
  const relativePath = path.posix.join(userId, `${crypto.randomUUID()}${extension}`);
  const destination = attachmentPath(relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, buffer, { flag: 'wx' });
  try {
    const stored = await readFile(destination);
    if (stored.length !== buffer.length || !crypto.timingSafeEqual(crypto.createHash('sha256').update(stored).digest(), crypto.createHash('sha256').update(buffer).digest())) throw new Error('Stored file failed integrity verification.');
  } catch (error) { await unlink(destination).catch(() => {}); throw error; }
  return { relativePath, width, height, isPdf, mimeType: office ? (extension === ".docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") : declaredType, extractedText };
}

async function extractPdfText(buffer: Buffer) {
  const pdf = await getDocument({ data: new Uint8Array(buffer) }).promise;
  if (pdf.numPages > 50) throw new Error('PDFs are limited to 50 pages.');
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let pageText = content.items.map((item: any) => ('str' in item ? item.str : '')).join(' ').trim();
    if (pageText.length < 20 && pageNumber <= MAX_PDF_OCR_PAGES) {
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      await page.render({ canvas: canvas as any, canvasContext: canvas.getContext('2d') as any, viewport }).promise;
      pageText = await extractImageText(canvas.toBuffer('image/png'));
    }
    pages.push(pageText);
    if (pages.join('\n').length > MAX_OCR_TEXT_CHARS) break;
  }
  return pages.join('\n').slice(0, MAX_OCR_TEXT_CHARS);
}

export async function processStoredUpload(relativePath: string, mimeType: string) {
  const buffer = await readFile(attachmentPath(relativePath));
  return mimeType === 'application/pdf' ? extractPdfText(buffer) : extractImageText(buffer);
}
