const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const target='src/components/branding/interface-copy.json',catalog=JSON.parse(fs.readFileSync(target));let count=0;
function walk(dir){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
 const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}
 if(!file.endsWith('.tsx')||/Print|Pdf|mockData/.test(file))continue;
 const text=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
 function visit(node){
  if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){
   for(const attr of node.attributes.properties){
    if(!ts.isJsxAttribute(attr)||!['placeholder','aria-label','title'].includes(attr.name.getText(ast))||!attr.initializer||!ts.isStringLiteral(attr.initializer))continue;
    const attribute=attr.name.getText(ast),marker='data-ui-'+attribute;
    if(node.attributes.properties.some(a=>a.name?.getText(ast)===marker))continue;
    const value=attr.initializer.text;if(!value||value.length>500)continue;
    const key='copy-'+crypto.createHash('sha256').update(file+':'+attribute+':'+value).digest('hex').slice(0,12);
    catalog[key]={text:value,file,attribute};
    edits.push([node.attributes.end,' '+marker+'="'+key+'"']);count++;
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(ast);let out=text;for(const [pos,value]of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,pos)+value+out.slice(pos);if(out!==text)fs.writeFileSync(file,out);
}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src/components','link-violakrd/src/app/admin'])walk(root);
fs.writeFileSync(target,JSON.stringify(catalog,null,2));console.log(count+' interface attribute targets catalogued');
