'use strict';
// node --test viola-ai/workspace-gateway.test.cjs
const { test } = require('node:test');
const assert = require('node:assert');
const { privateFiles } = require('./workspace-gateway.cjs');
const id = '9f1c2b7e-3d44-4a55-8b66-0c77d88e99fa';

test('files of stories and chats go out from disk', () => {
  for (const route of ['stories/12/media', 'stories/ahead/12/poster?v=1', `chats/files/${id}`, `chats/files/${id.toUpperCase()}/preview?x`]) assert.match('/clients-calendar/workspace/' + route, privateFiles.route);
  for (const [name, type] of [['stories/12/audio.m4a', 'm4a'], [`chats/${id}/media.mp4`, 'mp4'], [`chats/${id}/poster.jpg`, 'jpg']]) assert.strictEqual(privateFiles.file.exec(name)?.[1], type);
});
test('nothing else does', () => {
  for (const route of [`chats/${id}/messages`, `chats/${id}/photo`, 'chats/files/12', 'chats/upload']) assert.doesNotMatch('/clients-calendar/workspace/' + route, privateFiles.route);
  for (const name of [`chats/${id}/file`, 'chats/uploads/1.part', `chats/${id}/../../.env`, `chats/${id}/media.html`]) assert.doesNotMatch(name, privateFiles.file);
});
