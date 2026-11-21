const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('viola-ai/workspace-gateway.cjs','utf8');
const line = source.split(String.fromCharCode(10)).find(line => line.includes('const authentication ='));
for (const [route, expected] of [['/clients-calendar/workspace/session',true], ['/clients-calendar/workspace/report-clients?include_match_candidates=1',true], ['/monthly-report/api/media?url=example',false], ['/clients-calendar/workspace/session-other',false]]) {
  assert.equal(vm.runInNewContext(`(() => {${line} return authentication;})()`,{route}),expected);
}
assert(source.includes('agent: authentication ? authenticationAgent : route.startsWith("/monthly-report/api/media?") ? mediaAgent : upstreamAgent'));
console.log('gateway-auth-pool: 5 checks passed');
