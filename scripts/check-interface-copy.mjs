import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync('src/components/branding/interface-copy.json','utf8'));
for(const [key,entry] of Object.entries(catalog)){
 assert.match(key,/^copy-[a-f0-9]{12}$/);
 assert.ok(entry.text.length>0 && entry.text.length<=500);
 assert.ok(entry.dynamic ? readFileSync(entry.file,'utf8').includes(key) : readFileSync(entry.file,'utf8').includes('data-ui-'+(entry.attribute || 'copy')+'="'+key+'"'),entry.file);
}
console.log(Object.keys(catalog).length+' interface-copy targets checked.');
