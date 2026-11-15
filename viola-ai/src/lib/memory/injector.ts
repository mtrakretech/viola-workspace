import { prisma } from '@/lib/prisma';
import { parseFrontmatter } from './tools';

export interface MemoryContext {
  systemPromptAddition: string;
  hasMemory: boolean;
  fileCount: number;
}

/**
 * Builds the per-turn memory context to inject into the system prompt.
 * Keeps token cost low by only including /profile.md, /preferences.md,
 * and a compact Table of Contents for all other memory files.
 */
export async function buildMemoryContext(userId: string, userMessage = ''): Promise<MemoryContext> {
  try {
    const files = await prisma.memoryFile.findMany({
      // Client-scoped notes are injected only after workspace client authorization.
      where: { userId, NOT: [{ path: { startsWith: '/clients/' } }, { path: '/ai-instructions.json' }] },
      select: {
        path: true,
        userId: true,
        content: true,
        version: true,
        sizeBytes: true,
        updatedAt: true,
        isShared: true,
      },
      orderBy: { path: 'asc' },
    });

    if (files.length === 0) {
      return {
        systemPromptAddition: `\n\n## Persistent Memory System
You have access to a persistent markdown memory filesystem for this user.
Currently, no memory files exist yet.

### Memory Tools & Filing Rules:
- When the user shares durable facts, preferences, background, or project context, use \`memory_write\` (with if_version="new") or \`memory_append\` to record them.
- Standard taxonomy:
  - \`/profile.md\` — stable identity facts (role, company, background)
  - \`/preferences.md\` — user preferences on how the assistant should respond (tone, formatting, length)
  - \`/topics/<domain>.md\` — recurring facts by subject (e.g. \`/topics/branding.md\`)
  - \`/areas/<project>.md\` — active projects or responsibilities
  - \`/people/<name>.md\` — collaborators, team members, or clients
- Every file MUST start with YAML frontmatter containing \`name\` and \`description\`:
---
name: filename
description: one-line summary of what is in this file
---
- Only record facts directly stated by the user. Do not record speculation or sensitive credentials.
- Always use the exact version token returned when editing existing files.`,
        hasMemory: false,
        fileCount: 0,
      };
    }

    let profileContent = '';
    let preferencesContent = '';
    const otherFilesSummary: string[] = [];
    const topicTerms = new Set(userMessage.toLowerCase().match(/[a-z0-9][a-z0-9_-]{2,}/g) || []);
    const relevantFiles: typeof files = [];

    for (const file of files) {
      if (file.path === '/profile.md' && file.userId === userId) {
        profileContent = file.content;
      } else if (file.path === '/preferences.md' && file.userId === userId) {
        preferencesContent = file.content;
      } else {
        const { description } = parseFrontmatter(file.content);
        otherFilesSummary.push(`- \`${file.path}\` (v:${file.version}, ${file.sizeBytes}B): ${description}`);
        const searchable = `${file.path} ${description} ${file.content}`.toLowerCase();
        const matches = [...topicTerms].filter((term) => searchable.includes(term)).length;
        if (matches > 0) relevantFiles.push(file);
      }
    }

    let prompt = `\n\n## Persistent Memory System (Viola AI)
You have access to a persistent, self-expanding markdown memory system for this user.`;

    if (preferencesContent) {
      prompt += `\n\n### User Preferences (\`/preferences.md\`):\n\`\`\`markdown\n${preferencesContent.slice(0, 2000)}\n\`\`\``;
    }

    if (profileContent && /\b(who|name|role|company|about|i am|my)\b/i.test(userMessage)) {
      prompt += `\n\n### Relevant User Profile (\`/profile.md\`):\n\`\`\`markdown\n${profileContent.slice(0, 2000)}\n\`\`\``;
    }

    if (relevantFiles.length > 0) {
      const selected = relevantFiles
        .sort((a, b) => {
          const score = (file: typeof a) => [...topicTerms].filter((term) => `${file.path} ${file.content}`.toLowerCase().includes(term)).length;
          return score(b) - score(a);
        })
        .slice(0, 2);
      prompt += `\n\n### Relevant Memory For This Topic:\n${selected.map((file) => `#### \`${file.path}\`\n\`\`\`markdown\n${file.content.slice(0, 3000)}\n\`\`\``).join('\n')}`;
    }

    if (otherFilesSummary.length > 0) {
      prompt += `\n\n### Available User Memory Files (Table of Contents):\n${otherFilesSummary.join('\n')}
\n*Notice: If any listed memory file above is relevant to answering the user's question, call \`memory_read\` before responding to access full details.*`;
    }

    prompt += `\n\n### Memory Rules:
    1. **Recall**: Use the topic memory above when relevant. Call \`memory_read\` only when a listed file is needed but was not included.
2. **Update**: Whenever the user shares new facts, updates existing info, or requests memory changes, immediately call the appropriate memory tool (\`memory_write\`, \`memory_append\`, \`memory_str_replace\`, or \`memory_delete\`).
3. **Format**: Maintain YAML frontmatter (\`name\` and \`description\`) on every file.
4. **Safety**: Never save passwords, API keys, private tokens, or payment details.`;

    return {
      systemPromptAddition: prompt,
      hasMemory: true,
      fileCount: files.length,
    };
  } catch (err: any) {
    console.error('Failed to build memory context:', err);
    return {
      systemPromptAddition: '',
      hasMemory: false,
      fileCount: 0,
    };
  }
}
