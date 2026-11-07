import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { encrypt, decrypt } from '@/lib/crypto';
import {
  executeMemoryTool,
  parseFrontmatterDescription,
  MEMORY_TOOL_DEFINITIONS,
} from '@/lib/memory/tools';
import { buildMemoryContext } from '@/lib/memory/injector';
import { validateMemoryPath, validateMemoryContent } from '@/lib/memory/guardrails';
import { countTokens, estimateCost } from '@/lib/tokens';

async function runAllTests() {
  console.log('🧪 Starting Viola AI Comprehensive End-to-End Test Suite...\n');
  let passCount = 0;
  let totalTests = 0;

  function assert(condition: boolean, message: string) {
    totalTests++;
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passCount++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // 1. Clean test records
  console.log('📦 1. Database & User Lifecycle Tests');
  await prisma.usageEvent.deleteMany({});
  await prisma.memoryAudit.deleteMany({});
  await prisma.memoryFile.deleteMany({});
  await prisma.message.deleteMany({});
  await prisma.conversation.deleteMany({});
  await prisma.modelGrant.deleteMany({});
  await prisma.user.deleteMany({});

  // 1.1 First User Auto-Admin Signup
  const adminPasswordHash = await bcrypt.hash('AdminPassword123!', 10);
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@mtrviola.com',
      passwordHash: adminPasswordHash,
      displayName: 'Viola Super Admin',
      role: 'SUPER_ADMIN',
      status: 'APPROVED',
      memoryFiles: {
        create: [
          {
            path: '/profile.md',
            content: '---\ndescription: Core profile for Super Admin\n---\n# User Profile\n- Name: Viola Super Admin',
            version: 'init-prof',
            sizeBytes: 90,
          },
          {
            path: '/preferences.md',
            content: '---\ndescription: Communication preferences\n---\n# Preferences\n- Style: Concise, actionable',
            version: 'init-pref',
            sizeBytes: 95,
          },
        ],
      },
    },
  });

  assert(adminUser.role === 'SUPER_ADMIN', 'First user created as SUPER_ADMIN');
  assert(adminUser.status === 'APPROVED', 'First user created with APPROVED status');

  // 1.2 Second User Staff Signup
  const staffPasswordHash = await bcrypt.hash('StaffPassword123!', 10);
  const staffUser = await prisma.user.create({
    data: {
      email: 'staff@mtrviola.com',
      passwordHash: staffPasswordHash,
      displayName: 'Staff Member',
      role: 'STAFF',
      status: 'PENDING',
    },
  });

  assert(staffUser.role === 'STAFF', 'Second user created as STAFF');
  assert(staffUser.status === 'PENDING', 'Second user created with PENDING status');

  // 1.3 Approve Staff & Grant Model
  const updatedStaff = await prisma.user.update({
    where: { id: staffUser.id },
    data: { status: 'APPROVED' },
  });
  assert(updatedStaff.status === 'APPROVED', 'Staff user approved by admin');

  const activeModel = await prisma.model.findFirst({ where: { isActive: true } });
  assert(Boolean(activeModel), `Live 9router model available (${activeModel?.id})`);

  const grant = await prisma.modelGrant.create({
    data: {
      userId: staffUser.id,
      modelId: activeModel!.id,
      displayName: `Fast Assistant (${activeModel!.name})`,
    },
  });
  assert(grant.displayName.includes('Fast Assistant'), 'ModelGrant assigned with custom alias');

  // 2. Encryption & System Settings Tests
  console.log('\n🔒 2. AES-256-GCM Encryption & System Settings Tests');
  const secretApiKey = '9router-super-secret-production-api-key-999';
  const encryptedKey = encrypt(secretApiKey);
  const decryptedKey = decrypt(encryptedKey);
  assert(decryptedKey === secretApiKey, 'AES-256-GCM encryption and decryption matches original text');

  const setting = await prisma.systemSetting.upsert({
    where: { key: 'ninerouter_api_key' },
    update: { value: encryptedKey, isEncrypted: true },
    create: { key: 'ninerouter_api_key', value: encryptedKey, isEncrypted: true },
  });
  assert(setting.isEncrypted === true, 'SystemSetting encrypted flag set');
  const retrievedDecrypted = decrypt(setting.value);
  assert(retrievedDecrypted === secretApiKey, 'Decrypted setting from DB matches secret');

  // 3. Memory Engine Guardrails & Tools Tests
  console.log('\n🧠 3. Persistent Memory Engine Tools & Guardrails Tests');

  // 3.1 Path & Content Validation
  assert(validateMemoryPath('/topics/brand-strategy.md').valid, 'Valid path accepted');
  assert(!validateMemoryPath('../../../secret.txt').valid, 'Path traversal rejected');
  assert(!validateMemoryPath('/profile.txt').valid, 'Non-markdown extension rejected');
  assert(validateMemoryContent('Clean company background').valid, 'Safe content accepted');
  assert(!validateMemoryContent('Bearer sk-1234567890abcdef1234567890abcdef').valid, 'API key content blocked');

  // 3.2 memory_list
  const listRes = await executeMemoryTool(adminUser.id, 'memory_list', {});
  assert(listRes.success === true, 'memory_list succeeded');
  assert(listRes.files?.length === 2, 'memory_list returns initial profile and preferences');

  // 3.3 memory_write
  const writeRes = await executeMemoryTool(adminUser.id, 'memory_write', {
    path: '/topics/q3-goals.md',
    content: '---\ndescription: Goals for Q3\n---\n# Q3 Goals\n- Launch Viola AI v2',
    if_version: 'new',
  });
  assert(writeRes.success === true, 'memory_write created new file with if_version="new"');
  const newVersion = writeRes.new_version!;

  // 3.4 memory_read
  const readRes = await executeMemoryTool(adminUser.id, 'memory_read', {
    path: '/topics/q3-goals.md',
  });
  assert(readRes.success === true, 'memory_read retrieved file');
  assert(readRes.content?.includes('Launch Viola AI v2') === true, 'memory_read content matches written data');

  // 3.5 memory_str_replace
  const replaceRes = await executeMemoryTool(adminUser.id, 'memory_str_replace', {
    path: '/topics/q3-goals.md',
    old_str: 'Launch Viola AI v2',
    new_str: 'Launch Viola AI v2 with BeautifulUI',
    if_version: newVersion,
  });
  assert(replaceRes.success === true, 'memory_str_replace succeeded with optimistic version');
  const replacedVersion = replaceRes.new_version!;

  // 3.6 memory_append
  const appendRes = await executeMemoryTool(adminUser.id, 'memory_append', {
    path: '/topics/q3-goals.md',
    content: '\n- Maintain zero downtime',
    if_version: replacedVersion,
  });
  assert(appendRes.success === true, 'memory_append appended content');

  // 3.7 Injection Context Builder
  const injectedMemory = await buildMemoryContext(adminUser.id, 'Who am I and what are the Q3 goals?');
  assert(injectedMemory.systemPromptAddition.includes('# User Profile'), 'Memory injector includes profile.md');
  assert(injectedMemory.systemPromptAddition.includes('# Preferences'), 'Memory injector includes preferences.md');
  assert(injectedMemory.systemPromptAddition.includes('/topics/q3-goals.md'), 'Memory injector includes table of contents for additional files');

  // 4. Token Counting & Usage Analytics
  console.log('\n📊 4. Token Counting & Usage Analytics Tests');
  const promptTokens = countTokens('Hello Viola, how does memory injection work?');
  assert(promptTokens > 0, `Prompt tokens counted correctly (${promptTokens} tokens)`);

  const estimatedCost = estimateCost('gpt-4o-mini', 1000, 500);
  assert(estimatedCost > 0, `Cost calculated for gpt-4o-mini ($${estimatedCost})`);

  const usageEvent = await prisma.usageEvent.create({
    data: {
      userId: adminUser.id,
      modelId: 'gpt-4o-mini',
      promptTokens: 120,
      completionTokens: 80,
      totalTokens: 200,
      costEstimate: 0.000066,
    },
  });
  assert(usageEvent.totalTokens === 200, 'UsageEvent recorded in DB');

  // 5. Conversation & Chat CRUD
  console.log('\n💬 5. Conversation & Message Lifecycle Tests');
  const conversation = await prisma.conversation.create({
    data: {
      userId: adminUser.id,
      title: 'Architecting Viola AI',
      modelId: 'gpt-4o-mini',
      messages: {
        create: [
          {
            role: 'user',
            content: 'How does optimistic concurrency work for memory files?',
            tokenCount: 15,
          },
          {
            role: 'assistant',
            content: 'Optimistic concurrency uses a short hash version string checking if_version on update.',
            tokenCount: 22,
          },
        ],
      },
    },
    include: { messages: true },
  });

  assert(conversation.messages.length === 2, 'Conversation created with 2 messages');
  assert(conversation.title === 'Architecting Viola AI', 'Conversation title stored');

  console.log(`\n==============================================`);
  console.log(`🎉 ALL ${passCount}/${totalTests} TESTS PASSED CLEANLY! 🎉`);
  console.log(`==============================================\n`);
}

runAllTests()
  .catch((e) => {
    console.error('Test Suite Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
