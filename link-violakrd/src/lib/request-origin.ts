/** Compare the browser origin to the HTTP request authority, not Next's bind address. */
export function sameRequestOrigin(origin: string | null, requestUrl: string, host: string | null, configured?: string): boolean {
  if (!origin) return false;
  if (configured) return origin === configured;
  try {
    const request = new URL(requestUrl);
    const authority = host || request.host;
    const expected = new URL(request.protocol + '//' + authority);
    if (expected.host !== authority || expected.username || expected.password || expected.pathname !== '/') return false;
    return origin === expected.origin;
  } catch {
    return false;
  }
}
