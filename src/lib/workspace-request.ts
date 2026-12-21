// Share only overlapping reads. Completed responses are never cached.
const pendingReads = new Map<string, Promise<Response>>();

async function requestError(response: Response): Promise<Error> {
  const data = await response.json().catch(() => ({}));
  const firstError = Object.values(data.errors || {}).flat().find(value => typeof value === 'string');
  return Object.assign(new Error((firstError as string | undefined) || data.message || 'Unable to complete the request.'), { status: response.status });
}

// Startup: session, csrf token, branding and appearance come in ONE request (/workspace/boot).
// Parts are shared only during the first 5 seconds after page load; later reads go to their own address.
const BOOT_PARTS = ['session', 'csrf', 'branding', 'appearance'];
let boot: Promise<Record<string, { status: number; body: unknown } | null>> | null = null;
function fromBoot(name: string): Promise<Response | null> {
  if (!BOOT_PARTS.includes(name) || performance.now() > 5000) return Promise.resolve(null);
  boot ??= fetch('/clients-calendar/workspace/boot', { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) })
    .then(response => (response.ok ? response.json() : {})).catch(() => ({}));
  return boot.then(parts => {
    const part = parts[name];
    return part && part.status === 200 ? new Response(JSON.stringify(part.body), { status: 200, headers: { 'Content-Type': 'application/json' } }) : null;
  });
}

async function csrfToken(): Promise<string> {
  const booted = await fromBoot('csrf');
  if (booted) { const data = await booted.json(); if (typeof data.token === 'string' && data.token) return data.token; }
  const response = await fetch('/clients-calendar/workspace/csrf', {
    credentials: 'same-origin', signal: AbortSignal.timeout(30000), cache: 'no-store', headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw await requestError(response);
  const data = await response.json();
  if (typeof data.token !== 'string' || !data.token) throw new Error('Could not refresh your session. Please reload and try again.');
  return data.token;
}

function readWorkspace(url: string, headers: Record<string, string>) {
  const existing = pendingReads.get(url);
  if (existing) return existing;

  const request = fetch(url, { credentials: 'same-origin', headers, signal: AbortSignal.timeout(30000) });
  pendingReads.set(url, request);
  const release = () => {
    if (pendingReads.get(url) === request) pendingReads.delete(url);
  };
  // A stalled connection must not keep every subsequent retry attached to it.
  const expiry = setTimeout(release, 5000);
  const settled = () => { clearTimeout(expiry); release(); };
  void request.then(settled, settled);
  return request;
}

export async function workspaceRequest(path: string, body?: object) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const url = `/clients-calendar/workspace/${path}`;
  let response: Response;

  if (body) {
    // Reads started before a mutation must not be reused after it.
    pendingReads.clear();
    try {
      headers['X-CSRF-TOKEN'] = await csrfToken();
      if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
      const send = () => fetch(url, {
        method: 'POST', credentials: 'same-origin', headers,
        body: body instanceof FormData ? body : JSON.stringify(body),
      });
      response = await send();
      // Laravel rejects CSRF mismatches before the controller runs. Retry only
      // that rejection, once; never replay a write after a server/network error.
      if (response.status === 419) {
        headers['X-CSRF-TOKEN'] = await csrfToken();
        response = await send();
      }
    } finally {
      pendingReads.clear();
    }
  } else {
    // Each caller gets its own body and parsed objects, as with separate fetches.
    response = (await fromBoot(path)) ?? (await readWorkspace(url, headers)).clone();
  }

  if (!response.ok) throw await requestError(response);
  return response.json().catch(error => {
    if (error instanceof SyntaxError) return {};
    throw error; // Don't report interrupted response bodies as successful reads.
  });
}
