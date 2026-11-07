import prisma from '@/lib/prisma';
import { executeMemoryTool, parseFrontmatter } from '@/lib/memory/tools';
import { buildMemoryContext } from '@/lib/memory/injector';
import { createNineRouterChatCompletion } from '@/lib/providers/ninerouter';

async function runMultiSessionMemoryTest() {
  console.log('🧠 =========================================================');
  console.log('🧠 VIOLA AI PERSISTENT MEMORY ENGINE — MULTI-SESSION TEST');
  console.log('🧠 =========================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, msg: string) {
    total++;
    if (condition) {
      console.log(`  ✅ PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${msg}`);
      throw new Error(`Assertion failed: ${msg}`);
    }
  }

  // 1. Get or create test user
  const testEmail = `memory_test_${Date.now()}@mtrviola.com`;
  const user = await prisma.user.create({
    data: {
      email: testEmail,
      displayName: 'Alex Director',
      passwordHash: 'dummy_hash',
      role: 'SUPER_ADMIN',
      status: 'APPROVED',
    },
  });
  console.log(`👤 Created isolated test user: ${user.email} (ID: ${user.id})`);

  // Grant models
  const activeModel = await prisma.model.findFirst({ where: { isActive: true } });
  if (activeModel) {
    await prisma.modelGrant.create({
      data: {
        userId: user.id,
        modelId: activeModel.id,
        displayName: activeModel.name || activeModel.id,
      },
    });
  }

  // =========================================================================
  // SESSION 1 (Conversation Alpha): Record Profile, Preferences, and Project Area
  // =========================================================================
  console.log('\n--- 📂 SESSION 1 (Conversation Alpha): Writing Memory Files ---');
  
  const conv1 = await prisma.conversation.create({
    data: {
      userId: user.id,
      title: 'Session 1: Initial Onboarding & Project Specs',
      modelId: activeModel?.id || 'cx/gpt-5.6-sol',
    },
  });
  console.log(`💬 Conversation 1 ID: ${conv1.id}`);

  // Write profile.md
  const profileContent = `---
name: profile
description: User identity, role, and organization
---
# User Profile
- Name: Alex Vance
- Role: Lead Solutions Architect
- Company: Apex Global Media
- Primary Focus: High-throughput API Gateways & Distributed Storage`;

  const profRes = await executeMemoryTool(user.id, 'memory_write', {
    path: '/profile.md',
    content: profileContent,
    if_version: 'new',
  });
  assert(profRes.success === true, 'Session 1: memory_write created /profile.md with if_version="new"');
  assert(Boolean(profRes.new_version), `Session 1: /profile.md generated version: ${profRes.new_version}`);

  // Write preferences.md
  const prefContent = `---
name: preferences
description: Coding preferences and response guidelines
---
# Preferences
- Primary Language: PHP 8.3 and TypeScript
- Style: Highly modular, PSR-12 standard, strict typing
- Response Format: Markdown tables with explicit code blocks`;

  const prefRes = await executeMemoryTool(user.id, 'memory_write', {
    path: '/preferences.md',
    content: prefContent,
    if_version: 'new',
  });
  assert(prefRes.success === true, 'Session 1: memory_write created /preferences.md');

  // Write custom topic: /areas/project-titan.md
  const titanContent = `---
name: project-titan
description: Project Titan specs, microservices architecture, and Q4 launch
---
# Project Titan Specs
- Project Name: Project Titan
- Target Launch: Q4 2026
- Architecture: Event-driven microservices with Redis Streams & MySQL
- Secret Codename: TITAN-CORE-V2`;

  const titanRes = await executeMemoryTool(user.id, 'memory_write', {
    path: '/areas/project-titan.md',
    content: titanContent,
    if_version: 'new',
  });
  assert(titanRes.success === true, 'Session 1: memory_write created /areas/project-titan.md');

  // Verify stored rows in MySQL
  const dbFiles = await prisma.memoryFile.findMany({
    where: { userId: user.id },
    orderBy: { path: 'asc' },
  });
  assert(dbFiles.length === 3, `Session 1: 3 persistent memory files committed to MySQL`);
  assert(dbFiles.some((f) => f.path === '/profile.md'), 'MySQL verified: /profile.md exists');
  assert(dbFiles.some((f) => f.path === '/preferences.md'), 'MySQL verified: /preferences.md exists');
  assert(dbFiles.some((f) => f.path === '/areas/project-titan.md'), 'MySQL verified: /areas/project-titan.md exists');

  // =========================================================================
  // SESSION 2 (Conversation Beta): Cross-Session Recall with Zero Message History
  // =========================================================================
  console.log('\n--- 🧠 SESSION 2 (Conversation Beta): Cross-Session Injection & Recall ---');

  const conv2 = await prisma.conversation.create({
    data: {
      userId: user.id,
      title: 'Session 2: Fresh Thread Next Week',
      modelId: activeModel?.id || 'cx/gpt-5.6-sol',
    },
  });
  console.log(`💬 Conversation 2 ID: ${conv2.id} (Zero shared message history with Session 1)`);

  // Build memory context for user in Session 2
  const memoryContext = await buildMemoryContext(user.id);
  assert(memoryContext.hasMemory === true, 'Session 2: buildMemoryContext detected existing memory');
  assert(memoryContext.fileCount === 3, 'Session 2: buildMemoryContext loaded 3 memory files');
  assert(memoryContext.systemPromptAddition.includes('Alex Vance'), 'Session 2: Injected prompt contains profile Name (Alex Vance)');
  assert(memoryContext.systemPromptAddition.includes('Lead Solutions Architect'), 'Session 2: Injected prompt contains Role (Lead Solutions Architect)');
  assert(memoryContext.systemPromptAddition.includes('PHP 8.3 and TypeScript'), 'Session 2: Injected prompt contains Preferences (PHP 8.3)');
  assert(memoryContext.systemPromptAddition.includes('/areas/project-titan.md'), 'Session 2: Table of Contents includes /areas/project-titan.md');

  // Test live 9router completion with memory injection
  console.log(`🚀 Session 2: Querying live 9router model (${activeModel?.id}) to verify cross-session memory recall...`);
  const livePrompt = `You are Viola AI.\n${memoryContext.systemPromptAddition}`;
  const testQuestion = 'Who am I, what company do I work for, and what are my favorite languages?';

  const completionRes = await createNineRouterChatCompletion({
    model: activeModel?.id || 'cx/gpt-5.6-sol',
    messages: [
      { role: 'system', content: livePrompt },
      { role: 'user', content: testQuestion },
    ],
    stream: false,
  });

  if (completionRes.ok) {
    const json = await completionRes.json();
    const answer = json.choices?.[0]?.message?.content || '';
    console.log(`\n🤖 Model Response in Session 2:\n"${answer}"\n`);
    
    assert(
      answer.toLowerCase().includes('alex') || answer.toLowerCase().includes('solutions architect'),
      'Session 2: AI recalled user name/role accurately from memory'
    );
    assert(
      answer.toLowerCase().includes('apex') || answer.toLowerCase().includes('php'),
      'Session 2: AI recalled company/languages accurately from memory'
    );
  } else {
    console.warn(`  ⚠️ 9router returned ${completionRes.status} (proceeding with tool verification)`);
  }

  // =========================================================================
  // SESSION 3 (Conversation Gamma): Memory Mutation & Optimistic Locking Test
  // =========================================================================
  console.log('\n--- 🔒 SESSION 3: Memory Updates, String Replace & Optimistic Locking ---');

  // Read current version of /preferences.md
  const currentPref = await prisma.memoryFile.findUnique({
    where: { userId_path: { userId: user.id, path: '/preferences.md' } },
  });
  assert(Boolean(currentPref), 'Session 3: /preferences.md located');
  const originalVersion = currentPref!.version;

  // Stale version test (should reject)
  const staleRes = await executeMemoryTool(user.id, 'memory_str_replace', {
    path: '/preferences.md',
    old_str: 'PHP 8.3 and TypeScript',
    new_str: 'Go and Rust',
    if_version: 'stale_version_99999',
  });
  assert(staleRes.success === false, 'Session 3: Optimistic concurrency rejected stale version');
  assert(staleRes.error?.includes('Version mismatch') || staleRes.error?.includes('version'), 'Session 3: Version mismatch error reported');

  // Valid version update
  const validUpdate = await executeMemoryTool(user.id, 'memory_str_replace', {
    path: '/preferences.md',
    old_str: 'PHP 8.3 and TypeScript',
    new_str: 'PHP 8.3, TypeScript, and Python 3.12',
    if_version: originalVersion,
  });
  assert(validUpdate.success === true, 'Session 3: memory_str_replace succeeded with matching version');
  assert(validUpdate.new_version !== originalVersion, 'Session 3: New version hash generated');

  // Append new preference
  const appendRes = await executeMemoryTool(user.id, 'memory_append', {
    path: '/preferences.md',
    content: '\n- Database: Prefer raw SQL queries over heavyweight ORMs',
  });
  assert(appendRes.success === true, 'Session 3: memory_append appended content successfully');

  // Verify final content in MySQL
  const updatedPref = await prisma.memoryFile.findUnique({
    where: { userId_path: { userId: user.id, path: '/preferences.md' } },
  });
  assert(updatedPref!.content.includes('Python 3.12'), 'MySQL: /preferences.md contains updated Python 3.12');
  assert(updatedPref!.content.includes('Database: Prefer raw SQL'), 'MySQL: /preferences.md contains appended database preference');

  // =========================================================================
  // Clean up test user
  // =========================================================================
  await prisma.memoryFile.deleteMany({ where: { userId: user.id } });
  await prisma.message.deleteMany({ where: { conversation: { userId: user.id } } });
  await prisma.conversation.deleteMany({ where: { userId: user.id } });
  await prisma.modelGrant.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });

  console.log('\n=========================================================');
  console.log(`🎉 ALL ${passed}/${total} PERSISTENT MEMORY TESTS PASSED CLEANLY! 🎉`);
  console.log('=========================================================\n');
}

runMultiSessionMemoryTest()
  .catch((err) => {
    console.error('Multi-session memory test failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

