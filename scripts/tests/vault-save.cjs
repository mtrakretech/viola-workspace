const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('../../clients__calendar/cc_mtr_1/node_modules/typescript');
const source = fs.readFileSync('src/components/viola/PasswordManager.tsx', 'utf8');
const ast = ts.createSourceFile('vault.tsx', source, 99, true, ts.ScriptKind.TSX);
let save;
function visit(node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'save') save = node.getText(ast);
  ts.forEachChild(node, visit);
}
visit(ast);
assert(save);
(async () => {
  for (const failure of ['none', 'write', 'refresh']) {
    let closed = false;
    let error = '';
    let busy = false;
    const context = {
      draft: { name: 'Disposable account' }, busy: false,
      setBusy: value => { busy = value; }, setError: value => { error = value; },
      workspaceRequest: async () => { if (failure === 'write') throw new Error('write'); },
      backToAccounts: () => { closed = true; },
      load: async () => { if (failure === 'refresh') throw new Error('refresh'); },
    };
    vm.createContext(context);
    vm.runInContext(ts.transpile(save) + ';this.submit=save;', context);
    await context.submit({ preventDefault() {} });
    assert.equal(closed, failure !== 'write');
    assert.equal(busy, false);
    if (failure === 'write') assert.match(error, /Could not save/);
    if (failure === 'refresh') assert.match(error, /Could not load/);
    if (failure === 'none') assert.equal(error, '');
  }
  console.log('Vault distinguishes failed writes from failed refreshes and releases its save lock.');
})().catch(error => { console.error(error); process.exitCode = 1; });
