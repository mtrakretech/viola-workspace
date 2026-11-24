import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync('src/components/branding/interface-copy.json','utf8'));
for(const [key,entry] of Object.entries(catalog)){
 assert.match(key,/^copy-[a-f0-9]{12}$/);
 assert.ok(entry.text.length>0 && entry.text.length<=500);
 const present=entry.dynamic ? readFileSync(entry.file,'utf8').includes(key) : readFileSync(entry.file,'utf8').includes('data-ui-'+(entry.attribute || 'copy')+'="'+key+'"');
 if(process.argv.includes('--sync-retired')) {
  if(present)delete entry.retired;
  else entry.retired=true;
 }
 assert.equal(!entry.retired,present,entry.file+' '+key);
}
if(process.argv.includes('--sync-retired'))writeFileSync('src/components/branding/interface-copy.json',JSON.stringify(catalog,null,2)+'\n');
console.log(Object.values(catalog).filter(entry=>!entry.retired).length+' active targets checked; '+Object.values(catalog).filter(entry=>entry.retired).length+' legacy keys retained for saved overrides.');
