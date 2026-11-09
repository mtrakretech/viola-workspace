const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const source=fs.readFileSync('src/components/branding/SectionAppearance.tsx','utf8');
const start=source.indexOf("document.querySelectorAll<HTMLElement>('[data-appearance-shell]')"),end=source.indexOf('const liveShellIds=',start);
const code=ts.transpile(source.slice(start,end));
for(const owner of ['assets','inspiration','social-brief',undefined,'invalid']){
 let result;const shell={dataset:{appearanceOwner:owner}},saved={workspace:{id:1},assets:{id:2},inspiration:{id:3},'social-brief':{id:4}};
 vm.runInNewContext(code,{document:{querySelectorAll:()=>({forEach:callback=>callback(shell)})},saved,sections:saved,styleSection:(doc,section,palette,target)=>{result={section,palette,target}}});
 const expected=owner in saved?owner:'workspace';assert.equal(result.section,expected);assert.equal(result.palette,saved[expected]);assert.equal(result.target,shell);
}
for(const [file,owner] of [['tools/ClientAssetsModal.tsx','assets'],['tools/ClientInspirationModal.tsx','inspiration'],['tools/ClientBriefModal.tsx','social-brief']])assert.ok(fs.readFileSync('src/components/'+file,'utf8').includes('data-appearance-owner="'+owner+'"'));
console.log('Global overlay section ownership and Workspace fallback checked.');
assert.ok(source.includes("node.matches('[data-appearance-shell],iframe,"),'Empty overlays must trigger appearance on mount');
assert.ok(source.includes("node.querySelector('[data-appearance-shell],iframe,"));
assert.ok(source.includes("attributeFilter:['data-appearance-shell','data-appearance-owner'"));
console.log('Overlay mount and ownership changes trigger appearance application.');
const cleanupStart=source.indexOf('const liveShellIds='),cleanupEnd=source.indexOf('const frames=',cleanupStart);let removed=[];
vm.runInNewContext(ts.transpile(source.slice(cleanupStart,cleanupEnd)),{document:{querySelectorAll:selector=>selector==='[data-appearance-shell]'?[{dataset:{appearanceShell:'header'}}]:[{id:'section-appearance-header',remove:()=>removed.push('header')},{id:'section-appearance-closed',remove:()=>removed.push('closed')}]}});
assert.deepEqual(removed,['closed']);assert.ok(source.includes('[...record.addedNodes,...record.removedNodes]'));
console.log('Unmounted overlay styles are released; live shell styles remain.');
