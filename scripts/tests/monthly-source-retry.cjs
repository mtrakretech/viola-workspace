const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('clientreport_violakrd/assets/js/app.js','utf8');
const start = source.indexOf('async function apiJson');
const end = source.indexOf(String.fromCharCode(10) + '      }', start) + 8;
let calls = 0;
let statuses = [];
const api = vm.runInNewContext('(' + source.slice(start,end) + ')', {
  checkFetchStopped() {}, setTimeout: fn => fn(), fetch: async () => {
    calls++;
    const status = statuses.shift();
    return { status, ok: status === 200, text: async () => status === 200 ? '{"status":"SUCCEEDED"}' : '<html>Bad gateway</html>' };
  },
});
(async () => {
  statuses = [502, 503, 200];
  assert.equal((await api('api/source/status?run_id=demo')).status,'SUCCEEDED');
  assert.equal(calls,3);
  statuses = [502,200]; calls = 0;
  await assert.rejects(api('api/source/start',{method:'POST'}), /temporarily unavailable/);
  assert.equal(calls,1);
  console.log('Monthly Report source retry checks passed');
})();
