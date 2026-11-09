const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const file='clients__calendar/cc_mtr_1/resources/js/Pages/Reports/Index.tsx',source=fs.readFileSync(file,'utf8');
const start=source.indexOf('const chartText='),end=source.indexOf('// --- Chart Data',start);
const document={documentElement:{dataset:{}}},context={document,themeVersion:0};vm.createContext(context);
vm.runInContext(ts.transpile(source.slice(start,end))+';this.read=chartText;',context);
const key='copy-77ebe2519bef';assert.equal(context.read(key,'Total Tasks'),'Total Tasks');
for(const value of ['All assignments','<img src=x onerror=alert(1)>']){document.documentElement.dataset.appearanceCopy=JSON.stringify({[key]:value});assert.equal(context.read(key,'Total Tasks'),value);}
document.documentElement.dataset.appearanceCopy='{}';assert.equal(context.read(key,'Total Tasks'),'Total Tasks');
document.documentElement.dataset.appearanceCopy='{';assert.equal(context.read(key,'Total Tasks'),'Total Tasks');
console.log('Canvas copy reads overrides as text; reset/malformed data restore defaults.');

for(const value of [123,{},null,'x'.repeat(501)]){document.documentElement.dataset.appearanceCopy=JSON.stringify({[key]:value});assert.equal(context.read(key,'Total Tasks'),'Total Tasks');}
