/* TDL tetap terbuka tanpa sinyal, dan memperbarui dirinya sendiri.
   KODE dipakai dari simpanan di HP. Versi barunya diambil di belakang dan
   diganti sekaligus, jadi tidak pernah tercampur antara lama dan baru.
   app.js yang menampilkan tombol Perbarui.
   Data tugas tidak lewat sini - itu disimpan app.js sendiri. */
const RAK = 'tdl-2';
const KODE = ['./', 'app.js', 'dokumen.js', 'lembar.js', 'manifest.webmanifest'];
const ASET = ['aset/simbol.png', 'aset/logo-dok.png', 'aset/Switzer-Light.ttf', 'aset/Switzer-Medium.ttf', 'aset/Switzer-Semibold.ttf', 'aset/icon-192.png'];
const segar = u => new Request(u, { cache: 'no-cache' });
const teks = async (c, u) => (await c.match(u))?.text();

/* Tanda pengenal versi yang tersimpan: berubah kalau isi KODE berubah. */
async function versi(c) {
  const isi = (await Promise.all(KODE.map(u => teks(c, u)))).join('\0');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(isi));
  return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
}

let jalan = null;
const periksa = () => jalan ||= (async () => {
  const c = await caches.open(RAK), r = await Promise.all(KODE.map(u => fetch(segar(u))));
  if (!r.every(x => x.ok && !x.redirected)) return;
  const baru = await Promise.all(r.map(x => x.clone().text())), lama = await Promise.all(KODE.map(u => teks(c, u)));
  if (baru.some((t, i) => t !== lama[i])) await Promise.all(KODE.map((u, i) => c.put(u, r[i])));
})().catch(() => {}).finally(() => { jalan = null; });

self.addEventListener('install', e => e.waitUntil(caches.open(RAK).then(c => c.addAll([...KODE, ...ASET].map(segar))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('tdl-') && x !== RAK).map(x => caches.delete(x)))).then(() => self.clients.claim())));

/* app.js bertanya "cek": dijawab versi yang tersimpan, lalu sekali lagi
   sesudah memeriksa server. Beda dari jawaban pertama berarti ada yang baru. */
self.addEventListener('message', e => {
  if (e.data !== 'cek') return;
  e.waitUntil((async () => {
    const c = await caches.open(RAK), jawab = async () => e.source?.postMessage({ versi: await versi(c) });
    await jawab(); await periksa(); await jawab();
  })());
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const kode = KODE.some(k => new URL(k, self.registration.scope).pathname === u.pathname);
  /* Cadangan kalau app.js yang terpasang rusak dan tidak sempat bertanya. */
  if (e.request.mode === 'navigate') e.waitUntil(new Promise(r => setTimeout(r, 15000)).then(periksa));
  e.respondWith(caches.open(RAK).then(async c => {
    const lama = await c.match(e.request, { ignoreSearch: true });
    if (lama && kode) return lama;
    const baru = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request.url.split('?')[0], r.clone()); return r; });
    if (!lama) return baru;
    e.waitUntil(baru.catch(() => {}));
    return lama;
  }));
});
