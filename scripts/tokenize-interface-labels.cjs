const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const target='src/components/branding/interface-copy.json',catalog=JSON.parse(fs.readFileSync(target));let count=0;
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}if(!file.endsWith('.tsx')||/Print|Pdf/.test(file))continue;
const source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
function visit(node){if(ts.isJsxElement(node)&&!node.openingElement.attributes.properties.some(a=>a.name?.getText(ast)==='data-ui-copy')&&node.children.length===1&&ts.isJsxExpression(node.children[0])){
 const exp=node.children[0].expression;
 if(exp&&ts.isPropertyAccessExpression(exp)&&['label','title','description'].includes(exp.name.text)&&/^(item|tool|section|card|tab|field)$/.test(exp.expression.getText(ast))){
  const prop=exp.name.text;const owner=exp.expression.getText(ast);
  edits.push([node.openingElement.end-1,' data-ui-label={'+owner+'.'+prop+'}']);count++;
 }
}ts.forEachChild(node,visit);}visit(ast);let out=source;for(const [pos,value]of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,pos)+value+out.slice(pos);if(out!==source)fs.writeFileSync(file,out);}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src'])walk(root);
console.log(count+' dynamic interface-label targets marked');
