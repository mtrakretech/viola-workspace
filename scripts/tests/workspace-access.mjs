import assert from 'node:assert/strict';
import { workspaceAccess } from '../../src/lib/workspace-access.ts';

const account = { id: 1, accountType: 'client', roles: ['client'], permissions: [] };
assert.equal(workspaceAccess(account).canOpenTab('inspiration'), false);
account.permissions.push('workspace-inspiration', 'workspace-spaces');
assert.equal(workspaceAccess(account).canOpenTab('inspiration'), true);
assert.equal(workspaceAccess(account).canOpenCalendar('spaces'), false);
const writer = { id: 2, accountType: 'staff', roles: ['content-writer'], permissions: ['workspace-spaces'] };
assert.equal(workspaceAccess(writer).canOpenCalendar('spaces'), true);
writer.permissions = [];
assert.equal(workspaceAccess(writer).canOpenCalendar('spaces'), false);
account.permissions = [];
assert.equal(workspaceAccess(account).canOpenCalendar('spaces'), false);
assert.equal(workspaceAccess(null).canOpenTab('notes'), false);
console.log('Editable UI grants/revocation: passed');
