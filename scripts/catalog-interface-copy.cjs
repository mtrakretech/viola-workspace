const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const target='src/components/branding/interface-copy.json';const catalog=fs.existsSync(target)?JSON.parse(fs.readFileSync(target)):{};let count=0;
function walk(dir){if(!fs.existsSync(dir))return;for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,ent.name);if(ent.isDirectory()){if(ent.name!=='branding')walk(file);continue;}if(!file.endsWith('.tsx')||/Print|Pdf|mockData/.test(file))continue;
const text=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
function visit(node){if(ts.isJsxElement(node)&&/^(h[1-6]|p|button|label|legend|summary|th|caption|dt|span|strong|small|a|div|td|dd|option)$/.test(node.openingElement.tagName.getText(ast))&&node.children.length===1&&ts.isJsxText(node.children[0])){
const value=node.children[0].text.trim().replace(/\s+/g,' ');if(value&&value.length<=500&&!node.openingElement.attributes.properties.some(a=>a.name?.getText(ast)==='data-ui-copy')){const id='copy-'+crypto.createHash('sha256').update(file+':'+value).digest('hex').slice(0,12);catalog[id]={text:value,file};edits.push([node.openingElement.end-1,' data-ui-copy="'+id+'"']);count++;}}
ts.forEachChild(node,visit);}visit(ast);let out=text;for(const [pos,value]of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,pos)+value+out.slice(pos);if(out!==text)fs.writeFileSync(file,out);}}
for(const root of ['src','clients__calendar/cc_mtr_1/resources/js','logo-viola/src','viola-ai/src/components','viola-ai/src/app/(chat)','viola-ai/src/app/admin','link-violakrd/src/app/admin'])walk(root);
fs.writeFileSync(target,JSON.stringify(catalog,null,2)+'\n');console.log(count+' interface copy targets catalogued');
