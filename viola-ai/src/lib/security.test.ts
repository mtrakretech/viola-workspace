import assert from 'node:assert/strict';
import { checkMarkdownMemory, validateMemoryPath } from './memory/guardrails';
import { takeRateLimit } from './rate-limit';

assert.equal(validateMemoryPath('/areas/launch').normalized, '/areas/launch.md');
assert.equal(validateMemoryPath('/../secret.md').valid, false);
assert.equal(checkMarkdownMemory('---\nname: launch\ndescription: Launch status\n---\n- ready').allowed, true);
assert.equal(checkMarkdownMemory('raw transcript').allowed, false);
assert.equal(takeRateLimit('security-test', 1, 60_000).allowed, true);
assert.equal(takeRateLimit('security-test', 1, 60_000).allowed, false);

console.log('security utility checks passed');
