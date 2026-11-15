import { prisma } from '@/lib/prisma';
import { generateShortHash } from '@/lib/utils';
import {
  validateMemoryPath,
  checkSensitiveContent,
  checkMemorySize,
  checkMarkdownMemory,
} from './guardrails';
import yaml from 'yaml';
import { ToolDefinition } from '@/lib/providers/ninerouter';

export interface MemoryToolResult {
  success: boolean;
  message?: string;
  data?: any;
  files?: any[];
  content?: string;
  new_version?: string;
  error?: string;
  current_version?: string;
  current_content?: string;
}

/**
 * Extracts YAML frontmatter and description from markdown content
 */
export function parseFrontmatter(content: string): { frontmatter: Record<string, any>; body: string; description: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: content, description: 'No description' };
  }

  try {
    const parsed = yaml.parse(match[1]) || {};
    return {
      frontmatter: parsed,
      body: match[2],
      description: parsed.description || parsed.name || 'No description',
    };
  } catch {
    return { frontmatter: {}, body: content, description: 'No description' };
  }
}

export const parseFrontmatterDescription = (content: string) => parseFrontmatter(content).description;

/**
 * memory_list: List user's memory files with path, description, size, version, and updatedAt
 */
export async function memoryList(userId: string, pathPrefix?: string): Promise<MemoryToolResult> {
  try {
    const files = await prisma.memoryFile.findMany({
      where: {
        userId,
        ...(pathPrefix ? { path: { startsWith: pathPrefix } } : {}),
      },
      select: {
        path: true,
        version: true,
        sizeBytes: true,
        updatedAt: true,
        content: true,
      },
      orderBy: { path: 'asc' },
    });

    const listing = files.map((f) => {
      const { description } = parseFrontmatter(f.content);
      return {
        path: f.path,
        description,
        version: f.version,
        sizeBytes: f.sizeBytes,
        updatedAt: f.updatedAt.toISOString(),
      };
    });

    return { success: true, data: listing, files: listing };
  } catch (err: any) {
    return { success: false, error: `Failed to list memory: ${err.message}` };
  }
}

/**
 * memory_read: Read one or multiple memory files
 */
export async function memoryRead(userId: string, paths: string | string[]): Promise<MemoryToolResult> {
  const pathList = Array.isArray(paths) ? paths : [paths];
  const normalizedPaths: string[] = [];

  for (const p of pathList) {
    const { valid, normalized, error } = validateMemoryPath(p);
    if (!valid) {
      return { success: false, error: `Invalid path "${p}": ${error}` };
    }
    normalizedPaths.push(normalized);
  }

  try {
    const files = await prisma.memoryFile.findMany({
      where: {
        userId,
        path: { in: normalizedPaths },
      },
    });

    if (files.length === 0) {
      return {
        success: false,
        error: `File(s) not found: ${normalizedPaths.join(', ')}`,
      };
    }

    const results = files.map((f) => ({
      path: f.path,
      content: f.content,
      version: f.version,
      sizeBytes: f.sizeBytes,
      updatedAt: f.updatedAt.toISOString(),
    }));

    return {
      success: true,
      data: Array.isArray(paths) ? results : results[0],
      content: results[0]?.content,
    };
  } catch (err: any) {
    return { success: false, error: `Failed to read memory: ${err.message}` };
  }
}

/**
 * memory_write: Create or overwrite a memory file with optimistic concurrency
 */
export async function memoryWrite(
  userId: string,
  path: string,
  content: string,
  ifVersion: string,
  actor = 'AGENT'
): Promise<MemoryToolResult> {
  const { valid, normalized, error } = validateMemoryPath(path);
  if (!valid) {
    return { success: false, error: `Invalid path: ${error}` };
  }

  const markdownCheck = checkMarkdownMemory(content);
  if (!markdownCheck.allowed) {
    return { success: false, error: markdownCheck.reason };
  }

  // Guardrail check: sensitive data
  const sensitiveCheck = checkSensitiveContent(content);
  if (!sensitiveCheck.allowed) {
    return { success: false, error: sensitiveCheck.reason };
  }

  // Guardrail check: size cap
  const sizeCheck = checkMemorySize(content);
  if (!sizeCheck.allowed) {
    return { success: false, error: sizeCheck.reason };
  }

  const newVersion = generateShortHash(content + Date.now().toString());
  const sizeBytes = Buffer.byteLength(content, 'utf8');

  try {
    const existing = await prisma.memoryFile.findUnique({
      where: { userId_path: { userId, path: normalized } },
    });

    if (ifVersion === 'new') {
      if (existing) {
        return {
          success: false,
          error: `File "${normalized}" already exists with version ${existing.version}. Provide the version token to overwrite.`,
          current_version: existing.version,
          current_content: existing.content,
        };
      }

      const created = await prisma.memoryFile.create({
        data: {
          userId,
          path: normalized,
          content,
          version: newVersion,
          sizeBytes,
        },
      });
      await prisma.memoryRevision.create({ data: { fileId: created.id, content, version: newVersion } });

      await prisma.memoryAudit.create({
        data: {
          userId,
          path: normalized,
          action: 'AGENT_WRITE',
          diff: `[Created new file]\n${content.slice(0, 500)}`,
          actor,
        },
      });

      return {
        success: true,
        message: `Created "${normalized}" with version ${newVersion}.`,
        current_version: newVersion,
        new_version: newVersion,
      };
    }

    // Overwriting existing file: verify version
    if (!existing) {
      return {
        success: false,
        error: `File "${normalized}" does not exist. Use if_version="new" to create it.`,
      };
    }

    if (existing.version !== ifVersion) {
      return {
        success: false,
        error: `Version mismatch for "${normalized}". Current version is "${existing.version}", but you provided "${ifVersion}". Fetch current content and retry.`,
        current_version: existing.version,
        current_content: existing.content,
      };
    }

    await prisma.memoryRevision.create({ data: { fileId: existing.id, content: existing.content, version: existing.version } });
    const update = await prisma.memoryFile.updateMany({
      where: { userId, path: normalized, version: ifVersion },
      data: {
        content,
        version: newVersion,
        sizeBytes,
      },
    });

    if (update.count !== 1) {
      const current = await prisma.memoryFile.findUnique({ where: { userId_path: { userId, path: normalized } } });
      return {
        success: false,
        error: `Version mismatch for "${normalized}". Fetch current content and retry.`,
        current_version: current?.version,
        current_content: current?.content,
      };
    }

    await prisma.memoryAudit.create({
      data: {
        userId,
        path: normalized,
        action: 'AGENT_WRITE',
        diff: `[Updated from version ${ifVersion} to ${newVersion}]`,
        actor,
      },
    });

    return {
      success: true,
      message: `Updated "${normalized}" successfully (new version: ${newVersion}).`,
      current_version: newVersion,
      new_version: newVersion,
    };
  } catch (err: any) {
    return { success: false, error: `Failed to write memory: ${err.message}` };
  }
}

/**
 * memory_str_replace: Replace an exact substring in a memory file
 */
export async function memoryStrReplace(
  userId: string,
  path: string,
  oldStr: string,
  newStr: string,
  ifVersion: string,
  actor = 'AGENT'
): Promise<MemoryToolResult> {
  const { valid, normalized, error } = validateMemoryPath(path);
  if (!valid) return { success: false, error };

  try {
    const existing = await prisma.memoryFile.findUnique({
      where: { userId_path: { userId, path: normalized } },
    });

    if (!existing) {
      return { success: false, error: `File "${normalized}" does not exist.` };
    }

    if (existing.version !== ifVersion) {
      return {
        success: false,
        error: `Version mismatch for "${normalized}". Current version is "${existing.version}".`,
        current_version: existing.version,
        current_content: existing.content,
      };
    }

    const occurrences = existing.content.split(oldStr).length - 1;
    if (occurrences === 0) {
      return {
        success: false,
        error: `Target string was not found in "${normalized}".`,
        current_content: existing.content,
      };
    }

    if (occurrences > 1) {
      return {
        success: false,
        error: `Target string occurs ${occurrences} times in "${normalized}". Please provide more surrounding context to make it unique.`,
      };
    }

    const newContent = existing.content.replace(oldStr, newStr);
    return await memoryWrite(userId, normalized, newContent, ifVersion, actor);
  } catch (err: any) {
    return { success: false, error: `Failed to replace in memory: ${err.message}` };
  }
}

/**
 * memory_append: Append lines to an existing memory file
 */
export async function memoryAppend(
  userId: string,
  path: string,
  contentToAppend: string,
  ifVersion?: string,
  actor = 'AGENT'
): Promise<MemoryToolResult> {
  const { valid, normalized, error } = validateMemoryPath(path);
  if (!valid) return { success: false, error };

  try {
    const existing = await prisma.memoryFile.findUnique({
      where: { userId_path: { userId, path: normalized } },
    });

    if (!existing) {
      return {
        success: false,
        error: `File "${normalized}" does not exist. Use memory_write with if_version="new" to create it.`,
      };
    }

    if (!ifVersion || existing.version !== ifVersion) {
      return {
        success: false,
        error: `Version mismatch for "${normalized}". Current version is "${existing.version}".`,
        current_version: existing.version,
        current_content: existing.content,
      };
    }

    const separator = existing.content.endsWith('\n') ? '' : '\n';
    const newContent = `${existing.content}${separator}${contentToAppend}`;

    return await memoryWrite(userId, normalized, newContent, existing.version, actor);
  } catch (err: any) {
    return { success: false, error: `Failed to append to memory: ${err.message}` };
  }
}

/**
 * memory_delete: Delete a memory file
 */
export async function memoryDelete(
  userId: string,
  path: string,
  ifVersion: string,
  actor = 'AGENT'
): Promise<MemoryToolResult> {
  const { valid, normalized, error } = validateMemoryPath(path);
  if (!valid) return { success: false, error };

  try {
    const existing = await prisma.memoryFile.findUnique({
      where: { userId_path: { userId, path: normalized } },
    });

    if (!existing) {
      return { success: false, error: `File "${normalized}" does not exist.` };
    }

    if (existing.version !== ifVersion) {
      return {
        success: false,
        error: `Version mismatch for "${normalized}". Current version is "${existing.version}".`,
        current_version: existing.version,
      };
    }

    const deletion = await prisma.memoryFile.deleteMany({ where: { userId, path: normalized, version: ifVersion } });
    if (deletion.count !== 1) {
      return { success: false, error: `Version mismatch for "${normalized}". Fetch current content and retry.` };
    }

    await prisma.memoryAudit.create({
      data: {
        userId,
        path: normalized,
        action: 'ADMIN_DELETE',
        diff: `[Deleted file: ${normalized}]`,
        actor,
      },
    });

    return { success: true, message: `File "${normalized}" deleted successfully.` };
  } catch (err: any) {
    return { success: false, error: `Failed to delete memory: ${err.message}` };
  }
}

/**
 * Executes a memory tool by name with given arguments
 */
export async function executeMemoryTool(userId: string, name: string, args: Record<string, any>, authorizedClientId?: string): Promise<MemoryToolResult> {
  const paths: unknown[] = name === 'memory_read' ? (Array.isArray(args.paths) ? args.paths : [args.path || args.paths]) : name === 'memory_list' ? [args.path_prefix] : [args.path];
  for (const path of paths) {
    if (typeof path !== 'string') continue;
    const normalized = validateMemoryPath(name === 'memory_list' && path.endsWith('/') ? `${path}index.md` : path);
    if (!normalized.valid) return { success: false, error: normalized.error };
    if (normalized.normalized.startsWith('/clients/') && (!authorizedClientId || !normalized.normalized.startsWith(`/clients/${authorizedClientId}/`))) {
      return { success: false, error: 'Select an authorized workspace client before accessing its notes.' };
    }
  }
  switch (name) {
    case 'memory_list':
      {
        const result = await memoryList(userId, args.path_prefix);
        if (result.success && Array.isArray(result.data)) {
          const visible = result.data.filter((item: { path: string }) => !item.path.startsWith('/clients/') || Boolean(authorizedClientId && item.path.startsWith(`/clients/${authorizedClientId}/`)));
          result.data = visible; result.files = visible;
        }
        return result;
      }
    case 'memory_read':
      return await memoryRead(userId, args.path || args.paths);
    case 'memory_write':
      return await memoryWrite(userId, args.path, args.content, args.if_version);
    case 'memory_str_replace':
      return await memoryStrReplace(userId, args.path, args.old_str, args.new_str, args.if_version);
    case 'memory_append':
      return await memoryAppend(userId, args.path, args.content, args.if_version);
    case 'memory_delete':
      return await memoryDelete(userId, args.path, args.if_version);
    default:
      return { success: false, error: `Unknown memory tool: ${name}` };
  }
}

/**
 * OpenAI Tool schemas for function calling
 */
export const MEMORY_TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'memory_list',
      description: 'List user persistent memory files (path, description, version, size). Use this to see what memory files exist before reading them.',
      parameters: {
        type: 'object',
        properties: {
          path_prefix: {
            type: 'string',
            description: 'Optional path prefix filter, e.g. "/topics/" or "/areas/"',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_read',
      description: 'Read the full markdown content and version token of one or more memory files.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The file path to read, e.g. "/topics/branding.md" or "/profile.md"',
          },
          paths: {
            type: 'array',
            items: { type: 'string' },
            description: 'Array of file paths to read in batch',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_write',
      description: 'Create a new memory file or overwrite an existing file. For new files, set if_version to "new". For existing files, if_version MUST match the current version.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The path of the memory file (e.g. "/topics/marketing.md")',
          },
          content: {
            type: 'string',
            description: 'The full markdown content including YAML frontmatter with name and description.',
          },
          if_version: {
            type: 'string',
            description: 'Optimistic concurrency version. Use "new" if creating a brand new file, or the exact version string returned by memory_read/memory_list.',
          },
        },
        required: ['path', 'content', 'if_version'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_str_replace',
      description: 'Targeted string replacement in an existing memory file. old_str must occur exactly once in the file.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The memory file path',
          },
          old_str: {
            type: 'string',
            description: 'The exact string to find and replace (must be unique)',
          },
          new_str: {
            type: 'string',
            description: 'The new replacement string',
          },
          if_version: {
            type: 'string',
            description: 'The current file version',
          },
        },
        required: ['path', 'old_str', 'new_str', 'if_version'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_append',
      description: 'Append text or bullet points to the end of an existing memory file.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The memory file path',
          },
          content: {
            type: 'string',
            description: 'The content string to append at the end',
          },
          if_version: {
            type: 'string',
            description: 'The current file version',
          },
        },
        required: ['path', 'content', 'if_version'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_delete',
      description: 'Delete a memory file. Only call when explicitly requested by the user.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The path of the memory file to delete',
          },
          if_version: {
            type: 'string',
            description: 'The current file version',
          },
        },
        required: ['path', 'if_version'],
      },
    },
  },
];
