/* يعمل فقط عند رفع الموقع على استضافة: الشبكة أولًا، والكاش وقت انقطاعها */
const CACHE = 'mal3abna-v2';
const FILES = ['index.html', 'pitches.html', 'my-bookings.html', 'tools.html', 'game.html', 'admin.html', 'about.html', 'assets/js/core.js', 'assets/js/booking.js', 'assets/js/admin.js', 'assets/js/tools.js', 'assets/css/styles.css', 'assets/css/extras.css', 'assets/icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
