/* Ongkir dari Surabaya. Kembarannya tokoKirim_() di Toko.gs: kalau satu diubah, ubah dua-duanya.
   JNE menagih yang lebih besar antara berat asli dan berat volume (cm3 / 6000), dibulatkan ke atas.
   Paxel menagih per paket: barang ditumpuk di dus terkecil yang muat, paling berat 5 kg per paket.
   paket: [{ n: jumlah, g: gram, d: [p, l, t] }]   o: tarif satu kota. Hasilnya null kalau tidak bisa dihitung. */
'use strict';
const TARIF = a => ({ kota: a[0], j: a[1], jl: a[2], jh: a[3], s: a[4], m: a[5], l: a[6], ph: a[7] });
function hitungKirim(paket, o, kurir) {
  const VOLUME = 6000, PAXEL = [[20, 20, 8], [30, 22, 12], [35, 30, 25]], GRAM = 5000;
  if (!paket.length || paket.some(b => !b.d?.length)) return null;
  if (kurir === 'jne') {
    if (!o.j) return null;
    let vol = 0, gram = 0;
    paket.forEach(b => { vol += b.n * b.d[0] * b.d[1] * b.d[2] / VOLUME; gram += b.n * b.g; });
    const kg = Math.max(1, Math.ceil(Math.max(vol, gram / 1000) - 1e-6));
    return { kota: o.kota, kurir: 'JNE', layanan: o.jl, lama: o.jh, berat: kg + ' kg', n: kg * o.j };
  }
  if (paket.reduce((s, b) => s + b.n, 0) > 300) return null;
  const besar = (a, b) => b - a, tarif = [o.s, o.m, o.l], satu = [], dus = [];
  const muat = (d, i) => { d = [...d].sort(besar); const t = [...PAXEL[i]].sort(besar); return d[0] <= t[0] && d[1] <= t[1] && d[2] <= t[2]; };
  paket.forEach(b => { const d = [...b.d].sort(besar); for (let i = 0; i < b.n; i++) satu.push({ d, g: b.g }); });
  satu.sort((a, b) => b.d[0] - a.d[0] || b.d[1] - a.d[1] || b.d[2] - a.d[2]);
  for (const b of satu) {
    if (!muat(b.d, 2) || b.g > GRAM) return null;
    let masuk = false;
    for (let j = 0; j < dus.length && !masuk; j++) {
      const t = [Math.max(dus[j].d[0], b.d[0]), Math.max(dus[j].d[1], b.d[1]), dus[j].d[2] + b.d[2]];
      if (muat(t, 2) && dus[j].g + b.g <= GRAM) { dus[j] = { d: t, g: dus[j].g + b.g }; masuk = true; }
    }
    if (!masuk) dus.push({ d: [...b.d], g: b.g });
  }
  let total = 0;
  for (const k of dus) {
    let z = 0; while (z < 3 && !(muat(k.d, z) && tarif[z])) z++;
    if (z > 2) return null;
    total += tarif[z];
  }
  return { kota: o.kota, kurir: 'Paxel', layanan: 'Nextday', lama: o.ph, berat: dus.length + ' paket', n: total };
}
