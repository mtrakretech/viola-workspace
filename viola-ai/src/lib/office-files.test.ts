import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { readOffice, renderOffice } from './office-files';
async function main() {
  for (const [name, content] of [['synthetic.docx', 'Synthetic notes\nApproved draft'], ['synthetic.xlsx', JSON.stringify({rows: [['Synthetic', 'Total'], ['Example', 42], ['Formula text', '=1+1']]})]]) {
    const binary = await renderOffice(name, content);
    assert.equal(binary.subarray(0, 2).toString(), 'PK');
    const text = await readOffice(binary, name);
    assert.match(text, /Synthetic/);
    if (name.endsWith('.xlsx')) assert.ok(text.includes('=1+1'));
  }
  await assert.rejects(() => renderOffice('invalid.xlsx', '{"rows":[[{"formula":"1+1"}]]}'));
  await assert.rejects(() => readOffice(Buffer.from('not a zip'), 'bad.docx'));
  await assert.rejects(() => readOffice(Buffer.from(zipSync({'word/vbaProject.bin': strToU8('blocked')})), 'macro.docx'));
  await assert.rejects(() => readOffice(Buffer.alloc(10 * 1024 * 1024 + 1), 'large.xlsx'));
  console.log('Office roundtrip, literal formulas, malformed archive, macro and size checks passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
