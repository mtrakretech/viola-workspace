const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("../clients__calendar/cc_mtr_1/node_modules/typescript");
const source=fs.readFileSync("src/App.tsx","utf8"),ast=ts.createSourceFile("App.tsx",source,99,true,ts.ScriptKind.TSX);
let found=false;
function visit(node){
 if(ts.isJsxSelfClosingElement(node)&&node.tagName.getText(ast)==="AppearanceRuntime"){
  found=true;let parent=node.parent;while(parent){assert.ok(!(ts.isJsxElement(parent)&&parent.openingElement.tagName.getText(ast)==="WorkspaceAuth"),"Authentication must not gate public appearance loading");parent=parent.parent;}
 }ts.forEachChild(node,visit);
}visit(ast);assert.ok(found);
const auth=fs.readFileSync("src/components/calendar/WorkspaceAuth.tsx","utf8");
assert.equal((auth.match(/data-appearance-shell="authentication"/g)||[]).length,2);
const owners=JSON.parse(fs.readFileSync("src/components/branding/section-color-sources.json"));
assert.ok(Object.values(owners.workspace).some(files=>files.includes("src/components/calendar/WorkspaceAuth.tsx")));
console.log("Public login/loading appearance runtime and color ownership checked.");
