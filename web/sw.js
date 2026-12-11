// 휴대폰 알림을 받아 보여 주고, 누르면 리포트 화면을 열어요.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'S과학수학학원', {
    body: d.body || '', icon: '/img/icon-192.png', badge: '/img/icon-192.png', data: { url: d.url || '/' }, tag: d.tag || undefined }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) return c.navigate(url).then(x => (x || c).focus());
    return self.clients.openWindow(url);
  }));
});
