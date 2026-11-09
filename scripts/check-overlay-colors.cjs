const assert=require('node:assert/strict'),fs=require('node:fs');
const colors=JSON.parse(fs.readFileSync('src/components/branding/interface-colors.json')),owners=JSON.parse(fs.readFileSync('src/components/branding/section-color-sources.json'));
for(const name of ['UniversalSearchModal','ViolaSocialModal']){
 const file='src/components/overlays/'+name+'.tsx',source=fs.readFileSync(file,'utf8');
 assert.ok(!/color: '#[a-f0-9]{6}'/i.test(source));
 assert.ok(source.includes('color-mix(in srgb,'));
 assert.ok(!/\.color\}15/.test(source));
 for(const token of source.match(/--ui-color-[a-f0-9]{10}/g)||[]){assert.ok(colors[token]);assert.ok(owners.workspace[token]?.includes(file));}
}
console.log('Search/social overlay colors and alpha composition are configurable.');
