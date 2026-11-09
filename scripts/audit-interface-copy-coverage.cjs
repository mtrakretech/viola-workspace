// Report uncatalogued literal UI text, excluding records, generated documents and editor internals.
const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('node:fs'),path=require('node:path');
const missing=[];
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
 const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}
 if(!file.endsWith('.tsx')||/Print|Pdf|mockData/.test(file))continue;
 const source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(node){
  if(ts.isJsxElement(node)&&/^(h[1-6]|p|button|label|legend|summary|th|caption|dt|span|strong|small|option|a|div|td|dd)$/.test(node.openingElement.tagName.getText(ast))){
   const marked=node.openingElement.attributes.properties.some(attr=>attr.name?.getText(ast)==='data-ui-copy');
   if(!marked)for(const child of node.children)if(ts.isJsxText(child)){
    const text=child.text.trim().split(/\s+/).join(' ');
    if(text&&/[a-zA-Z]{2}/.test(text))missing.push({file,line:ast.getLineAndCharacterOfPosition(child.pos).line+1,text});
   }
  }
  ts.forEachChild(node,visit);
 }visit(ast);
}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src/components','link-violakrd/src/app/admin'])walk(root);
fs.writeFileSync('scripts/interface-copy-coverage.json',JSON.stringify({note:'Literal control text only. Dynamic expressions, PHP/HTML and color coverage require separate audits.',missing},null,2));
console.log(missing.length+' uncatalogued literal control text fragments');

if(process.argv.includes('--check') && missing.length)process.exitCode=1;
