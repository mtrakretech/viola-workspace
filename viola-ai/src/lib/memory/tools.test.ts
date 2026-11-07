import { validateMemoryPath, checkSensitiveContent, checkMemorySize } from './guardrails';
import { parseFrontmatter } from './tools';
import { generateShortHash } from '../utils';
import { countTokens, estimateCost } from '../tokens';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`FAIL: ${msg}`);
  }
  console.log(`✓ PASS: ${msg}`);
}

async function runTests() {
  console.log('--- Testing Memory Path Validation ---');
  assert(validateMemoryPath('/profile.md').valid, 'Valid profile.md');
  assert(validateMemoryPath('profile').normalized === '/profile.md', 'Auto-normalizes profile -> /profile.md');
  assert(validateMemoryPath('/topics/branding.md').valid, 'Valid nested path /topics/branding.md');
  assert(!validateMemoryPath('/../secret.md').valid, 'Rejects directory traversal /../');
  assert(!validateMemoryPath('/foo//bar.md').valid, 'Rejects double slashes //');

  console.log('\n--- Testing Guardrails Sensitive Data Filter ---');
  assert(checkSensitiveContent('Regular user bio facts').allowed, 'Allows normal content');
  assert(!checkSensitiveContent('sk-abcdef12345678901234567890').allowed, 'Blocks sk- API keys');
  assert(!checkSensitiveContent('password: mySecretPassword123').allowed, 'Blocks plaintext password');

  console.log('\n--- Testing Memory Size Cap ---');
  assert(checkMemorySize('Short text').allowed, 'Allows short text');
  const largeText = 'A'.repeat(9000);
  assert(!checkMemorySize(largeText).allowed, 'Blocks text exceeding 8KB');

  console.log('\n--- Testing Frontmatter Parser ---');
  const sampleMd = `---
name: branding
description: Brand color schemes and logos
sources: [chat]
---
- [stated] Primary color is #8b5cf6`;

  const parsed = parseFrontmatter(sampleMd);
  assert(parsed.frontmatter.name === 'branding', 'Parses name correctly');
  assert(parsed.description === 'Brand color schemes and logos', 'Parses description correctly');
  assert(parsed.body.includes('Primary color'), 'Preserves markdown body');

  console.log('\n--- Testing Short Hash Generator ---');
  const hash1 = generateShortHash('content_v1');
  const hash2 = generateShortHash('content_v2');
  assert(typeof hash1 === 'string' && hash1.length > 0, 'Generates non-empty hash');
  assert(hash1 !== hash2, 'Different contents generate different hashes');

  console.log('\n--- Testing Token Counting and Cost Estimation ---');
  const tokens = countTokens('Hello world, this is a test prompt for Viola AI.');
  assert(tokens > 0, `Counted ${tokens} tokens`);
  const cost = estimateCost('gpt-4o-mini', 1000, 500);
  assert(cost > 0, `Estimated cost is $${cost}`);

  console.log('\n=========================================');
  console.log('ALL UNIT LOGIC TESTS PASSED SUCCESSFULLY!');
  console.log('=========================================');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
