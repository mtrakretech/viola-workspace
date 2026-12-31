'use strict';
// node --test viola-ai/workspace-gateway.test.cjs
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { privateFiles, liveSignal } = require('./workspace-gateway.cjs');
const id = '9f1c2b7e-3d44-4a55-8b66-0c77d88e99fa';

test('files of stories and chats go out from disk', () => {
  for (const route of ['stories/12/media', 'stories/ahead/12/poster?v=1', `chats/files/${id}`, `chats/files/${id.toUpperCase()}/preview?x`]) assert.match('/clients-calendar/workspace/' + route, privateFiles.route);
  for (const [name, type] of [['stories/12/audio.m4a', 'm4a'], [`chats/${id}/media.mp4`, 'mp4'], [`chats/${id}/poster.jpg`, 'jpg']]) assert.strictEqual(privateFiles.file.exec(name)?.[1], type);
});
test('nothing else does', () => {
  for (const route of [`chats/${id}/messages`, `chats/${id}/photo`, 'chats/files/12', 'chats/upload']) assert.doesNotMatch('/clients-calendar/workspace/' + route, privateFiles.route);
  for (const name of [`chats/${id}/file`, 'chats/uploads/1.part', `chats/${id}/../../.env`, `chats/${id}/media.html`]) assert.doesNotMatch(name, privateFiles.file);
});

test('a change is told within a fifth of a second, and nobody without a session asks', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'live-'));
  const ask = async (live, cookie = 'viola_workspace_session=x') => {
    let status, body = '';
    await live({ headers: { cookie } }, { writeHead(code) { status = code; return this; }, end(text) { body = text || ''; } });
    return status === 200 ? JSON.parse(body).areas : status;
  };
  try {
    const mark = (time) => { fs.writeFileSync(path.join(folder, 'chats'), 'x'); fs.utimesSync(path.join(folder, 'chats'), time, time); };
    const live = liveSignal(folder);
    mark(1000);
    // Everybody who asks in the same moment gets the same fresh answer, not the one from before.
    assert.deepStrictEqual(await Promise.all([ask(live), ask(live)]), [{ chats: 1000000 }, { chats: 1000000 }]);
    mark(2000);
    await new Promise(done => setTimeout(done, 200));
    assert.deepStrictEqual(await ask(live), { chats: 2000000 });
    assert.strictEqual(await ask(live, ''), 401);
  } finally { fs.rmSync(folder, { recursive: true }); }
});
