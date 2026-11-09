import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const root='clients__calendar/cc_mtr_1/';
const css=readFileSync(root+'public/social-brief/build/assets/interface.css','utf8');
assert.ok(css.includes('--ui-color-'),'Served brief CSS must contain editable color tokens');
for(const name of readdirSync(root+'resources/views/brief').filter(name=>name.endsWith('.blade.php'))){
 const view=readFileSync(root+'resources/views/brief/'+name,'utf8');
 assert.ok(!view.includes('app-C5lDhXHk.css'),name+' uses stale CSS');
 if(view.includes('build/assets/interface.css'))assert.ok(view.includes("filemtime(public_path('social-brief/build/assets/interface.css'))"),name+' lacks cache invalidation');
}
console.log('Social Brief served stylesheet and template references checked.');
