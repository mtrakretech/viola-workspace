const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript'),vm=require('node:vm');
const source=fs.readFileSync('src/components/branding/SectionAppearanceEditor.tsx','utf8'),ast=ts.createSourceFile('editor.tsx',source,99,true,ts.ScriptKind.TSX);let expression;
function visit(node){if(ts.isPropertyAssignment(node)&&node.name.getText(ast)==='background'&&node.initializer.getText(ast).includes('draft.opacity'))expression=node.initializer.getText(ast);ts.forEachChild(node,visit);}visit(ast);assert.ok(expression,'Surface preview ignores opacity');
for(const opacity of [0,50,100])assert.equal(vm.runInNewContext(expression,{draft:{surface:'#123456',opacity}}),'color-mix(in srgb, #123456 '+opacity+'%, transparent)');
console.log('Surface preview matches saved opacity at transparent, intermediate and opaque values.');
