import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const catalog=JSON.parse(readFileSync('src/components/branding/interface-colors.json','utf8'));
for(const [key,color] of Object.entries(catalog).filter(([key])=>key.startsWith('--ui-color-'))) assert.equal(key,'--ui-color-'+createHash('sha256').update(color.toLowerCase()).digest('hex').slice(0,10));
function check(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=dir+'/'+entry.name;if(entry.isDirectory()){if(entry.name!=='branding')check(path);}else if(path.endsWith('.tsx'))assert.ok(!/\[(#[a-f0-9]{6}|#[a-f0-9]{3}|#[a-f0-9]{8})\]/i.test(readFileSync(path,'utf8')),path+' has untokenized arbitrary color');}}
check('src');check('clients__calendar/cc_mtr_1/resources/js');
console.log('Color catalog and component token checks passed.');
