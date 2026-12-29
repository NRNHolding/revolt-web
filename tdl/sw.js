/* App-nya tetap terbuka tanpa sinyal. Yang tersimpan dipakai dulu, versi
   terbarunya diambil di belakang dan terpasang waktu app dibuka lagi.
   Data tugas tidak lewat sini - itu disimpan app.js sendiri. */
const RAK = 'tdl-1';
const ISI = ['./', 'app.js', 'dokumen.js', 'lembar.js', 'manifest.webmanifest', 'aset/simbol.png', 'aset/logo-dok.png', 'aset/Switzer-Light.ttf',
  'aset/Switzer-Medium.ttf', 'aset/Switzer-Semibold.ttf', 'aset/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(RAK).then(c => c.addAll(ISI)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('tdl-') && x !== RAK).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(RAK).then(async c => {
    const lama = await c.match(e.request, { ignoreSearch: true });
    const baru = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request.url.split('?')[0], r.clone()); return r; });
    if (!lama) return baru;
    e.waitUntil(baru.catch(() => {}));
    return lama;
  }));
});
