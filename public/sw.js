/* global self, caches */
const cacheName = 'pension-offline-v1';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add('/offline.html')));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([self.clients.claim(), caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('pension-offline-') && key !== cacheName).map(key => caches.delete(key))))]));
});
self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(async () => await caches.match('/offline.html') ?? Response.error()));
  }
});
