const fs=require('node:fs'),crypto=require('node:crypto'),ts=require('../clients__calendar/cc_mtr_1/node_modules/typescript');
const file='clientreport_violakrd/assets/js/app.js',target='src/components/branding/interface-copy.json';
const source=fs.readFileSync(file,'utf8'),catalog=JSON.parse(fs.readFileSync(target)),ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS),edits=[];
function visit(node){
 if(ts.isCallExpression(node)||ts.isNewExpression(node)){
 const name=node.expression.getText(ast);
 if(['showToast','confirm','alert','Error','updateSyncBadge'].includes(name)){
 const arg=node.arguments?.[0];
 if(arg&&ts.isTemplateExpression(arg)){
 let text=arg.head.text;
 const values=[];
 for(const [index,span]of arg.templateSpans.entries()){text+='{value'+(index+1)+'}'+span.literal.text;values.push(span.expression.getText(ast));}
 if(text.trim()&&text.length<=500){
 const key='copy-'+crypto.createHash('sha256').update(file+':runtime:'+text).digest('hex').slice(0,12);
 catalog[key]={text,file,dynamic:true,context:'Runtime message; preserve {valueN} placeholders for live values'};
 edits.push([arg.getStart(ast),arg.end,'workspaceMessage('+JSON.stringify(key)+', '+JSON.stringify(text)+', ['+values.join(', ')+'])']);
 }
 }

 if(arg&&(ts.isStringLiteral(arg)||ts.isNoSubstitutionTemplateLiteral(arg))&&arg.text.trim()&&arg.text.length<=500){
 const key='copy-'+crypto.createHash('sha256').update(file+':runtime:'+arg.text).digest('hex').slice(0,12);
 catalog[key]={text:arg.text,file,dynamic:true};edits.push([arg.getStart(ast),arg.end,'workspaceText('+JSON.stringify(key)+', '+JSON.stringify(arg.text)+')']);
 }
 }
 }
 ts.forEachChild(node,visit);
}
visit(ast);let output=source;
for(const [start,end,value]of edits.sort((a,b)=>b[0]-a[0]))output=output.slice(0,start)+value+output.slice(end);
if(!source.includes('function workspaceText('))output=output.replace('\n','\n'+[
'// UI copy only; exported report content and saved records retain their values.',
'function workspaceText(key, fallback) {',
'  let value;',
"  try { value = JSON.parse(document.documentElement.dataset.appearanceCopy || '{}')[key]; }",
'  catch (_) { return fallback; }',
"  return typeof value === 'string' && value.trim() && value.length <= 500 ? value : fallback;",
'}',''].join('\n'));
if(!output.includes('function workspaceMessage('))output=output.replace('function workspaceText(', [
'function workspaceMessage(key, fallback, values) {',
"  return workspaceText(key, fallback).replace(/\\{value([1-9][0-9]*)\\}/g, (match, index) => Number(index) <= values.length ? String(values[Number(index)-1]) : match);",
'}','function workspaceText('].join('\n'));
fs.writeFileSync(file,output);fs.writeFileSync(target,JSON.stringify(catalog,null,2)+'\n');console.log(edits.length+' monthly-report runtime messages catalogued');
