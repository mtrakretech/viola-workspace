import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatMessage } from '../src/components/ai/ChatMessage';
import { chatActivity } from '../src/components/ai/chat-activity';

assert.equal(chatActivity({ type: 'status', kind: 'image' }), 'image');
assert.equal(chatActivity({ type: 'status', kind: 'file' }), 'file');
assert.equal(chatActivity({ type: 'tool_start', name: 'image_generate' }), 'image');
assert.equal(chatActivity({ type: 'tool_start', name: 'artifact_save' }), 'file');
assert.equal(chatActivity({ type: 'tool_start', name: 'artifact_read' }), 'thinking');
assert.equal(chatActivity({ type: 'tool_start', name: 'memory_read' }), 'memory');
assert.equal(chatActivity({ type: 'tool_end', name: 'image_generate' }), null);

const pending = renderToStaticMarkup(<ChatMessage role="assistant" content="" activity="image"/>);
assert.match(pending, /Creating image/);
assert.match(pending, /ai-image-skeleton/);
assert.match(pending, /ai-generation-loader/);
assert.match(pending, /ai-generation-particles/);
assert.match(pending, /ai-generation-water-level/);
assert.match(pending, /ai-generation-dot-fill/);
assert.match(pending, /ai-generation-complete-fill/);
assert.doesNotMatch(pending, /ai-generation-wait-dots/);
assert.match(pending, /0%/);
assert.match(pending, /Estimated/);
assert.doesNotMatch(pending, /viola-bot-stage|Viola multi-agent animation|Viola Agency|Viola Clients|viola-pill/);
for (const activity of ['file', 'thinking', 'memory'] as const) {
  assert.doesNotMatch(renderToStaticMarkup(<ChatMessage role="assistant" content="" activity={activity}/>), /ai-generation-loader|viola-bot-stage|ai-image-skeleton/);
}
assert.doesNotMatch(pending.replace(/<[^>]+>/g, ''), /Searching the web|Worked for/);
const image = renderToStaticMarkup(<ChatMessage role="assistant" content="A windy day." durationMs={14300} attachments={[{ id: 'image/123', originalName: 'generated.png', mimeType: 'image/png', width: 1024, height: 768 }]}/>);
assert.match(image, /ai-generated-image/);
assert.match(image, /Worked for 14s/);
assert.ok(image.includes('/api/uploads/image%2F123'));
assert.match(image, /width="1024" height="768"/);
assert.match(image, /aria-label="Download image"/);
assert.doesNotMatch(image, /ai-image-skeleton|viola-bot-stage|Download generated/);
const file = renderToStaticMarkup(<ChatMessage role="assistant" content="[Download report.pdf](/api/conversations/chat/artifacts?download=1&name=report.pdf)"/>);
assert.match(file, /ai-file-card/);
assert.match(file, /report.pdf/);
assert.match(file, /PDF · Download file/);
const untrusted = renderToStaticMarkup(<ChatMessage role="assistant" content={'<script>alert(1)</script>\n\n[bad](javascript:alert(1))'}/>);
assert.doesNotMatch(untrusted, /<script>|href="javascript:/);
console.log('AI generation states, responsive media markup, download cards and untrusted text checks passed.');
