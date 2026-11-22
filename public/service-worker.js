self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let notice = {};
  try { notice = event.data?.json() || {}; } catch { /* Show a generic notice for an unreadable payload. */ }
  event.waitUntil(Promise.all([
    self.registration.showNotification(notice.title || 'Viola Workspace', {
      body: notice.body || 'Open Viola Workspace to view your notifications.',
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
    if (typeof url === 'string' && url.startsWith('/clients-calendar/') && !url.startsWith('//')) return self.clients.openWindow(url);
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).pathname !== '/' || !('focus' in client)) continue;
      await client.focus();
      client.postMessage({ type: 'viola:open-notifications' });
      return;
    }
    return self.clients.openWindow('/?notifications=1');
  })());
});
