import assert from 'node:assert/strict';
import { checkMarkdownMemory, validateMemoryPath } from './memory/guardrails';
import { takeRateLimit } from './rate-limit';
import { canUseWorkspaceAI, canUseWorkspaceMemory, canUseWorkspaceDeveloper } from './workspace-permissions';

assert.equal(canUseWorkspaceAI({ role: 'STAFF', workspaceRoles: ['designer'], workspacePermissions: [] }), false);
assert.equal(canUseWorkspaceAI({ role: 'STAFF', workspaceRoles: ['client'], workspacePermissions: ['workspace-ai'] }), true);
assert.equal(canUseWorkspaceAI({ role: 'SUPER_ADMIN', workspacePermissions: [] }), true);

assert.equal(canUseWorkspaceDeveloper({ role: 'STAFF', workspaceRoles: ['designer'], workspacePermissions: [] }), false);
assert.equal(canUseWorkspaceDeveloper({ role: 'STAFF', workspaceRoles: ['client'], workspacePermissions: ['workspace-developer'] }), false);
assert.equal(canUseWorkspaceDeveloper({ role: 'SUPER_ADMIN', workspacePermissions: [] }), true);

assert.equal(canUseWorkspaceMemory({ role: 'SUPER_ADMIN', workspacePermissions: [] }), true);
assert.equal(canUseWorkspaceMemory({ role: 'STAFF', workspaceRoles: ['designer'], workspacePermissions: [] }), false);
assert.equal(canUseWorkspaceMemory({ role: 'STAFF', workspaceRoles: ['client'], workspacePermissions: ['workspace-memory'] }), false);
assert.equal(canUseWorkspaceMemory({ role: 'STAFF', workspaceRoles: ['designer'] }), false);
assert.equal(canUseWorkspaceMemory({ role: 'STAFF' }), true);

assert.equal(validateMemoryPath('/areas/launch').normalized, '/areas/launch.md');
assert.equal(validateMemoryPath('/../secret.md').valid, false);
assert.equal(checkMarkdownMemory('---\nname: launch\ndescription: Launch status\n---\n- ready').allowed, true);
assert.equal(checkMarkdownMemory('raw transcript').allowed, false);
assert.equal(takeRateLimit('security-test', 1, 60_000).allowed, true);
assert.equal(takeRateLimit('security-test', 1, 60_000).allowed, false);

console.log('security utility checks passed');
for (const role of ['designer', 'production-team', 'manager', 'content-writer']) {
  assert.equal(canUseWorkspaceAI({ role: 'STAFF', workspaceRoles: [role], workspacePermissions: ['workspace-ai'] }), false);
}
assert.equal(canUseWorkspaceAI({ role: 'STAFF', workspaceRoles: ['viola-staff'], workspacePermissions: ['workspace-ai'] }), true);
