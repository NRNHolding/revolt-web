/* Dokumen order: quotation, invoice DP, invoice pelunasan, dan cash receipt.

   Digambar langsung jadi gambar, bukan PDF, supaya isinya tidak bisa disunting.
   Rancangannya sama dengan yang dulu dibuat dari hub. Yang masuk ke sini cuma isi
   dokumennya; rekening, penanda tangan, dan alamat dikirim server. */
'use strict';
/* Pembantu menggambar, dipakai juga oleh lembar.js. */
const KUAS = c => {
  const h = (u, w = 500, miring) => { c.font = `${miring ? 'italic ' : ''}${w} ${u}px Switzer, Arial, sans-serif`; };
  const teks = (s, x, y, warna = '#111', rata = 'left') => { c.fillStyle = warna; c.textAlign = rata; c.fillText(s, x, y); };
  const garis = (x, y, l, t = 1, warna = '#111') => { c.fillStyle = warna; c.fillRect(x, y, l, t); };
  const bungkus = (s, l) => {
    const b = [];
    for (const alinea of String(s || '').split('\n')) {
      let kini = '';
      for (let k of alinea.split(' ')) {
        while (c.measureText(k).width > l && k.length > 1) {              // kata yang lebih panjang dari kolomnya dipenggal
          if (kini) { b.push(kini); kini = ''; }
          let n = k.length; while (n > 1 && c.measureText(k.slice(0, n)).width > l) n--;
          b.push(k.slice(0, n)); k = k.slice(n);
        }
        const u = kini ? kini + ' ' + k : k;
        if (c.measureText(u).width <= l || !kini) kini = u; else { b.push(kini); kini = k; }
      }
      b.push(kini);
    }
    return b;
  };
  const paragraf = (s, x, y, l, tinggi, warna, rata) => { for (const b of bungkus(s, l)) { teks(b, x, y, warna, rata); y += tinggi; } return y; };
  c.textBaseline = 'alphabetic';
  return { h, teks, garis, bungkus, paragraf };
};
const DOK = (() => {
  const L = 820, KIRI = 44, KANAN = L - KIRI, ATAS = 40, AKSEN = '#b5762e', SKALA = 2;
  const JENIS = {
    quo: { t: 'Quotation', judul: 'QUOTATION', f: 'Quotation' },
    dp: { t: 'Invoice DP', judul: 'INVOICE — DOWN PAYMENT', f: 'Invoice-DP' },
    kwt: { t: 'Cash receipt DP', judul: 'CASH RECEIPT', f: 'Cash-Receipt' },
    lunas: { t: 'Invoice pelunasan', judul: 'INVOICE — PELUNASAN', f: 'Invoice-Pelunasan' },
    kwtl: { t: 'Cash receipt pelunasan', judul: 'CASH RECEIPT', f: 'Cash-Receipt-Pelunasan' }
  };
  const CATATAN = {
    quo: '* This is a quotation, not an invoice. Prices are valid until the date stated above and may change afterwards. Production starts once the down payment is received.',
    inv: '* Please note: All orders are final. Once the payment is received, we will no longer accept any changes or additions on the products.',
    kwt: '* This receipt confirms that the amount stated above has been received. Please keep it as proof of payment.'
  };
  const kwitansi = j => j === 'kwt' || j === 'kwtl';
  const rp = n => (n < 0 ? '-' : '') + 'Rp ' + String(Math.abs(Math.round(n || 0))).replace(/\B(?=(\d{3})+$)/g, '.');
  const tgl = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.split('-').reverse().join('/') : s || '';
  function terbilang(n) {
    n = Math.floor(n || 0);
    if (n <= 0) return '';
    const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    const sisa = (x, b) => x % b ? ' ' + k(x % b) : '';
    const k = x => x < 12 ? s[x] : x < 20 ? k(x - 10) + ' belas' : x < 100 ? k(Math.floor(x / 10)) + ' puluh' + sisa(x, 10)
      : x < 200 ? 'seratus' + sisa(x, 100) : x < 1000 ? k(Math.floor(x / 100)) + ' ratus' + sisa(x, 100)
      : x < 2000 ? 'seribu' + sisa(x, 1000) : x < 1e6 ? k(Math.floor(x / 1e3)) + ' ribu' + sisa(x, 1e3)
      : x < 1e9 ? k(Math.floor(x / 1e6)) + ' juta' + sisa(x, 1e6) : k(Math.floor(x / 1e9)) + ' miliar' + sisa(x, 1e9);
    const t = k(n);
    return t[0].toUpperCase() + t.slice(1) + ' rupiah';
  }
  /* Rumusnya kembar dengan tdlUangDok_ di TdlUang.gs. */
  function hitung(d, j) {
    const sub = d.item.reduce((n, i) => n + i.q * i.h, 0), total = kwitansi(j) ? d.nilai : Math.max(0, sub - d.disc + d.ship);
    return { sub, total, sisa: total - d.dp };
  }
  let logo = null;
  async function siap() {
    logo = logo || await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'aset/logo-dok.png'; });
    await Promise.all(['300', '500', '600'].map(w => document.fonts.load(w + ' 20px Switzer'))).catch(() => {});
  }

  function lukis(c, j, d, info) {
    const { h, teks, garis, bungkus, paragraf } = KUAS(c);
    const kop = info.kop, H = hitung(d, j);

    let y = ATAS;
    if (logo) c.drawImage(logo, KIRI, y, 58 * logo.width / logo.height, 58);
    h(13); teks('Date: ' + tgl(d.tgl), KANAN, y + 13, '#111', 'right');
    y += 58 + 28;
    h(20, 600); teks(JENIS[j].judul, KANAN, y, AKSEN, 'right');
    y += 19; h(12); teks('No. ' + (info.nomor || 'terisi saat diterbitkan'), KANAN, y, info.nomor ? '#555' : '#999', 'right');
    y += 17; teks('Custom Order / Pre-Order · ' + info.id, KANAN, y, '#555', 'right');
    y += 34;

    if (kwitansi(j)) {
      const baris = (label, isi) => { h(13.5); teks(label, KIRI, y + 24, '#555'); y = isi(y + 24) + 12; garis(KIRI, y, KANAN - KIRI, 1, '#e3e3e3'); };
      const xi = KIRI + 164, li = KANAN - xi;
      baris('Received from', z => { h(15, 600); return paragraf(d.kpd, xi, z, li, 21, '#111') - 21; });
      baris('Amount', z => { h(19, 600); teks(rp(d.nilai), xi, z + 2, AKSEN); h(12.5, 500, 1); return paragraf(terbilang(d.nilai), xi, z + 24, li, 18, '#444') - 18; });
      baris('Payment method', z => { h(13.5); return paragraf(d.cara, xi, z, li, 19, '#111') - 19; });
      baris('For payment of', z => { h(13.5); return paragraf(d.untuk, xi, z, li, 19, '#111') - 19; });
      y += 28;
    } else {
      // Penerima di kiri, rekening atau syaratnya di kotak kanan
      const lk = j === 'quo' ? 320 : 300, xk = KANAN - lk, isi = lk - 32, y0 = y;
      let yk = y0 + 27;
      if (j === 'quo') {
        for (const [a, b, w] of [['Valid until: ', tgl(d.valid), 600], ['Production time: ', d.lama, 500], ['Payment terms: ', d.syarat, 500]]) { h(12.5, w); yk = paragraf(a + b, xk + 16, yk, isi, 20, '#111'); }
        yk -= 20;
      } else { h(13); teks('Please make payment to:', xk + 16, yk); h(13, 600); yk = paragraf(kop.bank, xk + 16, yk + 32, isi, 19, '#111') - 19; }
      c.strokeStyle = '#111'; c.lineWidth = 1; c.strokeRect(xk + .5, y0 + .5, lk - 1, yk + 16 - y0);
      h(17, 600); let yn = paragraf(d.kpd, KIRI, y0 + 16, xk - KIRI - 24, 23, '#111');
      h(13); teks('No. HP: ' + (d.hp || '-'), KIRI, yn + 6, '#333');
      y = Math.max(yk + 16, yn + 10) + 30;

      const X = { no: KIRI + 4, item: KIRI + 34, w: 416, u: 498, q: 556, h: 664, t: KANAN - 4 }, LI = 330;
      h(13, 600); teks('No.', X.no, y); teks('Item', X.item, y);
      [['Color', X.w], ['Size', X.u], ['Qty', X.q]].forEach(([t, x]) => teks(t, x, y, '#111', 'center'));
      teks('Price', X.h, y, '#111', 'right'); teks('Item Total', X.t, y, '#111', 'right');
      y += 9; garis(KIRI, y, KANAN - KIRI, 2); y += 2;
      d.item.forEach((i, n) => {
        const z = y + 21; h(13); teks(n + 1 + '.', X.no, z);
        const nama = bungkus(i.n, LI), warna = bungkus(i.w || '-', 78), ukur = bungkus(i.u || '-', 66);
        nama.forEach((s, k) => teks(s, X.item, z + k * 18)); warna.forEach((s, k) => teks(s, X.w, z + k * 18, '#111', 'center')); ukur.forEach((s, k) => teks(s, X.u, z + k * 18, '#111', 'center'));
        teks(String(i.q).replace(/\B(?=(\d{3})+$)/g, '.'), X.q, z, '#111', 'center'); teks(rp(i.h), X.h, z, '#111', 'right'); teks(rp(i.q * i.h), X.t, z, '#111', 'right');
        y = z + (Math.max(nama.length, warna.length, ukur.length) - 1) * 18 + 11; garis(KIRI, y, KANAN - KIRI, 1, '#ddd'); y += 1;
      });

      y += 16; const xt = KANAN - 360;
      const baris = (a, b, w = 500, warna = '#111') => { h(13, w); teks(a, xt, y + 17, warna); teks(b, KANAN, y + 17, warna, 'right'); y += 26; };
      baris('Total', rp(H.sub)); baris('Disc', rp(d.disc)); baris('Shipping Fee', rp(d.ship));
      garis(xt, y + 4, 360); y += 9;
      baris('Grand Total', rp(H.total), 600);
      if (j === 'dp') {
        const persen = H.total ? Math.round(d.dp / H.total * 100) : 0;
        baris(`Down Payment (${persen}%)`, rp(d.dp)); baris('Bayar Sekarang', rp(d.dp), 600, AKSEN); baris('Sisa Pelunasan', rp(H.sisa));
      } else if (j === 'lunas') { baris('DP Sudah Dibayar', rp(d.dp)); baris('PELUNASAN (Jatuh Tempo)', rp(H.sisa), 600, AKSEN); }
      y += 24;
    }

    garis(KIRI, y, KANAN - KIRI); h(12, 500, 1);
    y = paragraf(CATATAN[j === 'quo' ? 'quo' : kwitansi(j) ? 'kwt' : 'inv'], L / 2, y + 22, KANAN - KIRI - 40, 17, '#111', 'center') - 17 + 11;
    garis(KIRI, y, KANAN - KIRI); y += 1;
    if (d.note) { h(13); y = paragraf('Extra Note: ' + d.note, KIRI, y + 26, KANAN - KIRI, 19, '#111') - 19; }
    y += 44; h(13); teks('Signed', KANAN, y, '#111', 'right');
    if (logo) { c.globalAlpha = .45; const w = 32 * logo.width / logo.height; c.drawImage(logo, KANAN - w, y + 9, w, 32); c.globalAlpha = 1; }
    y += 58; h(13, 500, 1); teks(kop.ttd, KANAN, y, '#111', 'right');
    y += 32; garis(KIRI, y, KANAN - KIRI, 1, '#ccc');
    h(12, 600); teks('REVOLT INDUSTRY', L / 2, y + 23, '#333', 'center');
    h(12); teks(kop.alamat, L / 2, y + 40, '#333', 'center'); teks(kop.kontak, L / 2, y + 57, '#333', 'center');
    return y + 57 + ATAS;
  }
  /* Dilukis dua kali: yang pertama cuma mengukur tingginya. */
  async function gambar(kv, j, d, info) {
    await siap();
    const c = kv.getContext('2d'), tinggi = Math.ceil(lukis(document.createElement('canvas').getContext('2d'), j, d, info));
    kv.width = L * SKALA; kv.height = tinggi * SKALA;
    c.scale(SKALA, SKALA); c.fillStyle = '#fff'; c.fillRect(0, 0, L, tinggi);
    lukis(c, j, d, info);
    return kv;
  }
  const nama = (j, id, nomor) => `${JENIS[j].f}-${id}${nomor ? '-' + nomor.replace(/\//g, '-') : ''}.jpg`;
  return { JENIS, kwitansi, hitung, gambar, nama, terbilang, siap, logo: () => logo };
})();
