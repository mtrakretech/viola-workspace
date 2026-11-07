export const MAX_MEMORY_FILE_SIZE_BYTES = 8192; // 8KB soft cap

const SENSITIVE_PATTERNS = [
  // API Keys & Tokens
  /(?:api[_-]?key|access[_-]?token|secret[_-]?key|bearer\s+[a-zA-Z0-9_\-\.]+)/i,
  /sk-[a-zA-Z0-9]{20,}/,
  /ghp_[a-zA-Z0-9]{20,}/,
  /xox[baprs]-[a-zA-Z0-9]{10,}/,
  // Credit cards
  /\b(?:\d[ -]*?){13,16}\b/,
  // Social Security Numbers / IDs
  /\b\d{3}-\d{2}-\d{4}\b/,
  // Passwords
  /(?:password|passwd|pwd)\s*[:=]\s*\S+/i,
];

export interface GuardrailCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Validates memory path format and prevents directory traversal
 */
export function validateMemoryPath(path: string): { valid: boolean; normalized: string; error?: string } {
  if (!path || typeof path !== 'string') {
    return { valid: false, normalized: '', error: 'Path must be a non-empty string.' };
  }

  let normalized = path.trim().replace(/\\/g, '/');
  if (!normalized.startsWith('/')) {
    normalized = '/' + normalized;
  }

  // Prevent path traversal
  if (normalized.includes('..') || normalized.includes('//')) {
    return { valid: false, normalized: '', error: 'Path cannot contain ".." or double slashes.' };
  }

  // Reject non-markdown explicit extensions (e.g. .txt, .json, .exe)
  const lastDotIndex = normalized.lastIndexOf('.');
  const lastSlashIndex = normalized.lastIndexOf('/');
  if (lastDotIndex > lastSlashIndex && !normalized.endsWith('.md')) {
    return { valid: false, normalized: '', error: 'Memory files must have a .md extension.' };
  }

  // Enforce .md extension
  if (!normalized.endsWith('.md')) {
    normalized += '.md';
  }

  // Validate allowed characters: alphanumeric, dashes, underscores, slashes, dot
  if (!/^\/[a-zA-Z0-9_\-\.\/]+$/.test(normalized)) {
    return { valid: false, normalized: '', error: 'Path contains invalid characters.' };
  }

  return { valid: true, normalized };
}

/**
 * Checks if the content violates sensitive data guardrails (passwords, cards, keys)
 */
export function checkSensitiveContent(content: string): GuardrailCheckResult {
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(content)) {
      return {
        allowed: false,
        reason: 'Content contains potential sensitive data (credentials, API keys, payment info). Writing blocked by security guardrails.',
      };
    }
  }
  return { allowed: true };
}

/**
 * Validates byte size against soft size limit
 */
export function checkMemorySize(content: string): GuardrailCheckResult {
  const byteSize = Buffer.byteLength(content, 'utf8');
  if (byteSize > MAX_MEMORY_FILE_SIZE_BYTES) {
    return {
      allowed: false,
      reason: `File size (${byteSize} bytes) exceeds the maximum limit of ${MAX_MEMORY_FILE_SIZE_BYTES} bytes. Please consolidate or remove outdated information before writing.`,
    };
  }
  return { allowed: true };
}

export function checkMarkdownMemory(content: unknown): GuardrailCheckResult {
  if (typeof content !== 'string' || !content.trim()) {
    return { allowed: false, reason: 'Memory content must be non-empty Markdown.' };
  }
  if (!/^---\r?\n[\s\S]*?\r?\n---\r?\n/.test(content)) {
    return { allowed: false, reason: 'Memory files must start with YAML frontmatter.' };
  }
  return { allowed: true };
}

export const validateMemoryContent = (content: string) => {
  const markdown = checkMarkdownMemory(content);
  if (!markdown.allowed) return { valid: false, error: markdown.reason };
  const sensitive = checkSensitiveContent(content);
  if (!sensitive.allowed) return { valid: false, error: sensitive.reason };
  const size = checkMemorySize(content);
  if (!size.allowed) return { valid: false, error: size.reason };
  return { valid: true };
};
