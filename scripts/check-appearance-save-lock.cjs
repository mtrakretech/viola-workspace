const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("../clients__calendar/cc_mtr_1/node_modules/typescript");
const source=fs.readFileSync("src/components/branding/SectionAppearanceEditor.tsx","utf8"),ast=ts.createSourceFile("editor.tsx",source,99,true,ts.ScriptKind.TSX);
let forms=0;
function visit(node){
 if(ts.isJsxElement(node)&&["form","motion.form"].includes(node.openingElement.tagName.getText(ast))){
  forms++;assert.ok(node.openingElement.attributes.properties.some(a=>a.name?.getText(ast)==="aria-busy"&&a.initializer?.getText(ast)==="{busy}"));
  const fieldset=node.children.find(n=>ts.isJsxElement(n)&&n.openingElement.tagName.getText(ast)==="fieldset");assert.ok(fieldset,"Editable controls must lock while saving");
  assert.ok(fieldset.openingElement.attributes.properties.some(a=>a.name?.getText(ast)==="disabled"&&a.initializer?.getText(ast)==="{busy || !loaded}"));
 }ts.forEachChild(node,visit);
}visit(ast);assert.equal(forms,1);console.log("Appearance form locks drafts during save and reset requests.");

assert.ok(source.includes('if(!loaded || busy)return;'));
assert.ok(source.includes('if(appearanceState.saved===started)publish(data.sections)'));
assert.ok(source.includes("if(!open)return;let active=true;setLoaded(false);setMessage('');"));
assert.ok(source.includes('},[open,loadAttempt]);'));
assert.ok(source.includes('Retry loading settings'));
