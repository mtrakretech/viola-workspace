import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { storeUpload, DEFAULT_UPLOAD_SETTINGS } from './uploads';

function minimalPdf() {
  let source = '%PDF-1.4\n'; const offsets = [0];
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> /Contents 4 0 R >>', '<< /Length 0 >>\nstream\n\nendstream'];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(source)); source += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(source); source += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) source += `${String(offset).padStart(10, '0')} 00000 n \n`;
  source += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(source);
}

async function main() {
  const user = `attachment-test-${randomUUID()}`;
  try {
    for (const format of ['png', 'jpeg', 'webp', 'gif'] as const) {
      const original = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#89abce' } }).toFormat(format).toBuffer();
      const mime = format === 'jpeg' ? 'image/jpeg' : `image/${format}`;
      const result = await storeUpload(user, new File([original], `sample.${format}`, { type: mime }), DEFAULT_UPLOAD_SETTINGS, true);
      assert.equal(result.mimeType, mime);
      assert.deepEqual(await readFile(`private-uploads/${result.relativePath}`), original, `${format} bytes must remain unchanged`);
    }
    const pdf = minimalPdf();
    const storedPdf = await storeUpload(user, new File([pdf], 'sample.pdf', { type: 'application/pdf' }), DEFAULT_UPLOAD_SETTINGS, true);
    assert.deepEqual(await readFile(`private-uploads/${storedPdf.relativePath}`), pdf);
    await assert.rejects(() => storeUpload(user, new File([Buffer.from('%PDF-not-a-real-pdf')], 'bad.pdf', { type: 'application/pdf' }), DEFAULT_UPLOAD_SETTINGS, true));
    const text = Buffer.from('name,city\nViola,Erbil\n', 'utf8');
    const storedText = await storeUpload(user, new File([text], 'notes.csv', { type: 'text/csv' }), DEFAULT_UPLOAD_SETTINGS, true);
    assert.deepEqual(await readFile(`private-uploads/${storedText.relativePath}`), text);
    assert.equal(storedText.extractedText, text.toString());
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'white' } }).png().toBuffer();
    await assert.rejects(() => storeUpload(user, new File([png], 'wrong.jpg', { type: 'image/jpeg' }), DEFAULT_UPLOAD_SETTINGS, true));
    await assert.rejects(() => storeUpload(user, new File([Buffer.from([0xff, 0x00, 0x11])], 'binary.txt', { type: 'text/plain' }), DEFAULT_UPLOAD_SETTINGS, true));
    await assert.rejects(() => storeUpload(user, new File([Buffer.from('not an image')], 'bad.png', { type: 'image/png' }), DEFAULT_UPLOAD_SETTINGS, true));
    console.log('attachment integrity checks passed');
  } finally { await rm(`private-uploads/${user}`, { recursive: true, force: true }); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
