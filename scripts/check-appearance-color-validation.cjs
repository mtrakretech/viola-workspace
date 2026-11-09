const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript'),vm=require('node:vm');
const source=fs.readFileSync('src/components/branding/SectionAppearanceEditor.tsx','utf8'),start=source.indexOf('function validOverride('),end=source.indexOf('function contrast(',start);
const context={CSS:{supports:()=>true}};vm.createContext(context);vm.runInContext(ts.transpile(source.slice(start,end)),context);
for(const value of ['', '#fff','#12345678','rgba(1, 2, 3, .5)','oklch(98% 0 none)','transparent','currentColor'])assert.ok(context.validOverride(value),value);
for(const value of ['red','inherit','var(--anything)','color-mix(in srgb, red, blue)','red; background: url(x)'])assert.equal(context.validOverride(value),false,value);
console.log('Editor color syntax matches supported server formats.');
