import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());
import { createClient, permitsClientCreate } from './client-create';
import { prisma } from './prisma';

async function main() {
  assert.equal(permitsClientCreate('for now just add this client Smart City', 'Smart City'), true);
  assert.equal(permitsClientCreate('Do not add this client Smart City', 'Smart City'), false);
  assert.equal(permitsClientCreate('What do you know about client Smart City?', 'Smart City'), false);
  assert.equal(permitsClientCreate('Add client Smart City', 'Other Client'), false);
  const admin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', status: 'APPROVED' }, select: { id: true } });
  const staff = await prisma.user.findFirst({ where: { role: 'STAFF', status: 'APPROVED' }, select: { id: true } });
  if (!admin || !staff) throw new Error('Test requires an approved admin and staff account in an isolated database.');
  const name = `Temporary Client Test ${randomUUID()}`;
  let id: string | undefined;
  try {
    await assert.rejects(() => createClient(staff.id, name), /administrator/);
    const first = await createClient(admin.id, name); id = first.client.id;
    assert.equal(first.created, true);
    const second = await createClient(admin.id, name);
    assert.equal(second.created, false); assert.equal(second.client.id, id);
    const files = await prisma.clientMemoryFile.findMany({ where: { clientId: id }, include: { revisions: true } });
    assert.equal(files.length, 1); assert.equal(files[0].path, '/overview.md'); assert.equal(files[0].revisions.length, 1);
    console.log('client creation and authorization checks passed');
  } finally { if (id) await prisma.client.deleteMany({ where: { id, name } }); await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
