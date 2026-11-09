import assert from 'node:assert/strict';
const base=process.env.WORKSPACE_URL || 'http://localhost:3000';
const response=await fetch(base+'/clients-calendar/workspace/appearance');
assert.equal(response.status,200);
assert.equal(typeof (await response.json()).sections,'object');
const write=await fetch(base+'/clients-calendar/workspace/appearance',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({section:'profile',reset:true})});
assert.ok([401,403,419].includes(write.status));
console.log('Section appearance read/access checks passed.');
