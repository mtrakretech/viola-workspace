const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('branding-viola/public/dashboard.js','utf8');
const helper=source.match(/  function copyText\(key, fallback\) \{[\s\S]*?\n  \}/)[0];
const document={documentElement:{dataset:{appearanceCopy:'{}'}}};
const context=vm.createContext({document});vm.runInContext(helper,context);
const read=()=>vm.runInContext("copyText('test', 'Default')",context);
assert.equal(read(),'Default');
for(const invalid of ['bad','null','{"test":4}','{"test":"   "}',JSON.stringify({test:'x'.repeat(501)})]){document.documentElement.dataset.appearanceCopy=invalid;assert.equal(read(),'Default');}
document.documentElement.dataset.appearanceCopy='{"test":"Custom"}';assert.equal(read(),'Custom');
assert.ok(fs.readFileSync('src/components/branding/SectionAppearance.tsx','utf8').includes("section==='branding'"));
console.log('Branding dynamic copy validates overrides and preserves defaults.');
