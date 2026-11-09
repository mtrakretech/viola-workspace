import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const roots=['src','clients__calendar/cc_mtr_1/resources','logo-viola/src','viola-ai/src','link-violakrd/src','branding-viola/public','clientreport_violakrd/assets'];
const rows=[];
function walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=dir+'/'+entry.name;if(entry.isDirectory()){if(!['node_modules','build','vendor'].includes(entry.name))walk(path);continue;}if(!/\.(css|tsx|jsx|js|html)$/.test(path)||path.includes('/branding/'))continue;const source=readFileSync(path,'utf8');const count=(source.match(/(?<![\w-])#[a-f0-9]{6}\b/gi)||[]).length;if(count)rows.push({path,colorLiterals:count});}}
for(const root of roots)walk(root);
writeFileSync('scripts/appearance-audit.json',JSON.stringify({note:'Includes intentional CSS fallback defaults, client data and document artwork; each requires classification, not blind replacement.',files:rows},null,2)+'\n');
console.log(rows.length+' files catalogued for remaining literal classification.');
