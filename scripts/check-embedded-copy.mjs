import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync('src/components/branding/interface-copy.json','utf8'));
const bio=Object.entries(catalog).filter(([,entry])=>entry.file.startsWith('link-violakrd/'));
const ai=Object.entries(catalog).filter(([,entry])=>entry.file.startsWith('viola-ai/'));
assert.ok(bio.length>0 && ai.length>0);
for(const [key,entry] of [...bio,...ai])assert.ok(readFileSync(entry.file,'utf8').includes('data-ui-'+(entry.attribute || 'copy')+'="'+key+'"'));
const bridge=readFileSync('link-violakrd/src/app/admin/workspace-theme.tsx','utf8');
assert.ok(bridge.includes('event.source !== window.parent || !allowed.has(event.origin)'));
assert.ok(bridge.includes('value.length<=500'));
assert.ok(bridge.includes('node.textContent=value'));
assert.ok(!bridge.includes('innerHTML'));
assert.ok(bridge.includes('observer.disconnect(); copy={}; applyCopy();'));
assert.ok(readFileSync('src/components/branding/SectionAppearance.tsx','utf8').includes("copy:saved['bio-link']?.copy || {}"));
console.log(ai.length+' AI and '+bio.length+' Bio Link static text targets checked; bridge boundaries checked.');
// Execute the bridge writer: React's text node must remain attached.
const {default:vm}=await import('node:vm');
const start=bridge.indexOf('const writeText='),end=bridge.indexOf('const applyCopy',start);
const writer=bridge.slice(start,end).replace('(node:HTMLElement,value:string)','(node,value)');
const context={};vm.createContext(context);vm.runInContext(writer+';this.write=writeText;',context);
const text={nodeType:3,nodeValue:'Original'};
const leaf={childNodes:[text],firstChild:text,get textContent(){return text.nodeValue},set textContent(value){throw new Error('Replaced React text node');}};
context.write(leaf,'Custom');assert.equal(text.nodeValue,'Custom');assert.equal(leaf.firstChild,text);
context.write(leaf,'Original');assert.equal(text.nodeValue,'Original');
console.log('Bio Link bridge preserves React text nodes.');
const attributeStart=bridge.indexOf("for(const attribute of ['placeholder'"),attributeEnd=bridge.indexOf("document.querySelectorAll<HTMLElement>('[data-ui-copy]')",attributeStart);
const attributeCode=bridge.slice(attributeStart,attributeEnd).replaceAll('querySelectorAll<HTMLElement>','querySelectorAll').replaceAll(')!]',')]').replaceAll(')!);','));');
for(const attribute of ['placeholder','aria-label','title']){
 const attrs={['data-ui-'+attribute]:'copy-123456789abc'};
 const node={getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,setAttribute:(key,value)=>attrs[key]=value,removeAttribute:key=>delete attrs[key]};
 const context={copy:{'copy-123456789abc':'Custom'},document:{querySelectorAll:selector=>selector==='[data-ui-'+attribute+']'?[node]:[]}};
 vm.createContext(context);vm.runInContext(attributeCode,context);assert.equal(attrs[attribute],'Custom');
 context.copy={};vm.runInContext(attributeCode,context);assert.ok(!(attribute in attrs));
}
console.log('Bio Link reset restores absent attributes.');
