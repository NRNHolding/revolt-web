/* Katalog Revolt Industry: menggambar produk, menyusun pesanan, dan mengirimnya ke WhatsApp.

   Harga, diskon, dan status produk dibaca dari Revolt Hub (Toko.gs) setiap halaman
   dibuka. Harganya baru ditulis sesudah hub menjawab, supaya pembeli tidak sempat
   melihat harga lama. Kalau hub tidak menjawab, dipakai PRODUK_BAWAAN dari katalog.js.
   Kode voucher diperiksa di server; daftarnya tidak pernah sampai ke halaman ini.

   Pesanan dicatat di hub dulu, lalu jadi gambar bernomor (slip.js). Yang dikirim ke
   WhatsApp cuma nomor dan alamat gambarnya, jadi tidak ada harga yang bisa diketik
   ulang. Kalau hub tidak menjawab, dipakai pesan teks supaya pesanannya tidak hilang. */
'use strict';
{
const WA = 'https://wa.me/6282132922625?text=';
const JENIS = [['', 'All', 'Semua'], ['tas', 'Bags', 'Tas'], ['dompet', 'Wallets', 'Dompet'], ['gawai', 'Tech', 'Gadget'], ['jam', 'Watches', 'Jam tangan'],
  ['kunci', 'Keys', 'Kunci'], ['motor', 'Motorcycle and bicycle', 'Motor dan sepeda'], ['pakai', 'Belts and wear', 'Sabuk dan pakaian'], ['lain', 'More', 'Lainnya']];
const KELOMPOK = { g: ['riding gloves', 'sarung tangan'], t: ['bags', 'tas'], w: ['wallets', 'dompet'], a: ['belts and accessories', 'sabuk dan aksesori'] };
const BULAN = [['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']];
const BANYAK = 99, SABAR = 9000, SABAR_PESAN = 30000, SEGAR = 6e5;

const $ = s => document.querySelector(s), semua = s => [...document.querySelectorAll(s)];
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const simpan = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const ambil = k => { try { return localStorage.getItem(k); } catch { return null; } };

const dwi = semua('[data-id]').map(el => ({ el, en: el.textContent, id: el.dataset.id }));
let bhs = ambil('rvlt_bahasa') || (/^id\b/i.test(navigator.language || '') ? 'id' : 'en');
const id = () => bhs === 'id', t = (en, ind) => id() ? ind : en;
const rp = n => (id() ? 'Rp\u00a0' : 'IDR\u00a0') + n.toLocaleString(id() ? 'id-ID' : 'en-US');
const tgl = s => { const [, b, h] = s.split('-').map(Number); return h + ' ' + BULAN[id() ? 1 : 0][b - 1]; };

/* ── data ── */
let PRODUK = PRODUK_BAWAAN.map(x => ({ ...x, p: 0, s: '', x: 0 }));
let UMUM = null, siap = false, terakhir = 0, coba = 0;
let saring = '', penuh = false;
const warna = {};                       // nomor warna yang sedang tampil, per produk
const isi = new Map();                  // "<id produk>|<warna Inggris>" -> jumlah
const contoh = new Set();               // nomor foto custom yang dipilih
let V = null, kode = '', kabarV = '';   // voucher yang berlaku, kode tersimpan, pesan di bawah kolomnya
let kabarIsi = '', kabarBuat = '', gagalBuat = 0, sibuk = false;
let TERCATAT = null, alamatGambar = '';   // pesanan terakhir yang sudah bernomor, supaya tombolnya aman ditekan dua kali
try {
  const x = JSON.parse(ambil('rvlt_pesanan') || '{}');
  (x.isi || []).forEach(([k, n]) => { if (typeof k === 'string' && n > 0) isi.set(k, Math.min(BANYAK, Math.round(n))); });
  (x.contoh || []).forEach(n => { if (CUSTOM.some(c => c[0] === n)) contoh.add(n); });
  Object.assign(warna, x.warna); kode = String(x.kode || '');
} catch {}

const cari = i => PRODUK.find(p => p.id === i);
const nomorWarna = p => p.w[warna[p.id]] ? warna[p.id] : (p.w[p.a] ? p.a : 0);
const kunci = (p, i = nomorWarna(p)) => p.id + '|' + (p.w[i] ? p.w[i][0] : '');
const namaWarna = w => w ? w[id() ? 1 : 0] : '';
const alamatFoto = f => !f ? '' : f.startsWith('d:') ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.slice(2)) + '&sz=w1000' : 'aset/produk/' + f + '.webp';
const berkas = n => 'aset/custom/' + String(n).padStart(3, '0') + '.webp';
const catat = () => { kabarBuat = ''; gagalBuat = 0; simpan('rvlt_pesanan', JSON.stringify({ isi: [...isi], contoh: [...contoh], warna, kode })); };

/* Potongan voucher dihitung dari produk yang memang kena, bukan dari seluruh pesanan. */
function hitung() {
  const baris = [...isi].map(([k, n]) => {
    const g = k.indexOf('|'), p = cari(k.slice(0, g)), w = p?.w.find(x => x[0] === k.slice(g + 1)), h = p && (p.p || p.h);
    return { k, n, p, w, h, j: h * n };
  }).filter(b => b.p && (b.w || !b.p.w.length));            // produk baru bisa belum dikenal sebelum hub menjawab
  const jml = a => a.reduce((s, b) => s + b.j, 0), r = { baris, sub: jml(baris), pot: 0, sebab: '' };
  if (V && baris.length) {
    const kelompok = baris.filter(b => !V.k.length || V.k.includes(b.p.k)), dasar = jml(kelompok.filter(b => V.gabung || !b.p.p));
    if (!kelompok.length) r.sebab = 'kelompok';
    else if (!dasar) r.sebab = 'diskon';
    else if (dasar < V.min) { r.sebab = 'kurang'; r.kurang = V.min - dasar; }
    else { r.pot = V.j === '%' ? Math.round(dasar * V.v / 100) : Math.min(V.v, dasar); if (V.maks) r.pot = Math.min(r.pot, V.maks); }
  }
  r.total = r.sub - r.pot;
  return r;
}

/* ── hubungan ke hub ── */
async function tanya(q, kirim) {
  const c = new AbortController(), w = setTimeout(() => c.abort(), kirim ? SABAR_PESAN : SABAR), isian = new URLSearchParams(q);
  try { return JSON.parse(await (await fetch(kirim ? API_TOKO : API_TOKO + '?' + isian, { signal: c.signal, ...(kirim ? { method: 'POST', body: isian } : {}) })).text()); }
  catch { return null; } finally { clearTimeout(w); }
}
async function muat() {
  terakhir = Date.now();
  const r = await tanya({ action: 'tokoPublik' });
  if (!r?.ok && coba < 3) setTimeout(muat, [4000, 15000, 60000][coba++]);   // hub kadang telat menjawab
  if (r?.ok) { coba = 0; if (Array.isArray(r.produk)) PRODUK = r.produk; UMUM = r.umum; }
  else if (siap) return;                                    // sudah ada harga di layar; biarkan
  siap = true;
  /* Yang habis atau sudah tidak dijual dikeluarkan dari pesanan, dan pembelinya diberi tahu.
     Cuma kalau daftarnya memang dari hub: daftar bawaan tidak tahu produk yang baru. */
  let hilang = 0;
  if (r?.ok) for (const k of [...isi.keys()]) {
    const g = k.indexOf('|'), p = cari(k.slice(0, g));
    if (!p || p.x || (p.w.length && !p.w.some(w => w[0] === k.slice(g + 1)))) { isi.delete(k); hilang++; }
  }
  if (hilang) { kabarIsi = hilang; catat(); }
  gambar();
  if (kode && r?.ok) await pakaiKode(kode, true);
}
async function pakaiKode(k, diam) {
  k = k.toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z0-9]{3,20}$/.test(k)) { kabarV = 'salah'; gambarVoucher(); return; }
  const b = $('#pakai'); b.disabled = true; kabarV = 'cek'; gambarVoucher();
  const r = await tanya({ action: 'tokoVoucher', kode: k });
  b.disabled = false;
  if (r?.ok) { V = r.v; kode = V.kode; kabarV = ''; $('#kode').value = ''; }
  else if (diam && V && (!r || r.sebab === 'ramai')) kabarV = '';           // sudah pernah diterima; biarkan
  else { V = null; kabarV = r ? r.sebab : 'putus'; if (r && r.sebab !== 'ramai') kode = ''; if (diam && kabarV === 'salah') kabarV = 'lewat'; }
  catat(); gambarPesanan();
}

/* ── kartu ── */
function ubin(p, w) {
  const f = w ? alamatFoto(w[3]) : '';
  const cap = p.x ? `<span class="cap">${t('Sold out', 'Habis')}</span>` : siap && p.p ? `<span class="cap merah">-${Math.max(1, Math.round((1 - p.p / p.h) * 100))}%</span>` : '';
  return f ? `<div class="ubin"><img src="${e(f)}" width="800" height="800" loading="lazy" alt="${e(p.n + (w ? ', ' + namaWarna(w) : ''))}">${cap}</div>`
    : `<div class="ubin kosong"><img src="aset/simbol.png" width="700" height="921" loading="lazy" alt=""><span class="nanti">${t('We send photos on WhatsApp', 'Fotonya kami kirim lewat WhatsApp')}</span>${cap}</div>`;
}
function tombol(sifat, ya, nama, habis) {
  if (habis) return `<div class="dorong"><button type="button" class="pil" disabled>${t('Sold out', 'Habis')}</button></div>`;
  const s = ya ? t('Picked', 'Dipilih') : t('Pick', 'Pilih');
  return `<div class="dorong"><button type="button" class="pil" ${sifat} aria-pressed="${ya}" aria-label="${e(s + ': ' + nama)}">${s}</button></div>`;
}
function kartuProduk(p) {
  const i = nomorWarna(p), w = p.w[i], ya = isi.has(kunci(p));
  const titik = p.w.length > 1 ? `<div class="warna" role="group" aria-label="${t('Colour', 'Warna')}">` + p.w.map((c, n) =>
    `<button type="button" data-warna="${n}" aria-pressed="${n === i}" aria-label="${e(namaWarna(c))}" title="${e(namaWarna(c))}"><i style="background:${e(c[2])}"${/stitch/i.test(c[0]) ? ' class="jahit"' : ''}></i></button>`).join('') + '</div>' : '';
  const harga = !siap ? '<p class="harga tunggu"><span></span></p>'
    : `<p class="harga">${p.p ? `<s>${rp(p.h)}</s> ` : ''}${rp(p.p || p.h)}</p>` + (p.p && p.s ? `<p class="sampai">${t('Until ', 'Sampai ')}${tgl(p.s)}</p>` : '');
  return `<li class="kartu${ya ? ' ya' : ''}${p.x ? ' habis' : ''}" data-produk="${e(p.id)}">${ubin(p, w)}<h3>${e(p.n)}</h3>${harga}${titik}${w ? `<p class="namawarna"${titik ? '' : ' style="margin-top:8px"'}>${e(namaWarna(w))}</p>` : ''}<p class="ket">${e(t(p.en || p.ket, p.ket || p.en))}</p>${tombol('data-pilih', ya, p.n + (w ? ', ' + namaWarna(w) : ''), p.x)}</li>`;
}
function kartuCustom(c) {
  const w = t(c[3], c[4]), ya = contoh.has(c[0]);
  return `<li class="kartu${ya ? ' ya' : ''}"><div class="ubin tegak"><img src="${berkas(c[0])}" width="480" height="600" loading="lazy" alt="${e(c[2] + (w ? ', ' + w : ''))}"></div><h3>${e(c[2])}</h3><p class="ket">${e(w)}</p>${tombol(`data-contoh="${c[0]}"`, ya, c[2] + (w ? ', ' + w : ''))}</li>`;
}
/* Foto yang alamatnya sama dipakai lagi, supaya tidak berkedip saat kartunya digambar ulang. */
function isiRak(ul, html) {
  const lama = {}; ul.querySelectorAll('.ubin img').forEach(i => { lama[i.getAttribute('src')] = i; });
  ul.innerHTML = html;
  ul.querySelectorAll('.ubin img').forEach(i => { const l = lama[i.getAttribute('src')]; if (l) { l.alt = i.alt; i.replaceWith(l); delete lama[i.getAttribute('src')]; } });
}
function gambarProduk() {
  semua('.rak[data-k]').forEach(ul => {
    const d = PRODUK.filter(p => p.k === ul.dataset.k);
    ul.closest('section').hidden = !d.length;
    isiRak(ul, d.map(kartuProduk).join('') + (ul.dataset.k === 'w' && d.length % 3 === 2
      ? `<li class="foto"><img src="aset/dompet.webp" width="1100" height="1339" loading="lazy" alt="${t('Brown leather wallet with cream stitching, held in one hand', 'Dompet kulit cokelat dengan jahitan krem')}"></li>` : ''));
  });
}
function gambarCustom() {
  const d = CUSTOM.filter(c => !saring || c[1] === saring), awal = 10;
  $('#saring').innerHTML = JENIS.map(g => `<button type="button" data-saring="${g[0]}" aria-pressed="${g[0] === saring}">${t(g[1], g[2])} ${g[0] ? CUSTOM.filter(c => c[1] === g[0]).length : CUSTOM.length}</button>`).join('');
  isiRak($('#rakcustom'), (penuh ? d : d.slice(0, awal)).map(kartuCustom).join(''));
  $('#lagi').hidden = penuh || d.length <= awal;
  $('#lagi').textContent = t('Show all ', 'Tampilkan semua ') + d.length;
}

/* ── pesanan ── */
const kalimat = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + t(' and ', ' dan ') + a[a.length - 1];
function pesanVoucher(r) {
  const kel = V && V.k.length ? kalimat(V.k.map(k => KELOMPOK[k][id() ? 1 : 0])) : '';
  if (V && r.sebab === 'kelompok') return t(`This code only works on ${kel}.`, `Kode ini cuma untuk ${kel}.`);
  if (V && r.sebab === 'diskon') return t('This code does not work on discounted items.', 'Kode ini tidak berlaku untuk produk yang sedang diskon.');
  if (V && r.sebab === 'kurang') return t(`Add ${rp(r.kurang)} more${kel ? ' of ' + kel : ''} to use this code.`, `Tambah ${rp(r.kurang)} lagi${kel ? ' untuk ' + kel : ''} supaya kode ini berlaku.`);
  return { cek: t('Checking…', 'Mengecek…'), salah: t('We do not recognise that code.', 'Kodenya tidak dikenal.'), lewat: t('That code has expired.', 'Kodenya sudah tidak berlaku.'),
    ramai: t('Too many tries. Wait a few minutes.', 'Terlalu banyak percobaan. Tunggu beberapa menit.'), putus: t('We could not check the code. Try again.', 'Kodenya belum bisa dicek. Coba lagi.') }[kabarV] || '';
}
function gambarVoucher(r = hitung()) {
  $('#voucher').hidden = !r.baris.length;
  $('#formkode').hidden = !!V; $('#terpasang').hidden = !V;
  if (V) $('#namakode').textContent = V.kode + ', ' + t('', 'potong ') + (V.j === '%' ? V.v + '%' : rp(V.v)) + t(' off', '') + (V.maks ? t(', up to ', ', paling banyak ') + rp(V.maks) : '');
  const p = pesanVoucher(r); $('#kabarkode').textContent = p; $('#kabarkode').hidden = !p;
}
function gambarPesanan() {
  const r = hitung(), n = r.baris.reduce((s, b) => s + b.n, 0) + contoh.size;
  $('#bilah').hidden = !n; document.body.classList.toggle('pilih', !!n);
  $('#jumlah').textContent = n + t(n === 1 ? ' item' : ' items', ' produk') + (siap && r.baris.length ? ', ' + rp(r.total) : '');
  if (!n && $('#pesanan').open) $('#pesanan').close();
  $('#kabarisi').hidden = !kabarIsi;
  $('#kabarisi').textContent = kabarIsi ? t(`${kabarIsi === 1 ? '1 item is' : kabarIsi + ' items are'} no longer available, so we removed ${kabarIsi === 1 ? 'it' : 'them'}.`, `${kabarIsi} produk sudah tidak tersedia, jadi kami keluarkan.`) : '';
  $('#baris').innerHTML = r.baris.map(b => { const f = b.w ? alamatFoto(b.w[3]) : '', nm = b.p.n + (b.w ? ', ' + namaWarna(b.w) : ''); return `<li data-k="${e(b.k)}">
      <img src="${e(f || 'aset/simbol.png')}"${f ? '' : ' class="simbol"'} width="72" height="72" alt="">
      <div><b>${e(b.p.n)}</b>${b.w ? `<span>${e(namaWarna(b.w))}</span>` : ''}
        <div class="hitung"><button type="button" data-ubah="-1" aria-label="${e(t('One less: ', 'Kurangi: ') + nm)}">−</button><output>${b.n}</output><button type="button" data-ubah="1" aria-label="${e(t('One more: ', 'Tambah: ') + nm)}"${b.n >= BANYAK ? ' disabled' : ''}>+</button></div></div>
      <p>${siap ? (b.p.p ? `<s>${rp(b.p.h * b.n)}</s>` : '') + rp(b.j) : ''}</p></li>`; }).join('')
    + CUSTOM.filter(c => contoh.has(c[0])).map(c => { const w = t(c[3], c[4]); return `<li><img src="${berkas(c[0])}" width="72" height="72" alt="">
      <div><b>${e(c[2])}</b><span>${t('Custom, similar to this photo', 'Custom, mirip foto ini')}</span><button type="button" class="taut" data-buang="${c[0]}" aria-label="${e(t('Remove: ', 'Hapus: ') + c[2] + (w ? ', ' + w : ''))}">${t('Remove', 'Hapus')}</button></div>
      <p>${t('Quoted later', 'Dihitung nanti')}</p></li>`; }).join('');
  gambarVoucher(r);
  $('#total').hidden = !r.baris.length || !siap;
  $('#total').innerHTML = (r.pot ? `<div><dt>Subtotal</dt><dd>${rp(r.sub)}</dd></div><div><dt>Voucher ${e(V.kode)}</dt><dd>-${rp(r.pot)}</dd></div>` : '') + `<div class="besar"><dt>Total</dt><dd>${rp(r.total)}</dd></div>`;
  $('#catatan').textContent = r.baris.length ? t('Shipping is not included. We confirm stock and the total on WhatsApp.', 'Belum termasuk ongkir. Stok dan totalnya kami pastikan di WhatsApp.')
    : t('We quote custom pieces from your design.', 'Harga custom kami hitung dari desainmu.');
  const teks = kabarBuat === 'putus';
  $('#buat').hidden = teks; $('#buat').disabled = sibuk || !siap;
  $('#buat').textContent = sibuk ? t('Preparing…', 'Menyiapkan…') : t('Place order', 'Buat pesanan');
  $('#kirimteks').hidden = !teks; $('#kirimteks').href = WA + encodeURIComponent(susunPesan(r));
  $('#kabarbuat').hidden = !kabarBuat;
  $('#kabarbuat').textContent = { putus: t('We could not create an order number. Send your order as text instead.', 'Nomor pesanannya belum bisa dibuat. Kirim lewat teks saja.'),
    berubah: t('Prices have just changed. Check the total, then try again.', 'Harganya baru saja berubah. Cek lagi totalnya, lalu tekan lagi.') }[kabarBuat] || '';
}

/* ── gambar pesanan ── */
function tampilSlip(ya) { $('#keranjang').hidden = ya; $('#slip').hidden = !ya; $('#pesanan').scrollTop = 0; }
async function buatPesanan() {
  if (sibuk) return;
  const r = hitung(), q = { isi: r.baris.map(b => [b.p.id, b.w ? b.w[0] : '', b.n]), contoh: [...contoh], kode: r.pot ? V.kode : '', bhs, total: r.total };
  const sidik = new Date().toDateString() + JSON.stringify(q);
  sibuk = true; kabarBuat = ''; gambarPesanan();
  try {
    if (!TERCATAT) { try { TERCATAT = JSON.parse(ambil('rvlt_tercatat')); } catch {} }
    if (TERCATAT?.sidik !== sidik) {
      const j = await tanya({ action: 'tokoPesan', payload: JSON.stringify(q) }, true);
      if (!j?.ok) {
        if (j?.sebab === 'berubah' && !gagalBuat) { await muat(); gagalBuat = 1; kabarBuat = 'berubah'; } else kabarBuat = 'putus';
        return;
      }
      TERCATAT = { sidik, p: j.pesanan }; simpan('rvlt_tercatat', JSON.stringify(TERCATAT));
    }
    gagalBuat = 0;
    await gambarSlip(TERCATAT.p);
  } catch { kabarBuat = 'putus'; } finally { sibuk = false; gambarPesanan(); }
}
async function gambarSlip(p) {
  const b = await SLIP.gambar(p, CUSTOM), f = new File([b], p.no + '.png', { type: 'image/png' });
  if (alamatGambar) URL.revokeObjectURL(alamatGambar);
  alamatGambar = URL.createObjectURL(b);
  $('#gambar').src = alamatGambar; $('#gambar').alt = t('Order ', 'Pesanan ') + p.no + ', total ' + rp(p.total);
  $('#kirim').href = WA + encodeURIComponent((p.baris.length ? t('Hi Revolt Industry, I would like to order.', 'Halo Revolt Industry, saya mau pesan.') : t('Hi Revolt Industry, I would like a custom piece.', 'Halo Revolt Industry, saya mau pesan custom.'))
    + '\n\n' + t('Order number: ', 'Nomor pesanan: ') + p.no + '\n' + new URL('pesanan.html?n=' + p.no, location.href).href);
  const bagi = !!navigator.canShare?.({ files: [f] }), s = $('#simpangambar');
  s.textContent = bagi ? t('Share image', 'Bagikan gambar') : t('Save image', 'Simpan gambar');
  s.onclick = () => { if (bagi) return navigator.share({ files: [f] }).catch(() => {}); const a = document.createElement('a'); a.href = alamatGambar; a.download = f.name; a.click(); };
  if ($('#pesanan').open) { tampilSlip(true); $('#kirim').focus({ preventScroll: true }); }
}
function susunPesan(r) {
  const c = CUSTOM.filter(c => contoh.has(c[0])).map(c => { const w = t(c[3], c[4]); return '- ' + c[2] + (w ? ', ' + w : '') + '\n  ' + new URL(berkas(c[0]), location.href).href; });
  const p = r.baris.map(b => `- ${b.n} x ${b.p.n}${b.w ? ', ' + namaWarna(b.w) : ''}` + (siap ? ` (${rp(b.j)}${b.p.p ? t(', sale price', ', harga diskon') : ''})` : ''));
  const b = [];
  if (p.length) {
    b.push(t('Hi Revolt Industry, I would like to order:\n', 'Halo Revolt Industry, saya mau pesan:\n') + p.join('\n'));
    if (siap) b.push((r.pot ? `Subtotal: ${rp(r.sub)}\nVoucher ${V.kode}: -${rp(r.pot)}\n` : '') + `Total: ${rp(r.total)} ` + t('(before shipping)', '(belum ongkir)'));
  }
  if (c.length) b.push((p.length ? t('I would also like a custom piece similar to:\n', 'Saya juga mau pesan custom, mirip contoh ini:\n')
    : t('Hi Revolt Industry, I would like a custom piece similar to:\n', 'Halo Revolt Industry, saya mau pesan custom, mirip contoh ini:\n')) + c.join('\n'));
  b.push(p.length ? t('Could you confirm the stock and shipping cost', 'Boleh info stok dan ongkirnya') + (c.length ? t(', and quote the custom piece?', ', serta harga customnya?') : '?')
    : t('Could you send me a quote?', 'Boleh info harganya?'));
  return b.join('\n\n').replace(/\u00a0/g, ' ');
}

function gambar() {
  document.documentElement.lang = bhs;
  $('#b-id').setAttribute('aria-pressed', id()); $('#b-en').setAttribute('aria-pressed', !id());
  dwi.forEach(d => { d.el.textContent = d[bhs]; });
  $('#umum').hidden = !UMUM; $('#umum').textContent = UMUM ? t(UMUM.en, UMUM.id) : '';
  $('#formulir').href = 'https://nrnholding.github.io/revolt-web/inquiry.html' + t('?lang=en', '');
  semua('[data-wa]').forEach(a => { a.href = WA + encodeURIComponent(t('Hi Revolt Industry, I have a question.', 'Halo Revolt Industry, saya mau tanya.')); });
  gambarProduk(); gambarCustom(); gambarPesanan();
}
function gambarKartu(li, fokus) {
  const p = cari(li.dataset.produk), k = document.createElement('ul');
  isiRak(k, kartuProduk(p));
  const baru = k.firstElementChild, a = li.querySelector('.ubin img'), b = baru.querySelector('.ubin img');
  if (a && b && a.getAttribute('src') === b.getAttribute('src')) { a.alt = b.alt; b.replaceWith(a); }
  li.replaceWith(baru); baru.querySelector(fokus)?.focus({ preventScroll: true });
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, li = b.closest('.kartu');
  if (d.pilih !== undefined) {
    const k = kunci(cari(li.dataset.produk));
    if (!isi.delete(k)) isi.set(k, 1);
    kabarIsi = ''; catat(); gambarKartu(li, '.pil'); gambarPesanan();
  } else if (d.contoh) {
    const n = +d.contoh, ya = !contoh.delete(n); if (ya) contoh.add(n);
    const s = ya ? t('Picked', 'Dipilih') : t('Pick', 'Pilih');
    b.setAttribute('aria-pressed', ya); b.textContent = s; b.setAttribute('aria-label', s + b.getAttribute('aria-label').replace(/^[^:]*/, ''));
    li.classList.toggle('ya', ya); catat(); gambarPesanan();
  } else if (d.warna) {
    warna[li.dataset.produk] = +d.warna; catat(); gambarKartu(li, `[data-warna="${d.warna}"]`);
  } else if (d.saring !== undefined) {
    saring = d.saring; penuh = false; gambarCustom();
    const c = $(`[data-saring="${saring}"]`); c.focus({ preventScroll: true }); c.scrollIntoView({ block: 'nearest', inline: 'center' });
  } else if (d.ubah) {
    const k = b.closest('li').dataset.k, n = Math.min(BANYAK, isi.get(k) + +d.ubah);
    if (n > 0) isi.set(k, n); else isi.delete(k);
    catat(); gambarPesanan(); gambarProduk();
    (semua('#baris li').find(x => x.dataset.k === k)?.querySelector(`[data-ubah="${d.ubah}"]`) || $('#tutup')).focus();
  } else if (d.buang) { contoh.delete(+d.buang); catat(); gambarPesanan(); gambarCustom(); if ($('#pesanan').open) $('#tutup').focus(); }
});
$('#lagi').onclick = () => { penuh = true; gambarCustom(); semua('#rakcustom .pil')[10]?.focus({ preventScroll: true }); };
$('#lihat').onclick = () => { tampilSlip(false); $('#pesanan').showModal(); };
$('#tutup').onclick = $('#tutup2').onclick = () => $('#pesanan').close();
$('#buat').onclick = buatPesanan;
$('#ubahlagi').onclick = () => { tampilSlip(false); $('#buat').focus({ preventScroll: true }); };
$('#pesanan').onclick = ev => { if (ev.target === ev.currentTarget) ev.currentTarget.close(); };
$('#pesanan').onclose = () => { kabarIsi = ''; };
$('#kosongkan').onclick = () => { isi.clear(); contoh.clear(); catat(); gambar(); };
$('#formkode').onsubmit = ev => { ev.preventDefault(); if ($('#kode').value.trim()) pakaiKode($('#kode').value); };
$('#lepas').onclick = () => { V = null; kode = kabarV = ''; catat(); gambarPesanan(); $('#kode').focus(); };
$('#b-en').onclick = () => { bhs = 'en'; simpan('rvlt_bahasa', bhs); gambar(); };
$('#b-id').onclick = () => { bhs = 'id'; simpan('rvlt_bahasa', bhs); gambar(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - terakhir > SEGAR) muat(); });
gambar(); muat();
}
