const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const source=fs.readFileSync('src/components/branding/SectionAppearanceEditor.tsx','utf8');
const start=source.indexOf('.filter(([,entry])=> {')+'.filter('.length;
const end=source.indexOf(').filter(([key])',start);
const predicate=source.slice(start,end);
const code=ts.transpile('const match = '+predicate,{target:ts.ScriptTarget.ES2022});
for(const [section,file] of [
 ['production','clients__calendar/cc_mtr_1/resources/js/Components/DatePopover.tsx'],
 ['calendar','clients__calendar/cc_mtr_1/resources/js/Components/TaskFormFields.tsx'],
 ['dashboard','clients__calendar/cc_mtr_1/resources/js/Layouts/AuthenticatedLayout.tsx'],
 ['social-brief','clients__calendar/cc_mtr_1/public/social-brief/app.js'],
 ['inspiration','src/components/tools/InspirationFormModal.tsx'],
 ['inspiration','src/components/tools/ClientInspirationModal.tsx'],
 ['branding','branding-viola/public/index.php'],
 ['monthly-report','clientreport_violakrd/index.html'],
 ['activity','clients__calendar/cc_mtr_1/resources/js/Pages/ActivityLogs/Index.tsx'],
 ['production','clients__calendar/cc_mtr_1/resources/js/Pages/ProductionTeam/Show.tsx'],
 ['telegram','clients__calendar/cc_mtr_1/resources/js/Pages/Settings/Telegram.tsx'],
 ['social-brief','clients__calendar/cc_mtr_1/resources/views/brief/wizard.blade.php'],
 ['ai','viola-ai/src/components/chat/ChatArea.tsx'],
 ['bio-link','link-violakrd/src/app/admin/panels.tsx']
]){
 const context={section,entry:{file}};vm.createContext(context);vm.runInContext(code+';result=match([null,entry]);',context);
 assert.equal(context.result,true,section+' hides its own controls');
 context.entry={file:'unrelated/example.tsx'};vm.runInContext('result=match([null,entry]);',context);assert.equal(context.result,false);
}
console.log('Embedded text section ownership checked.');

const catalog={...JSON.parse(fs.readFileSync('src/components/branding/interface-copy.json')),...JSON.parse(fs.readFileSync('src/components/branding/interface-labels.json'))};
const sections=Object.keys(JSON.parse(fs.readFileSync('src/components/branding/section-color-sources.json')));
for(const entry of Object.values(catalog)){const context={entry,section:''};vm.createContext(context);vm.runInContext(code,context);assert.ok(sections.some(section=>{context.section=section;return vm.runInContext('match([null,entry])',context);}),entry.file+' has no editor section');}
console.log('Every catalogued interface label has an editor section.');
