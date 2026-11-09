const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const source=fs.readFileSync('src/components/branding/SectionAppearance.tsx','utf8');
const start=source.indexOf('function styleSection('),end=source.indexOf('export function AppearanceRuntime',start);
const code=ts.transpile(source.slice(start,end),{target:ts.ScriptTarget.ES2022});
for(const section of ['profile','workspace','ai','calendar']){
 let selector,css='';
 const content={querySelectorAll:()=>[],querySelector:()=>null};
 const style={get textContent(){return css},set textContent(value){css=value}};
 const document={getElementById:()=>style,querySelector:value=>{selector=value;return content},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})},documentElement:{}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};
 vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,section);
 assert.equal(selector,'[data-appearance-section='+section+']');
 context.styleSection(document,section,{tokens:{'--color-white':'#123456'}});
 assert.equal(css,'[data-appearance-section='+section+']{--color-white:#123456;}');
 context.styleSection(document,section);
 assert.equal(css,'');
}
console.log('Runtime section selectors, token application and reset checked.');
// Heading overrides take precedence over leaf copy without oscillating observers.
{
 let css='',writes=0;
 const heading={dataset:{uiCopy:'copy-123456789abc'},get textContent(){return this.value},set textContent(value){writes++;this.value=value},value:'Original'};
 const content={querySelector:selector=>selector.includes('data-section-title')?heading:null,querySelectorAll:selector=>selector==='[data-ui-copy]'?[heading]:[]};
 const style={get textContent(){return css},set textContent(value){css=value}};
 const document={getElementById:()=>style,querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 const palette={title:'Section title',copy:{'copy-123456789abc':'Leaf title'}};
 context.styleSection(document,'profile',palette);context.styleSection(document,'profile',palette);
 assert.equal(heading.textContent,'Section title');assert.equal(writes,1,'Repeated observer pass rewrites heading');
 context.styleSection(document,'profile',{copy:palette.copy});assert.equal(heading.textContent,'Leaf title');
}
console.log('Heading and leaf copy precedence checked.');
// Attribute changes preserve accessible labels, placeholders and tooltip defaults.
for(const attribute of ['placeholder','aria-label','title']){
 const attrs={['data-ui-'+attribute]:'copy-123456789abc',[attribute]:'Original'};
 const node={getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,setAttribute:(key,value)=>attrs[key]=value,removeAttribute:key=>delete attrs[key]};
 const content={querySelector:()=>null,querySelectorAll:selector=>selector==='[data-ui-'+attribute+']'?[node]:[]};
 const style={textContent:''};
 const document={getElementById:()=>style,querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'profile',{copy:{'copy-123456789abc':'Updated'}});assert.equal(attrs[attribute],'Updated');
 context.styleSection(document,'profile');assert.equal(attrs[attribute],'Original');assert.ok(!('data-original-'+attribute in attrs));
}
console.log('Accessible label, placeholder and tooltip apply/reset checked.');
// Persistent header/navigation get Workspace overrides without inheriting page palettes.
for(const name of ['header','navigation']){
 let css='',styleId;
 const shell={dataset:{appearanceShell:name},querySelector:()=>null,querySelectorAll:()=>[]};
 const style={get textContent(){return css},set textContent(value){css=value}};
 const document={getElementById:id=>{styleId=id;return style},body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'workspace',{tokens:{'--color-white':'#abcdef'}},shell);
 assert.equal(styleId,'section-appearance-'+name);
 assert.equal(css,'[data-appearance-shell='+name+']{--color-white:#abcdef;}');
 context.styleSection(document,'workspace',undefined,shell);assert.equal(css,'');
}
console.log('Persistent shell token isolation and reset checked.');
// Include the scoped root itself (navigation's accessible name lives on <nav>).
{
 const attrs={'data-ui-aria-label':'copy-123456789abc','aria-label':'Main Navigation'};
 const shell={dataset:{appearanceShell:'navigation'},matches:selector=>selector==='[data-ui-aria-label]',querySelector:()=>null,querySelectorAll:()=>[],getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,setAttribute:(key,value)=>attrs[key]=value,removeAttribute:key=>delete attrs[key]};
 const document={getElementById:()=>({textContent:''}),body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'workspace',{copy:{'copy-123456789abc':'Workspace navigation'}},shell);
 assert.equal(attrs['aria-label'],'Workspace navigation');
 context.styleSection(document,'workspace',undefined,shell);assert.equal(attrs['aria-label'],'Main Navigation');
}
console.log('Scoped root accessibility override and reset checked.');
// Chart notifications occur once per CSS change, including palette removal.
{
 let css='',events=0;
 const style={get textContent(){return css},set textContent(value){css=value}};
 const content={querySelector:()=>null,querySelectorAll:()=>[]};
 const rootDocument={};
 const frame={getElementById:()=>style,body:content,defaultView:{dispatchEvent:()=>events++,getComputedStyle:()=>({getPropertyValue:()=> '#abcdef'})}};
 const context={document:rootDocument,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 const palette={background:'#123456',surface:'#234567',text:'#ffffff',muted:'#aaaaaa',border:'#333333',accent:'#abcdef',accent_text:'#000000',opacity:50,use_palette:true};
 context.styleSection(frame,'reports',palette);
 assert.ok(css.startsWith('body{'));assert.ok(css.includes('50%,transparent)'));assert.equal(events,1);
 context.styleSection(frame,'reports',palette);assert.equal(events,1,'Unchanged palette emits redraw loop');
 context.styleSection(frame,'reports');assert.equal(events,2);assert.equal(css,'');
 context.styleSection(frame,'reports');assert.equal(events,2);
}
console.log('Embedded palette opacity, chart notifications and reset checked.');
// Duplicate configuration defaults must not hide a section's saved override.
{
 const node={dataset:{uiLabel:'Client'},textContent:'Client'};
 const content={querySelector:()=>null,querySelectorAll:selector=>selector==='[data-ui-label]'?[node]:[]};
 const document={getElementById:()=>({textContent:''}),querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[['label-first',{text:'Client'}],['label-second',{text:'Client'}]]};
 vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'tasks',{copy:{'label-second':'Customer'}});assert.equal(node.textContent,'Customer');
 context.styleSection(document,'tasks',{copy:{}});assert.equal(node.textContent,'Client');
}
console.log('Duplicate configuration-label override and reset checked.');
// Explicit keys isolate identical labels and survive caller-provided wording.
{
 const a={dataset:{uiLabel:'Choose customer',uiLabelKey:'label-a'},textContent:'Choose customer'};
 const b={dataset:{uiLabel:'Client',uiLabelKey:'label-b'},textContent:'Client'};
 const content={querySelector:()=>null,querySelectorAll:s=>s==='[data-ui-label]'?[a,b]:[]};
 const document={getElementById:()=>({textContent:''}),querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[['label-a',{text:'Client'}],['label-b',{text:'Client'}]]};
 vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'tasks',{copy:{'label-a':'Customer'}});
 assert.equal(a.textContent,'Customer');assert.equal(b.textContent,'Client');
 context.styleSection(document,'tasks',{copy:{}});assert.equal(a.textContent,'Choose customer');
}
console.log('Keyed configuration labels isolate duplicates and preserve caller defaults.');
// Text overrides must retain the text node React later updates/removes.
{
 const text={nodeType:3,nodeValue:'Original'};
 const node={dataset:{uiCopy:'copy-123456789abc'},childNodes:[text],firstChild:text,get textContent(){return text.nodeValue},set textContent(value){throw new Error('Replaced React-owned text node');}};
 const content={querySelector:()=>null,querySelectorAll:s=>s==='[data-ui-copy]'||s==='[data-original-ui-text]'?[node]:[]};
 const document={getElementById:()=>({textContent:''}),querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'tasks',{copy:{'copy-123456789abc':'Custom'}});assert.equal(text.nodeValue,'Custom');assert.equal(node.firstChild,text);
 text.nodeValue='React update';context.styleSection(document,'tasks',{copy:{'copy-123456789abc':'Custom'}});assert.equal(text.nodeValue,'Custom');
 context.styleSection(document,'tasks');assert.equal(text.nodeValue,'Original');assert.equal(node.firstChild,text);
}
console.log('Leaf overrides retain React-owned text nodes through update and reset.');
// Reset restores absence, not an empty accessible label that changes semantics.
for(const attribute of ['placeholder','aria-label','title']){
 const attrs={['data-ui-'+attribute]:'copy-123456789abc'};
 const node={getAttribute:key=>attrs[key]??null,hasAttribute:key=>key in attrs,setAttribute:(key,value)=>attrs[key]=value,removeAttribute:key=>delete attrs[key]};
 const content={querySelector:()=>null,querySelectorAll:s=>s==='[data-ui-'+attribute+']'?[node]:[]};
 const document={getElementById:()=>({textContent:''}),querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'profile',{copy:{'copy-123456789abc':'Custom'}});assert.equal(attrs[attribute],'Custom');
 context.styleSection(document,'profile');assert.ok(!(attribute in attrs));assert.ok(!('data-original-'+attribute+'-absent' in attrs));
}
console.log('Attribute reset preserves originally absent accessible semantics.');
// Parent sections must not rewrite nested independently-owned overlay text.
{
 const node={dataset:{uiCopy:'copy-123456789abc'},textContent:'Original',closest:()=>({})};
 const content={querySelector:()=>null,querySelectorAll:s=>s==='[data-ui-copy]'?[node]:[]};
 const document={getElementById:()=>({textContent:''}),querySelector:()=>content,body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'workspace',{copy:{'copy-123456789abc':'Wrong parent'}});assert.equal(node.textContent,'Original');
 const shell={...content,dataset:{appearanceShell:'inspiration'}};node.closest=()=>shell;
 context.styleSection(document,'inspiration',{copy:{'copy-123456789abc':'Right owner'}},shell);assert.equal(node.textContent,'Right owner');
}
console.log('Nested overlay text is isolated from parent section overrides.');
// Outer shells cannot claim nested shell headings or leaf text.
{
 const inner={dataset:{appearanceShell:'inner'}};
 const node={dataset:{uiCopy:'copy-123456789abc'},textContent:'Nested',closest:()=>inner};
 const shell={dataset:{appearanceShell:'outer'},querySelector:()=>node,querySelectorAll:()=>[node]};
 const document={getElementById:()=>({textContent:''}),body:{},defaultView:{dispatchEvent:()=>{},getComputedStyle:()=>({getPropertyValue:()=>''})}};
 const context={document,CSS:{supports:()=>true},CustomEvent:class{},labelEntries:[]};vm.createContext(context);vm.runInContext(code,context);
 context.styleSection(document,'workspace',{title:'Wrong title',description:'Wrong description',copy:{'copy-123456789abc':'Wrong text'}},shell);assert.equal(node.textContent,'Nested');
}
console.log('Nested shell headings and text retain independent ownership.');
