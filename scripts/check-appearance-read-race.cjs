const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/components/branding/SectionAppearance.tsx','utf8');
const start=source.indexOf('const load=()=>'),end=source.indexOf('const frameObservers',start);
const pending=[],published=[];
const context={active:true,revision:0,workspaceRequest:()=>new Promise(resolve=>pending.push(resolve)),publish:values=>{context.revision++;published.push(values)}};
vm.createContext(context);vm.runInContext(source.slice(start,end)+'this.load=load;',context);
(async()=>{
 const first=context.load();
 context.publish({profile:{title:'New save'}});
 pending.shift()({sections:{profile:{title:'Stale read'}}});await first;
 assert.equal(published.length,1);assert.equal(published[0].profile.title,'New save');
 const second=context.load();pending.shift()({sections:{profile:{title:'Fresh read'}}});await second;
 assert.equal(published.length,2);assert.equal(published[1].profile.title,'Fresh read');
 console.log('Stale appearance reads cannot overwrite newer saves.');
})().catch(error=>{console.error(error);process.exitCode=1});
