import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('clientreport_violakrd/assets/css/app.css','utf8');
let checked=0;
for(const line of css.split(String.fromCharCode(10))){
 if(line.includes('.pdf-') && !line.includes('.pdf-loading')){
  assert.ok(!line.includes('--ui-color-'),'Document color must not inherit interface token: '+line);
  checked++;
 }
}
assert.ok(checked>30);
assert.ok(css.includes('.pdf-loading-card') && css.includes('--ui-color-'),'Interface overlays must remain editable');
console.log(checked+' document rules isolated from interface overrides.');
