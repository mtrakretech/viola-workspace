import assert from 'node:assert/strict';
import { rm } from 'fs/promises';
import sharp from 'sharp';
import { storeUpload, DEFAULT_UPLOAD_SETTINGS } from './uploads';

async function main() {
  const svg = `<svg width="640" height="160" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><text x="32" y="100" font-size="64" font-family="Arial" fill="black">VIOLA OCR 42</text></svg>`;
  const image = await sharp(Buffer.from(svg)).png().toBuffer();
  const file = new File([image], 'ocr-test.png', { type: 'image/png' });
  const userId = 'ocr-smoke-test';
  try {
    const stored = await storeUpload(userId, file, DEFAULT_UPLOAD_SETTINGS);
    assert.match(stored.extractedText || '', /VIOLA\s+OCR\s+42/i);
    console.log('local OCR smoke test passed');
  } finally {
    await rm('private-uploads/ocr-smoke-test', { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
