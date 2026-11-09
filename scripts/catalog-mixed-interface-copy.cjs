// Preserve icons/inputs/dynamic records; only wrap literal text owned by UI controls.
const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const target='src/components/branding/interface-copy.json',catalog=JSON.parse(fs.readFileSync(target));let count=0;
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
 const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}
 if(!file.endsWith('.tsx')||/Print|Pdf|mockData/.test(file))continue;
 const source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
 function visit(node){
  if(ts.isJsxElement(node)&&/^(h[1-6]|p|button|label|legend|summary|th|caption|dt|span|strong|small|a|div|td|dd)$/.test(node.openingElement.tagName.getText(ast))&&node.children.length>1){
   for(const child of node.children){
    if(!ts.isJsxText(child))continue;
    const text=child.text.trim().replace(/\s+/g,' ');
    if(!text||text.length>500||!/[a-zA-Z]{2}/.test(text))continue;
    const key='copy-'+crypto.createHash('sha256').update(file+':fragment:'+text).digest('hex').slice(0,12);
    catalog[key]={text,file};
    edits.push([child.pos,child.end,'<span data-ui-copy="'+key+'">'+child.getText(ast)+'</span>']);count++;
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);let output=source;
 for(const [start,end,value] of edits.sort((a,b)=>b[0]-a[0]))output=output.slice(0,start)+value+output.slice(end);
 if(output!==source)fs.writeFileSync(file,output);
}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src/components','link-violakrd/src/app/admin'])walk(root);
fs.writeFileSync(target,JSON.stringify(catalog,null,2));console.log(count+' mixed control text fragments catalogued');
