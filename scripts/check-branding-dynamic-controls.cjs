const assert=require('node:assert/strict'),fs=require('node:fs');
const file='branding-viola/public/dashboard.js',source=fs.readFileSync(file,'utf8'),owners=JSON.parse(fs.readFileSync('src/components/branding/section-color-sources.json'));
const cover=source.split('class="card-cover"')[1].split('</div>')[0];
const tokens=cover.match(/--ui-color-[a-f0-9]{10}/g)||[];assert.equal(tokens.length,4);
for(const token of tokens)assert.ok(owners.branding[token]?.includes(file));
const page=fs.readFileSync('branding-viola/public/index.php','utf8');assert.ok(page.includes('filemtime(__DIR__ . "/dashboard.js")'));
assert.ok(source.includes('data-ui-copy='));
console.log('Dynamic Branding cover colors, text markers and asset freshness checked.');
