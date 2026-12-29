/* Gambar pesanan: satu rancangan untuk web pembeli (toko.js) dan halaman pesanan.html.

   Isinya selalu dari catatan pesanan di hub, bukan dari layar pembeli. Jadi gambar
   yang dibuka lewat nomornya tetap menunjukkan harga dan total yang benar, walau
   gambar yang dikirim pembeli sempat disunting. */
'use strict';
const API_TOKO = 'https://script.google.com/macros/s/AKfycbytT2sBQnWArb78bUDAGW1yHn1iW5yXGlTw_nZ6fSt6ak54OUOIUcJ2ZgoR6n4z3KKP/exec';
/* Foto contoh custom. Kolom keenam di CUSTOM berisi jumlah foto detail bawaan, atau daftar
   foto kalau sudah diatur di TDL: 's:016' foto pertama bawaan (kecilnya custom/016, besarnya
   detail/016-1), 's:016-2' bawaan ke-2, 'd:<id>' di Drive. Yang pertama jadi sampul. */
const CONTOH = {
  daftar(c) { const s = 's:' + String(c[0]).padStart(3, '0'); return Array.isArray(c[5]) ? c[5] : Array.from({ length: c[5] || 1 }, (_, i) => s + (i ? '-' + (i + 1) : '')); },
  alamat: (f, w = 1000) => f.startsWith('d:') ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(f.slice(2)) + '&sz=w' + w : `aset/${f.includes('-') ? 'detail' : 'custom'}/${f.slice(2)}.webp`,
  besar: f => /^s:[0-9]+$/.test(f) ? `aset/detail/${f.slice(2)}-1.webp` : CONTOH.alamat(f, 1600),
  /* b = baris yang baru atau berubah, x = nomor yang disembunyikan. Yang baru paling depan. */
  gabung(bawaan, u) {
    const b = u?.b || [], x = new Set(u?.x || []), ganti = new Map(b.map(c => [c[0], c])), ada = new Set(bawaan.map(c => c[0]));
    return [...b.filter(c => !ada.has(c[0])), ...bawaan.filter(c => !x.has(c[0])).map(c => ganti.get(c[0]) || c)];
  }
};
const SLIP = (() => {
  const L = 1080, T = 64, FOTO = 148, KERTAS = '#F4F6F5', ASAP = '#D2D4D3', MERAH = '#CA1D27';
  const BULAN = { id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const foto = f => !f ? '' : f.startsWith('d:') ? 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(f.slice(2)) + '=w400' : 'aset/produk/' + f + '.webp';
  /* Foto yang gagal dimuat diganti simbol; gambar pesanannya tetap jadi. */
  const muat = src => new Promise(r => {
    if (!src) return r(null);
    const i = new Image(), w = setTimeout(() => r(null), 8000), usai = x => { clearTimeout(w); r(x); };
    i.crossOrigin = 'anonymous'; i.onload = () => usai(i); i.onerror = () => usai(null); i.src = src;
  });
  function pecah(c, teks, lebar, maks) {                    // dibungkus per kata; kelebihannya dipotong dengan titik tiga
    const b = ['']; for (const k of teks.split(' ')) { const u = (b[b.length - 1] + ' ' + k).trim(); if (c.measureText(u).width <= lebar || !b[b.length - 1]) b[b.length - 1] = u; else b.push(k); }
    if (b.length > maks) { b.length = maks; b[maks - 1] += '…'; }
    return b.map(s => { while (c.measureText(s).width > lebar && s.length > 2) s = s.replace(/.…?$/, '…'); return s; });
  }
  async function gambar(p, custom) {
    const ind = p.bhs === 'id', t = (en, id) => ind ? id : en, rp = n => (ind ? 'Rp ' : 'IDR ') + n.toLocaleString(ind ? 'id-ID' : 'en-US');
    const contoh = p.contoh.map(n => (custom || []).find(c => c[0] === n) || [n, '', 'Custom', '', '']);
    const [logo, simbol, ...ft] = await Promise.all([muat('aset/logo.png'), muat('aset/simbol.png'), ...p.baris.map(b => muat(foto(b.f))),
      ...contoh.map(c => { const f = CONTOH.daftar(c)[0]; return muat(f.startsWith('d:') ? foto(f) : CONTOH.alamat(f)); }), ...['300', '500', '600'].map(w => document.fonts.load(w + ' 30px Switzer'))]);
    const kv = document.createElement('canvas'), c = kv.getContext('2d'), h = (w, u) => { c.font = `${w} ${u}px Switzer, Arial, sans-serif`; };
    const xT = T + FOTO + 30;
    h(600, 34);
    const isi = [...p.baris.map((b, i) => ({ f: ft[i], nama: b.nm, sub: [b.w ? b.w[ind ? 1 : 0] : '', b.u ? t('size ', 'ukuran ') + b.u : ''].filter(Boolean).join(', '), jml: b.n + ' x ' + rp(b.p || b.h), harga: rp((b.p || b.h) * b.n), coret: b.p ? rp(b.h * b.n) : '' })),
      ...contoh.map((x, i) => ({ f: ft[p.baris.length + i], penuh: 1, nama: x[2], sub: x[ind ? 4 : 3], jml: t('Custom, similar to this photo', 'Custom, mirip foto ini'), harga: t('Quoted later', 'Dihitung nanti') }))]
      .map(x => { x.lh = c.measureText(x.harga).width; x.br = pecah(c, x.nama, L - T - xT - x.lh - 30, 2); x.t = Math.max(FOTO, 40 * x.br.length + (x.sub ? 38 : 0) + 38 + 6) + 44; return x; });
    const kepala = 190, ada = p.baris.length > 0, uang = !p.pot && !p.kirim ? [] : [['Subtotal', rp(p.sub)], ...(p.pot ? [['Voucher ' + p.kode, '-' + rp(p.pot)]] : []),
      ...(p.kirim ? [[`${p.kirim.kurir} ${p.kirim.layanan} ${t('to', 'ke')} ${p.kirim.kota}, ${ind ? p.kirim.berat : p.kirim.berat.replace(/^1 paket$/, '1 parcel').replace('paket', 'parcels')}`, rp(p.kirim.n)]] : [])],
      rinci = uang.length ? 28 + uang.length * 44 : 0, total = ada ? 150 : 0, kaki = 196;
    kv.width = L; kv.height = kepala + 22 + isi.reduce((s, x) => s + x.t, 0) + rinci + 14 + total + kaki;
    c.fillStyle = KERTAS; c.fillRect(0, 0, L, kv.height);
    c.fillStyle = '#000'; c.fillRect(0, 0, L, kepala);
    if (logo) c.drawImage(logo, T, 52, 86 * logo.width / logo.height, 86);
    c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.textAlign = 'right';
    h(600, 40); c.fillText(p.no, L - T, 92);
    const [y, b, d] = p.tgl.split('-').map(Number); h(500, 27); c.fillText(`${d} ${BULAN[ind ? 'id' : 'en'][b - 1]} ${y}, ${p.jam} WIB`, L - T, 134);
    let Y = kepala + 22;
    isi.forEach((x, i) => {
      if (i) { c.fillStyle = ASAP; c.fillRect(T, Y, L - T * 2, 2); }
      const y0 = Y + 22; c.fillStyle = x.f ? '#E8EAE9' : '#000'; c.fillRect(T, y0, FOTO, FOTO);
      const g = x.f || simbol;
      if (g) { const s = x.penuh && x.f ? Math.max(FOTO / g.width, FOTO / g.height) : Math.min(FOTO / g.width, FOTO / g.height) * (x.f ? 1 : .6), w = g.width * s, q = g.height * s;
        c.save(); c.beginPath(); c.rect(T, y0, FOTO, FOTO); c.clip(); c.drawImage(g, T + (FOTO - w) / 2, y0 + (FOTO - q) / 2, w, q); c.restore(); }
      let z = y0 + 32; c.fillStyle = '#000'; c.textAlign = 'left'; h(600, 34); x.br.forEach(s => { c.fillText(s, xT, z); z += 40; });
      h(500, 28); if (x.sub) { c.fillText(x.sub, xT, z); z += 38; } c.fillText(x.jml, xT, z);
      c.textAlign = 'right'; h(600, 34); c.fillText(x.harga, L - T, y0 + 32);
      if (x.coret) { h(300, 28); c.fillText(x.coret, L - T, y0 + 74); const w = c.measureText(x.coret).width; c.fillRect(L - T - w, y0 + 64, w, 2); }
      Y += x.t;
    });
    if (rinci) {
      c.fillStyle = ASAP; c.fillRect(T, Y, L - T * 2, 2); c.fillStyle = '#000'; h(500, 30);
      uang.forEach((r, i) => { c.textAlign = 'left'; c.fillText(r[0], T, Y + 50 + i * 44); c.textAlign = 'right'; c.fillText(r[1], L - T, Y + 50 + i * 44); });
      Y += rinci;
    }
    Y += 14;
    if (ada) { c.fillStyle = MERAH; c.fillRect(0, Y, L, total); c.fillStyle = '#fff'; h(600, 58); c.textAlign = 'left'; c.fillText('Total', T, Y + 96); c.textAlign = 'right'; c.fillText(rp(p.total), L - T, Y + 96); Y += total; }
    c.fillStyle = '#000'; c.fillRect(0, Y, L, kaki); c.fillStyle = '#fff'; c.textAlign = 'left'; h(500, 27);
    pecah(c, ada ? p.kirim ? t('We confirm stock and the total on WhatsApp.', 'Stok dan totalnya kami pastikan di WhatsApp.') + (contoh.length ? t(' Shipping for custom pieces is quoted later.', ' Ongkir produk custom dihitung nanti.') : '') : t('Shipping is not included. We confirm stock and the total on WhatsApp.', 'Belum termasuk ongkir. Stok dan totalnya kami pastikan di WhatsApp.') : t('We quote custom pieces from your design.', 'Harga custom kami hitung dari desainmu.'), L - T * 2, 2).forEach((s, i) => c.fillText(s, T, Y + 66 + i * 36));
    h(600, 34); c.fillText('+62 821 3292 2625', T, Y + 142);
    return new Promise((r, x) => kv.toBlob(q => q ? r(q) : x(Error('gambar kosong')), 'image/png'));
  }
  return { gambar };
})();
