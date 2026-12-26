self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

// New stories are kept on the device before anyone opens them, in the same store as the page (src/components/stories/storyMedia.ts).
// A browser is only woken by notifications, so each of them is also the moment to look.
const STORY_MB = 25, STORIES_MB = 80;
let fetchingStories = null;
function storiesAhead() {
  fetchingStories ??= (async () => {
    const answer = await fetch('/clients-calendar/workspace/stories/ahead', { credentials: 'same-origin', headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!answer.ok || answer.redirected) return;
    const { person, files } = await answer.json();
    const store = await caches.open('viola-stories-' + person);
    const thin = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType ?? '');
    let room = STORIES_MB * 1048576;
    for (const { path, type } of files) {
      const address = '/clients-calendar/workspace/' + path;
      if (await store.match(address)) continue;
      const large = /^(video|audio)\//.test(type);
      if (large && (thin || room <= 0)) continue;
      const stop = new AbortController();
      try {
        const file = await fetch(address, { credentials: 'same-origin', signal: stop.signal });
        const size = Number(file.headers.get('content-length')) || 0;
        if (file.status !== 200 || size > Math.min(room, STORY_MB * 1048576)) { stop.abort(); continue; }
        await store.put(address, file);
        if (large) room -= size;
      } catch (error) { if (error?.name === 'QuotaExceededError') return; }
    }
  })().catch(() => {}).finally(() => { fetchingStories = null; });
  return fetchingStories;
}
self.addEventListener('message', event => { if (event.data?.type === 'viola:stories-ahead') event.waitUntil(storiesAhead()); });
self.addEventListener('periodicsync', event => { if (event.tag === 'stories') event.waitUntil(storiesAhead()); });

const rtlScript = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;

function notificationText(text) {
  return text.split(/(\r\n|[\n\r\u2028\u2029])/u).map(paragraph => {
    if (!rtlScript.test(paragraph)) return paragraph;
    // Replace the server's legacy RLM + embedding wrapper with an isolate.
    const content = paragraph.replace(/^\u200f\u202b(.*)\u202c\u200f$/u, '$1');
    return '\u200f\u2067' + content + '\u2069\u200f';
  }).join('');
}

self.addEventListener('push', event => {
  let notice = {};
  try { notice = event.data?.json() || {}; } catch { /* Show a generic notice for an unreadable payload. */ }
  const title = notice.title || 'Viola Workspace';
  const body = notice.body || 'بۆ بینینی ئاگادارکردنەوەکان، ڤیۆلا وۆرکسپەیس بکەرەوە.';
  event.waitUntil(Promise.all([
    storiesAhead(),
    self.registration.showNotification(notificationText(title), {
      dir: notice.dir === 'rtl' || notice.dir === 'ltr' ? notice.dir : (rtlScript.test(title + body) ? 'rtl' : 'ltr'),
      body: notificationText(body),
      icon: '/viola-app-192-v2.png',
      silent: notice.silent === true,
      tag: notice.id ? 'announcement-' + notice.id : 'workspace-device-test',
      data: { url: notice.url },
    }),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
      for (const client of windows) client.postMessage({ type: 'viola:notification-received' });
    }),
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const value = event.notification.data?.url;
    let destination;
    if (typeof value === 'string') {
      try {
        const url = new URL(value, self.location.origin);
        if (url.origin === self.location.origin && (url.pathname === '/' || url.pathname.startsWith('/clients-calendar/'))) {
          destination = url.pathname + url.search + url.hash;
        }
      } catch { /* An invalid action opens the notification center. */ }
    }
    const launch = destination && destination !== '/'
      ? '/?destination=' + encodeURIComponent(destination)
      : '/?notifications=1';
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.frameType && client.frameType !== 'top-level') continue;
      const current = new URL(client.url);
      if (current.origin !== self.location.origin || current.pathname !== '/' || !client.navigate) continue;
      try {
        const updated = await client.navigate(launch);
        if (updated) return updated.focus();
      } catch { /* The app window may have closed during navigation. */ }
    }
    return self.clients.openWindow(launch);
  })());
});

// A minimal offline fallback for page navigations; retry automatically on reconnect.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0c0c0c"><title>You are offline</title><style>html,body{margin:0;min-height:100%;background:#0c0c0c;color:#f4e8be;font-family:system-ui,sans-serif}body{min-height:100dvh;display:grid;place-items:center;box-sizing:border-box;padding:24px}h1{margin:0;text-align:center;font-size:clamp(22px,5vw,32px);font-weight:650}</style><h1 role="status">You are offline</h1><script>window.addEventListener("online",()=>location.reload())</script></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
