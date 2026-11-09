import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base='src/components/branding/';
const index=JSON.parse(readFileSync(base+'section-color-sources.json','utf8'));
const colors=JSON.parse(readFileSync(base+'interface-colors.json','utf8'));
assert.equal(Object.keys(index).length,22);
for(const [section,tokens] of Object.entries(index)){
 assert.ok(Object.keys(tokens).length,section+' has no controls');
 for(const [token,files] of Object.entries(tokens)){
  assert.ok(token in colors,token);
  assert.ok(files.length,token+' has no source');
  for(const file of files)assert.ok(readFileSync(file,'utf8').length,file);
 }
}
assert.ok(!Object.values(index.profile).flat().some(file=>file.startsWith('link-violakrd/')),'Bio colors leaked into profile controls');
console.log('22 section color indexes validated.');
for(const [section,file] of [
 ['dashboard','src/components/feed/FeedView.tsx'],
 ['calendar','src/components/tools/CalendarModal.tsx'],
 ['reports','src/components/tools/CalendarReports.tsx'],
 ['social-brief','src/components/tools/ClientBriefModal.tsx']
]){
 const source=readFileSync(file,'utf8');
 const tokens=source.match(/--ui-color-[a-f0-9]{10}/g)||[];
 for(const token of tokens)assert.ok(index[section][token]?.includes(file),section+' hides '+token+' from '+file);
}
console.log('Root feed, calendar, report and brief color ownership checked.');
