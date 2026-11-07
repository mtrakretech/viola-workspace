import { prisma } from '@/lib/prisma';
import { memoryWrite } from './tools';
import { createNineRouterChatCompletion } from '@/lib/providers/ninerouter';
import { MAX_MEMORY_FILE_SIZE_BYTES } from './guardrails';

const COMPACT_THRESHOLD_BYTES = 5000; // Trigger consolidation when file exceeds ~5KB or has > 25 lines

/**
 * Runs consolidation on a single user's memory files
 */
export async function consolidateUserMemory(userId: string, defaultModel = 'gpt-4o-mini'): Promise<{ consolidatedCount: number; errors: string[] }> {
  const errors: string[] = [];
  let consolidatedCount = 0;

  try {
    const files = await prisma.memoryFile.findMany({
      where: { userId },
    });

    for (const file of files) {
      const lineCount = file.content.split('\n').length;
      const isLarge = file.sizeBytes > COMPACT_THRESHOLD_BYTES || lineCount > 30;

      if (!isLarge) continue;

      const prompt = `You are an expert knowledge curator. Your task is to consolidate and deduplicate the following markdown memory file for an AI assistant.
Rules:
1. Preserve all essential user facts, preferences, background, and project status.
2. Remove redundant, superseded, or duplicate bullet points.
3. Keep the exact same YAML frontmatter (with updated, highly accurate 'description').
4. Make the file compact, structured, and cleanly formatted.
5. Return ONLY the consolidated markdown content, with no introductory text, markdown code fences around the whole file, or explanations.

Current Content of "${file.path}":
${file.content}`;

      try {
        const response = await createNineRouterChatCompletion({
          model: defaultModel,
          messages: [{ role: 'user', content: prompt }],
          stream: false,
          temperature: 0.2,
        });

        if (!response.ok) {
          const errText = await response.text();
          errors.push(`Consolidation LLM call failed for ${file.path}: ${errText}`);
          continue;
        }

        const data = await response.json();
        let consolidatedText = data.choices?.[0]?.message?.content?.trim() || '';

        // Clean any code block wrappers if model wrapped the whole file in ```markdown ... ```
        if (consolidatedText.startsWith('```markdown')) {
          consolidatedText = consolidatedText.replace(/^```markdown\r?\n/, '').replace(/\r?\n```$/, '');
        } else if (consolidatedText.startsWith('```')) {
          consolidatedText = consolidatedText.replace(/^```\r?\n/, '').replace(/\r?\n```$/, '');
        }

        if (!consolidatedText || consolidatedText.length < 50) {
          errors.push(`Consolidated content for ${file.path} was unexpectedly empty or too short. Skipped.`);
          continue;
        }

        const writeRes = await memoryWrite(
          userId,
          file.path,
          consolidatedText,
          file.version,
          'SYSTEM_CONSOLIDATION'
        );

        if (writeRes.success) {
          consolidatedCount++;
          await prisma.memoryAudit.create({
            data: {
              userId,
              path: file.path,
              action: 'CONSOLIDATION',
              diff: `Consolidated from ${file.sizeBytes} bytes (${lineCount} lines) to ${Buffer.byteLength(consolidatedText, 'utf8')} bytes.`,
              actor: 'SYSTEM_CONSOLIDATION',
            },
          });
        } else {
          errors.push(`Write failed for ${file.path}: ${writeRes.error}`);
        }
      } catch (err: any) {
        errors.push(`Error consolidating ${file.path}: ${err.message}`);
      }
    }
  } catch (err: any) {
    errors.push(`Fatal error in consolidateUserMemory: ${err.message}`);
  }

  return { consolidatedCount, errors };
}

/**
 * Runs the global nightly consolidation job across all active users
 */
export async function runGlobalMemoryConsolidation(): Promise<{ totalConsolidated: number; errors: string[] }> {
  // Concurrency lock check
  const lockKey = 'CONSOLIDATION_LOCK';
  try {
    const existingLock = await prisma.cronLock.findUnique({ where: { id: lockKey } });
    if (existingLock) {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      if (existingLock.lockedAt > tenMinutesAgo) {
        return { totalConsolidated: 0, errors: ['Consolidation job already running.'] };
      }
      // Stale lock: update lock
      await prisma.cronLock.update({
        where: { id: lockKey },
        data: { lockedAt: new Date(), lockedBy: 'SYSTEM_CRON' },
      });
    } else {
      await prisma.cronLock.create({
        data: { id: lockKey, lockedAt: new Date(), lockedBy: 'SYSTEM_CRON' },
      });
    }

    let totalConsolidated = 0;
    const allErrors: string[] = [];

    const activeUsers = await prisma.user.findMany({
      where: { status: 'APPROVED' },
      select: { id: true },
    });

    for (const user of activeUsers) {
      const result = await consolidateUserMemory(user.id);
      totalConsolidated += result.consolidatedCount;
      allErrors.push(...result.errors);
    }

    // Release lock
    await prisma.cronLock.deleteMany({ where: { id: lockKey } });

    return { totalConsolidated, errors: allErrors };
  } catch (err: any) {
    await prisma.cronLock.deleteMany({ where: { id: lockKey } }).catch(() => {});
    return { totalConsolidated: 0, errors: [err.message] };
  }
}
