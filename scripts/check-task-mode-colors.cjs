const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),ts=require("../clients__calendar/cc_mtr_1/node_modules/typescript");
const file="clients__calendar/cc_mtr_1/resources/js/lib/taskMode.ts",source=fs.readFileSync(file,"utf8");
const code=ts.transpile(source.slice(source.indexOf("export const TASK_MODE_OPTIONS"),source.indexOf("function isTaskMode")),{module:ts.ModuleKind.CommonJS});
const context={exports:{}};vm.createContext(context);vm.runInContext(code,context);
const catalog=JSON.parse(fs.readFileSync("src/components/branding/interface-colors.json"));
const owners=JSON.parse(fs.readFileSync("src/components/branding/section-color-sources.json"));
for(const option of context.exports.TASK_MODE_OPTIONS){
 const token=option.color.match(/var\((--ui-color-[a-f0-9]{10}), (#[a-f0-9]{6})\)/i);assert.ok(token,option.mode);assert.equal(catalog[token[1]].toLowerCase(),token[2].toLowerCase());
 for(const section of ["dashboard","tasks","calendar","production"])assert.ok(owners[section][token[1]].includes(file));
}
for(const page of ["Dashboard.tsx","Tasks/Index.tsx"]){
 const text=fs.readFileSync("clients__calendar/cc_mtr_1/resources/js/Pages/"+page,"utf8");
 assert.ok(!/getTaskModeColor\([^\n]+\}([0-9a-f]{2})/i.test(text),"Hex suffix breaks configurable colors");
 assert.ok(text.includes(page==='Dashboard.tsx' ? "color-mix(in srgb, ${getTaskModeColor" : "background: getTaskModeColor(actionType)"));
}
console.log("Task mode tokens, ownership and alpha composition checked.");
const fields=fs.readFileSync('clients__calendar/cc_mtr_1/resources/js/Components/TaskFormFields.tsx','utf8');
assert.ok(!fields.includes("color: active ? '#fff'"),'Selected control foreground remains hardcoded');
assert.equal((fields.match(/color: active \? 'var\(--ui-color-/g)||[]).length,1);
console.log('Selected task control foregrounds are independently tokenized.');
const reports=fs.readFileSync('clients__calendar/cc_mtr_1/resources/js/Pages/Reports/Index.tsx','utf8');
assert.ok(reports.includes("ChartJS.defaults.color = chartColor('--ui-color-177804c225'"));
assert.ok(reports.includes('ChartJS.defaults.font.family = getComputedStyle(document.body).fontFamily'));
assert.ok(!reports.includes("'Inter', sans-serif"));
console.log('Report chart default text follows section color and workspace font.');
const copyCatalog=JSON.parse(fs.readFileSync('src/components/branding/interface-copy.json'));
const chartLabels=[...reports.matchAll(/label: chartText\('([^']+)', '([^']+)'\)/g)];assert.equal(chartLabels.length,5);
for(const [,key,text] of chartLabels){assert.equal(copyCatalog[key].text,text);assert.equal(copyCatalog[key].dynamic,true);}
assert.ok(reports.includes("document.addEventListener('workspace-appearance-copy', update)"));
console.log('Report canvas legend labels have configurable copy and update events.');
