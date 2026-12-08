// Share only overlapping reads. Completed responses are never cached.
const pendingReads = new Map<string, Promise<Response>>();

async function requestError(response: Response): Promise<Error> {
  const data = await response.json().catch(() => ({}));
  const firstError = Object.values(data.errors || {}).flat().find(value => typeof value === 'string');
  return Object.assign(new Error((firstError as string | undefined) || data.message || 'Unable to complete the request.'), { status: response.status });
}

async function csrfToken(): Promise<string> {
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
    response = (await readWorkspace(url, headers)).clone();
  }

  if (!response.ok) throw await requestError(response);
  return response.json().catch(error => {
    if (error instanceof SyntaxError) return {};
    throw error; // Don't report interrupted response bodies as successful reads.
  });
}
