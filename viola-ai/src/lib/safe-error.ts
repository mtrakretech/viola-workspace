// Returns a message that is safe to show to browsers. Raw server errors (filesystem paths,
// module resolution failures, driver errors) are logged on the server and replaced by a fallback.
const INTERNAL_DETAIL = /(\/home\/|\/Users\/|\/var\/|\/tmp\/|\/private\/|[A-Za-z]:\\|\/domains\/|hbuilds|node_modules|\.next|\.mjs|\.cjs|\.tsx?\b|\.jsx?\b|Cannot find module|Setting up fake worker|ENOENT|EACCES|EPERM|ECONNREFUSED|PrismaClient|\bat\s+\S+\s+\()/i;

export function publicErrorMessage(error: unknown, fallback: string): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string'
          ? (error as { message: string }).message
          : '';
  if (!message) return fallback;
  if (message.length > 240 || INTERNAL_DETAIL.test(message) || /[\w.-]+\/[\w.-]+\//.test(message)) {
    console.error('[public-error suppressed]', error);
    return fallback;
  }
  return message;
}
