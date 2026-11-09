// Wrap rendered conditional literals only; leave conditions, attributes and records intact.
const ts=require("../clients__calendar/cc_mtr_1/node_modules/typescript");
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const target="src/components/branding/interface-copy.json",catalog=JSON.parse(fs.readFileSync(target));let count=0;
function walk(dir){if(!fs.existsSync(dir))return;for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 const file=path.join(dir,item.name);if(item.isDirectory()){if(item.name!=="branding")walk(file);continue;}
 if(!file.endsWith(".tsx")||/Print|Pdf|mockData/.test(file))continue;
 const source=fs.readFileSync(file,"utf8"),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
 function branch(node){
  if(ts.isConditionalExpression(node)){branch(node.whenTrue);branch(node.whenFalse);return;}
  if(ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)){branch(node.right);return;}
  if(!ts.isStringLiteral(node)||!/[a-zA-Z]{2}/.test(node.text)||node.text.length>500)return;
  const key="copy-"+crypto.createHash("sha256").update(file+":conditional:"+node.text).digest("hex").slice(0,12);
  catalog[key]={text:node.text,file};
  edits.push([node.getStart(ast),node.end,'<span data-ui-copy="'+key+'">{'+JSON.stringify(node.text)+'}</span>']);count++;
 }
 function visit(node){if(ts.isJsxElement(node)){const marker=node.openingElement.attributes.properties.find(a=>a.name?.getText(ast)==='data-ui-copy');const child=node.children[0];if(marker?.initializer&&ts.isStringLiteral(marker.initializer)&&child&&ts.isJsxExpression(child)&&child.expression&&ts.isStringLiteral(child.expression))catalog[marker.initializer.text]={text:child.expression.text,file};}if(ts.isJsxExpression(node)&&ts.isJsxElement(node.parent)&&node.expression&&(ts.isConditionalExpression(node.expression)||ts.isBinaryExpression(node.expression)))branch(node.expression);ts.forEachChild(node,visit);}
 visit(ast);let output=source;for(const [start,end,value] of edits.sort((a,b)=>b[0]-a[0]))output=output.slice(0,start)+value+output.slice(end);
 if(output!==source && !process.argv.includes("--check"))fs.writeFileSync(file,output);
}}
for(const root of ["src","clients__calendar/cc_mtr_1/resources/js","logo-viola/src","viola-ai/src/components","viola-ai/src/app/(chat)","viola-ai/src/app/admin","link-violakrd/src/app/admin"])walk(root);
if(!process.argv.includes("--check"))fs.writeFileSync(target,JSON.stringify(catalog,null,2)+"\n");
console.log(count+" uncatalogued conditional text controls");
if(process.argv.includes("--check") && count)process.exitCode=1;
