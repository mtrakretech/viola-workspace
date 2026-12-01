import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import sharp from 'sharp';
import { prisma } from './prisma';
import { listNineRouterModels } from './providers/ninerouter';
import { generateImageFile } from './image-generation';
async function main() {
  const saved = { fetch: globalThis.fetch, setting: prisma.systemSetting.findUnique, env: { ...process.env } };
  const owner = 'provider-catalog-test-' + randomUUID();
  let catalogs = 0, images = 0, generations = 0;
  let available = true;
  let now = Date.now();
  const originalNow = Date.now;
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).png().toBuffer();
  prisma.systemSetting.findUnique = (async () => null) as typeof saved.setting;
  process.env.NINEROUTER_API_KEY = 'sk-synthetic-test';
  process.env.NINEROUTER_BASE_URL = 'https://provider.fixture/v1';
  delete process.env.VIOLA_IMAGE_MODEL;
  Date.now = () => now;
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.endsWith('/models/image')) { images++; return Response.json({ data: [{ id: 'cx/gpt-image-2' }] }); }
    if (url.endsWith('/models')) { catalogs++; return available ? Response.json({ data: [{ id: 'cx/chat-fixture' }] }) : Response.json({}, { status: 503 }); }
    if (url.includes('/images/generations')) { generations++; return new Response(png, { headers: { 'Content-Type': 'image/png' } }); }
    throw new Error('Unexpected fixture URL');
  };
  try {
    assert.equal((await listNineRouterModels()).length, 1);
    await listNineRouterModels();
    assert.equal(catalogs, 1);
    await listNineRouterModels(true);
    assert.equal(catalogs, 2);
    process.env.NINEROUTER_API_KEY = 'sk-changed-test';
    await listNineRouterModels();
    assert.equal(catalogs, 3);
    now += 61000;
    available = false;
    await assert.rejects(() => listNineRouterModels());
    available = true;
    await listNineRouterModels();
    assert.equal(catalogs, 5);
    const signal = new AbortController().signal;
    await generateImageFile(owner, 'Synthetic fixture image', signal);
    await generateImageFile(owner, 'Another synthetic fixture image', signal);
    assert.equal(images, 1, 'Repeated image generation reuses the catalogue');
    process.env.VIOLA_IMAGE_MODEL = 'explicit/fixture';
    await generateImageFile(owner, 'Explicit model fixture', signal);
    assert.equal(images, 1, 'Explicit image model bypasses catalogue discovery');
    assert.equal(generations, 3);
    console.log('Catalogue reuse, admin refresh, credential invalidation, expiry, failure recovery and explicit image model checks passed.');
  } finally {
    globalThis.fetch = saved.fetch;
    prisma.systemSetting.findUnique = saved.setting;
    Date.now = originalNow;
    for (const key of ['NINEROUTER_API_KEY', 'NINEROUTER_BASE_URL', 'VIOLA_IMAGE_MODEL']) {
      if (saved.env[key] === undefined) delete process.env[key]; else process.env[key] = saved.env[key];
    }
    await rm('private-uploads/' + owner, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
