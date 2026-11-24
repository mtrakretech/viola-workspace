const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('clientreport_violakrd/assets/js/app.js','utf8');
const helper=source.match(/function workspaceText\(key, fallback\) \{[\s\S]*?\n\}/)[0];
const document={documentElement:{dataset:{appearanceCopy:'{}'}}},context=vm.createContext({document});
vm.runInContext(helper,context);
const read=()=>vm.runInContext("workspaceText('test','Default')",context);
assert.equal(read(),'Default');
for(const invalid of ['null','{','{"test":null}','{"test":45}','{"test":" "}',JSON.stringify({test:'x'.repeat(501)})]){document.documentElement.dataset.appearanceCopy=invalid;assert.equal(read(),'Default');}
document.documentElement.dataset.appearanceCopy='{"test":"Changed"}';assert.equal(read(),'Changed');
const catalog=JSON.parse(fs.readFileSync('src/components/branding/interface-copy.json'));
const entries=Object.entries(catalog).filter(([,v])=>v.file==='clientreport_violakrd/assets/js/app.js');assert.ok(entries.length>=35);
for(const [key,v]of entries){assert.equal(source.includes(key),!v.retired,key);assert.ok(v.dynamic);}
for(const name of ['summaryPageHtml','clientPageHtml','reportHtml']){
 const line=source.split('\n').find(line=>line.includes('function '+name+'('));assert.ok(!line.includes('workspaceText('),name+' stays document-owned');
}
console.log('Monthly report runtime messages validated; document copy remains isolated.');
const messageHelper=source.match(/function workspaceMessage\(key, fallback, values\) \{[\s\S]*?\n\}/)[0];
vm.runInContext(messageHelper,context);
const message=(values)=>{context.values=values;return vm.runInContext("workspaceMessage('test','Uploaded {value1} of {value2}',values)",context);};
document.documentElement.dataset.appearanceCopy='{}';assert.equal(message([2,5]),'Uploaded 2 of 5');
document.documentElement.dataset.appearanceCopy='{"test":"{value2} total; {value1} done"}';assert.equal(message([2,5]),'5 total; 2 done');
document.documentElement.dataset.appearanceCopy='{"test":"{value1}"}';assert.equal(message(['$&<unsafe>']),'$&<unsafe>');
document.documentElement.dataset.appearanceCopy='{"test":"{value3}"}';assert.equal(message([2,5]),'{value3}');
console.log('Dynamic notification placeholders preserve live values, reordering and literal replacement.');
