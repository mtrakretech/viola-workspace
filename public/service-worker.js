self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let notice = {};
  try { notice = event.data?.json() || {}; } catch { /* Show a generic notice for an unreadable payload. */ }
  event.waitUntil(Promise.all([
    self.registration.showNotification(notice.title || 'Viola Workspace', {
      dir: notice.dir === 'rtl' || notice.dir === 'ltr' ? notice.dir : (/[\u0600-\u06ff]/u.test((notice.title || '') + (notice.body || '')) ? 'rtl' : 'ltr'),
      body: notice.body || 'بۆ بینینی ئاگادارکردنەوەکان، ڤیۆلا وۆرکسپەیس بکەرەوە.',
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
    const url = event.notification.data?.url;
    const destination = typeof url === 'string' && (url.startsWith('/clients-calendar/') || (/^[/][?]tool=(password-manager|feedback|inspiration|logo-branding-brief|attendance-requests)$/.test(url)) || url === '/?approvals=1' || /^\/\?support=[0-9a-f-]{36}$/i.test(url)) ? url : null;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).pathname !== '/' || !('focus' in client)) continue;
      await client.focus();
      client.postMessage(destination ? { type: 'viola:notification-destination', url: destination } : { type: 'viola:open-notifications' });
      return;
    }
    return self.clients.openWindow(destination ? '/?destination=' + encodeURIComponent(destination) : '/?notifications=1');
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
