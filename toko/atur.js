/* Pengaturan katalog web, dibuka dari tab Toko di Revolt Hub. Servernya Toko.gs.

   Admin key dibaca dari sessionStorage tab hub, tidak pernah lewat alamat.
   D = data dari server, UBAH = isian di tabel yang belum disimpan. UBAH ikut
   dititipkan ke sessionStorage karena hub bisa menggambar ulang tabnya sendiri. */
'use strict';
{
const API = 'https://script.google.com/macros/s/AKfycbytT2sBQnWArb78bUDAGW1yHn1iW5yXGlTw_nZ6fSt6ak54OUOIUcJ2ZgoR6n4z3KKP/exec';
const KEL = { g: 'Sarung tangan', t: 'Tas', w: 'Dompet', a: 'Sabuk dan aksesori' };
const STATUS = { jual: 'Dijual', habis: 'Habis', sembunyi: 'Disembunyikan' };
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const $ = s => document.querySelector(s), semua = s => [...document.querySelectorAll(s)];
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const angka = s => +String(s).replace(/\D/g, '') || 0;
const ribu = n => n ? n.toLocaleString('id-ID') : '';
const rp = n => 'Rp ' + (n || 0).toLocaleString('id-ID');
const tgl = s => { const [y, b, h] = s.split('-').map(Number); return h + ' ' + BLN[b - 1] + (D && y !== +D.tgl.slice(0, 4) ? ' ' + y : ''); };
const kunciHub = () => { try { return sessionStorage.getItem('rvlt_admin_key') || ''; } catch { return ''; } };
const foto = f => !f ? '' : f.startsWith('d:') ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.slice(2))}&sz=w200` : `aset/produk/${f}.webp`;

let D = null, UBAH = {}, tab = 'produk', wKabar;
try { UBAH = JSON.parse(sessionStorage.getItem('toko-draf')) || {}; } catch {}
const titip = () => { try { sessionStorage.setItem('toko-draf', JSON.stringify(UBAH)); } catch {} };
const asli = i => D.produk.find(p => p.id === i);
const kini = p => ({ ...p, ...UBAH[p.id] });

function kabar(s, salah) {
  const k = $('#kabar'); k.textContent = s; k.className = salah ? 'salah' : ''; k.hidden = false;
  clearTimeout(wKabar); wKabar = setTimeout(() => { k.hidden = true; }, salah ? 7000 : 3000);
}
async function api(p) {
  const c = new AbortController(), w = setTimeout(() => c.abort(), 60000);
  try { return JSON.parse(await (await fetch(API, { method: 'POST', signal: c.signal, body: new URLSearchParams({ action: 'toko', key: kunciHub(), payload: JSON.stringify(p) }) })).text()); }
  catch { return { ok: false, error: 'Hub belum menjawab. Coba lagi.' }; } finally { clearTimeout(w); }
}
function pakai(r) {
  D = r;
  Object.keys(UBAH).forEach(i => { if (!asli(i)) delete UBAH[i]; });
  titip(); gambar();
}
async function muat() {
  if (!kunciHub()) { $('#tunggu').textContent = 'Buka dari Revolt Hub, tab Toko.'; return; }
  const r = await api({ a: 'muat' });
  if (r.ok) { $('#tunggu').hidden = true; pakai(r); return; }
  $('#tunggu').innerHTML = e(r.error) + ' <button class="taut" id="ulang">Muat lagi</button>';
  $('#ulang').onclick = () => { $('#tunggu').textContent = 'Memuat…'; muat(); };
}

/* ── produk ── */
function promo(p, hari = D.tgl) {                         // kembarannya tokoPromo_ di Toko.gs
  if (!p.dj || !p.dv || (p.dari && hari < p.dari) || (p.sampai && hari > p.sampai)) return 0;
  const h = p.dj === '%' ? Math.round(p.harga * (100 - p.dv) / 100) : p.dv;
  return h > 0 && h < p.harga && (p.dj === '%' ? p.dv <= 95 : p.dv >= 1000) ? h : 0;   // batasnya sama dengan yang diperiksa server
}
function selWeb(p) {
  const h = promo(p), k = !p.dj || !p.dv ? '' : h ? `<span class="on">hemat ${Math.max(1, Math.round((1 - h / p.harga) * 100))}%</span>`
    : p.sampai && D.tgl > p.sampai ? '<span>diskon sudah lewat</span>' : p.dari && D.tgl < p.dari ? `<span>diskon mulai ${tgl(p.dari)}</span>` : '<span class="on">cek diskonnya</span>';
  return p.st === 'sembunyi' ? '<span>tidak tampil</span>' : `<b>${rp(h || p.harga)}</b>${p.st === 'habis' ? '<span>tertulis Habis</span>' : k}`;
}
function baris(p0) {
  const p = kini(p0), f = foto(p.warna[p.awal]?.f);
  return `<div class="br${UBAH[p.id] ? ' ubah' : ''}" data-i="${e(p.id)}">${f ? `<img src="${e(f)}" alt="">` : '<i></i>'}
    <div class="nm"><b>${e(p.n)}</b><button data-rinci="${e(p.id)}" aria-label="Ubah foto, warna, ukuran, dan dus ${e(p.n)}">Foto, warna, ukuran</button></div>
    <label class="lh"><span>Harga normal</span><input class="angka" data-f="harga" inputmode="numeric" value="${ribu(p.harga)}" aria-label="Harga normal ${e(p.n)}"></label>
    <label class="ld"><span>Diskon</span><div class="dua"><input class="angka" data-f="dv" inputmode="numeric" value="${ribu(p.dv)}" placeholder="0" aria-label="Diskon ${e(p.n)}"><select data-f="dj" aria-label="Jenis diskon ${e(p.n)}"><option value="%">%</option><option value="rp"${p.dj === 'rp' ? ' selected' : ''}>jadi Rp</option></select></div></label>
    <label class="lt"><span>Sampai tanggal</span><input type="date" data-f="sampai" value="${e(p.sampai)}" aria-label="Diskon sampai tanggal, ${e(p.n)}"></label>
    <label class="ls"><span>Status</span><select data-f="st" aria-label="Status ${e(p.n)}">${Object.keys(STATUS).map(s => `<option value="${s}"${s === p.st ? ' selected' : ''}>${STATUS[s]}</option>`).join('')}</select></label>
    <p class="web">${selWeb(p)}</p></div>`;
}
function gambarProduk() {
  $('#t-produk').innerHTML = `<div class="kep"><p>Yang kamu simpan di sini langsung berlaku di web.</p><button class="tb" id="massal">Diskon sekaligus</button><button class="tb" id="tambah">Tambah produk</button></div>`
    + Object.keys(KEL).map(k => { const d = D.produk.filter(p => p.k === k); return d.length ? `<h2>${KEL[k]}</h2><div class="kol" aria-hidden="true"><span></span><span>Produk</span><span>Harga normal</span><span>Diskon</span><span>Sampai tanggal</span><span>Status</span><span style="text-align:right">Di web</span></div>` + d.map(baris).join('') : ''; }).join('');
  bilah();
}
function bilah() {
  const n = Object.keys(UBAH).length;
  $('#bilah').hidden = !n || tab !== 'produk'; $('#jml').textContent = n + ' produk belum disimpan';
}
function catat(i, x) {                                     // isian yang kembali ke asalnya tidak dihitung perubahan
  const a = asli(i), u = { ...UBAH[i], ...x };
  Object.keys(u).forEach(f => { if (u[f] === a[f]) delete u[f]; });
  if (Object.keys(u).length) UBAH[i] = u; else delete UBAH[i];
  titip(); bilah();
}
function dariBaris(br) {
  const v = f => br.querySelector(`[data-f="${f}"]`).value, dv = angka(v('dv')), a = asli(br.dataset.i);
  const x = { harga: angka(v('harga')), dv, dj: dv ? v('dj') : '', sampai: dv ? v('sampai') : '', st: v('st') };
  if (!dv && a.dari) x.dari = '';
  catat(a.id, x);
  br.classList.toggle('ubah', !!UBAH[a.id]);
  br.querySelector('.web').innerHTML = selWeb(kini(a));
}
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.matches('.angka')) {                               // titik ribuan sambil mengetik, kursor tetap di tempatnya
    const sisa = t.value.length - t.selectionStart; t.value = ribu(angka(t.value));
    const s = Math.max(0, t.value.length - sisa); t.setSelectionRange(s, s);
  }
  const br = t.closest('.br'); if (br) dariBaris(br);
});
async function simpanProduk(daftar, tombol) {
  tombol.disabled = true; const teks = tombol.textContent; tombol.textContent = 'Menyimpan…';
  const r = await api({ a: 'produk', produk: daftar });
  tombol.disabled = false; tombol.textContent = teks;
  if (!r.ok) return r.error;
  daftar.forEach(p => delete UBAH[p.id]);
  pakai(r); kabar('Tersimpan. Web sudah ikut.');
  return '';
}
$('#simpan').onclick = async ev => {
  const g = await simpanProduk(Object.keys(UBAH).map(i => kini(asli(i))), ev.currentTarget);
  if (g) kabar(g, true);
};
$('#batal').onclick = () => { UBAH = {}; titip(); gambarProduk(); };

/* ── dialog ── */
const dlg = $('#dlg');
function buka(html, kirim) {
  dlg.innerHTML = `<form class="dl form" novalidate>${html}</form>`;
  const f = dlg.firstElementChild; f.onsubmit = ev => { ev.preventDefault(); kirim(f, ev.submitter || f.querySelector('.kaki .tb')); };
  f.querySelectorAll('[data-tutup]').forEach(b => { b.onclick = () => dlg.close(); });
  dlg.showModal(); return f;
}
const galat = (f, s) => { const g = f.querySelector('.galat'); g.textContent = s; g.hidden = !s; if (s) g.scrollIntoView({ block: 'nearest' }); };
const kaki = (teks, tambahan = '') => `<p class="galat" role="alert" hidden></p><div class="kaki"><button class="tb utama">${teks}</button><button type="button" class="tb" data-tutup>Batal</button>${tambahan}</div>`;
/* Hapus minta ditekan dua kali, supaya tidak hilang karena salah sentuh. */
function duaKali(b, teks, lanjut) {
  let siap = false; b.onclick = () => { if (siap) return lanjut(); siap = true; b.textContent = teks; setTimeout(() => { siap = false; if (b.isConnected && !b.disabled) b.textContent = b.dataset.teks; }, 4000); };
  b.dataset.teks = b.textContent;
}

function bukaMassal() {
  const f = buka(`<h3>Diskon sekaligus</h3>
    <label>Untuk<select name="k"><option value="">Semua produk</option>${Object.keys(KEL).map(k => `<option value="${k}">${KEL[k]}</option>`).join('')}</select></label>
    <label>Diskon (%)<input name="v" class="angka" inputmode="numeric" placeholder="0"><small>Isi 0 untuk menghapus diskonnya.</small></label>
    <div class="sj"><label>Mulai<input type="date" name="dari"><small>Kosong: langsung mulai.</small></label><label>Sampai<input type="date" name="sampai"><small>Kosong: tanpa batas.</small></label></div>
    ${kaki('Terapkan ke tabel')}<small>Baru berlaku di web sesudah kamu tekan Simpan.</small>`, f => {
    const v = angka(f.v.value), k = f.k.value;
    if (v > 95) return galat(f, 'Diskonnya paling besar 95%.');
    if (v && f.dari.value && f.sampai.value && f.sampai.value < f.dari.value) return galat(f, 'Tanggal selesainya lebih dulu dari tanggal mulai.');
    D.produk.filter(p => !k || p.k === k).forEach(p => catat(p.id, { dj: v ? '%' : '', dv: v, dari: v ? f.dari.value : '', sampai: v ? f.sampai.value : '' }));
    dlg.close(); gambarProduk();
  });
  f.v.focus();
}

function bukaProduk(p0) {
  const baru = !p0, p = baru ? { id: 'x' + Date.now().toString(36), k: 'g', n: '', ket: '', en: '', harga: 0, dj: '', dv: 0, dari: '', sampai: '', st: 'jual', warna: [], awal: 0, df: [], uj: '', uk: [], g: 0, d: [] } : kini(p0);
  let W = p.warna.map(w => ({ ...w })), U = p.uk.map(q => ({ ...q })), F = [...(p.df || [])], awal = p.awal, unggah = 0;
  const f = buka(`<h3>${baru ? 'Produk baru' : e(p.n)}</h3>
    <label>Nama<input name="n" maxlength="80" value="${e(p.n)}"></label>
    <div class="sj"><label>Kelompok<select name="k">${Object.keys(KEL).map(k => `<option value="${k}"${k === p.k ? ' selected' : ''}>${KEL[k]}</option>`).join('')}</select></label>
      <label>Harga normal<input name="harga" class="angka" inputmode="numeric" value="${ribu(p.harga)}"></label></div>
    <label>Keterangan<textarea name="ket" rows="2" maxlength="300">${e(p.ket)}</textarea></label>
    <label>Keterangan bahasa Inggris<textarea name="en" rows="2" maxlength="300">${e(p.en)}</textarea></label>
    ${p.dj ? `<label>Diskon mulai<input type="date" name="dari" value="${e(p.dari)}"><small>Kosong: langsung mulai.</small></label>` : ''}
    <fieldset><legend>Warna dan foto</legend><div id="warna"></div><div><button type="button" class="taut" id="tw">Tambah warna</button></div></fieldset>
    <fieldset><legend>Foto detail</legend><small>Tampil waktu pembeli menekan fotonya. Paling banyak 8.</small><div id="detail"></div></fieldset>
    <fieldset><legend>Ukuran</legend><small>Kosongkan kalau produknya satu ukuran.</small><div id="ukuran"></div>
      <div class="sj"><div><button type="button" class="taut" id="tu">Tambah ukuran</button></div><label id="luj">Arti angka cm<select name="uj"><option value="">Tidak dipakai</option><option value="t"${p.uj === 't' ? ' selected' : ''}>Lingkar telapak</option><option value="p"${p.uj === 'p' ? ' selected' : ''}>Panjang sabuk</option></select></label></div></fieldset>
    <fieldset><legend>Paket kirim</legend><div class="pk"><label>Berat (gram)<input name="g" class="angka" inputmode="numeric" value="${ribu(p.g)}"></label>${['Panjang', 'Lebar', 'Tinggi'].map((s, i) => `<label>${s} (cm)<input name="d${i}" inputmode="decimal" value="${p.d[i] ? String(p.d[i]).replace('.', ',') : ''}"></label>`).join('')}</div>
      <small id="cobaongkir" role="status"></small></fieldset>
    ${kaki('Simpan', baru ? '' : /^x/.test(p.id) ? '<button type="button" class="taut bahaya" id="hapus">Hapus produk</button>' : '')}`, async (f, b) => {
    if (unggah) return galat(f, 'Tunggu fotonya selesai diunggah.');
    galat(f, ''); bacaW(); bacaU();
    const x = { ...p, df: F, uk: U, uj: U.length ? f.uj.value : '', g: angka(f.g.value), d: dus(), n: f.n.value, k: f.k.value, harga: angka(f.harga.value), ket: f.ket.value, en: f.en.value, warna: W, awal };
    if (f.dari) x.dari = f.dari.value;
    const g = await simpanProduk([x], b);
    if (g) galat(f, g); else dlg.close();
  });
  const wadah = f.querySelector('#warna');
  function bacaW() { wadah.querySelectorAll('.wr').forEach((r, i) => { W[i].id = r.querySelector('.idn').value; W[i].en = r.querySelector('.en').value; W[i].h = r.querySelector('.hx').value; if (r.querySelector('[type=radio]').checked) awal = i; }); }
  function gambarW() {
    wadah.innerHTML = W.map((w, i) => `<div class="wr"><label class="ft${w.f ? ' isi-ada' : ''}"${w.f ? ` style="background-image:url('${e(foto(w.f))}')"` : ''}><span>${w.tunggu ? 'Sebentar…' : w.f ? 'Ganti' : 'Pilih foto'}</span><input type="file" accept="image/*" data-foto="${i}" aria-label="Foto warna ${e(w.id || i + 1)}"></label>
      <input class="idn" value="${e(w.id)}" placeholder="Hitam" maxlength="40" aria-label="Nama warna"><input class="en" value="${e(w.en)}" placeholder="Black" maxlength="40" aria-label="Nama warna bahasa Inggris">
      <input class="hx" type="color" value="${e(w.h)}" aria-label="Warna bulatan"><button type="button" class="taut bg" data-bw="${i}">Hapus</button>
      <label class="cen aw" style="grid-column:1/-1"><input type="radio" name="awal"${i === awal ? ' checked' : ''}>Tampil pertama</label></div>`).join('');
  }
  gambarW();
  const wd = f.querySelector('#detail');
  function gambarF() { wd.innerHTML = F.map((x, i) => `<div class="fd"><img src="${e(foto(x))}" alt="Foto detail ${i + 1}"><button type="button" class="taut" data-bf="${i}" aria-label="Hapus foto detail ${i + 1}">Hapus</button></div>`).join('') + (F.length < 8 ? `<label class="fd tambah"><span>Tambah foto</span><input type="file" accept="image/*" multiple aria-label="Tambah foto detail"></label>` : ''); }
  wd.onclick = ev => { const b = ev.target.closest('[data-bf]'); if (b) { F.splice(+b.dataset.bf, 1); gambarF(); } };
  wd.onchange = async ev => {
    const d = [...ev.target.files].slice(0, 8 - F.length); if (!d.length) return;
    let g = ''; unggah++; galat(f, ''); wd.querySelector('.tambah span').textContent = 'Sebentar…'; ev.target.disabled = true;
    for (const b of d) { try { const r = await api({ a: 'foto', data: await kecilkan(b) }); if (r.ok) F.push(r.f); else g = r.error; } catch { g = 'Fotonya tidak bisa dibaca. Coba JPG atau PNG.'; } }
    unggah--; if (!f.isConnected) return;
    gambarF(); if (g) galat(f, g);
  };
  gambarF();
  const wu = f.querySelector('#ukuran'), dus = () => [0, 1, 2].map(i => parseFloat(f['d' + i].value.replace(',', '.')) || 0);
  function bacaU() { wu.querySelectorAll('.ur').forEach((r, i) => { U[i] = { u: r.querySelector('.uu').value.trim(), cm: r.querySelector('.uc').value.trim(), x: r.querySelector('[type=checkbox]').checked ? 1 : 0 }; }); }
  function gambarU() {
    f.querySelector('#luj').hidden = !U.length;
    wu.innerHTML = U.map((q, i) => `<div class="ur"><input class="uu" value="${e(q.u)}" placeholder="M" maxlength="12" aria-label="Nama ukuran"><input class="uc" value="${e(q.cm)}" placeholder="19-20,9" maxlength="12" aria-label="Angka cm ukuran ${e(q.u || i + 1)}"><span>cm</span><label class="cen"><input type="checkbox"${q.x ? ' checked' : ''}>Habis</label><button type="button" class="taut" data-bu="${i}" aria-label="Hapus ukuran ${e(q.u || i + 1)}">Hapus</button></div>`).join('');
  }
  f.querySelector('#tu').onclick = () => { bacaU(); if (U.length >= 12) return galat(f, 'Paling banyak 12 ukuran.'); U.push({ u: '', cm: '', x: 0 }); gambarU(); wu.lastElementChild.querySelector('.uu').focus(); };
  wu.onclick = ev => { const b = ev.target.closest('[data-bu]'); if (!b) return; bacaU(); U.splice(+b.dataset.bu, 1); gambarU(); };
  /* Contoh ongkirnya langsung ikut, supaya dus yang salah ketik kelihatan sebelum disimpan. */
  function cobaOngkir() {
    const d = dus(), o = D.ongkir.find(x => x.kota === 'Jakarta') || D.ongkir[0], k = f.querySelector('#cobaongkir');
    if (!d.every(Boolean) || !o) { k.textContent = d.some(Boolean) ? 'Isi panjang, lebar, dan tinggi dusnya.' : 'Kosong: ongkirnya dihitung lewat WhatsApp.'; return; }
    const h = ['jne', 'paxel'].map(x => hitungKirim([{ n: 1, g: angka(f.g.value), d }], o, x));
    k.textContent = `Satu buah ke ${o.kota}: ` + (h[0] ? `JNE ${h[0].berat}, ${rp(h[0].n)}` : 'JNE tidak ada tarif') + '. ' + (h[1] ? `Paxel ${rp(h[1].n)}.` : 'Tidak bisa pakai Paxel.');
  }
  gambarU(); cobaOngkir(); f.addEventListener('input', ev => { if (/^(g|d[012])$/.test(ev.target.name)) cobaOngkir(); });
  f.querySelector('#tw').onclick = () => { bacaW(); if (W.length >= 12) return galat(f, 'Paling banyak 12 warna.'); W.push({ id: '', en: '', h: '#1c1c1c', f: '' }); gambarW(); wadah.lastElementChild.querySelector('.idn').focus(); };
  wadah.onclick = ev => { const b = ev.target.closest('[data-bw]'); if (!b) return; bacaW(); const i = +b.dataset.bw; W.splice(i, 1); awal = i < awal ? awal - 1 : Math.min(awal, Math.max(0, W.length - 1)); gambarW(); };
  wadah.onchange = async ev => {
    const i = ev.target.dataset.foto; if (i === undefined || !ev.target.files[0]) return;
    const berkas = ev.target.files[0]; bacaW(); const w = W[+i]; w.tunggu = 1; unggah++; galat(f, ''); gambarW();
    let g = '';
    try { const r = await api({ a: 'foto', data: await kecilkan(berkas) }); if (r.ok) w.f = r.f; else g = r.error; } catch { g = 'Fotonya tidak bisa dibaca. Coba JPG atau PNG.'; }
    delete w.tunggu; unggah--;
    if (!f.isConnected) return;
    bacaW(); gambarW(); if (g) galat(f, g);
  };
  const h = f.querySelector('#hapus');
  if (h) duaKali(h, 'Yakin? Tekan lagi', async () => { h.disabled = true; const r = await api({ a: 'hapusProduk', id: p.id }); if (!r.ok) { h.disabled = false; return galat(f, r.error); } dlg.close(); pakai(r); kabar('Produk dihapus.'); });
}
/* Sisi terpanjang 1.200 px, latar disamakan dengan foto produk lain. */
async function kecilkan(berkas) {
  const b = await createImageBitmap(berkas), s = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
  const x = c.getContext('2d'); x.fillStyle = '#E8EAE9'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
  return c.toDataURL('image/jpeg', .87);
}

/* ── voucher ── */
const keadaan = v => !v.aktif ? 'Mati' : v.sampai && D.tgl > v.sampai ? 'Sudah lewat' : v.dari && D.tgl < v.dari ? 'Mulai ' + tgl(v.dari) : 'Aktif';
const daftarKel = k => k.length ? k.map(x => KEL[x].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' dan $1') : 'semua produk';
function urai(v) {
  return `Potong ${v.j === '%' ? v.v + '%' : rp(v.v)}${v.maks ? ', paling banyak ' + rp(v.maks) : ''}, untuk ${daftarKel(v.k)}${v.min ? ', belanja minimal ' + rp(v.min) : ''}.`
    + `<br><span>${v.dari || v.sampai ? 'Berlaku ' + [v.dari && 'dari ' + tgl(v.dari), v.sampai && 'sampai ' + tgl(v.sampai)].filter(Boolean).join(' ') : 'Tanpa batas tanggal'}. ${v.gabung ? 'Boleh untuk' : 'Tidak berlaku untuk'} produk yang sedang diskon.${v.catatan ? ' Catatan: ' + e(v.catatan) : ''}</span>`;
}
function gambarVoucher() {
  $('#t-voucher').innerHTML = `<div class="kep"><p>Pembeli mengetik kodenya di pesanan mereka. Daftar ini tidak terlihat di web.</p><button class="tb utama" id="vbaru">Voucher baru</button></div>`
    + (D.voucher.length ? `<ul style="margin-top:10px">${D.voucher.map(v => { const s = keadaan(v); return `<li class="vc${s === 'Aktif' ? ' aktif' : ''}"><div><b>${e(v.kode)}</b><span class="st">${s}</span></div><p>${urai(v)}</p><div class="aksi"><button class="taut" data-nyala="${e(v.kode)}" aria-label="${v.aktif ? 'Matikan' : 'Nyalakan'} ${e(v.kode)}">${v.aktif ? 'Matikan' : 'Nyalakan'}</button><button class="taut" data-voucher="${e(v.kode)}" aria-label="Ubah ${e(v.kode)}">Ubah</button></div></li>`; }).join('')}</ul>`
      : '<p class="kosong">Belum ada voucher. Buat yang pertama lewat tombol di atas.</p>');
}
function bukaVoucher(v0) {
  const v = v0 || { kode: '', j: '%', v: 0, maks: 0, min: 0, k: [], dari: '', sampai: '', gabung: 0, aktif: 1, catatan: '' };
  const f = buka(`<h3>${v0 ? 'Voucher ' + e(v.kode) : 'Voucher baru'}</h3>
    ${v0 ? '' : '<label>Kode<input name="kode" maxlength="20" autocomplete="off" spellcheck="false" style="text-transform:uppercase"><small>3 sampai 20 huruf atau angka, tanpa spasi.</small></label>'}
    <div class="sj"><label>Potongan<div class="dua"><input name="v" class="angka" inputmode="numeric" value="${ribu(v.v)}"><select name="j" aria-label="Jenis potongan"><option value="%">%</option><option value="rp"${v.j === 'rp' ? ' selected' : ''}>Rp</option></select></div></label>
      <label id="lmaks">Paling banyak (Rp)<input name="maks" class="angka" inputmode="numeric" value="${ribu(v.maks)}"><small>Kosong: tanpa batas.</small></label></div>
    <label>Belanja minimal (Rp)<input name="min" class="angka" inputmode="numeric" value="${ribu(v.min)}"><small>Dihitung dari produk yang kena voucher ini.</small></label>
    <fieldset><legend>Berlaku untuk</legend><div class="cens">${Object.keys(KEL).map(k => `<label class="cen"><input type="checkbox" name="k" value="${k}"${!v.k.length || v.k.includes(k) ? ' checked' : ''}>${KEL[k]}</label>`).join('')}</div>
      <label class="cen"><input type="checkbox" name="gabung"${v.gabung ? ' checked' : ''}>Boleh untuk produk yang sedang diskon</label></fieldset>
    <div class="sj"><label>Mulai<input type="date" name="dari" value="${e(v.dari)}"></label><label>Sampai<input type="date" name="sampai" value="${e(v.sampai)}"></label></div>
    <label>Catatan<input name="catatan" maxlength="200" value="${e(v.catatan)}"><small>Cuma terlihat di hub.</small></label>
    ${kaki('Simpan', v0 ? '<button type="button" class="taut bahaya" id="hapus">Hapus voucher</button>' : '')}`, async (f, b) => {
    const k = [...f.querySelectorAll('[name=k]:checked')].map(x => x.value);
    if (!k.length) return galat(f, 'Pilih dulu berlaku untuk produk apa.');
    galat(f, ''); b.disabled = true; b.textContent = 'Menyimpan…';
    const r = await api({ a: 'voucher', baru: !v0, v: { kode: v0 ? v.kode : f.kode.value, j: f.j.value, v: angka(f.v.value), maks: angka(f.maks.value), min: angka(f.min.value), k, gabung: f.gabung.checked, aktif: v.aktif, dari: f.dari.value, sampai: f.sampai.value, catatan: f.catatan.value } });
    b.disabled = false; b.textContent = 'Simpan';
    if (!r.ok) return galat(f, r.error);
    dlg.close(); pakai(r); kabar('Voucher tersimpan.');
  });
  const jenis = () => { f.querySelector('#lmaks').style.visibility = f.j.value === '%' ? '' : 'hidden'; }; f.j.onchange = jenis; jenis();
  const h = f.querySelector('#hapus');
  if (h) duaKali(h, 'Yakin? Tekan lagi', async () => { h.disabled = true; const r = await api({ a: 'hapusVoucher', kode: v.kode }); if (!r.ok) { h.disabled = false; return galat(f, r.error); } dlg.close(); pakai(r); kabar('Voucher dihapus.'); });
}

/* ── ongkir ── */
function gambarOngkir() {
  const n = x => x ? ribu(x) : '-', h = x => x ? x.replace('-', ' sampai ') + ' hari' : '-';
  $('#t-ongkir').innerHTML = `<div class="kep"><p>Tarif dari Surabaya: JNE per 27 November 2026, Paxel daftar 2026. Kota yang tidak ada di sini dihitung lewat WhatsApp.</p><button class="tb utama" id="kbaru">Tambah kota</button></div>
    <div class="gulir"><table class="ong"><thead><tr><th>Kota</th><th>JNE per kg</th><th>Lama</th><th>Paxel Small</th><th>Paxel Medium</th><th>Paxel Large</th><th></th></tr></thead><tbody>${D.ongkir.map(o => `<tr><th scope="row">${e(o.kota)}</th><td>${n(o.j)}</td><td>${h(o.jh)}</td><td>${n(o.s)}</td><td>${n(o.m)}</td><td>${n(o.l)}</td><td><button class="taut" data-kota="${e(o.kota)}" aria-label="Ubah ${e(o.kota)}">Ubah</button></td></tr>`).join('')}</tbody></table></div>`;
}
function bukaOngkir(o0) {
  const o = o0 || { kota: '', j: 0, jl: 'REG', jh: '', s: 0, m: 0, l: 0, ph: '' };
  const uang = (n, s) => `<label>${s}<input name="${n}" class="angka" inputmode="numeric" value="${ribu(o[n])}"></label>`;
  const f = buka(`<h3>${o0 ? 'Ongkir ke ' + e(o.kota) : 'Kota baru'}</h3>
    ${o0 ? '' : '<label>Kota<input name="kota" maxlength="40" autocomplete="off"></label>'}
    <fieldset><legend>JNE</legend><div class="pk tiga">${uang('j', 'Tarif per kg (Rp)')}<label>Layanan<select name="jl"><option>REG</option><option${o.jl === 'CTC' ? ' selected' : ''}>CTC</option></select></label><label>Lama (hari)<input name="jh" maxlength="5" value="${e(o.jh)}" placeholder="1-2"></label></div></fieldset>
    <fieldset><legend>Paxel Nextday, per paket</legend><div class="pk">${uang('s', 'Small (Rp)')}${uang('m', 'Medium (Rp)')}${uang('l', 'Large (Rp)')}<label>Lama (hari)<input name="ph" maxlength="5" value="${e(o.ph)}" placeholder="1"></label></div>
      <small>Small 20 x 20 x 8, Medium 30 x 22 x 12, Large 35 x 30 x 25 cm. Tarif yang kosong tidak ditawarkan.</small></fieldset>
    ${kaki('Simpan', o0 ? '<button type="button" class="taut bahaya" id="hapus">Hapus kota</button>' : '')}`, async (f, b) => {
    galat(f, ''); b.disabled = true; b.textContent = 'Menyimpan…';
    const r = await api({ a: 'ongkir', ongkir: [{ baru: !o0, kota: o0 ? o.kota : f.kota.value, j: angka(f.j.value), jl: f.jl.value, jh: f.jh.value, s: angka(f.s.value), m: angka(f.m.value), l: angka(f.l.value), ph: f.ph.value }] });
    b.disabled = false; b.textContent = 'Simpan';
    if (!r.ok) return galat(f, r.error);
    dlg.close(); pakai(r); kabar('Tersimpan. Web sudah ikut.');
  });
  const h = f.querySelector('#hapus');
  if (h) duaKali(h, 'Yakin? Tekan lagi', async () => { h.disabled = true; const r = await api({ a: 'hapusOngkir', kota: o.kota }); if (!r.ok) { h.disabled = false; return galat(f, r.error); } dlg.close(); pakai(r); kabar('Kota dihapus.'); });
}

/* ── pesanan ── */
function gambarPesanan() {
  $('#t-pesanan').innerHTML = `<div class="kep"><p>Cocokkan nomor di WhatsApp dengan daftar ini. Totalnya dihitung hub, jadi pembeli tidak bisa mengubahnya.</p><input id="cari" type="search" placeholder="Cari nomor" aria-label="Cari nomor pesanan" style="width:190px"><button class="tb" id="segar">Muat ulang</button></div><div id="daftarp"></div>`;
  $('#cari').oninput = isiPesanan; isiPesanan();
}
function isiPesanan() {
  const q = $('#cari').value.toUpperCase().replace(/\s+/g, ''), d = (D.pesanan || []).filter(p => p.no.includes(q));
  $('#daftarp').innerHTML = d.length ? `<ul style="margin-top:10px">${d.map(p => `<li class="vc aktif ps"><div><b>${e(p.no)}</b><span style="color:var(--redup);font-size:15px">${tgl(p.waktu.slice(0, 10))}, ${e(p.waktu.slice(11))}</span></div><p>${e(p.isi)}${p.ongkir ? `<br><span>${e(p.ongkir)}</span>` : ''}${p.voucher ? `<br><span>Voucher ${e(p.voucher)}</span>` : ''}</p><p class="jml">${p.total === 'Rp 0' ? 'Dihitung nanti' : e(p.total)}</p><a class="taut" href="pesanan.html?n=${encodeURIComponent(p.no)}" target="_blank" rel="noopener" aria-label="Lihat gambar ${e(p.no)}">Lihat gambar</a></li>`).join('')}</ul>`
    : `<p class="kosong">${D.pesanan?.length ? 'Nomor itu tidak ada di 150 pesanan terakhir.' : 'Belum ada pesanan dari web.'}</p>`;
}

/* ── pengumuman ── */
function gambarUmum() {
  const u = D.umum || {};
  $('#t-umum').innerHTML = `<form class="form" id="umum" novalidate>
    <p style="color:var(--redup)">Satu baris di paling atas web, misalnya jadwal libur atau promo.</p>
    <p class="contoh">${e(u.id || 'Tulisanmu muncul di sini')}</p>
    <label>Tulisan<input name="id" maxlength="160" value="${e(u.id)}" placeholder="Pesanan setelah 24 Desember dikirim 2 Januari."></label>
    <label>Tulisan bahasa Inggris<input name="en" maxlength="160" value="${e(u.en)}"><small>Kosong: memakai tulisan yang di atas.</small></label>
    <label>Tampil sampai<input type="date" name="sampai" value="${e(u.sampai)}" style="max-width:220px"><small>Kosong: sampai kamu matikan.</small></label>
    <label class="cen"><input type="checkbox" name="aktif"${u.aktif ? ' checked' : ''}>Tampilkan di web</label>
    <p class="galat" role="alert" hidden></p><div class="kaki"><button class="tb utama">Simpan</button></div></form>`;
  const f = $('#umum');
  f.elements.id.oninput = () => { f.querySelector('.contoh').textContent = f.elements.id.value || 'Tulisanmu muncul di sini'; };
  f.onsubmit = async ev => {
    ev.preventDefault(); const b = f.querySelector('.kaki .tb'); galat(f, ''); b.disabled = true; b.textContent = 'Menyimpan…';
    const x = f.elements, r = await api({ a: 'umum', umum: { id: x.id.value, en: x.en.value, sampai: x.sampai.value, aktif: x.aktif.checked } });
    b.disabled = false; b.textContent = 'Simpan';
    if (!r.ok) return galat(f, r.error);
    pakai(r); kabar(r.umum.aktif ? 'Tersimpan. Sudah tampil di web.' : 'Tersimpan. Tidak tampil di web.');
  };
}

function gambar() { gambarProduk(); gambarVoucher(); gambarOngkir(); gambarPesanan(); gambarUmum(); pindah(tab); }
function pindah(t) {
  tab = t; ['produk', 'voucher', 'ongkir', 'pesanan', 'umum'].forEach(x => { $('#t-' + x).hidden = x !== t || !D; });
  semua('[data-tab]').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (D) bilah();
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) pindah(d.tab);
  else if (d.rinci) bukaProduk(asli(d.rinci));
  else if (b.id === 'massal') bukaMassal();
  else if (b.id === 'tambah') bukaProduk();
  else if (b.id === 'vbaru') bukaVoucher();
  else if (b.id === 'kbaru') bukaOngkir();
  else if (d.kota) bukaOngkir(D.ongkir.find(o => o.kota === d.kota));
  else if (b.id === 'segar') { b.disabled = true; b.textContent = 'Memuat…'; const r = await api({ a: 'muat' }); if (r.ok) pakai(r); else { b.disabled = false; b.textContent = 'Muat ulang'; kabar(r.error, true); } }
  else if (d.voucher) bukaVoucher(D.voucher.find(v => v.kode === d.voucher));
  else if (d.nyala) {
    const v = D.voucher.find(v => v.kode === d.nyala); b.disabled = true; b.textContent = 'Menyimpan…';
    const r = await api({ a: 'voucher', v: { ...v, aktif: v.aktif ? 0 : 1 } });
    if (r.ok) { pakai(r); kabar(v.aktif ? v.kode + ' dimatikan.' : v.kode + ' dinyalakan.'); } else { gambarVoucher(); kabar(r.error, true); }
  }
});
muat();
}
