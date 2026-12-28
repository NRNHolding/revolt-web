/* TDL Revolt. Servernya Tdl.gs di Apps Script hub, datanya di spreadsheet hub.

   D     = data terakhir dari server
   ANTRE = perubahan yang belum sampai ke server, tersimpan di HP
   S     = D ditambah ANTRE; ini yang digambar

   Jadi centang langsung terlihat, dan tetap terkirim walau sinyalnya hilang. */
'use strict';
{
const API='https://script.google.com/macros/s/AKfycbytT2sBQnWArb78bUDAGW1yHn1iW5yXGlTw_nZ6fSt6ak54OUOIUcJ2ZgoR6n4z3KKP/exec';
/* Dibuka dari tab TDL di hub: memakai kunci hub yang sudah ada di tab browser
   itu. Kuncinya dibaca dari sessionStorage, tidak pernah lewat alamat. */
const HUB=new URLSearchParams(location.search).has('hub');
const P=HUB?'tdl-hub-':'tdl-';

const $=i=>document.getElementById(i);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const HARI=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const LIBUR={'01-01':'Tahun Baru','05-01':'Hari Buruh','06-01':'Hari Lahir Pancasila','08-17':'Hari Kemerdekaan','12-25':'Natal'};
const salin=x=>JSON.parse(JSON.stringify(x));
const gudang={
  baca(k){try{return JSON.parse(localStorage.getItem(P+k))}catch{return null}},
  tulis(k,v){try{v==null?localStorage.removeItem(P+k):localStorage.setItem(P+k,JSON.stringify(v));return true}catch{return false}}};

/* ── tanggal: YYYY-MM-DD, selalu WIB seperti servernya ── */
let beda=0;                                      // selisih jam HP dengan jam server
const skr=()=>Date.now()+beda;
const fTgl=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'});
const fJam=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hour12:false});
const kini=()=>fTgl.format(skr());
const jam=()=>fJam.format(skr()).replace(':','.');
const dua=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${dua(d.getMonth()+1)}-${dua(d.getDate())}`;
const tgl=s=>{const [a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const plus=(s,n)=>{const d=tgl(s);d.setDate(d.getDate()+n);return iso(d)};
const selisih=(a,b)=>Math.round((tgl(a)-tgl(b))/864e5);
const dow=s=>tgl(s).getDay();
const pendek=s=>{const d=tgl(s);return `${d.getDate()} ${BLN[d.getMonth()].slice(0,3)}`};
const panjang=s=>`${HARI[dow(s)]}, ${pendek(s)}`;
const senin=s=>plus(s,-((dow(s)+6)%7));
const akhirBln=(y,m)=>new Date(y,m+1,0).getDate();
const libur=s=>LIBUR[s.slice(5)]||'';

/* ── jadwal (kembarannya di Tdl.gs) ── */
const cocok=(p,s)=>{const d=tgl(s);return {
  sekali:()=>s===p.tgl, harian:()=>true, minggu:()=>p.hari.includes(d.getDay()),
  dua:()=>selisih(s,p.mulai)%14===0,
  bulan:()=>d.getDate()===Math.min(p.tgl,akhirBln(d.getFullYear(),d.getMonth()))}[p.t]()};
const polaTeks=p=>({
  sekali:()=>'Sekali, '+panjang(p.tgl), harian:()=>'Setiap hari',
  minggu:()=>{const h=[...p.hari].sort((a,b)=>(a||7)-(b||7)).map(i=>HARI[i]);
    return 'Setiap '+(h.length<3?h.join(' dan '):h.slice(0,-1).join(', ')+', dan '+h[h.length-1])},
  dua:()=>'Setiap 2 minggu, hari '+HARI[dow(p.mulai)],
  bulan:()=>`Tanggal ${p.tgl} setiap bulan`}[p.t]());
/* Pola punya versi: jadwal yang diubah berlaku mulai hari itu, riwayat lama tetap. */
const ujung=a=>a[a.length-1];
const polaPada=(t,s)=>ujung(t.versi.filter(v=>v.dari<=s))?.pola;
const polaKini=t=>ujung(t.versi)?.pola;
const cari=id=>S.tugas.find(t=>t.id===id&&!t.hapus);
const isi=k=>S.isian[k]||{};

/* ── siapa boleh apa (kembarannya di Tdl.gs) ── */
const TINGKAT={dimas:1,ucil:2,hub:3};
const untuk=t=>TINGKAT[t.untuk]?t.untuk:'dimas';
const atasan=(a,b)=>TINGKAT[a]>(TINGKAT[b]||0);
const bolehIsi=t=>S.saya===untuk(t)||atasan(S.saya,untuk(t));
const bolehCek=t=>S.saya==='hub'||atasan(S.saya,untuk(t));
const bolehAtur=t=>bolehCek(t)||t.oleh===S.saya;
/* Yang bisa disaring: aku, bawahanku, dan siapa pun yang tugasnya kulihat. */
const orangTampak=()=>Object.keys(S.orang).filter(o=>o===S.saya||atasan(S.saya,o)||S.tugas.some(t=>!t.hapus&&untuk(t)===o)).sort((a,b)=>(b===S.saya)-(a===S.saya)||TINGKAT[b]-TINGKAT[a]);

function kejadian(a,b,semua){
  const o=[];
  for(const t of S.tugas){
    if(t.hapus||!semua&&V.orang&&untuk(t)!==V.orang)continue;
    let s=plus(a,-62); if(s<t.mulai)s=t.mulai;
    const z=plus(b,62);
    for(;s<=z&&(!t.akhir||s<=t.akhir);s=plus(s,1)){
      const p=polaPada(t,s); if(!p||!cocok(p,s))continue;
      const k=t.id+'|'+s,d=isi(k),h=d.geser||s;
      if(h>=a&&h<=b)o.push({k,t,asal:s,h,d});
    }
  }
  return o.sort((x,y)=>x.h<y.h?-1:x.h>y.h?1:(untuk(y.t)===S.saya)-(untuk(x.t)===S.saya)||TINGKAT[untuk(y.t)]-TINGKAT[untuk(x.t)]);
}
const satu=k=>{const [id,s]=k.split('|'),t=cari(id),d=isi(k);return t&&{k,t,asal:s,h:d.geser||s,d}};
const belum=o=>!o.d.s&&!o.d.lewat;
const kelas=o=>o.d.s?'ok':o.d.lewat?'lewat':o.h<kini()?'telat':'';

/* ── order custom: step di hub berasal dari kartunya, logbook diisi di sini ── */
const STEP=['Order Received','Proses Desain','Approval Desain','Produksi','Review Customer','Quality Check','Shipped'];
/* List Trello di tiap step, kuncinya sama dengan di Tdl.gs. */
const LISTNYA={'Order Received':{TIMO:'TIMO',ADMIN_REQ:'Administration - REQ DEADLINE'},'Proses Desain':{DESIGN_REQ:'Design Request',GOING_DESIGN:'On Going Design'},
  'Approval Desain':{DESIGN_PREVIEW:'Design Preview Done'},'Produksi':{DEADLINE_FINAL:'DeadLine Final Request',READY_BRIEF:'Ready To Brief',PROCESS_PROD:'Process to Production'},
  'Review Customer':{ON_REVIEW:'ON REVIEW CUSTOMER'},'Quality Check':{PROD_DONE_QC:'Production - Done (QC)'},'Shipped':{SHIPPED:'Shipped'}};
const namaList=l=>Object.values(LISTNYA).find(x=>x[l])?.[l]||'';
const KABAR=['Customer','Vendor','Desain','Toko'],DIAM=3;                    // hari tanpa catatan sebelum ditagih
const order=()=>S.order||[];
const cariOrder=id=>order().find(o=>o.id===id);
/* Catatan terakhir dipakai selama kartunya belum pindah lagi sesudah itu. */
const posisi=o=>{const l=ujung(o.log);return l&&l.h===o.st?l.k:o.st};
const diam=o=>o.log.length?selisih(kini(),ujung(o.log).tgl):1e4;
const ditagih=o=>posisi(o)!=='Shipped'&&diam(o)>=DIAM;
const perluLog=()=>order().filter(ditagih).sort((a,b)=>diam(b)-diam(a)||((a.due||'9')<(b.due||'9')?-1:1));

/* ── keadaan ── */
let D=null,S=null,ANTRE=[],TOKEN=HUB?null:gudang.baca('masuk');
let V={tab:'hari',hari:kini(),bln:kini().slice(0,7)},M=null,batal=null,wRoti,GALAT_MASUK='',SEDANG_MASUK=false;
let DS=null,wStok=0,vStok=0;                      // stok dari server, kapan terakhir diambil, dan urutan perubahannya
let SIBUK=false,LAGI=false,PUTUS=0,wSinkron,SESI=0,SAMPAI='',PASANG=null;
const TERKIRIM=new Set(),FOTO=new Map(),PIN_INFO={},DRAF={},JEJAK={},GERAK={},TULISAN={};
const kunciHub=()=>{try{return sessionStorage.getItem('rvlt_admin_key')||''}catch{return ''}};
const adaKunci=()=>HUB?!!kunciHub():!!TOKEN;
const atur=()=>!!S.atur;
const nm=o=>S.orang[o]?.n||'';
const simpanAntre=()=>{if(!gudang.tulis('antre-'+D.saya,ANTRE.length?ANTRE:null))kabar('Memori HP penuh. Jangan tutup app sebelum terkirim')};
function pakaiData(r){
  const lama=D&&D.saya;
  D=r; if(lama!==D.saya)ANTRE=gudang.baca('antre-'+D.saya)||[];
  gudang.tulis('data',D);
}
function pakaiStok(r){DS=r;gudang.tulis('stok',DS)}
function susun(){S=salin(D);S.stok=DS&&DS.item.map(([s,p,w,u,h,q,t,o])=>({s,p,w,u,h,q,t,o}));ANTRE.forEach(terapkan)}

/* Hasil satu perubahan, ditebak di HP sebelum jawaban server datang. */
function terapkan(x){
  const n=kini(),saya=D.saya;
  if(x.j==='tugas'||x.j==='henti'||x.j==='lanjut'){
    let t=S.tugas.find(t=>t.id===x.k);
    if(x.j==='henti'){if(t){if(polaKini(t).t==='sekali'||t.mulai>=n)t.hapus=1;else t.akhir=isi(t.id+'|'+n).s?n:plus(n,-1)}return}
    if(x.j==='lanjut'){S.tugas=S.tugas.filter(t=>t.id!==x.k);S.tugas.push(salin(x.salinan));return}
    if(!t){t={id:x.k,mulai:n,oleh:saya,versi:[]};S.tugas.push(t)}
    const {n:nama,ket,pola}=x.v;
    if(x.v.untuk)t.untuk=x.v.untuk;
    if(!bolehAtur(t))t.oleh=saya;
    if(t.n!==nama)delete t.s;
    t.n=nama;t.ket=ket;
    if(JSON.stringify(polaKini(t))!==JSON.stringify(pola)){
      const dari=isi(t.id+'|'+n).s?plus(n,1):n;
      t.versi=pola.t==='sekali'?[]:t.versi.filter(v=>v.dari<dari);
      t.versi.push({dari:pola.t==='sekali'?t.mulai:dari,pola});
    }
    if(pola.t==='sekali'){t.akhir=pola.tgl;if(pola.tgl<t.mulai)t.mulai=t.versi[0].dari=pola.tgl}else delete t.akhir;
    return;
  }
  if(x.j==='log'){
    const o=cariOrder(x.v.id);
    if(o&&!o.log.some(l=>l.id===x.k)){const {id,...v}=x.v;if(v.l)o.st=x.v.k;o.log.push({...v,id:x.k,o:saya,tgl:fTgl.format(x.w),jam:fJam.format(x.w).replace(':','.')})}
    return;
  }
  if(x.j==='due'){
    const o=cariOrder(x.v.id);
    if(o&&!o.log.some(l=>l.id===x.k)){
      const t=s=>`${pendek(s)} ${s.slice(0,4)}`,p=x.v.d;
      o.log.push({id:x.k,d:p,k:p,s:'',x:`${x.v.h?`Deadline ${t(x.v.h)} jadi ${t(x.v.ke)}`:`Deadline diisi ${t(x.v.ke)}`}. ${x.v.x}`,h:o.st,o:saya,tgl:fTgl.format(x.w),jam:fJam.format(x.w).replace(':','.')});o.due=x.v.ke}
    return;
  }
  if(x.j==='stok'||x.j==='stokBatal'){
    const b=S.stok?.find(b=>b.s===(x.v?.s||x.salinan?.s));if(!b)return;
    if(x.j==='stokBatal'){Object.assign(b,x.salinan);return}
    const n=+x.v.n;
    if(x.v.m==='hitung'){b.q=n;b.t=fTgl.format(x.w);b.o=saya}else if(x.v.m==='masuk')b.q+=n;else if(n<=b.q)b.q-=n;
    return;
  }
  if(x.j==='logHapus'){
    if(x.v===false){const o=cariOrder(x.salinan.order);if(o&&!o.log.some(l=>l.id===x.k)){o.log.push(x.salinan.log);o.log.sort((a,b)=>a.tgl+a.jam<b.tgl+b.jam?-1:1)}}
    else for(const o of order())o.log=o.log.filter(l=>l.id!==x.k);
    return;
  }
  const d=S.isian[x.k]={...isi(x.k)},tg=S.tugas.find(t=>t.id===x.k.split('|')[0]);
  if(x.j==='selesai'){if(!d.s){d.o=saya;d.s=fTgl.format(x.w);d.j=fJam.format(x.w).replace(':','.');delete d.lewat;if(tg&&bolehCek(tg)){d.cek=1;d.cekO=saya}}}
  else if(x.j==='batal'){delete d.s;delete d.o;delete d.j;delete d.cek}
  else if(x.j==='cek'){if(x.v===false)delete d.cek;else if(d.s&&!d.cek){d.cek=1;d.cekO=saya}}
  else if(x.j==='lewati'){if(x.v===false)delete d.lewat;else{d.lewat=1;d.lewatO=saya}}
  else if(x.j==='catat')d.catat=x.v;
  else if(x.j==='geser')d.geser=x.v===x.k.split('|')[1]?'':x.v;
  else if(x.j==='foto'){d.foto=x.id;FOTO.set(x.k+x.id,x.v)}
}

/* ── hubungan ke server ── */
async function api(p){
  const b=new URLSearchParams({action:'tdl',payload:JSON.stringify(TOKEN?{...p,t:TOKEN}:p)});
  if(HUB)b.set('key',kunciHub());
  const c=new AbortController(),w=setTimeout(()=>c.abort(),60000);
  try{
    const r=JSON.parse(await (await fetch(API,{method:'POST',body:b,signal:c.signal})).text());
    if(r.ms){const s=r.ms-Date.now();beda=Math.abs(s)>12e4?s:0}
    return r;
  }catch{return null}finally{clearTimeout(w)}
}
/* Yang masih bisa dibatalkan ditahan sebentar; foto dikirim sendiri-sendiri. */
function siap(){
  const o=[];
  for(const x of ANTRE){
    if(x.tahan>skr()&&!document.hidden)break;
    if(x.j==='foto'&&o.length)break;
    o.push(x);
    if(x.j==='foto'||o.length>=50)break;
  }
  return o;
}
async function sinkron(){
  if(!adaKunci())return;
  if(SIBUK){LAGI=true;return}
  clearTimeout(wSinkron);
  const sesi=SESI,op=D?siap():[];
  if(ANTRE.length&&!op.length){wSinkron=setTimeout(sinkron,Math.max(150,ANTRE[0].tahan-skr()+50));return}
  SIBUK=true;op.forEach(x=>TERKIRIM.add(x.id));
  const r=await api(op.length?{a:'tulis',op:op.map(({tahan,salinan,...x})=>x)}:{a:'muat',rev:D?.rev});
  SIBUK=false;
  if(sesi!==SESI){LAGI=false;return sinkron()}
  const pertama=!D,putusTadi=PUTUS;
  let berubah=op.length>0;
  if(r?.ok){
    PUTUS=0;SAMPAI=jam();
    if(!r.sama){const {hasil,ok,stok,...data}=r;pakaiData(data);berubah=true;
      if(stok?.length){vStok++;wStok=0;if(DS){const baru=new Map(stok.map(a=>[a[0],a]));pakaiStok({...DS,rev:'',item:DS.item.map(a=>baru.get(a[0])||a)})}}}
    if(op.length){
      ANTRE=ANTRE.filter(x=>!op.some(y=>y.id===x.id));simpanAntre();
      if(op.some(x=>x.v?.l))Object.values(JEJAK).forEach(x=>x.w=0);
      const g=(r.hasil||[]).find(h=>h.error||h.info);if(g)kabar(g.error?'Tidak tersimpan. '+g.error:g.info,0,1);
    }
  }else if(r?.keluar){keluarkan(HUB?'Kunci hub tidak diterima. Muat ulang hub-nya.':'PIN sudah diganti atau sesinya habis. Masukkan PIN lagi.');return}
  else PUTUS=Math.min(PUTUS+1,5);
  if(D&&(berubah||pertama)){susun();segarkan()}
  else if(!D)gambar();
  if(putusTadi!==PUTUS||op.length)gambarAntre();
  if(V.tab==='stok'&&S)muatStok();
  const lagi=LAGI;LAGI=false;
  const tunggu=PUTUS?[4,10,20,40,60][PUTUS-1]*1e3:ANTRE.length?Math.max(150,(ANTRE[0].tahan||0)-skr()+50):lagi?150:6e4;
  wSinkron=setTimeout(()=>{if(!document.hidden||ANTRE.length)sinkron()},tunggu);
}
function keluarkan(pesan){
  SESI++;clearTimeout(wSinkron);clearTimeout(wRoti);$('roti').innerHTML='';
  if(!HUB){TOKEN=null;gudang.tulis('masuk',null)}
  gudang.tulis('data',null);gudang.tulis('stok',null);DS=null;wStok=0;
  D=S=M=null;ANTRE=[];FOTO.clear();[DRAF,JEJAK,GERAK,TULISAN].forEach(x=>Object.keys(x).forEach(k=>delete x[k]));GALAT_MASUK=pesan||'';PUTUS=0;V.tab='hari';
  gambarDlg();gambar();gambarAntre();
}
const acak=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>(b%36).toString(36)).join('');

/* balik = perubahan kebalikannya, untuk tombol Batalkan di pesan bawah. */
function ubah(teks,ops,balik,tahan){
  const siapkan=a=>a.map(x=>({...x,id:acak(),w:skr()}));
  ops=siapkan(ops);
  if(tahan)ops.forEach(x=>x.tahan=skr()+6000);
  ANTRE.push(...ops);simpanAntre();susun();semuanya();
  if(teks)kabar(teks,balik&&(()=>{
    if(ops.every(x=>!TERKIRIM.has(x.id)))ANTRE=ANTRE.filter(x=>!ops.some(y=>y.id===x.id));
    else if(balik===1)return kabar('Sudah terlanjur terkirim. Ubah lagi dari ordernya');
    else ANTRE.push(...siapkan(balik));
    simpanAntre();susun();semuanya();sinkron();
  }));
  sinkron();
}

/* ── potongan tampilan ── */
const lingkar='<svg class="lingkar" viewBox="0 0 100 76" preserveAspectRatio="none" aria-hidden="true"><path d="M66 6C38 -1 7 11 4 36c-3 24 24 37 52 35 26-2 43-18 41-39C95 12 70 2 40 7"/></svg>';
const centang='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5.5 5.5L20 7"/></svg>';
const titik=a=>`<span class="titik">${a.map(o=>`<i class="${kelas(o)}"></i>`).join('')}</span>`;
function status(o,rinci){
  const a=[],n=kini(),d=o.d;
  if(d.s){
    const t=selisih(d.s,o.h);
    a.push(`Selesai ${d.s===n?'hari ini':pendek(d.s)} ${d.j} oleh ${nm(d.o)}`+(t>0?`, telat ${t} hari`:''));
    if(d.cek&&d.cekO!==d.o)a.push('sudah dicek '+nm(d.cekO));
  }else if(d.lewat)a.push('Diliburkan '+nm(d.lewatO));
  else if(o.h<n)a.push(`Terlambat ${selisih(n,o.h)} hari${rinci?'':`, jadwalnya ${panjang(o.h)}`}`);
  if(o.h!==o.asal)a.push(`digeser dari ${pendek(o.asal)}`);
  if(libur(o.h)&&belum(o))a.push(`libur ${libur(o.h)}`);
  if(d.catat)a.push('ada catatan');
  if(d.foto)a.push('ada foto');
  const s=a.join(', '); return s&&s[0].toUpperCase()+s.slice(1);
}
const asalTugas=t=>{
  const u=untuk(t),s=S.saya,a=[u!==s&&`Untuk ${nm(u)}`,t.oleh&&t.oleh!==u&&(t.oleh===s?'dari kamu':`dari ${nm(t.oleh)}`)].filter(Boolean).join(', ');
  return a?`<span class="siapa-t">${e(a[0].toUpperCase()+a.slice(1))}</span>`:'';
};
const baris=(o,tanggal)=>`<li class="${kelas(o)}">
  ${tanggal?`<span class="tglbox"><small>${HARI[dow(o.h)].slice(0,3)}</small><b>${tgl(o.h).getDate()}</b><small>${BLN[tgl(o.h).getMonth()].slice(0,3)}</small></span>`
 :!bolehIsi(o.t)?`<span class="cek mati" role="img" aria-label="${o.d.s?'Selesai':'Belum selesai'}">${centang}</span>`
  :`<button class="cek" data-a="centang" data-v="${e(o.k)}" aria-pressed="${!!o.d.s}" aria-label="${o.d.s?'Batalkan':'Tandai selesai'}: ${e(o.t.n)}">${centang}</button>`}
  <button class="buka" data-a="detail" data-v="${e(o.k)}"><b>${e(o.t.n)}</b>${o.t.ket&&!tanggal?`<span>${e(o.t.ket)}</span>`:''}${asalTugas(o.t)}${status(o)?`<span class="st">${e(status(o))}</span>`:''}</button></li>`;
const daftar=(a,kosong,tanggal)=>a.length?`<ul class="daftar">${a.map(o=>baris(o,tanggal)).join('')}</ul>`:`<p class="kosong">${kosong}</p>`;
const tombolTugas=()=>`<button class="tb" data-a="baru">${atur()?'Beri tugas':'Tambah tugas'}</button>`;
const pitaJudul=(j,sub,geser)=>`<div class="judul"><div><h1>${j}</h1><p>${sub}</p></div>${geser||''}</div>`;
const saringOrang=()=>{
  const a=orangTampak();if(a.length<2)return '';
  return `<div class="saring" role="group" aria-label="Tugas siapa">${['',...a].map(o=>`<button data-a="orang" data-v="${o}" aria-pressed="${(V.orang||'')===o}">${o?o===S.saya?'Tugasku':e(nm(o)):'Semua'}</button>`).join('')}</div>`;
};
const geserBtn=(a,t)=>`<div class="geser"><button data-a="${a}" data-v="-1" aria-label="${t} sebelumnya">&#8249;</button><button data-a="kini">Hari ini</button><button data-a="${a}" data-v="1" aria-label="${t} berikutnya">&#8250;</button></div>`;
const terpasang=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;

const stOrder=(o,step)=>{
  const l=ujung(o.log),h=diam(o);
  return (step?`${posisi(o)}. `:'')+(l?`${h?`${h} hari lalu`:'Hari ini'} ${nm(l.o)}: ${l.x.length>90?l.x.slice(0,90).trim()+'…':l.x}`:'Belum ada catatan.');
};
const isiOrder=o=>[o.p,o.q&&`${o.q} pcs`].filter(Boolean).join(', ');
const dueOrder=o=>o.due?`Deadline ${pendek(o.due)}${o.due<kini()&&posisi(o)!=='Shipped'?`, lewat ${selisih(kini(),o.due)} hari`:''}`:'Deadline belum diisi';
const barisOrder=(o,step)=>`<li class="${o.due&&o.due<kini()&&posisi(o)!=='Shipped'?'telat':''}"><button class="buka" data-a="order" data-v="${e(o.id)}"><b>${e(o.n||o.id)}</b><span>${e(isiOrder(o))}</span><span class="st">${e(dueOrder(o))}</span><span class="cat">${e(stOrder(o,step))}</span></button>${ditagih(o)?`<button class="tb" data-a="order" data-v="${e(o.id)}" aria-label="Isi logbook: ${e(o.n||o.id)}">Isi</button>`:''}</li>`;

/* ── stok: satu baris per produk, varian dan isiannya di jendelanya ── */
const rp=n=>'Rp '+String(n).replace(/\B(?=(\d{3})+$)/g,'.');
const angka=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'.').replace('-','\u2212');
const varian=b=>[b.w,b.u].filter(Boolean).join(' ')||'Tanpa varian';
const UKURAN=['XXS','XS','S','M','L','XL','XXL','2XL','3XL'];
const urutVarian=(a,b)=>a.w.localeCompare(b.w)||UKURAN.indexOf(a.u.toUpperCase())-UKURAN.indexOf(b.u.toUpperCase())||a.u.localeCompare(b.u,'id',{numeric:true});
const hargaTeks=a=>{const h=[...new Set(a.map(b=>b.h).filter(Boolean))].sort((x,y)=>x-y);return !h.length?'Harga belum diisi':h.length===1?rp(h[0]):`${rp(h[0])} sampai ${rp(h[h.length-1])}`};
const jumlah=a=>a.reduce((n,b)=>n+Math.max(0,b.q),0);
const SARING={ada:['Ada',b=>b.q>0],belum:['Belum dihitung',b=>b.q&&!b.t],habis:['Habis',b=>b.q<=0],semua:['Semua',()=>true]};
const GERAK_NAMA={jual:'Terjual',masuk:'Masuk',hitung:'Hitung ulang'};
async function muatStok(){
  if(!adaKunci()||skr()-wStok<6e4)return;
  wStok=skr();const v=vStok,sesi=SESI,r=await api({a:'stok',rev:DS?.rev});
  if(sesi!==SESI||!S)return;
  if(v!==vStok){wStok=0;return muatStok()}                 // sempat ada yang berubah selagi diambil
  if(!r?.ok){wStok=skr()-5e4;setTimeout(()=>{if(V.tab==='stok')muatStok()},10500);return}
  if(!r.sama){const {ok,...isi}=r;pakaiStok(isi);susun();segarkan();isiStok()}
}
function isiStok(){
  const w=$('hasil-stok');if(!w||!S?.stok)return;
  const kata=(V.cari||'').toLowerCase().split(/\s+/).filter(Boolean),f=SARING[V.sf||'ada'][1],per=new Map();
  for(const b of S.stok)if(f(b)&&kata.every(k=>`${b.p} ${b.w} ${b.u} ${b.s}`.toLowerCase().includes(k)))per.has(b.p)?per.get(b.p).push(b):per.set(b.p,[b]);
  w.innerHTML=per.size?`<ul class="daftar stok">${[...per].map(([p,a])=>{
    const isi=[...a].sort((x,y)=>y.q-x.q),t=isi.slice(0,5).map(b=>`${varian(b)}: ${angka(b.q)}`).join(', ');
    return `<li><button class="buka" data-a="stok" data-v="${e(p)}"><b>${e(p)}</b><span class="hg">${hargaTeks(a)}</span><span>${e(t)}${isi.length>5?`, ${isi.length-5} varian lagi`:''}</span></button><span class="jml">${angka(jumlah(a))}<small>pcs</small></span></li>`}).join('')}</ul>`
    :`<p class="kosong">Tidak ada yang cocok.${(V.sf||'ada')!=='semua'&&kata.length?' <button class="taut" data-a="sf" data-v="semua">Cari di semua barang</button>':''}</p>`;
}
async function muatGerak(p){
  const ada=GERAK[p];if(ada&&skr()-ada.w<6e4&&ada.v===vStok)return;
  GERAK[p]={a:[],...ada,w:skr(),v:vStok};
  const r=await api({a:'gerak',k:p});if(!r?.ok||!Array.isArray(r.gerak))return;
  GERAK[p].a=r.gerak;if(S&&M?.j==='stok'&&M.k===p)segarkan();
}
const terisi=()=>Object.entries(M.d.n).filter(([,n])=>String(n).trim()!=='');
const tombolStok=()=>{const a=terisi(),j=a.reduce((x,[,n])=>x+(+n||0),0);return !a.length?'Simpan':M.d.m==='hitung'?`Simpan hitungan ${a.length} varian`:M.d.m==='jual'?`Catat ${j} terjual`:`Catat ${j} masuk`};
function dlgStok(p,a){
  const f=M.d,g=GERAK[p]?.a||[],bisa=f.m==='jual'?a.filter(b=>b.q>0):a,beda=new Set(a.map(b=>b.h)).size>1,belum=a.filter(b=>b.q&&!b.t).length;
  muatGerak(p);
  return `<div class="dl"><header><div><h2 id="dj">${e(p)}</h2><p>${hargaTeks(a)}. ${angka(jumlah(a))} pcs</p></div>${tutupBtn}</header>
    ${belum?`<p>${belum} varian belum dihitung. Angkanya masih dari AIS, ${pendek(DS.per)} ${DS.per.slice(0,4)}.</p>`:''}
    <div class="lb">Yang mau dicatat<div class="cip">${Object.entries(GERAK_NAMA).map(([k,t])=>`<button data-a="jenisStok" data-v="${k}" aria-pressed="${f.m===k}">${t}</button>`).join('')}</div>
      <small>${{jual:'Isi berapa yang terjual.',masuk:'Isi berapa yang baru datang.',hitung:'Isi jumlah yang benar-benar ada di toko. Kalau habis, isi 0.'}[f.m]}</small></div>
    ${bisa.length?`<ul class="vr">${bisa.map(b=>`<li><label for="q-${e(b.s)}"><b>${e(varian(b))}</b><span>${beda?`${b.h?rp(b.h):'Harga belum diisi'}. `:''}${b.t?`Dihitung ${pendek(b.t)} ${e(nm(b.o))}`:b.q?'Belum dihitung':'Habis'}</span></label><span class="ada ${b.q<0?'minus':''}">${angka(b.q)}</span><input id="q-${e(b.s)}" data-q="${e(b.s)}" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="${f.m==='hitung'?'Ada':'0'}" value="${e(f.n[b.s]??'')}"></li>`).join('')}</ul>`:'<p class="kosong">Semua variannya tercatat habis. Kalau barangnya ada, pilih Hitung ulang.</p>'}
    <label for="f-kets">Keterangan<input id="f-kets" data-f="x" maxlength="300" autocomplete="off" placeholder="Boleh dikosongkan" value="${e(f.x)}"></label>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanStok" id="t-stok">${tombolStok()}</button></div>
    <div class="lb">Perubahan terakhir${g.length?`<ul class="riw">${g.map(x=>`<li><div>${e(varian(x))}<small>${panjang(x.tgl)} ${e(x.jam)}, ${e(nm(x.o))}${x.x?`. ${e(x.x)}`:''}</small></div><span>${x.m==='hitung'?`Dihitung, ${angka(x.dari)} jadi ${angka(x.jadi)}`:`${x.m==='jual'?'Terjual':'Masuk'} ${x.b}, sisa ${angka(x.jadi)}`}</span></li>`).join('')}</ul>`:'<small>Belum ada.</small>'}</div></div>`;
}

/* ── layar ── */
const LAYAR={
hari(){
  const n=kini(),h=V.hari,sn=senin(h),mg=kejadian(sn,plus(sn,6)),ini=mg.filter(o=>o.h===h);
  const telat=kejadian(plus(n,-120),plus(n,-1)).filter(o=>belum(o)&&o.h!==h);
  const nanti=kejadian(plus(n,1),plus(n,45)).filter(o=>belum(o)&&o.h!==h).slice(0,6);
  const cek=atur()?perluCek():[],tagih=perluLog();
  const hitungan=ini.filter(o=>!o.d.lewat),sisa=ini.filter(belum).length;
  $('pita').innerHTML=pitaJudul(`<span>${HARI[dow(h)]}</span> ${tgl(h).getDate()} ${BLN[tgl(h).getMonth()]}`,
    (hitungan.length?(sisa?`${sisa} dari ${hitungan.length} tugas belum selesai`:`${hitungan.length} tugas, semua selesai`):'Tidak ada tugas terjadwal')+(telat.length?`, ${telat.length} terlambat`:''),geserBtn('minggu','Minggu'))+saringOrang()+
    `<div class="minggu">${[0,1,2,3,4,5,6].map(i=>{const s=plus(sn,i),a=mg.filter(o=>o.h===s);
      return `<button data-a="hari" data-v="${s}" class="${s===n?'kini':''}" aria-pressed="${s===h}" aria-label="${panjang(s)}, ${a.length} tugas"><small>${HARI[dow(s)].slice(0,3)}</small><span class="angka">${tgl(s).getDate()}${s===n?lingkar:''}</span>${titik(a)}<span class="nama-hari">${a.slice(0,3).map(o=>`<span class="${kelas(o)}">${e(o.t.s||o.t.n)}</span>`).join('')}${a.length>3?`<span>+${a.length-3} lagi</span>`:''}</span></button>`}).join('')}</div>`;
  return `<div class="kolom"><div>
    ${telat.length?`<section><div class="kep"><h2>Terlambat</h2></div>${daftar(telat)}</section>`:''}
    <section><div class="kep"><h2>${h===n?'Hari ini':panjang(h)}</h2>${tombolTugas()}</div>${daftar(ini,'Tidak ada tugas di hari ini.')}</section></div>
    <div>${atur()?`<section><div class="kep"><h2>Perlu kamu cek${cek.length?` (${cek.length})`:''}</h2>${cek.length>1?'<button class="tb tipis" data-a="cekSemua">Cek semua</button>':''}</div>${cek.length?`<ul class="daftar">${cek.map(o=>`<li><button class="buka" data-a="detail" data-v="${e(o.k)}"><b>${e(o.t.n)}</b><span>${e(status(o))}</span></button><button class="tb" data-a="cek" data-v="${e(o.k)}" aria-label="Tandai dicek: ${e(o.t.n)}">Dicek</button></li>`).join('')}</ul>`:'<p class="kosong">Semua yang selesai sudah dicek.</p>'}</section>`:''}
    ${tagih.length?`<section><div class="kep"><h2>Order perlu diupdate (${tagih.length})</h2>${tagih.length>3?'<button class="tb tipis" data-a="tab" data-v="order">Lihat semua</button>':''}</div><ul class="daftar">${tagih.slice(0,3).map(o=>barisOrder(o,1)).join('')}</ul></section>`:''}
    <section><div class="kep"><h2>Berikutnya</h2></div>${daftar(nanti,'Belum ada tugas terjadwal.',1)}</section></div></div>
    ${HUB||terpasang()?'':'<p class="kaki">Pasang di layar utama HP supaya gampang dibuka. <button data-a="akun">Lihat caranya</button></p>'}`;
},
order(){
  const a=order(),t=perluLog().length;
  $('pita').innerHTML=pitaJudul('Order <span>custom</span>',S.order?`${a.length} berjalan, ${t?`${t} perlu diupdate`:'semua sudah diupdate'}`:'Daftar order belum terbaca');
  const per=STEP.map(s=>[s,a.filter(o=>posisi(o)===s).sort((x,y)=>diam(y)-diam(x)||((x.due||'9')<(y.due||'9')?-1:1))]).filter(x=>x[1].length);
  return per.length?`<div class="kolom k-order">${per.map(([s,b])=>`<section><div class="kep"><h2>${s} (${b.length})</h2></div><ul class="daftar">${b.map(o=>barisOrder(o)).join('')}</ul></section>`).join('')}</div>`
    :`<p class="kosong" style="margin-block:28px">${S.order?'Tidak ada order yang sedang berjalan.':'Dicoba lagi otomatis sebentar lagi.'}</p>`;
},
stok(){
  muatStok();
  const a=S.stok;
  $('pita').innerHTML=pitaJudul('Stok <span>toko</span>',a?`${angka(jumlah(a))} pcs dari ${a.filter(b=>b.q>0).length} varian, ${a.filter(SARING.belum[1]).length} belum dihitung`:PUTUS?'Belum tersambung':'Mengambil daftar stok')+
    (a?`<div class="saring" role="group" aria-label="Saring stok">${Object.entries(SARING).map(([k,[t]])=>`<button data-a="sf" data-v="${k}" aria-pressed="${(V.sf||'ada')===k}">${t}</button>`).join('')}</div>`:'');
  if(!a)return '';
  return `<div class="stk"><input id="cari-stok" type="search" aria-label="Cari barang" placeholder="Cari nama, warna, atau SKU" autocomplete="off" value="${e(V.cari||'')}"><div id="hasil-stok"></div></div>`;
},
kalender(){
  const [y,m]=V.bln.split('-').map(Number),n=kini(),a1=`${V.bln}-01`,z=`${V.bln}-${akhirBln(y,m-1)}`,g0=senin(a1),jml=Math.ceil((selisih(z,g0)+1)/7)*7;
  const semua=kejadian(g0,plus(g0,jml-1)),h=V.hari;
  $('pita').innerHTML=pitaJudul(`${BLN[m-1]} <span>${y}</span>`,`${semua.filter(o=>o.h>=a1&&o.h<=z&&!o.d.lewat).length} tugas bulan ini`,geserBtn('bulan','Bulan'))+saringOrang();
  return `<div class="kolom k2"><div class="kal">${[1,2,3,4,5,6,0].map(i=>`<span>${HARI[i].slice(0,3)}</span>`).join('')}${Array.from({length:jml},(_,i)=>{const s=plus(g0,i),a=semua.filter(o=>o.h===s);
    return `<button data-a="tgl" data-v="${s}" class="${s.slice(0,7)!==V.bln?'luar':''} ${s===n?'kini':''}" aria-pressed="${s===h}" aria-label="${panjang(s)}, ${a.length} tugas"><span class="angka">${tgl(s).getDate()}${s===n?lingkar:''}</span>${titik(a)}${a.slice(0,3).map(o=>`<em class="${kelas(o)}">${e(o.t.s||o.t.n)}</em>`).join('')}</button>`}).join('')}</div>
    <section><div class="kep"><h2>${panjang(h)}</h2>${tombolTugas()}</div>${libur(h)?`<p class="kosong" style="border-bottom:0;padding:0 0 12px">Libur ${libur(h)}. Buka tugasnya untuk menggeser tanggal${atur()?' atau meliburkannya':''}.</p>`:''}${daftar(kejadian(h,h),'Tidak ada tugas di tanggal ini.')}</section></div>`;
},
rekap(){
  const r=hitung(),[y,m]=V.bln.split('-').map(Number);
  $('pita').innerHTML=pitaJudul(`<span>Rekap</span> ${BLN[m-1]}`,`${r.telat} terlambat, ${r.nanti} belum waktunya`,geserBtn('bulan','Bulan'))+saringOrang();
  return `<div class="kolom k3"><div><p class="besar">${r.ok}<span>/${r.semua.length}</span></p><p>tugas selesai di ${BLN[m-1]} ${y}</p>
    <div class="orang">${r.orang.map(x=>`<section style="margin:0"><div><span>${e(nm(x.o))}${x.telat?`, <em>${x.telat} terlambat</em>`:''}</span><b>${x.ok}/${x.n}</b></div><div class="batang"><i style="width:${x.ok/x.n*100}%"></i></div></section>`).join('')}</div>
    <p style="margin-top:24px"><button class="tb" data-a="salin">Salin rekap untuk WhatsApp</button></p></div>
    <ul class="rk">${r.per.map(x=>`<li><div><b>${e(x.t.n)}${untuk(x.t)!==S.saya?` <small>${e(nm(untuk(x.t)))}</small>`:''}</b><strong>${x.ok}<span>/${x.a.length}</span></strong></div>
      <div class="kotak">${x.a.map(o=>`<button class="${kelas(o)}" data-a="detail" data-v="${e(o.k)}" aria-label="${panjang(o.h)}, ${o.d.s?'selesai':o.h<kini()?'terlambat':'belum'}">${tgl(o.h).getDate()}</button>`).join('')}</div>
      <p>${x.ket}</p></li>`).join('')||'<li>Belum ada tugas di bulan ini.</li>'}</ul></div>`;
},
tugas(){
  const n=kini(),a=S.tugas.filter(t=>!t.hapus&&polaKini(t).t!=='sekali'&&(!t.akhir||t.akhir>=n)&&(!V.orang||untuk(t)===V.orang)),dekat=kejadian(n,plus(n,70)).filter(belum);
  $('pita').innerHTML=pitaJudul('Tugas <span>rutin</span>','Di luar kerja harian')+saringOrang();
  return `<div class="kolom k1"><section><div class="kep"><h2>${a.length} tugas berulang</h2>${tombolTugas()}</div><ul class="rutin">${a.map(t=>{const b=dekat.find(o=>o.t===t);
    return `<li><div><b>${e(t.n)}</b><p>${e(t.ket)}</p>${asalTugas(t)}</div>${bolehAtur(t)?`<button class="tb" data-a="ubah" data-v="${e(t.id)}" aria-label="Ubah ${e(t.n)}">Ubah</button>`:'<i></i>'}<div class="jd">${polaTeks(polaKini(t))}<span> ${b?'Berikutnya '+panjang(b.h)+(libur(b.h)?`, libur ${libur(b.h)}`:''):''}</span></div></li>`}).join('')}</ul>
    ${atur()?'':'<p style="color:var(--redup);margin-top:14px">Jadwal rutin diubah oleh yang memberi, GM, atau Holding.</p>'}</section></div>`;
},
pin(){
  const app=location.origin+location.pathname;
  $('pita').innerHTML=pitaJudul('PIN','Untuk masuk ke app dari HP masing-masing');
  return `<div class="pin"><div><p>Alamat app untuk HP</p><p style="color:var(--ink);font-weight:600;overflow-wrap:anywhere">${e(app)}</p><button class="taut" data-a="salinAlamat">Salin alamat</button></div>
    ${Object.keys(S.pin||{}).map(o=>`<form data-pin="${e(o)}"><label for="pin-${e(o)}">PIN ${e(nm(o))}, 6 angka</label><div><input id="pin-${e(o)}" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password"><button class="tb utama">${S.pin[o]?'Ganti':'Pasang'}</button></div>
      <p class="${PIN_INFO[o]?.galat?'galat':''}" role="status">${e(PIN_INFO[o]?.t||(S.pin[o]?'Sudah terpasang.':'Belum terpasang, jadi belum bisa masuk.'))}</p></form>`).join('')}
    <p>Beri tahu PIN langsung ke orangnya. Kalau PIN diganti, HP yang memakai PIN lama otomatis keluar.</p></div>`;
}};
const perluCek=()=>kejadian(plus(kini(),-120),plus(kini(),60),1).filter(o=>o.d.s&&!o.d.cek&&bolehCek(o.t)).reverse();
function hitung(){
  const [y,m]=V.bln.split('-').map(Number),semua=kejadian(V.bln+'-01',`${V.bln}-${akhirBln(y,m-1)}`).filter(o=>!o.d.lewat),n=kini();
  const orang=orangTampak().map(o=>{const a=semua.filter(x=>untuk(x.t)===o);return {o,n:a.length,ok:a.filter(x=>x.d.s).length,telat:a.filter(x=>!x.d.s&&x.h<n).length}}).filter(x=>x.n);
  const per=S.tugas.map(t=>{const a=semua.filter(o=>o.t===t),sl=a.filter(o=>o.d.s),tp=sl.filter(o=>o.d.s<=o.h).length,tl=a.filter(o=>!o.d.s&&o.h<n).length,nt=a.length-sl.length-tl;
    return {t,a,ok:sl.length,ket:[tp&&`${tp} tepat waktu`,sl.length-tp&&`${sl.length-tp} selesai telat`,tl&&`${tl} terlambat`,nt&&`${nt} belum waktunya`].filter(Boolean).join(', ')}}).filter(x=>x.a.length);
  return {semua,orang,per,ok:semua.filter(o=>o.d.s).length,telat:semua.filter(o=>!o.d.s&&o.h<n).length,nanti:semua.filter(o=>!o.d.s&&o.h>=n).length};
}

function gambar(){
  if(!S){
    $('nav').innerHTML=$('siapa').innerHTML='';
    if(HUB&&!kunciHub()){$('pita').innerHTML=pitaJudul('TDL','Halaman ini dibuka dari dalam hub');$('app').innerHTML='<p class="kosong" style="margin-block:28px">Buka Revolt Hub, masuk ke Admin Dashboard, lalu pilih tab TDL.</p>';return}
    if(HUB||TOKEN){$('pita').innerHTML=pitaJudul('Memuat',GALAT_MASUK||(PUTUS?'Belum tersambung, dicoba lagi sebentar lagi':'Mengambil daftar tugas'));$('app').innerHTML='';return}
    $('pita').innerHTML=pitaJudul('Masuk','Daftar tugas toko');
    $('app').innerHTML=`<form class="masuk" id="f-masuk"><label for="f-pin">PIN 6 angka<input id="f-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" ${SEDANG_MASUK?'disabled':''}></label>
      ${GALAT_MASUK?`<p class="galat" role="alert">${e(GALAT_MASUK)}</p>`:''}<button class="tb utama" ${SEDANG_MASUK?'disabled':''}>${SEDANG_MASUK?'Memeriksa…':'Masuk'}</button>
      <p>Belum punya PIN? Minta ke yang memegang Revolt Hub.</p></form>`;
    return;
  }
  if(V.orang&&!orangTampak().includes(V.orang))V.orang='';
  const f=document.activeElement,sel=f?.dataset?.a&&!f.closest('dialog')&&`[data-a="${f.dataset.a}"]${f.dataset.v?`[data-v="${CSS.escape(f.dataset.v)}"]`:''}`;
  $('nav').innerHTML=[['hari','Hari ini'],['order','Order'],['stok','Stok'],['kalender','Kalender'],['rekap','Rekap'],['tugas','Rutin'],...(HUB?[['pin','PIN']]:[])].map(([k,t])=>`<button data-a="tab" data-v="${k}" ${V.tab===k?'aria-current="page"':''}>${t}</button>`).join('');
  $('siapa').innerHTML=HUB?'':`<button data-a="akun">${e(nm(S.saya))} <small>${e(S.orang[S.saya]?.j)}</small></button>`;
  $('app').innerHTML=LAYAR[V.tab]();
  if(V.tab==='stok')isiStok();
  if(sel)document.querySelector(sel)?.focus({preventScroll:true});
  setTimeout(()=>document.body.classList.add('sudah'),900);
}
function gambarAntre(){
  const n=ANTRE.length;
  $('antre').innerHTML=S&&PUTUS?`<p class="isi">${n?`${n} isian belum terkirim. Tersimpan di sini, dikirim otomatis begitu tersambung.`:`Belum tersambung. Yang tampil data terakhir${SAMPAI?' jam '+SAMPAI:''}.`}</p>`:'';
}

/* ── jendela: detail satu tugas, formulir tugas, akun ── */
const tutupBtn='<button class="tutup" data-a="tutup" aria-label="Tutup"><svg viewBox="0 0 20 20"><path d="M3 3l14 14M17 3L3 17"/></svg></button>';
const urlFoto=o=>FOTO.get(o.k+o.d.foto);
async function muatFoto(o){
  const kunci=o.k+o.d.foto;if(FOTO.has(kunci))return;
  FOTO.set(kunci,'');
  const r=await api({a:'foto',k:o.k});
  if(r?.ok&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.data))FOTO.set(kunci,r.data);else FOTO.delete(kunci);
  if(S&&M?.k===o.k)segarkan();
}
/* Konten yang terjadwal di hub, supaya yang setor tahu apa yang ditunggu. */
function kontenHub(o){
  if(o.t.id==='opname')return '<div class="aksi"><button class="tb" data-a="bukaOpname">Buka stok yang belum dihitung</button></div>';
  if(o.t.id!=='konten')return '';
  const a=(S.konten||[]).filter(x=>x.tgl>=o.h&&x.tgl<=plus(o.h,7)&&x.status!=='Terposting').slice(0,8);
  return `<div class="lb">Jadwal konten di hub, seminggu dari tanggal ini${a.length?`<ul class="ktn">${a.map(x=>`<li>${e(x.ide)}<span>${panjang(x.tgl)}${x.jam?' '+e(x.jam):''}, ${e(x.jenis)}, ${e(x.status.toLowerCase())}</span></li>`).join('')}</ul>`:'<small>Belum ada yang dijadwalkan.</small>'}</div>`;
}
/* Perpindahan step yang sudah tercatat di hub, ditampilkan bersama catatan kita. */
async function muatJejak(o){
  const k=o.id+'|'+o.st,ada=JEJAK[k];if(ada&&skr()-ada.w<6e4)return;
  JEJAK[k]={jejak:[],list:'',...ada,w:skr()};
  const r=await api({a:'jejak',k:o.id});
  if(r?.ok&&Array.isArray(r.jejak))JEJAK[k]={...r,w:skr()};
  if(S&&r?.ok&&M?.j==='order'&&M.k===o.id)segarkan();
}
/* Pilihan untuk kartunya: list di step yang dipilih, kecuali tempatnya sekarang. */
const tujuan=(o,ke)=>Object.keys(LISTNYA[ke]).filter(l=>l!==(JEJAK[o.id+'|'+o.st]?.list||(Object.keys(LISTNYA[o.st]).length===1&&Object.keys(LISTNYA[o.st])[0])));
const arah=l=>l.d&&l.d!==l.k?`${e(l.d)} <i aria-label="ke">&#8594;</i> ${e(l.k)}`:e(l.k);
function dlgOrder(o){
  const f=M.d,p=posisi(o),i=STEP.indexOf(p),pilih=(id,k,t)=>`<label for="${id}">${t}<select id="${id}" data-f="${k}">${STEP.map(s=>`<option ${s===f[k]?'selected':''}>${s}</option>`).join('')}</select></label>`;
  const jj=JEJAK[o.id+'|'+o.st],tj=tujuan(o,f.k);
  if(!tj.includes(f.l))f.l='';
  // Perpindahan yang dibuat dari sini sudah punya catatannya sendiri.
  const riw=[...o.log,...(jj?.jejak||[]).filter(x=>!o.log.some(l=>l.l&&l.d===x.d&&l.k===x.k&&l.tgl===x.tgl)).map(x=>({...x,hub:1}))].sort((a,b)=>a.tgl+a.jam<b.tgl+b.jam?-1:a.tgl+a.jam>b.tgl+b.jam?1:0).reverse();
  muatJejak(o);
  return `<div class="dl"><header><div><h2 id="dj">${e(o.n||o.id)}</h2><p>${e(isiOrder(o))}. ${e(o.id)}. ${e(dueOrder(o))}</p></div>${tutupBtn}</header>
    <div class="lb"><div class="rel" aria-hidden="true">${STEP.map((s,j)=>`<i class="${j<=i?'ya':''}"></i>`).join('')}</div><span>${p}, step ${i+1} dari ${STEP.length}</span>${p!==o.st?`<small>Kartunya di hub masih di ${o.st}.</small>`:''}</div>
    <div class="lb">Kartu Trello<div class="cip"><button data-a="bukaDue" aria-expanded="${!!M.dl}" aria-pressed="${!!M.dl}">Ubah deadline</button><button data-a="kartu">Lihat isi kartu</button></div></div>
    ${M.dl?dlgDue(o):''}
    <div class="dua">${pilih('f-dari','d','Dari step')}${pilih('f-ke','k','Sekarang di step')}</div>
    ${tj.length?`<label for="f-list">Kartu di hub<select id="f-list" data-f="l"><option value="">${f.k===o.st?`Tetap di ${e(jj?.list?namaList(jj.list):o.st)}`:`Biarkan di ${e(o.st)}`}</option>${tj.map(l=>`<option value="${l}" ${f.l===l?'selected':''}>Pindah ke ${e(namaList(l))}</option>`).join('')}</select>${f.l?`<small>Kartu Trello ikut pindah. Kalau vendornya Radja, channel Discord-nya dapat kabar.${f.l==='SHIPPED'?' Order ini lalu keluar dari daftar.':''}</small>`:''}</label>`:''}
    <div class="lb">Kabar dari<div class="cip">${KABAR.map(s=>`<button data-a="kabarDari" data-v="${s}" aria-pressed="${f.s===s}">${s}</button>`).join('')}</div></div>
    <label for="f-sudah">Sudah apa<textarea id="f-sudah" data-f="x" maxlength="1000" placeholder="Misalnya preview kedua sudah dikirim, tunggu jawaban customer">${e(f.x)}</textarea></label>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanLog">Simpan ke logbook</button></div>
    <div class="lb">Logbook${riw.length?`<ul class="log">${riw.map(l=>`<li class="${l.hub?'hub':''}"><b>${arah(l)}</b>${l.x?`<p>${e(l.x)}</p>`:''}<span>${panjang(l.tgl)} ${e(l.jam)}, ${l.hub?(l.d?'pindah di hub':'order dibuat'):e(nm(l.o))+(l.s?`, kabar dari ${e(l.s)}`:'')+(l.l?`, kartu pindah ke ${e(namaList(l.l))}`:'')}</span>${!l.hub&&(l.o===S.saya||atasan(S.saya,l.o))?`<button class="taut" data-a="hapusLog" data-v="${e(l.id)}">Hapus</button>`:''}</li>`).join('')}</ul>`:'<small>Belum ada catatan.</small>'}</div></div>`;
}
/* ── kartu Trello: deadline dan isinya. Harga dan kontak sudah ditahan server. ── */
const dlgDue=o=>{const f=M.dl;return `<div class="f-due"><div class="dua"><label for="f-dl">Deadline baru<input type="date" id="f-dl" data-dl="v" value="${e(f.v)}" min="${kini()}" max="${plus(kini(),730)}"></label>
    <label for="f-dlx">Kenapa berubah<input id="f-dlx" data-dl="x" maxlength="300" autocomplete="off" placeholder="Boleh kosong" value="${e(f.x)}"></label></div>
    ${f.galat?`<p class="galat" role="alert">${e(f.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanDue">Simpan deadline</button></div>
    <small>Deadline di Trello dan hub ikut berubah. Kalau vendornya Radja, pengingat di Discord ikut tanggal baru ini.</small></div>`};
async function ambilKartu(){
  const m=M;m.galat='';m.isi=null;m.ubah=false;gambarDlg();
  const r=await api({a:'kartu',k:m.k});if(M!==m||!S)return;
  if(!r?.ok||!Array.isArray(r.t))m.galat=r?.error||'Belum tersambung. Isi kartunya diambil langsung dari Trello, jadi perlu internet.';
  else{m.isi=r;const t=TULISAN[m.k];m.t=t?.h===r.h?t.t:[...r.t];m.ubah=t?.h===r.h}
  gambarDlg();
}
const barisIsi=t=>t.split('\n').reduce((n,b)=>n+Math.max(1,Math.ceil(b.length/38)),1);
function dlgKartu(o){
  const r=M.isi,tahan=r?.tahan?`<small>${r.tahan} baris tidak ditampilkan: harga, kontak, dan tautan Drive. Itu cuma bisa diubah di Trello.</small>`:'';
  return `<div class="dl"><header><div><h2 id="dj">Isi kartu</h2><p>${e(o.n||o.id)}. ${e(o.id)}</p></div>${tutupBtn}</header>
    ${!r?(M.galat?`<p class="galat" role="alert">${e(M.galat)}</p><div class="aksi"><button class="tb utama" data-a="ambilKartu">Coba lagi</button></div>`:'<p class="kosong">Mengambil dari Trello…</p>')
    :M.ubah?`${M.t.map((t,i)=>`<textarea class="tulis" data-kt="${i}" rows="${barisIsi(t)}" aria-label="Isi kartu${M.t.length>1?` bagian ${i+1}`:''}">${e(t)}</textarea>`).join('')}${tahan}
      ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
      <div class="aksi"><button class="tb utama" data-a="simpanKartu" ${M.simpan?'disabled':''}>${M.simpan?'Menyimpan…':'Simpan ke Trello'}</button><button class="tb tipis" data-a="batalKartu" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button></div>
      <small>Vendor tidak dikabari otomatis. Kalau pengerjaannya ikut berubah, kabari juga vendornya.</small>`
    :`${r.t.length?`<p class="isi-kartu">${e(r.t.join('\n').replace(/\*\*/g,'').trim())}</p>`:'<p class="kosong">Belum ada isi yang bisa ditampilkan.</p>'}${tahan}
      <div class="aksi">${r.t.length?'<button class="tb utama" data-a="ubahKartu">Ubah isi kartu</button>':''}${r.url?`<a class="tb tipis" href="${e(r.url)}" target="_blank" rel="noopener noreferrer">Buka di Trello</a>`:''}</div>`}
    <button class="taut" data-a="keOrder">Kembali ke order</button></div>`;
}
function gambarDlg(){
  const d=$('dlg');
  if(!M){if(d.open)d.close();return}
  if(M.j==='detail'){
    const o=satu(M.k); if(!o){M=null;return gambarDlg()}
    const riw=polaKini(o.t).t==='sekali'?[]:kejadian(plus(o.h,-120),plus(o.h,-1),1).filter(x=>x.t===o.t&&(!belum(x)||x.h<=kini())).slice(-4).reverse();
    if(o.d.foto)muatFoto(o);
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${e(o.t.n)}</h2><p>${panjang(o.h)}${status(o,1)?'. '+e(status(o,1)):''}</p></div>${tutupBtn}</header>
      ${asalTugas(o.t)}${o.t.ket?`<p>${e(o.t.ket)}</p>`:''}${kontenHub(o)}
      <label for="f-cat">Catatan<textarea id="f-cat" maxlength="2000" placeholder="Misalnya tautan laporan, atau yang belum beres">${e(M.cat??o.d.catat)}</textarea></label>
      ${!o.d.foto&&!bolehIsi(o.t)?'':`<div class="lb">Foto bukti<div class="foto">${o.d.foto?(urlFoto(o)?`<img src="${e(urlFoto(o))}" alt="Foto bukti ${e(o.t.n)}">`:'<small>Memuat foto…</small>'):''}${bolehIsi(o.t)?`<input type="file" id="f-foto" accept="image/*"><label for="f-foto" class="tb tipis">${o.d.foto?'Ganti foto':'Pilih foto'}</label>`:''}</div></div>`}
      ${o.d.s||!bolehIsi(o.t)?'':`<label for="f-geser">Geser ke tanggal lain<input type="date" id="f-geser" value="${o.h}" min="${kini()}" max="${plus(o.asal,60)}"></label>`}
      <div class="aksi">${!bolehIsi(o.t)||o.d.s&&o.d.cek&&!bolehCek(o.t)?'':`<button class="tb ${o.d.s?'':'utama'}" data-a="centangD" data-v="${e(o.k)}">${o.d.s?'Batalkan selesai':'Tandai selesai'}</button>`}${o.d.s&&!o.d.cek&&bolehCek(o.t)?`<button class="tb utama" data-a="cek" data-v="${e(o.k)}">Sudah kucek</button>`:''}${!o.d.s&&bolehCek(o.t)?`<button class="tb tipis" data-a="lewati" data-v="${e(o.k)}">${o.d.lewat?'Batal libur':'Liburkan'}</button>`:''}${bolehAtur(o.t)?`<button class="tb tipis" data-a="ubah" data-v="${e(o.t.id)}">Ubah tugas</button>`:''}</div>
      ${riw.length?`<div class="lb">Sebelumnya<ul class="riw">${riw.map(x=>`<li>${panjang(x.h)}<span>${x.d.s?`${e(nm(x.d.o))}, ${x.d.s===x.h?x.d.j:'selesai '+pendek(x.d.s)}`:x.d.lewat?'Diliburkan':'Belum dikerjakan'}</span></li>`).join('')}</ul></div>`:''}</div>`;
  }else if(M.j==='order'){
    const o=cariOrder(M.k); if(!o){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=dlgOrder(o);d.scrollTop=atas;
  }else if(M.j==='kartu'){
    const o=cariOrder(M.k); if(!o){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=dlgKartu(o);d.scrollTop=atas;
  }else if(M.j==='stok'){
    const a=(S.stok||[]).filter(b=>b.p===M.k).sort(urutVarian); if(!a.length){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=dlgStok(M.k,a);d.scrollTop=atas;
  }else if(M.j==='akun'){
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${e(nm(S.saya))}</h2><p>${ANTRE.length?`${ANTRE.length} isian belum terkirim`:SAMPAI?`Tersimpan semua, terakhir dicek jam ${SAMPAI}`:'Data terakhir di HP ini'}</p></div>${tutupBtn}</header>
      ${terpasang()?'':`<div class="lb">Pasang di layar utama${PASANG?'<button class="tb utama" data-a="pasang">Pasang di HP ini</button>':'<small>Android: buka di Chrome, tekan titik tiga, pilih Tambahkan ke layar utama.<br>iPhone: buka di Safari, tekan tombol Bagikan, pilih Tambah ke Layar Utama.</small>'}</div>`}
      ${M.yakin?`<p class="galat">${ANTRE.length} isian belum terkirim. Isiannya tetap di HP ini dan terkirim waktu kamu masuk lagi.</p>`:''}
      <div class="aksi"><button class="tb" data-a="keluar">${M.yakin?'Tetap keluar':'Keluar'}</button></div></div>`;
  }else{
    const f=M.d,t=f.t;
    d.innerHTML=`<div class="dl"><header><h2 id="dj">${M.id?'Ubah tugas':atur()?'Beri tugas':'Tambah tugas'}</h2>${tutupBtn}</header>
      <div class="lb">Untuk<div class="cip">${Object.keys(S.orang).map(o=>`<button data-a="untukSiapa" data-v="${o}" aria-pressed="${f.untuk===o}">${e(nm(o))}${o===S.saya?' (aku)':''}</button>`).join('')}</div></div>
      <label for="f-nama">Nama tugas<input id="f-nama" data-f="n" value="${e(f.n)}" autocomplete="off" maxlength="60"></label>
      <label for="f-ket">Keterangan<textarea id="f-ket" data-f="ket" maxlength="1000">${e(f.ket)}</textarea></label>
      <label for="f-pola">Jadwal<select id="f-pola" data-f="t">${[['sekali','Sekali saja'],['harian','Setiap hari'],['minggu','Hari tertentu setiap minggu'],['dua','Setiap 2 minggu'],['bulan','Tanggal tertentu setiap bulan']].map(([v,x])=>`<option value="${v}" ${v===t?'selected':''}>${x}</option>`).join('')}</select></label>
      ${t==='sekali'?`<label for="f-tgl">Tanggal<input type="date" id="f-tgl" data-f="tgl" value="${e(f.tgl)}" min="${kini()}"></label>`:''}
      ${t==='minggu'?`<div class="lb">Hari<div class="hari">${[1,2,3,4,5,6,0].map(i=>`<button data-a="pilihHari" data-v="${i}" aria-pressed="${f.hari.includes(i)}" aria-label="${HARI[i]}">${HARI[i].slice(0,3)}</button>`).join('')}</div></div>`:''}
      ${t==='dua'?`<label for="f-mulai">Dihitung dari tanggal<input type="date" id="f-mulai" data-f="mulai" value="${e(f.mulai)}">${f.mulai?`<small>Jatuh di hari ${HARI[dow(f.mulai)]}, lalu berulang tiap 14 hari.</small>`:''}</label>`:''}
      ${t==='bulan'?`<label for="f-tb">Tanggal<input type="number" id="f-tb" data-f="tb" min="1" max="31" inputmode="numeric" value="${e(f.tb)}"><small>Kalau bulannya lebih pendek, dipakai hari terakhirnya.</small></label>`:''}
      ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
      <div class="aksi"><button class="tb utama" data-a="simpanTugas">Simpan</button>${M.id?`<button class="tb tipis" data-a="hapus">${M.yakin?'Yakin, hentikan':'Hentikan tugas'}</button>`:''}</div></div>`;
  }
  if(!d.open)d.showModal();
}
const semuanya=()=>{gambar();gambarDlg()};
/* Data baru datang dari server: yang sedang mengetik tidak diganggu. */
function segarkan(){
  const f=document.activeElement,ketik=f&&/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName);
  if(!(ketik&&f.closest('main')))gambar();
  if(M&&!(ketik&&f.closest('dialog'))&&M.j!=='tugas')gambarDlg();
}
function kabar(t,f,lama){
  clearTimeout(wRoti);batal=f;$('roti').innerHTML=`<span>${e(t)}</span>${f?'<button data-a="batal">Batalkan</button>':'<i></i>'}`;
  wRoti=setTimeout(()=>{$('roti').innerHTML='';batal=null},lama?14000:6000);
}
function simpanCatat(){
  if(M?.j!=='detail'||M.cat==null)return;
  const v=M.cat.trim(),k=M.k;M.cat=null;
  if(v===(isi(k).catat||''))return;
  ANTRE.push({j:'catat',k,v,id:acak(),w:skr()});simpanAntre();susun();gambar();sinkron();
}

const AKSI={
  orang(v){V.orang=v;gambar()},
  untukSiapa(v){M.d.untuk=v;gambarDlg();$('dlg').querySelector(`[data-a=untukSiapa][data-v="${v}"]`).focus()},
  tab(v){V.tab=v;gambar();scrollTo(0,0)},
  sf(v){V.sf=v;gambar()},
  bukaOpname(){simpanCatat();M=null;gambarDlg();V.sf='belum';V.cari='';AKSI.tab('stok')},
  stok(p){M={j:'stok',k:p,d:{m:V.sf==='belum'||V.sf==='habis'?'hitung':'jual',n:{},x:''}};gambarDlg();$('dlg').scrollTop=0},
  jenisStok(v){M.d.m=v;M.d.n={};M.galat='';gambarDlg();$('dlg').querySelector(`[data-a=jenisStok][data-v="${v}"]`).focus()},
  simpanStok(){
    const {m,n,x}=M.d,p=M.k,a=terisi(),lama=s=>S.stok.find(b=>b.s===s);
    const salah=a.find(([s,v])=>!/^\d{1,5}$/.test(v.trim())||m!=='hitung'&&+v<1),lebih=m==='jual'&&a.find(([s,v])=>+v>lama(s).q);
    M.galat=!a.length?'Isi dulu jumlahnya.':salah?`${varian(lama(salah[0]))}: isi dengan angka${m==='hitung'?'':' minimal 1'}.`:lebih?`${varian(lama(lebih[0]))} cuma tercatat ${lama(lebih[0]).q}. Pilih Hitung ulang kalau tidak cocok.`:'';
    if(M.galat)return gambarDlg();
    const ops=a.map(([s,v],i)=>({j:'stok',k:'s'+skr().toString(36)+acak()+i,v:{s,m,n:+v,x:x.trim()}}));
    const balik=ops.map(o=>{const {s,q,t,o:oleh}=lama(o.v.s);return {j:'stokBatal',k:o.k,salinan:{s,q,t,o:oleh}}});
    const j=a.reduce((z,[,v])=>z+ +v,0);M=null;
    ubah(m==='hitung'?`${p}: ${a.length} varian dihitung`:`${p}: ${j} ${m==='jual'?'terjual':'masuk'}`,ops,balik);
  },
  hari(v){V.hari=v;gambar()}, tgl(v){V.hari=v;V.bln=v.slice(0,7);gambar()},
  kini(){V.hari=kini();V.bln=V.hari.slice(0,7);gambar()},
  minggu(v){V.hari=plus(V.hari,7*v);V.bln=V.hari.slice(0,7);gambar()},
  bulan(v){const [y,m]=V.bln.split('-').map(Number);V.bln=iso(new Date(y,m-1+ +v,1)).slice(0,7);V.hari=V.bln===kini().slice(0,7)?kini():V.bln+'-01';gambar()},
  centang(k){const o=satu(k);if(!o)return;
    if(!o.d.s)ubah(`${o.t.n} selesai`,[{j:'selesai',k}],[{j:'batal',k}]);
    else if(o.d.cek&&!bolehCek(o.t))kabar('Sudah dicek, jadi tidak bisa dibatalkan');
    else ubah(`${o.t.n} dibuka lagi`,[{j:'batal',k}],[{j:'selesai',k}],1)},
  centangD(k){simpanCatat();const s=satu(k).d.s;if(!s)M=null;AKSI.centang(k)},
  cek(k){ubah(`${satu(k).t.n} dicek`,[{j:'cek',k}],[{j:'cek',k,v:false}])},
  cekSemua(){const a=perluCek().slice(0,50);ubah(`${a.length} tugas dicek`,a.map(o=>({j:'cek',k:o.k})),a.map(o=>({j:'cek',k:o.k,v:false})))},
  lewati(k){const o=satu(k),l=!!o.d.lewat;ubah(l?`${o.t.n} tidak jadi libur`:`${o.t.n} diliburkan`,[{j:'lewati',k,v:!l}],[{j:'lewati',k,v:l}])},
  detail(k){M={j:'detail',k};gambarDlg()},
  /* Yang sudah diketik tetap ada kalau jendelanya tertutup sebelum disimpan. */
  order(id){const o=cariOrder(id);if(!o)return;const p=posisi(o);if(!DRAF[id]?.x)DRAF[id]={d:p,k:p,s:'',x:'',l:''};M={j:'order',k:id,d:DRAF[id]};gambarDlg();$('dlg').scrollTop=0},
  bukaDue(){const o=cariOrder(M.k);M.dl=M.dl?null:{v:o.due>=kini()?o.due:'',x:''};gambarDlg();$(M.dl?'f-dl':'dj')?.focus()},
  simpanDue(){
    const o=cariOrder(M.k),{v,x}=M.dl;
    M.dl.galat=!v?'Pilih dulu tanggalnya.':v<kini()?'Tanggalnya sudah lewat.':v>plus(kini(),730)?'Tanggalnya terlalu jauh.':v===o.due?'Tanggalnya masih sama.':'';
    if(M.dl.galat)return gambarDlg();
    M=null;ubah(`Deadline ${o.n||o.id} jadi ${pendek(v)}`,[{j:'due',k:'l'+skr().toString(36)+acak(),v:{id:o.id,ke:v,h:o.due||'',x:x.trim(),d:posisi(o)}}],1,1);
  },
  kartu(){M={j:'kartu',k:M.k};$('dlg').scrollTop=0;ambilKartu()},
  ambilKartu(){ambilKartu()},
  keOrder(){AKSI.order(M.k)},
  ubahKartu(){M.ubah=true;gambarDlg();$('dlg').querySelector('.tulis').focus({preventScroll:true})},
  batalKartu(){delete TULISAN[M.k];if(M.basi){M.basi=0;return ambilKartu()}M.ubah=false;M.galat='';M.t=[...M.isi.t];gambarDlg()},
  async simpanKartu(){
    const m=M,o=cariOrder(m.k);
    m.galat=JSON.stringify(m.t)===JSON.stringify(m.isi.t)?'Belum ada yang diubah.':'';
    if(m.galat)return gambarDlg();
    m.simpan=true;gambarDlg();
    const r=await api({a:'tulis',op:[{id:acak(),w:skr(),j:'isi',k:'l'+skr().toString(36)+acak(),v:{id:o.id,h:m.isi.h,t:m.t,d:posisi(o)}}]});
    m.simpan=false;if(!S)return;
    const g=!r?'Tidak tersambung, jadi belum tersimpan. Tulisanmu masih ada di sini.':!r.ok?r.error||'Belum tersimpan.':r.hasil?.[0]?.error||'';
    if(g){m.galat=g;m.basi=/baru saja diubah/.test(g);if(M===m)gambarDlg();else kabar(g,0,1);return}
    delete TULISAN[m.k];if(M===m){M=null;gambarDlg()}
    kabar('Isi kartu tersimpan di Trello');D.rev='';sinkron();
  },
  kabarDari(v){M.d.s=M.d.s===v?'':v;gambarDlg();$('dlg').querySelector(`[data-a=kabarDari][data-v="${v}"]`).focus()},
  simpanLog(){
    const o=cariOrder(M.k),f=M.d,x=f.x.trim(),k='l'+skr().toString(36)+acak();
    if(!x){M.galat='Isi dulu sudah apa.';gambarDlg();$('f-sudah').focus();return}
    delete DRAF[M.k];M=null;
    const v={id:o.id,d:f.d,k:f.k,s:f.s,x,h:o.st};
    if(f.l)ubah(`${o.n||o.id} pindah ke ${namaList(f.l)}`,[{j:'log',k,v:{...v,l:f.l}}],1,1);
    else ubah(`Logbook ${o.n||o.id} tersimpan`,[{j:'log',k,v}],[{j:'logHapus',k}]);
  },
  hapusLog(k){const o=cariOrder(M.k),l=o.log.find(x=>x.id===k);if(!l)return;
    ubah('Catatan dihapus',[{j:'logHapus',k}],[{j:'logHapus',k,v:false,salinan:{order:o.id,log:salin(l)}}],1)},
  akun(){M={j:'akun'};gambarDlg()},
  keluar(){if(ANTRE.length&&!M.yakin){M.yakin=1;return gambarDlg()}keluarkan()},
  async pasang(){const p=PASANG;PASANG=null;if(p){p.prompt();await p.userChoice.catch(()=>{})}gambarDlg()},
  baru(){const h=V.hari<kini()?kini():V.hari;M={j:'tugas',d:{untuk:V.orang||(S.saya==='hub'?'ucil':'dimas'),n:'',ket:'',t:'sekali',tgl:h,hari:[dow(h)],mulai:h,tb:tgl(h).getDate()}};gambarDlg();$('f-nama').focus()},
  ubah(id){simpanCatat();const t=cari(id),p=polaKini(t),n=kini();M={j:'tugas',id,d:{untuk:untuk(t),n:t.n,ket:t.ket||'',t:p.t,tgl:p.t==='sekali'?p.tgl:n,hari:p.hari||[dow(n)],mulai:p.mulai||n,tb:p.t==='bulan'?p.tgl:tgl(n).getDate()}};gambarDlg()},
  pilihHari(v){const h=M.d.hari,i=+v;M.d.hari=h.includes(i)?h.filter(x=>x!==i):[...h,i];gambarDlg()},
  simpanTugas(){
    const f=M.d,nama=f.n.trim(),tb=+f.tb;
    M.galat=!nama?'Nama tugasnya belum diisi.':f.t==='minggu'&&!f.hari.length?'Pilih minimal satu hari.':f.t==='bulan'&&!(Number.isInteger(tb)&&tb>=1&&tb<=31)?'Tanggalnya antara 1 dan 31.':(f.t==='sekali'&&!f.tgl)||(f.t==='dua'&&!f.mulai)?'Tanggalnya belum dipilih.':'';
    if(M.galat)return gambarDlg();
    const pola={sekali:{t:'sekali',tgl:f.tgl},harian:{t:'harian'},minggu:{t:'minggu',hari:[...f.hari].sort()},dua:{t:'dua',mulai:f.mulai},bulan:{t:'bulan',tgl:tb}}[f.t];
    const id=M.id,k=id||'t'+skr().toString(36)+acak().slice(0,4),lama=id&&cari(id);
    M=null;
    ubah(id?'Tugas diperbarui':f.untuk===S.saya?`${nama} ditambahkan`:`${nama} diberikan ke ${nm(f.untuk)}`,[{j:'tugas',k,v:{n:nama,ket:f.ket.trim(),pola,untuk:f.untuk}}],
      [id?{j:'tugas',k,v:{untuk:untuk(lama),n:lama.n,ket:lama.ket||'',pola:polaKini(lama)}}:{j:'henti',k}]);
  },
  hapus(){if(!M.yakin){M.yakin=1;return gambarDlg()}const k=M.id,salinan=salin(cari(k));M=null;ubah('Tugas dihentikan',[{j:'henti',k}],[{j:'lanjut',k,salinan}])},
  salin(){const r=hitung(),[y,m]=V.bln.split('-').map(Number);
    tempel([`*Rekap TDL ${V.orang?nm(V.orang):'Revolt'}, ${BLN[m-1]} ${y}*`,`Selesai ${r.ok} dari ${r.semua.length} tugas`,...(r.orang.length>1?r.orang.map(x=>`${nm(x.o)}: ${x.ok}/${x.n}${x.telat?`, ${x.telat} terlambat`:''}`):[]),'',...r.per.map(x=>`${x.t.n}${r.orang.length>1?` (${nm(untuk(x.t))})`:''}: ${x.ok}/${x.a.length} (${x.ket})`)].join('\n'),'Rekap tersalin, tinggal tempel di WhatsApp')},
  salinAlamat(){tempel(location.origin+location.pathname,'Alamat tersalin')},
  tutup(){simpanCatat();M=null;gambarDlg()},
  batal(){const f=batal;batal=null;$('roti').innerHTML='';f?.()}
};
function tempel(t,ok){
  const gagal=()=>kabar('Browser menolak menyalin');
  try{navigator.clipboard.writeText(t).then(()=>kabar(ok),gagal)}catch{gagal()}
}

async function masuk(pin){
  if(SEDANG_MASUK)return;
  if(!/^[0-9]{6}$/.test(pin)){GALAT_MASUK='PIN-nya 6 angka.';gambar();$('f-pin').focus();return}
  SEDANG_MASUK=true;GALAT_MASUK='';gambar();
  const r=await api({a:'masuk',pin});
  SEDANG_MASUK=false;
  if(r?.ok&&r.t){TOKEN=r.t;gudang.tulis('masuk',TOKEN);SESI++;V={tab:'hari',hari:kini(),bln:kini().slice(0,7)};gambar();sinkron();return}
  GALAT_MASUK=r?r.error:'Tidak tersambung. Cek internetnya, lalu coba lagi.';gambar();$('f-pin').focus();
}
async function pasangPin(o,masukan){
  const pin=masukan.value;PIN_INFO[o]={t:'Menyimpan…'};
  const tombol=masukan.form.querySelector('button');tombol.disabled=true;
  const r=await api({a:'pin',orang:o,pin});
  PIN_INFO[o]=r?.ok?{t:'PIN tersimpan.'}:{t:r?r.error:'Tidak tersambung, belum tersimpan.',galat:1};
  if(r?.ok&&D?.pin){D.pin[o]=true;D.rev='';susun()}
  if(V.tab==='pin'&&S){document.activeElement?.blur();gambar()}
}

document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-a]');
  if(b)AKSI[b.dataset.a](b.dataset.v);
  else if(ev.target===$('dlg'))AKSI.tutup();
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();
  if(ev.target.id==='f-masuk')masuk($('f-pin').value);
  else if(ev.target.dataset.pin)pasangPin(ev.target.dataset.pin,ev.target.querySelector('input'));
});
$('app').addEventListener('input',ev=>{if(ev.target.id==='cari-stok'){V.cari=ev.target.value;isiStok()}if(ev.target.id==='f-pin'&&ev.target.value.length===6)masuk(ev.target.value)});
/* Kabar tutupnya bisa datang terlambat, sesudah jendela berikutnya terbuka. */
$('dlg').addEventListener('close',()=>{if(M&&!$('dlg').open){simpanCatat();M=null}});
$('dlg').addEventListener('input',ev=>{
  const i=ev.target;
  if(i.id==='f-cat')M.cat=i.value;
  else if(i.dataset.q){M.d.n[i.dataset.q]=i.value;$('t-stok').textContent=tombolStok()}
  else if(i.dataset.dl)M.dl[i.dataset.dl]=i.value;
  else if(i.dataset.kt){M.t[i.dataset.kt]=i.value;i.rows=barisIsi(i.value);TULISAN[M.k]={h:M.isi.h,t:M.t}}
  else if(i.dataset.f)M.d[i.dataset.f]=i.value;
});
$('dlg').addEventListener('change',async ev=>{
  const i=ev.target;
  /* Step di hub ikut step yang dipilih, kecuali kartunya sengaja dibiarkan. */
  if(i.id==='f-ke'){const o=cariOrder(M.k);M.d.l=i.value===o.st?'':tujuan(o,i.value)[0]||''}
  if(['f-ke','f-list'].includes(i.id)){gambarDlg();$(i.id).focus()}
  if(i.id==='f-pola'||i.id==='f-mulai'&&i.value){gambarDlg();$(i.id).focus()}
  if(i.id==='f-cat')simpanCatat();
  if(i.id==='f-geser'&&i.value){const k=M.k,ke=i.value,o=satu(k);if(ke===o.h)return;
    if(ke<kini()||Math.abs(selisih(ke,o.asal))>60){kabar('Paling jauh 60 hari dari jadwalnya');i.value=o.h;return}
    simpanCatat();ubah(`Digeser ke ${panjang(ke)}`,[{j:'geser',k,v:ke}],[{j:'geser',k,v:o.h}])}
  if(i.id==='f-foto'&&i.files[0]){const k=M.k;simpanCatat();try{
    const g=await createImageBitmap(i.files[0]),s=Math.min(1,1000/Math.max(g.width,g.height)),c=document.createElement('canvas');
    c.width=Math.round(g.width*s);c.height=Math.round(g.height*s);c.getContext('2d').drawImage(g,0,0,c.width,c.height);
    ubah('Foto terpasang',[{j:'foto',k,v:c.toDataURL('image/jpeg',.7)}])}catch{kabar('Foto itu tidak bisa dibaca')}}
});

let hariBuka=kini();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){simpanCatat();if(ANTRE.length)sinkron();return}
  if(S&&kini()!==hariBuka){hariBuka=kini();AKSI.kini()}
  PUTUS=0;sinkron();
});
addEventListener('online',()=>{PUTUS=0;sinkron()});
addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();PASANG=ev});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

if(adaKunci()){const d=gudang.baca('data');if(d?.tugas&&d.isian){D=d;DS=gudang.baca('stok');if(!Array.isArray(DS?.item))DS=null;ANTRE=gudang.baca('antre-'+D.saya)||[];susun()}}
gambar();
sinkron();
}
