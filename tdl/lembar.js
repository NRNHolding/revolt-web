/* Custom sheet dan purchase order, digambar di HP seperti dokumen uang.

   Hasilnya dua: gambar untuk dikirim ke customer atau vendor, dan PDF untuk
   diarsipkan di folder ordernya. PDF-nya cuma pembungkus gambar yang sama. */
'use strict';
const LEMBAR = (() => {
  const L = 820, KIRI = 46, KANAN = L - KIRI, LB = KANAN - KIRI, A4 = L * 297 / 210, AKSEN = '#b5762e';
  const JENIS = { sheet: { t: 'Custom sheet', f: 'Custom-Sheet' }, po: { t: 'PO', f: 'PO' } };
  const KOTAK = [['Foto utama'], ['Foto lebar'], ['Kecil 1'], ['Kecil 2'], ['Kecil 3'], ['Kecil 4'], ['Contoh bahan']].map(x => x[0]);
  const rp = n => 'IDR ' + (n ? String(n).replace(/\B(?=(\d{3})+$)/g, '.') : '\u2013');
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tgl = s => /^\d{4}-/.test(s || '') ? s.split('-').reverse().join('/') : s || '';
  const tglPanjang = s => { const [a, b, c] = (s || '').split('-').map(Number); return c ? `${c} ${BLN[b - 1]} ${a}` : ''; };

  const MUAT = new Map(), JADI = new Map();
  const muat = s => { if (!MUAT.has(s)) MUAT.set(s, new Promise(r => { const i = new Image(); i.onload = () => { JADI.set(s, i); r(); }; i.onerror = r; i.src = s; })); return MUAT.get(s); };
  const lupa = () => { MUAT.clear(); JADI.clear(); };
  const potret = (j, d) => (j === 'sheet' ? d.f : d.item.flatMap(i => [...i.fu, ...i.fp, ...i.fc])).filter(Boolean);
  /* Fotonya mengisi penuh kotaknya. x dan y = bagian mana yang terlihat, z = diperbesar berapa. */
  let CATAT = null;
  function foto(c, f, x, y, w, h) {
    if (CATAT && f) CATAT.set(f, [w, h]);
    const g = f && JADI.get(f.s);
    if (!g) { c.fillStyle = '#ececec'; c.fillRect(x, y, w, h); return; }
    const s = Math.max(w / g.width, h / g.height) * f.z, lw = w / s, lh = h / s;
    c.drawImage(g, (g.width - lw) * f.x / 100, (g.height - lh) * f.y / 100, lw, lh, x, y, w, h);
  }

  function sheet(c, d, info) {
    const { h, teks, garis, bungkus, paragraf } = KUAS(c), logo = DOK.logo();
    let y = 54;
    h(11.5); c.letterSpacing = '3px'; teks('CUSTOM SHEET', KIRI, y, '#444'); c.letterSpacing = '0px';
    const judul = (d.produk || 'Nama produk').toUpperCase();
    let u = 52; for (h(u, 600); u > 30 && bungkus(judul, LB).length > 2; h(u, 600)) u -= 4;
    y = paragraf(judul, KIRI, y + 16 + u * .82, LB, u * 1.04, d.produk ? '#111' : '#bbb') - u * 1.04 + 28;
    h(13); teks(info.id, KIRI, y, '#555'); teks(tgl(d.tgl), KANAN, y, '#555', 'right');
    y += 14;
    // foto utama di kiri; keterangan dan foto kecil di kanan
    const wk = Math.round(LB * .54), xr = KIRI + wk + 14, wr = KANAN - xr, ws = (wr - 10) / 2;
    h(12.5); const desk = d.desk ? bungkus(d.desk, wr) : [], kecil = [[2, 3], [4, 5]].filter(b => b.some(i => d.f[i]));
    let yr = y; desk.forEach((s, i) => teks(s, xr, y + 13 + i * 19, '#333')); if (desk.length) yr += desk.length * 19 + 10;
    const sisa = Math.max(400, yr - y + (d.f[1] ? 100 : 0) + kecil.length * 110) - (yr - y), bagi = (d.f[1] ? 1 : 0) + kecil.length, tk = bagi ? (sisa - (bagi - 1) * 10) / bagi : 0;
    if (d.f[1]) { foto(c, d.f[1], xr, yr, wr, tk); yr += tk + 10; }
    for (const [a, b] of kecil) { if (d.f[a]) foto(c, d.f[a], xr, yr, d.f[b] ? ws : wr, tk); if (d.f[b]) foto(c, d.f[b], d.f[a] ? xr + ws + 10 : xr, yr, d.f[a] ? ws : wr, tk); yr += tk + 10; }
    const tinggi = Math.max(400, yr - y - (bagi ? 10 : 0));
    foto(c, d.f[0], KIRI, y, wk, tinggi); y += tinggi;

    const bab = t => { y += 34; h(14, 600); c.letterSpacing = '1px'; teks(t, KIRI, y, AKSEN); c.letterSpacing = '0px'; y += 7; garis(KIRI, y, LB, 2); y += 24; };
    const wd = (LB - 28) / 2, xd = KIRI + wd + 28;
    /* Dua kolom sejajar: label, lalu isinya. */
    const pasang = (a, b) => { const satu = (p, x) => { if (!p) return y; h(13, 600); teks(p[0], x, y); let z = y + 9; if (p[2]) z = p[2](x, z); h(13); return paragraf(p[1] || '-', x, z + 12, wd, 19, '#222') - 19; }; y = Math.max(satu(a, KIRI), satu(b, xd)) + 27; };
    bab('MATERIAL SPECIFICATION');
    const contoh = d.f[6] ? (x, z) => { foto(c, d.f[6], x, z, 150, 46); c.strokeStyle = '#111'; c.lineWidth = 1; c.strokeRect(x + .5, z + .5, 149, 45); return z + 52; } : null;
    const bulat = d.warna ? (x, z) => { c.beginPath(); c.arc(x + 20, z + 23, 20, 0, 7); c.fillStyle = d.warna; c.fill(); c.strokeStyle = '#ccc'; c.lineWidth = 1; c.stroke(); return z + 52; } : null;
    pasang(['Main Material', d.bahan, contoh || (bulat && ((x, z) => z))], ['Thread Color', d.benang, bulat]);
    pasang(['Hardware Finish', d.hw], ['Lining Material', d.lining]);
    y -= 14; bab('PRODUCT SPECIFICATION');
    pasang(['Dimension', d.dim], ['Weight', d.berat]);
    if (d.khusus) { h(13, 600); teks('Special Custom Request', KIRI, y); h(13); y = paragraf(d.khusus, KIRI, y + 21, LB, 19, '#222') + 8; }

    y = Math.max(y + 10, A4 - 132); garis(KIRI, y, LB); y += 22;
    const kaki = (a, b, t, x, l, r) => { h(12); teks(a, x, y, '#555', r); h(13, 600); let z = paragraf(b || '-', x, y + 19, l, 18, '#111', r); if (t) { h(12); teks(t, x, z, '#555', r); } };
    kaki('Name', d.nama, d.hp, KIRI, 250); kaki('Crafted by', d.oleh, '', L / 2, 220, 'center'); kaki('Package date', tgl(d.paket), '', KANAN, 200, 'right');
    y += 62; if (logo) c.drawImage(logo, KIRI, y - 6, 24 * logo.width / logo.height, 24);
    return Math.max(A4, y + 18 + 30);
  }

  /* Barang yang tidak muat di sisa halaman mulai di halaman berikutnya, jadi
     PDF-nya tidak pernah memotong satu barang jadi dua. */
  function po(c, d, info) {
    const { h, teks, garis, bungkus, paragraf } = KUAS(c), logo = DOK.logo(), kop = info.kop;
    let y = 36;
    if (logo) c.drawImage(logo, KIRI, y, 46 * logo.width / logo.height, 46);
    h(11.5); let ya = paragraf(kop.alamat, KIRI + 190, y + 11, 270, 17, '#333'); paragraf(kop.kontak, KIRI + 190, ya, 270, 17, '#333');
    let yk = y + 11; for (const [a, b] of [['To (Supplier)', d.kpd || '-'], ['Deadline', tglPanjang(d.dl) || '-']]) { h(11.5); teks(a, KANAN - 218, yk, '#555'); h(12.5, 600); yk = paragraf(b, KANAN - 128, yk, 128, 17, '#111') + 4; }
    y += 92; h(22, 600); c.letterSpacing = '4px'; teks('PURCHASE ORDER', L / 2 + 2, y, '#111', 'center'); c.letterSpacing = '0px';
    y += 10; garis(L / 2 - 128, y, 256, 2); y += 22; h(13); teks('No. ' + (d.no || '-'), L / 2, y, '#111', 'center'); y += 20;

    const batas = t => { const hal = Math.floor(y / A4); if (y + t > (hal + 1) * A4 - 30 && t < A4 - 66) y = (hal + 1) * A4 + 36; };
    const PAD = 14, xi = KIRI + PAD, li = LB - PAD * 2, g = 12, w4 = (li - g * 3) / 4;
    const label = (t, x, z, warna = '#666') => { h(10.5, 600); teks(t, x, z, warna); };
    /* Digambar dua kali: `diam` cuma mengukur tingginya. */
    const barang = (i, n, y0, diam) => {
      const T = diam ? () => {} : teks, G = diam ? () => {} : garis, F = diam ? () => {} : (...a) => foto(c, ...a), LBL = diam ? () => {} : label;
      let z = y0 + 24; h(13, 600); T('Item ' + (n + 1), xi, z); z += 9; G(xi, z, li, 1, '#ccc'); z += 20;
      const kolom = isi => { let t = 0; isi.forEach(([a, b, x, l, tebal]) => { LBL(a, x, z); h(13, tebal ? 600 : 500); const s = bungkus(b || '-', l); s.forEach((k, j) => T(k, x, z + 18 + j * 18)); t = Math.max(t, s.length); }); z += 18 + t * 18 + 14; };
      const x = k => xi + k * (w4 + g), q = +i.q || 0;
      kolom([['Nama produk', i.n, x(0), w4 * 2 + g, 1], ['Jumlah', i.q, x(2), w4, 1], ['Harga / pcs', rp(i.h), x(3), w4]]);
      kolom([['Warna benang', i.benang, x(0), w4], ['Dimensi', i.dim, x(1), w4], ['Finishing', i.finish, x(2), w4], ['Logo', i.logo, x(3), w4]]);
      kolom([['Groover', i.groover, x(0), w4], ['Accessories', i.acc, x(1), w4], ['Customer', i.cust, x(2), w4], ['Total harga', rp(q * i.h), x(3), w4, 1]]);
      const kelompok = (judul, isi, f, kol, tf) => {
        if (!isi && !f.length && judul !== 'Material utama') return;
        LBL(judul, xi, z); h(13); if (isi || !f.length) { const s = bungkus(isi || '-', li); s.forEach((k, j) => T(k, xi, z + 18 + j * 18)); z += s.length * 18; }
        z += 10; const lf = (li - g * (kol - 1)) / kol;
        for (let k = 0; k < f.length; k += kol) { let ada = 0; f.slice(k, k + kol).forEach((p, j) => { F(p, xi + j * (lf + g), z, lf, tf); if (p.c) { ada = 1; h(11.5); T(bungkus(p.c, lf)[0], xi + j * (lf + g), z + tf + 15, '#333'); } }); z += tf + (ada ? 20 : 0) + 10; }
        z += 12;
      };
      kelompok('Material utama', i.main, i.fu, 2, 150); kelompok('Material pendukung', i.mp, i.fp, 4, 100); kelompok('Contoh yang diinginkan', '', i.fc, 4, 130);
      if (i.spec) { LBL('Spesifikasi', xi, z, '#c00'); h(13); const s = bungkus(i.spec, li); s.forEach((k, j) => T(k, xi, z + 18 + j * 18, '#c00')); z += 18 + s.length * 18 + 4; }
      return z;
    };
    d.item.forEach((i, n) => {
      const t = barang(i, n, 0, 1); batas(t); const y1 = barang(i, n, y);
      c.strokeStyle = '#111'; c.lineWidth = 1.5; c.strokeRect(KIRI + .75, y + .75, LB - 1.5, y1 - y); y = y1 + 16;
    });
    batas(290);
    const H = hitung(d), xt = KANAN - 300, baris = (a, b, tebal, latar) => { if (latar) { c.fillStyle = '#f5a623'; c.fillRect(xt + 130, y + 3, 170, 24); } h(13, tebal ? 600 : 500); teks(a, xt + 118, y + 20, '#111', 'right'); teks(b, KANAN - 8, y + 20, '#111', 'right'); y += 26; };
    baris('Total Qty', String(H.q)); baris('Subtotal', rp(H.sub), 1, 1); if (d.disc) baris('Disc.', rp(d.disc)); baris('Grand Total', rp(H.total), 1);
    y += 30; h(12.5); teks('Surabaya, ' + tglPanjang(d.tgl), KIRI, y); y += 30; teks('Ordered by,', KIRI, y, '#555');
    if (logo) { c.globalAlpha = .45; c.drawImage(logo, KIRI, y + 12, 38 * logo.width / logo.height, 38); c.globalAlpha = 1; }
    y += 72; h(13, 600); teks('Revolt Industry', KIRI, y);
    return Math.ceil((y + 24) / A4 - .001) * A4;
  }
  function hitung(d) {
    const q = d.item.reduce((n, i) => n + (+i.q || 0), 0), sub = d.item.reduce((n, i) => n + (+i.q || 0) * i.h, 0);
    return { q, sub, total: Math.max(0, sub - d.disc) };
  }

  /* HP lama menolak kanvas di atas 16 juta titik, jadi yang panjang dikecilkan. */
  async function gambar(kv, j, d, info) {
    await Promise.all([DOK.siap(), ...potret(j, d).map(f => muat(f.s))]);
    const lukis = j === 'sheet' ? sheet : po, tinggi = Math.ceil(lukis(document.createElement('canvas').getContext('2d'), d, info)), s = Math.min(2, Math.sqrt(16e6 / (L * tinggi)));
    kv.width = Math.round(L * s); kv.height = Math.round(tinggi * s);
    const c = kv.getContext('2d'); c.scale(s, s); c.fillStyle = '#fff'; c.fillRect(0, 0, L, tinggi); lukis(c, d, info);
    return kv;
  }

  /* Satu foto saja, seukuran kotaknya di lembar itu. Untuk mengatur letaknya. */
  async function potong(kv, j, d, info, f) {
    await Promise.all([DOK.siap(), muat(f.s)]);
    CATAT = new Map(); try { (j === 'sheet' ? sheet : po)(document.createElement('canvas').getContext('2d'), d, info); } finally { var [w, h] = CATAT.get(f) || [300, 300]; CATAT = null; }
    kv.width = Math.round(w * 2); kv.height = Math.round(h * 2); kv.style.aspectRatio = `${w}/${h}`;
    foto(kv.getContext('2d'), f, 0, 0, kv.width, kv.height);
  }
  /* PO dipecah per halaman A4, custom sheet selalu satu lembar. */
  function halaman(kv, j) {
    const ph = kv.width * 297 / 210, jml = j === 'po' ? Math.max(1, Math.round(kv.height / ph)) : 1;
    if (jml === 1) return [kv];
    return Array.from({ length: jml }, (_, i) => { const k = document.createElement('canvas'); k.width = kv.width; k.height = Math.round(ph); const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.drawImage(kv, 0, -Math.round(i * ph)); return k; });
  }

  /* PDF paling sederhana: satu gambar JPEG per halaman A4. */
  async function pdf(kv, j) {
    const hal = [];
    for (const k of halaman(kv, j)) {
      let w = 595.28, t = w * k.height / k.width; if (t > 842.5) { w = w * 841.89 / t; t = 841.89; }
      const b = await new Promise(r => k.toBlob(r, 'image/jpeg', .9));
      hal.push({ b: new Uint8Array(await b.arrayBuffer()), w: k.width, h: k.height, m: `${w.toFixed(2)} 0 0 ${t.toFixed(2)} ${((595.28 - w) / 2).toFixed(2)} ${(841.89 - t).toFixed(2)}` });
    }
    const sandi = new TextEncoder(), isi = [], letak = []; let n = 0;
    const tulis = x => { const b = typeof x === 'string' ? sandi.encode(x) : x; isi.push(b); n += b.length; };
    const obyek = (i, kepala, aliran) => { letak[i] = n; tulis(`${i} 0 obj\n${kepala}\n`); if (aliran) { tulis('stream\n'); tulis(aliran); tulis('\nendstream\n'); } tulis('endobj\n'); };
    tulis('%PDF-1.4\n'); obyek(1, '<</Type/Catalog/Pages 2 0 R>>'); obyek(2, `<</Type/Pages/Count ${hal.length}/Kids[${hal.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    hal.forEach((x, i) => {
      const a = 3 + i * 3, s = sandi.encode(`q ${x.m} cm /G Do Q`);
      obyek(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</G ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`);
      obyek(a + 1, `<</Type/XObject/Subtype/Image/Width ${x.w}/Height ${x.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${x.b.length}>>`, x.b);
      obyek(a + 2, `<</Length ${s.length}>>`, s);
    });
    const awal = n; tulis(`xref\n0 ${letak.length}\n0000000000 65535 f \n${letak.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${letak.length}/Root 1 0 R>>\nstartxref\n${awal}\n%%EOF`);
    return new Blob(isi, { type: 'application/pdf' });
  }

  /* Draf lama dari hub berupa halaman HTML. Dibaca isinya saja, tidak pernah dipasang ke layar. */
  function dariHub(html, awal) {
    const h = new DOMParser().parseFromString(html, 'text/html'), t = id => { const x = (h.getElementById('sh-' + id)?.textContent || '').replace(/[ \t]*\n[ \t]*/g, '\n').trim(); return x === '-' ? '' : x; };
    // Baris baru di kotak ketik hub berupa <br> atau <div>, bukan karakter.
    h.querySelectorAll('[id^="sh-"] br').forEach(x => x.replaceWith('\n')); h.querySelectorAll('[id^="sh-"] div, [id^="sh-"] p').forEach(x => x.prepend('\n'));
    const iso = s => { const m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
    const rgb = (h.getElementById('sh-swatch')?.getAttribute('style') || '').match(/background(?:-color)?:\s*(?:rgb\((\d+),\s*(\d+),\s*(\d+)\)|(#[0-9a-f]{6}))/i);
    const produk = t('product'), desk = t('desc');
    const f = [0, 1, 2, 3, 4, 5, 6].map(i => { const s = h.querySelector(`.imgslot[data-slot="${i}"]`), a = s?.getAttribute('data-img') || '', n = (k, b) => { const v = parseFloat(s.getAttribute('data-' + k)); return isNaN(v) ? b : v; };
      return /^data:image\/(jpeg|png|webp);base64,/.test(a) ? { s: a, z: Math.min(4, Math.max(1, n('zoom', 1))), x: n('px', 50), y: n('py', 50) } : null; });
    return { ...awal, produk: produk === 'PRODUCT NAME' ? '' : produk, tgl: iso(t('date')) || awal.tgl, desk: /^Deskripsi produk/.test(desk) ? '' : desk, bahan: t('mainmat'), benang: t('thread'), hw: t('hardware'), lining: t('lining'), dim: t('dim'), berat: t('weight'),
      khusus: t('special'), nama: t('custname'), hp: t('phone'), oleh: t('craftedby') || awal.oleh, paket: iso(t('pkgdate')) || awal.paket, warna: rgb ? rgb[4] || '#' + [1, 2, 3].map(i => (+rgb[i]).toString(16).padStart(2, '0')).join('') : '', f };
  }
  const nama = (j, id, n) => `${JENIS[j].f}-${id}${n ? '-hal' + n : ''}.jpg`;
  return { JENIS, KOTAK, hitung, gambar, potong, halaman, pdf, dariHub, nama, lupa };
})();
