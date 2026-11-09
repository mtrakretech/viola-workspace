const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const catalogPath='src/components/branding/interface-colors.json';
const catalog=JSON.parse(fs.readFileSync(catalogPath));let count=0;
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}if(!file.endsWith('.tsx')||file.includes('Print')||file.includes('Pdf'))continue;
const source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
function visit(node){if(ts.isJsxAttribute(node)&&node.name.getText(ast)==='style'&&node.initializer&&ts.isJsxExpression(node.initializer)&&node.initializer.expression&&ts.isObjectLiteralExpression(node.initializer.expression)){
for(const prop of node.initializer.expression.properties){if(!ts.isPropertyAssignment(prop))continue;const name=prop.name.getText(ast).replace(/['"]/g,'');if(!/^(color|backgroundColor|borderColor|outlineColor|fill|stroke)$/.test(name)||!ts.isStringLiteral(prop.initializer))continue;const color=prop.initializer.text;if(!/^#[a-f0-9]{3,8}$/i.test(color))continue;const token='--ui-color-'+crypto.createHash('sha256').update(color.toLowerCase()).digest('hex').slice(0,10);catalog[token]=color;edits.push([prop.initializer.getStart(ast),prop.initializer.end,JSON.stringify('var('+token+','+color+')')]);count++;}}
ts.forEachChild(node,visit);}visit(ast);let out=source;for(const [a,b,value] of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,a)+value+out.slice(b);if(out!==source)fs.writeFileSync(file,out);}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src','link-violakrd/src'])walk(root);
fs.writeFileSync(catalogPath,JSON.stringify(catalog,null,2)+'\n');console.log(count+' inline style colors converted');
