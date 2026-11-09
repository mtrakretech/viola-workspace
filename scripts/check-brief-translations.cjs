const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const file="clients__calendar/cc_mtr_1/public/social-brief/app.js",source=fs.readFileSync(file,"utf8");
const start=source.indexOf("    function configured("),end=source.indexOf("    function statusKeyFromText",start);
const context={state:{lang:"en"},workspaceCopy:{}};vm.createContext(context);
vm.runInContext(source.slice(0,source.indexOf("const STORAGE_KEY"))+source.slice(source.indexOf("const COPY ="),source.indexOf("const SOCIAL_PLATFORMS"))+source.slice(start,end)+";this.keys=WORKSPACE_COPY_KEYS;this.defaults=COPY;",context);
const catalog=JSON.parse(fs.readFileSync("src/components/branding/interface-copy.json"));
for(const [path,key] of Object.entries(context.keys)){assert.ok(catalog[key]?.dynamic,path);assert.equal(catalog[key].context,path.split(".").join(" · "));assert.ok(catalog[key].text.length<=500);}
assert.equal(vm.runInContext("t('next')",context),context.defaults.en.ui.next);
context.workspaceCopy[context.keys["en.ui.next.0"]]="Continue";
assert.equal(vm.runInContext("t('next')",context),"Continue");
context.state.lang="ku";assert.notEqual(vm.runInContext("t('next')",context),"Continue");
context.state.lang="en";context.workspaceCopy={};assert.equal(vm.runInContext("t('next')",context),context.defaults.en.ui.next);
console.log("Localized dynamic defaults, override, language isolation and reset checked.");
