const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
for(const file of ["src/components/branding/SectionAppearance.tsx","link-violakrd/src/app/admin/workspace-theme.tsx"]){
 const source=fs.readFileSync(file,"utf8");let count=0;
 for(const match of source.matchAll(/observer\.observe\([^,]+,(\{[^;]+?\})\)/g)){
  const options=vm.runInNewContext("("+match[1]+")");assert.equal(options.attributes,true);
  for(const name of ["placeholder","aria-label","title","data-ui-copy"])assert.ok(options.attributeFilter.includes(name));
  assert.ok(!options.attributeFilter.includes("data-original-placeholder"),"Internal bookkeeping causes mutation churn");count++;
 }
 assert.ok(count>0,file);
}
console.log("Attribute-only React updates are observed without bookkeeping churn.");
