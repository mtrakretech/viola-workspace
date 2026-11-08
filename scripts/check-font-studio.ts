import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { renameFont } from '../src/components/fonts/sfnt';

const zip = await JSZip.loadAsync(await readFile(process.argv[2] || 'poppins.zip'));
const fonts = Object.values(zip.files).filter(file => /\.ttf$/i.test(file.name));
assert(fonts.length > 0);
for (const file of fonts) {
  const input = await file.async('arraybuffer');
  const output = renameFont(input, { 1: 'Viola Test', 5: 'Version 2.000' });
  const view = new DataView(output);
  let sum = 0;
  for (let i = 0; i < output.byteLength; i += 4) sum = (sum + view.getUint32(i)) >>> 0;
  assert.equal(sum, 0xb1b0afba, `${file.name}: checksum`);
  assert.notDeepEqual(new Uint8Array(input), new Uint8Array(output));
}
assert.throws(() => renameFont(new ArrayBuffer(20), { 1: 'Test' }));
console.log(`Validated ${fonts.length} fonts; checksums pass; unsupported format rejected.`);
