const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const source=fs.readFileSync('src/components/branding/SectionAppearance.tsx','utf8');
const code=ts.transpile(source.slice(source.indexOf('function embeddedSection('),source.indexOf('function styleSection(')),{target:ts.ScriptTarget.ES2022});
const context={};vm.createContext(context);vm.runInContext(code,context);
for(const [path,section] of [['/clients-calendar/calendar/','calendar'],['/clients-calendar/tasks/123','tasks'],['/clients-calendar/production-team/4','production'],['/clients-calendar/social-brief/admin/submissions','social-brief'],['/logo-brief/login','logo-brief'],['/monthly-report/','monthly-report'],['/branding-presentation/share.php','branding'],['/review-google-maps/index.html','reviews'],['/clients-calendar/settings/telegram','telegram']])assert.equal(context.embeddedSection(path,'profile'),section,path);
assert.equal(context.embeddedSection('/unrelated','profile'),'profile');
assert.equal(context.embeddedSection('/clients-calendar/tasksmith','profile'),'profile');
console.log('Embedded section ownership verified across navigation and trailing slashes.');
