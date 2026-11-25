const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('../../clients__calendar/cc_mtr_1/node_modules/typescript');
const source = fs.readFileSync('src/components/ai/ViolaAIIntegration.tsx', 'utf8');
const start = source.indexOf('    const pending = attachments.filter');
const end = source.indexOf('\n  }, [attachments]);', start);
assert(start > 0 && end > start);
let tick, finish, signal, requests = 0;
const context = {
  attachments: [{ id: 'synthetic', processing: true }], document: { hidden: false },
  AbortController,
  window: { setInterval: callback => { tick = callback; return 1; }, clearInterval() {} },
  api: async (_url, options) => { requests++; signal = options.signal; return new Promise(resolve => { finish = resolve; }); },
  setAttachments() { throw new Error('Cancelled work must not update attachments'); },
};
vm.createContext(context);
vm.runInContext(ts.transpile('function effect(){' + source.slice(start, end) + '}') + ';this.cleanup=effect();', context);
(async () => {
  context.document.hidden = true;
  tick(); assert.equal(requests, 0);
  context.document.hidden = false;
  tick(); tick(); assert.equal(requests, 1);
  context.cleanup(); assert.equal(signal.aborted, true);
  finish({ attachment: { processing: false } });
  await new Promise(resolve => setImmediate(resolve));
  console.log('Upload polling pauses when hidden, prevents overlap and aborts on cleanup.');
})().catch(error => { console.error(error); process.exitCode = 1; });
