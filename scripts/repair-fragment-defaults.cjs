const ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const fs=require('node:fs');
const path='src/components/branding/interface-copy.json',catalog=JSON.parse(fs.readFileSync(path));
const check=process.argv.includes('--check');let repaired=0;
for(const file of new Set(Object.values(catalog).map(entry=>entry.file).filter(file=>file.endsWith('.tsx')))){
 const source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(node){
  if(ts.isJsxElement(node)&&node.openingElement.tagName.getText(ast)==='span'&&node.children.length===1&&ts.isJsxText(node.children[0])){
   const marker=node.openingElement.attributes.properties.find(attr=>attr.name?.getText(ast)==='data-ui-copy');
   const key=marker?.initializer?.text;
   if(key&&catalog[key]){
    const text=node.children[0].text.trim().split(/\s+/).join(' ');
    if(catalog[key].text!==text){catalog[key].text=text;repaired++;}
   }
  }
  ts.forEachChild(node,visit);
 }visit(ast);
}
if(check){if(repaired)throw new Error(repaired+' fragment defaults differ from source');console.log('Fragment text defaults match source');}else{fs.writeFileSync(path,JSON.stringify(catalog,null,2));console.log(repaired+' fragment defaults restored from source');}
