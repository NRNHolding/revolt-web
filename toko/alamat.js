/* Membaca kota tujuan dari alamat yang ditulis pembeli, untuk ongkir.

   Yang dipegang nama kota yang disebut paling akhir, karena alamat ditulis dari kecil ke
   besar; nama jalan tidak dihitung ("Jl. Surabaya, Menteng, Jakarta" itu Jakarta). Kode pos
   jadi pembanding, dan jadi penentu kalau nama kotanya tidak ada. Kalau ragu, hasilnya kosong
   dan pembeli memilih kotanya sendiri. Alamatnya tidak pernah dikirim ke hub.
   Hasil: { kota: nama di daftar ongkir | '-' di luar daftar | '' belum terbaca, beda: true kalau kota dan kode pos bertentangan } */
'use strict';
const BACA_KOTA = (() => {
  // kota: [sebutan lain, dua angka depan kode pos di wilayahnya, tiga angka depan yang pasti miliknya]
  const KOTA = {
    Badung: ['seminyak|legian|canggu|jimbaran|nusa dua|kerobokan|mengwi|kuta(?=.*\\bbali\\b)', '80', ''], Bandung: ['', '40', '401 402'], Banyuwangi: ['', '68', '684'], Bekasi: ['cikarang', '17', '17'],
    Bogor: ['cibinong', '16', '161 163 166 167 168 169'], Cilegon: ['', '42', '424'], Cirebon: ['', '45', '451'], Denpasar: ['sanur', '80', '801 802'], Depok: ['', '16', '164 165'],
    Gianyar: ['', '80', ''], Gresik: ['', '61', '611'], Jakarta: ['jaksel|jakbar|jaktim|jakut|jakpus', '10 11 12 13 14', '10 11 12 13 14'], Jember: ['', '68', '681'], Karawang: ['', '41', '413'],
    Kediri: ['', '64', '641'], Kudus: ['', '59', '593'], Madiun: ['', '63', '631'], Magelang: ['', '56', '561'], Malang: ['', '65', '651'], Mojokerto: ['', '61', '613'], Pasuruan: ['', '67', '671'],
    Probolinggo: ['', '67', '672'], Purwokerto: ['banyumas', '53', '531'], Semarang: ['', '50', '501 502'], Serang: ['', '42', '421'], Sidoarjo: ['', '61', '612'], Singaraja: ['buleleng', '81', '811'],
    Solo: ['surakarta', '57', '571'], Sukabumi: ['', '43', '431 433'], Surabaya: ['', '60', '601 602'], Tabanan: ['', '82', '821'], Tangerang: ['tangsel', '15', '15'], Tasikmalaya: ['', '46', '461 464'],
    Tegal: ['', '52', '521'], Tuban: ['', '62', '623'], Ubud: ['', '80', ''], Yogyakarta: ['yogya|jogja|jogjakarta', '55', '551'],
  };
  // tetangga dan kota besar di luar daftar, supaya "Depok, Sleman" tidak dikira Depok
  const LUAR = 'sleman|bantul|gunung ?kidul|kulon ?progo|klaten|boyolali|sragen|karanganyar|wonogiri|sukoharjo|salatiga|ungaran|demak|jepara|rembang|blora|grobogan|purwodadi|kendal|pekalongan|pemalang|brebes|cilacap|kebumen|purworejo|purbalingga|banjarnegara|wonosobo|temanggung'
    + '|jombang|nganjuk|lamongan|bojonegoro|ngawi|magetan|ponorogo|pacitan|trenggalek|tulungagung|blitar|kota batu|lumajang|bondowoso|situbondo|bangkalan|sampang|pamekasan|sumenep|cimahi|garut|cianjur|purwakarta|subang|indramayu|majalengka|sumedang|ciamis|pangandaran|pandeglang|lebak|rangkasbitung'
    + '|karangasem|bangli|klungkung|jembrana|nusa penida|mataram|kupang|labuan bajo|medan|padang|palembang|pekanbaru|batam|pontianak|balikpapan|samarinda|banjarmasin|palangka ?raya|tarakan|makassar|manado|palu|kendari|ambon|ternate|jayapura|sorong|timika|merauke';
  // pulau, provinsi, dan negara yang tidak mungkin serumah dengan kota di atas
  const JAUH = 'lombok|sumbawa|flores|ntb|ntt|nusa tenggara|sumatera|sumatra|aceh|riau|bintan|jambi|bengkulu|lampung|bangka|belitung|kalimantan|sulawesi|gorontalo|maluku|papua|madura'
    + '|singapore|singapura|malaysia|kuala lumpur|brunei|thailand|vietnam|philippines|filipina|japan|jepang|korea|china|hong kong|taiwan|india|australia|new zealand|germany|jerman|netherlands|belanda|france|italy|spain|switzerland|united kingdom|england|canada|usa|united states|saudi|dubai|uae|qatar';
  const aman = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), JALAN = '\\b(?:jl|jln|jalan|gg|gang|street)\\b\\.?\\s*';
  const akhir = (teks, pola) => { let i = -1; for (const m of teks.matchAll(new RegExp('\\b(?:' + pola + ')\\b', 'g'))) i = m.index; return i; };

  return (teks, daftar) => {
    const asli = String(teks || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\r\n;]+/g, ', ').replace(/[ \t]+/g, ' ');
    const pos = (asli.match(/(?<![\d-])[1-9]\d{4}(?![\d-])/g) || []).pop() || '';
    const milik = (kota, i) => (KOTA[kota]?.[i] || '').split(' ').some(a => a && pos.startsWith(a));
    const cari = s => {
      const h = daftar.map(k => [k, akhir(s, aman(k.toLowerCase()) + (KOTA[k]?.[0] ? '|' + KOTA[k][0] : ''))]);
      const luar = LUAR.split('|').filter(l => !daftar.some(k => k.toLowerCase() === l)).join('|');
      const p = [...h, ['-', akhir(s, luar)]].filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1])[0];
      if (!p) return '';
      return p[0] === 'Gianyar' && h.some(x => x[0] === 'Ubud' && x[1] >= 0) ? 'Ubud' : p[0];
    };
    const tanpaJalan = asli.replace(new RegExp(JALAN + '[^,]*?(?=\\s+(?:no|nomor|blok|km|kav|rt|rw)\\b|\\s*\\d|,|$)', 'g'), ' ');
    const provinsi = /\b(?:d\.? ?i\.?|daerah istimewa) yogyakarta\b|\bdiy\b/g;
    let k = cari(tanpaJalan.replace(provinsi, ' ')) || cari(tanpaJalan) || cari(asli.replace(new RegExp(JALAN + '(?:raya )?[^ ,]+', 'g'), ' '));
    if (KOTA[k] || !k) { if (akhir(tanpaJalan, JAUH) >= 0) return { kota: '-' }; }
    if (KOTA[k] && pos && !milik(k, 1)) return { kota: '', beda: true };
    if (!k && pos) k = daftar.find(x => milik(x, 2)) || '';
    return { kota: k };
  };
})();
