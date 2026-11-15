import assert from 'node:assert/strict';
import { prisma } from '../prisma';
import { buildMemoryContext } from './injector';
import { executeMemoryTool, memoryList, memoryRead } from './tools';

async function main() {
  const findMany = prisma.memoryFile.findMany;
  let query: any;
  (prisma.memoryFile as any).findMany = async (args: unknown) => { query = args; return []; };
  try {
    await buildMemoryContext('owner', 'client branding');
    assert.equal(query.where.userId, 'owner');
    assert.equal(query.where.OR, undefined);
    assert.deepEqual(query.where.NOT, [{ path: { startsWith: '/clients/' } }, { path: '/ai-instructions.json' }]);
    await memoryList('owner');
    assert.equal(query.where.userId, 'owner');
    assert.equal(query.where.OR, undefined);
    await memoryRead('owner', '/preferences.md');
    assert.equal(query.where.userId, 'owner');
    assert.equal(query.where.OR, undefined);
    assert.deepEqual(query.where.path.in, ['/preferences.md']);
    assert.equal((await executeMemoryTool('owner', 'memory_read', { path: '/clients/7/notes.md' })).success, false);
    assert.equal((await executeMemoryTool('owner', 'memory_read', { path: '/clients/8/notes.md' }, '7')).success, false);
    assert.equal((await executeMemoryTool('owner', 'memory_list', { path_prefix: '/clients/8/' }, '7')).success, false);
    const authorized = await executeMemoryTool('owner', 'memory_read', { path: '/clients/7/notes.md' }, '7');
    assert.equal(authorized.error?.startsWith('File(s) not found'), true);
    console.log('Client memory scope checks passed');
  } finally {
    (prisma.memoryFile as any).findMany = findMany;
    await prisma.$disconnect();
  }
}
void main();
