// Share only overlapping reads. Completed responses are never cached.
const pendingReads = new Map<string, Promise<Response>>();

function readWorkspace(url: string, headers: Record<string, string>) {
  const existing = pendingReads.get(url);
  if (existing) return existing;

  const request = fetch(url, { credentials: 'same-origin', headers });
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
      const csrf = await readWorkspace('/clients-calendar/workspace/csrf', headers);
      const data = await csrf.clone().json();
      headers['X-CSRF-TOKEN'] = data.token;
      if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
      response = await fetch(url, {
        method: 'POST', credentials: 'same-origin', headers,
        body: body instanceof FormData ? body : JSON.stringify(body),
      });
    } finally {
      pendingReads.clear();
    }
  } else {
    // Each caller gets its own body and parsed objects, as with separate fetches.
    response = (await readWorkspace(url, headers)).clone();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const firstError = Object.values(data.errors || {}).flat().find(value => typeof value === 'string');
    throw Object.assign(new Error((firstError as string | undefined) || data.message || 'Unable to complete the request.'), { status: response.status });
  }
  return data;
}
