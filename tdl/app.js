/* TDL Revolt. Servernya Tdl.gs di Apps Script hub, datanya di spreadsheet hub.

   D     = data terakhir dari server
   ANTRE = perubahan yang belum sampai ke server, tersimpan di HP
   S     = D ditambah ANTRE; ini yang digambar

   Jadi centang langsung terlihat, dan tetap terkirim walau sinyalnya hilang. */
'use strict';
{
const API='https://script.google.com/macros/s/AKfycbytT2sBQnWArb78bUDAGW1yHn1iW5yXGlTw_nZ6fSt6ak54OUOIUcJ2ZgoR6n4z3KKP/exec';
const P='tdl-';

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
const bolehIsi=t=>S.saya===untuk(t);                                         // yang lain mengingatkan
const bolehCatat=()=>S.saya!=='hub';                                         // order, inquiry, toko, konten: Dimas dan Ucil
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
/* Pengingat selesai kalau sudah dibaca, tugasnya dicentang, atau yang diingatkan diupdate sesudah itu. */
const ingatan=(r,k)=>(S.ingat||[]).filter(i=>i.r===r&&i.k===k);
function tunggu(i){
  if(i.baca)return false;
  if(i.r==='k'){const k=cariKonten(i.k);return !!k&&k.status!=='Terposting'&&!(k.o===i.u&&k.w>=i.tgl+' '+i.jam)}
  if(i.r==='s'){const d=cariSetor(i.k);return !!d&&(i.u===PEMILIH?perluPilih(d):belumPosS(d).length>0)}
  if(i.r==='q'){const q=cariInq(i.k);return !!q&&inqAktif(q)&&!(q.o===i.u&&q.w>=i.tgl+' '+i.jam)}
  if(i.r==='w'){const p=cariPesanan(i.k);return !!p&&pesananAktif(p)&&!(p.o===i.u&&p.w>=i.tgl+' '+i.jam)}
  if(i.r==='p')return !i.s;
  const w=i.tgl+i.jam,o=i.r==='o'?cariOrder(i.k):satu(i.k);
  return !!o&&(i.r==='o'?!o.log.some(l=>l.o===i.u&&l.tgl+l.jam>=w):!o.d.lewat&&!(o.d.s&&o.d.s+o.d.j>=w));
}
const waktuIngat=i=>`${i.tgl===kini()?'hari ini':pendek(i.tgl)} ${i.jam}`;
const perluLog=()=>order().filter(ditagih).sort((a,b)=>diam(b)-diam(a)||((a.due||'9')<(b.due||'9')?-1:1));

/* ── konten Instagram (kembarannya di TdlKonten.gs) ──
   Yang ada di sini dari awal bulan lalu sampai akhir dua bulan ke depan. */
const KJENIS=['Story foto','Story video','Reels','Carousel','Single photo'],KSTATUS=['Ide','Produksi','Siap posting','Terposting'];
const KISI=['tgl','jam','jenis','status','ide','caption','link'];
const kontenBatas=()=>{const [y,m]=kini().split('-').map(Number);return [iso(new Date(y,m-2,1)),iso(new Date(y,m+2,0))]};
const konten=()=>(S.konten||[]).filter(k=>k.id);
const cariKonten=id=>konten().find(k=>k.id===id);
const kontenLewat=k=>k.status!=='Terposting'&&k.tgl<kini();
const urutKonten=(a,b)=>a.tgl+(a.jam||'99')<b.tgl+(b.jam||'99')?-1:1;
const perluKonten=()=>konten().filter(k=>k.status!=='Terposting'&&k.tgl<=kini()&&k.tgl>=plus(kini(),-14)).sort(urutKonten);
const LEBAR=matchMedia('(min-width:900px)');

/* ── setoran konten (kembarannya di TdlKonten.gs) ──
   Dimas menyetor foto dan video, Ucil memilih untuk story atau feed, lalu Dimas
   memposting yang dipilih. f.l = sudah dilihat Ucil, f.s / f.f = dipilih,
   f.ps / f.pf = kapan diposting. */
const PEMILIH='ucil',PEMOSTING='dimas',TUJUAN={s:'Story',f:'Feed'};
const setoran=()=>S.setoran||[];
const cariSetor=id=>setoran().find(d=>d.id===id);
const pilihanS=d=>d.file.flatMap(f=>['s','f'].filter(t=>f[t]).map(t=>[f,t]));
const belumPosS=d=>pilihanS(d).filter(([f,t])=>!f['p'+t]);
const perluPilih=d=>d.file.some(f=>!f.l);
const giliranS=d=>perluPilih(d)?PEMILIH:belumPosS(d).length?PEMOSTING:'';
/* Yang menunggu orang ini. Timo melihat semua yang masih menunggu. */
const perluSetor=()=>setoran().filter(d=>S.saya===PEMILIH?perluPilih(d):S.saya===PEMOSTING?belumPosS(d).length:giliranS(d)).sort(urutSetor);
const urutSetor=(a,b)=>a.tgl+a.jam<b.tgl+b.jam?1:-1;

/* ── inquiry (kembarannya di TdlInquiry.gs) ──
   Daftarnya ikut D. Kontak, HPP, dan briefnya baru diambil waktu dibuka, cuma ada
   selama app-nya terbuka, dan tidak pernah ditulis ke memori HP. */
const RADJA='Radja Leather',VENDOR=[RADJA,'CV Harmonis'],ISTATUS={New:'Baru',Dihubungi:'Dihubungi',Ditolak:'Ditolak',Batal:'Batal','Jadi Order':'Jadi order'};
const inquiry=()=>S.inquiry||[];
const cariInq=id=>inquiry().find(q=>q.id===id);
const inqAktif=q=>!['Jadi Order','Ditolak','Batal'].includes(q.st);
const tahapInq=q=>q.st==='Jadi Order'?3:q.h?2:q.r||q.v!==RADJA?1:0;
const inqBaru=()=>inquiry().filter(q=>q.st==='New').sort(urutInq);
const urutInq=(a,b)=>(b.tgl+b.id)<(a.tgl+a.id)?-1:1;

/* ── keadaan ── */
let D=null,S=null,ANTRE=[],TOKEN=gudang.baca('masuk');
let V={tab:'hari',hari:kini(),bln:kini().slice(0,7)},M=null,batal=null,wRoti,GALAT_MASUK='',SEDANG_MASUK=false;
let DS=null,wStok=0,vStok=0;                      // stok dari server, kapan terakhir diambil, dan urutan perubahannya
let AK=null,wAks=0,GALAT_AKS='';                       // aksesoris dan tautan yang sudah dikirim
let TK=null,wToko=0,vToko=0,GALAT_TOKO='';           // isi web toko, caranya sama dengan stok
let KIRIM=0;                                      // permintaan yang belum dijawab server
let SIBUK=false,LAGI=false,PUTUS=0,wSinkron,SESI=0,SAMPAI='',PASANG=null;
let KT=null,wKerja=0;                                 // order yang baru dikirim
let UG=null,wUang=0,vUang=0,GALAT_UANG='';           // uang order, cuma di memori app
const TERKIRIM=new Set(),FOTO=new Map(),DRAF={},JEJAK={},GERAK={},TULISAN={},KDRAF={},QDRAF={},TDRAF={},UDRAF={},LDRAF={},KJ={},VD={},FOTOK=new Map();
let CHIP=null;                                     // pilihan isi cepat brief, diatur di Setelan
const ST={};let vSt=0;                              // setelan per bagian, dan urutan perubahannya
const adaKunci=()=>!!TOKEN;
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
    if(!t){t={id:x.k,mulai:n,oleh:saya,versi:[]};if(x.v.r)t.r=x.v.r;S.tugas.push(t)}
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
  if(x.j==='pesanan'){
    const p=cariPesanan(x.k);
    if(p&&p.st===x.v.dari)Object.assign(p,{st:x.v.st,o:saya,w:`${fTgl.format(x.w)} ${fJam.format(x.w).replace(':','.')}`});
    return;
  }
  if(x.j==='konten'||x.j==='kontenHapus'){
    const a=S.konten||(S.konten=[]),i=a.findIndex(k=>k.id===x.k);
    if(x.j==='kontenHapus'){if(i>=0)a.splice(i,1);return}
    const {b,...v}=x.v;Object.assign(v,{o:saya,w:`${fTgl.format(x.w)} ${fJam.format(x.w).replace(':','.')}`});
    if(i>=0)Object.assign(a[i],v);else if(b)a.push({id:x.k,...v});
    return;
  }
  if(/^setor/.test(x.j)){
    const d=cariSetor(x.k),v=x.v,w=`${fTgl.format(x.w)} ${fJam.format(x.w).replace(':','.')}`;if(!d)return;
    if(x.j==='setorPilih'){
      for(const f of d.file){const z=v.p[f.i];if(!z)continue;f.l=1;
        for(const t of ['s','f'])if(z[t])f[t]=1;else if(!f['p'+t])delete f[t];
        if(z.x&&(f.s||f.f))f.x=z.x;else delete f.x}
      d.c=v.c;d.pl=w;return}
    const f=d.file.find(f=>f.i===v.i);if(!f)return;
    if(x.j==='setorPos'){if(v.ya===false)delete f['p'+v.t];else f['p'+v.t]||=w}
    else{d.file=d.file.filter(z=>z!==f);if(!d.file.length)S.setoran=S.setoran.filter(z=>z!==d)}
    return;
  }
  if(x.j==='ingat'||x.j==='ingatBaca'){
    const a=S.ingat||(S.ingat=[]),i=a.find(i=>i.id===x.k),w=fTgl.format(x.w),j=fJam.format(x.w).replace(':','.');
    if(x.j==='ingatBaca'){if(i)i.baca=x.v===false?'':`${w} ${j}`}
    else if(!i)a.push({...x.v,id:x.k,o:saya,tgl:w,jam:j,baca:''});
    return;
  }
  if(/^(bahas|nilai)/.test(x.j)){
    const a=S.rapat||(S.rapat=[]),v=x.v,b=x.j==='nilai'?a.find(b=>b.e===v.e&&b.m===v.m):a.find(b=>b.id===x.k);
    if(x.j==='nilai'){if(b)Object.assign(b,{x:v.x,o:saya});else a.push({id:'e'+v.m+v.e,m:v.m,e:v.e,x:v.x,o:saya})}
    else if(x.j==='bahas'){if(b)b.j=v.j;else if(!v.a||!a.some(b=>b.a===v.a&&b.m===v.m))a.push({id:x.k,m:v.m,j:v.j,a:v.a||'',o:saya,h:{},tl:[]})}
    else if(x.j==='bahasHapus'){if(v?.b){if(!b)a.push(salin(x.salinan))}else S.rapat=a.filter(b=>b.id!==x.k)}
    else if(b){if(v.x||v.l)b.h[v.m]={x:v.x,...(v.l?{l:1}:{}),o:saya};else delete b.h[v.m]}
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
async function api(p,batas=6e4){
  const nulis=p.a!=='muat';if(nulis)KIRIM++;
  const b=new URLSearchParams({action:'tdl',payload:JSON.stringify(TOKEN?{...p,t:TOKEN}:p)});
  const c=new AbortController(),w=setTimeout(()=>c.abort(),batas);
  try{
    const r=JSON.parse(await (await fetch(API,{method:'POST',body:b,signal:c.signal})).text());
    if(r.ms){const s=r.ms-Date.now();beda=Math.abs(s)>12e4?s:0}
    return r;
  }catch{return null}finally{clearTimeout(w);if(nulis)KIRIM--}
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
      if(op.some(x=>!/^(bahas|nilai|ingat)/.test(x.j)))Object.values(RAPAT).forEach(x=>x.w=0);
      ANTRE=ANTRE.filter(x=>!op.some(y=>y.id===x.id));simpanAntre();
      if(op.some(x=>x.v?.l))Object.values(JEJAK).forEach(x=>x.w=0);
      const g=(r.hasil||[]).find(h=>h.error||h.info);if(g)kabar(g.error?'Tidak tersimpan. '+g.error:g.info,0,1);
    }
  }else if(r?.keluar){keluarkan('PIN sudah diganti atau sesinya habis. Masukkan PIN lagi.');return}
  else PUTUS=Math.min(PUTUS+1,5);
  if(D&&(berubah||pertama)){susun();segarkan()}
  else if(!D)gambar();
  if(D)tampilRilis(!pertama);
  if(putusTadi!==PUTUS||op.length)gambarAntre();
  if(V.tab==='stok'&&S)muatStok();
  if((TABTOKO.includes(V.tab)||M?.j==='produk')&&S)muatToko();
  if(V.tab==='katalog'&&V.kt==='aks'&&S)muatAks();
  if(V.tab==='uang'&&S)muatUang();
  if(V.tab==='order'&&S)muatKerja();
  if(V.tab==='vendor'&&S)muatVendor();
  if(V.tab==='setelan'&&S)muatSetelan(STAB[V.st]?V.st:'discord');
  if(V.tab==='rapat'&&S)muatRapat(rapatTampil());
  const lagi=LAGI;LAGI=false;
  const tunggu=PUTUS?[4,10,20,40,60][PUTUS-1]*1e3:ANTRE.length?Math.max(150,(ANTRE[0].tahan||0)-skr()+50):lagi?150:6e4;
  wSinkron=setTimeout(()=>{if(!document.hidden||ANTRE.length)sinkron()},tunggu);
}
function keluarkan(pesan){
  SESI++;clearTimeout(wSinkron);clearTimeout(wRoti);$('roti').innerHTML='';
  TOKEN=null;gudang.tulis('masuk',null);
  gudang.tulis('data',null);gudang.tulis('stok',null);gudang.tulis('rapat',null);gudang.tulis('toko',null);DS=TK=UG=KT=AK=UNGGAH=null;wStok=wToko=wUang=wKerja=wAks=0;FOTOK.clear();LEMBAR.lupa();PRATINJAU.clear();
  D=S=M=null;RILIS_CEK=false;ANTRE=[];FOTO.clear();[DRAF,JEJAK,GERAK,TULISAN,KDRAF,QDRAF,TDRAF,UDRAF,LDRAF,KJ,VD,RAPAT,ST].forEach(x=>Object.keys(x).forEach(k=>delete x[k]));GALAT_MASUK=pesan||'';PUTUS=0;V.tab='hari';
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
    else if(balik===1||typeof balik==='string')return kabar(balik===1?'Sudah terlanjur terkirim. Ubah lagi dari ordernya':balik);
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
const bolehIngat=o=>!bolehIsi(o.t)&&!o.d.lewat&&!(o.d.s&&o.d.cek);
const ingatBaris=a=>{const i=ujung(a);return i?`<span class="ing">${i.u===S.saya?`Diingatkan ${e(nm(i.o))}`:`${e(nm(i.u))} diingatkan${i.o===S.saya?'':' '+e(nm(i.o))}`} ${waktuIngat(i)}${i.u===S.saya?'':i.baca?', sudah dibaca':tunggu(i)?', belum dibaca':''}</span>`:''};
const daftarIngat=a=>a.length?`<div class="lb">Pengingat<ul class="riw">${a.slice(-5).reverse().map(i=>`<li><div>${e(i.x||'Tanpa pesan')}<small>${e(nm(i.o))} ke ${e(nm(i.u))}, ${waktuIngat(i)}</small></div><span>${i.baca?'Sudah dibaca':tunggu(i)?'Belum dibaca':'Sudah dikerjakan'}</span></li>`).join('')}</ul></div>`:'';
const baris=(o,tanggal)=>`<li class="${kelas(o)}">
  ${tanggal?tglKotak(o.h)
 :!bolehIsi(o.t)?`<span class="cek mati" role="img" aria-label="${o.d.s?'Selesai':'Belum selesai'}">${centang}</span>`
  :`<button class="cek" data-a="centang" data-v="${e(o.k)}" aria-pressed="${!!o.d.s}" aria-label="${o.d.s?'Batalkan':'Tandai selesai'}: ${e(o.t.n)}">${centang}</button>`}
  <button class="buka" data-a="detail" data-v="${e(o.k)}"><b>${e(o.t.n)}</b>${o.t.ket&&!tanggal?`<span>${e(o.t.ket)}</span>`:''}${asalTugas(o.t)}${status(o)?`<span class="st">${e(status(o))}</span>`:''}${ingatBaris(ingatan('t',o.k))}</button>${!tanggal&&!o.d.s&&bolehIngat(o)?`<button class="tb" data-a="ingat" data-v="${e(o.k)}" aria-label="Ingatkan ${e(nm(untuk(o.t)))}: ${e(o.t.n)}">Ingatkan</button>`:''}</li>`;
const daftar=(a,kosong,tanggal)=>a.length?`<ul class="daftar">${a.map(o=>baris(o,tanggal)).join('')}</ul>`:`<p class="kosong">${kosong}</p>`;
/* Tombol utama tiap halaman cuma satu, dan tempatnya selalu di pita atas. */
const utamaBtn=(a,t)=>`<button class="tb putih" data-a="${a}">${t}</button>`;
const pitaJudul=(j,sub,...kanan)=>{const k=kanan.filter(Boolean).join('');return `<div class="judul"><div><h1>${j}</h1><p>${sub}</p></div>${k?`<div class="kanan">${k}</div>`:''}</div>`};
const bagianTugas=()=>`<div class="bagian" role="group" aria-label="Bagian Tugas">${[['kalender','Kalender'],['tugas','Rutin'],['rekap','Rekap']].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${V.tab===k}">${t}</button>`).join('')}</div>`;
const saringOrang=()=>{
  const a=orangTampak();if(a.length<2)return '';
  return `<div class="saring" role="group" aria-label="Tugas siapa">${['',...a].map(o=>`<button data-a="orang" data-v="${o}" aria-pressed="${(V.orang||'')===o}">${o?o===S.saya?'Tugasku':e(nm(o)):'Semua'}</button>`).join('')}</div>`;
};
const geserBtn=(a,t,pas,awal,akhir)=>`<div class="geser"><button data-a="${a}" data-v="-1" aria-label="${t} sebelumnya" ${awal?'disabled':''}>&#8249;</button><button data-a="${a}" data-v="0" ${pas?'disabled':''}>${t} ini</button><button data-a="${a}" data-v="1" aria-label="${t} berikutnya" ${akhir?'disabled':''}>&#8250;</button></div>`;
const terpasang=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;

const stOrder=(o,step)=>{
  const l=ujung(o.log),h=diam(o);
  return (step?`${posisi(o)}. `:'')+(l?`${h?`${h} hari lalu`:'Hari ini'} ${nm(l.o)}: ${l.x.length>90?l.x.slice(0,90).trim()+'…':l.x}`:'Belum ada catatan.');
};
const isiOrder=o=>[o.p,o.q&&`${o.q} pcs`].filter(Boolean).join(', ');
const dueOrder=o=>o.due?`Deadline ${pendek(o.due)}${o.due<kini()&&posisi(o)!=='Shipped'?`, lewat ${selisih(kini(),o.due)} hari`:''}`:'Deadline belum diisi';
const barisOrder=(o,step)=>`<li class="${o.due&&o.due<kini()&&posisi(o)!=='Shipped'?'telat':''}"><button class="buka" data-a="order" data-v="${e(o.id)}"><b>${e(o.n||o.id)}</b><span>${e(isiOrder(o))}</span><span class="st">${e(dueOrder(o))}</span><span class="cat">${e(stOrder(o,step))}</span>${ditagih(o)&&bolehCatat()&&!step?'<span class="perlu">Perlu diupdate</span>':''}${ingatBaris(ingatan('o',o.id))}</button>${ditagih(o)&&!bolehCatat()?`<button class="tb" data-a="ingatOrder" data-v="${e(o.id)}" aria-label="Ingatkan soal order ${e(o.n||o.id)}">Ingatkan</button>`:''}</li>`;

const tglKotak=s=>`<span class="tglbox"><small>${HARI[dow(s)].slice(0,3)}</small><b>${tgl(s).getDate()}</b><small>${BLN[tgl(s).getMonth()].slice(0,3)}</small></span>`;
const lagiDi=(n,menu)=>n>0?`<p class="lagi">${n} lagi di menu ${menu}.</p>`:'';
const batangKonten=s=>`<span class="rel empat" aria-hidden="true">${KSTATUS.map((_,i)=>`<i class="${i<=KSTATUS.indexOf(s)?'ya':''}"></i>`).join('')}</span>`;
const jamTeks=k=>k.jam?` jam ${k.jam.replace(':','.')}`:'';
const statusKonten=k=>`${k.status}${kontenLewat(k)?`, lewat ${selisih(kini(),k.tgl)} hari`:''}`;
const kelasKonten=k=>k.status==='Terposting'?'ok':kontenLewat(k)?'telat':'';
const barisKonten=k=>`<li class="${kelasKonten(k)}">${tglKotak(k.tgl)}<button class="buka" data-a="konten" data-v="${e(k.id)}"><b class="potong">${e(k.ide)}</b><span>${e(k.jenis)}${jamTeks(k)}</span><span class="st sk">${batangKonten(k.status)}${statusKonten(k)}</span>${ingatBaris(ingatan('k',k.id))}</button></li>`;

const waktuS=w=>`${w.slice(0,10)===kini()?'hari ini':pendek(w.slice(0,10))} ${w.slice(11)}`;
const namaSetor=d=>d.j||`Setoran ${panjang(d.tgl)}`;
const stSetor=d=>{
  const b=d.file.filter(f=>!f.l).length,n=pilihanS(d).length,p=belumPosS(d).length;
  return [b&&(d.pl?`${b} file baru belum dipilih`:`Menunggu ${S.saya===PEMILIH?'kamu':nm(PEMILIH)} memilih`),p&&(p===n?`${n} dipilih, belum diposting`:`${p} dari ${n} pilihan belum diposting`)].filter(Boolean).join('. ')||(n?`${n} pilihan sudah diposting`:'Tidak ada yang dipilih');
};
/* Nama filenya terlihat kalau gambarnya belum dibuat Drive. */
const petakS=(f,w=400,x='',kelas='')=>`<span class="ps${f.v?' vid':''}${kelas}"><span>${e(f.n)}</span><img src="${e(w<=400&&PRATINJAU.get(f.i)||mini(f.g,w))}" data-g="${e(f.g)}" data-i="${e(f.i)}" alt="" loading="lazy">${x}</span>`;
const barisSetor=d=>`<li class="${giliranS(d)?'':'ok'}">${petakS(d.file[0],200,'',' mini')}<button class="buka" data-a="setor" data-v="${e(d.id)}"><b class="potong">${e(namaSetor(d))}</b><span>${d.file.length} file dari ${d.o===S.saya?'kamu':e(nm(d.o))}, ${waktuS(d.tgl+' '+d.jam)}</span><span class="st">${e(stSetor(d))}</span>${ingatBaris(ingatan('s',d.id))}</button>${!bolehCatat()&&giliranS(d)?`<button class="tb" data-a="ingatSetor" data-v="${e(d.id)}" aria-label="Ingatkan soal ${e(namaSetor(d))}">Ingatkan</button>`:''}</li>`;
const bagianKonten=()=>{const n=S.setoran?perluSetor().length:0;
  return `<div class="bagian" role="group" aria-label="Bagian Konten">${[['konten','Jadwal'],['setoran','Setoran'+(n?` (${n})`:'')]].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${V.tab===k}">${t}</button>`).join('')}</div>`};

const isiInq=q=>[q.p,q.q&&(/^[0-9]+$/.test(q.q)?`${q.q} pcs`:q.q)].filter(Boolean).join(', ')||'Produknya belum diisi';
const umurInq=q=>{if(!q.tgl)return '';const n=selisih(kini(),q.tgl);return n<=0?'Masuk hari ini':n===1?'Masuk kemarin':n<60?`Masuk ${n} hari lalu`:`Masuk ${pendek(q.tgl)} ${q.tgl.slice(0,4)}`};
const stInq=q=>[umurInq(q),q.st==='New'?'belum dihubungi':q.st==='Dihubungi'?'sudah dihubungi':ISTATUS[q.st]?.toLowerCase()||q.st].filter(Boolean).join(', ');
const namaTahap=q=>[`Belum minta harga`,`Menunggu harga dari ${q.v}`,'Harga sudah masuk','Sudah jadi order'][tahapInq(q)];
const barisInq=(q,tahap)=>`<li class="${q.st==='Ditolak'||q.st==='Batal'?'lewat':''}"><button class="buka" data-a="inq" data-v="${e(q.id)}"><b>${e(q.n||q.id)}</b><span>${e(isiInq(q))}</span><span class="st">${e(stInq(q))}</span>${tahap?`<span class="cat">${e(namaTahap(q))}</span>`:''}${ingatBaris(ingatan('q',q.id))}</button>${q.st==='New'&&!bolehCatat()?`<button class="tb" data-a="ingatInq" data-v="${e(q.id)}" aria-label="Ingatkan soal inquiry ${e(q.n||q.id)}">Ingatkan</button>`:''}</li>`;
const bagianOrder=()=>{const n=S.inquiry?inquiry().filter(inqAktif).length:0;
  return `<div class="bagian" role="group" aria-label="Bagian Order">${[['order','Berjalan'],['inquiry','Inquiry'+(n?` (${n})`:'')],['uang','Uang'],['vendor','Vendor']].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${V.tab===k}">${t}</button>`).join('')}</div>`};
const QSARING={'':['Belum jadi order',inqAktif],jadi:['Jadi order',q=>q.st==='Jadi Order'],batal:['Batal',q=>q.st==='Ditolak'||q.st==='Batal']};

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
  const baca=!bolehCatat(),tampil=baca?[...a].sort((x,y)=>(y.q>0)-(x.q>0)):bisa;
  return `<div class="dl"><header><div><h2 id="dj">${e(p)}</h2><p>${hargaTeks(a)}. ${angka(jumlah(a))} pcs</p></div>${tutupBtn}</header>
    ${belum?`<p>${belum} varian belum dihitung. Angkanya masih dari AIS, ${pendek(DS.per)} ${DS.per.slice(0,4)}.</p>`:''}
    ${baca?'':`<div class="lb">Yang mau dicatat<div class="cip">${Object.entries(GERAK_NAMA).map(([k,t])=>`<button data-a="jenisStok" data-v="${k}" aria-pressed="${f.m===k}">${t}</button>`).join('')}</div>
      <small>${{jual:'Isi berapa yang terjual.',masuk:'Isi berapa yang baru datang.',hitung:'Isi jumlah yang benar-benar ada di toko. Kalau habis, isi 0.'}[f.m]}</small></div>`}
    ${tampil.length?`<ul class="vr${baca?' baca':''}">${tampil.map(b=>`<li><label for="q-${e(b.s)}"><b>${e(varian(b))}</b><span>${beda?`${b.h?rp(b.h):'Harga belum diisi'}. `:''}${b.t?`Dihitung ${pendek(b.t)} ${e(nm(b.o))}`:b.q?'Belum dihitung':'Habis'}</span></label><span class="ada ${b.q<0?'minus':''}">${angka(b.q)}</span>${baca?'':`<input id="q-${e(b.s)}" data-q="${e(b.s)}" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="${f.m==='hitung'?'Ada':'0'}" value="${e(f.n[b.s]??'')}">`}</li>`).join('')}</ul>`:'<p class="kosong">Semua variannya tercatat habis. Kalau barangnya ada, pilih Hitung ulang.</p>'}
    ${baca?'':`<label for="f-kets">Keterangan<input id="f-kets" data-f="x" maxlength="300" autocomplete="off" placeholder="Boleh dikosongkan" value="${e(f.x)}"></label>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanStok" id="t-stok">${tombolStok()}</button></div>`}
    <div class="lb">Perubahan terakhir${g.length?`<ul class="riw">${g.map(x=>`<li><div>${e(varian(x))}<small>${panjang(x.tgl)} ${e(x.jam)}, ${e(nm(x.o))}${x.x?`. ${e(x.x)}`:''}</small></div><span>${x.m==='hitung'?`Dihitung, ${angka(x.dari)} jadi ${angka(x.jadi)}`:`${x.m==='jual'?'Terjual':'Masuk'} ${x.b}, sisa ${angka(x.jadi)}`}</span></li>`).join('')}</ul>`:'<small>Belum ada.</small>'}</div></div>`;
}

/* ── toko web (kembarannya di TdlToko.gs) ──
   Pesanan ikut D dan ANTRE, jadi statusnya tetap tercatat tanpa sinyal. Katalog,
   promo, dan ongkir (TK) diambil sendiri seperti stok, dan menyimpannya langsung
   ke server: yang tertulis tersimpan memang sudah berlaku di web. */
const KEL={g:'Sarung tangan',t:'Tas',w:'Dompet',a:'Sabuk dan aksesori'},PSTATUS={jual:'Dijual',habis:'Habis',sembunyi:'Disembunyikan'},WSTATUS=['Baru','Dibayar','Dikirim','Batal'];
const TABTOKO=['katalog','promo','ongkir'];                                    // yang isinya dari TK
const pesanan=()=>S.pesanan||[];
const cariPesanan=id=>pesanan().find(p=>p.id===id);
const pesananAktif=p=>p.st==='Baru'||p.st==='Dibayar';
const pesananBaru=()=>pesanan().filter(p=>p.st==='Baru');
const cariProduk=id=>TK?.produk.find(p=>p.id===id);
const digit=s=>+String(s).replace(/\D/g,'')||0;
const ribu=n=>n?angka(n):'';
const tglT=s=>pendek(s)+(s.slice(0,4)===kini().slice(0,4)?'':' '+s.slice(0,4));
const pilihan=(o,v)=>Object.entries(o).map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('');
/* Foto yang baru diunggah belum tentu langsung bisa diambil dari Drive. */
const PRATINJAU=new Map();
const urlProduk=(f,w=200)=>PRATINJAU.get(f)||(f.startsWith('d:')?`https://drive.google.com/thumbnail?id=${encodeURIComponent(f.slice(2))}&sz=w${w}`:`../toko/aset/produk/${f}.webp`);
const fotoAwal=p=>(p.warna[p.awal]||{}).f||(p.warna.find(w=>w.f)||{}).f||'';
/* Harga promo hari ini, 0 kalau tidak ada. Sama dengan tokoPromo_ di Toko.gs. */
function promoP(p){
  const n=kini();if(!p.dj||!p.dv||p.dari&&n<p.dari||p.sampai&&n>p.sampai)return 0;
  const h=p.dj==='%'?Math.round(p.harga*(100-p.dv)/100):p.dv;return h>0&&h<p.harga?h:0;
}
const habisP=p=>p.st==='habis'||p.uk.length>0&&p.uk.every(u=>u.x);
function diskonT(p){
  if(!p.dj)return '';
  const n=kini(),t=p.dj==='%'?`Diskon ${p.dv}%`:`Harga promo ${rp(p.dv)}`,s=p.sampai?` sampai ${tglT(p.sampai)}`:'';
  return p.sampai&&n>p.sampai?`${t}, sudah lewat ${tglT(p.sampai)}`:p.dari&&n<p.dari?`${t}, mulai ${tglT(p.dari)}${s}`:t+s;
}
function diWeb(p){const h=promoP(p);return p.st==='sembunyi'?'Tidak tampil':rp(h||p.harga)+(habisP(p)?', tertulis Habis':h?`, hemat ${Math.max(1,Math.round((1-h/p.harga)*100))}%`:'')}
const keadaanV=v=>!v.aktif?'Mati':v.sampai&&kini()>v.sampai?'Sudah lewat':v.dari&&kini()<v.dari?`Mulai ${tglT(v.dari)}`:'Menyala';
const masaV=v=>v.dari||v.sampai?'Berlaku '+[v.dari&&'dari '+tglT(v.dari),v.sampai&&'sampai '+tglT(v.sampai)].filter(Boolean).join(' '):'Tanpa batas tanggal';
const kelV=k=>k.length?k.map(x=>KEL[x].toLowerCase()).join(', '):'semua produk';
const hariK=h=>h?`${h.replace('-',' sampai ')} hari`:'';
const dusP=d=>{const a=['d0','d1','d2'].map(k=>Math.round((parseFloat(String(d[k]).replace(',','.'))||0)*10)/10);return a.some(Boolean)?a:[]};

function pakaiToko(r){const {ok,...isi}=r;TK=isi;gudang.tulis('toko',TK)}
async function muatToko(){
  if(!adaKunci()||skr()-wToko<6e4)return;
  wToko=skr();const v=vToko,sesi=SESI,r=await api({a:'toko',rev:TK?.rev});
  if(sesi!==SESI||!S||v!==vToko)return;                      // sempat ada yang disimpan: jawabannya sudah lebih baru
  GALAT_TOKO=r?.ok?'':r?.error||'Belum tersambung, dicoba lagi sebentar lagi.';
  if(!r?.ok){wToko=skr()-5e4;setTimeout(()=>{if(TABTOKO.includes(V.tab)||M?.j==='produk')muatToko()},10500);if(!TK)segarkan();return}
  if(!r.sama){pakaiToko(r);segarkan()}
}
/* Isian yang belum disimpan dititipkan per jendela, seperti di konten dan inquiry. */
const JTOKO=['produk','produkBaru','custom','customBaru','aksBaru','voucher','massal','umum','kota','stPanggil','stChip'];
const kunciT=m=>[m.j,m.k||'baru',m.form||''].join('|');
function bukaT(j,k,d,lain){
  simpanDraf();
  const m={j,k,...lain},q=TDRAF[kunciT(m)];
  M=q?{...m,d:q.d,asli:q.asli,rv:q.rv,u:q.u,kotor:true,draf:true}:{...m,d:salin(d),asli:salin(d)};
  gambarDlg();$('dlg').scrollTop=0;
}
async function kirimToko(p,teks,lanjut){
  const m=M;if(m.simpan||m.unggah)return;
  m.simpan=1;m.galat='';m.basi=0;gambarDlg();
  const r=await api({a:'tokoTulis',...p});
  m.simpan=0;if(!S)return;
  if(!r?.ok){
    m.galat=r?r.error||'Belum tersimpan.':'Tidak tersambung, jadi belum pasti tersimpan. Tekan lagi, tidak akan dobel.';m.basi=r?.basi;m.yakin=0;
    if(M===m)gambarDlg();else kabar(m.galat,0,1);
    return;
  }
  delete TDRAF[kunciT(m)];m.kotor=false;if(p.a==='setelanTulis')pakaiSt(r);else if(p.a==='aksTulis'){AK=r;wAks=skr()}else{vToko++;wToko=skr();pakaiToko(r)}
  // Dari jendelanya sendiri: halamannya pasti tidak sedang diketik, walau kotak cari masih terpilih.
  if(M===m){M=typeof lanjut==='function'?lanjut(r):lanjut||null;gambarDlg();if(M&&m.form)$('dlg').scrollTop=0;gambar()}else segarkan();
  kabar(teks);
  if((S.ingat||[]).some(i=>i.r==='p'&&i.u===S.saya&&tunggu(i))){D.rev='';sinkron()}
}
async function unggahFoto(berkas,ke){
  let data;try{data=await kecilkan(berkas,ke?1600:1200,.87,'#E8EAE9')}catch{throw Error('Fotonya tidak bisa dibaca. Coba JPG atau PNG.')}
  const r=await api({a:'tokoTulis',j:'foto',data,...ke});
  if(!r?.ok)throw Error(r?.error||'Tidak tersambung, fotonya belum terunggah.');
  PRATINJAU.set(r.f,data);return r.f;
}
async function pasangFoto(berkas,simpan,ke){
  const m=M;m.unggah=(m.unggah||0)+1;m.galat='';gambarDlg();
  for(const b of berkas)try{simpan(m,await unggahFoto(b,ke));m.kotor=true}catch(x){m.galat=x.message}
  m.unggah--;if(M===m)gambarDlg();else if(S&&m.kotor)TDRAF[kunciT(m)]={d:m.d,asli:m.asli,rv:m.rv,u:m.u};
}
const riwayatToko=(b,k)=>{const a=(TK.log||[]).filter(l=>l.b===b&&l.k.split(b==='produk'?' ':'\n').includes(k)).slice(0,5);
  return a.length?`<div class="lb">Perubahan terakhir<ul class="riw">${a.map(l=>`<li><div>${e(l.x)}<small>${e(nm(l.o))}, ${tglT(l.tgl)} ${e(l.jam)}</small></div></li>`).join('')}</ul></div>`:''};

const bagianToko=()=>{const n=pesanan().filter(pesananAktif).length;
  return `<div class="bagian lima" role="group" aria-label="Bagian Toko">${[['stok','Stok'],['pesanan','Pesanan'+(n?` (${n})`:'')],['katalog','Katalog'],['promo','Promo'],['ongkir','Ongkir']].map(([k,t])=>`<button data-a="tab" data-v="${k}" aria-pressed="${V.tab===k}">${t}</button>`).join('')}</div>`};
const totalW=p=>p.t==='Rp 0'?'Dihitung nanti':p.t;
const stPesanan=p=>[umurInq(p),{Baru:'belum dibayar',Dibayar:'belum dikirim',Dikirim:'sudah dikirim',Batal:'batal'}[p.st]].filter(Boolean).join(', ');
const barisPesanan=p=>`<li class="${p.st==='Batal'?'lewat':''}"><button class="buka" data-a="pesanan" data-v="${e(p.id)}"><b>${e(p.id)}</b><span class="potong">${e(p.x)}</span><span class="hg">${e(totalW(p))}</span><span class="st">${e(stPesanan(p))}</span>${ingatBaris(ingatan('w',p.id))}</button>${pesananAktif(p)&&!bolehCatat()?`<button class="tb" data-a="ingatPesanan" data-v="${e(p.id)}" aria-label="Ingatkan soal pesanan ${e(p.id)}">Ingatkan</button>`:''}</li>`;
const PSARING={'':['Berjalan',pesananAktif],kirim:['Dikirim',p=>p.st==='Dikirim'],batal:['Batal',p=>p.st==='Batal']};
const kotakCari=(id,t,v)=>`<input id="${id}" class="cari" type="search" aria-label="${t}" placeholder="${t}" autocomplete="off" value="${e(v||'')}">`;
function isiPesanan(){
  const w=$('hasil-pesanan');if(!w)return;
  const c=(V.cp||'').toUpperCase().replace(/\s+/g,''),f=PSARING[V.pf||'']?V.pf||'':'',a=pesanan().filter(p=>c?p.id.includes(c):PSARING[f][1](p));
  const per=(c?[['Hasil pencarian',a]]:f?[[PSARING[f][0],a]]:[['Belum dibayar',a.filter(p=>p.st==='Baru')],['Belum dikirim',a.filter(p=>p.st==='Dibayar')]]).filter(x=>x[1].length);
  w.innerHTML=per.length?`<div class="kolom k-order">${per.map(([j,b])=>`<section><div class="kep"><h2>${j} (${b.length})</h2></div><ul class="daftar">${b.map(barisPesanan).join('')}</ul></section>`).join('')}</div>`
    :`<p class="kosong">${c?'Nomor itu tidak ada di 90 hari terakhir.':f?'Tidak ada di 90 hari terakhir.':'Tidak ada pesanan yang menunggu.'}</p>`;
}
const gambarKecil=p=>{const f=fotoAwal(p);return f?`<img class="mini" src="${e(urlProduk(f))}" alt="" loading="lazy">`:'<span class="mini"></span>'};
const barisProduk=p=>{const h=promoP(p);return `<li class="${p.st==='sembunyi'?'lewat':''}">${gambarKecil(p)}<button class="buka" data-a="produk" data-v="${e(p.id)}"><b>${e(p.n)}</b><span class="hg">${h?`${rp(h)} <s>${rp(p.harga)}</s>`:rp(p.harga)}</span>${p.dj?`<span>${e(diskonT(p))}</span>`:''}${p.st==='sembunyi'||habisP(p)?`<span class="perlu">${p.st==='sembunyi'?'Disembunyikan':'Habis'}</span>`:''}${ingatBaris(ingatan('p',p.id))}</button></li>`};
/* Yang tidak bisa diubah tidak dibuat seperti tombol. */
const barisBuka=(a,v,isi)=>bolehCatat()?`<li><button class="buka" data-a="${a}" data-v="${e(v)}">${isi}</button></li>`:`<li><div class="buka">${isi}</div></li>`;
const barisVoucher=v=>barisBuka('voucher',v.kode,`<b>${e(v.kode)}</b><span class="hg">${keadaanV(v)}</span><span>Potong ${v.j==='%'?v.v+'%':rp(v.v)}${v.maks?`, paling banyak ${rp(v.maks)}`:''}, untuk ${kelV(v.k)}${v.min?`, belanja minimal ${rp(v.min)}`:''}.</span><span>${masaV(v)}. ${v.gabung?'Boleh untuk':'Tidak berlaku untuk'} produk yang sedang diskon.</span>${v.catatan?`<span class="cat">${e(v.catatan)}</span>`:''}`);
function isiKota(){
  const w=$('hasil-kota');if(!w||!TK)return;
  const c=(V.ck||'').trim().toLowerCase(),a=TK.ongkir.filter(o=>o.kota.toLowerCase().includes(c));
  w.innerHTML=a.length?`<ul class="daftar kota">${a.map(o=>barisBuka('kota',o.kota,`<b>${e(o.kota)}</b><span>${o.j?`JNE ${rp(o.j)} per kg${o.jh?`, ${hariK(o.jh)}`:''}`:'Tidak ada tarif JNE'}</span><span>${o.s||o.m||o.l?`Paxel ${[['S',o.s],['M',o.m],['L',o.l]].filter(x=>x[1]).map(([t,n])=>`${t} ${rp(n)}`).join(', ')}`:'Tidak ada tarif Paxel'}</span>`)).join('')}</ul>`
    :'<p class="kosong">Kota itu belum ada. Pembelinya dihitung lewat WhatsApp.</p>';
}

/* ── contoh custom dan aksesoris (kembarannya di TdlKatalog.gs) ──
   Contoh custom ikut TK. Fotonya: 's:016' foto pertama bawaan (besarnya detail/016-1),
   's:016-2' bawaan ke-2, 'd:<id>' di Drive; yang pertama jadi sampul. Aksesoris (AK) diambil sendiri. */
const KELC={tas:'Tas',dompet:'Dompet',gawai:'Gadget',jam:'Jam tangan',kunci:'Kunci',motor:'Motor dan sepeda',pakai:'Sabuk dan pakaian',lain:'Lainnya'},CSTATUS={tampil:'Tampil',sembunyi:'Disembunyikan'},CFOTO=20;
const KTAB={'':'Produk jadi',custom:'Contoh custom',aks:'Aksesoris'};
const cariCustom=id=>TK?.custom?.find(c=>c.id===id);
const urlCustom=(f,w=400)=>f[0]==='s'?`../toko/aset/${f.includes('-')?'detail/'+f.slice(2):w>800?`detail/${f.slice(2)}-1`:'custom/'+f.slice(2)}.webp`:urlProduk(f,w);
const bawaanC=c=>c.a||(+c.id<200?c.f:[]);                                          // server cuma mengirim a kalau sudah beda dari bawaan
const namaC=c=>c.n+(c.wi?', '+c.wi:'');
const katC=()=>{const o={};(TK.custom||[]).forEach(c=>{o[c.kat]=c.k});return o};
const pilihKat=v=>{const o=katC(),k=Object.keys(o).sort();return Object.entries(KELC).map(([g,t])=>[t,k.filter(x=>o[x]===g)]).filter(x=>x[1].length).map(([t,a])=>`<optgroup label="${t}">${a.map(x=>`<option value="${e(x)}" ${x===v?'selected':''}>${e(x)}</option>`).join('')}</optgroup>`).join('')+`<option value="+" ${v==='+'?'selected':''}>Kategori baru…</option>`};
const ubinC=(a,v,src,j,x,on)=>`<li><button data-a="${a}" data-v="${e(v)}" ${on===undefined?'':`aria-pressed="${!!on}"`}>${src?`<img src="${e(src)}" alt="" loading="lazy">`:'<span class="mini"></span>'}<b>${e(j)}</b>${x?`<span>${e(x)}</span>`:''}</button></li>`;
function isiCustom(){
  const w=$('hasil-custom');if(!w||!TK?.custom)return;
  const c=(V.cc||'').trim().toLowerCase(),k=V.ckel||'',a=TK.custom.filter(x=>(!k||(k==='-'?x.st!=='tampil':x.k===k&&x.st==='tampil'))&&(!c||`${x.n} ${x.wi} ${x.we} ${x.kat}`.toLowerCase().includes(c)));
  const per=[['Disembunyikan',a.filter(x=>x.st!=='tampil')],...Object.entries(KELC).map(([g,t])=>[t,a.filter(x=>x.k===g&&x.st==='tampil')])].filter(x=>x[1].length);
  w.innerHTML=per.map(([j,b])=>`<section><div class="kep"><h2>${j} (${b.length})</h2></div><ul class="galk">${b.map(x=>ubinC('custom',x.id,x.f[0]?urlCustom(x.f[0]):'',x.n,x.wi)).join('')}</ul></section>`).join('')||`<p class="kosong">${c?'Tidak ada yang cocok.':'Tidak ada di bagian ini.'}</p>`;
}
const isiKatalogCustom=()=>`<div class="stk"><div class="dua-c">${kotakCari('cari-custom','Cari contoh',V.cc)}<select id="kel-custom" class="cari" aria-label="Kelompok">${pilihan({'':'Semua',...KELC,...(TK.custom.some(c=>c.st!=='tampil')?{'-':'Disembunyikan'}:{})},V.ckel||'')}</select></div><div id="hasil-custom" class="tumpuk"></div></div>`;

/* Dilihat dulu, lalu diubah per bagian, sama seperti produk. */
function dlgCustom(c){
  const isiDia=bolehCatat(),baru=+c.id>=200,ubah=(form,t)=>isiDia?`<button class="taut" data-a="formCustom" data-v="${form}">${t}</button>`:'';
  return `<div class="dl">${kepalaT(e(c.n),`${e(c.wi?c.wi+'. ':'')}${e(c.kat)}${isiDia?'':`. ${CSTATUS[c.st]}`}`)}
    ${isiDia?`<div class="lb"><span role="status">Di web${M.simpan&&!M.yakin?'. Menyimpan…':''}</span><div class="cip">${Object.entries(CSTATUS).map(([k,t])=>`<button data-a="statusCustom" data-v="${k}" aria-pressed="${c.st===k}" ${M.simpan||k==='tampil'&&!c.f.length?'disabled':''}>${t}</button>`).join('')}</div>${c.st==='tampil'?'':`<small>${c.f.length?'Belum tampil di web. Pilih Tampil kalau sudah siap.':'Isi fotonya dulu supaya bisa tampil di web.'}</small>`}</div>`:''}
    ${galatInq()}
    <div class="lb"><div class="kiri-kanan"><span>Foto${c.f.length?` (${c.f.length})`:''}</span>${ubah('foto','Ubah foto')}</div>${c.f.length?`<ul class="ubin tiga">${c.f.map((f,i)=>`<li><a href="${e(urlCustom(f,1400))}" target="_blank" rel="noopener noreferrer"><img src="${e(urlCustom(f))}" alt="Foto ${i+1}" loading="lazy"></a>${i?'':'<span>Sampul</span>'}</li>`).join('')}</ul>`:'<small>Belum ada.</small>'}</div>
    <div class="lb"><div class="kiri-kanan"><span>Nama dan kategori</span>${ubah('nama','Ubah nama')}</div><ul class="riw dt">${dataT('Nama',e(c.n))}${dataT('Warna',e([...new Set([c.wi,c.we])].filter(Boolean).join(', '))||'<span>Belum diisi</span>')}${dataT('Kategori',e(c.kat))}${dataT('Kelompok di web',KELC[c.k])}</ul></div>
    ${isiDia&&baru?`<div class="aksi">${hapusT('Hapus contoh')}</div>`:''}${riwayatToko('custom',c.id)}</div>`;
}
const isianNamaC=()=>{const f=M.d;return `${teksT('f-cn','n','Nama',80,'Tampil sama di web Indonesia dan Inggris.','Bifold wallet')}<div class="dua">${teksT('f-cwi','wi','Warna',60,'','Hitam')}${teksT('f-cwe','we','Bahasa Inggris',60,'','Black')}</div>
    <label for="f-ckat">Kategori<select id="f-ckat" data-f="kat">${f.kat?'':'<option value="">Pilih kategorinya</option>'}${pilihKat(f.kat)}</select></label>
    ${f.kat==='+'?`<div class="dua">${teksT('f-ckb','kb','Nama kategori baru',40)}<label for="f-ck">Kelompok di web<select id="f-ck" data-f="k"><option value="">Pilih</option>${pilihan(KELC,f.k)}</select></label></div>`:''}`};
function dlgCustomForm(c){
  const f=M.d,batal=`<button class="tb tipis" data-a="${M.basi?'ambilCustom':'batalCustom'}" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button>`;
  if(M.form==='nama')return `<div class="dl">${kepalaT('Ubah nama',e(c.n))}${drafT()}${isianNamaC()}${kakiT('simpanCustom','Simpan',batal)}</div>`;
  const n=f.f.length,p=M.pil>=0&&M.pil<n?M.pil:-1,hilang=bawaanC(c).filter(x=>!f.f.includes(x)),t=(a,j,mati)=>`<button class="tb tipis" data-a="${a}" ${mati?'disabled':''}>${j}</button>`;
  return `<div class="dl">${kepalaT('Ubah foto',e(namaC(c)))}${drafT()}
    <small>${n?'Tekan fotonya untuk menggeser atau membuangnya. Foto pertama jadi sampul.':'Foto pertama jadi sampul.'} Paling banyak ${CFOTO}.</small>
    ${n?`<ul class="ubin tiga">${f.f.map((x,i)=>`<li><button data-a="pilihFotoC" data-v="${i}" aria-pressed="${i===p}" aria-label="Foto ${i+1}${i?'':', sampul'}"><img src="${e(urlCustom(x))}" alt=""></button>${i?'':'<span>Sampul</span>'}</li>`).join('')}</ul>`:''}
    ${p<0?'':`<div class="lb" id="f-calat">Foto ${p+1}<div class="aksi">${p?t('sampulC','Jadikan sampul'):''}${n>1?t('geserC1','Geser kiri',!p)+t('geserC2','Geser kanan',p===n-1):''}${t('buangC','Buang dari web')}</div></div>`}
    ${n<CFOTO?`<div class="foto"><input type="file" id="f-cfoto" accept="image/*" multiple ${M.unggah?'disabled':''}><label for="f-cfoto" class="tb tipis">Tambah foto</label></div>`:''}
    ${hilang.length&&n+hilang.length<=CFOTO?`<button class="taut" data-a="balikFotoC">Kembalikan ${hilang.length} foto bawaan</button>`:''}
    <small>Foto yang dibuang cuma hilang dari web. Berkasnya tetap ada di REVOLT HUB.</small>${kakiT('simpanCustom','Simpan',batal)}</div>`;
}
function geserFotoC(ke){const a=M.d.f,[x]=a.splice(M.pil,1);a.splice(ke,0,x);M.pil=ke;M.kotor=true;gambarDlg()}
function namaIsiC(d){                                         // isian nama jadi kiriman; yang kurang ditulis di M.galat
  const kb=d.kb.trim(),lama=Object.keys(katC()).some(x=>x.toLowerCase()===kb.toLowerCase()),baru=d.kat==='+';
  M.galat=!d.n.trim()?'Isi dulu namanya.':!d.kat?'Pilih dulu kategorinya.':baru&&!kb?'Isi dulu nama kategori barunya.':baru&&!lama&&!d.k?'Pilih dulu kategori barunya masuk kelompok apa di web.':'';
  return {n:d.n.trim(),wi:d.wi.trim(),we:d.we.trim(),kat:baru?kb:d.kat,k:baru?d.k:''};
}
const dlgCustomBaru=()=>`<div class="dl">${kepalaT('Tambah contoh custom','Fotonya diisi sesudah ini.')}${drafT()}${isianNamaC()}${kakiT('simpanCustomBaru','Lanjut ke foto')}</div>`;

/* ── aksesoris: tautan pilihan untuk satu customer ── */
const wktA=w=>waktuCek(w).replace(/, $/,'');
const cariA=s=>AK?.item.find(x=>x[0]===s);
const urlA=(x,w=400)=>x[8]?`https://drive.google.com/thumbnail?id=${encodeURIComponent(x[8])}&sz=w${w}`:'';
const ukurA=x=>x[6]&&x[7]?`± ${String(x[6]).replace('.',',')} x ${String(x[7]).replace('.',',')} mm`:'';
const kulitA=x=>x[2]==='Leather',rincA=x=>[x[4],x[5]&&x[5]!=='Single'?x[5]:''].filter(Boolean).join(', ');
const KATA={Leather:'Warna kulit',Buckle:'Buckle',Ring:'Ring','Hook & Clasp':'Hook dan clasp',Keychain:'Gantungan kunci'},namaKA=k=>KATA[k]||k;
const katA=()=>[...new Set(AK.item.map(x=>x[2]))];
async function muatAks(segar){
  if(!adaKunci()||!segar&&skr()-wAks<6e4)return;
  wAks=skr();const sesi=SESI,r=await api({a:'aks',rev:AK?.rev});
  if(sesi!==SESI||!S)return;
  GALAT_AKS=r?.ok?'':r?.error||'Belum tersambung, dicoba lagi sebentar lagi.';
  if(!r?.ok){wAks=skr()-5e4;setTimeout(()=>{if(V.tab==='katalog'&&V.kt==='aks')muatAks()},10500);if(!AK)segarkan();return}
  if(!r.sama){AK=r;segarkan()}
}
const barisTaut=x=>`<li><button class="buka" data-a="tautA" data-v="${e(x.k)}"><b>${e(x.n)}</b><span>${x.s.length} pilihan, dikirim ${e(wktA(x.w))}${x.o?` oleh ${e(x.o)}`:''}</span><span class="${x.b?'st':'perlu'}">${x.b?`Dibuka ${x.b} kali`:'Belum dibuka'}</span></button></li>`;
const saringA=(c,k)=>{c=(c||'').trim().toLowerCase();return AK.item.filter(x=>(!k||x[2]===k)&&(!c||x.slice(0,6).join(' ').toLowerCase().includes(c)))};
function isiAks(){
  const w=$('hasil-aks');if(!w||!AK)return;
  const a=saringA(V.ca,V.ka);
  w.innerHTML=katA().map(k=>[k,a.filter(x=>x[2]===k)]).filter(x=>x[1].length).map(([k,b])=>`<section><div class="kep"><h2>${e(namaKA(k))} (${b.length})</h2></div><ul class="galk">${b.map(x=>ubinC('aksesoris',x[0],urlA(x),x[1],rincA(x))).join('')}</ul></section>`).join('')||'<p class="kosong">Tidak ada yang cocok.</p>';
}
const pilihKA=v=>pilihan({'':'Semua',...Object.fromEntries(katA().map(k=>[e(k),e(namaKA(k))]))},e(v||''));
function isiKatalogAks(){
  const t=AK.kirim,n=V.semuaA?t.length:5;
  return `<div class="stk"><section><div class="kep"><h2>Tautan terkirim${t.length?` (${t.length})`:''}</h2></div>${t.length?`<ul class="daftar kota">${t.slice(0,n).map(barisTaut).join('')}</ul>${t.length>5?`<button class="taut" data-a="semuaA">${V.semuaA?'Tampilkan sedikit':`Tampilkan semua (${t.length})`}</button>`:''}`:`<p class="kosong">Belum ada. ${bolehCatat()?'Tekan Buat tautan untuk mengirim pilihan aksesoris ke customer.':''}</p>`}</section>
    <div class="dua-c">${kotakCari('cari-aks','Cari aksesoris',V.ca)}<select id="kat-aks" class="cari" aria-label="Kategori">${pilihKA(V.ka)}</select></div><div id="hasil-aks" class="tumpuk"></div></div>`;
}
const jenisA=s=>{const a=s.map(cariA).filter(Boolean),k=a.some(kulitA),h=a.some(x=>!kulitA(x));return k&&h?'hardware dan warna kulit':k?'warna kulit':'hardware'};
const alamatA=x=>AK.url+encodeURIComponent(x.k);
function dlgAks(){
  const x=AK.kirim.find(x=>x.k===M.k),isiDia=bolehCatat(),a=x.s.map(cariA).filter(Boolean),wa=`https://wa.me/?text=${encodeURIComponent(`Halo ${x.n}, ini pilihan ${jenisA(x.s)} dari Revolt Industry:\n${alamatA(x)}`)}`;
  return `<div class="dl">${kepalaT(e(x.n),`Dibuat ${e(wktA(x.w))}${x.o?` oleh ${e(x.o)}`:''}`)}
    ${isiDia?`<div class="aksi"><a class="tb utama" href="${e(wa)}" target="_blank" rel="noopener noreferrer">Kirim lewat WhatsApp</a><button class="tb tipis" data-a="salinA">Salin tautan</button></div>`:''}
    <ul class="riw dt">${dataT('Dibuka customer',x.b?`${x.b} kali${x.a?`<small>Terakhir ${e(wktA(x.a))}</small>`:''}`:'<span>Belum</span>')}${x.c?dataT('Catatan',e(x.c)):''}</ul>
    <div class="lb">Pilihan (${a.length})<ul class="ubin tiga">${a.map(y=>`<li>${y[8]?`<img src="${e(urlA(y))}" alt="" loading="lazy">`:'<span class="mini"></span>'}<span>${e(y[1])}, ${e(rincA(y))}</span></li>`).join('')}</ul></div>
    <a class="taut" href="${e(alamatA(x))}&amp;lihat=1" target="_blank" rel="noopener noreferrer">Lihat halaman yang dibuka customer</a>
    ${galatInq()}${isiDia?`<div class="aksi"><button class="tb tipis" data-a="hapusA" ${M.simpan?'disabled':''}>${M.yakin?'Yakin, hapus':'Hapus tautan'}</button></div>${M.yakin?'<small>Customer yang membukanya nanti melihat halaman kosong.</small>':''}`:''}</div>`;
}
function dlgAksIsi(){
  const x=cariA(M.k);
  return `<div class="dl">${kepalaT(e(x[1]),e(namaKA(x[2])))}${x[8]?`<img class="besar-a" src="${e(urlA(x,1200))}" alt="${e(x[1])}">`:''}
    <ul class="riw dt">${dataT('SKU',e(x[0]))}${x[3]?dataT('Bahan',e(x[3])):''}${dataT('Warna',e(x[4]))}${x[5]?dataT('Varian',e(x[5])):''}${ukurA(x)?dataT('Ukuran',`${ukurA(x)}<small>Diukur dari foto, jadi kira-kira.</small>`):''}</ul></div>`;
}
/* Pilihannya disimpan per SKU, jadi tidak hilang waktu pencariannya diganti. */
const gridA=()=>saringA(M.q,M.qk).map(x=>ubinC('pilihA',x[0],urlA(x),x[1],rincA(x),M.d.s.includes(x[0]))).join('')||'<li class="kosong">Tidak ada yang cocok.</li>';
const tombolA=()=>M.d.s.length?`Buat tautan (${M.d.s.length} pilihan)`:'Buat tautan';
function dlgAksBaru(){
  const nama=[...new Set([...(S.inquiry||[]),...(S.order||[])].map(x=>String(x.n||'').trim()).filter(Boolean))].sort();
  return `<div class="dl">${kepalaT('Buat tautan aksesoris','Pilih yang mau ditunjukkan ke customer.')}${drafT()}
    <label for="f-an">Nama customer<input id="f-an" data-f="n" list="dl-an" maxlength="80" autocomplete="off" value="${e(M.d.n)}"></label><datalist id="dl-an">${nama.map(n=>`<option value="${e(n)}">`).join('')}</datalist>
    ${teksT('f-ac','c','Catatan untuk customer',300,'','Boleh dikosongkan')}
    <div class="lb">Pilihan aksesoris<div class="dua"><input id="f-aq" type="search" aria-label="Cari aksesoris" placeholder="Cari" autocomplete="off" value="${e(M.q||'')}"><select id="f-ak" aria-label="Kategori">${pilihKA(M.qk)}</select></div></div>
    <ul class="ubin tiga" id="grid-a">${gridA()}</ul>
    <div class="lekat">${galatInq()}<button class="tb utama" id="t-a" data-a="simpanAks" ${M.simpan?'disabled':''}>${M.simpan?'Membuat…':tombolA()}</button></div></div>`;
}

/* ── setelan (kembarannya di TdlSetelan.gs) ──
   Cuma Timo dan Ucil, dibuka dari tombol nama. Tiap bagian diambil sendiri waktu
   dibuka: membaca keadaan Discord perlu beberapa detik. */
const STAB={discord:'Discord',chip:'Pilihan brief',cadangan:'Cadangan'};
const bolehSetelan=()=>S.saya==='hub'||S.saya==='ucil';
const PANGGIL={pricer:['Minta harga','Waktu inquiry baru perlu harga'],desainer:['Minta desain','Waktu masuk Design Request, ada revisi, atau ada desain baru'],tim:['Cek preview dan harga ulang','Waktu desain selesai, atau harganya perlu dihitung ulang'],prodCustom:['Jadwal produksi custom','Waktu brief siap, dan waktu deadline dekat'],prodMass:['Jadwal produksi massal','Waktu brief siap, dan waktu deadline dekat']};
const stIsi=b=>ST[b]?.r;
const namaPanggil=v=>v?stIsi('discord').pilihan.find(p=>p.v===v)?.n||'Sudah dihapus di Discord':'Tidak ada yang dipanggil';
const cariChip=(k,v)=>stIsi('chip')?.isi[k]?.find(x=>x.v===v);
const bagianChip=k=>stIsi('chip')?.bagian.find(b=>b.k===k);
const chipPilih=()=>bagianChip(V.chip)?V.chip:stIsi('chip').bagian[0].k;
const kataBahan=b=>b.t==='benang'?'Ukuran':'Bahan';
async function muatSetelan(b,segar){
  const ada=ST[b];if(!adaKunci()||ada&&skr()-ada.w<3e5&&!segar)return;
  ST[b]={...ada,w:skr()};const sesi=SESI,v=vSt,r=await api({a:'setelan',b});if(sesi!==SESI||!S||v!==vSt)return;
  ST[b]=r?.ok?{r,w:skr()}:{...ada,w:skr()-29e4,galat:r?.error||'Belum tersambung, dicoba lagi sebentar lagi.'};
  if(V.tab==='setelan'||M?.j==='stIngat')segarkan();
}
/* Jawaban sesudah menyimpan cuma memuat yang berubah, sisanya tetap yang tadi. */
function pakaiSt(r){
  const {ok,b,hasil,baru,gabung,...isi}=r;vSt++;ST[b]={r:{...ST[b]?.r,...isi},w:ST[b]?.r?ST[b].w:0};
  if(b==='chip')CHIP=null;                                  // isian cepat di brief ikut yang baru
}
const riwSt=r=>`<section><div class="kep"><h2>Perubahan terakhir</h2></div>${r.log.length?`<ul class="riw wk">${r.log.map(l=>`<li><div>${e(l.n)}<small>${e(l.x)}</small></div><span>${e(nm(l.o)||'Otomatis')}, ${tglT(l.tgl)} ${e(l.jam)}</span></li>`).join('')}</ul>`:'<p class="kosong">Belum ada yang diubah dari sini.</p>'}</section>`;
const barisSt=(a,v,j,x,st,telat)=>`<li${telat?' class="telat"':''}>${a?`<button class="buka" data-a="${a}" data-v="${e(v)}">`:'<div class="buka">'}<b>${j}</b>${x?`<span>${x}</span>`:''}${st?`<span class="st">${st}</span>`:''}${a?'</button>':'</div>'}</li>`;
const barisMasalah=a=>a.map(m=>barisSt('','',e(m.o||'Discord'),e(m.x))).join('');
function layarStDiscord(r){
  const t=r.terakhir,cek=[...r.kurang.map(n=>[n,'Kategori ini belum ada di Discord. Buat dulu dengan nama itu.']),...r.penuh.map(p=>[p.n,p.x])],n=cek.length+(t?.masalah.length||0);
  return `<div class="kolom">
    <div><section><div class="kep"><h2>Sinkron Trello ke Discord</h2></div><ul class="riw dt">
      ${dataT('Bot',r.siap?`Tersambung${r.server?`<small>${e(r.server)}</small>`:''}`:'<strong class="galat">Tidak tersambung</strong>')}
      ${dataT('Jalan sendiri',r.otomatis?'Tiap 15 menit':'<button class="taut" data-a="stOtomatis">Mati. Nyalakan</button>')}
      ${dataT('Terakhir jalan',t?`${t.tgl===kini()?'Hari ini':tglT(t.tgl)} ${e(t.jam)}<small>${t.n?`${t.n} channel berubah`:'Tidak ada yang berubah'}${t.desain?`, ${t.desain} desain baru`:''}</small>`:'Belum pernah')}</ul>
      ${r.siap?'':`<p class="galat" style="margin-top:12px">${e(r.error)}</p><p class="lagi">Cara membetulkannya ada di hub, tab Administrasi, bagian Discord.</p>`}</section>
    ${n?`<section><div class="kep"><h2>Perlu dicek (${n})</h2></div><ul class="daftar">${cek.map(([j,x])=>barisSt('','',e(j),e(x),'',1)).join('')}${t?barisMasalah(t.masalah):''}</ul></section>`:''}</div>
    <div><section><div class="kep"><h2>Siapa yang dipanggil</h2></div>${r.pilihan.length?`<ul class="daftar">${Object.entries(PANGGIL).map(([k,[j,x]])=>barisSt('stPanggil',k,j,x,e(namaPanggil(r.panggil[k])))).join('')}</ul>${r.catatan?`<p class="lagi">${e(r.catatan)}</p>`:''}`:`<p class="kosong">${e(r.catatan||'Muncul kalau bot sudah tersambung.')}</p>`}</section>
    <section><div class="kep"><h2>Pengingat</h2></div><ul class="daftar">${barisSt('stIngat','','Pengingat deadline','H-2 dan H-1 jam 9 pagi, ke channel ordernya',r.ingat?'Nyala':'Mati')}</ul></section></div></div>
    ${riwSt(r)}`;
}
function isiChip(){
  const w=$('hasil-chip'),r=stIsi('chip');if(!w||!r)return;
  const b=bagianChip(chipPilih()),a=r.isi[b.k]||[];
  w.innerHTML=`${b.k==='aksesoris'?`<p><button class="taut" data-a="stAmbil" ${V.stSibuk?'disabled':''}>${V.stSibuk?'Mengambil…':'Ambil dari katalog aksesoris'}</button></p>`:''}
    ${a.length?`<ul class="daftar">${a.map(x=>barisSt('stChip',b.k+'|'+x.v,e(x.v),b.t?[b.t!=='warna'&&x.bahan.length&&`${kataBahan(b)}: ${e(x.bahan.join(', '))}`,x.opsi.length&&`Warna: ${e(x.opsi.join(', '))}`].filter(Boolean).join('. ')||'Belum ada pilihan warna':'')).join('')}</ul>`:'<p class="kosong">Belum ada pilihan di bagian ini.</p>'}`;
}
const layarStChip=r=>`<div class="stk"><label class="lb" for="bag-chip">Bagian brief<select id="bag-chip" class="cari">${r.bagian.map(b=>`<option value="${e(b.k)}" ${b.k===chipPilih()?'selected':''}>${e(b.j)} (${(r.isi[b.k]||[]).length})</option>`).join('')}</select></label><div id="hasil-chip"></div></div>${riwSt(r)}`;
function layarStCadangan(r){
  const u=r.umur,umur=u<0?'Belum pernah':u<1?'Baru saja':u<48?`${u} jam lalu`:`${Math.floor(u/24)} hari lalu`;
  return `<div class="kolom k1"><section><div class="kep"><h2>Cadangan data</h2></div><ul class="riw dt">
      ${dataT('Terakhir dibuat',u>=36||u<0?`<strong class="galat">${umur}</strong>`:umur)}
      ${dataT('Jalan sendiri',r.otomatis?'Tiap hari sekitar jam 2 pagi':'<strong class="galat">Mati</strong><small>Tekan Cadangkan sekarang untuk menyalakannya</small>')}
      ${dataT('Isinya',r.utuh?`Terbaca utuh<small>${r.utuh.s} sheet, ${angka(r.utuh.n)} baris</small>`:r.jml?'<strong class="galat">Tidak terbaca</strong><small>Buat cadangan baru</small>':'Belum ada')}
      ${dataT('Tersimpan',`${r.jml} berkas<small>Paling banyak ${r.simpan}, yang paling lama dibuang</small>`)}</ul>
    <p class="lagi">Semua sheet hub disalin ke Drive. Berkasnya diunduh dari hub, tab Administrasi, karena isinya termasuk HPP.</p></section></div>${riwSt(r)}`;
}

/* ── jendela setelan ── */
const ambilSt=()=>M.basi?`<button class="tb tipis" data-a="stSegar">Ambil isi terbaru</button>`:'';
function dlgStPanggil(){
  const r=stIsi('discord'),[j,x]=PANGGIL[M.k],v=M.d.v,opsi=a=>a.map(p=>`<option value="${e(p.v)}" ${p.v===v?'selected':''}>${e(p.n)}</option>`).join(''),role=r.pilihan.filter(p=>!p.org),org=r.pilihan.filter(p=>p.org);
  return `<div class="dl">${kepalaT(j,`${x}.`)}
    <label for="f-spg">Yang dipanggil di Discord<select id="f-spg" data-f="v"><option value="">Tidak ada</option>${v&&!r.pilihan.some(p=>p.v===v)?`<option value="${e(v)}" selected>Sudah dihapus di Discord</option>`:''}${org.length?`<optgroup label="Role">${opsi(role)}</optgroup><optgroup label="Orang">${opsi(org)}</optgroup>`:opsi(role)}</select></label>
    ${kakiT('simpanStPanggil','Simpan',ambilSt())}</div>`;
}
function dlgStIngat(){
  const r=stIsi('discord'),i=ST.ingat;
  return `<div class="dl">${kepalaT('Pengingat deadline','Dua hari dan sehari sebelum deadline, jam 9 pagi. Tim produksi dipanggil di channel ordernya dan diminta foto progres.')}
    <ul class="riw dt">${dataT('Sekarang',r.ingat?'Nyala':'Mati')}</ul>
    <div class="lb">Yang akan diingatkan hari ini${i?.r?i.r.kirim.length?`<ul class="riw">${i.r.kirim.map(x=>`<li><div>${e(x.o)}<small>${e(x.p)}</small></div><span>H-${x.s}, ${e(x.t)}</span></li>`).join('')}</ul>`:'<small>Tidak ada lagi untuk hari ini.</small>':`<small>${e(i?.galat||'Memeriksa…')}</small>`}</div>
    ${galatInq()}<div class="aksi"><button class="tb ${r.ingat?'':'utama'}" data-a="simpanStIngat" ${M.simpan?'disabled':''}>${M.simpan?'Menyimpan…':r.ingat?'Matikan':'Nyalakan'}</button></div></div>`;
}
/* Dilihat dulu apa yang akan berubah, baru bisa dijalankan. */
function dlgStJalan(){
  const h=M.hasil,sel=M.selesai,baris=a=>a.map(x=>`<li><div>${e(x.o)}<small>${e(x.x)}${x.t?`. ${e(x.t)}`:''}</small></div></li>`).join(''),isi=(j,a)=>a.length?`<div class="lb">${j}<ul class="riw">${baris(a)}</ul></div>`:'',ubah=h?[...h.arsip,...h.aksi,...h.desain]:[],n=ubah.length;
  return `<div class="dl">${kepalaT(sel?'Sudah dijalankan':'Jalankan sinkron',sel?`${h.aksi.length} channel berubah.`:'Channel Discord disamakan dengan tahap kartu di Trello.')}
    ${!h?`<p role="status">${M.simpan?'Memeriksa. Belum ada yang diubah…':''}</p>`:`${n?isi(sel?'Yang berubah':'Yang akan berubah',ubah):`<p>${sel?'Tidak ada yang berubah.':'Semua channel sudah cocok. Tidak ada yang perlu dijalankan.'}</p>`}
    ${isi('Perlu dicek',h.masalah)}${isi('Channel dobel',h.kembar)}${isi('Tidak lewat Discord',h.lain)}`}
    ${galatInq()}${h&&!sel&&n?`<small>Channel di Discord berubah, dan kabarnya dikirim ke dalamnya.</small><div class="aksi"><button class="tb utama" data-a="stJalankan" ${M.simpan?'disabled':''}>${M.simpan?'Menjalankan…':'Jalankan sekarang'}</button></div>`:!h&&!M.simpan?'<div class="aksi"><button class="tb utama" data-a="stJalan">Periksa lagi</button></div>':''}</div>`;
}
function dlgStChip(){
  const [k,v]=kunciChip(M.k),b=bagianChip(k),f=M.d,daftar=(id,x,t,c)=>`<label for="${id}">${t}<textarea id="${id}" data-f="${x}" rows="4" maxlength="3400" placeholder="${c}">${e(f[x])}</textarea><small>Satu baris satu pilihan.</small></label>`;
  return `<div class="dl">${kepalaT(v?e(v):'Tambah pilihan',`${e(b.j)}. Masuk ke baris ${e(b.baris)} di brief.`)}${drafT()}
    ${teksT('f-snm','v','Nama',200)}
    ${b.t&&b.t!=='warna'?daftar('f-sbh','bahan',kataBahan(b),b.t==='benang'?'0,8 mm':'Brass'):''}${b.t?daftar('f-swn','opsi','Warna','Black'):''}
    ${kakiT('simpanStChip',v?'Simpan':'Tambah',M.basi?ambilSt():v?`<button class="tb tipis" data-a="hapusStChip" ${M.simpan?'disabled':''}>${M.yakin?'Yakin, hapus':'Hapus'}</button>`:'')}</div>`;
}
const kunciChip=k=>{const i=k.indexOf('|');return [k.slice(0,i),k.slice(i+1)]};
const barisJadi=s=>s.split('\n').map(x=>x.trim()).filter(Boolean);

/* ── meeting mingguan, tiap Jumat 13.00 (kembarannya di TdlRapat.gs) ──
   Angkanya dari server, bahasannya ikut S supaya langsung terlihat waktu diisi. */
const RAPAT_AWAL='2027-01-01',RAPAT={};
const jumat=s=>plus(s,(12-dow(s))%7);
const rapatKini=()=>{const m=jumat(kini());return m<RAPAT_AWAL?RAPAT_AWAL:m};
const rapatBuka=m=>m===rapatKini()||Math.abs(selisih(m,kini()))<=6;
const rapatTampil=()=>V.rapat||rapatKini();
const isiRapat=m=>(rapatBuka(m)?S.rapat:RAPAT[m]?.r?.rapat)||[];
const bahasan=m=>isiRapat(m).filter(b=>!b.e&&b.m<=m);
const cariBahas=(k,m)=>isiRapat(m).find(b=>b.id===k);
const nilaiOrang=(o,m,untukM)=>isiRapat(m).find(b=>b.e===o&&b.m===(untukM||m));
/* Tugas yang kulihat dibaca dari daftarku sendiri, supaya yang baru dibuat langsung ikut. */
const tugasBahas=b=>{
  const a=S.tugas.filter(t=>t.r===b.id),ada=new Set(a.map(t=>t.id));
  return [...a.filter(t=>!t.hapus).map(t=>{const p=polaKini(t),o=p.t==='sekali'&&satu(t.id+'|'+p.tgl);return {id:t.id,n:t.n,u:untuk(t),h:o?o.h:'',s:o&&o.d.s||''}}),...(b.tl||[]).filter(t=>!ada.has(t.id))];
};
const hasilLalu=(b,m)=>ujung(Object.keys(b.h).filter(k=>k<m).sort());
/* Yang belum putus dibawa terus; yang sudah putus tetap tampil sampai tugasnya beres dan dilaporkan sekali. */
const lanjutan=m=>bahasan(m).filter(b=>{
  if(b.m===m)return false;
  const k=hasilLalu(b,m);
  return !k||!!b.h[k].l||tugasBahas(b).some(t=>t.h&&(!t.s||t.s>=plus(m,-7)));
});
const acuan=m=>m<kini()?m:kini();
function statusTugas(t,m){
  if(!t.h)return ['','rutin'];
  if(t.s&&t.s<=acuan(m))return ['ok',`selesai ${pendek(t.s)}${t.s>t.h?`, telat ${selisih(t.s,t.h)} hari`:''}`];
  return t.h<acuan(m)?['telat',`terlambat ${selisih(acuan(m),t.h)} hari`]:['',`jadwal ${pendek(t.h)}`];
}
async function muatRapat(m){
  const ada=RAPAT[m];
  if(!adaKunci()||ada&&(skr()-ada.w<6e4||ada.r?.kunci&&(rapatBuka(m)||ada.r.rapat)))return;
  RAPAT[m]={...ada,w:skr()};
  const sesi=SESI,r=await api({a:'rapat',m});
  if(sesi!==SESI||!S)return;
  if(r?.ok){RAPAT[m]={r,w:skr()};if(m===rapatKini())gudang.tulis('rapat',r)}
  else{RAPAT[m]={...ada,w:skr()-5e4,galat:r?.error||'Belum tersambung, dicoba lagi sebentar lagi.'};setTimeout(()=>{if(V.tab==='rapat')muatRapat(rapatTampil())},10500)}
  if(V.tab==='rapat')segarkan();
}
/* Yang perlu dibahas, diambil dari angkanya. a = tanda supaya tidak masuk dua kali. */
function sorot(r){
  const n=r.per.slice(0,10),per=new Map(),lewat=r.konten.filter(k=>k.tgl<n&&k.tgl<=r.b&&k.status!=='Terposting').length;
  for(const t of r.telat){const k=t.u+t.k.split('|')[0];per.has(k)?per.get(k).push(t):per.set(k,[t])}
  const x=(a,n,x)=>({a,n,x});
  return [['Tugas terlambat',[...per.values()].map(a=>{const t=a[0];return x('t|'+t.k.split('|')[0],t.n,`${nm(t.u)}, ${a.length>1?`${a.length} kali belum dikerjakan sejak ${pendek(t.h)}`:`terlambat ${selisih(n,t.h)} hari`}`)})],
    ['Order lewat deadline',r.lewat.map(o=>x('o|'+o.id,o.n,`${o.p}. ${o.st}. Lewat ${selisih(n,o.due)} hari`)),r.lewatN],
    ['Lainnya',[r.diam&&x('x|diam',`${r.diam} order tanpa catatan seminggu`,'Logbook-nya belum diisi 7 hari atau lebih'),r.inquiry.baru&&x('x|inquiry',`${r.inquiry.baru} inquiry belum dihubungi`,'Statusnya masih Baru, di menu Order'),
      r.pesanan?.baru&&x('x|pesanan',`${r.pesanan.baru} pesanan web belum dibayar`,'Statusnya masih Baru, di menu Toko'),r.pesanan?.bayar&&x('x|kirim',`${r.pesanan.bayar} pesanan web belum dikirim`,'Sudah dibayar, di menu Toko'),
      lewat&&x('x|konten',`${lewat} konten belum terposting`,'Jadwalnya sudah lewat'),r.stok.minus&&x('x|minus',`${r.stok.minus} varian stok minus`,'Perlu dihitung ulang di toko')].filter(Boolean)]].filter(g=>g[1].length);
}
const persen=([a,n])=>n?Math.round(a/n*100):null;
const tile=(t,n)=>`<div><dt>${t}</dt><dd>${n}</dd></div>`;
const namaOrder=a=>a.map(o=>`<li>${e(o.n)}<span>${e(o.p)}</span></li>`).join('');
function barisBahas(b,m){
  const k=hasilLalu(b,m),h=b.h[m];
  return `<li><button class="buka" data-a="bahasBuka" data-v="${e(b.id)}"><b>${e(b.j)}</b><span>${b.m<m?`Sejak meeting ${pendek(b.m)}, dari `:'Dari '}${b.o===S.saya?'kamu':e(nm(b.o))}</span>
    ${b.m<m?`<span class="hs">${k?`${pendek(k)}: ${e(b.h[k].x||'belum putus')}`:'Belum sempat dibahas'}</span>`:''}${h?`<span class="hs"><strong>Hasil:</strong> ${e(h.x||'belum putus')}${h.l?' (dibahas lagi minggu depan)':''}</span>`:''}
    ${tugasBahas(b).map(t=>{const [c,s]=statusTugas(t,m);return `<span class="tl ${c}"><i></i>${e(nm(t.u))}: ${e(t.n)}, ${s}</span>`}).join('')}${rapatBuka(m)&&!h&&kini()>=m?'<span class="perlu">Hasil belum diisi</span>':''}</button></li>`;
}
function kinerja(o,x,m){
  const n=x.tepat+x.telat+x.belum,v=nilaiOrang(o,m),l=nilaiOrang(o,m,plus(m,-7)),bisa=rapatBuka(m)&&atasan(S.saya,o),tren=[...x.lalu,[x.tepat,n]];
  const j=[x.log&&`${x.log} catatan order`,x.stok&&`${x.stok} perubahan stok`,x.ingat&&`diingatkan ${x.ingat} kali`].filter(Boolean).join(', ');
  return `<div class="kin"><div class="kin-j"><h3>${e(nm(o))} <small>${e(S.orang[o]?.j)}</small></h3><strong>${n?`${x.tepat}<span>/${n}</span>`:'&#8211;'}</strong></div>
    ${n?`<div class="batang tiga" aria-hidden="true">${[['',x.tepat],['agak',x.telat],['merah',x.belum]].filter(z=>z[1]).map(([c,z])=>`<i class="${c}" style="flex:${z}"></i>`).join('')}</div>`:''}
    <p>${n?[`${x.tepat} tugas tepat waktu`,x.telat&&`${x.telat} selesai telat`,x.belum&&`${x.belum} belum dikerjakan`].filter(Boolean).join(', '):'Belum ada tugas yang jatuh tempo'}${x.nanti?`, ${x.nanti} belum waktunya`:''}.${j?` ${j[0].toUpperCase()+j.slice(1)}.`:''}</p>
    ${x.kurang.length?`<ul class="tls">${x.kurang.slice(0,6).map(t=>`<li class="tl ${t.s?'agak':'telat'}"><i></i>${e(t.n)} ${pendek(t.h)}${t.s?`, selesai ${pendek(t.s)}`:', belum'}</li>`).join('')}</ul>`:''}
    ${x.lalu.some(z=>z[1])?`<div class="tren" role="img" aria-label="Tepat waktu per minggu: ${tren.map((z,i)=>`${pendek(plus(m,-7*(4-i)))} ${persen(z)===null?'tidak ada tugas':persen(z)+'%'}`).join(', ')}">${tren.map((z,i)=>{const p=persen(z);return `<div><b>${p===null?'&#8211;':p+'%'}</b><i style="height:${p===null?0:Math.max(2,p*.44)}px"></i><small>${pendek(plus(m,-7*(4-i)))}</small></div>`}).join('')}</div>`:''}
    ${l?.x?`<p class="evl">Evaluasi minggu lalu: ${e(l.x)}</p>`:''}${v?.x?`<p class="ev"><strong>Evaluasi ${e(nm(v.o))}:</strong> ${e(v.x)}</p>`:''}${bisa?`<button class="taut" data-a="nilai" data-v="${o}">${v?.x?'Ubah evaluasi':'Tulis evaluasi'}</button>`:''}</div>`;
}
function teksRapat(m){
  const r=RAPAT[m]?.r,L=lanjutan(m),B=bahasan(m).filter(b=>b.m===m),isiB=(b,i)=>{const h=b.h[m];return [`${i+1}. ${b.j}`,h?.x&&`   Hasil: ${h.x}`,h?.l&&'   Dibahas lagi minggu depan',...tugasBahas(b).map(t=>`   - ${nm(t.u)}: ${t.n}, ${statusTugas(t,m)[1]}`)].filter(Boolean).join('\n')};
  const a=[`*Meeting Revolt, ${panjang(m)} ${m.slice(0,4)}*`];
  if(L.length)a.push('','*Lanjutan meeting lalu*',...L.map(isiB));
  a.push('','*Bahasan*',...(B.length?B.map(isiB):['Belum ada']));
  if(r&&!r.kosong){
    a.push('',`*Kinerja ${pendek(r.a)} sampai ${pendek(r.b)}*`,...Object.entries(r.orang).filter(([,x])=>x.tepat+x.telat+x.belum).map(([o,x])=>`${nm(o)}: ${x.tepat} dari ${x.tepat+x.telat+x.belum} tepat waktu${x.telat?`, ${x.telat} telat`:''}${x.belum?`, ${x.belum} belum dikerjakan`:''}`));
    a.push('',`Order: ${r.jalan} berjalan${r.pindah?`, ${r.pindah.masukN} masuk, ${r.pindah.kirimN} dikirim`:''}, ${r.lewatN} lewat deadline`,`Stok: ${r.stok.jual} terjual, ${r.stok.masuk} masuk`);
  }
  return a.join('\n');
}

/* ── layar ── */
const LAYAR={
hari(){
  const n=kini(),h=V.hari,sn=senin(h),mg=kejadian(sn,plus(sn,6)),ini=mg.filter(o=>o.h===h);
  const telat=kejadian(plus(n,-120),plus(n,-1)).filter(o=>belum(o)&&o.h!==h);
  const nanti=kejadian(plus(n,1),plus(n,45)).filter(o=>belum(o)&&o.h!==h).slice(0,6);
  const cek=atur()?perluCek():[],tagih=perluLog(),pk=perluKonten(),ps=bolehCatat()?perluSetor():[],qb=inqBaru(),wb=pesananBaru(),ing=[...new Map((S.ingat||[]).filter(i=>i.u===S.saya&&tunggu(i)).map(i=>[i.r+i.k,i])).values()].reverse();
  const hitungan=ini.filter(o=>!o.d.lewat),sisa=ini.filter(belum).length;
  $('pita').innerHTML=pitaJudul(`<span>${HARI[dow(h)]}</span> ${tgl(h).getDate()} ${BLN[tgl(h).getMonth()]}`,
    (hitungan.length?(sisa?`${sisa} dari ${hitungan.length} tugas belum selesai`:`${hitungan.length} tugas, semua selesai`):'Tidak ada tugas terjadwal')+(telat.length?`, ${telat.length} terlambat`:''),geserBtn('minggu','Minggu',sn===senin(n)),utamaBtn('baru','Tambah tugas'))+saringOrang()+
    `<div class="minggu">${[0,1,2,3,4,5,6].map(i=>{const s=plus(sn,i),a=mg.filter(o=>o.h===s);
      return `<button data-a="hari" data-v="${s}" class="${s===n?'kini':''}" aria-pressed="${s===h}" aria-label="${panjang(s)}, ${a.length} tugas"><small>${HARI[dow(s)].slice(0,3)}</small><span class="angka">${tgl(s).getDate()}${s===n?lingkar:''}</span>${titik(a)}<span class="nama-hari">${a.slice(0,3).map(o=>`<span class="${kelas(o)}">${e(o.t.s||o.t.n)}</span>`).join('')}${a.length>3?`<span>+${a.length-3} lagi</span>`:''}</span></button>`}).join('')}</div>`;
  const mt=rapatKini(),jr=selisih(mt,n),bh=jr<=1?bahasan(mt).filter(b=>b.m===mt).length:0,ln=jr<=1?lanjutan(mt).length:0;
  return `<div class="kolom"><div>
    ${jr<=1?`<section><ul class="daftar"><li><button class="buka" data-a="tab" data-v="rapat"><b>Meeting ${jr?'besok':'hari ini'} jam 13.00</b><span>${bh?`${bh} bahasan baru`:'Belum ada bahasan baru'}${ln?`, ${ln} lanjutan minggu lalu`:''}</span></button></li></ul></section>`:''}
    ${ing.length?`<section><div class="kep"><h2>Kamu diingatkan (${ing.length})</h2></div><ul class="daftar diingat">${ing.map(i=>{const o=i.r==='o'?cariOrder(i.k):i.r==='k'?cariKonten(i.k):i.r==='s'?cariSetor(i.k):i.r==='q'?cariInq(i.k):'wp'.includes(i.r)?null:satu(i.k),[a,n]=i.r==='w'?['pesanan',`Pesanan web ${i.k}`]:i.r==='p'?['produk',`Katalog web ${i.n}`]:i.r==='o'?['order',`Order ${o.n||o.id}`]:i.r==='q'?['inq',`Inquiry ${o.n||o.id}`]:i.r==='k'?['konten',`Konten ${o.ide}`]:i.r==='s'?['setor',`Setoran konten ${namaSetor(o)}`]:['detail',o.t.n];
      return `<li><button class="buka" data-a="${a}" data-v="${e(i.k)}"><b class="potong">${e(n)}</b><span class="st">${e(nm(i.o))}, ${waktuIngat(i)}${'oqwps'.includes(i.r)?'':`. Jadwal ${pendek(i.r==='k'?o.tgl:o.h)}`}</span>${i.x?`<span>${e(i.x)}</span>`:''}</button><button class="tb" data-a="ingatBaca" data-v="${e(i.id)}" aria-label="Sudah baca pengingat dari ${e(nm(i.o))}">Sudah baca</button></li>`}).join('')}</ul></section>`:''}
    ${ps.length?`<section><div class="kep"><h2>${S.saya===PEMILIH?`Konten belum kamu pilih (${ps.length})`:`Pilihan ${nm(PEMILIH)}, tinggal diposting (${ps.reduce((n,d)=>n+belumPosS(d).length,0)})`}</h2></div><ul class="daftar">${ps.slice(0,3).map(barisSetor).join('')}</ul>${lagiDi(ps.length-3,'Konten, bagian Setoran')}</section>`:''}
    ${telat.length?`<section><div class="kep"><h2>Terlambat</h2></div>${daftar(telat)}</section>`:''}
    <section><div class="kep"><h2>${h===n?'Hari ini':panjang(h)}</h2></div>${daftar(ini.filter(o=>!cek.some(c=>c.k===o.k)),ini.length?'Semua sudah selesai, tinggal kamu cek.':'Tidak ada tugas di hari ini.')}</section></div>
    <div>${atur()?`<section><div class="kep"><h2>Perlu kamu cek${cek.length?` (${cek.length})`:''}</h2>${cek.length>1?'<button class="tb tipis" data-a="cekSemua">Cek semua</button>':''}</div>${cek.length?`<ul class="daftar">${cek.map(o=>`<li><button class="buka" data-a="detail" data-v="${e(o.k)}"><b>${e(o.t.n)}</b><span>${e(status(o))}</span></button><button class="tb" data-a="cek" data-v="${e(o.k)}" aria-label="Cek: ${e(o.t.n)}">Cek</button></li>`).join('')}</ul>`:'<p class="kosong">Semua yang selesai sudah dicek.</p>'}</section>`:''}
    ${qb.length?`<section><div class="kep"><h2>Inquiry belum dihubungi (${qb.length})</h2></div><ul class="daftar">${qb.slice(0,3).map(q=>barisInq(q)).join('')}</ul>${lagiDi(qb.length-3,'Order, bagian Inquiry')}</section>`:''}
    ${wb.length?`<section><div class="kep"><h2>Pesanan web baru (${wb.length})</h2></div><ul class="daftar">${wb.slice(0,3).map(barisPesanan).join('')}</ul>${lagiDi(wb.length-3,'Toko, bagian Pesanan')}</section>`:''}
    ${tagih.length?`<section><div class="kep"><h2>Order perlu diupdate (${tagih.length})</h2></div><ul class="daftar">${tagih.slice(0,3).map(o=>barisOrder(o,1)).join('')}</ul>${lagiDi(tagih.length-3,'Order')}</section>`:''}
    ${pk.length?`<section><div class="kep"><h2>Konten perlu diposting (${pk.length})</h2></div><ul class="daftar">${pk.slice(0,3).map(barisKonten).join('')}</ul>${lagiDi(pk.length-3,'Konten')}</section>`:''}
    <section><div class="kep"><h2>Berikutnya</h2></div>${daftar(nanti,'Belum ada tugas terjadwal.',1)}</section></div></div>
    ${terpasang()?'':'<p class="kaki">Pasang di layar utama HP supaya gampang dibuka. Caranya ada di tombol namamu, kanan atas.</p>'}`;
},
order(){
  const a=order(),t=perluLog().length;
  $('pita').innerHTML=pitaJudul('Order <span>custom</span>',S.order?`${a.length} berjalan, ${t?`${t} perlu diupdate`:'semua sudah diupdate'}`:'Daftar order belum terbaca',S.order&&utamaBtn('tarik',V.tarik?'Mengambil…':'Ambil dari Trello'))+bagianOrder();
  muatKerja();
  const per=STEP.map(s=>[s,a.filter(o=>posisi(o)===s).sort((x,y)=>diam(y)-diam(x)||((x.due||'9')<(y.due||'9')?-1:1))]).filter(x=>x[1].length);
  const kirim=bagianKirim();
  return per.length||kirim?`<div class="kolom k-order">${per.map(([s,b])=>`<section><div class="kep"><h2>${s} (${b.length})</h2></div><ul class="daftar">${b.map(o=>barisOrder(o)).join('')}</ul></section>`).join('')}${kirim}</div>`
    :`<p class="kosong" style="margin-block:28px">${S.order?'Tidak ada order yang sedang berjalan.':'Dicoba lagi otomatis sebentar lagi.'}</p>`;
},
uang(){
  const f=USARING[V.uf||'']?V.uf||'':'',a=UG?UG.o.filter(o=>!lunasU(o)&&o.sisa>0):[];
  $('pita').innerHTML=pitaJudul('Uang <span>order</span>',UG?a.length?`Sisa tagihan ${rp(a.reduce((n,o)=>n+o.sisa,0))} dari ${a.length} order`:'Tidak ada sisa tagihan':'Harga, DP, dan pelunasan')+bagianOrder()
    +(UG?`<div class="saring" role="group" aria-label="Saring uang order">${Object.entries(USARING).map(([k,[t]])=>`<button data-a="uf" data-v="${k}" aria-pressed="${f===k}">${t}</button>`).join('')}</div>`:'');
  muatUang();
  return UG?`<div class="stk">${kotakCari('cari-uang','Cari nama atau nomor order',V.cu)}<div id="hasil-uang"></div></div>`:`<p class="kosong" style="margin-block:28px">${e(GALAT_UANG||'Mengambil angkanya…')}</p>`;
},
vendor(){
  const b=bulanV(),n=kini(),v=VD[b],a=v?.b,belum=a?.filter(x=>!x.t)||[],sudah=a?.filter(x=>x.t)||[],[y,m]=b.split('-').map(Number),lewat=belum.filter(x=>x.dua&&x.dua<n).length;
  $('pita').innerHTML=pitaJudul(`<span>Vendor</span> ${BLN[m-1]}${y===+n.slice(0,4)?'':' '+y}`,!a?'Barang yang sedang dikerjakan vendor':!a.length?'Tidak ada pekerjaan di bulan ini':`${belum.length} belum diterima${lewat?`, ${lewat} lewat jadwal`:''}`,geserBtn('vGeser','Bulan',b===n.slice(0,7),b<=plus(n,-730).slice(0,7),b>=n.slice(0,7)))+bagianOrder();
  muatVendor();
  if(!a)return `<p class="kosong" style="margin-block:28px">${e(v?.galat||'Menyusun rekapnya, biasanya beberapa detik…')}</p>`;
  return a.length?`<div class="kolom k-order">${[['Belum diterima',belum],['Sudah diterima',sudah]].filter(x=>x[1].length).map(([j,b])=>`<section><div class="kep"><h2>${j} (${b.length})</h2></div><ul class="daftar">${b.map(barisVendor).join('')}</ul></section>`).join('')}</div>`:'<p class="kosong" style="margin-block:28px">Tidak ada pekerjaan vendor di bulan ini.</p>';
},
inquiry(){
  const f=QSARING[V.qf||'']?V.qf||'':'',a=inquiry().filter(QSARING[f][1]).sort(urutInq),b=inqBaru().length;
  $('pita').innerHTML=pitaJudul('Inquiry',S.inquiry?b?`${b} belum dihubungi`:'Semua sudah dihubungi':'Daftar inquiry belum terbaca',S.inquiry&&bolehCatat()&&utamaBtn('inqTambah','Tambah inquiry'))+bagianOrder()
    +(S.inquiry?`<div class="saring" role="group" aria-label="Saring inquiry">${Object.entries(QSARING).map(([k,[t]])=>`<button data-a="qf" data-v="${k}" aria-pressed="${f===k}">${t}</button>`).join('')}</div>`:'');
  if(!S.inquiry)return '<p class="kosong" style="margin-block:28px">Dicoba lagi otomatis sebentar lagi.</p>';
  const per=(f?[[QSARING[f][0],a]]:[['Harga sudah masuk',a.filter(q=>tahapInq(q)===2)],['Belum minta harga',a.filter(q=>tahapInq(q)===0)],['Menunggu harga',a.filter(q=>tahapInq(q)===1)]]).filter(x=>x[1].length);
  return (per.length?`<div class="kolom k-order">${per.map(([s,b])=>`<section><div class="kep"><h2>${s} (${b.length})</h2></div><ul class="daftar">${b.map(q=>barisInq(q)).join('')}</ul></section>`).join('')}</div>`
    :`<p class="kosong" style="margin-block:28px">${f?'Tidak ada di 90 hari terakhir.':'Tidak ada inquiry yang menunggu.'}</p>`)+(f?'<p class="kaki">Yang tampil 90 hari terakhir. Yang lebih lama ada di Revolt Hub, tab Inquiry.</p>':'');
},
stok(){
  muatStok();
  const a=S.stok;
  $('pita').innerHTML=pitaJudul('Stok <span>toko</span>',a?`${angka(jumlah(a))} pcs dari ${a.filter(b=>b.q>0).length} varian, ${a.filter(SARING.belum[1]).length} belum dihitung`:PUTUS?'Belum tersambung':'Mengambil daftar stok')+bagianToko()+
    (a?`<div class="saring" role="group" aria-label="Saring stok">${Object.entries(SARING).map(([k,[t]])=>`<button data-a="sf" data-v="${k}" aria-pressed="${(V.sf||'ada')===k}">${t}</button>`).join('')}</div>`:'');
  if(!a)return '';
  return `<div class="stk"><input id="cari-stok" class="cari" type="search" aria-label="Cari barang" placeholder="Cari nama, warna, atau SKU" autocomplete="off" value="${e(V.cari||'')}"><div id="hasil-stok"></div></div>`;
},
pesanan(){
  const a=pesanan(),b=pesananBaru().length,k=a.filter(p=>p.st==='Dibayar').length,f=PSARING[V.pf||'']?V.pf||'':'';
  $('pita').innerHTML=pitaJudul('Pesanan <span>web</span>',!S.pesanan?'Daftar pesanan belum terbaca':b||k?[b&&`${b} belum dibayar`,k&&`${k} belum dikirim`].filter(Boolean).join(', '):'Tidak ada yang menunggu')+bagianToko()
    +(S.pesanan?`<div class="saring" role="group" aria-label="Saring pesanan">${Object.entries(PSARING).map(([k,[t]])=>`<button data-a="pf" data-v="${k}" aria-pressed="${f===k}">${t}</button>`).join('')}</div>`:'');
  if(!S.pesanan)return '<p class="kosong" style="margin-block:28px">Dicoba lagi otomatis sebentar lagi.</p>';
  return `<div class="stk">${kotakCari('cari-pesanan','Cari nomor pesanan',V.cp)}<div id="hasil-pesanan"></div><p class="kaki">Yang tampil 90 hari terakhir. Totalnya dihitung server, jadi pembeli tidak bisa mengubahnya.</p></div>`;
},
katalog(){
  muatToko();
  const kt=KTAB[V.kt]?V.kt:'',pilih=`<div class="saring" role="group" aria-label="Isi katalog">${Object.entries(KTAB).map(([k,t])=>`<button data-a="kt" data-v="${k}" aria-pressed="${k===kt}">${t}</button>`).join('')}</div>`;
  if(kt==='aks'){
    muatAks();const b=AK?.kirim.filter(x=>!x.b).length;
    $('pita').innerHTML=pitaJudul('Katalog <span>aksesoris</span>',!AK?'':`${AK.item.length} pilihan. ${!AK.kirim.length?'Belum ada tautan':b?`${b} tautan belum dibuka`:'Semua tautan sudah dibuka'}`,AK&&bolehCatat()&&utamaBtn('aksBaru','Buat tautan'))+bagianToko()+pilih;
    return AK?isiKatalogAks():`<p class="kosong" style="margin-block:28px">${e(GALAT_AKS||'Mengambil daftar aksesoris…')}</p>`;
  }
  if(kt==='custom'){
    const c=TK?.custom,n=c?.filter(x=>x.st==='tampil').length;
    $('pita').innerHTML=pitaJudul('Katalog <span>custom</span>',!c?'':`${n} contoh tampil di web${c.length-n?`, ${c.length-n} disembunyikan`:''}`,c&&bolehCatat()&&utamaBtn('customBaru','Tambah contoh'))+bagianToko()+pilih;
    return c?isiKatalogCustom():tungguToko();
  }
  const a=TK?.produk,n=a&&a.filter(p=>p.st!=='sembunyi').length;
  $('pita').innerHTML=pitaJudul('Katalog <span>web</span>',!a?'':`${n} produk tampil di web${a.length-n?`, ${a.length-n} disembunyikan`:''}`,a&&bolehCatat()&&utamaBtn('produkBaru','Tambah produk'))+bagianToko()+pilih;
  if(!a)return tungguToko();
  return `<div class="kolom k-order">${Object.keys(KEL).map(k=>[k,a.filter(p=>p.k===k)]).filter(x=>x[1].length).map(([k,b])=>`<section><div class="kep"><h2>${KEL[k]} (${b.length})</h2></div><ul class="daftar">${b.map(barisProduk).join('')}</ul></section>`).join('')}</div>`;
},
promo(){
  muatToko();
  const isiDia=bolehCatat(),u=TK?.umum,v=TK?.voucher||[],ds=TK?TK.produk.filter(p=>p.dj):[],nyala=v.filter(x=>keadaanV(x)==='Menyala').length;
  $('pita').innerHTML=pitaJudul('Promo <span>web</span>',!TK?'':`${nyala?`${nyala} voucher menyala`:'Tidak ada voucher yang menyala'}, ${ds.filter(promoP).length||'tidak ada'} produk diskon`,TK&&isiDia&&utamaBtn('voucherBaru','Voucher baru'))+bagianToko();
  if(!TK)return tungguToko();
  const tampil=u.aktif&&u.id&&!(u.sampai&&kini()>u.sampai);
  return `<div class="kolom k-order"><section><div class="kep"><h2>Voucher${v.length?` (${v.length})`:''}</h2></div>${v.length?`<ul class="daftar">${v.map(barisVoucher).join('')}</ul>`:'<p class="kosong">Belum ada voucher.</p>'}<p class="lagi">Pembeli mengetik kodenya di web. Daftar ini tidak terlihat oleh mereka.</p></section>
    <section><div class="kep"><h2>Diskon produk${ds.length?` (${ds.length})`:''}</h2>${isiDia?'<button class="tb tipis" data-a="massal">Diskon sekaligus</button>':''}</div>${ds.length?`<ul class="daftar">${ds.map(barisProduk).join('')}</ul>`:'<p class="kosong">Tidak ada produk yang didiskon.</p>'}</section>
    <section><div class="kep"><h2>Pengumuman web</h2></div><ul class="daftar">${barisBuka('umum','',`<b>${e(u.id||'Belum ada tulisan')}</b><span class="hg">${tampil?`Sedang tampil${u.sampai?` sampai ${tglT(u.sampai)}`:''}`:'Tidak tampil'}</span><span>Satu baris di paling atas web, misalnya jadwal libur.</span>`)}</ul></section></div>`;
},
ongkir(){
  muatToko();
  $('pita').innerHTML=pitaJudul('Ongkir <span>web</span>',TK?`${TK.ongkir.length} kota, dikirim dari Surabaya`:'',TK&&bolehCatat()&&utamaBtn('kotaBaru','Tambah kota'))+bagianToko();
  if(!TK)return tungguToko();
  return `<div class="stk">${kotakCari('cari-kota','Cari kota',V.ck)}<div id="hasil-kota"></div><p class="kaki">JNE per 27 November 2026, Paxel daftar 2026. Kota yang tidak ada di sini dihitung lewat WhatsApp.</p></div>`;
},
konten(){
  const n=kini(),[awal,akhir]=kontenBatas(),b=V.kbln||n.slice(0,7),[y,m]=b.split('-').map(Number),f=V.kf||'';
  const semua=konten().sort(urutKonten),bln=semua.filter(k=>k.tgl.slice(0,7)===b),pos=bln.filter(k=>k.status==='Terposting').length,lw=bln.filter(kontenLewat).length;
  $('pita').innerHTML=pitaJudul(`<span>Konten</span> ${BLN[m-1]}`,!S.konten?'Jadwalnya belum terbaca':bln.length?`${pos} dari ${bln.length} sudah terposting${lw?`, ${lw} lewat jadwal`:''}`:'Belum ada yang dijadwalkan',
    geserBtn('kbulan','Bulan',b===n.slice(0,7),b<=awal.slice(0,7),b>=akhir.slice(0,7)),bolehCatat()&&utamaBtn('kontenBaru','Tambah konten'))+bagianKonten()+
    `<div class="saring" role="group" aria-label="Saring status">${['',...KSTATUS].map(s=>`<button data-a="kf" data-v="${s}" aria-pressed="${f===s}">${s?batangKonten(s)+s:'Semua'}</button>`).join('')}</div>`;
  const lama=b===awal.slice(0,7)?'<p class="kaki">Konten yang lebih lama ada di Revolt Hub, tab Konten.</p>':'',lolos=k=>!f||k.status===f;
  if(!S.konten)return '<p class="kosong" style="margin-block:28px">Dicoba lagi otomatis sebentar lagi.</p>';
  if(LEBAR.matches){
    const g0=senin(b+'-01'),jml=Math.ceil((selisih(`${b}-${akhirBln(y,m-1)}`,g0)+1)/7)*7,a=semua.filter(lolos);
    return `<div class="kk">${[1,2,3,4,5,6,0].map(i=>`<span>${HARI[i].slice(0,3)}</span>`).join('')}${Array.from({length:jml},(_,i)=>{const s=plus(g0,i),t=`<span class="angka">${tgl(s).getDate()}${s===n?lingkar:''}</span>`;
      return `<div class="${s.slice(0,7)!==b?'luar':''} ${s===n?'kini':''}">${bolehCatat()&&s>=awal&&s<=akhir?`<button class="tg" data-a="kontenBaru" data-v="${s}" title="Tambah konten ${pendek(s)}" aria-label="Tambah konten ${panjang(s)}">${t}</button>`:`<span class="tg">${t}</span>`}${a.filter(k=>k.tgl===s).map(k=>`<button class="kc ${kelasKonten(k)}" data-a="konten" data-v="${e(k.id)}" title="${e(statusKonten(k))}">${batangKonten(k.status)}<small>${k.jam?k.jam.replace(':','.')+' ':''}${e(k.jenis)}</small><b class="potong">${e(k.ide)}</b></button>`).join('')}</div>`}).join('')}</div>${lama}`;
  }
  const a=bln.filter(lolos),per=[['Lewat jadwal',a.filter(kontenLewat)],['Terjadwal',a.filter(k=>k.status!=='Terposting'&&k.tgl>=n)],['Sudah terposting',a.filter(k=>k.status==='Terposting').reverse()]].filter(x=>x[1].length);
  return `<div class="kolom k1">${per.map(([j,x])=>`<section style="margin:0"><div class="kep"><h2>${j} (${x.length})</h2></div><ul class="daftar">${x.map(barisKonten).join('')}</ul></section>`).join('')||`<p class="kosong">${f?`Tidak ada yang statusnya ${f.toLowerCase()}.`:'Belum ada konten di bulan ini.'}</p>`}</div>${lama}`;
},
setoran(){
  const a=[...setoran()].sort(urutSetor),b=a.filter(perluPilih),c=a.filter(d=>!perluPilih(d)&&belumPosS(d).length),n=a.reduce((s,d)=>s+belumPosS(d).length,0);
  $('pita').innerHTML=pitaJudul('Setoran <span>konten</span>',!S.setoran?'Setorannya belum terbaca':[b.length&&`${b.length} menunggu ${S.saya===PEMILIH?'kamu':nm(PEMILIH)} memilih`,n&&`${n} pilihan belum diposting`].filter(Boolean).join(', ')||'Tidak ada yang menunggu',
    S.setoran&&bolehCatat()&&utamaBtn('setorBaru',UNGGAH?'Lihat unggahan':'Setor file'))+bagianKonten();
  if(!S.setoran)return '<p class="kosong" style="margin-block:28px">Dicoba lagi otomatis sebentar lagi.</p>';
  const per=[[`Belum dipilih ${nm(PEMILIH)}`,b],['Belum diposting',c],['Selesai',a.filter(d=>!giliranS(d))]].filter(x=>x[1].length);
  return per.length?`<div class="kolom k-order">${per.map(([j,x])=>`<section><div class="kep"><h2>${j} (${x.length})</h2></div><ul class="daftar">${x.map(barisSetor).join('')}</ul></section>`).join('')}</div><p class="kaki">Yang sudah selesai tampil 30 hari. Semua filenya tetap ada di REVOLT HUB, folder Konten.</p>`
    :`<p class="kosong" style="margin-block:28px">${nm(PEMOSTING)} menyetor foto dan video di sini. ${nm(PEMILIH)} memilih mana untuk story dan feed, lalu ${nm(PEMOSTING)} mempostingnya.</p>`;
},
rapat(){
  const m=rapatTampil(),d=RAPAT[m],r=d?.r&&!d.r.kosong?d.r:null,buka=rapatBuka(m),L=lanjutan(m),B=bahasan(m).filter(b=>b.m===m),a=plus(m,-7),z=plus(m,-1);
  muatRapat(m);
  const masuk=k=>B.some(b=>b.a===k)||L.some(b=>b.a===k),O=r?Object.entries(r.orang).sort((x,y)=>TINGKAT[x[0]]-TINGKAT[y[0]]):[];
  const jml=O.reduce((s,[,x])=>[s[0]+x.tepat,s[1]+x.tepat+x.telat+x.belum],[0,0]);
  const angkaPer=r&&(r.kunci?`Angkanya dikunci ${pendek(r.kunci.slice(0,10))} jam ${r.kunci.slice(11)}`:`Angka jam ${r.per.slice(11)}, dikunci ${m===kini()?'hari ini':'Jumat'} jam 13.00`);
  $('pita').innerHTML=pitaJudul(`<span>Meeting</span> ${tgl(m).getDate()} ${BLN[tgl(m).getMonth()]}`,`${HARI[dow(m)]} jam 13.00${libur(m)?`, libur ${libur(m)}`:''}. Data ${pendek(a)} sampai ${pendek(z)}`,
    geserBtn('rapatGeser','Minggu',m===rapatKini(),m<=RAPAT_AWAL,m>=rapatKini()),buka&&utamaBtn('bahasBaru','Tambah bahasan'))+
    (r?`<dl class="ak hitam">${tile('Tugas tepat waktu',jml[1]?persen(jml)+'%':'&#8211;')}${tile('Order lewat deadline',r.lewatN)}${tile('Order dikirim',r.pindah?r.pindah.kirimN:'?')}${tile('Stok terjual',angka(r.stok.jual))}</dl>`:'');
  const S1=r?sorot(r):[],st=r&&Math.max(1,...r.step),depan=r?Object.keys(TINGKAT).map(o=>[o,r.depan.filter(t=>t.u===o)]).filter(x=>x[1].length):[];
  const kIni=r?r.konten.filter(k=>k.tgl<=r.b):[],kDepan=r?r.konten.filter(k=>k.tgl>r.b):[];
  return `<div class="kolom rapat"><div>
    ${L.length||m>RAPAT_AWAL?`<section><div class="kep"><h2>Lanjutan meeting lalu${L.length?` (${L.length})`:''}</h2></div>${L.length?`<ul class="daftar">${L.map(b=>barisBahas(b,m)).join('')}</ul>`:'<p class="kosong">Semua hasil meeting lalu sudah beres.</p>'}</section>`:''}
    <section><div class="kep"><h2>Bahasan${B.length?` (${B.length})`:''}</h2></div>${B.length?`<ul class="daftar">${B.map(b=>barisBahas(b,m)).join('')}</ul>`:`<p class="kosong">${buka?'Belum ada. Siapa pun boleh menambahkan sebelum meeting.':'Tidak ada bahasan.'}</p>`}</section>
    ${S1.length?`<section><div class="kep"><h2>Perlu dibahas</h2></div>${S1.map(([j,g,n],i)=>{const semua=V.sorot===m+i,t=semua?g:g.slice(0,4);return `<h3>${j} (${n||g.length})</h3><ul class="daftar">${t.map(x=>`<li><div class="buka"><b>${e(x.n)}</b><span>${e(x.x)}</span></div>${!buka?'':masuk(x.a)?'<span class="sudahB">Sudah di bahasan</span>':`<button class="tb" data-a="bahasIni" data-v="${e(x.a)}" aria-label="Bahas ${e(x.n)}">Bahas</button>`}</li>`).join('')}</ul>${g.length>t.length?`<button class="taut" data-a="sorotSemua" data-v="${m+i}">Tampilkan ${g.length-t.length} lagi</button>`:''}`}).join('')}</section>`:''}
    ${B.length||L.length?'<p style="margin-top:28px"><button class="tb" data-a="salinRapat">Salin hasil meeting untuk WhatsApp</button></p>':''}</div>
    <div>${!r?`<p class="kosong">${d?.r?.kosong?'Laporan minggu ini tidak tersimpan.':e(d?.galat||'Menghitung laporan…')}</p>`:`
    <section><div class="kep"><h2>Kinerja</h2></div>${O.map(([o,x])=>kinerja(o,x,m)).join('')}</section>
    <section><div class="kep"><h2>Order</h2></div><dl class="ak b2">${tile('Berjalan',r.jalan)}${tile('Masuk',r.pindah?r.pindah.masukN:'?')}</dl>${r.pindah?'':'<p>Riwayat Trello belum terbaca, jadi yang masuk dan dikirim belum terhitung.</p>'}
      <ul class="sp">${r.step.map((n,i)=>n?`<li><span>${STEP[i]}</span><i style="width:${n/st*100}%"></i><b>${n}</b></li>`:'').join('')}</ul>
      ${r.pindah?.kirimN?`<h3>Dikirim minggu ini</h3><ul class="ktn">${namaOrder(r.pindah.kirim)}</ul>`:''}${r.pindah?.masukN?`<h3>Order masuk</h3><ul class="ktn">${namaOrder(r.pindah.masuk)}</ul>`:''}
      ${r.dekat.length?`<h3>Deadline sampai ${pendek(plus(m,6))}</h3><ul class="ktn">${r.dekat.map(o=>`<li>${e(o.n)}<span>${panjang(o.due)}. ${e(o.p)}. ${e(o.st)}</span></li>`).join('')}</ul>`:''}</section>
    <section><div class="kep"><h2>Toko</h2></div><dl class="ak${r.pesanan?'':' b2'}">${tile('Stok masuk',angka(r.stok.masuk))}${tile('Belum dihitung',angka(r.stok.belum))}${r.pesanan?tile('Pesanan web',r.pesanan.masuk)+tile('Sudah dikirim',r.pesanan.kirim):''}</dl>
      ${r.stok.laku.length?`<h3>Paling laku</h3><ul class="ktn dua-k">${r.stok.laku.map(([p,n])=>`<li>${e(p)}<b>${n}</b></li>`).join('')}</ul>`:''}${r.stok.habis.length?`<p>Habis minggu ini: ${e(r.stok.habis.join(', '))}.</p>`:''}</section>
    <section><div class="kep"><h2>Konten dan inquiry</h2></div><dl class="ak">${tile('Terposting',kIni.length?`${kIni.filter(k=>k.status==='Terposting').length}<span>/${kIni.length}</span>`:'&#8211;')}${tile('Inquiry masuk',r.inquiry.masuk)}${tile('Jadi order',r.inquiry.jadi)}${tile('Belum dihubungi',r.inquiry.baru)}</dl>
      ${kDepan.length?`<h3>Konten minggu depan</h3><ul class="ktn">${kDepan.map(k=>`<li>${e(k.ide)}<span>${panjang(k.tgl)}, ${e(k.jenis)}, ${e(k.status.toLowerCase())}</span></li>`).join('')}</ul>`:''}</section>
    ${depan.length?`<section><div class="kep"><h2>Tugas minggu depan</h2></div>${depan.map(([o,a])=>`<h3>${e(nm(o))}</h3><ul class="ktn dua-k">${[...a.reduce((z,t)=>z.set(t.n,[...(z.get(t.n)||[]),pendek(t.h)]),new Map())].map(([n,h])=>`<li>${e(n)}<span>${h.join(', ')}</span></li>`).join('')}</ul>`).join('')}</section>`:''}
    <p class="per">${angkaPer}.</p>`}</div></div>`;
},
kalender(){
  const [y,m]=V.bln.split('-').map(Number),n=kini(),a1=`${V.bln}-01`,z=`${V.bln}-${akhirBln(y,m-1)}`,g0=senin(a1),jml=Math.ceil((selisih(z,g0)+1)/7)*7;
  const semua=kejadian(g0,plus(g0,jml-1)),h=V.hari;
  $('pita').innerHTML=pitaJudul(`${BLN[m-1]} <span>${y}</span>`,`${semua.filter(o=>o.h>=a1&&o.h<=z&&!o.d.lewat).length} tugas bulan ini`,geserBtn('bulan','Bulan',V.bln===n.slice(0,7)),utamaBtn('baru','Tambah tugas'))+bagianTugas()+saringOrang();
  return `<div class="kolom k2"><div class="kal">${[1,2,3,4,5,6,0].map(i=>`<span>${HARI[i].slice(0,3)}</span>`).join('')}${Array.from({length:jml},(_,i)=>{const s=plus(g0,i),a=semua.filter(o=>o.h===s);
    return `<button data-a="tgl" data-v="${s}" class="${s.slice(0,7)!==V.bln?'luar':''} ${s===n?'kini':''}" aria-pressed="${s===h}" aria-label="${panjang(s)}, ${a.length} tugas"><span class="angka">${tgl(s).getDate()}${s===n?lingkar:''}</span>${titik(a)}${a.slice(0,3).map(o=>`<em class="${kelas(o)}">${e(o.t.s||o.t.n)}</em>`).join('')}</button>`}).join('')}</div>
    <section><div class="kep"><h2>${panjang(h)}</h2></div>${libur(h)?`<p class="kosong" style="border-bottom:0;padding:0 0 12px">Libur ${libur(h)}. Buka tugasnya untuk menggeser tanggal${atur()?' atau meliburkannya':''}.</p>`:''}${daftar(kejadian(h,h),'Tidak ada tugas di tanggal ini.')}</section></div>`;
},
rekap(){
  const r=hitung(),[y,m]=V.bln.split('-').map(Number);
  $('pita').innerHTML=pitaJudul(`<span>Rekap</span> ${BLN[m-1]}`,`${r.telat} terlambat, ${r.nanti} belum waktunya`,geserBtn('bulan','Bulan',V.bln===kini().slice(0,7)))+bagianTugas()+saringOrang();
  return `<div class="kolom k3"><div><p class="besar">${r.ok}<span>/${r.semua.length}</span></p><p>tugas selesai di ${BLN[m-1]} ${y}</p>
    <div class="orang">${r.orang.map(x=>`<section style="margin:0"><div><span>${e(nm(x.o))}${x.telat?`, <em>${x.telat} terlambat</em>`:''}</span><b>${x.ok}/${x.n}</b></div><div class="batang"><i style="width:${x.ok/x.n*100}%"></i></div></section>`).join('')}</div>
    <p style="margin-top:24px"><button class="tb" data-a="salin">Salin rekap untuk WhatsApp</button></p></div>
    <ul class="rk">${r.per.map(x=>`<li><div><b>${e(x.t.n)}${untuk(x.t)!==S.saya?` <small>${e(nm(untuk(x.t)))}</small>`:''}</b><strong>${x.ok}<span>/${x.a.length}</span></strong></div>
      <div class="kotak">${x.a.map(o=>`<button class="${kelas(o)}" data-a="detail" data-v="${e(o.k)}" aria-label="${panjang(o.h)}, ${o.d.s?'selesai':o.h<kini()?'terlambat':'belum'}">${tgl(o.h).getDate()}</button>`).join('')}</div>
      <p>${x.ket}</p></li>`).join('')||'<li>Belum ada tugas di bulan ini.</li>'}</ul></div>`;
},
tugas(){
  const n=kini(),a=S.tugas.filter(t=>!t.hapus&&polaKini(t).t!=='sekali'&&(!t.akhir||t.akhir>=n)&&(!V.orang||untuk(t)===V.orang)),dekat=kejadian(n,plus(n,70)).filter(belum);
  $('pita').innerHTML=pitaJudul('Tugas <span>rutin</span>','Berulang sendiri sesuai jadwalnya',utamaBtn('baru','Tambah tugas'))+bagianTugas()+saringOrang();
  return `<div class="kolom k1"><section><div class="kep"><h2>${a.length} tugas berulang</h2></div><ul class="rutin">${a.map(t=>{const b=dekat.find(o=>o.t===t);
    return `<li><div><b>${e(t.n)}</b><p>${e(t.ket)}</p>${asalTugas(t)}</div>${bolehAtur(t)?`<button class="tb" data-a="ubah" data-v="${e(t.id)}" aria-label="Ubah ${e(t.n)}">Ubah</button>`:'<i></i>'}<div class="jd">${polaTeks(polaKini(t))}<span> ${b?'Berikutnya '+panjang(b.h)+(libur(b.h)?`, libur ${libur(b.h)}`:''):''}</span></div></li>`}).join('')}</ul>
    ${atur()?'':'<p style="color:var(--redup);margin-top:14px">Jadwal rutin diubah oleh yang memberi, GM, atau Holding.</p>'}</section></div>`;
},
setelan(){
  if(!bolehSetelan()){V.tab='hari';return LAYAR.hari()}
  const k=STAB[V.st]?V.st:'discord',r=stIsi(k),n=k==='discord'&&r?r.kurang.length+r.penuh.length+(r.terakhir?.masalah.length||0):0;muatSetelan(k);
  $('pita').innerHTML=pitaJudul(`Setelan <span>${{discord:'Discord',chip:'brief',cadangan:'cadangan'}[k]}</span>`,!r?'':k==='discord'?!r.siap?'Bot tidak tersambung':n?`${n} perlu dicek`:'Semua berjalan':k==='chip'?'Isian cepat waktu menulis brief inquiry':`${r.jml} cadangan tersimpan`,
    r&&(k==='discord'?r.siap&&utamaBtn('stJalan','Jalankan sekarang'):k==='chip'?utamaBtn('stChipBaru','Tambah pilihan'):utamaBtn('stCadang',V.stSibuk?'Menyalin…':'Cadangkan sekarang')))
    +`<div class="saring" role="group" aria-label="Isi setelan">${Object.entries(STAB).map(([v,t])=>`<button data-a="st" data-v="${v}" aria-pressed="${v===k}">${t}</button>`).join('')}</div>`;
  return r?{discord:layarStDiscord,chip:layarStChip,cadangan:layarStCadangan}[k](r):`<p class="kosong" style="margin-block:28px">${e(ST[k]?.galat||'Mengambil setelan…')}</p>`;
}
};
const perluCek=()=>kejadian(plus(kini(),-120),plus(kini(),60),1).filter(o=>o.d.s&&!o.d.cek&&bolehCek(o.t)).reverse();
function hitung(){
  const [y,m]=V.bln.split('-').map(Number),semua=kejadian(V.bln+'-01',`${V.bln}-${akhirBln(y,m-1)}`).filter(o=>!o.d.lewat),n=kini();
  const orang=orangTampak().map(o=>{const a=semua.filter(x=>untuk(x.t)===o);return {o,n:a.length,ok:a.filter(x=>x.d.s).length,telat:a.filter(x=>!x.d.s&&x.h<n).length}}).filter(x=>x.n);
  const per=S.tugas.map(t=>{const a=semua.filter(o=>o.t===t),sl=a.filter(o=>o.d.s),tp=sl.filter(o=>o.d.s<=o.h).length,tl=a.filter(o=>!o.d.s&&o.h<n).length,nt=a.length-sl.length-tl;
    return {t,a,ok:sl.length,ket:[tp&&`${tp} tepat waktu`,sl.length-tp&&`${sl.length-tp} selesai telat`,tl&&`${tl} terlambat`,nt&&`${nt} belum waktunya`].filter(Boolean).join(', ')}}).filter(x=>x.a.length);
  return {semua,orang,per,ok:semua.filter(o=>o.d.s).length,telat:semua.filter(o=>!o.d.s&&o.h<n).length,nanti:semua.filter(o=>!o.d.s&&o.h>=n).length};
}

function gambar(){
  gambarBaru();
  if(!S){
    $('nav').innerHTML=$('siapa').innerHTML='';
    if(TOKEN){$('pita').innerHTML=pitaJudul('Memuat',GALAT_MASUK||(PUTUS?'Belum tersambung, dicoba lagi sebentar lagi':'Mengambil daftar tugas'));$('app').innerHTML='';return}
    $('pita').innerHTML=pitaJudul('Masuk','Daftar tugas toko');
    $('app').innerHTML=`<form class="masuk" id="f-masuk"><label for="f-pin">PIN 6 angka<input id="f-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" ${SEDANG_MASUK?'disabled':''}></label>
      ${GALAT_MASUK?`<p class="galat" role="alert">${e(GALAT_MASUK)}</p>`:''}<button class="tb utama" ${SEDANG_MASUK?'disabled':''}>${SEDANG_MASUK?'Memeriksa…':'Masuk'}</button>
      <p>Belum punya PIN? Minta ke yang memegang Revolt Hub.</p></form>`;
    return;
  }
  if(V.orang&&!orangTampak().includes(V.orang))V.orang='';
  const f=document.activeElement,sel=f?.dataset?.a&&!f.closest('dialog')&&`[data-a="${f.dataset.a}"]${f.dataset.v?`[data-v="${CSS.escape(f.dataset.v)}"]`:''}`;
  $('nav').innerHTML=[['hari','Hari ini'],['order','Order'],['stok','Toko'],['konten','Konten'],['rapat','Meeting'],['kalender','Tugas']].map(([k,t])=>`<button data-a="tab" data-v="${k}" ${({tugas:'kalender',rekap:'kalender',inquiry:'order',uang:'order',vendor:'order',pesanan:'stok',katalog:'stok',promo:'stok',ongkir:'stok',setoran:'konten'}[V.tab]||V.tab)===k?'aria-current="page"':''}>${t}</button>`).join('');
  $('siapa').innerHTML=`<button data-a="akun" ${V.tab==='setelan'?'aria-current="page"':''}>${e(nm(S.saya))} <small>${e(S.orang[S.saya]?.j)}</small></button>`;
  $('app').innerHTML=LAYAR[V.tab]();
  ({stok:isiStok,pesanan:isiPesanan,katalog:()=>{isiCustom();isiAks()},ongkir:isiKota,uang:isiUang,setelan:isiChip})[V.tab]?.();
  if(sel)document.querySelector(sel)?.focus({preventScroll:true});
  setTimeout(()=>document.body.classList.add('sudah'),900);
}
function gambarAntre(){
  const n=ANTRE.length;
  $('antre').innerHTML=(S&&UNGGAH?`<p class="isi u"><button data-a="setorBaru">${kabarU()}</button>${UNGGAH.aktif?' TDL jangan ditutup dulu.':''}</p>`:'')+(S&&PUTUS?`<p class="isi">${n?`${n} isian belum terkirim. Tersimpan di sini, dikirim otomatis begitu tersambung.`:`Belum tersambung. Yang tampil data terakhir${SAMPAI?' jam '+SAMPAI:''}.`}</p>`:'');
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
/* Tugas yang dikerjakan di halaman lain punya pintunya sendiri. */
const pintuTugas=t=>({opname:'<div class="aksi"><button class="tb" data-a="bukaOpname">Buka stok yang belum dihitung</button></div>',konten:'<div class="aksi"><button class="tb" data-a="bukaKonten">Buka setoran konten</button></div>'}[t.id]||'');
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
const bawahan=()=>Object.keys(S.orang).filter(o=>atasan(S.saya,o)).sort((a,b)=>TINGKAT[a]-TINGKAT[b]);
function dlgOrder(o){
  const f=M.d,p=posisi(o),i=STEP.indexOf(p),pilih=(id,k,t)=>`<label for="${id}">${t}<select id="${id}" data-f="${k}">${STEP.map(s=>`<option ${s===f[k]?'selected':''}>${s}</option>`).join('')}</select></label>`;
  const jj=JEJAK[o.id+'|'+o.st],tj=tujuan(o,f.k),isiDia=bolehCatat();
  if(!tj.includes(f.l))f.l='';
  // Perpindahan yang dibuat dari sini sudah punya catatannya sendiri.
  const riw=[...o.log,...(jj?.jejak||[]).filter(x=>!o.log.some(l=>l.l&&l.d===x.d&&l.k===x.k&&l.tgl===x.tgl)).map(x=>({...x,hub:1}))].sort((a,b)=>a.tgl+a.jam<b.tgl+b.jam?-1:a.tgl+a.jam>b.tgl+b.jam?1:0).reverse();
  muatJejak(o);
  return `<div class="dl"><header><div><h2 id="dj">${e(o.n||o.id)}</h2><p>${e(isiOrder(o))}. ${e(o.id)}. ${e(dueOrder(o))}</p></div>${tutupBtn}</header>
    <div class="lb"><div class="rel" aria-hidden="true">${STEP.map((s,j)=>`<i class="${j<=i?'ya':''}"></i>`).join('')}</div><span>${p}, step ${i+1} dari ${STEP.length}</span>${p!==o.st?`<small>Kartu Trello-nya masih di ${o.st}.</small>`:''}</div>
    <div class="lb">Kartu Trello<div class="cip">${isiDia?`<button data-a="bukaDue" aria-expanded="${!!M.dl}" aria-pressed="${!!M.dl}">Ubah deadline</button>`:''}<button data-a="kartu">Lihat isi kartu</button></div></div>
    ${cipKerja(o.id)}
    ${!isiDia?`<div class="aksi"><button class="tb utama" data-a="ingatOrder" data-v="${e(o.id)}">Ingatkan</button></div>`:`${M.dl?dlgDue(o):''}
    <div class="dua">${pilih('f-dari','d','Dari step')}${pilih('f-ke','k','Sekarang di step')}</div>
    ${tj.length?`<label for="f-list">Pindahkan kartu Trello<select id="f-list" data-f="l"><option value="">Tidak, biarkan di ${e(f.k===o.st&&jj?.list?namaList(jj.list):o.st)}</option>${tj.map(l=>`<option value="${l}" ${f.l===l?'selected':''}>Pindah ke ${e(namaList(l))}</option>`).join('')}</select>${f.l?`<small>Kartu Trello ikut pindah. Kalau vendornya Radja, channel Discord-nya dapat kabar.${f.l==='SHIPPED'?' Order ini lalu keluar dari daftar.':''}</small>`:''}</label>`:''}
    <div class="lb">Kabar dari<div class="cip">${KABAR.map(s=>`<button data-a="kabarDari" data-v="${s}" aria-pressed="${f.s===s}">${s}</button>`).join('')}</div></div>
    <label for="f-sudah">Sudah apa<textarea id="f-sudah" data-f="x" maxlength="1000" placeholder="Misalnya preview kedua sudah dikirim, tunggu jawaban customer">${e(f.x)}</textarea></label>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanLog">Simpan ke logbook</button>${bawahan().length?`<button class="tb tipis" data-a="ingatOrder" data-v="${e(o.id)}">Ingatkan</button>`:''}</div>`}
    ${daftarIngat(ingatan('o',o.id))}
    <div class="lb">Logbook${riw.length?`<ul class="log">${riw.map(l=>`<li class="${l.hub?'hub':''}"><b>${arah(l)}</b>${l.x?`<p>${e(l.x)}</p>`:''}<span>${panjang(l.tgl)} ${e(l.jam)}, ${l.hub?(l.d?'pindah di hub':'order dibuat'):e(nm(l.o))+(l.s?`, kabar dari ${e(l.s)}`:'')+(l.l?`, kartu pindah ke ${e(namaList(l.l))}`:'')}</span>${isiDia&&!l.hub&&(l.o===S.saya||atasan(S.saya,l.o))?`<button class="taut" data-a="hapusLog" data-v="${e(l.id)}">Hapus</button>`:''}</li>`).join('')}</ul>`:'<small>Belum ada catatan.</small>'}</div></div>`;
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
  else{m.isi=r;const t=TULISAN[m.k];m.t=t?.h===r.h?t.t:[...r.t];m.ubah=bolehCatat()&&t?.h===r.h}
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
      <div class="aksi">${r.t.length&&bolehCatat()?'<button class="tb utama" data-a="ubahKartu">Ubah isi kartu</button>':''}${r.url?`<a class="tb tipis" href="${e(r.url)}" target="_blank" rel="noopener noreferrer">Buka di Trello</a>`:''}</div>`}
    <button class="taut" data-a="keOrder">Kembali ke order</button></div>`;
}
/* ── jendela konten ── */
const salinKonten=k=>Object.fromEntries(KISI.map(f=>[f,k[f]||'']));
const adaLink=v=>/^https?:\/\/\S+$/i.test(v.trim());
const hurufKonten=v=>`${angka(v.length)} dari 2.200 huruf`;
const simpanDraf=()=>{if(!M?.kotor)return;if(M.j==='konten')KDRAF[M.k||'baru']={d:M.d,asli:M.asli};else if(M.j==='setor')KDRAF[M.k]={d:M.d};else if(M.j==='setorBaru')KDRAF.setorBaru=M;else if(M.j==='kerja'&&M.form==='isi')LDRAF[kunciK(M)]=M;else if(M.j==='vendor')LDRAF['v|'+M.k]={d:M.d};else if(M.j==='uang'&&UJUDUL[M.form])UDRAF[kunciU(M)]={d:M.d,asli:M.asli,rv:M.rv};else if(M.j==='inqBaru'||M.j==='inq'&&M.form)QDRAF[kunciQ(M)]={d:M.d,asli:M.asli,h:M.h,foto:M.foto,u:M.u};
  else if(JTOKO.includes(M.j))TDRAF[kunciT(M)]={d:M.d,asli:M.asli,rv:M.rv,u:M.u}};
function bukaJendelaKonten(k,tg){
  const q=KDRAF[k||'baru'],n=kini(),b=V.kbln||n.slice(0,7),d=k?salinKonten(cariKonten(k)):{tgl:tg||(b===n.slice(0,7)?n:b+'-01'),jam:'',jenis:'',status:'Ide',ide:'',caption:'',link:''};
  M=q?{j:'konten',k,d:{...q.d},asli:q.asli,kotor:true,draf:true}:{j:'konten',k,d,asli:{...d}};
  if(q&&tg)M.d.tgl=tg;
  gambarDlg();$('dlg').scrollTop=0;
}
function dlgKonten(k){
  const f=M.d,[awal,akhir]=kontenBatas(),siapa=k&&k.o?`Terakhir diisi ${e(nm(k.o))}, ${pendek(k.w.slice(0,10))} ${e(k.w.slice(11))}`:'';
  const ingatK=k&&k.status!=='Terposting'&&bawahan().length?`<button class="tb ${bolehCatat()?'tipis':'utama'}" data-a="ingatKonten" data-v="${e(k.id)}">Ingatkan</button>`:'';
  const buka=`<a class="taut" id="b-link" href="${e(adaLink(f.link)?f.link.trim():'#')}" target="_blank" rel="noopener noreferrer" ${adaLink(f.link)?'':'hidden'}>Buka link asset</a>`;
  if(!bolehCatat())return `<div class="dl"><header><div><h2 id="dj">Konten ${pendek(k.tgl)}</h2><p>${panjang(k.tgl)}${jamTeks(k)}. ${e(k.jenis)}</p></div>${tutupBtn}</header>
    <div class="lb">${batangKonten(k.status)}<span>${statusKonten(k)}</span>${siapa?`<small>${siapa}</small>`:''}</div>
    <div class="lb">Ide<p class="isi-kartu">${e(k.ide)}</p></div>
    <div class="lb">Caption${k.caption?`<p class="isi-kartu">${e(k.caption)}</p>`:'<small>Belum ditulis.</small>'}</div>
    <div class="lb">Link asset${adaLink(k.link)?buka:'<small>Belum ada.</small>'}</div>
    ${ingatK?`<div class="aksi">${ingatK}</div>`:''}${daftarIngat(ingatan('k',k.id))}</div>`;
  return `<div class="dl"><header><div><h2 id="dj">${k?'Ubah konten':'Tambah konten'}</h2>${siapa?`<p>${siapa}</p>`:''}</div>${tutupBtn}</header>
    ${M.draf?'<p class="draf">Ini isian yang belum sempat disimpan. <button class="taut" data-a="buangDraf">Buang isian ini</button></p>':''}
    <div class="lb">Status<div class="cip empat">${KSTATUS.map(s=>`<button data-a="statusKonten" data-v="${s}" aria-pressed="${f.status===s}">${s}</button>`).join('')}</div></div>
    <div class="dua"><label for="f-ktgl">Tanggal posting<input type="date" id="f-ktgl" data-f="tgl" value="${e(f.tgl)}" min="${awal}" max="${akhir}"></label>
    <label for="f-kjam">Jam posting<input type="time" id="f-kjam" data-f="jam" value="${e(f.jam)}"></label></div>
    <label for="f-kjenis">Jenis<select id="f-kjenis" data-f="jenis">${f.jenis?'':'<option value="" selected>Pilih jenisnya</option>'}${[...KJENIS,...(f.jenis&&!KJENIS.includes(f.jenis)?[f.jenis]:[])].map(j=>`<option ${f.jenis===j?'selected':''}>${e(j)}</option>`).join('')}</select></label>
    <label for="f-kide">Ide<textarea id="f-kide" class="tulis" data-f="ide" maxlength="2000" placeholder="Misalnya proses jahit tote bag, detail jahitannya">${e(f.ide)}</textarea></label>
    <div class="lb"><label for="f-kap">Caption<textarea id="f-kap" class="tulis" data-f="caption" maxlength="2200" rows="6" placeholder="Boleh menyusul">${e(f.caption)}</textarea></label>
      <div class="kiri-kanan"><small id="n-kap">${hurufKonten(f.caption)}</small><button class="taut" id="b-kap" data-a="salinCaption"${f.caption.trim()?'':' hidden'}>Salin caption</button></div></div>
    <div class="lb"><label for="f-klink">Link asset<input type="url" id="f-klink" data-f="link" maxlength="1000" autocomplete="off" placeholder="Boleh menyusul" value="${e(f.link)}"></label>${buka}</div>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    <div class="aksi"><button class="tb utama" data-a="simpanKonten">Simpan</button>${ingatK}${k?`<button class="tb tipis" data-a="hapusKonten">${M.yakin?'Yakin, hapus':'Hapus'}</button>`:''}</div>
    ${k?daftarIngat(ingatan('k',k.id)):''}</div>`;
}
/* ── jendela setoran konten ── */
const ukurS=u=>u<1048576?`${Math.max(1,Math.round(u/1024))} KB`:`${(u/1048576).toFixed(u<1e7?1:0).replace('.',',')} MB`;
const tujuanS=f=>['s','f'].filter(t=>f[t]).map(t=>TUJUAN[t]).join(' dan ');
const isiPilih=d=>({c:d.c||'',p:Object.fromEntries(d.file.map(f=>[f.i,{s:f.s||0,f:f.f||0,x:f.x||''}]))});
function siapkanSetor(d){
  if(!M.kotor){M.d=isiPilih(d);return}
  const p=isiPilih(d).p;for(const f of d.file)M.d.p[f.i]||=p[f.i];               // file yang baru masuk selagi memilih
}
const kepalaS=(j,k)=>`<header><div><h2 id="dj">${j}</h2><p>${k}</p></div>${tutupBtn}</header>`;
const ubinS=(a,ket)=>`<ul class="ubin tiga">${a.map(f=>{const k=ket?.(f)||'';return `<li><button data-a="lihatS" data-v="${e(f.i)}" aria-label="Lihat ${e(f.n)}${k?', '+e(k):''}">${petakS(f,400,k?`<b>${e(k)}</b>`:'')}</button></li>`}).join('')}</ul>`;
function dlgSetor(d){
  if(M.lihat&&d.file.some(f=>f.i===M.lihat))return dlgFileS(d);
  M.lihat='';
  const kep=kepalaS(e(namaSetor(d)),`${d.file.length} file dari ${d.o===S.saya?'kamu':e(nm(d.o))}, ${waktuS(d.tgl+' '+d.jam)}. ${e(stSetor(d))}`),galat=M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:'';
  if(S.saya===PEMILIH){
    const p=M.d.p,n=d.file.reduce((s,f)=>s+!!p[f.i].s+!!p[f.i].f,0),kirim=perluPilih(d)||M.kotor;
    return `<div class="dl">${kep}
      ${M.draf?'<p class="draf">Pilihan ini belum dikirim. <button class="taut" data-a="buangSetor">Buang pilihan ini</button></p>':''}
      <p>Ketuk fotonya, lalu pilih untuk story atau feed. Yang tidak dipakai lewati saja.</p>
      ${ubinS(d.file,f=>{const z=p[f.i],t=tujuanS(z);return t&&t+(z.x.trim()?', ada catatan':'')})}
      <label for="f-sc">Catatan untuk semua<textarea id="f-sc" data-f="c" maxlength="500" placeholder="Boleh kosong. Misalnya yang untuk feed jadikan satu carousel">${e(M.d.c)}</textarea></label>${galat}
      <div class="aksi" id="s-kirim" ${kirim?'':'hidden'}><button class="tb utama" data-a="kirimS">${d.pl&&!perluPilih(d)?'Simpan perubahan':n?`Kirim ${n} pilihan ke ${nm(PEMOSTING)}`:'Selesai, tidak ada yang dipakai'}</button></div>${kirim?'':`<small id="s-sudah">Terkirim ke ${nm(PEMOSTING)} ${waktuS(d.pl)}. Masih bisa diubah.</small>`}
      ${daftarIngat(ingatan('s',d.id))}</div>`;
  }
  const isiDia=S.saya===PEMOSTING,sisa=d.file.filter(f=>!f.s&&!f.f),baru=perluPilih(d);
  const satuS=([f,t])=>`<li class="${f['p'+t]?'ok':''}"><button data-a="lihatS" data-v="${e(f.i)}" aria-label="Lihat ${e(f.n)}">${petakS(f,400)}</button><div>${f.x?`<p>${e(f.x)}</p>`:'<p class="nihil">Tanpa catatan</p>'}
      ${f['p'+t]?`<small>Sudah diposting ${waktuS(f['p'+t])}</small>`:''}
      ${isiDia?`<div class="aksi">${f['p'+t]?`<button class="taut" data-a="batalPosS" data-v="${e(f.i)}|${t}">Batalkan</button>`:`<button class="tb utama" data-a="posS" data-v="${e(f.i)}|${t}">Sudah diposting</button><a class="tb tipis" href="https://drive.google.com/uc?export=download&amp;id=${encodeURIComponent(f.g)}" target="_blank" rel="noopener noreferrer">Ambil file</a>`}</div>`:''}</div></li>`;
  return `<div class="dl">${kep}
    ${d.c?`<div class="lb">Catatan ${e(nm(PEMILIH))}<p class="isi-kartu">${e(d.c)}</p></div>`:''}
    ${['s','f'].map(t=>[t,pilihanS(d).filter(x=>x[1]===t).sort((a,b)=>!!a[0]['p'+t]-!!b[0]['p'+t])]).filter(x=>x[1].length).map(([t,a])=>`<div class="lb">Untuk ${TUJUAN[t].toLowerCase()} (${a.length})<ul class="pilS">${a.map(satuS).join('')}</ul></div>`).join('')}
    ${sisa.length?`<div class="lb">${d.pl?baru?'Belum dipilih dan tidak dipilih':'Tidak dipilih':'Isinya'} (${sisa.length})${ubinS(sisa)}</div>`:''}${galat}
    ${!bolehCatat()&&giliranS(d)?`<div class="aksi"><button class="tb utama" data-a="ingatSetor" data-v="${e(d.id)}">Ingatkan ${e(nm(giliranS(d)))}</button></div>`:''}
    ${daftarIngat(ingatan('s',d.id))}</div>`;
}
/* Satu file, besar. Ucil memilih dan menulis catatannya di sini. */
function dlgFileS(d){
  const i=d.file.findIndex(f=>f.i===M.lihat),f=d.file[i],z=M.d.p[f.i],pilih=S.saya===PEMILIH,akhir=i===d.file.length-1;
  return `<div class="dl">${kepalaS(`File ${i+1} dari ${d.file.length}`,`${e(f.n)}, ${ukurS(f.u)}`)}
    ${f.v?`<div class="besar"><iframe src="https://drive.google.com/file/d/${encodeURIComponent(f.g)}/preview" title="Video ${e(f.n)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div><a class="taut" href="https://drive.google.com/file/d/${encodeURIComponent(f.g)}/view" target="_blank" rel="noopener noreferrer">Tidak mau putar? Buka di Drive</a>`:`<div class="besar">${petakS(f,1600)}</div>`}
    ${pilih?`<div class="lb">Pakai untuk<div class="cip">${['s','f'].map(t=>`<button data-a="pilihS" data-v="${t}" aria-pressed="${!!z[t]}" ${f['p'+t]?'disabled':''}>${TUJUAN[t]}${f['p'+t]?', sudah diposting':''}</button>`).join('')}</div></div>
      ${z.s||z.f?`<label for="f-sx">Catatan untuk ${e(nm(PEMOSTING))}<textarea id="f-sx" data-sx="${e(f.i)}" maxlength="500" placeholder="Misalnya tambah teks: Dibuat dari selembar kulit">${e(z.x)}</textarea></label>`:''}`
    :f.s||f.f?`<div class="lb">Dipilih untuk ${tujuanS(f).toLowerCase()}<p class="isi-kartu">${e(f.x||'Tanpa catatan')}</p></div>`:''}
    <div class="aksi"><button class="tb tipis" data-a="geserS" data-v="-1" ${i?'':'disabled'}>Sebelumnya</button><button class="tb utama" data-a="geserS" data-v="1">${akhir?'Selesai melihat':'Berikutnya'}</button></div>
    <div class="kiri-kanan"><button class="taut" data-a="geserS" data-v="0">Kembali ke semua file</button>${d.o===S.saya&&!f.s&&!f.f?`<button class="taut" data-a="hapusS">${M.yakin===f.i?'Yakin, hapus':'Hapus file ini'}</button>`:''}</div></div>`;
}
/* ── mengunggah setoran ──
   Dikirim per potong, dua file bersamaan. Jalan terus selama TDL terbuka, juga
   kalau jendelanya ditutup. Yang sudah masuk tidak hilang kalau sisanya gagal. */
let UNGGAH=null;                                     // {k,j,a:[{i,f,n,m,u,v,p,st,galat}],aktif}
const SETOR_FILE=30,SETOR_BYTE=500*1048576,SEKALI=8*1048576;
const TIPE={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif',mp4:'video/mp4',mov:'video/quicktime',m4v:'video/x-m4v',webm:'video/webm','3gp':'video/3gpp'};
const tipeS=f=>/^(image|video)\/(?!svg)/.test(f.type)?f.type.split(';')[0].toLowerCase():TIPE[f.name.split('.').pop().toLowerCase()]||'';
const majuU=()=>{const a=UNGGAH.a,n=a.reduce((s,x)=>s+x.u,0);return Math.min(99,Math.floor(a.reduce((s,x)=>s+(x.st==='jadi'?x.u:x.p),0)/n*100))};
const kabarU=()=>{const a=UNGGAH.a,j=a.filter(x=>x.st==='jadi').length,g=a.filter(x=>x.st==='gagal').length;
  return UNGGAH.aktif?`Mengunggah ${a.length} file, ${j} sudah masuk (${majuU()}%)`:`${j} dari ${a.length} file masuk, ${g} gagal`};
function dlgSetorBaru(){
  if(UNGGAH){const a=UNGGAH.a,g=a.filter(x=>x.st==='gagal');
    return `<div class="dl">${kepalaS('Setor file',e(kabarU()))}<progress max="100" value="${majuU()}" aria-label="Kemajuan unggahan"></progress>
      ${UNGGAH.aktif?'<p>Jendela ini boleh ditutup, tapi TDL-nya jangan dulu.</p>':''}
      <ul class="riw">${a.map(x=>`<li><div>${e(x.n)}${x.galat?`<small>${e(x.galat)}</small>`:''}</div><span>${{jadi:'Masuk',gagal:'Gagal',jalan:`${Math.floor(x.p/x.u*100)}%`}[x.st]||'Menunggu'}</span></li>`).join('')}</ul>
      ${UNGGAH.aktif?'':`<div class="aksi"><button class="tb utama" data-a="ulangU">Coba lagi ${g.length} file</button><button class="tb tipis" data-a="buangU">Lewati yang gagal</button></div>`}</div>`}
  const a=M.file,n=a.length;
  return `<div class="dl">${kepalaS('Setor file',`Foto dan video untuk dipilih ${e(nm(PEMILIH))}.`)}
    ${n?`<ul class="ubin tiga">${a.map(x=>`<li><span class="ps${x.v?' vid':''}" data-pi="${x.i}"><span>${e(x.n)}</span>${PRATINJAU.has(x.i)?`<img src="${e(PRATINJAU.get(x.i))}" alt="">`:''}</span><button class="taut" data-a="lepasS" data-v="${x.i}" aria-label="Lepas ${e(x.n)}">Lepas</button></li>`).join('')}</ul>`:''}
    <div class="foto"><input type="file" id="f-setor" accept="image/*,video/*" multiple><label for="f-setor" class="tb ${n?'tipis':'utama'}">${n?'Tambah lagi':'Pilih foto atau video'}</label></div>
    <label for="f-sj">Tentang apa<input id="f-sj" data-f="j" maxlength="100" autocomplete="off" placeholder="Boleh kosong. Misalnya proses jahit tote bag" value="${e(M.d.j)}"></label>
    ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
    ${n?`<div class="aksi"><button class="tb utama" data-a="mulaiS">Setor ${n} file (${ukurS(a.reduce((s,x)=>s+x.u,0))})</button></div>`:'<small>Paling banyak 30 file sekali setor, 500 MB per file. Masuk ke REVOLT HUB, folder Konten.</small>'}</div>`;
}
async function tambahS(berkas){
  const m=M,baru=[];let bukan=0,besar=0;m.galat='';
  for(const f of berkas){
    const t=tipeS(f);if(!t){bukan++;continue}if(!f.size||f.size>SETOR_BYTE){besar++;continue}
    if(m.file.some(x=>x.n===f.name&&x.u===f.size))continue;
    if(m.file.length>=SETOR_FILE){m.galat=`Paling banyak ${SETOR_FILE} file sekali setor. Sisanya setor lagi sesudah ini.`;break}
    const x={i:'f'+skr().toString(36)+acak(),f,n:f.name,m:t,u:f.size,v:t.startsWith('video'),p:0,st:''};m.file.push(x);baru.push(x);
  }
  if(!m.galat)m.galat=[bukan&&`${bukan} file bukan foto atau video.`,besar&&`${besar} file lebih dari 500 MB.`].filter(Boolean).join(' ');
  m.kotor=!!m.file.length||!!m.d.j.trim();if(M===m)gambarDlg();
  for(const x of baru)if(!x.v)try{                                              // satu-satu, supaya HP tidak berat
    PRATINJAU.set(x.i,await kecilkan(x.f,480,.7));
    const w=$('dlg').querySelector(`[data-pi="${x.i}"]`);if(w&&!w.querySelector('img'))w.insertAdjacentHTML('beforeend',`<img src="${e(PRATINJAU.get(x.i))}" alt="">`);
  }catch{}
}
const potongS=b=>new Promise((r,x)=>{const f=new FileReader();f.onload=()=>r(f.result.slice(f.result.indexOf(',')+1).replace(/\+/g,'-').replace(/\//g,'_'));f.onerror=x;f.readAsDataURL(b)});
/* Hasilnya kalimat galat, atau '' kalau sudah masuk. */
async function unggahSatu(U,x){
  const isi={k:U.k,j:U.j,f:{i:x.i,n:x.n,m:x.m,u:x.u}},hidup=()=>UNGGAH===U;let dari=0,besar=4*1048576,putus=0,r=null;
  if(x.ulang)r=await api({a:'setorPosisi',...isi})??undefined;
  for(;;){
    if(!hidup())return 'Dibatalkan.';
    if(r?.keluar){keluarkan('PIN sudah diganti atau sesinya habis. Masukkan PIN lagi.');return 'Dibatalkan.'}
    if(r?.jadi)return '';
    if(r?.tetap)return r.error;
    if(r&&!r.ok||r===undefined){
      if(++putus>8)return r?.error||'Sinyalnya putus.';
      await new Promise(z=>setTimeout(z,Math.min(30,2**putus)*1e3));if(!hidup())return 'Dibatalkan.';
      r=await api({a:'setorPosisi',...isi})??undefined;continue;
    }
    if(r){if(r.lanjut>dari)putus=0;else if(++putus>8)return 'Drive terus menolak file ini.';dari=r.lanjut;x.p=dari;gambarUnggah()}
    const w=Date.now();let b;
    try{b=await potongS(x.f.slice(dari,x.u<=SEKALI?x.u:dari+besar))}catch{return 'File-nya tidak terbaca lagi. Pilih ulang dari HP.'}
    r=await api({a:'setorFile',...isi,dari,isi:b},24e4)??undefined;
    if(r?.ok){const t=Date.now()-w;besar=t<8e3?Math.min(SEKALI,besar*2):t>3e4?Math.max(524288,besar/2):besar}
  }
}
function gambarUnggah(){gambarAntre();if(M?.j==='setorBaru')gambarDlg()}
async function jalanUnggah(){
  const U=UNGGAH;U.aktif=true;let lampu;gambar();gambarUnggah();
  try{lampu=await navigator.wakeLock?.request('screen')}catch{}
  const kerja=async()=>{for(let x;UNGGAH===U&&(x=U.a.find(x=>!x.st));){
    x.st='jalan';x.galat='';gambarUnggah();const g=await unggahSatu(U,x);if(UNGGAH!==U)return;
    x.st=g?'gagal':'jadi';x.galat=g;x.p=g?0:x.u;x.ulang=1;gambarUnggah()}};
  await Promise.all([kerja(),kerja()]);
  try{lampu?.release()}catch{}
  if(UNGGAH!==U)return;
  U.aktif=false;
  if(U.a.every(x=>x.st==='jadi'))selesaiU();else{gambar();gambarUnggah();sinkron()}
}
function selesaiU(){
  const n=UNGGAH.a.filter(x=>x.st==='jadi').length;UNGGAH=null;if(M?.j==='setorBaru')M=null;
  semuanya();gambarAntre();if(n)kabar(`${n} file masuk. ${S.saya===PEMILIH?'Tinggal kamu pilih':`${nm(PEMILIH)} sudah bisa memilih`}`);sinkron();
}
/* ── jendela inquiry ──
   Semua yang disimpan di sini langsung ke server, jadi hasilnya pasti sebelum
   jendelanya berubah. Yang gagal tetap di layar dan boleh ditekan lagi: kuncinya
   sama, jadi tidak pernah dobel. */
const kunciQ=m=>m.j==='inqBaru'?'baru':m.k+'|'+m.form;
const QISI={customer:['nama','phone','email','dob','address'],pesanan:['produk','qty','vendor','spec'],hpp:['hpp'],brief:['brief']};
const QJUDUL={customer:'Ubah customer',pesanan:'Ubah pesanan',hpp:'Isi HPP',brief:'Ubah brief'};
const nomorWa=s=>{const a=String(s).replace(/[^0-9]/g,''),n=a[0]==='0'?'62'+a.slice(1):a[0]==='8'?'62'+a:a;return n.length>9&&n.length<16?n:''};
async function ambilInq(){
  const m=M;m.galat='';m.isi=null;m.form='';gambarDlg();
  const r=await api({a:'inq',k:m.k});if(!S)return;
  if(r?.ok&&r.q)gantiInq(r.q);
  if(M!==m)return;
  if(r?.ok&&r.q)m.isi=r;else m.galat=r?.error||'Belum tersambung. Isi inquiry diambil langsung dari server, jadi perlu internet.';
  gambarDlg();
}
/* Baris daftarnya ikut jawaban server, tanpa menunggu giliran memuat berikutnya. */
function gantiInq(q){
  if(!D.inquiry)return;
  const i=D.inquiry.findIndex(x=>x.id===q.id);if(i<0)D.inquiry.push(q);else D.inquiry[i]=q;
  D.rev='';gudang.tulis('data',D);susun();
  if(!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||document.activeElement.closest('dialog'))gambar();
}
async function kirimInq(p,ok){
  const m=M;if(m.simpan)return;
  m.simpan=p.j;m.galat='';m.basi=0;gambarDlg();
  const r=await api({a:'inqTulis',k:m.k,...p});
  m.simpan='';if(!S)return;
  if(!r?.ok){
    m.galat=r?r.error||'Belum tersimpan.':'Tidak tersambung, jadi belum pasti tersimpan. Tekan lagi, tidak akan dobel.';m.basi=r?.basi;
    if(r)m.ur='';
    if(M===m)gambarDlg();else kabar(m.galat,0,1);
    return;
  }
  delete QDRAF[kunciQ(m)];gantiInq(r.q);
  if(M===m){M={j:'inq',k:r.q.id,isi:r};gambarDlg();if(m.form||m.j==='inqBaru')$('dlg').scrollTop=0}
  kabar(r.info||ok,0,r.info);
}
function bukaFormInq(form){
  const m=M,asli=Object.fromEntries(QISI[form].map(f=>[f,m.isi[f]])),q=QDRAF[m.k+'|'+form];
  M={j:'inq',k:m.k,isi:m.isi,form,...(q?{d:{...q.d},asli:q.asli,h:q.h,kotor:true,draf:true}:{d:{...asli},asli,h:m.isi.h}),c:{}};
  if(form==='brief')muatChip();
  gambarDlg();$('dlg').scrollTop=0;if(form!=='brief')$('dlg').querySelector('.dl [data-f]').focus({preventScroll:true});
}
async function muatChip(){
  if(CHIP)return;
  const r=await api({a:'inqChip'});if(!S||!r?.ok||!Array.isArray(r.bagian))return;
  CHIP=r.bagian.map(b=>({...b,isi:r.isi[b.k]||[]})).filter(b=>b.isi.length);
  if($('isi-cepat'))$('isi-cepat').innerHTML=dlgChip();                         // yang sedang mengetik tidak diganggu
}
/* Pilihan yang dipakai jatuh di barisnya sendiri. Aturannya sama dengan yang dulu
   dipakai hub: ganti = sesudah titik dua, nomor dan titik = butir berikutnya. */
function tulisChip(teks,penanda,cara,nilai){
  const b=teks.split('\n'),i=b.findIndex(t=>t.trimStart().startsWith(penanda));
  if(i<0)return `${teks.trimEnd()}\n- ${nilai}`;
  if(cara==='ganti'){const t=b[i].indexOf(':');b[i]=t<0?`${b[i].trimEnd()} : ${nilai}`:`${b[i].slice(0,t+1)} ${nilai}`;return b.join('\n')}
  let akhir=i,kosong=-1,n=0;
  for(let j=i+1;j<b.length;j++){
    const t=b[j].trim(),no=t.match(/^([0-9]+)[.)]/);
    if(!t)continue;
    if(!no&&!/^[-*•]/.test(t)||/^\*\s*[A-Z]/.test(t)&&cara!=='titik')break;
    akhir=j;if(no)n=Math.max(n,+no[1]);
    if(kosong<0&&/^([0-9]+[.)]|[-*•])$/.test(t))kosong=j;
  }
  if(kosong>=0)b[kosong]=cara==='nomor'?`${b[kosong].trimEnd()} ${nilai}`:`- ${nilai}`;
  else b.splice(akhir+1,0,cara==='nomor'?`${n+1}. ${nilai}`:`- ${nilai}`);
  return b.join('\n');
}
const butirChip=()=>{const b=CHIP?.find(b=>b.k===M.c.k);return [b,b?.isi.find(x=>x.v===M.c.v)]};
function dlgChip(){
  if(!CHIP)return '<small>Memuat pilihan isi cepat…</small>';
  if(!CHIP.length)return '';
  const c=M.c,[b,x]=butirChip(),t=b?.tambahan,sel=(id,k,j,a,kosong)=>`<label for="${id}">${j}<select id="${id}" data-c="${k}"><option value="">${kosong}</option>${a.map(v=>`<option ${c[k]===v?'selected':''}>${e(v)}</option>`).join('')}</select></label>`;
  return `<div class="f-due"><b>Isi cepat</b><div class="dua"><label for="f-ck">Bagian<select id="f-ck" data-c="k"><option value="">Pilih bagian</option>${CHIP.map(z=>`<option value="${e(z.k)}" ${c.k===z.k?'selected':''}>${e(z.j)}</option>`).join('')}</select></label>
    ${b?sel('f-cv','v','Pilihan',b.isi.map(z=>z.v),'Pilih isinya'):''}
    ${x&&t&&t!=='warna'&&x.bahan.length?sel('f-cb','b',t==='benang'?'Ukuran':'Bahan',x.bahan,'Tidak disebut'):''}${x&&t&&x.opsi.length?sel('f-cw','w','Warna',x.opsi,'Tidak disebut'):''}
    ${x&&t==='aksesoris'?`<label for="f-cn">Jumlah<input id="f-cn" data-c="n" inputmode="numeric" maxlength="20" autocomplete="off" placeholder="pcs" value="${e(c.n||'')}"></label>`:''}</div>
    ${x?'<div class="aksi"><button class="tb" data-a="pakaiChip">Masukkan ke brief</button></div>':''}<small role="status">${e(M.cInfo||'Pilih dari daftar, langsung masuk ke barisnya di bawah.')}</small></div>`;
}
/* Isian customer dan pesanan sama persis antara inquiry baru dan yang diubah. */
const formCustomer=f=>`<label for="f-qn">Nama<input id="f-qn" data-f="nama" maxlength="120" autocomplete="off" value="${e(f.nama)}"></label>
    ${isianKontak(f)}`;
const isianKontak=f=>`<label for="f-qh">Nomor HP<input id="f-qh" type="tel" data-f="phone" maxlength="26" autocomplete="off" placeholder="Boleh menyusul" value="${e(f.phone==='-'?'':f.phone)}"></label>
    <div class="dua"><label for="f-qe">Email<input id="f-qe" type="email" data-f="email" maxlength="120" autocomplete="off" placeholder="Boleh menyusul" value="${e(f.email)}"></label>
    <label for="f-ql">Tanggal lahir<input id="f-ql" type="date" data-f="dob" min="1900-01-01" max="${kini()}" value="${e(f.dob)}"></label></div>
    <label for="f-qa">Alamat<textarea id="f-qa" data-f="address" maxlength="500" placeholder="Boleh menyusul">${e(f.address)}</textarea></label>`;
const formPesanan=f=>`<label for="f-qp">Produk<input id="f-qp" data-f="produk" maxlength="200" autocomplete="off" placeholder="Misalnya tas kerja kulit" value="${e(f.produk)}"></label>
    <div class="dua"><label for="f-qq">Jumlah<input id="f-qq" data-f="qty" maxlength="60" autocomplete="off" placeholder="Misalnya 1" value="${e(f.qty)}"></label>
    <label for="f-qv">Vendor<select id="f-qv" data-f="vendor">${VENDOR.map(v=>`<option ${f.vendor===v?'selected':''}>${v}</option>`).join('')}</select></label></div>
    <label for="f-qs">Permintaan customer<textarea id="f-qs" class="tulis" data-f="spec" maxlength="5000" rows="5" placeholder="Bahan, warna, ukuran, detail yang diminta">${e(f.spec)}</textarea></label>`;
const galatInq=()=>M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:'';
const drafInq=()=>M.draf?'<p class="draf">Ini isian yang belum sempat disimpan. <button class="taut" data-a="buangDrafInq">Buang isian ini</button></p>':'';
function dlgInqBaru(){
  const f=M.d,n=M.foto.length;
  return `<div class="dl"><header><div><h2 id="dj">Tambah inquiry</h2><p>Untuk customer yang tidak mengisi form sendiri.</p></div>${tutupBtn}</header>${drafInq()}
    ${formCustomer(f)}${formPesanan(f)}
    <div class="lb">Foto referensi<div class="foto">${M.foto.map((d,i)=>`<img src="${d}" alt="Foto referensi ${i+1}">`).join('')}${n<6?`<input type="file" id="f-qfoto" accept="image/*" multiple><label for="f-qfoto" class="tb tipis">${n?'Tambah foto':'Pilih foto'}</label>`:''}${n?'<button class="taut" data-a="kosongkanFoto">Kosongkan foto</button>':''}</div><small>Paling banyak 6. Disimpan di folder Drive inquiry-nya.</small></div>
    ${galatInq()}<div class="aksi"><button class="tb utama" data-a="simpanInqBaru" ${M.simpan?'disabled':''}>${M.simpan?'Menyimpan…':'Simpan inquiry'}</button></div>
    <small>${f.vendor===RADJA?'Kabar inquiry baru masuk ke Discord, sama seperti dari form customer.':'Vendornya bukan Radja, jadi tidak ada kabar ke Discord.'}</small></div>`;
}
function dlgInqForm(r){
  const f=M.d,k=M.form,q=r.q;
  return `<div class="dl"><header><div><h2 id="dj">${k==='hpp'&&r.hpp?'Ubah HPP':QJUDUL[k]}</h2><p>${e(r.nama||q.id)}. ${e(isiInq(q))}</p></div>${tutupBtn}</header>${drafInq()}
    ${k==='customer'?formCustomer(f)+(r.dobTeks&&!r.dob?`<small>Tanggal lahir yang tercatat: ${e(r.dobTeks)}</small>`:''):k==='pesanan'?formPesanan(f)
    :k==='hpp'?`<label for="f-qhpp">HPP dari ${e(q.v)}<textarea id="f-qhpp" class="tulis" data-f="hpp" maxlength="3000" rows="3" placeholder="Misalnya 75.000/pcs">${e(f.hpp)}</textarea></label>
      <small>Baris pertama memuat angkanya, rinciannya boleh di bawahnya.${q.r&&!q.h&&q.v===RADJA?' Channel Discord-nya pindah ke PRICING DONE. Angkanya tidak ikut dikirim.':''}</small>`
    :`<div id="isi-cepat">${dlgChip()}</div><label for="f-qb">Brief<textarea id="f-qb" class="tulis" data-f="brief" rows="${Math.min(30,barisIsi(f.brief))}">${e(f.brief)}</textarea></label>
      ${f.brief!==r.auto?'<button class="taut" data-a="susunInq">Susun ulang dari data inquiry</button>':''}
      <small>Dipakai untuk brief ke vendor dan isi kartu Trello. Jangan tulis nomor HP atau alamat customer di sini.${r.tahan?` ${r.tahan} baris harga jual dan DP tidak ditampilkan, dan tetap tersimpan.`:''}</small>`}
    ${galatInq()}<div class="aksi"><button class="tb utama" data-a="simpanInq" ${M.simpan?'disabled':''}>${M.simpan?'Menyimpan…':'Simpan'}</button><button class="tb tipis" data-a="${M.basi?'ambilInq':'batalInq'}" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button></div></div>`;
}
/* Satu langkah berikutnya, supaya jelas tombol mana yang ditekan sekarang. */
function langkahInq(q,r){
  const t=tahapInq(q),radja=q.v===RADJA,order=y=>`<button class="tb ${y?'utama':'tipis'}" data-a="yakinInq" data-v="jadi">Jadikan order</button>`,ya=(a,v,x)=>`<div class="aksi"><button class="tb utama" data-a="${a}" data-v="${v}" ${M.simpan?'disabled':''}>${M.simpan?'Memproses…':x}</button><button class="tb tipis" data-a="yakinInq" data-v="" ${M.simpan?'disabled':''}>Tidak jadi</button></div>`;
  const kotak=(j,x,b)=>`<div class="f-due"><b>${j}</b><p>${x}</p>${b}</div>`,y=M.yakin;
  if(y==='radja')return kotak(q.r?'Kirim ulang brief ke Radja?':'Kirim ke Radja sekarang?',`Radja langsung dapat kabar di Discord, lengkap dengan foto referensinya. ${r.rapi?'Pastikan briefnya tidak memuat nomor HP atau alamat customer.':'Briefnya belum dirapikan, jadi yang terkirim tulisan customer apa adanya. Pastikan tidak ada nomor HP atau alamat di dalamnya.'}`,ya('radjaInq','','Ya, kirim'));
  if(y==='jadi')return kotak('Jadikan order sekarang?',`Kartu Trello baru dibuat dari brief ini${q.h?'':', walau HPP-nya belum diisi'}. Sesudah itu brief dan pesanannya diubah dari kartu ordernya.`,ya('jadiInq','','Ya, jadikan order'));
  if(y==='Batal'||y==='Ditolak')return kotak(y==='Batal'?'Batalkan inquiry ini?':'Tandai ditolak?',q.r&&radja?'Radja dikabari kalau inquiry ini tidak perlu dikerjakan, dan channel-nya pindah ke CANCEL.':'Pindah ke saringan Batal. Masih bisa dibuka lagi.',ya('statusInq',y,y==='Batal'?'Ya, batalkan':'Ya, tandai ditolak'));
  return t===0?kotak('Berikutnya: minta harga',`Brief dan foto referensinya dikirim ke ${e(q.v)} lewat Discord.`,`<div class="aksi"><button class="tb utama" data-a="yakinInq" data-v="radja">Kirim ke Radja</button>${order()}</div>`)
    :t===1?kotak('Berikutnya: isi HPP',radja?'Briefnya sudah dikirim. Isi begitu harganya dijawab.':`${e(q.v)} tidak lewat Discord. Tanyakan sendiri, lalu isi harganya.`,`<div class="aksi"><button class="tb utama" data-a="formInq" data-v="hpp">Isi HPP</button>${order()}</div>`)
    :kotak('Berikutnya: jadikan order','Kalau customer sudah setuju, buat kartu ordernya. Harga jual dan DP diisi sesudahnya, di menu Order bagian Uang.',`<div class="aksi">${order(1)}</div>`);
}
function dlgInq(q){
  const r=M.isi,isiDia=bolehCatat(),aktif=inqAktif(q),jadi=q.st==='Jadi Order',o=jadi&&q.c&&cariOrder(q.c),ingat=aktif&&bawahan().length?`<button class="tb ${isiDia?'tipis':'utama'}" data-a="ingatInq" data-v="${e(q.id)}">Ingatkan</button>`:'';
  const kepala=(j,form,bisa=isiDia)=>`<div class="kiri-kanan"><span>${j}</span>${bisa?`<button class="taut" data-a="formInq" data-v="${form}">${form==='hpp'&&r.hpp?'Ubah HPP':QJUDUL[form]}</button>`:''}</div>`;
  const data=(t,v,x='')=>`<li>${t}<div>${v?e(v):'<span>Belum ada</span>'}${x}</div></li>`,wa=r&&nomorWa(r.phone);
  return `<div class="dl"><header><div><h2 id="dj">${e(r?.nama||q.n||q.id)}</h2><p>${e(isiInq(q))}. ${e(q.id)}. ${e(stInq(q))}</p></div>${tutupBtn}</header>
    ${!r?(M.galat?`${galatInq()}<div class="aksi"><button class="tb utama" data-a="ambilInq">Coba lagi</button></div>`:'<p class="kosong">Mengambil isi inquiry…</p>'):`
    ${aktif||jadi?`<div class="lb"><span class="rel empat" aria-hidden="true">${[0,1,2,3].map(i=>`<i class="${i<=tahapInq(q)?'ya':''}"></i>`).join('')}</span><span>${e(namaTahap(q))}, tahap ${tahapInq(q)+1} dari 4</span></div>`:''}
    ${galatInq()}${isiDia&&(aktif||M.yakin)?langkahInq(q,r):''}${!isiDia&&ingat?`<div class="aksi">${ingat}</div>`:''}
    ${jadi?(o?`<div class="aksi"><button class="tb utama" data-a="order" data-v="${e(o.id)}">Lihat order</button></div>`:`<p class="draf">Ordernya belum masuk daftar Berjalan, atau sudah dikirim.${r.url?` <a class="taut" href="${e(r.url)}" target="_blank" rel="noopener noreferrer">Buka kartunya</a>`:''}</p>`):isiDia?`<div class="lb"><span role="status">Status${M.simpan==='simpan'&&!M.yakin?'. Menyimpan…':''}</span><div class="cip empat">${Object.keys(ISTATUS).slice(0,4).map(s=>`<button data-a="pilihStatusInq" data-v="${s}" aria-pressed="${q.st===s}" ${M.simpan?'disabled':''}>${ISTATUS[s]}</button>`).join('')}</div></div>`:''}
    <div class="lb">${kepala('Customer','customer')}<ul class="riw dt">${data('Nomor HP',r.phone==='-'?'':r.phone,wa?`<a class="taut" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">Chat WhatsApp</a>`:'')}${data('Email',r.email)}${data('Tanggal lahir',r.dob?`${pendek(r.dob)} ${r.dob.slice(0,4)}`:r.dobTeks)}${data('Alamat',r.address)}</ul></div>
    <div class="lb">${kepala('Pesanan','pesanan',isiDia&&aktif)}<ul class="riw dt">${data('Produk',r.produk)}${data('Jumlah',r.qty)}${data('Vendor',r.vendor)}</ul>
      <small>Permintaan customer</small>${r.spec?`<p class="isi-kartu">${e(r.spec)}</p>`:'<small>Belum ditulis.</small>'}${r.folder?`<a class="taut" href="${e(r.folder)}" target="_blank" rel="noopener noreferrer">Buka foto referensi</a>`:''}</div>
    <div class="lb">${kepala('HPP','hpp',isiDia&&aktif&&tahapInq(q)!==1)}${r.hpp?`<p class="isi-kartu">${e(r.hpp)}</p>`:'<small>Belum ada.</small>'}</div>
    <div class="lb">${kepala('Brief untuk vendor','brief',isiDia&&aktif)}${r.rapi?'':'<small>Belum dirapikan. Ini susunan otomatis dari isian customer.</small>'}<p class="isi-kartu">${e(r.brief.replace(/\*\*/g,''))}</p>${isiDia&&aktif&&q.r&&q.v===RADJA?'<button class="taut" data-a="yakinInq" data-v="radja">Kirim ulang ke Radja</button>':''}</div>
    ${isiDia&&ingat?`<div class="aksi">${ingat}</div>`:''}${daftarIngat(ingatan('q',q.id))}
    ${q.w?`<small>Terakhir diubah ${e(nm(q.o))}, ${pendek(q.w.slice(0,10))} ${e(q.w.slice(11))}</small>`:''}`}</div>`;
}
/* ── jendela toko ── */
const tungguToko=()=>`<p class="kosong" style="margin-block:28px">${e(GALAT_TOKO||'Mengambil isi web…')}</p>`;
const drafT=()=>M.draf?'<p class="draf">Ini isian yang belum sempat disimpan. <button class="taut" data-a="buangDrafT">Buang isian ini</button></p>':'';
const uangT=(id,k,t,x='')=>`<label for="${id}">${t}<input id="${id}" data-u="${k}" inputmode="numeric" maxlength="13" autocomplete="off" value="${e(M.d[k])}">${x?`<small>${x}</small>`:''}</label>`;
const teksT=(id,k,t,maks,x='',p='')=>`<label for="${id}">${t}<input id="${id}" data-f="${k}" maxlength="${maks}" autocomplete="off" placeholder="${p}" value="${e(M.d[k])}">${x?`<small>${x}</small>`:''}</label>`;
const masaT=()=>`<div class="dua"><label for="f-tdari">Mulai<input type="date" id="f-tdari" data-f="dari" value="${e(M.d.dari)}"><small>Kosong: langsung mulai.</small></label><label for="f-tsampai">Sampai<input type="date" id="f-tsampai" data-f="sampai" value="${e(M.d.sampai)}"><small>Kosong: tanpa batas.</small></label></div>`;
const kakiT=(a,t,x='')=>`${galatInq()}<div class="aksi"><button class="tb utama" data-a="${a}" ${M.simpan||M.unggah?'disabled':''}>${M.simpan?'Menyimpan…':M.unggah?'Mengunggah foto…':t}</button>${x}</div>`;
const hapusT=t=>`<button class="tb tipis" data-a="hapusToko" ${M.simpan?'disabled':''}>${M.yakin?'Yakin, hapus':t}</button>`;
const pilihT=(a,v,on,t)=>`<button data-a="${a}" data-v="${v}" aria-pressed="${!!on}">${t}</button>`;
const kepalaT=(j,p)=>`<header><div><h2 id="dj">${j}</h2>${p?`<p>${p}</p>`:''}</div>${tutupBtn}</header>`;
const dataT=(t,v)=>`<li>${t}<div>${v}</div></li>`;

function dlgPesanan(p){
  const isiDia=bolehCatat(),ingat=pesananAktif(p)&&bawahan().length?`<div class="aksi"><button class="tb ${isiDia?'tipis':'utama'}" data-a="ingatPesanan" data-v="${e(p.id)}">Ingatkan</button></div>`:'';
  return `<div class="dl">${kepalaT(e(p.id),`Masuk ${panjang(p.tgl)} ${e(p.jam)}`)}
    ${isiDia?`<div class="lb">Status<div class="cip empat">${WSTATUS.map(s=>pilihT('statusPesanan',s,p.st===s,s)).join('')}</div></div>`:`<div class="lb">Status<span>${e(p.st)}</span></div>`}
    <div class="lb">Isi pesanan<ul class="riw">${p.x.split('; ').map(b=>`<li><div>${e(b)}</div></li>`).join('')}</ul></div>
    <ul class="riw dt">${p.sub!==p.t&&p.t!=='Rp 0'?dataT('Subtotal',e(p.sub)):''}${p.v?dataT('Voucher',e(p.v)):''}${p.ko?dataT('Ongkir',e(p.ko)):''}${dataT('Total',`<strong>${e(totalW(p))}</strong>`)}</ul>
    <a class="taut" href="../toko/pesanan.html?n=${encodeURIComponent(p.id)}" target="_blank" rel="noopener noreferrer">Lihat gambar pesanannya</a>
    <small>Nama, nomor HP, dan alamat pembeli ada di chat WhatsApp-nya, tidak disimpan di sini.${isiDia?' Stok tidak berkurang sendiri. Catat yang terjual di bagian Stok.':''}</small>
    ${ingat}${daftarIngat(ingatan('w',p.id))}${p.o?`<small>Terakhir diubah ${e(nm(p.o))}, ${tglT(p.w.slice(0,10))} ${e(p.w.slice(11))}</small>`:''}</div>`;
}
/* Produk dilihat dulu, lalu diubah per bagian. Yang terkirim cuma bagian itu. */
const PJUDUL={harga:'Ubah harga',warna:'Ubah warna dan foto',detail:'Ubah foto detail',ukuran:'Ubah ukuran',nama:'Ubah nama',paket:'Ubah paket kirim'},ARTI={'':'Tidak dipakai',t:'Lingkar telapak',p:'Panjang sabuk'};
const formT={harga:p=>({harga:ribu(p.harga),dj:p.dj,dv:ribu(p.dv),dari:p.dari||'',sampai:p.sampai||''}),warna:p=>({warna:p.warna,awal:p.awal}),detail:p=>({df:p.df||[]}),ukuran:p=>({uj:p.uj,uk:p.uk}),
  nama:p=>({n:p.n,k:p.k,ket:p.ket,en:p.en}),paket:p=>({g:ribu(p.g),...Object.fromEntries([0,1,2].map(i=>['d'+i,p.d[i]?String(p.d[i]).replace('.',','):'']))})};
const hargaBaru=(p,d)=>{const dv=digit(d.dv),dj=dv?d.dj:'';return {...p,harga:digit(d.harga),dj,dv:dj?dv:0,dari:dj?d.dari:'',sampai:dj?d.sampai:''}};
function contohOngkir(g,d){
  if(!d.length)return 'Belum diisi, jadi ongkirnya dihitung lewat WhatsApp.';
  if(!d.every(Boolean))return 'Isi panjang, lebar, dan tinggi dusnya.';
  if(typeof hitungKirim!=='function'){
    if(!$('js-ongkir')){const s=document.createElement('script');s.id='js-ongkir';s.src='../toko/ongkir.js';s.onload=()=>{if(M?.j==='produk')$('p-ongkir').textContent=M.form?contohOngkir(digit(M.d.g),dusP(M.d)):contohOngkir(cariProduk(M.k).g,cariProduk(M.k).d)};s.onerror=()=>s.remove();document.head.append(s)}
    return 'Menghitung contoh ongkir…';
  }
  const o=TK.ongkir.find(x=>x.kota==='Jakarta')||TK.ongkir[0];if(!o)return '';
  const [a,b]=['jne','paxel'].map(x=>hitungKirim([{n:1,g,d}],o,x));
  return `Satu buah ke ${o.kota}: ${a?`JNE ${a.berat}, ${rp(a.n)}`:'JNE tidak ada tarif'}. ${b?`Paxel ${rp(b.n)}.`:'Tidak bisa pakai Paxel.'}`;
}
/* Contoh hasilnya ikut berubah sambil mengetik. */
function pratinjauT(){
  if(M.j==='produk'&&M.form==='harga')$('p-harga').textContent='Di web: '+diWeb(hargaBaru(cariProduk(M.k),M.d));
  if(M.j==='produk'&&M.form==='paket')$('p-ongkir').textContent=contohOngkir(digit(M.d.g),dusP(M.d));
  if(M.j==='umum')$('p-umum').textContent=M.d.id.trim()||'Tulisanmu muncul di sini';
}
function dlgProdukForm(p){
  const f=M.d,k=M.form,berkas=(id,a,t,x='')=>`<input type="file" id="${id}" accept="image/*" ${a} ${x} ${M.unggah?'disabled':''}><label for="${id}" class="tb tipis">${t}</label>`;
  const isi={
    harga:()=>`${uangT('f-tharga','harga','Harga normal (Rp)')}<label for="f-tdj">Diskon<select id="f-tdj" data-f="dj">${pilihan({'':'Tanpa diskon','%':'Potong persen',rp:'Harga promo'},f.dj)}</select></label>
      ${f.dj?uangT('f-tdv','dv',f.dj==='%'?'Potongan (%)':'Harga promonya (Rp)')+masaT():''}<p class="draf" id="p-harga" role="status">Di web: ${e(diWeb(hargaBaru(p,f)))}</p>`,
    warna:()=>`${f.warna.map((w,i)=>`<div class="f-due"><div class="foto">${w.f?`<img src="${e(urlProduk(w.f))}" alt="Foto ${e(w.id||'warna '+(i+1))}">`:''}${berkas('f-tw'+i,`data-fw="${i}"`,w.f?'Ganti foto':'Pilih foto')}<label class="rona" for="f-th${i}">Bulatan warna<input type="color" id="f-th${i}" data-l="warna.${i}.h" value="${e(w.h)}"></label></div>
      <div class="dua"><label for="f-ti${i}">Nama warna<input id="f-ti${i}" data-l="warna.${i}.id" maxlength="40" autocomplete="off" placeholder="Hitam" value="${e(w.id)}"></label><label for="f-te${i}">Bahasa Inggris<input id="f-te${i}" data-l="warna.${i}.en" maxlength="40" autocomplete="off" placeholder="Black" value="${e(w.en)}"></label></div>
      <div class="kiri-kanan"><div class="cip">${pilihT('awalWarna',i,f.awal===i,'Tampil pertama')}</div><button class="taut" data-a="buangWarna" data-v="${i}" aria-label="Buang warna ${e(w.id||i+1)}">Buang</button></div></div>`).join('')}${f.warna.length<12?`<div class="aksi"><button class="tb tipis" data-a="tambahWarna">Tambah warna</button></div>`:''}`,
    detail:()=>`<small>Tampil waktu pembeli menekan fotonya. Paling banyak 8.</small><ul class="ubin">${f.df.map((x,i)=>`<li><img src="${e(urlProduk(x))}" alt="Foto detail ${i+1}"><button class="taut" data-a="buangDetail" data-v="${i}" aria-label="Buang foto detail ${i+1}">Buang</button></li>`).join('')}</ul>${f.df.length<8?`<div class="foto">${berkas('f-tdetail','','Tambah foto','multiple')}</div>`:''}`,
    ukuran:()=>`<small>Kosongkan kalau produknya satu ukuran.</small>${f.uk.map((q,i)=>`<div class="ukr"><label for="f-uu${i}">Ukuran<input id="f-uu${i}" data-l="uk.${i}.u" maxlength="12" autocomplete="off" placeholder="M" value="${e(q.u)}"></label><label for="f-uc${i}">Angka cm<input id="f-uc${i}" data-l="uk.${i}.cm" maxlength="12" autocomplete="off" placeholder="19-20,9" value="${e(q.cm)}"></label><div class="cip">${pilihT('habisUkuran',i,q.x,'Habis')}</div><button class="taut" data-a="buangUkuran" data-v="${i}" aria-label="Buang ukuran ${e(q.u||i+1)}">Buang</button></div>`).join('')}
      ${f.uk.length<12?'<div class="aksi"><button class="tb tipis" data-a="tambahUkuran">Tambah ukuran</button></div>':''}${f.uk.length?`<label for="f-tuj">Arti angka cm<select id="f-tuj" data-f="uj">${pilihan(ARTI,f.uj)}</select></label>`:''}`,
    nama:()=>`${teksT('f-tn','n','Nama',80)}<label for="f-tk">Kelompok<select id="f-tk" data-f="k">${pilihan(KEL,f.k)}</select></label>
      <label for="f-tket">Keterangan<textarea id="f-tket" data-f="ket" maxlength="300">${e(f.ket)}</textarea></label><label for="f-ten">Keterangan bahasa Inggris<textarea id="f-ten" data-f="en" maxlength="300">${e(f.en)}</textarea></label>`,
    paket:()=>`${uangT('f-tg','g','Berat satu buah (gram)')}<div class="tiga-k">${['Panjang','Lebar','Tinggi'].map((s,i)=>`<label for="f-td${i}">${s} (cm)<input id="f-td${i}" data-f="d${i}" inputmode="decimal" maxlength="5" autocomplete="off" value="${e(f['d'+i])}"></label>`).join('')}</div><p class="draf" id="p-ongkir" role="status">${e(contohOngkir(digit(f.g),dusP(f)))}</p>`}[k]();
  return `<div class="dl">${kepalaT(PJUDUL[k],e(p.n))}${drafT()}${isi}
    ${kakiT('simpanProduk','Simpan',`<button class="tb tipis" data-a="${M.basi?'ambilProduk':'batalProduk'}" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button>`)}</div>`;
}
function dlgProduk(p){
  const isiDia=bolehCatat(),buatan=p.id[0]==='x',tanpaFoto=!p.warna.some(w=>w.f),bagi=(j,form,isi)=>`<div class="lb"><div class="kiri-kanan"><span>${j}</span>${isiDia?`<button class="taut" data-a="formProduk" data-v="${form}">${PJUDUL[form]}</button>`:''}</div>${isi}</div>`,kosong=t=>`<small>${t}</small>`;
  const ingat=bawahan().length?`<button class="tb ${isiDia?'tipis':'utama'}" data-a="ingatProduk" data-v="${e(p.id)}">Ingatkan</button>`:'',buang=isiDia&&buatan?hapusT('Hapus produk'):'';
  return `<div class="dl">${kepalaT(e(p.n),KEL[p.k]+(isiDia?'':`. ${PSTATUS[p.st]}`))}
    ${isiDia?`<div class="lb"><span role="status">Status${M.simpan&&!M.yakin?'. Menyimpan…':''}</span><div class="cip">${Object.entries(PSTATUS).map(([k,t])=>`<button data-a="statusProduk" data-v="${k}" aria-pressed="${p.st===k}" ${M.simpan?'disabled':''}>${t}</button>`).join('')}</div>${buatan&&tanpaFoto&&p.st==='sembunyi'?'<small>Belum tampil di web. Isi warna dan fotonya dulu, lalu pilih Dijual.</small>':''}</div>`:''}
    ${galatInq()}${!isiDia&&ingat?`<div class="aksi">${ingat}</div>`:''}
    ${bagi('Harga','harga',`<ul class="riw dt">${dataT('Harga normal',rp(p.harga))}${dataT('Diskon',e(diskonT(p).replace(/^Diskon /,'')||'Tidak ada'))}${dataT('Di web',e(diWeb(p)))}</ul>`)}
    ${bagi('Warna dan foto','warna',p.warna.length?`<ul class="ubin">${p.warna.map((w,i)=>`<li>${w.f?`<img src="${e(urlProduk(w.f))}" alt="Foto ${e(w.id)}" loading="lazy">`:'<span class="mini"></span>'}<span>${e(w.id)}${i===p.awal&&p.warna.length>1?', tampil pertama':''}</span></li>`).join('')}</ul>`:kosong('Belum ada.'))}
    ${bagi('Foto detail','detail',p.df?.length?`<ul class="ubin">${p.df.map((x,i)=>`<li><img src="${e(urlProduk(x))}" alt="Foto detail ${i+1}" loading="lazy"></li>`).join('')}</ul>`:kosong('Belum ada.'))}
    ${bagi('Ukuran','ukuran',p.uk.length?`<ul class="riw dt">${p.uk.map(q=>dataT(e(q.u),[q.cm&&`${e(q.cm)} cm`,q.x&&'Habis'].filter(Boolean).join(', ')||'Ada')).join('')}</ul>`:kosong('Satu ukuran.'))}
    ${bagi('Nama dan keterangan','nama',p.ket?`<p class="isi-kartu">${e(p.ket)}</p>`:kosong('Keterangannya belum diisi.'))}
    ${bagi('Paket kirim','paket',`${p.d.length?`<span>${angka(p.g)} gram, dus ${p.d.map(x=>String(x).replace('.',',')).join(' x ')} cm</span>`:''}<small id="p-ongkir">${e(contohOngkir(p.g,p.d))}</small>`)}
    ${isiDia&&(ingat||buang)?`<div class="aksi">${ingat}${buang}</div>`:''}${daftarIngat(ingatan('p',p.id))}${riwayatToko('produk',p.id)}</div>`;
}
const dlgProdukBaru=()=>`<div class="dl">${kepalaT('Tambah produk','Disembunyikan dulu. Fotonya diisi sesudah ini.')}${drafT()}${teksT('f-tn','n','Nama',80)}
    <label for="f-tk">Kelompok<select id="f-tk" data-f="k"><option value="">Pilih kelompoknya</option>${pilihan(KEL,M.d.k)}</select></label>${uangT('f-tharga','harga','Harga normal (Rp)')}
    <label for="f-tket">Keterangan<textarea id="f-tket" data-f="ket" maxlength="300" placeholder="Boleh menyusul">${e(M.d.ket)}</textarea></label>${kakiT('simpanProdukBaru','Tambah produk')}</div>`;
function dlgVoucher(){
  const f=M.d;
  return `<div class="dl">${kepalaT(M.k?`Voucher ${e(M.k)}`:'Voucher baru')}${drafT()}
    ${M.k?'':teksT('f-vkode','kode','Kode',20,'3 sampai 20 huruf atau angka, tanpa spasi.')}
    <div class="lb">Status<div class="cip">${pilihT('aktifT','1',f.aktif,'Menyala')}${pilihT('aktifT','',!f.aktif,'Mati')}</div></div>
    <div class="dua"><label for="f-vj">Jenis potongan<select id="f-vj" data-f="j">${pilihan({'%':'Persen',rp:'Rupiah'},f.j)}</select></label>${uangT('f-vv','v',f.j==='%'?'Potongan (%)':'Potongan (Rp)')}</div>
    ${f.j==='%'?uangT('f-vmaks','maks','Paling banyak (Rp)','Kosong: tanpa batas.'):''}${uangT('f-vmin','min','Belanja minimal (Rp)','Dihitung dari produk yang kena voucher ini.')}
    <div class="lb">Berlaku untuk<div class="cip">${Object.entries(KEL).map(([k,t])=>pilihT('kelVoucher',k,f.k.includes(k),t)).join('')}</div></div>
    <div class="lb">Produk yang sedang diskon<div class="cip">${pilihT('gabungVoucher','',!f.gabung,'Tidak ikut')}${pilihT('gabungVoucher','1',f.gabung,'Ikut')}</div></div>
    ${masaT()}${teksT('f-vcat','catatan','Catatan',200,'Tidak terlihat oleh pembeli.')}${kakiT('simpanVoucher','Simpan',M.k?hapusT('Hapus'):'')}${M.k?riwayatToko('voucher',M.k):''}</div>`;
}
const kenaMassal=()=>TK.produk.filter(p=>!M.d.k||p.k===M.d.k).length;
const dlgMassal=()=>`<div class="dl">${kepalaT('Diskon sekaligus','Diskon yang sama untuk banyak produk.')}${drafT()}
    <label for="f-mk">Untuk<select id="f-mk" data-f="k">${pilihan({'':'Semua produk',...KEL},M.d.k)}</select></label>${uangT('f-mv','dv','Potongan (%)','Isi 0 untuk menghapus diskonnya.')}${masaT()}
    ${M.yakin?`<p class="draf" id="p-yakin">${digit(M.d.dv)?`Diskon ${digit(M.d.dv)}%`:'Diskonnya dihapus'} untuk ${kenaMassal()} produk. Diskon yang sekarang diganti, dan web langsung ikut.</p>`:''}${kakiT('simpanMassal',M.yakin?`Ya, ubah ${kenaMassal()} produk`:'Terapkan')}</div>`;
const dlgUmum=()=>`<div class="dl">${kepalaT('Pengumuman web','Satu baris di paling atas web.')}${drafT()}<p class="contoh-u" id="p-umum">${e(M.d.id.trim()||'Tulisanmu muncul di sini')}</p>
    <div class="lb">Status<div class="cip">${pilihT('aktifT','1',M.d.aktif,'Tampil')}${pilihT('aktifT','',!M.d.aktif,'Tidak tampil')}</div></div>
    ${teksT('f-uid','id','Tulisan',160,'','Pesanan setelah 24 Desember dikirim 2 Januari.')}${teksT('f-uen','en','Tulisan bahasa Inggris',160,'Kosong: memakai tulisan yang di atas.')}
    <label for="f-tsampai">Tampil sampai<input type="date" id="f-tsampai" data-f="sampai" value="${e(M.d.sampai)}"><small>Kosong: sampai kamu matikan.</small></label>${kakiT('simpanUmum','Simpan')}${riwayatToko('umum','umum')}</div>`;
const dlgKota=()=>`<div class="dl">${kepalaT(M.k?`Ongkir ke ${e(M.k)}`:'Tambah kota','Dikirim dari Surabaya.')}${drafT()}${M.k?'':teksT('f-okota','kota','Kota',40)}
    <div class="lb">JNE<div class="tiga-k">${uangT('f-oj','j','Per kg (Rp)')}<label for="f-ojl">Layanan<select id="f-ojl" data-f="jl">${pilihan({REG:'REG',CTC:'CTC'},M.d.jl)}</select></label>${teksT('f-ojh','jh','Lama (hari)',5,'','1-2')}</div></div>
    <div class="lb">Paxel Nextday, per paket<div class="tiga-k">${uangT('f-os','s','Small (Rp)')}${uangT('f-om','m','Medium (Rp)')}${uangT('f-ol','l','Large (Rp)')}</div>${teksT('f-oph','ph','Lama (hari)',5,'','1')}
      <small>Small 20 x 20 x 8, Medium 30 x 22 x 12, Large 35 x 30 x 25 cm. Tarif yang kosong tidak ditawarkan ke pembeli.</small></div>
    ${kakiT('simpanKota','Simpan',M.k?hapusT('Hapus kota'):'')}${M.k?riwayatToko('ongkir',M.k):''}</div>`;
/* Yang diingatkan, untuk judul jendelanya dan pesan WhatsApp-nya. */
function tentang(){
  if(M.r==='q'){const q=cariInq(M.k);return q&&{judul:`Inquiry ${q.n||q.id}`,ket:`${isiInq(q)}. ${stInq(q)}`,wa:`inquiry ${q.id} (${q.n||'-'}, ${isiInq(q)}) tolong ditindaklanjuti. ${stInq(q)}.`}}
  if(M.r==='w'){const p=cariPesanan(M.k);return p&&{judul:`Pesanan web ${p.id}`,ket:`${p.x}. ${stPesanan(p)}`,wa:`pesanan web ${p.id} (${p.x}) tolong ditindaklanjuti. ${stPesanan(p)}.`}}
  if(M.r==='p'){const p=cariProduk(M.k);return p&&{judul:`Katalog web ${p.n}`,ket:p.st==='sembunyi'?PSTATUS.sembunyi:diWeb(p),wa:`${p.n} di katalog web tolong dicek. Sekarang ${p.st==='sembunyi'?'disembunyikan':diWeb(p)}.`}}
  if(M.r==='k'){const k=cariKonten(M.k),t=k&&(k.ide.length>80?k.ide.slice(0,80).trim()+'…':k.ide);
    return k&&{judul:`Konten ${pendek(k.tgl)}`,ket:`${t} ${k.jenis}, ${statusKonten(k).toLowerCase()}`,wa:`konten ${panjang(k.tgl)}${jamTeks(k)} (${k.jenis}, ${t}) tolong diupdate. Statusnya masih ${statusKonten(k).toLowerCase()}.`}}
  if(M.r==='s'){const d=cariSetor(M.k);return d&&giliranS(d)&&{judul:`Setoran konten ${namaSetor(d)}`,ket:stSetor(d),wa:`setoran konten ${namaSetor(d)} tolong ${giliranS(d)===PEMILIH?'dipilih mana yang untuk story dan feed':'diposting yang sudah dipilih'}. ${stSetor(d)}.`}}
  const o=M.r==='o'?cariOrder(M.k):satu(M.k);if(!o)return null;
  return M.r==='o'?{judul:`Order ${o.n||o.id}`,ket:`${isiOrder(o)}. ${posisi(o)}. ${dueOrder(o)}`,wa:`order ${o.id} (${o.n||'-'}, ${o.p}) tolong diupdate. ${posisi(o)}, ${dueOrder(o).toLowerCase()}.`}
    :{judul:o.t.n,ket:`${panjang(o.h)}${status(o,1)?'. '+status(o,1):''}`,wa:`${o.t.n} (${panjang(o.h)}) ${o.d.s?'tolong dilihat lagi':'belum selesai'}.`};
}
/* ── uang dan dokumen order (kembarannya di TdlUang.gs) ──
   Harga jual, DP, dan kontak customer cuma ada selama app-nya terbuka. Tidak
   pernah ditulis ke memori HP. HPP dan margin tidak dikirim server ke sini. */
const lunasU=o=>o.st==='Lunas'||o.st==='Tanpa tagihan'||!!o.ada&&!o.hj;
const beresU=o=>lunasU(o)&&(!!o.ada||o.st==='Tanpa tagihan');
const tglU=s=>/^\d{4}-/.test(s)?tglT(s):s;
const stUang=o=>o.st==='Lunas'?`Lunas ${tglU(o.tln)}`:lunasU(o)?'Tidak ditagih':o.st==='DP'?`DP ${rp(o.dp)}${o.ada?`, sisa ${rp(o.sisa)}`:''}`:o.st==='Tanpa DP'?`Tanpa DP${o.ada?`, sisa ${rp(o.sisa)}`:''}`:'Belum DP';
const barisUang=o=>`<li><button class="buka" data-a="uang" data-v="${e(o.id)}"><b>${e(o.n||o.id)}</b><span class="potong">${e([o.id,isiOrder(o)].filter(Boolean).join('. '))}</span><span class="hg">${o.ada?rp(o.hj):'Harga belum diisi'}</span><span class="st">${e(stUang(o))}${o.kirim&&!beresU(o)&&o.kirim!=='-'?`, dikirim ${tglU(o.kirim)}`:''}</span></button></li>`;
const USARING={'':['Belum lunas',o=>!beresU(o)],lunas:['Lunas',beresU],semua:['Semua',()=>true]};
const UKELOMPOK=[['Sudah dikirim, belum lunas',o=>!!o.kirim&&!lunasU(o)],['Menunggu pelunasan',o=>!!o.ada&&(o.st==='DP'||o.st==='Tanpa DP')],['Belum DP',o=>!!o.ada&&!lunasU(o)],['Harga belum diisi',()=>true]];
function isiUang(){
  const w=$('hasil-uang');if(!w||!UG)return;
  const c=(V.cu||'').trim().toLowerCase(),f=USARING[V.uf||'']?V.uf||'':'',a=UG.o.filter(o=>c?[o.id,o.n,o.p].join(' ').toLowerCase().includes(c):USARING[f][1](o)),per=[];
  if(c||f)per.push([c?'Hasil pencarian':USARING[f][0],a]);
  else{const sisa=new Set(a);for(const [j,cocokU] of UKELOMPOK){const b=[...sisa].filter(cocokU);b.forEach(o=>sisa.delete(o));per.push([j,b])}}
  w.innerHTML=a.length?`<div class="kolom k-order">${per.filter(x=>x[1].length).map(([j,b])=>`<section><div class="kep"><h2>${j} (${b.length})</h2></div><ul class="daftar">${b.map(barisUang).join('')}</ul></section>`).join('')}</div>`
    :`<p class="kosong">${c?'Tidak ada order yang cocok.':f?'Belum ada.':'Semua order sudah lunas.'}</p>`;
}
function pakaiUang(r){const {ok,...isi}=r;UG=isi}
async function muatUang(){
  if(!adaKunci()||skr()-wUang<6e4)return;
  wUang=skr();const v=vUang,sesi=SESI,r=await api({a:'uang',rev:UG?.rev});
  if(sesi!==SESI||!S||v!==vUang)return;
  GALAT_UANG=r?.ok?'':r?.error||'Belum tersambung, dicoba lagi sebentar lagi.';
  if(!r?.ok){wUang=skr()-5e4;setTimeout(()=>{if(V.tab==='uang')muatUang()},10500);if(!UG)segarkan();return}
  if(!r.sama){pakaiUang(r);segarkan()}
}

/* ── jendela uang ── */
const kunciU=m=>m.k+'|'+m.form,UJUDUL={uang:'Ubah uang',kontak:'Ubah kontak',dok:'Buat dokumen'};
const jenisU=j=>DOK.JENIS[j]?.t||j;
async function ambilUang(){
  const m=M;m.galat='';m.isi=null;m.form='';gambarDlg();
  const r=await api({a:'uangIsi',k:m.k});if(!S)return;
  if(r?.ok)gantiUang(r.o);
  if(M!==m)return;
  if(r?.ok)m.isi=r;else m.galat=r?.error||'Belum tersambung. Angkanya diambil langsung dari server, jadi perlu internet.';
  gambarDlg();
}
/* Baris daftarnya ikut jawaban server, tanpa menunggu giliran memuat berikutnya. */
function gantiUang(o){
  if(!UG)return;
  const i=UG.o.findIndex(x=>x.id===o.id);if(i<0)UG.o.unshift(o);else UG.o[i]=o;
  UG.rev='';vUang++;
  if(V.tab==='uang'&&(!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||document.activeElement.closest('dialog')))gambar();
}
async function kirimUang(p,ok){
  const m=M;if(m.simpan)return null;
  m.simpan=p.j;m.galat='';m.basi=0;gambarDlg();
  const r=await api({a:'uangTulis',k:m.k,...p});
  m.simpan='';if(!S)return null;
  if(!r?.ok){
    m.galat=r?r.error||'Belum tersimpan.':'Tidak tersambung, jadi belum pasti tersimpan. Tekan lagi, tidak akan dobel.';m.basi=r?.basi;
    if(M===m)gambarDlg();else kabar(m.galat,0,1);
    return null;
  }
  if(p.j==='nomor')return r;
  delete UDRAF[kunciU(m)];m.kotor=false;gantiUang(r.o);
  if(ok&&M===m){M={j:'uang',k:m.k,isi:r,asal:m.asal};gambarDlg();$('dlg').scrollTop=0}
  if(ok)kabar(r.info||ok,0,r.info);
  return r;
}
/* Lunas sekali bayar: tanggal DP di sheet cuma menumpang tanggal lunasnya, bukan DP sungguhan. */
const menumpang=o=>!o.dp&&/^\d{4}-/.test(o.tdp)&&/^\d{4}-/.test(o.tln);
const uangAwal=r=>{const o=r.o,ikut=menumpang(o);
  return {hj:o.ada?ribu(o.hj)||'0':'',um:o.tdp==='-'||ikut?'-':o.tdp?'ada':'',dp:ribu(o.dp),tdp:/^\d{4}-/.test(o.tdp)&&!ikut?o.tdp:'',pl:o.tln==='-'?'-':o.tln?'ada':'',tln:/^\d{4}-/.test(o.tln)?o.tln:'',disc:ribu(r.diskon?.v||0),ket:r.diskon?.x||''}};
const uangJadi=d=>({hj:d.hj===''?'':digit(d.hj),dp:d.um==='ada'?digit(d.dp)||'':'',tdp:d.um==='ada'?d.tdp:d.um,tln:d.pl==='ada'?d.tln:d.pl,disc:digit(d.disc),ket:digit(d.disc)?d.ket.trim():''});
function uangBeda(){
  const a=uangJadi(M.asli),b=uangJadi(M.d),v={};
  for(const f in b)if(String(a[f])!==String(b[f]))v[f]=b[f]===0&&f==='disc'?'':b[f];
  if('tln' in v&&menumpang(M.isi.o)&&M.d.pl!=='ada')v.tdp=b.tdp;
  if(M.isi.diskon?.inv){delete v.disc;delete v.ket}
  return v;
}
function sisaU(d){
  const u=uangJadi(d);if(d.hj==='')return 'Harga jualnya belum diisi.';
  if(!u.hj)return 'Order ini tidak ditagih.';
  return d.pl==='ada'?'Lunas, tidak ada sisa tagihan.':d.pl==='-'?'Tidak ada pelunasan yang ditunggu.':`Sisa tagihan ${rp(Math.max(0,u.hj-(u.dp||0)))}.`;
}

/* ── isi dokumen ── */
function jenisAwal(r){
  const ada=new Set(r.dok.map(d=>d.j)),st=r.o.st;
  return st==='Lunas'?'kwtl':st==='DP'?ada.has('kwt')||ada.has('lunas')?'lunas':'kwt':st==='Tanpa DP'?'lunas':r.o.ada||ada.has('quo')?'dp':'quo';
}
/* Melanjutkan dokumen order ini yang terakhir, siapa pun yang membuatnya. Kalau
   belum ada, satu baris dari ordernya: harga jual itu nilai satu order, jadi dibagi jumlahnya. */
function isiAwal(jenis,r){
  const o=r.o,k=DOK.kwitansi(jenis),x=r.dok.find(d=>d.j===jenis)?.isi||null,a=(k?r.akhir:x||r.akhir)||{},q=parseInt(o.q,10)||1,total=o.hj||(a.item||[]).reduce((n,i)=>n+i.q*i.h,0)-(a.disc||0)+(a.ship||0);
  const item=a.item?.length?a.item:[{n:o.p,w:'',u:'',q,h:q>1?Math.round(o.hj/q):o.hj}],tahap=jenis==='kwt'?'down payment':o.dp?'final payment':'full payment';
  return {jenis,tgl:kini(),kpd:x?.kpd||a.kpd||o.n,hp:a.hp||r.kontak.phone||'',item:item.map(i=>({n:i.n,w:i.w==='-'?'':i.w,u:i.u==='-'?'':i.u,q:ribu(i.q),h:ribu(i.h)})),disc:ribu(a.disc||0),ship:ribu(a.ship||0),note:(k?x?.note:a.note)||'',
    dp:ribu(jenis==='dp'?o.dp||x?.dp||Math.round(total/2):o.dp),valid:plus(kini(),14),lama:x?.lama||'14 working days after down payment',syarat:x?.syarat||'50% down payment, balance before delivery',
    cara:x?.cara||'Bank Transfer BCA',untuk:x?.untuk||`${o.id} \u2014 ${o.p} (${tahap})`,nilai:ribu(jenis==='kwt'?o.dp||x?.nilai||0:jenis==='kwtl'?Math.max(0,total-o.dp):0)};
}
/* Ganti jenis: yang sudah diketik ikut terbawa, sisanya mengikuti jenis barunya. */
function gantiJenis(j){
  const lama=M.asli,d=M.d,baru=isiAwal(j,M.isi),asli=salin(baru);
  for(const f of ['tgl','kpd','hp','item','disc','ship','note'])if(JSON.stringify(d[f])!==JSON.stringify(lama[f]))baru[f]=d[f];
  M.d=baru;M.asli=asli;M.galat='';
}
/* Yang tergambar dan terkirim cuma yang memang ada di jenis itu. */
function isiDok(d){
  const j=d.jenis,k=DOK.kwitansi(j),h={tgl:d.tgl,kpd:d.kpd.trim(),hp:d.hp.trim(),note:d.note.trim(),item:k?[]:d.item.map(i=>({n:i.n.trim(),w:i.w.trim(),u:i.u.trim(),q:digit(i.q),h:digit(i.h)})),
    disc:k?0:digit(d.disc),ship:k?0:digit(d.ship),dp:j==='dp'||j==='lunas'?digit(d.dp):0,nilai:k?digit(d.nilai):0};
  if(j==='quo')Object.assign(h,{valid:d.valid,lama:d.lama.trim(),syarat:d.syarat.trim()});
  if(k)Object.assign(h,{cara:d.cara.trim(),untuk:d.untuk.trim()});
  return h;
}
function galatDok(j,h){
  const x=DOK.hitung(h,j);
  if(!h.kpd)return 'Isi dulu nama penerimanya.';
  if(!h.tgl)return 'Isi dulu tanggalnya.';
  if(DOK.kwitansi(j))return h.nilai?'':'Isi dulu jumlah uang yang diterima.';
  if(!h.item.length)return 'Tambahkan dulu barangnya.';
  if(h.item.some(i=>!i.n))return 'Ada barang yang belum ada namanya.';
  if(h.item.some(i=>!i.q||!i.h))return 'Ada barang yang jumlah atau harganya masih kosong.';
  if(h.disc>x.sub)return 'Diskonnya lebih besar daripada harga barangnya.';
  if(j==='dp'&&!h.dp)return 'Isi dulu DP yang diminta.';
  if(h.dp>x.total)return 'DP-nya lebih besar daripada grand total.';
  return '';
}
const infoDok=nomor=>({id:M.k,nomor,kop:M.isi.kop});
let URUT_KV=0;
async function lukisDok(){
  const kv=$('kv-dok');if(!kv||M?.j!=='uang'||!M.isi)return;
  const n=++URUT_KV,j=M.form==='lihat'?M.lihat.j:M.d.jenis,d=M.form==='lihat'?M.lihat.isi:isiDok(M.d),nomor=M.form==='lihat'?M.lihat.no:M.isi.dok.find(x=>x.j===j)?.no;
  try{const b=await DOK.gambar(document.createElement('canvas'),j,d,infoDok(nomor));if(n!==URUT_KV||!kv.isConnected)return;
    kv.width=b.width;kv.height=b.height;kv.getContext('2d').drawImage(b,0,0);M.rasio=`${b.width}/${b.height}`;kv.style.aspectRatio=M.rasio;
    if(M.form==='lihat'&&!M.berkas)M.berkas=await bagiBerkas(b,DOK.nama(j,M.k,nomor))}catch{}
}
/* Dipanggil tiap ketikan. Yang berat, menggambar, menunggu jarinya berhenti. */
let wLukis=0;
function pratinjauU(){
  if(M.form==='uang'){$('p-uang').textContent=sisaU(M.d);return}
  if(M.form!=='dok')return;
  $('p-dok').innerHTML=bedaDok();clearTimeout(wLukis);wLukis=setTimeout(lukisDok,350);
}
function bedaDok(){
  const j=M.d.jenis,h=isiDok(M.d),t=DOK.hitung(h,j),o=M.isi.o;
  if(DOK.kwitansi(j))return e(DOK.terbilang(h.nilai)||'Jumlahnya belum diisi')+'.';
  return `Grand total <b>${rp(t.total)}</b>. ${!o.ada?'Harga jual order ini belum diisi. Isi juga di Ubah uang.':t.total!==o.hj?`Harga jual yang tercatat ${rp(o.hj)}. Samakan kalau memang berubah.`:'Sama dengan harga jual yang tercatat.'}`;
}
const bagiBerkas=async(kv,nama)=>new File([await new Promise(r=>kv.toBlob(r,'image/jpeg',.92))],nama,{type:'image/jpeg'});
const bisaBagi=(()=>{try{return !LEBAR.matches&&!!navigator.canShare?.({files:[new File([''],'a.jpg',{type:'image/jpeg'})]})}catch{return false}})();

function dlgUang(){
  const r=M.isi,o=r?.o||UG?.o.find(x=>x.id===M.k)||{id:M.k,n:'',p:'',q:''},kepala=kepalaT(e(o.n||o.id),`${e(isiOrder(o))}. <span style="white-space:nowrap">${e(o.id)}</span>${o.kirim?'. Sudah dikirim':''}`),balik=M.asal?balikK():'';
  if(!r)return `<div class="dl">${kepala}${M.galat?`${galatInq()}<div class="aksi"><button class="tb utama" data-a="ambilUang">Coba lagi</button></div>`:'<p class="kosong">Mengambil angkanya…</p>'}${balik}</div>`;
  if(M.form)return {uang:dlgUangForm,kontak:dlgKontak,dok:dlgDok,lihat:dlgLihat}[M.form](r);
  const k=r.kontak,wa=nomorWa(k.phone),bagi=(j,form,isi)=>`<div class="lb"><div class="kiri-kanan"><span>${j}</span><button class="taut" data-a="formUang" data-v="${form}">${UJUDUL[form]}</button></div>${isi}</div>`,kosongU='<span>Belum ada</span>';
  return `<div class="dl">${kepala}
    ${bagi('Uang','uang',`<ul class="riw dt">${dataT('Harga jual',o.ada?`<strong>${rp(o.hj)}</strong>`:'<span>Belum diisi</span>')}${dataT('Uang muka',o.tdp==='-'?'Tanpa DP':o.dp?`${rp(o.dp)}${o.tdp?`, ${e(tglU(o.tdp))}`:''}`:o.st==='Lunas'?'Langsung lunas':'<span>Belum dibayar</span>')}${dataT('Pelunasan',o.tln==='-'?'Tidak ditagih':o.tln?e(tglU(o.tln)):'<span>Belum lunas</span>')}${o.ada&&!lunasU(o)?dataT('Sisa tagihan',`<strong>${rp(o.sisa)}</strong>`):''}${r.diskon?dataT('Diskon',`${rp(r.diskon.v)}${r.diskon.inv?', dari invoice':r.diskon.x?`, ${e(r.diskon.x)}`:''}`):''}</ul>`)}
    ${bagi('Customer','kontak',`<ul class="riw dt">${dataT('Nomor HP',(k.phone?e(k.phone):kosongU)+(wa?`<a class="taut" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">Chat WhatsApp</a>`:''))}${dataT('Email',k.email?e(k.email):kosongU)}${dataT('Tanggal lahir',k.dob?`${pendek(k.dob)} ${k.dob.slice(0,4)}`:k.dobTeks?e(k.dobTeks):kosongU)}${dataT('Alamat',k.address?e(k.address):kosongU)}</ul>${k.dari?`<small>Diambil dari ${e(k.dari)}, karena namanya sama.</small>`:''}`)}
    <div class="lb">Dokumen${r.dok.length?`<ul class="riw dok">${r.dok.map(d=>{const x=`<b>${e(d.j?jenisU(d.j):d.t)}</b><small>${e(d.no)}, ${e(tglU(d.tgl))}</small>`;return `<li>${d.isi?`<button class="taut" data-a="lihatDok" data-v="${e(d.no)}">${x}</button>`:`<div>${x}</div>`}<span>${rp(d.v)}</span></li>`}).join('')}</ul>${r.dok.some(d=>!d.isi)?'<small>Yang tidak bisa ditekan diterbitkan dari hub. Gambarnya ada di REVOLT HUB, folder Invoice.</small>':''}`:'<small>Belum ada yang terbit.</small>'}
      <div class="aksi"><button class="tb utama" data-a="formUang" data-v="dok">Buat dokumen</button></div></div>
    ${r.log.length?`<div class="lb">Perubahan terakhir<ul class="riw">${r.log.map(l=>`<li><div>${e(l.x)}<small>${e(nm(l.o))}, ${tglT(l.tgl)} ${e(l.jam)}</small></div></li>`).join('')}</ul></div>`:''}${balik}</div>`;
}
const drafU=()=>M.draf?'<p class="draf">Ini isian yang belum sempat disimpan. <button class="taut" data-a="buangDrafU">Buang isian ini</button></p>':'';
const batalU=()=>`<button class="tb tipis" data-a="${M.basi?'ambilUang':'batalUang'}" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button>`;
const tglIsi=(id,k,t,x='')=>`<label for="${id}">${t}<input type="date" id="${id}" data-f="${k}" ${x} value="${e(M.d[k])}"></label>`;
function dlgUangForm(r){
  const f=M.d,o=r.o;
  return `<div class="dl">${kepalaT('Ubah uang',`${e(o.n||o.id)}. ${e(o.id)}`)}${drafU()}
    ${uangT('f-uhj','hj','Harga jual (Rp)','Total satu order, bukan harga satuan. Isi 0 kalau memang tidak ditagih.')}
    <label for="f-uum">Uang muka<select id="f-uum" data-f="um">${pilihan({'':'Belum dibayar',ada:'Sudah dibayar','-':'Tanpa DP'},f.um)}</select></label>
    ${f.um==='ada'?`<div class="dua">${uangT('f-udp','dp','Nilai DP (Rp)')}${tglIsi('f-utdp','tdp','Dibayar tanggal',`max="${kini()}"`)}</div>`:''}
    <label for="f-upl">Pelunasan<select id="f-upl" data-f="pl">${pilihan({'':'Belum lunas',ada:'Sudah lunas','-':'Tidak ditagih, misalnya sampling'},f.pl)}</select></label>
    ${f.pl==='ada'?tglIsi('f-utln','tln','Lunas tanggal',`max="${kini()}"`):''}
    ${r.diskon?.inv?`<p class="draf">Diskon ${rp(r.diskon.v)} dari invoice. Ubah dengan menerbitkan ulang invoicenya.</p>`:`<div class="dua">${uangT('f-udisc','disc','Diskon (Rp)')}${teksT('f-uket','ket','Alasan diskon',200,'','Boleh kosong')}</div><small>Harga jual di atas sudah dipotong diskon. Yang ini cuma untuk laporan diskon.</small>`}
    <p class="draf" id="p-uang" role="status">${e(sisaU(f))}</p>
    ${kakiT('simpanUang','Simpan',batalU())}</div>`;
}
const dlgKontak=r=>`<div class="dl">${kepalaT('Ubah kontak',`${e(r.o.n||r.o.id)}. Namanya diubah dari kartu Trello.`)}${drafU()}
    ${isianKontak(M.d)}
    <small>${r.kontak.lewat?'Kontak di inquiry-nya ikut berubah.':'Order ini tidak punya inquiry, jadi kontaknya disimpan sendiri.'}</small>
    ${kakiT('simpanKontak','Simpan',batalU())}</div>`;
function dlgDok(r){
  const f=M.d,j=f.jenis,k=DOK.kwitansi(j),lama=r.dok.find(x=>x.j===j),lu=(n,x,t,maks,p='')=>`<label for="f-i${x}${n}">${t}<input id="f-i${x}${n}" data-l="item.${n}.${x}" maxlength="${maks}" autocomplete="off" placeholder="${p}" value="${e(f.item[n][x])}"></label>`,la=(n,x,t,maks)=>`<label for="f-i${x}${n}">${t}<input id="f-i${x}${n}" data-lu="item.${n}.${x}" inputmode="numeric" maxlength="${maks}" autocomplete="off" value="${e(f.item[n][x])}"></label>`;
  return `<div class="dl">${kepalaT('Buat dokumen',`${e(r.o.n||r.o.id)}. ${e(r.o.id)}`)}${drafU()}
    <label for="f-djenis">Jenis dokumen<select id="f-djenis" data-f="jenis">${pilihan(Object.fromEntries(Object.entries(DOK.JENIS).map(([a,b])=>[a,b.t+(r.dok.some(x=>x.j===a)?', sudah terbit':'')])),j)}</select>${lama?`<small>Sudah terbit dengan nomor ${e(lama.no)}. Menerbitkan lagi memakai nomor yang sama, dan gambar lamanya diganti.</small>`:''}</label>
    <div class="dua">${teksT('f-dkpd','kpd',k?'Diterima dari':'Untuk',120)}${tglIsi('f-dtgl','tgl','Tanggal')}</div>
    ${k?`${uangT('f-dnilai','nilai','Jumlah yang diterima (Rp)')}${teksT('f-dcara','cara','Dibayar lewat',80)}${teksT('f-duntuk','untuk','Untuk pembayaran',200)}`:`${teksT('f-dhp','hp','Nomor HP',40,'','Boleh kosong')}
    ${f.item.map((i,n)=>`<div class="f-due"><div class="kiri-kanan"><b>Barang ${n+1}</b>${f.item.length>1?`<button class="taut" data-a="buangItem" data-v="${n}">Hapus barang ${n+1}</button>`:''}</div>${lu(n,'n','Nama barang',200)}
      <div class="dua">${lu(n,'w','Warna',60,'Boleh kosong')}${lu(n,'u','Ukuran',40,'Boleh kosong')}</div><div class="dua">${la(n,'q','Jumlah',7)}${la(n,'h','Harga satuan (Rp)',13)}</div></div>`).join('')}
    ${f.item.length<30?'<div class="aksi"><button class="tb tipis" data-a="tambahItem">Tambah barang</button></div>':''}
    <div class="dua">${uangT('f-ddisc','disc','Diskon (Rp)')}${uangT('f-dship','ship','Ongkir (Rp)')}</div>
    ${j==='dp'?uangT('f-ddp','dp','DP yang diminta (Rp)'):j==='lunas'?uangT('f-ddp','dp','DP yang sudah dibayar (Rp)'):`${tglIsi('f-dvalid','valid','Berlaku sampai')}${teksT('f-dlama','lama','Lama pengerjaan',120)}${teksT('f-dsyarat','syarat','Syarat pembayaran',160)}`}`}
    <label for="f-dnote">Catatan tambahan<textarea id="f-dnote" data-f="note" maxlength="500" placeholder="Boleh kosong. Ikut tercetak.">${e(f.note)}</textarea></label>
    <p class="draf" id="p-dok" role="status">${bedaDok()}</p>
    <div class="lb">Hasilnya<canvas id="kv-dok" class="kv" style="aspect-ratio:${M.rasio||'82/90'}" role="img" aria-label="Pratinjau ${e(jenisU(j))}"></canvas></div>
    ${kakiT('terbitkan',lama?'Terbitkan ulang':'Terbitkan',batalU())}</div>`;
}
function dlgLihat(r){
  const x=M.lihat;
  return `<div class="dl">${kepalaT(e(jenisU(x.j)),`${e(x.no)}. ${e(r.o.n||r.o.id)}`)}
    <canvas id="kv-dok" class="kv" style="aspect-ratio:${M.rasio||'82/90'}" role="img" aria-label="${e(jenisU(x.j))} ${e(x.no)}"></canvas>
    <div class="aksi"><button class="tb utama" data-a="kirimDok">${bisaBagi?'Kirim gambarnya':'Unduh gambarnya'}</button><button class="tb tipis" data-a="ulangDok">Ubah isinya</button></div>
    <small>Salinannya tersimpan di REVOLT HUB, folder Invoice.</small>
    <button class="taut" data-a="batalUang">Kembali ke uang order</button></div>`;
}
async function terbitkanDok(){
  const m=M,j=m.d.jenis,isi=isiDok(m.d);m.galat=galatDok(j,isi);
  if(m.galat)return gambarDlg();
  const n=await kirimUang({j:'nomor',jenis:j,nama:isi.kpd,nilai:DOK.hitung(isi,j).total});if(!n)return;
  let data;try{data=(await DOK.gambar(document.createElement('canvas'),j,isi,{id:m.k,nomor:n.nomor,kop:m.isi.kop})).toDataURL('image/jpeg',.9).split(',')[1]}
  catch{m.galat='Gambarnya gagal dibuat di HP ini. Coba lagi.';if(M===m)gambarDlg();return}
  const r=await kirimUang({j:'dok',jenis:j,nomor:n.nomor,isi,data});if(!r)return;
  if(M===m){M={j:'uang',k:m.k,isi:r,asal:m.asal,form:'lihat',lihat:{j,no:n.nomor,isi}};gambarDlg();$('dlg').scrollTop=0}
  kabar(`${jenisU(j)} ${n.nomor} terbit`);
}
function bukaFormUang(form,jenis){
  const m=M,asli=form==='uang'?uangAwal(m.isi):form==='kontak'?{phone:m.isi.kontak.phone,email:m.isi.kontak.email,dob:m.isi.kontak.dob,address:m.isi.kontak.address}:isiAwal(jenis||jenisAwal(m.isi),m.isi),q=!jenis&&UDRAF[m.k+'|'+form];
  M={j:'uang',k:m.k,isi:m.isi,asal:m.asal,form,...(q?{d:salin(q.d),asli:q.asli,rv:q.rv,kotor:true,draf:true}:{d:salin(asli),asli,rv:m.isi.rv})};
  gambarDlg();$('dlg').scrollTop=0;
}

/* ================= KERJA ORDER =================

   Checklist, foto, custom sheet, dan PO, semuanya dibuka dari jendela ordernya.
   Harga vendor di PO cuma ada selama jendelanya terbuka: tidak ikut disimpan di
   draf, tidak ditulis ke memori HP. */
const KB={cek:'Checklist',foto:'Foto',sheet:'Custom sheet',po:'PO'};
const kirimK=id=>KT?.kirim.find(x=>x.id===id);
const orderK=id=>cariOrder(id)||kirimK(id)||KJ[id]?.o||{id,n:'',p:'',q:''};
async function muatKerja(){
  if(!adaKunci()||skr()-wKerja<6e4)return;
  wKerja=skr();const sesi=SESI,r=await api({a:'kerja',rev:KT?.rev});
  if(sesi!==SESI||!S||!r?.ok||r.sama)return;
  KT=r;segarkan();
}
const cipKerja=id=>`<div class="lb">Kerjaan order<div class="cip">${Object.entries(KB).map(([k,t])=>`<button data-a="kerja" data-v="${k}">${t}</button>`).join('')}<button data-a="uangOrder">Uang dan dokumen</button></div></div>`;
const balikK=()=>`<button class="taut" data-a="balikOrder">Kembali ke order</button>`;
const umurKirim=x=>selisih(kini(),x.tgl);
const barisKirim=x=>`<li><button class="buka" data-a="terkirim" data-v="${e(x.id)}"><b>${e(x.n||x.id)}</b><span class="potong">${e([x.id,isiOrder(x)].filter(Boolean).join('. '))}</span><span class="st">Dikirim ${tglT(x.tgl)}</span></button></li>`;
/* Sebulan sesudah dikirim, customer ditanya hasilnya. */
function bagianKirim(){
  if(!KT)return '';
  const tanya=KT.kirim.filter(x=>!x.as&&umurKirim(x)>=30).reverse(),baru=KT.kirim.filter(x=>umurKirim(x)<30),n=V.semuaT?tanya.length:5;
  return (tanya.length?`<section><div class="kep"><h2>Tanya review customer (${tanya.length})</h2></div><ul class="daftar">${tanya.slice(0,n).map(barisKirim).join('')}</ul>${tanya.length>5?`<button class="taut" data-a="semuaTanya">${V.semuaT?'Tampilkan sedikit':`Tampilkan semua (${tanya.length})`}</button>`:''}</section>`:'')
    +(baru.length?`<section><div class="kep"><h2>Baru dikirim (${baru.length})</h2></div><ul class="daftar">${baru.map(barisKirim).join('')}</ul></section>`:'');
}
function dlgTerkirim(){
  const x=orderK(M.k),r=M.isi,isiDia=bolehCatat(),wa=r?nomorWa(r.hp):'';
  return `<div class="dl">${kepalaT(e(x.n||x.id),`${e(isiOrder(x))}. <span style="white-space:nowrap">${e(x.id)}</span>${x.tgl?`. Dikirim ${tglT(x.tgl)}`:''}`)}
    <div class="lb">Review customer${!r?(M.galat?galatInq():'<small>Memuat…</small>'):r.as?`<p class="isi-kartu">Sudah ditanya ${e(waktuCek(r.as))}</p>`:`<small>Belum ditanya${x.tgl?`, sudah ${umurKirim(x)} hari sejak dikirim`:''}.${wa||!isiDia?'':' Nomor HP-nya belum ada di Uang dan dokumen.'}</small>`}
    ${r&&isiDia?`<div class="aksi">${r.as?'<button class="tb tipis" data-a="reviewK" data-v="0">Batalkan</button>':`<button class="tb utama" data-a="reviewK" data-v="1" ${M.simpan?'disabled':''}>${M.simpan?'Menyimpan…':'Sudah ditanya'}</button>`}${wa&&!r.as?`<a class="tb tipis" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">Chat WhatsApp</a>`:''}</div>`:''}</div>
    ${cipKerja(x.id)}</div>`;
}
/* "29/12/26 10:15 Dimas" jadi "29 Des jam 10.15, Dimas". */
const waktuCek=w=>{const m=String(w).match(/^(\d\d)\/(\d\d)\/(\d\d) (\d\d):(\d\d) ?(.*)$/);return m?`${tglT(`20${m[3]}-${m[2]}-${m[1]}`)} jam ${m[4]}.${m[5]}${m[6]?`, ${m[6]}`:''}`:String(w)};

async function ambilKerja(){
  const m=M;m.galat='';m.isi=KJ[m.k]||null;gambarDlg();
  const r=await api({a:'kerjaIsi',k:m.k});if(!S)return;
  if(r?.ok&&!KJ[m.k]?.cek.some(c=>c.s))KJ[m.k]=r;
  if(M!==m)return;
  if(KJ[m.k])m.isi=KJ[m.k];else m.galat=r?.error||'Belum tersambung. Isinya diambil langsung dari server, jadi perlu internet.';
  gambarDlg();
}
function dlgKerja(){
  if(M.pilih)return dlgPilih();
  if(M.b==='sheet'||M.b==='po')return dlgLembar();
  const o=orderK(M.k),r=M.isi,kepala=kepalaT(KB[M.b],`${e(o.n||o.id)}. ${e(o.id)}`);
  if(!r)return `<div class="dl">${kepala}${M.galat?`${galatInq()}<div class="aksi"><button class="tb utama" data-a="ambilKerja">Coba lagi</button></div>`:'<p class="kosong">Memuat…</p>'}${balikK()}</div>`;
  return `<div class="dl">${kepala}${M.b==='cek'?isiCek(r):isiFoto(r)}${balikK()}</div>`;
}
function isiCek(r){
  const isiDia=bolehCatat(),n=r.cek.filter(c=>c.w).length;
  return `<p>${n===r.cek.length?'Semua sudah.':`${n} dari ${r.cek.length} sudah.`}${isiDia?'':' Dimas dan Ucil yang mengisi.'}</p>
    <ul class="daftar">${r.cek.map(c=>`<li class="${c.w?'ok':''}">${isiDia?`<button class="cek" data-a="centangK" data-v="${c.k}" aria-pressed="${!!c.w}" aria-label="${c.w?'Batalkan':'Tandai sudah'}: ${e(c.j)}">${centang}</button>`:`<span class="cek mati" role="img" aria-label="${c.w?'Sudah':'Belum'}">${centang}</span>`}<div class="buka"><b>${e(c.j)}</b>${c.w?`<span>${e(waktuCek(c.w))}</span>`:c.t?`<span>Dokumennya terbit ${tglT(c.t)}, belum dicentang</span>`:''}</div></li>`).join('')}</ul>`;
}
const mini=(id,l=400)=>`https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${l}`;
function isiFoto(r){
  const a=r.foto;
  return `${a===null?'<p class="kosong">Fotonya belum terbaca dari REVOLT HUB. Buka lagi sebentar lagi.</p>':a.length?`<ul class="ubin tiga">${a.map((id,i)=>`<li><a href="https://drive.google.com/file/d/${encodeURIComponent(id)}/view" target="_blank" rel="noopener noreferrer"><img src="${mini(id)}" alt="Foto ${i+1}, buka ukuran penuh" loading="lazy"></a></li>`).join('')}</ul>`:'<p class="kosong">Belum ada foto.</p>'}
    ${bolehCatat()?`${galatInq()}<div class="foto"><input type="file" id="f-kfoto" accept="image/*" multiple ${M.unggah?'disabled':''}><label for="f-kfoto" class="tb utama">${M.unggah||'Tambah foto'}</label></div>`:''}
    <small>Foto di sini juga tampil di halaman tracking customer.</small>`;
}
/* Dikirim satu-satu, jadi yang sudah masuk tidak hilang kalau sinyalnya putus di tengah. */
async function unggahFotoK(berkas){
  const m=M;if(m.unggah)return;
  const a=[...berkas].slice(0,20);let masuk=0,rusak=0,galat='';m.galat='';
  for(let i=0;i<a.length;i++){
    m.unggah=`Mengirim ${i+1} dari ${a.length}…`;if(M===m)gambarDlg();
    let d;try{d=(await kecilkan(a[i],1600,.85,'#fff')).split(',')[1]}catch{rusak++;continue}
    const u=acak()+acak();let r;for(let c=0;c<2&&!r;c++)r=await api({a:'kerjaTulis',j:'foto',k:m.k,data:d,u});
    if(!S)return;
    if(!r?.ok){galat=r?.error||'Sinyalnya putus.';break}
    masuk++;
  }
  if(masuk)await api({a:'kerjaTulis',j:'foto',k:m.k,jumlah:masuk});
  m.unggah='';if(!S)return;
  m.galat=[galat&&`${galat} ${masuk} dari ${a.length} foto sudah masuk.`,rusak&&`${rusak} foto tidak bisa dibaca. Coba JPG atau PNG.`].filter(Boolean).join(' ');
  if(masuk)kabar(`${masuk} foto masuk`);
  if(M===m){const g=m.galat;await ambilKerja();if(M===m&&g){m.galat=g;gambarDlg()}}else if(m.galat)kabar(m.galat,0,1);
}

/* ── custom sheet dan PO ── */
const kunciK=m=>m.k+'|'+m.b,uKerja=()=>'u'+skr().toString(36)+acak();
const barangK=k=>({n:k?.produk||'',q:k?ribu(digit(k.q))||'1':'1',h:'',benang:k?.benang||'',dim:k?.dim||'',finish:k?.hw||'',logo:'',groover:'',acc:'',cust:k?.nama||'',main:k?.bahan||'',mp:k?.lining||'',spec:k?.khusus||'',fu:[],fp:[],fc:[]});
function isiAwalK(b,r){
  const k=r.kartu;
  if(b==='sheet'){
    const d={produk:'',tgl:kini(),desk:'',bahan:'',benang:'',warna:'',hw:'',lining:'',dim:'',berat:'',khusus:'',nama:'',hp:'',oleh:'Revolt Industry',paket:kini(),f:Array(7).fill(null)};
    if(r.isi)return {...d,tgl:'',oleh:'',paket:'',...r.isi};
    if(r.lama)return LEMBAR.dariHub(r.lama,d);
    return Object.assign(d,Object.fromEntries(['produk','bahan','benang','hw','lining','dim','khusus','nama','hp'].map(f=>[f,k?.[f]||''])));
  }
  if(r.isi)return {no:'',kpd:'',dl:'',tgl:'',...r.isi,disc:'',tr:'',item:r.isi.item.map(i=>({...Object.fromEntries(Object.keys(barangK()).map(f=>[f,''])),...i,q:ribu(digit(i.q)),h:''}))};
  return {no:r.no||'',kpd:r.vendor||'',dl:k?.due||'',tgl:kini(),disc:'',tr:'',item:[barangK(k)]};
}
async function ambilLembar(ulang){
  const m=M;m.galat='';m.form='';m.basi=0;gambarDlg();
  const r=await api({a:'kerjaDraf',k:m.k,b:m.b,...(ulang?{ulang:1}:{})});if(!S||M!==m)return;
  if(!r?.ok){m.galat=r?.error||'Belum tersambung. Isinya diambil langsung dari server, jadi perlu internet.';return gambarDlg()}
  m.r={kop:r.kop,foto:r.foto,akhir:r.akhir,ada:!!(r.isi||r.lama)};m.rv=r.rv;m.d=isiAwalK(m.b,r);m.u=uKerja();m.kotor=!!ulang;
  m.form=ulang||bolehCatat()&&r.akhir?.st!=='terbit'?'isi':m.r.ada?'lihat':'kosong';
  gambarDlg();$('dlg').scrollTop=0;
}
/* Yang tergambar: angka jadi angka, sisanya apa adanya. */
const jadiK=(b,d)=>b==='sheet'?d:{...d,disc:digit(d.disc),item:d.item.map(i=>({...i,q:digit(i.q),h:digit(i.h)}))};
/* Yang dikirim ke server: tanpa harga vendor. */
const kirimanK=(b,d)=>{if(b==='sheet')return d;const {disc,tr,...x}=d;return {...x,item:d.item.map(({h,...i})=>({...i,q:String(digit(i.q)||'')}))}};
function galatK(b,d){
  if(b==='sheet')return !d.produk.trim()?'Isi dulu nama produknya.':!d.f[0]?'Pasang dulu foto utamanya.':'';
  const x=jadiK(b,d),t=LEMBAR.hitung(x);
  return !d.no.trim()?'Isi dulu nomor PO-nya.':!d.kpd.trim()?'Isi dulu nama vendornya.':x.item.some(i=>!i.n.trim())?'Ada barang yang belum ada namanya.':x.item.some(i=>!i.q)?'Ada barang yang jumlahnya masih kosong.':x.disc>t.sub?'Diskonnya lebih besar daripada harga barangnya.':'';
}
let URUT_L=0,wLembar=0;
async function lukisLembar(){
  const m=M,kv=$('kv-lembar');if(!kv||m?.j!=='kerja'||!m.d)return;
  const n=++URUT_L;
  try{const b=await LEMBAR.gambar(document.createElement('canvas'),m.b,jadiK(m.b,m.d),{id:m.k,kop:m.r.kop});if(n!==URUT_L||!kv.isConnected)return;
    kv.width=b.width;kv.height=b.height;kv.getContext('2d').drawImage(b,0,0);m.rasio=`${b.width}/${b.height}`;kv.style.aspectRatio=m.rasio;
    if(m.form==='lihat'&&!m.berkas)m.berkas=await Promise.all(LEMBAR.halaman(b,m.b).map((h,i,a)=>bagiBerkas(h,LEMBAR.nama(m.b,m.k,a.length>1?i+1:0))))}catch{}
}
function pratinjauK(){
  const t=$('p-po');if(t)t.innerHTML=totalPo();
  clearTimeout(wLembar);wLembar=setTimeout(lukisLembar,450);
}
const totalPo=()=>{const t=LEMBAR.hitung(jadiK('po',M.d));return `${angka(t.q)} pcs. ${t.total?`Grand total <b>${rp(t.total)}</b>.`:'Harganya belum diisi, boleh menyusul.'}`};
const areaT=(id,k,t,maks,p='Boleh kosong')=>`<label for="${id}">${t}<textarea id="${id}" data-f="${k}" maxlength="${maks}" placeholder="${p}">${e(M.d[k])}</textarea></label>`;
const kotakFoto=(jalan,f,t,l=t)=>`<li><button data-a="pilihFoto" data-v="${jalan}" aria-label="${l}${f?', ubah':', pasang foto'}">${f?`<img src="${e(f.s)}" alt="" style="object-position:${f.x}% ${f.y}%">`:'<span class="mini tambah" aria-hidden="true">+</span>'}</button>${t}</li>`;
const lembarNama=b=>b==='sheet'?'Custom sheet':'PO';
function dlgLembar(){
  const o=orderK(M.k),b=M.b,a=M.r?.akhir,kepala=kepalaT(lembarNama(b),`${e(o.n||o.id)}. ${e(o.id)}`),siapa=a?`${a.st==='terbit'?'Terbit':'Draf'} ${tglT(a.tgl)}, ${e(nm(a.o))}`:'';
  if(!M.form)return `<div class="dl">${kepala}${M.galat?`${galatInq()}<div class="aksi"><button class="tb utama" data-a="ambilLembar">Coba lagi</button></div>`:'<p class="kosong">Memuat…</p>'}${balikK()}</div>`;
  if(M.form==='kosong')return `<div class="dl">${kepala}<p class="kosong">Belum dibuat. Dimas dan Ucil yang mengisi.</p>${balikK()}</div>`;
  if(M.form==='lihat'){
    const tanpaHarga=b==='po'&&!M.baru;
    return `<div class="dl">${kepala}${siapa?`<p>${siapa}</p>`:''}
      <canvas id="kv-lembar" class="kv" style="aspect-ratio:${M.rasio||'210/297'}" role="img" aria-label="${lembarNama(b)} ${e(M.k)}"></canvas>
      <div class="aksi">${tanpaHarga?'':`<button class="tb utama" data-a="kirimLembar">${bisaBagi?'Kirim gambarnya':'Unduh gambarnya'}</button>`}${bolehCatat()?`<button class="tb ${tanpaHarga?'utama':'tipis'}" data-a="ubahLembar">Ubah isinya</button>`:''}</div>
      <small>${b==='sheet'?'PDF-nya tersimpan di REVOLT HUB, folder order ini.':`${tanpaHarga?'Harga vendor tidak disimpan di TDL, jadi tidak tampil di sini. ':''}PO lengkapnya tersimpan di REVOLT HUB, folder Invoice.`}</small>${balikK()}</div>`;
  }
  const f=M.d,kaki=`<div class="lb">Hasilnya<canvas id="kv-lembar" class="kv" style="aspect-ratio:${M.rasio||'210/297'}" role="img" aria-label="Pratinjau ${lembarNama(b)}"></canvas></div>
    ${kakiT('terbitLembar',a?.st==='terbit'?'Terbitkan ulang':'Terbitkan',`<button class="tb tipis" data-a="drafLembar" ${M.simpan?'disabled':''}>Simpan draf</button><button class="tb tipis" data-a="${M.basi?'ambilLembar':'batalLembar'}" ${M.simpan?'disabled':''}>${M.basi?'Ambil isi terbaru':'Batal'}</button>`)}`;
  const kepala2=`${kepala}${M.draf?'<p class="draf">Ini isian yang belum sempat disimpan. <button class="taut" data-a="buangLembar">Buang isian ini</button></p>':siapa?`<p class="draf">${siapa}. <button class="taut" data-a="ulangLembar">Isi ulang dari kartu Trello</button></p>`:''}`;
  if(b==='sheet')return `<div class="dl">${kepala2}
    ${teksT('f-sn','produk','Nama produk',160)}
    <div class="lb">Foto<ul class="ubin">${LEMBAR.KOTAK.map((t,i)=>kotakFoto('f.'+i,f.f[i],t)).join('')}</ul>${M.r.foto.length&&!f.f.some(Boolean)?`<button class="taut" data-a="fotoOtomatis" ${M.ambil?'disabled':''}>${M.ambil?'Mengambil foto…':'Pasang dari foto order'}</button>`:''}</div>
    ${areaT('f-sd','desk','Keterangan produk',1500)}
    <div class="dua">${teksT('f-sb','bahan','Bahan utama',400,'','Boleh kosong')}${teksT('f-sl','lining','Bahan lining',400,'','Boleh kosong')}</div>
    <div class="dua">${teksT('f-sg','benang','Warna benang',200,'','Boleh kosong')}<div class="lb">Contoh warna benang<div class="foto"><label class="tb tipis rona" for="f-sw"><input type="color" id="f-sw" data-f="warna" value="${e(f.warna||'#7a3b1a')}">${f.warna?'Terpasang':'Pilih'}</label>${f.warna?'<button class="taut" data-a="tanpaWarna">Hapus</button>':''}</div></div></div>
    <div class="dua">${teksT('f-sh','hw','Hardware',400,'','Boleh kosong')}${teksT('f-sm','dim','Ukuran',400,'','Boleh kosong')}</div>
    <div class="dua">${teksT('f-sr','berat','Berat',80,'','Boleh kosong')}${teksT('f-so','oleh','Dikerjakan oleh',80)}</div>
    ${areaT('f-sk','khusus','Permintaan khusus',1500)}
    <div class="dua">${teksT('f-sc','nama','Nama customer',120)}${teksT('f-sp','hp','Nomor HP',40,'','Boleh kosong')}</div>
    <div class="dua">${tglIsi('f-st','tgl','Tanggal sheet')}${tglIsi('f-sa','paket','Tanggal kemas')}</div>
    ${kaki}</div>`;
  const li=(n,x,t,maks,p='Boleh kosong')=>`<label for="f-p${x}${n}">${t}<input id="f-p${x}${n}" data-l="item.${n}.${x}" maxlength="${maks}" autocomplete="off" placeholder="${p}" value="${e(f.item[n][x])}"></label>`,la=(n,x,t,maks,p='')=>`<label for="f-p${x}${n}">${t}<input id="f-p${x}${n}" data-lu="item.${n}.${x}" inputmode="numeric" maxlength="${maks}" autocomplete="off" placeholder="${p}" value="${e(f.item[n][x])}"></label>`,lx=(n,x,t,maks)=>`<label for="f-p${x}${n}">${t}<textarea id="f-p${x}${n}" data-l="item.${n}.${x}" maxlength="${maks}" placeholder="Boleh kosong">${e(f.item[n][x])}</textarea></label>`;
  const lf=(n,x,t,maks)=>{const a=f.item[n][x];return `<div class="lb">${t}<ul class="ubin">${a.map((p,i)=>kotakFoto(`item.${n}.${x}.${i}`,p,e(p.c||`Foto ${i+1}`),`${t} ${i+1}, barang ${n+1}`)).join('')}${a.length<maks?kotakFoto(`item.${n}.${x}.${a.length}`,null,'Tambah',`${t} ${a.length+1}, barang ${n+1}`):''}</ul></div>`};
  return `<div class="dl">${kepala2}
    <div class="dua">${teksT('f-pk','kpd','Untuk vendor',120)}${teksT('f-po','no','Nomor PO',40)}</div>
    <div class="dua">${tglIsi('f-pt','tgl','Tanggal PO')}${tglIsi('f-pd','dl','Deadline')}</div>
    ${f.item.map((i,n)=>`<div class="f-due"><div class="kiri-kanan"><b>Barang ${n+1}</b>${f.item.length>1?`<button class="taut" data-a="buangBarang" data-v="${n}">Hapus barang ${n+1}</button>`:''}</div>${li(n,'n','Nama barang',200,'')}
      <div class="dua">${la(n,'q','Jumlah',7)}${la(n,'h','Harga vendor / pcs (Rp)',13,'Boleh menyusul')}</div>
      <div class="dua">${li(n,'benang','Warna benang',200)}${li(n,'dim','Ukuran',300)}</div><div class="dua">${li(n,'finish','Finishing',300)}${li(n,'logo','Logo',200)}</div><div class="dua">${li(n,'groover','Groover',200)}${li(n,'acc','Aksesoris',400)}</div>${li(n,'cust','Customer',120)}
      ${lx(n,'main','Material utama',600)}${lf(n,'fu','Foto material utama',2)}${lx(n,'mp','Material pendukung',600)}${lf(n,'fp','Foto material pendukung',8)}${lf(n,'fc','Contoh yang diinginkan',4)}${lx(n,'spec','Spesifikasi, tercetak merah',2000)}</div>`).join('')}
    ${f.item.length<12?'<div class="aksi"><button class="tb tipis" data-a="tambahBarang">Tambah barang</button></div>':''}
    <div class="dua">${uangT('f-pc','disc','Diskon (Rp)')}<label for="f-pr">Kartu Trello<select id="f-pr" data-f="tr">${pilihan({'':'Jangan ditempel',ya:'Tempel PDF-nya'},f.tr)}</select></label></div>
    <p class="draf" id="p-po" role="status">${totalPo()}</p>
    <small>Harga vendor cuma tercetak di PO, tidak disimpan di TDL. Kalau menerbitkan ulang, isi lagi harganya.</small>
    ${kaki}</div>`;
}
async function kirimLembarK(j){
  const m=M,b=m.b;if(m.simpan)return;
  m.galat=j==='terbit'?galatK(b,m.d):'';if(m.galat)return gambarDlg();
  m.simpan=1;m.basi=0;gambarDlg();
  let data='';
  if(j==='terbit')try{
    const p=await LEMBAR.pdf(await LEMBAR.gambar(document.createElement('canvas'),b,jadiK(b,m.d),{id:m.k,kop:m.r.kop}),b);
    data=await new Promise((r,x)=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.onerror=x;f.readAsDataURL(p)});
  }catch{m.simpan=0;m.galat='Gambarnya gagal dibuat di HP ini. Coba lagi.';if(M===m)gambarDlg();return}
  const r=await api({a:'kerjaTulis',j,b,k:m.k,rv:m.rv,u:m.u,isi:kirimanK(b,m.d),...(data?{data}:{}),...(m.d.tr&&data?{trello:1}:{})});
  m.simpan=0;if(!S)return;
  if(!r?.ok){
    m.galat=r?r.error||'Belum tersimpan.':'Tidak tersambung, jadi belum pasti tersimpan. Tekan lagi, tidak akan dobel.';m.basi=r?.basi;
    if(M===m)gambarDlg();else{LDRAF[kunciK(m)]=m;kabar(m.galat,0,1)}
    return;
  }
  delete LDRAF[kunciK(m)];m.kotor=false;m.draf=false;m.rv=r.rv;m.u=uKerja();m.r.ada=true;m.r.akhir={st:j==='terbit'?'terbit':'draf',tgl:kini(),o:S.saya,no:m.d.no||''};
  if(M===m){if(j==='terbit'){m.form='lihat';m.baru=1;m.berkas=null}gambarDlg();if(j==='terbit')$('dlg').scrollTop=0}
  kabar(r.info||`${lembarNama(b)} ${j==='terbit'?'terbit':'tersimpan sebagai draf'}`,0,r.info);
}

/* ── memilih foto untuk satu kotak ── */
const slotK=v=>{const a=v.split('.'),n=+a.pop();return [a.reduce((o,k)=>o[k],M.d),n]};
function dlgPilih(){
  const v=M.pilih,[a,n]=slotK(v),f=a[n],jenis=v.split('.').slice(-2)[0],t=M.b==='sheet'?LEMBAR.KOTAK[n]:{fu:'Foto material utama',fp:'Foto material pendukung',fc:'Contoh yang diinginkan'}[jenis],geser=(z,j,min,maks,l)=>`<label for="f-z${z}">${j}<input type="range" id="f-z${z}" data-z="${z}" min="${min}" max="${maks}" step="${l}" value="${f[z]}"></label>`;
  return `<div class="dl">${kepalaT(t,`${lembarNama(M.b)} ${e(M.k)}`)}
    ${f?`<canvas id="kv-potong" class="kv" role="img" aria-label="Bagian foto yang terlihat"></canvas>
      ${geser('z','Perbesar',1,4,.05)}<div class="dua">${geser('x','Geser kiri kanan',0,100,1)}${geser('y','Geser atas bawah',0,100,1)}</div>
      ${jenis==='fp'?`<label for="f-zc">Keterangan foto<input id="f-zc" data-z="c" maxlength="80" autocomplete="off" placeholder="Boleh kosong" value="${e(f.c||'')}"></label>`:''}`:''}
    <div class="lb">${f?'Ganti dengan foto order ini':'Dari foto order ini'}${M.r.foto.length?`<ul class="ubin">${M.r.foto.map((id,i)=>`<li><button data-a="pakaiFoto" data-v="${e(id)}" aria-label="Pakai foto ${i+1}" ${M.ambil?'disabled':''}><img src="${mini(id)}" alt="" loading="lazy"></button></li>`).join('')}</ul>`:'<small>Belum ada foto di order ini.</small>'}</div>
    ${galatInq()}
    <div class="foto"><input type="file" id="f-pfoto" accept="image/*" ${M.ambil?'disabled':''}><label for="f-pfoto" class="tb ${f?'tipis':'utama'}">${M.ambil?'Mengambil foto…':'Pilih dari HP'}</label>${f?'<button class="tb tipis" data-a="lepasFoto">Lepas foto</button>':''}</div>
    <div class="aksi">${f?'<button class="tb utama" data-a="selesaiFoto">Selesai</button>':'<button class="tb tipis" data-a="selesaiFoto">Kembali</button>'}</div></div>`;
}
/* Foto order sebagai data, supaya bisa digambar. Yang sudah pernah diambil tidak diambil lagi. */
async function ambilFotoK(m,ids){
  const kurang=ids.filter(id=>!FOTOK.has(id));
  if(kurang.length){
    m.ambil=1;m.galat='';if(M===m)gambarDlg();const r=await api({a:'kerjaFoto',k:m.k,id:kurang});m.ambil=0;if(!S)return [];
    if(r?.ok)Object.entries(r.f).forEach(([id,s])=>FOTOK.set(id,s));
    if(!ids.some(id=>FOTOK.has(id)))m.galat=r?.error||'Fotonya belum terbaca. Coba lagi sebentar lagi.';
    if(M===m)gambarDlg();
  }
  return ids.map(id=>FOTOK.get(id)).filter(Boolean);
}
function lukisPotong(){
  const kv=$('kv-potong');if(!kv||!M?.pilih)return;
  const [a,n]=slotK(M.pilih);LEMBAR.potong(kv,M.b,jadiK(M.b,M.d),{id:M.k,kop:M.r.kop},a[n]).catch(()=>{});
}
function pasangK(m,v,s){
  const baru={s,z:1,x:50,y:50},ini=M===m;if(!ini)return;
  const [a,n]=slotK(v);if(a[n]?.c)baru.c=a[n].c;a[n]=baru;m.kotor=true;gambarDlg();$('dlg').scrollTop=0;
}

/* ── update vendor ── */
const bulanV=()=>V.vbln||kini().slice(0,7);
async function muatVendor(segar){
  const b=bulanV(),ada=VD[b];if(!adaKunci()||ada&&skr()-ada.w<3e5&&!segar)return;
  VD[b]={...ada,w:skr()};const sesi=SESI,r=await api({a:'vendor',m:b});if(sesi!==SESI||!S)return;
  VD[b]=r?.ok?{b:r.b,w:skr()}:{...ada,w:skr()-29e4,galat:r?.error||'Belum tersambung, dicoba lagi sebentar lagi.'};
  if(V.tab==='vendor')segarkan();
}
const stVendor=x=>x.t?`Diterima ${tglU(x.t)}${x.qc?', dari step QC':''}`:x.dua&&x.dua<kini()?`Belum diterima, lewat ${selisih(kini(),x.dua)} hari`:'Belum diterima';
const barisVendor=x=>`<li class="${!x.t&&x.dua&&x.dua<kini()?'telat':''}"><button class="buka" data-a="vendor" data-v="${e(x.id)}"><b>${e(x.n||x.id)}</b><span class="potong">${e([x.id,isiOrder(x)].filter(Boolean).join('. '))}</span><span>Mulai ${x.mulai?tglT(x.mulai):'belum tercatat'}${x.dua?`, jadwal ${tglT(x.dua)}`:''}</span><span class="st">${e(stVendor(x))}</span>${x.ket?`<span class="cat">${e(x.ket)}</span>`:''}</button></li>`;
function dlgVendor(x){
  const isiDia=bolehCatat(),dua=x.awal&&x.dua&&x.awal!==x.dua;
  return `<div class="dl">${kepalaT(e(x.n||x.id),`${e(isiOrder(x))}. ${e(x.id)}`)}
    <ul class="riw dt">${dataT('Mulai dikerjakan',x.mulai?tglT(x.mulai):'<span>Belum tercatat</span>')}${dataT('Jadwal selesai',x.dua?`${tglT(x.dua)}${dua?`<small>Awalnya ${tglT(x.awal)}</small>`:''}`:'<span>Belum diisi</span>')}${isiDia?'':dataT('Diterima Revolt',x.t?e(tglU(x.t)):'<span>Belum</span>')+dataT('Keterangan',x.ket?e(x.ket):'<span>Belum ada</span>')}</ul>
    ${isiDia?`<label for="f-vt">Diterima Revolt tanggal<input type="date" id="f-vt" data-f="t" max="${kini()}" value="${e(M.d.t)}">${x.qc?'<small>Terisi sendiri dari step QC. Ubah kalau aslinya beda.</small>':''}</label>
    ${areaT('f-vk','ket','Keterangan',1000,'Misalnya telat karena menunggu hardware')}
    ${kakiT('simpanVendor','Simpan')}`:''}</div>`;
}

function gambarDlg(){
  const d=$('dlg');
  if(!M){if(d.open)d.close();return}
  if(M.j==='detail'){
    const o=satu(M.k); if(!o){M=null;return gambarDlg()}
    const riw=polaKini(o.t).t==='sekali'?[]:kejadian(plus(o.h,-120),plus(o.h,-1),1).filter(x=>x.t===o.t&&(!belum(x)||x.h<=kini())).slice(-4).reverse();
    if(o.d.foto)muatFoto(o);
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${e(o.t.n)}</h2><p>${panjang(o.h)}${status(o,1)?'. '+e(status(o,1)):''}</p></div>${tutupBtn}</header>
      ${asalTugas(o.t)}${o.t.ket?`<p>${e(o.t.ket)}</p>`:''}${pintuTugas(o.t)}
      ${bolehIsi(o.t)?`<label for="f-cat">Catatan<textarea id="f-cat" maxlength="2000" placeholder="Misalnya tautan laporan, atau yang belum beres">${e(M.cat??o.d.catat)}</textarea></label>`:o.d.catat?`<div class="lb">Catatan<p class="isi-kartu">${e(o.d.catat)}</p></div>`:''}
      ${!o.d.foto&&!bolehIsi(o.t)?'':`<div class="lb">Foto bukti<div class="foto">${o.d.foto?(urlFoto(o)?`<img src="${e(urlFoto(o))}" alt="Foto bukti ${e(o.t.n)}">`:'<small>Memuat foto…</small>'):''}${bolehIsi(o.t)?`<input type="file" id="f-foto" accept="image/*"><label for="f-foto" class="tb tipis">${o.d.foto?'Ganti foto':'Pilih foto'}</label>`:''}</div></div>`}
      ${o.d.s||!bolehIsi(o.t)||polaKini(o.t).t==='sekali'&&bolehAtur(o.t)?'':`<label for="f-geser">Geser ke tanggal lain<input type="date" id="f-geser" value="${o.h}" min="${kini()}" max="${plus(o.asal,60)}">${polaKini(o.t).t==='sekali'?'':'<small>Cuma yang ini. Jadwal rutinnya tetap.</small>'}</label>`}
      <div class="aksi">${!bolehIsi(o.t)||o.d.s&&o.d.cek&&!bolehCek(o.t)?'':`<button class="tb ${o.d.s?'':'utama'}" data-a="centangD" data-v="${e(o.k)}">${o.d.s?'Batalkan selesai':'Tandai selesai'}</button>`}${o.d.s&&!o.d.cek&&bolehCek(o.t)?`<button class="tb utama" data-a="cek" data-v="${e(o.k)}">Cek</button>`:''}${bolehIngat(o)?`<button class="tb ${o.d.s?'tipis':'utama'}" data-a="ingat" data-v="${e(o.k)}">Ingatkan ${e(nm(untuk(o.t)))}</button>`:''}${o.d.s&&o.d.cek&&bolehCek(o.t)&&!bolehIsi(o.t)?`<button class="tb tipis" data-a="batalCek" data-v="${e(o.k)}">Batalkan cek</button>`:''}${!o.d.s&&bolehCek(o.t)?`<button class="tb tipis" data-a="lewati" data-v="${e(o.k)}">${o.d.lewat?'Batal libur':'Liburkan'}</button>`:''}${bolehAtur(o.t)?`<button class="tb tipis" data-a="ubah" data-v="${e(o.t.id)}">Ubah tugas</button>`:''}</div>
      ${daftarIngat(ingatan('t',o.k))}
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
  }else if(M.j==='konten'){
    const k=M.k&&cariKonten(M.k); if(M.k&&!k){M=null;return gambarDlg()}
    if(k&&!M.kotor){M.d=salinKonten(k);M.asli={...M.d}}
    const atas=d.scrollTop;d.innerHTML=dlgKonten(k);d.scrollTop=atas;
  }else if(M.j==='setor'){
    const k=cariSetor(M.k); if(!k){M=null;return gambarDlg()}
    siapkanSetor(k);const atas=d.scrollTop;d.innerHTML=dlgSetor(k);d.scrollTop=atas;
  }else if(M.j==='setorBaru'){
    const atas=d.scrollTop;d.innerHTML=dlgSetorBaru();d.scrollTop=atas;
  }else if(M.j==='inq'){
    const q=cariInq(M.k)||M.isi?.q; if(!q){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=M.form&&M.isi?dlgInqForm(M.isi):dlgInq(q);d.scrollTop=atas;
  }else if(M.j==='terkirim'){
    d.innerHTML=dlgTerkirim();
  }else if(M.j==='kerja'){
    const atas=d.scrollTop;d.innerHTML=dlgKerja();d.scrollTop=atas;if(M.pilih)lukisPotong();else lukisLembar();
  }else if(M.j==='vendor'){
    const x=VD[M.bln]?.b?.find(x=>x.id===M.k);if(!x){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=dlgVendor(x);d.scrollTop=atas;
  }else if(M.j==='uang'){
    const atas=d.scrollTop;d.innerHTML=dlgUang();d.scrollTop=atas;lukisDok();
  }else if(M.j==='pesanan'){
    const p=cariPesanan(M.k); if(!p){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=dlgPesanan(p);d.scrollTop=atas;
  }else if(M.j==='produk'){
    const p=cariProduk(M.k); if(TK&&!p){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=!p?`<div class="dl">${kepalaT('Katalog web')}<p class="kosong">${e(GALAT_TOKO||'Mengambil isi web…')}</p></div>`:M.form?dlgProdukForm(p):dlgProduk(p);d.scrollTop=atas;
  }else if(M.j==='custom'){
    const c=cariCustom(M.k); if(!c){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=M.form?dlgCustomForm(c):dlgCustom(c);d.scrollTop=atas;
  }else if(M.j==='aks'||M.j==='aksIsi'){
    if(!(M.j==='aks'?AK?.kirim.some(x=>x.k===M.k):AK&&cariA(M.k))){M=null;return gambarDlg()}
    const atas=d.scrollTop;d.innerHTML=M.j==='aks'?dlgAks():dlgAksIsi();d.scrollTop=atas;
  }else if(M.j==='stIngat'||M.j==='stJalan'){
    const atas=d.scrollTop;d.innerHTML=M.j==='stIngat'?dlgStIngat():dlgStJalan();d.scrollTop=atas;
  }else if(JTOKO.includes(M.j)){
    const atas=d.scrollTop;d.innerHTML={produkBaru:dlgProdukBaru,customBaru:dlgCustomBaru,aksBaru:dlgAksBaru,voucher:dlgVoucher,massal:dlgMassal,umum:dlgUmum,kota:dlgKota,stPanggil:dlgStPanggil,stChip:dlgStChip}[M.j]();d.scrollTop=atas;
  }else if(M.j==='inqBaru'){
    const atas=d.scrollTop;d.innerHTML=dlgInqBaru();d.scrollTop=atas;
  }else if(M.j==='ingat'){
    const t=tentang(); if(!t){M=null;return gambarDlg()}
    const f=M.d;
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">Ingatkan ${e(nm(f.u))}</h2><p>${e(t.judul)}. ${e(t.ket)}</p></div>${tutupBtn}</header>
      ${!'ts'.includes(M.r)&&bawahan().length>1?`<div class="lb">Siapa<div class="cip">${bawahan().map(o=>`<button data-a="siapaIngat" data-v="${o}" aria-pressed="${f.u===o}">${e(nm(o))}</button>`).join('')}</div></div>`:''}
      <label for="f-ingat">Pesan<textarea id="f-ingat" data-f="x" maxlength="300" placeholder="Boleh dikosongkan">${e(f.x)}</textarea></label>
      <div class="aksi"><button class="tb utama" data-a="kirimIngat">Ingatkan di TDL</button><button class="tb" data-a="kirimIngat" data-v="wa">Sekalian WhatsApp</button></div>
      <small>${e(nm(f.u))} melihatnya di paling atas waktu membuka TDL. HP-nya tidak berbunyi, jadi kalau mendesak pakai WhatsApp.</small>
      ${daftarIngat(ingatan(M.r,M.k))}</div>`;
  }else if(M.j==='bahas'){
    const b=cariBahas(M.k,M.m); if(!b){M=null;return gambarDlg()}
    const m=M.m,buka=rapatBuka(m),h=b.h[m],lama=Object.keys(b.h).filter(k=>k<m).sort().reverse(),tl=tugasBahas(b),atas=d.scrollTop;
    if(!M.kotor)M.d={x:h?.x||'',l:!!h?.l};
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${e(b.j)}</h2><p>Dari ${b.o===S.saya?'kamu':e(nm(b.o))}, meeting ${pendek(b.m)}</p></div>${tutupBtn}</header>
      ${lama.length?`<div class="lb">Hasil sebelumnya<ul class="riw">${lama.map(k=>`<li><div>${e(b.h[k].x||'Belum putus')}</div><span>${pendek(k)}</span></li>`).join('')}</ul></div>`:''}
      ${buka?`<label for="f-hasil">Hasil meeting ${pendek(m)}<textarea id="f-hasil" data-f="x" maxlength="2000" placeholder="Keputusannya apa">${e(M.d.x)}</textarea></label>
      <div class="cip"><button data-a="bahasLagi" aria-pressed="${M.d.l}">Bahas lagi minggu depan</button></div>`:h?`<div class="lb">Hasil meeting ${pendek(m)}<p class="isi-kartu">${e(h.x||'Belum putus')}</p></div>`:''}
      <div class="lb">Tindak lanjut${tl.length?`<ul class="riw">${tl.map(t=>`<li><div>${e(t.n)}<small>${e(nm(t.u))}</small></div><span>${statusTugas(t,m)[1]}</span></li>`).join('')}</ul>`:'<small>Belum ada tugas dari bahasan ini.</small>'}</div>
      ${buka?`<div class="aksi"><button class="tb utama" data-a="simpanHasil">Simpan hasil</button><button class="tb" data-a="tugasBahas">Tambah tugas</button></div>`:''}
      ${buka&&(b.o===S.saya||atasan(S.saya,b.o))?'<div class="aksi"><button class="taut" data-a="ubahBahas">Ubah judul</button><button class="taut" data-a="hapusBahas">Hapus bahasan</button></div>':''}</div>`;
    d.scrollTop=atas;
  }else if(M.j==='bahasBaru'){
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${M.k?'Ubah bahasan':'Tambah bahasan'}</h2><p>Meeting ${panjang(M.m)} jam 13.00</p></div>${tutupBtn}</header>
      <label for="f-bahas">Apa yang dibahas<textarea id="f-bahas" data-f="j" maxlength="200" placeholder="Misalnya vendor sering telat kirim foto">${e(M.d.j)}</textarea></label>
      ${M.galat?`<p class="galat" role="alert">${e(M.galat)}</p>`:''}
      <div class="aksi"><button class="tb utama" data-a="simpanBahas">${M.k?'Simpan':'Tambah'}</button></div></div>`;
  }else if(M.j==='nilai'){
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">Evaluasi ${e(nm(M.e))}</h2><p>Meeting ${panjang(M.m)}</p></div>${tutupBtn}</header>
      <label for="f-nilai">Catatan<textarea id="f-nilai" data-f="x" maxlength="1500" placeholder="Yang sudah baik, dan yang perlu diperbaiki">${e(M.d.x)}</textarea></label>
      <small>Terbaca ${[M.e,...Object.keys(S.orang).filter(o=>atasan(o,M.e))].map(nm).map(e).join(', ').replace(/, ([^,]*)$/,' dan $1')}.</small>
      <div class="aksi"><button class="tb utama" data-a="simpanNilai">Simpan evaluasi</button></div></div>`;
  }else if(M.j==='rilis'){
    d.innerHTML=dlgRilis();
  }else if(M.j==='akun'){
    d.innerHTML=`<div class="dl"><header><div><h2 id="dj">${e(nm(S.saya))}</h2><p>${ANTRE.length?`${ANTRE.length} isian belum terkirim`:SAMPAI?`Tersimpan semua, terakhir dicek jam ${SAMPAI}`:'Data terakhir di HP ini'}</p></div>${tutupBtn}</header>
      ${terpasang()?'':`<div class="lb">Pasang di layar utama${PASANG?'<button class="tb utama" data-a="pasang">Pasang di HP ini</button>':'<small>Android: buka di Chrome, tekan titik tiga, pilih Tambahkan ke layar utama.<br>iPhone: buka di Safari, tekan tombol Bagikan, pilih Tambah ke Layar Utama.</small>'}</div>`}
      ${M.yakin?`<p class="galat">${ANTRE.length} isian belum terkirim. Isiannya tetap di HP ini dan terkirim waktu kamu masuk lagi.</p>`:''}
      <div class="aksi">${bolehSetelan()?'<button class="tb" data-a="setelan">Setelan</button>':''}<button class="tb" data-a="rilis">Yang baru</button><button class="tb" data-a="keluar">${M.yakin?'Tetap keluar':'Keluar'}</button></div></div>`;
  }else{
    const f=M.d,t=f.t;
    d.innerHTML=`<div class="dl"><header><h2 id="dj">${M.id?'Ubah tugas':'Tambah tugas'}</h2>${tutupBtn}</header>
      <label for="f-untuk">Tugas untuk<select id="f-untuk" data-f="untuk">${f.untuk?'':'<option value="" selected>Pilih orangnya</option>'}${Object.keys(S.orang).sort((a,b)=>(b===S.saya)-(a===S.saya)).map(o=>`<option value="${o}" ${f.untuk===o?'selected':''}>${e(nm(o))}${o===S.saya?' (aku)':''}</option>`).join('')}</select></label>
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
const fokusT=q=>{gambarDlg();$('dlg').querySelector(q)?.focus({preventScroll:true})};
/* Data baru datang dari server: yang sedang mengetik tidak diganggu. */
function segarkan(){
  const f=document.activeElement,ketik=f&&/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName);
  if(!(ketik&&f.closest('main')))gambar();else if(f.matches('.cari')){isiStok();isiPesanan();isiCustom();isiAks();isiKota();isiUang();isiChip()}
  if(M&&!(ketik&&f.closest('dialog'))&&!['tugas','bahasBaru','nilai','setorBaru'].includes(M.j))gambarDlg();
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

/* Hasil yang sudah diketik tidak boleh hilang waktu jendelanya ditutup. */
function simpanHasil(){
  if(M?.j!=='bahas'||!M.kotor)return false;
  const {k,m,d}=M;M.kotor=false;
  ANTRE.push({j:'bahasHasil',k,v:{m,x:d.x.trim(),l:!!d.l},id:acak(),w:skr()});simpanAntre();susun();gambar();sinkron();return true;
}

const AKSI={
  orang(v){V.orang=v;gambar()},
  tab(v){V.tab=v;V.rapat='';if(v==='hari'){V.hari=kini();V.bln=V.hari.slice(0,7)}gambar();scrollTo(0,0)},
  rapatGeser(v){const m=plus(rapatTampil(),7*v);V.rapat=+v&&m>=RAPAT_AWAL&&m<rapatKini()?m:'';gambar()},
  sorotSemua(v){V.sorot=v;gambar()},
  bahasBaru(){M={j:'bahasBaru',m:V.tab==='rapat'?rapatTampil():rapatKini(),d:{j:''}};gambarDlg();$('f-bahas').focus()},
  ubahBahas(){simpanHasil();const b=cariBahas(M.k,M.m);M={j:'bahasBaru',k:b.id,m:b.m,kembali:M.m,d:{j:b.j}};gambarDlg();$('f-bahas').focus()},
  simpanBahas(){
    const j=M.d.j.trim().replace(/\s+/g,' '),{k,m,kembali}=M;
    if(!j){M.galat='Isi dulu yang mau dibahas.';gambarDlg();$('f-bahas').focus();return}
    if(k){const lama=cariBahas(k,kembali).j;M=null;return ubah('Bahasan diubah',[{j:'bahas',k,v:{m:kembali,j}}],[{j:'bahas',k,v:{m:kembali,j:lama}}])}
    const id='b'+skr().toString(36)+acak();M=null;ubah('Bahasan ditambahkan',[{j:'bahas',k:id,v:{m,j,a:''}}],[{j:'bahasHapus',k:id}]);
  },
  bahasIni(a){const x=sorot(RAPAT[rapatTampil()].r).flatMap(g=>g[1]).find(x=>x.a===a);if(!x)return;
    const id='b'+skr().toString(36)+acak(),j=(a[0]==='x'?x.n:a[0]==='o'?`Order ${x.n}: ${x.x.split('. ').pop().toLowerCase()}`:`${x.n} (${x.x})`).slice(0,200);
    ubah('Masuk ke bahasan',[{j:'bahas',k:id,v:{m:rapatTampil(),j,a}}],[{j:'bahasHapus',k:id}])},
  bahasBuka(k){M={j:'bahas',k,m:rapatTampil(),d:{x:'',l:false}};gambarDlg();$('dlg').scrollTop=0},
  bahasLagi(){M.d.l=!M.d.l;M.kotor=true;gambarDlg();$('dlg').querySelector('[data-a=bahasLagi]').focus()},
  simpanHasil(){const ada=simpanHasil();M=null;gambarDlg();if(ada)kabar('Hasil meeting tersimpan')},
  hapusBahas(){const salinan=salin(cariBahas(M.k,M.m)),k=M.k;M=null;ubah('Bahasan dihapus',[{j:'bahasHapus',k}],[{j:'bahasHapus',k,v:{b:1},salinan}],1)},
  /* Tindak lanjut = tugas TDL biasa, jadi muncul di Hari ini yang punya tugas. */
  tugasBahas(){
    simpanHasil();const {k,m}=M,b=cariBahas(k,m),h=[plus(m,6),kini()].sort().pop();
    M={j:'tugas',bahas:{k,m},d:{untuk:atur()?'':S.saya,n:'',ket:`Dari meeting ${pendek(m)}: ${b.j}`,t:'sekali',tgl:h,hari:[dow(h)],mulai:h,tb:tgl(h).getDate()}};gambarDlg();$('f-nama').focus()},
  nilai(o){const m=rapatTampil();M={j:'nilai',e:o,m,d:{x:nilaiOrang(o,m)?.x||''}};gambarDlg();$('f-nilai').focus()},
  simpanNilai(){const {e:o,m,d}=M,lama=nilaiOrang(o,m)?.x||'',x=d.x.trim();M=null;if(x===lama)return gambarDlg();
    ubah(x?`Evaluasi ${nm(o)} tersimpan`:`Evaluasi ${nm(o)} dikosongkan`,[{j:'nilai',k:'nilai',v:{m,e:o,x}}],[{j:'nilai',k:'nilai',v:{m,e:o,x:lama}}])},
  salinRapat(){tempel(teksRapat(rapatTampil()),'Hasil meeting tersalin, tinggal tempel di WhatsApp')},
  sf(v){V.sf=v;gambar()},
  bukaOpname(){simpanCatat();M=null;gambarDlg();V.sf='belum';V.cari='';AKSI.tab('stok')},
  kf(v){V.kf=v;gambar()},
  kbulan(v){const [y,m]=(V.kbln||kini()).split('-').map(Number),b=iso(new Date(y,m-1+ +v,1)).slice(0,7),[a,z]=kontenBatas();if(!+v)V.kbln='';else if(b>=a.slice(0,7)&&b<=z.slice(0,7))V.kbln=b;gambar()},
  setor(k){const d=cariSetor(k);if(!d)return;const q=KDRAF[k];M=q?{j:'setor',k,d:salin(q.d),kotor:true,draf:true}:{j:'setor',k};gambarDlg();$('dlg').scrollTop=0},
  lihatS(i){M.lihat=i;M.yakin='';gambarDlg();$('dlg').scrollTop=0},
  geserS(v){
    const a=cariSetor(M.k).file,i=a.findIndex(f=>f.i===M.lihat)+ +v,lama=M.lihat;M.yakin='';
    M.lihat=+v&&a[i]?a[i].i:'';gambarDlg();
    if(M.lihat)$('dlg').scrollTop=0;else $('dlg').querySelector(`[data-a=lihatS][data-v="${lama}"]`)?.focus()},
  pilihS(t){const z=M.d.p[M.lihat];z[t]=z[t]?0:1;M.kotor=true;fokusT(`[data-a=pilihS][data-v=${t}]`)},
  buangSetor(){delete KDRAF[M.k];AKSI.setor(M.k)},
  kirimS(){
    const k=M.k,d=M.d,n=Object.values(d.p).reduce((s,z)=>s+!!z.s+!!z.f,0);delete KDRAF[k];M=null;
    ubah(n?`${n} pilihan terkirim ke ${nm(PEMOSTING)}`:'Selesai, tidak ada yang dipakai',[{j:'setorPilih',k,v:{c:d.c.trim(),p:Object.fromEntries(Object.entries(d.p).map(([i,z])=>[i,{s:+!!z.s,f:+!!z.f,x:z.x.trim()}]))}}])},
  posS(v){const [i,t]=v.split('|');ubah(`Tercatat sudah diposting di ${TUJUAN[t].toLowerCase()}`,[{j:'setorPos',k:M.k,v:{i,t,ya:true}}])},
  batalPosS(v){const [i,t]=v.split('|');ubah('Kembali jadi belum diposting',[{j:'setorPos',k:M.k,v:{i,t,ya:false}}])},
  hapusS(){const {k,lihat:i}=M;if(M.yakin!==i){M.yakin=i;return gambarDlg()}
    M.lihat=M.yakin='';if(M.d)delete M.d.p[i];ubah('File dihapus',[{j:'setorHapus',k,v:{i}}])},
  ingatSetor(k){simpanDraf();const d=cariSetor(k);if(!d)return;M={j:'ingat',r:'s',k,d:{u:giliranS(d),x:''}};gambarDlg();$('dlg').scrollTop=0},
  setorBaru(){M=KDRAF.setorBaru||{j:'setorBaru',d:{j:''},file:[],galat:''};delete KDRAF.setorBaru;gambarDlg();$('dlg').scrollTop=0},
  lepasS(i){M.file=M.file.filter(x=>x.i!==i);PRATINJAU.delete(i);M.galat='';M.kotor=!!M.file.length||!!M.d.j.trim();gambarDlg()},
  mulaiS(){UNGGAH={k:'s'+skr().toString(36)+acak(),j:M.d.j.trim(),a:M.file,aktif:true};M={j:'setorBaru',d:{j:''},file:[],galat:''};jalanUnggah()},
  ulangU(){UNGGAH.a.forEach(x=>{if(x.st==='gagal')x.st=''});jalanUnggah()},
  buangU(){selesaiU()},
  bukaKonten(){simpanCatat();M=null;gambarDlg();AKSI.tab('setoran')},
  konten(k){if(cariKonten(k))bukaJendelaKonten(k)},
  kontenBaru(tg){bukaJendelaKonten('',tg)},
  buangDraf(){const {k}=M;delete KDRAF[k||'baru'];bukaJendelaKonten(k)},
  statusKonten(v){M.d.status=v;M.kotor=true;gambarDlg();$('dlg').querySelector(`[data-a=statusKonten][data-v="${v}"]`).focus()},
  salinCaption(){const v=M.d.caption.trim();if(!v){$('n-kap').textContent='Caption masih kosong.';return}
    const j=t=>{const n=$('n-kap');if(n)n.textContent=t};try{navigator.clipboard.writeText(v).then(()=>j('Tersalin.'),()=>j('Browser menolak menyalin.'))}catch{j('Browser menolak menyalin.')}},
  simpanKonten(){
    const {k,d,asli}=M,x={...d,ide:d.ide.trim(),caption:d.caption.trimEnd(),link:d.link.trim()},[a,z]=kontenBatas();
    M.galat=!x.tgl?'Pilih dulu tanggalnya.':x.tgl<a||x.tgl>z?`Tanggalnya antara ${pendek(a)} dan ${pendek(z)}.`:!x.jenis?'Pilih dulu jenisnya.':!x.ide?'Isi dulu idenya.':x.link&&!adaLink(x.link)?'Link asset harus diawali http:// atau https://':'';
    if(M.galat)return gambarDlg();
    delete KDRAF[k||'baru'];M=null;if(x.tgl!==asli.tgl||!k)V.kbln=x.tgl.slice(0,7);
    if(!k){if(V.kf!==x.status)V.kf='';const id='K'+skr().toString(36)+acak().slice(0,4);return ubah('Konten ditambahkan',[{j:'konten',k:id,v:{...x,b:1}}],[{j:'kontenHapus',k:id}])}
    const beda=KISI.filter(f=>x[f]!==asli[f]),ambil=o=>Object.fromEntries(beda.map(f=>[f,o[f]]));
    if(!beda.length)return semuanya();
    ubah(beda.includes('status')?`Konten jadi ${x.status.toLowerCase()}`:'Konten tersimpan',[{j:'konten',k,v:ambil(x)}],[{j:'konten',k,v:ambil(asli)}]);
  },
  hapusKonten(){if(!M.yakin){M.yakin=1;return gambarDlg()}
    const k=M.k,v={...salinKonten(cariKonten(k)),b:1};delete KDRAF[k];M=null;ubah('Konten dihapus',[{j:'kontenHapus',k}],[{j:'konten',k,v}])},
  ingatKonten(k){simpanDraf();M={j:'ingat',r:'k',k,d:{u:bawahan()[0],x:''}};gambarDlg();$('dlg').scrollTop=0},
  qf(v){V.qf=v;gambar()},
  inq(k){simpanDraf();if(!cariInq(k))return;M={j:'inq',k};$('dlg').scrollTop=0;ambilInq()},
  ambilInq(){delete QDRAF[kunciQ(M)];M.kotor=false;ambilInq()},
  inqTambah(){const q=QDRAF.baru;M={j:'inqBaru',foto:[],u:'q'+skr().toString(36)+acak(),d:{nama:'',phone:'',email:'',dob:'',address:'',produk:'',qty:'',spec:'',vendor:RADJA},...(q?{d:{...q.d},foto:q.foto,u:q.u,kotor:true,draf:true}:{})};gambarDlg();$('dlg').scrollTop=0;$('f-qn').focus()},
  formInq(v){bukaFormInq(v)},
  batalInq(){delete QDRAF[kunciQ(M)];M={j:'inq',k:M.k,isi:M.isi};gambarDlg();$('dlg').scrollTop=0},
  buangDrafInq(){delete QDRAF[kunciQ(M)];if(M.j==='inqBaru')return AKSI.inqTambah();const f=M.form;M={j:'inq',k:M.k,isi:M.isi};bukaFormInq(f)},
  kosongkanFoto(){M.foto=[];M.kotor=true;gambarDlg()},
  susunInq(){M.d.brief=M.isi.auto;M.kotor=true;gambarDlg();$('f-qb').focus({preventScroll:true})},
  pakaiChip(){
    const [b,x]=butirChip(),c=M.c,t=(p,cara,v)=>{M.d.brief=tulisChip(M.d.brief,p,cara,v)};
    if(b.tambahan==='benang'){t(b.baris,'ganti',x.v);if(c.b&&b.barisUk)t(b.barisUk,'ganti',c.b);if(c.w&&b.barisWarna)t(b.barisWarna,'ganti',c.w)}
    else{const n=(c.n||'').trim();t(b.baris,b.cara,[x.v,b.tambahan==='aksesoris'&&c.b,b.tambahan&&c.w,b.tambahan==='aksesoris'&&n&&(/^[0-9]+$/.test(n)?n+' pcs':n)].filter(Boolean).join(' - '))}
    M.kotor=true;M.c={k:c.k};M.cInfo=`${x.v} masuk ke ${b.j}.`;gambarDlg();$('f-cv').focus({preventScroll:true});
  },
  simpanInq(){
    const {d,asli,form,h}=M,rapi=f=>f==='phone'&&d[f].trim()===''&&asli[f]==='-'?'-':d[f],v=Object.fromEntries(QISI[form].filter(f=>rapi(f)!==asli[f]).map(f=>[f,rapi(f)]));
    M.galat=!Object.keys(v).length?'Belum ada yang diubah.':'';if(M.galat)return gambarDlg();
    kirimInq({j:'simpan',v,...(form==='brief'?{h}:{})},{customer:'Data customer tersimpan',pesanan:'Pesanan tersimpan',hpp:'HPP tersimpan',brief:'Brief tersimpan'}[form]);
  },
  simpanInqBaru(){
    M.galat=!M.d.nama.trim()?'Isi dulu namanya.':!M.d.produk.trim()?'Isi dulu produknya.':'';if(M.galat)return gambarDlg();
    kirimInq({j:'tambah',u:M.u,v:M.d,foto:M.foto},'Inquiry tersimpan');
  },
  yakinInq(v){M.yakin=v;M.galat='';gambarDlg();$('dlg').scrollTop=0;$('dlg').querySelector('.f-due .tb')?.focus({preventScroll:true})},
  pilihStatusInq(v){if(v===M.isi.q.st)return;if(v==='Batal'||v==='Ditolak')return AKSI.yakinInq(v);M.yakin='';AKSI.statusInq(v)},
  statusInq(v){kirimInq({j:'simpan',v:{status:v}},v==='New'?'Status jadi baru':v==='Dihubungi'?'Sudah dihubungi, tercatat':`Inquiry ${v.toLowerCase()}`)},
  radjaInq(){M.ur=M.ur||acak();kirimInq({j:'radja',u:M.ur},'Terkirim ke Radja')},
  jadiInq(){kirimInq({j:'jadi'},'Jadi order')},
  ingatInq(k){simpanDraf();M={j:'ingat',r:'q',k,d:{u:bawahan()[0],x:''}};gambarDlg();$('dlg').scrollTop=0},
  uf(v){V.uf=v;V.cu='';gambar()},
  uang(k){simpanDraf();M={j:'uang',k};$('dlg').scrollTop=0;ambilUang()},
  uangOrder(){M={j:'uang',k:M.k,asal:1};$('dlg').scrollTop=0;ambilUang()},
  ambilUang(){delete UDRAF[kunciU(M)];ambilUang()},
  formUang(f){bukaFormUang(f)},
  batalUang(){delete UDRAF[kunciU(M)];M={j:'uang',k:M.k,isi:M.isi,asal:M.asal};gambarDlg();$('dlg').scrollTop=0},
  buangDrafU(){delete UDRAF[kunciU(M)];M.kotor=false;bukaFormUang(M.form)},
  simpanUang(){
    const d=M.d,v=uangBeda();
    M.galat=d.um==='ada'&&!digit(d.dp)?'Isi nilai DP-nya.':d.um==='ada'&&!d.tdp?'Isi tanggal DP-nya.':d.pl==='ada'&&!d.tln?'Isi tanggal pelunasannya.':d.hj!==''&&d.um==='ada'&&digit(d.dp)>digit(d.hj)?'DP lebih besar daripada harga jual.':!Object.keys(v).length?'Belum ada yang diubah.':'';
    if(M.galat)return gambarDlg();
    kirimUang({j:'uang',rv:M.rv,v},'Uang order tersimpan');
  },
  simpanKontak(){
    const v=Object.fromEntries(Object.entries(M.d).filter(([f,x])=>x.trim()!==(M.asli[f]||'').trim()));
    M.galat=Object.keys(v).length?'':'Belum ada yang diubah.';if(M.galat)return gambarDlg();
    kirimUang({j:'kontak',v},'Kontak tersimpan');
  },
  tambahItem(){M.d.item.push({n:'',w:'',u:'',q:'1',h:''});M.kotor=true;gambarDlg();$('f-in'+(M.d.item.length-1)).focus()},
  buangItem(i){M.d.item.splice(+i,1);M.kotor=true;gambarDlg()},
  terbitkan(){terbitkanDok()},
  lihatDok(no){const d=M.isi.dok.find(x=>x.no===no);if(d?.isi){M={j:'uang',k:M.k,isi:M.isi,asal:M.asal,form:'lihat',lihat:{j:d.j,no,isi:{kpd:'',hp:'',note:'',valid:'',lama:'',syarat:'',cara:'',untuk:'',...d.isi}}};gambarDlg();$('dlg').scrollTop=0}},
  ulangDok(){bukaFormUang('dok',M.lihat.j)},
  async kirimDok(){
    const m=M,b=m.berkas;if(!b)return;
    if(bisaBagi){try{await navigator.share({files:[b]})}catch(x){if(x?.name!=='AbortError')kabar('HP ini menolak membagikan gambarnya')}return}
    const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=b.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
  },
  /* kerja order */
  balikOrder(){const k=M.k;simpanDraf();cariOrder(k)?AKSI.order(k):AKSI.terkirim(k)},
  terkirim(k){simpanDraf();M={j:'terkirim',k};$('dlg').scrollTop=0;ambilKerja()},
  semuaTanya(){V.semuaT=!V.semuaT;gambar()},
  async tarik(){
    if(V.tarik)return;V.tarik=1;gambar();
    const r=await api({a:'tarik'});V.tarik=0;if(!S)return;
    if(r?.ok){kabar('Sudah sama dengan Trello');wKerja=0;Object.values(JEJAK).forEach(x=>x.w=0);sinkron()}else kabar(r?.error||'Belum tersambung. Coba lagi sebentar lagi.',0,1);
    segarkan();
  },
  kerja(b){
    const k=M.k;simpanDraf();M={j:'kerja',k,b};$('dlg').scrollTop=0;
    if(b!=='sheet'&&b!=='po')return ambilKerja();
    const q=LDRAF[kunciK(M)];if(!q)return ambilLembar();
    M={...q,draf:true,simpan:0,pilih:''};gambarDlg();$('dlg').scrollTop=0;
  },
  ambilKerja(){ambilKerja()},
  async centangK(i){
    const m=M,x=m.isi.cek.find(c=>c.k===i),lama=x.w;if(x.s)return kabar('Masih menyimpan, tunggu sebentar.');
    const [y,b,h]=kini().split('-'),j=new Date(skr()+7*36e5).toISOString().slice(11,16);
    x.s=1;x.w=lama?'':`${h}/${b}/${y.slice(2)} ${j} ${nm(S.saya)}`;fokusT(`[data-a=centangK][data-v="${i}"]`);
    const r=await api({a:'kerjaTulis',j:'cek',k:m.k,item:i,v:x.w?1:0});x.s=0;if(!S)return;
    if(r?.ok)x.w=r.w||'';else{x.w=lama;kabar(r?.error||'Tidak tersambung, centangnya belum tersimpan.',0,1)}
    if(M===m)segarkan();
  },
  async reviewK(v){
    const m=M;if(m.simpan)return;m.simpan=1;gambarDlg();
    const r=await api({a:'kerjaTulis',j:'cek',k:m.k,item:'afterSales',v:+v});m.simpan=0;if(!S)return;
    if(r?.ok){m.isi.as=r.w||'';const x=kirimK(m.k);if(x)x.as=r.w?1:0;if(KT)KT.rev='';kabar(r.w?'Tercatat sudah ditanya':'Dibatalkan')}else kabar(r?.error||'Tidak tersambung, belum tersimpan.',0,1);
    if(M===m)gambarDlg();if(V.tab==='order')gambar();
  },
  ambilLembar(){delete LDRAF[kunciK(M)];M.kotor=false;M.draf=false;ambilLembar()},
  buangLembar(){AKSI.ambilLembar()},
  ulangLembar(){if(!M.yakin){M.yakin=1;return kabar('Isian sekarang diganti isi kartu. Tekan sekali lagi kalau yakin.')}M.yakin=0;ambilLembar(1)},
  batalLembar(){delete LDRAF[kunciK(M)];M.kotor=false;AKSI.balikOrder()},
  ubahLembar(){M.form='isi';M.baru=0;M.berkas=null;gambarDlg();$('dlg').scrollTop=0},
  drafLembar(){kirimLembarK('draf')},
  terbitLembar(){kirimLembarK('terbit')},
  async kirimLembar(){
    const b=M.berkas;if(!b)return;
    if(bisaBagi){try{await navigator.share({files:b})}catch(x){if(x?.name!=='AbortError')kabar('HP ini menolak membagikan gambarnya')}return}
    for(const f of b){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);await new Promise(r=>setTimeout(r,300))}
  },
  tanpaWarna(){M.d.warna='';M.kotor=true;gambarDlg()},
  tambahBarang(){M.d.item.push(barangK());M.kotor=true;gambarDlg();$('f-pn'+(M.d.item.length-1)).focus()},
  buangBarang(i){M.d.item.splice(+i,1);M.kotor=true;gambarDlg()},
  pilihFoto(v){M.pilih=v;M.galat='';M.atas=$('dlg').scrollTop;gambarDlg();$('dlg').scrollTop=0},
  selesaiFoto(){M.pilih='';M.galat='';gambarDlg();$('dlg').scrollTop=M.atas||0},
  lepasFoto(){const [a,n]=slotK(M.pilih);if(M.b==='sheet')a[n]=null;else a.splice(n,1);M.kotor=true;AKSI.selesaiFoto()},
  async pakaiFoto(id){
    const m=M,v=m.pilih;if(m.ambil)return;
    const [s]=await ambilFotoK(m,[id]);
    if(s&&m.pilih===v)pasangK(m,v,s);
  },
  async fotoOtomatis(){
    const m=M;if(m.ambil)return;const a=await ambilFotoK(m,m.r.foto.slice(0,7));
    if(!a.length||m.d.f.some(Boolean))return;
    a.forEach((s,i)=>{m.d.f[i]={s,z:1,x:50,y:50}});m.kotor=true;if(M===m&&!m.pilih)gambarDlg();
  },
  /* update vendor */
  vGeser(v){const [y,m]=bulanV().split('-').map(Number),b=iso(new Date(y,m-1+ +v,1)).slice(0,7),k=kini().slice(0,7);V.vbln=!+v||b>=k?'':b;gambar()},
  vendor(k){
    const x=VD[bulanV()]?.b?.find(x=>x.id===k);if(!x)return;simpanDraf();
    const q=LDRAF['v|'+k],d={t:/^\d{4}-/.test(x.t)?x.t:'',ket:x.ket||''};M={j:'vendor',k,bln:bulanV(),d:q?q.d:{...d},asli:d,kotor:!!q};gambarDlg();$('dlg').scrollTop=0},
  async simpanVendor(){
    const m=M,v=Object.fromEntries(['t','ket'].filter(f=>m.d[f].trim()!==m.asli[f]).map(f=>[f,m.d[f].trim()]));if(m.simpan)return;
    m.galat=!Object.keys(v).length?'Belum ada yang diubah.':v.t>kini()?'Tanggal diterimanya belum lewat.':'';if(m.galat)return gambarDlg();
    m.simpan=1;gambarDlg();const r=await api({a:'kerjaTulis',j:'vendor',k:m.k,v});m.simpan=0;if(!S)return;
    if(!r?.ok){m.galat=r?.error||'Tidak tersambung, jadi belum pasti tersimpan. Tekan lagi, tidak akan dobel.';if(M===m)gambarDlg();else kabar(m.galat,0,1);return}
    delete LDRAF['v|'+m.k];m.kotor=false;const x=VD[m.bln]?.b?.find(x=>x.id===m.k);if(x){Object.assign(x,v);if('t' in v)x.qc=0}
    if(M===m){M=null;gambarDlg()}gambar();kabar('Catatan vendor tersimpan');muatVendor(1);
  },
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
  /* toko */
  pf(v){V.pf=v;V.cp='';gambar()},
  pesanan(k){if(!cariPesanan(k))return;simpanDraf();M={j:'pesanan',k};gambarDlg();$('dlg').scrollTop=0},
  statusPesanan(v){const k=M.k,p=cariPesanan(k),st=p.st;if(st===v)return;
    ubah(`${k} jadi ${v.toLowerCase()}`,[{j:'pesanan',k,v:{st:v,dari:st}}],[{j:'pesanan',k,v:{st,dari:v}}]);$('dlg').querySelector(`[data-a=statusPesanan][data-v="${v}"]`)?.focus({preventScroll:true})},
  ingatPesanan(k){simpanDraf();M={j:'ingat',r:'w',k,d:{u:bawahan()[0],x:''}};gambarDlg();$('dlg').scrollTop=0},
  ingatProduk(k){simpanDraf();M={j:'ingat',r:'p',k,d:{u:bawahan()[0],x:''}};gambarDlg();$('dlg').scrollTop=0},
  produk(k){simpanDraf();M={j:'produk',k};if(!TK)muatToko();gambarDlg();$('dlg').scrollTop=0},
  statusProduk(v){const p=cariProduk(M.k);if(p.st===v)return;kirimToko({j:'produk',k:p.id,v:{st:v}},`${p.n} ${v==='sembunyi'?'disembunyikan':v==='habis'?'ditandai habis':'dijual lagi'}`,{j:'produk',k:p.id})},
  formProduk(form){const p=cariProduk(M.k);bukaT('produk',p.id,formT[form](p),{form,rv:p.rv||0});if(!['warna','detail','ukuran'].includes(form))$('dlg').querySelector('.dl input,.dl select').focus({preventScroll:true})},
  batalProduk(){delete TDRAF[kunciT(M)];M={j:'produk',k:M.k};gambarDlg();$('dlg').scrollTop=0},
  ambilProduk(){delete TDRAF[kunciT(M)];M={j:'produk',k:M.k};wToko=0;muatToko();gambarDlg();$('dlg').scrollTop=0},
  buangDrafT(){const m=M;delete TDRAF[kunciT(m)];m.kotor=false;m.j==='produk'||m.j==='custom'?(M={j:m.j,k:m.k},AKSI[m.j==='produk'?'formProduk':'formCustom'](m.form)):AKSI[{voucher:m.k?'voucher':'voucherBaru',kota:m.k?'kota':'kotaBaru'}[m.j]||m.j](m.k)},
  simpanProduk(){
    const {k,form,d,asli,rv}=M,p=cariProduk(k);let v={},g='';
    const beda=f=>JSON.stringify(d[f])!==JSON.stringify(asli[f]);
    if(form==='harga'){
      const x=hargaBaru(p,d);
      if(d.dj&&!x.dv)g=d.dj==='%'?'Isi dulu berapa persen.':'Isi dulu harga promonya.';
      if(beda('harga'))v.harga=x.harga;
      if(['dj','dv','dari','sampai'].some(beda))v={...v,dj:x.dj,dv:x.dv,dari:x.dari,sampai:x.sampai};
    }else if(form==='warna'){if(beda('warna')||beda('awal'))v={warna:d.warna,awal:d.awal}}
    else if(form==='detail'){if(beda('df'))v={df:d.df}}
    else if(form==='ukuran'){if(beda('uk')||beda('uj'))v={uk:d.uk,uj:d.uk.length?d.uj:''}}
    else if(form==='nama')Object.keys(d).filter(beda).forEach(f=>{v[f]=d[f]});
    else{if(beda('g'))v.g=digit(d.g);if(['d0','d1','d2'].some(beda))v.d=dusP(d)}
    M.galat=g||(Object.keys(v).length?'':'Belum ada yang diubah.');if(M.galat)return gambarDlg();
    kirimToko({j:'produk',k,rv,v},p.st==='sembunyi'?'Tersimpan. Produknya masih disembunyikan':'Tersimpan, web sudah ikut',{j:'produk',k});
  },
  produkBaru(){bukaT('produkBaru','',{n:'',k:'',harga:'',ket:''},{u:'x'+skr().toString(36)+acak().slice(0,4)});$('f-tn').focus()},
  simpanProdukBaru(){const {d,u}=M;M.galat=!d.n.trim()?'Isi dulu namanya.':!d.k?'Pilih dulu kelompoknya.':!digit(d.harga)?'Isi dulu harganya.':'';if(M.galat)return gambarDlg();
    kirimToko({j:'produk',u,v:{n:d.n,k:d.k,harga:digit(d.harga),ket:d.ket}},'Produk ditambahkan, masih disembunyikan',{j:'produk',k:u})},
  tambahWarna(){M.d.warna.push({id:'',en:'',h:'#1c1c1c',f:''});M.kotor=true;gambarDlg();$('f-ti'+(M.d.warna.length-1)).focus()},
  buangWarna(i){const d=M.d;i=+i;d.warna.splice(i,1);d.awal=i<d.awal?d.awal-1:Math.min(d.awal,Math.max(0,d.warna.length-1));M.kotor=true;gambarDlg()},
  awalWarna(i){M.d.awal=+i;M.kotor=true;fokusT(`[data-a=awalWarna][data-v="${i}"]`)},
  buangDetail(i){M.d.df.splice(+i,1);M.kotor=true;gambarDlg()},
  tambahUkuran(){M.d.uk.push({u:'',cm:'',x:0});M.kotor=true;gambarDlg();$('f-uu'+(M.d.uk.length-1)).focus()},
  buangUkuran(i){M.d.uk.splice(+i,1);M.kotor=true;gambarDlg()},
  habisUkuran(i){const q=M.d.uk[+i];q.x=q.x?0:1;M.kotor=true;fokusT(`[data-a=habisUkuran][data-v="${i}"]`)},
  voucher(k){const v=TK.voucher.find(v=>v.kode===k);if(v)bukaT('voucher',k,{aktif:v.aktif,j:v.j,v:ribu(v.v),maks:ribu(v.maks),min:ribu(v.min),k:v.k.length?v.k:Object.keys(KEL),gabung:v.gabung,dari:v.dari||'',sampai:v.sampai||'',catatan:v.catatan||''})},
  voucherBaru(){bukaT('voucher','',{kode:'',aktif:1,j:'%',v:'',maks:'',min:'',k:Object.keys(KEL),gabung:0,dari:'',sampai:'',catatan:''});$('f-vkode').focus()},
  aktifT(v){M.d.aktif=v?1:0;M.kotor=true;fokusT(`[data-a=aktifT][data-v="${v}"]`)},
  kelVoucher(k){const a=M.d.k;M.d.k=a.includes(k)?a.filter(x=>x!==k):[...a,k];M.kotor=true;fokusT(`[data-a=kelVoucher][data-v="${k}"]`)},
  gabungVoucher(v){M.d.gabung=v?1:0;M.kotor=true;fokusT(`[data-a=gabungVoucher][data-v="${v}"]`)},
  simpanVoucher(){const {d,k}=M;M.galat=!k&&!d.kode.trim()?'Isi dulu kodenya.':!digit(d.v)?'Isi dulu potongannya.':!d.k.length?'Pilih dulu berlaku untuk produk apa.':'';if(M.galat)return gambarDlg();
    kirimToko({j:'voucher',k:k||'',v:{...d,v:digit(d.v),maks:d.j==='%'?digit(d.maks):0,min:digit(d.min)}},d.aktif?'Voucher tersimpan dan menyala':'Voucher tersimpan, masih mati')},
  massal(){bukaT('massal','',{k:'',dv:'',dari:'',sampai:''})},
  simpanMassal(){const {d}=M,dv=digit(d.dv);M.galat=String(d.dv).trim()===''?'Isi dulu berapa persen. Isi 0 untuk menghapus diskonnya.':dv>95?'Diskonnya paling besar 95%.':'';if(M.galat)return gambarDlg();
    if(!M.yakin){M.yakin=1;return gambarDlg()}
    kirimToko({j:'massal',k:d.k,v:dv?{dj:'%',dv,dari:d.dari,sampai:d.sampai}:{}},dv?'Diskon terpasang, web sudah ikut':'Diskon dihapus, web sudah ikut')},
  umum(){const u=TK.umum;bukaT('umum','umum',{id:u.id||'',en:u.en||'',sampai:u.sampai||'',aktif:u.aktif?1:0})},
  simpanUmum(){kirimToko({j:'umum',v:M.d},M.d.aktif?'Tersimpan, sudah tampil di web':'Tersimpan, tidak tampil di web')},
  kota(k){const o=TK.ongkir.find(o=>o.kota===k);if(o)bukaT('kota',k,{j:ribu(o.j),jl:o.jl||'REG',jh:o.jh,s:ribu(o.s),m:ribu(o.m),l:ribu(o.l),ph:o.ph})},
  kotaBaru(){bukaT('kota','',{kota:'',j:'',jl:'REG',jh:'',s:'',m:'',l:'',ph:''});$('f-okota').focus()},
  simpanKota(){const {d,k}=M;if(!k&&!d.kota.trim()){M.galat='Isi dulu kotanya.';return gambarDlg()}
    kirimToko({j:'ongkir',k:k||'',v:{...d,j:digit(d.j),s:digit(d.s),m:digit(d.m),l:digit(d.l)}},'Ongkir tersimpan, web sudah ikut')},
  hapusToko(){if(!M.yakin){M.yakin=1;return fokusT('[data-a=hapusToko]')}
    const {j,k}=M,b={produk:'produk',custom:'custom',voucher:'voucher',kota:'ongkir'}[j];kirimToko({j:'hapus',b,k},`${b==='produk'?cariProduk(k).n:b==='custom'?cariCustom(k).n:k} dihapus`)},
  /* contoh custom dan aksesoris */
  kt(v){V.kt=v;gambar()},
  custom(k){simpanDraf();M={j:'custom',k};gambarDlg();$('dlg').scrollTop=0},
  customBaru(){bukaT('customBaru','',{n:'',wi:'',we:'',kat:'',kb:'',k:''},{u:'c'+skr().toString(36)+acak().slice(0,4)});$('f-cn').focus()},
  statusCustom(v){const c=cariCustom(M.k);if(c.st===v)return;kirimToko({j:'custom',k:c.id,v:{st:v}},`${c.n} ${v==='tampil'?'sudah tampil di web':'disembunyikan'}`,{j:'custom',k:c.id})},
  formCustom(form){const c=cariCustom(M.k);bukaT('custom',c.id,form==='foto'?{f:c.f}:{n:c.n,wi:c.wi,we:c.we,kat:c.kat,kb:'',k:''},{form,rv:c.rv||0});if(form==='nama')$('f-cn').focus({preventScroll:true})},
  batalCustom(){delete TDRAF[kunciT(M)];M={j:'custom',k:M.k};gambarDlg();$('dlg').scrollTop=0},
  ambilCustom(){delete TDRAF[kunciT(M)];M={j:'custom',k:M.k};wToko=0;muatToko();gambarDlg();$('dlg').scrollTop=0},
  pilihFotoC(i){i=+i;M.pil=M.pil===i?-1:i;fokusT(`[data-a=pilihFotoC][data-v="${i}"]`)},
  sampulC(){geserFotoC(0)}, geserC1(){geserFotoC(M.pil-1);$('dlg').querySelector('[data-a=geserC1]')?.focus({preventScroll:true})}, geserC2(){geserFotoC(M.pil+1);$('dlg').querySelector('[data-a=geserC2]')?.focus({preventScroll:true})},
  buangC(){M.d.f.splice(M.pil,1);M.pil=-1;M.kotor=true;gambarDlg()},
  balikFotoC(){const c=cariCustom(M.k);M.d.f.push(...bawaanC(c).filter(x=>!M.d.f.includes(x)));M.kotor=true;gambarDlg()},
  simpanCustom(){
    const {k,form,d,asli,rv}=M,c=cariCustom(k);let v={};
    if(form==='foto'){M.galat=JSON.stringify(d.f)===JSON.stringify(asli.f)?'Belum ada yang diubah.':!d.f.length&&c.st==='tampil'?'Sisakan paling tidak satu foto, atau sembunyikan dulu contohnya.':'';v={f:d.f}}
    else{const x=namaIsiC(d);['n','wi','we','kat'].forEach(f=>{if(x[f]!==c[f])v[f]=x[f]});if(v.kat)v.k=x.k;if(!M.galat&&!Object.keys(v).length)M.galat='Belum ada yang diubah.'}
    if(M.galat)return gambarDlg();
    kirimToko({j:'custom',k,rv,v},c.st==='tampil'?'Tersimpan, web sudah ikut':'Tersimpan. Contohnya masih disembunyikan',{j:'custom',k});
  },
  simpanCustomBaru(){const {d,u}=M,x=namaIsiC(d);if(M.galat)return gambarDlg();
    kirimToko({j:'custom',u,v:x},'Contoh ditambahkan. Sekarang fotonya',()=>{const c=TK.custom.find(c=>c.n===x.n&&c.st!=='tampil'&&!c.f.length);return c?{j:'custom',k:c.id,form:'foto',rv:c.rv||0,d:{f:[]},asli:{f:[]}}:null})},
  semuaA(){V.semuaA=!V.semuaA;gambar()},
  aksesoris(k){simpanDraf();M={j:'aksIsi',k};gambarDlg();$('dlg').scrollTop=0},
  tautA(k){simpanDraf();M={j:'aks',k};gambarDlg();$('dlg').scrollTop=0},
  aksBaru(){bukaT('aksBaru','',{n:'',c:'',s:[]},{u:'a'+skr().toString(36)+acak().slice(0,6)});$('f-an').focus()},
  pilihA(s){const a=M.d.s;M.d.s=a.includes(s)?a.filter(x=>x!==s):[...a,s];M.kotor=true;const b=$('dlg').querySelector(`[data-a=pilihA][data-v="${CSS.escape(s)}"]`);b.setAttribute('aria-pressed',M.d.s.includes(s));$('t-a').textContent=tombolA()},
  simpanAks(){const {d,u}=M;M.galat=!d.n.trim()?'Isi dulu nama customernya.':!d.s.length?'Pilih dulu paling tidak satu aksesoris.':'';if(M.galat)return gambarDlg();
    kirimToko({a:'aksTulis',j:'kirim',u,n:d.n.trim(),c:d.c.trim(),s:d.s},'Tautan dibuat. Tinggal dikirim',r=>({j:'aks',k:r.baru}))},
  salinA(){tempel(alamatA(AK.kirim.find(x=>x.k===M.k)),'Tautan tersalin')},
  hapusA(){if(!M.yakin){M.yakin=1;return fokusT('[data-a=hapusA]')}kirimToko({a:'aksTulis',j:'hapus',k:M.k},'Tautan dihapus')},
  hari(v){V.hari=v;gambar()}, tgl(v){V.hari=v;V.bln=v.slice(0,7);gambar()},
  kini(){V.hari=kini();V.bln=V.hari.slice(0,7);gambar()},
  minggu(v){V.hari=+v?plus(V.hari,7*v):kini();V.bln=V.hari.slice(0,7);gambar()},
  bulan(v){if(!+v)return AKSI.kini();const [y,m]=V.bln.split('-').map(Number);V.bln=iso(new Date(y,m-1+ +v,1)).slice(0,7);V.hari=V.bln===kini().slice(0,7)?kini():V.bln+'-01';gambar()},
  centang(k){const o=satu(k);if(!o)return;
    if(!o.d.s)ubah(`${o.t.n} selesai`,[{j:'selesai',k}],[{j:'batal',k}]);
    else if(o.d.cek&&!bolehCek(o.t))kabar('Sudah dicek, jadi tidak bisa dibatalkan');
    else ubah(`${o.t.n} dibuka lagi`,[{j:'batal',k}],[{j:'selesai',k}],1)},
  centangD(k){simpanCatat();const s=satu(k).d.s;if(!s)M=null;AKSI.centang(k)},
  cek(k){ubah(`${satu(k).t.n} dicek`,[{j:'cek',k}],[{j:'cek',k,v:false}])},
  batalCek(k){ubah(`Cek ${satu(k).t.n} dibatalkan`,[{j:'cek',k,v:false}],[{j:'cek',k}])},
  ingat(k){const o=satu(k);if(!o)return;M={j:'ingat',r:'t',k,d:{u:untuk(o.t),x:''}};gambarDlg();$('dlg').scrollTop=0},
  ingatOrder(k){M={j:'ingat',r:'o',k,d:{u:bawahan()[0],x:''}};gambarDlg();$('dlg').scrollTop=0},
  siapaIngat(v){M.d.u=v;gambarDlg();$('dlg').querySelector(`[data-a=siapaIngat][data-v="${v}"]`).focus()},
  kirimIngat(v){
    const {r,k,d}=M,t=tentang(),x=d.x.trim(),op=[{j:'ingat',k:'i'+skr().toString(36)+acak(),v:{r,k,u:d.u,x}}];
    const wa=v&&`https://wa.me/?text=${encodeURIComponent(`${nm(d.u)}, ${t.wa}${x?'\n'+x:''}\n${location.origin+location.pathname}`)}`;
    M=null;
    if(!wa)return ubah(`${nm(d.u)} diingatkan soal ${t.judul}`,op,'Pengingatnya sudah terkirim',1);
    window.open(wa,'_blank','noopener');ubah(`${nm(d.u)} diingatkan di TDL. Pilih orangnya di WhatsApp`,op);
  },
  ingatBaca(id){const i=(S.ingat||[]).find(i=>i.id===id);if(!i)return;const a=ingatan(i.r,i.k).filter(z=>z.u===S.saya&&!z.baca);
    ubah('Pengingat sudah dibaca',a.map(z=>({j:'ingatBaca',k:z.id})),a.map(z=>({j:'ingatBaca',k:z.id,v:false})))},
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
  /* setelan */
  setelan(){M=null;gambarDlg();AKSI.tab('setelan')},
  st(v){V.st=v;gambar();scrollTo(0,0)},
  stPanggil(k){const r=stIsi('discord');bukaT('stPanggil',k,{v:r.panggil[k]||''})},
  simpanStPanggil(){const {k,d,asli}=M;if(d.v===asli.v){M.galat='Belum ada yang diubah.';return gambarDlg()}
    kirimToko({a:'setelanTulis',j:'panggil',k,v:d.v,dari:asli.v},d.v?`${namaPanggil(d.v)} yang dipanggil`:'Tidak ada yang dipanggil lagi')},
  stIngat(){simpanDraf();M={j:'stIngat',k:''};muatSetelan('ingat',!ST.ingat?.r);gambarDlg();$('dlg').scrollTop=0},
  simpanStIngat(){const v=!stIsi('discord').ingat;kirimToko({a:'setelanTulis',j:'ingat',v},v?'Pengingat menyala':'Pengingat mati')},
  async stOtomatis(){if(V.stSibuk)return;V.stSibuk=1;const r=await api({a:'setelanTulis',j:'otomatis'});V.stSibuk=0;if(!S)return;if(r?.ok)pakaiSt(r);gambar();kabar(r?.ok?'Sinkron menyala, tiap 15 menit':r?.error||'Tidak tersambung. Coba lagi.',0,!r?.ok)},
  async stJalan(){
    simpanDraf();const m=M={j:'stJalan',k:'',simpan:1};gambarDlg();$('dlg').scrollTop=0;
    const r=await api({a:'setelanTulis',j:'lihat'});m.simpan=0;if(!S)return;
    if(r?.ok)m.hasil=r.hasil;else m.galat=r?.error||'Belum ada jawaban. Coba lagi sebentar lagi.';if(M===m)gambarDlg();
  },
  async stJalankan(){
    const m=M;if(m.simpan)return;m.simpan=1;m.galat='';gambarDlg();
    const r=await api({a:'setelanTulis',j:'jalan'});m.simpan=0;if(!S)return;
    if(!r?.ok){m.galat=r?.error||'Belum ada jawaban, mungkin masih jalan. Tunggu sebentar, lalu lihat Terakhir jalan.';if(ST.discord)ST.discord.w=0;if(M===m)gambarDlg();else kabar(m.galat,0,1);return}
    pakaiSt(r);m.hasil=r.hasil;m.selesai=1;if(M===m){gambarDlg();$('dlg').scrollTop=0}gambar();kabar(`${r.hasil.aksi.length} channel berubah`);muatSetelan('discord',1);
  },
  stChip(k){const [b,v]=kunciChip(k),x=cariChip(b,v);if(x)bukaT('stChip',k,{v:x.v,opsi:x.opsi.join('\n'),bahan:x.bahan.join('\n')},{rv:{opsi:x.opsi,bahan:x.bahan}})},
  stChipBaru(){bukaT('stChip',chipPilih()+'|',{v:'',opsi:'',bahan:''});$('f-snm').focus()},
  simpanStChip(){
    const {k,d,asli,rv}=M,[b,lama]=kunciChip(k),v={v:d.v.trim(),opsi:barisJadi(d.opsi),bahan:barisJadi(d.bahan)};
    M.galat=!v.v?'Isi dulu namanya.':['v','opsi','bahan'].every(f=>d[f].trim()===asli[f].trim())?'Belum ada yang diubah.':'';if(M.galat)return gambarDlg();
    kirimToko({a:'setelanTulis',j:'chip',k:b,lama,asli:rv,v},lama?`${v.v} tersimpan`:`${v.v} ditambahkan`)},
  hapusStChip(){if(!M.yakin){M.yakin=1;return fokusT('[data-a=hapusStChip]')}const [k,lama]=kunciChip(M.k);kirimToko({a:'setelanTulis',j:'chip',k,lama,asli:M.rv},`${lama} dihapus`)},
  /* Isian yang basi dibuang: yang tersimpan sudah lain dari yang tadi dibaca. */
  async stSegar(){const m=M,b=m.j==='stChip'?'chip':'discord';delete TDRAF[kunciT(m)];M=null;gambarDlg();await muatSetelan(b,1);if(!S||M)return;
    if(m.j==='stPanggil'&&stIsi(b))AKSI.stPanggil(m.k);else if(m.j==='stChip'&&cariChip(...kunciChip(m.k)))AKSI.stChip(m.k)},
  async stAmbil(){if(V.stSibuk)return;V.stSibuk=1;isiChip();const r=await api({a:'setelanTulis',j:'chipAmbil'});V.stSibuk=0;if(!S)return;if(r?.ok)pakaiSt(r);gambar();
    kabar(r?.ok?r.baru||r.gabung?`${r.baru} pilihan baru, ${r.gabung} dilengkapi`:'Sudah sama dengan katalog':r?.error||'Tidak tersambung. Coba lagi.',0,!r?.ok)},
  async stCadang(){if(V.stSibuk)return;V.stSibuk=1;gambar();const r=await api({a:'setelanTulis',j:'cadang'});V.stSibuk=0;if(!S)return;if(r?.ok)pakaiSt(r);gambar();kabar(r?.ok?'Cadangan tersimpan':r?.error||'Belum ada jawaban. Lihat lagi sebentar lagi.',0,!r?.ok)},
  akun(){M={j:'akun'};gambarDlg()},
  rilis(){M={j:'rilis',a:rilisKu().slice(0,3)};gambarDlg();$('dlg').scrollTop=0},
  cobaRilis(t){M=null;gambarDlg();AKSI.tab(t)},
  perbarui,
  keluar(){if(UNGGAH?.aktif)return kabar('Tunggu unggahannya selesai dulu');if(ANTRE.length&&!M.yakin){M.yakin=1;return gambarDlg()}keluarkan()},
  async pasang(){const p=PASANG;PASANG=null;if(p){p.prompt();await p.userChoice.catch(()=>{})}gambarDlg()},
  baru(){const h=V.hari<kini()?kini():V.hari;M={j:'tugas',d:{untuk:V.orang||(atur()?'':S.saya),n:'',ket:'',t:V.tab==='tugas'?'minggu':'sekali',tgl:h,hari:[dow(h)],mulai:h,tb:tgl(h).getDate()}};gambarDlg();$('f-nama').focus()},
  ubah(id){simpanCatat();const t=cari(id),p=polaKini(t),n=kini();M={j:'tugas',id,d:{untuk:untuk(t),n:t.n,ket:t.ket||'',t:p.t,tgl:p.t==='sekali'?p.tgl:n,hari:p.hari||[dow(n)],mulai:p.mulai||n,tb:p.t==='bulan'?p.tgl:tgl(n).getDate()}};gambarDlg()},
  pilihHari(v){const h=M.d.hari,i=+v;M.d.hari=h.includes(i)?h.filter(x=>x!==i):[...h,i];gambarDlg()},
  simpanTugas(){
    const f=M.d,nama=f.n.trim(),tb=+f.tb;
    M.galat=!f.untuk?'Pilih dulu tugasnya untuk siapa.':!nama?'Nama tugasnya belum diisi.':f.t==='minggu'&&!f.hari.length?'Pilih minimal satu hari.':f.t==='bulan'&&!(Number.isInteger(tb)&&tb>=1&&tb<=31)?'Tanggalnya antara 1 dan 31.':(f.t==='sekali'&&!f.tgl)||(f.t==='dua'&&!f.mulai)?'Tanggalnya belum dipilih.':'';
    if(M.galat)return gambarDlg();
    const pola={sekali:{t:'sekali',tgl:f.tgl},harian:{t:'harian'},minggu:{t:'minggu',hari:[...f.hari].sort()},dua:{t:'dua',mulai:f.mulai},bulan:{t:'bulan',tgl:tb}}[f.t];
    const id=M.id,k=id||'t'+skr().toString(36)+acak().slice(0,4),lama=id&&cari(id),dari=M.bahas;
    M=dari?{j:'bahas',k:dari.k,m:dari.m,d:{x:'',l:false}}:null;
    ubah(id?'Tugas diperbarui':f.untuk===S.saya?`${nama} ditambahkan`:`${nama} diberikan ke ${nm(f.untuk)}`,[{j:'tugas',k,v:{n:nama,ket:f.ket.trim(),pola,untuk:f.untuk,...(dari?{r:dari.k}:{})}}],
      [id?{j:'tugas',k,v:{untuk:untuk(lama),n:lama.n,ket:lama.ket||'',pola:polaKini(lama)}}:{j:'henti',k}]);
  },
  hapus(){if(!M.yakin){M.yakin=1;return gambarDlg()}const k=M.id,salinan=salin(cari(k));M=null;ubah('Tugas dihentikan',[{j:'henti',k}],[{j:'lanjut',k,salinan}])},
  salin(){const r=hitung(),[y,m]=V.bln.split('-').map(Number);
    tempel([`*Rekap TDL ${V.orang?nm(V.orang):'Revolt'}, ${BLN[m-1]} ${y}*`,`Selesai ${r.ok} dari ${r.semua.length} tugas`,...(r.orang.length>1?r.orang.map(x=>`${nm(x.o)}: ${x.ok}/${x.n}${x.telat?`, ${x.telat} terlambat`:''}`):[]),'',...r.per.map(x=>`${x.t.n}${r.orang.length>1?` (${nm(untuk(x.t))})`:''}: ${x.ok}/${x.a.length} (${x.ket})`)].join('\n'),'Rekap tersalin, tinggal tempel di WhatsApp')},
  tutup(){simpanCatat();simpanHasil();simpanDraf();M=null;gambarDlg()},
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

document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-a]');
  if(b)AKSI[b.dataset.a](b.dataset.v);
  else if(ev.target===$('dlg'))AKSI.tutup();
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();
  if(ev.target.id==='f-masuk')masuk($('f-pin').value);
});
$('app').addEventListener('input',ev=>{if(ev.target.id==='cari-stok'){V.cari=ev.target.value;isiStok()}if(ev.target.id==='cari-pesanan'){V.cp=ev.target.value;isiPesanan()}if(ev.target.id==='cari-kota'){V.ck=ev.target.value;isiKota()}if(ev.target.id==='cari-custom'){V.cc=ev.target.value;isiCustom()}if(ev.target.id==='kel-custom'){V.ckel=ev.target.value;isiCustom()}if(ev.target.id==='cari-aks'){V.ca=ev.target.value;isiAks()}if(ev.target.id==='kat-aks'){V.ka=ev.target.value;isiAks()}if(ev.target.id==='bag-chip'){V.chip=ev.target.value;isiChip()}if(ev.target.id==='cari-uang'){V.cu=ev.target.value;isiUang()}if(ev.target.id==='f-pin'&&ev.target.value.length===6)masuk(ev.target.value)});
/* Kabar tutupnya bisa datang terlambat, sesudah jendela berikutnya terbuka. */
$('dlg').addEventListener('close',()=>{if(M&&!$('dlg').open){simpanCatat();simpanHasil();simpanDraf();M=null}});
/* Yang sudah ditanya yakin harus ditanya lagi kalau isiannya berubah. */
function kotorT(){M.kotor=true;if(M.j==='uang')return pratinjauU();if(M.j==='kerja')return pratinjauK();if(M.j==='vendor')return;pratinjauT();if(M.j==='massal'&&M.yakin){M.yakin=0;gambarDlgKecil()}}
function gambarDlgKecil(){$('p-yakin')?.remove();$('dlg').querySelector('[data-a=simpanMassal]').textContent='Terapkan'}
$('dlg').addEventListener('input',ev=>{
  const i=ev.target;
  if(i.id==='f-cat')M.cat=i.value;
  else if(i.id==='f-aq'||i.id==='f-ak'){M[i.id==='f-aq'?'q':'qk']=i.value;$('grid-a').innerHTML=gridA()}
  else if(i.dataset.q){M.d.n[i.dataset.q]=i.value;$('t-stok').textContent=tombolStok()}
  else if(i.dataset.sx){M.d.p[i.dataset.sx].x=i.value;M.kotor=true}
  else if(i.dataset.dl)M.dl[i.dataset.dl]=i.value;
  else if(i.dataset.z){const [a,n]=slotK(M.pilih);a[n][i.dataset.z]=i.type==='range'?+i.value:i.value;M.kotor=true;if(i.type==='range')lukisPotong()}
  else if(i.dataset.kt){M.t[i.dataset.kt]=i.value;i.rows=barisIsi(i.value);TULISAN[M.k]={h:M.isi.h,t:M.t}}
  else if(i.dataset.c==='n')M.c.n=i.value;
  else if(i.dataset.u||i.dataset.lu){                      // titik ribuan sambil mengetik, kursor tetap di tempatnya
    const sisa=i.value.length-i.selectionStart;i.value=/^0+$/.test(i.value)?'0':ribu(digit(i.value));
    const s=Math.max(0,i.value.length-sisa);i.setSelectionRange(s,s);
    if(i.dataset.u)M.d[i.dataset.u]=i.value;else{const [a,n,f]=i.dataset.lu.split('.');M.d[a][n][f]=i.value}kotorT()}
  else if(i.dataset.l){const [a,n,f]=i.dataset.l.split('.');M.d[a][n][f]=i.value;kotorT()}
  else if(i.dataset.f){M.d[i.dataset.f]=i.value;M.kotor=true;if(JTOKO.includes(M.j)||M.j==='uang'||M.j==='kerja')kotorT();
    if(i.id==='f-sc'){$('s-kirim').hidden=false;if($('s-sudah'))$('s-sudah').hidden=true}
    if(i.id==='f-kap'){$('n-kap').textContent=hurufKonten(i.value);$('b-kap').hidden=!i.value.trim()}
    if(i.id==='f-klink'){const b=$('b-link');b.hidden=!adaLink(i.value);b.href=b.hidden?'#':i.value.trim()}}
});
$('dlg').addEventListener('change',async ev=>{
  const i=ev.target;
  /* Step di hub ikut step yang dipilih, kecuali kartunya sengaja dibiarkan. */
  if(i.id==='f-ke'){const o=cariOrder(M.k);M.d.l=i.value===o.st?'':tujuan(o,i.value)[0]||''}
  if(['f-ke','f-list'].includes(i.id)){gambarDlg();$(i.id).focus()}
  if(i.id==='f-pola'||i.id==='f-mulai'&&i.value){gambarDlg();$(i.id).focus()}
  if(i.id==='f-cat')simpanCatat();
  if(i.dataset.c&&i.dataset.c!=='n'){M.c=i.dataset.c==='k'?{k:i.value}:i.dataset.c==='v'?{k:M.c.k,v:i.value}:{...M.c,[i.dataset.c]:i.value};M.cInfo='';gambarDlg();$(i.id)?.focus({preventScroll:true})}
  if(i.id==='f-uum'||i.id==='f-upl'){const f=i.id==='f-uum'?'tdp':'tln';if(i.value==='ada'&&!M.d[f])M.d[f]=kini();fokusT('#'+i.id)}
  if(i.id==='f-kfoto'&&i.files.length)unggahFotoK(i.files);
  if(i.id==='f-setor'&&i.files.length)tambahS([...i.files]);
  if(i.id==='f-sw')fokusT('#f-sw');
  if(i.id==='f-pfoto'&&i.files[0]){const m=M,v=m.pilih;try{const s=await kecilkan(i.files[0],1200,.82,'#fff');if(m.pilih===v)pasangK(m,v,s)}catch{m.galat='Foto itu tidak bisa dibaca. Coba JPG atau PNG.';if(M===m)gambarDlg()}}
  if(i.id==='f-djenis'){gantiJenis(i.value);fokusT('#f-djenis')}
  if(i.id==='f-qv'&&M.j==='inqBaru'){gambarDlg();$('f-qv').focus({preventScroll:true})}
  if(i.id==='f-qfoto'&&i.files.length){const m=M;let gagal=0;
    for(const f of [...i.files].slice(0,6-m.foto.length))try{m.foto.push(await kecilkan(f,1400,.75))}catch{gagal++}
    m.kotor=true;if(M===m)gambarDlg();if(gagal)kabar(`${gagal} foto tidak bisa dibaca`)}
  if(i.id==='f-tdj'||i.id==='f-vj'){if(i.id==='f-tdj'&&M.asli.dj!==i.value)M.d.dv='';fokusT('#'+i.id)}
  if(i.dataset.fw&&i.files.length){const n=+i.dataset.fw;pasangFoto([i.files[0]],(m,f)=>{if(m.d.warna[n])m.d.warna[n].f=f})}
  if(i.id==='f-ckat')fokusT('#f-ckat');
  if(i.id==='f-cfoto'&&i.files.length)pasangFoto([...i.files].slice(0,CFOTO-M.d.f.length),(m,f)=>m.d.f.push(f),{j:'fotoCustom',k:M.k});
  if(i.id==='f-tdetail'&&i.files.length)pasangFoto([...i.files].slice(0,8-M.d.df.length),(m,f)=>m.d.df.push(f));
  if(i.id==='f-geser'&&i.value){const k=M.k,ke=i.value,o=satu(k);if(ke===o.h)return;
    if(ke<kini()||Math.abs(selisih(ke,o.asal))>60){kabar('Paling jauh 60 hari dari jadwalnya');i.value=o.h;return}
    simpanCatat();ubah(`Digeser ke ${panjang(ke)}`,[{j:'geser',k,v:ke}],[{j:'geser',k,v:o.h}])}
  if(i.id==='f-foto'&&i.files[0]){const k=M.k;simpanCatat();try{
    ubah('Foto terpasang',[{j:'foto',k,v:await kecilkan(i.files[0],1000,.7)}])}catch{kabar('Foto itu tidak bisa dibaca')}}
});

async function kecilkan(f,sisi,mutu,latar){
  const g=await createImageBitmap(f),s=Math.min(1,sisi/Math.max(g.width,g.height)),c=document.createElement('canvas');
  c.width=Math.round(g.width*s);c.height=Math.round(g.height*s);const x=c.getContext('2d');if(latar){x.fillStyle=latar;x.fillRect(0,0,c.width,c.height)}x.drawImage(g,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',mutu);
}

/* Gambar yang belum dibuat Drive dilepas, jadi nama filenya terlihat. */
document.addEventListener('error',ev=>{const i=ev.target;if(!i.matches?.('.ps img'))return;
  if(PRATINJAU.get(i.dataset.i)===i.getAttribute('src')&&i.dataset.g){PRATINJAU.delete(i.dataset.i);i.src=mini(i.dataset.g)}else i.remove()},true);
addEventListener('beforeunload',ev=>{if(UNGGAH?.aktif)ev.preventDefault()});

let hariBuka=kini();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){simpanCatat();simpanHasil();if(ANTRE.length)sinkron();return}
  if(S&&kini()!==hariBuka){hariBuka=kini();AKSI.kini()}
  PUTUS=0;sinkron();
});
addEventListener('online',()=>{PUTUS=0;sinkron()});
LEBAR.addEventListener('change',()=>{if(S&&V.tab==='konten')gambar()});
addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();PASANG=ev});

/* ── yang baru ──
   Tampil sekali sesudah TDL diperbarui, dan bisa dibuka lagi dari nama di kanan
   atas. Tiap terbit: tambah satu di paling atas, id-nya tanggal terbit ditambah
   huruf kalau sehari dua kali. File ini terbuka untuk umum, jadi jangan tulis
   harga, nama customer, atau kode voucher di sini.
   isi: [untuk siapa ('' = semua), judul, caranya]. ke: [halaman, tulisan tombol]. */
const RILIS=[
  {id:'2026-12-30a',ke:['setoran','Buka setoran konten'],isi:[
    ['dimas','Setor foto dan video konten','Buka Konten, bagian Setoran, lalu ketuk Setor file. Masuknya ke REVOLT HUB.'],
    ['dimas','Terlihat mana yang dipilih','Pilihannya muncul di Hari ini, lengkap dengan catatannya. Kalau sudah tayang, ketuk Sudah diposting.'],
    ['ucil','Pilih konten untuk story atau feed','Setoran baru muncul di Hari ini. Ketuk fotonya, pilih Story atau Feed, lalu tulis catatannya. Tidak harus semua dipilih.'],
    ['hub','Setoran konten','Buka Konten, bagian Setoran. Terlihat mana yang belum dipilih dan mana yang belum diposting. Kamu bisa mengingatkan.'],
    ['','Kabar yang baru','Tiap TDL diperbarui, yang baru ditulis di sini. Bisa dibuka lagi dari namamu di kanan atas.']]}];
const rilisKu=()=>RILIS.map(r=>({...r,isi:r.isi.filter(x=>!x[0]||x[0].split(' ').includes(S.saya))})).filter(r=>r.isi.length);
let RILIS_CEK=false;                                 // sekali tiap TDL dibuka
/* lama: HP ini sudah memakai TDL sebelumnya. Yang baru pertama masuk tidak perlu
   diberi tahu apa yang berubah. */
function tampilRilis(lama){
  if(RILIS_CEK||!S?.saya||M)return false;
  RILIS_CEK=true;
  const k='rilis-'+S.saya,dulu=gudang.baca(k),id=RILIS[0].id;if(dulu===id)return false;
  gudang.tulis(k,id);
  const a=dulu?rilisKu().filter(r=>r.id>dulu).slice(0,3):lama?rilisKu().slice(0,1):[];
  if(!a.length)return false;
  M={j:'rilis',a};gambarDlg();return true;
}
const dlgRilis=()=>`<div class="dl"><header><div><h2 id="dj">Yang baru di TDL</h2><p>Diperbarui ${panjang(M.a[0].id.slice(0,10))}</p></div>${tutupBtn}</header>
  ${M.a.map((r,i)=>`${i?`<h3>${panjang(r.id.slice(0,10))}</h3>`:''}<ul class="riw rilis">${r.isi.map(x=>`<li><div><b>${e(x[1])}</b><small>${e(x[2])}</small></div></li>`).join('')}</ul>`).join('')}
  ${M.a[0].ke?`<div class="aksi"><button class="tb utama" data-a="cobaRilis" data-v="${M.a[0].ke[0]}">${e(M.a[0].ke[1])}</button></div>`:''}</div>`;

/* ── versi baru ──
   sw.js mengambilnya di belakang. Kalau TDL baru dibuka dan belum disentuh,
   langsung dipasang. Selain itu muncul tombol Perbarui, supaya yang sedang
   ditulis tidak hilang. */
let VERSI='',BARU='',DISENTUH=false,wCek=0;         // BARU: '' | 'ada' | 'yakin' | 'jalan'
const sesi=(k,v)=>{try{return v===undefined?sessionStorage.getItem(P+k):sessionStorage.setItem(P+k,v)}catch{return null}};
const drafAda=()=>[['order',DRAF,x=>x.x?.trim()],['isi kartu',TULISAN],['konten',KDRAF],['unggahan',UNGGAH?.aktif?{u:1}:{}],['inquiry',QDRAF],['toko',TDRAF],['uang',UDRAF],['lembar order',LDRAF]]
  .filter(([,d,f])=>Object.values(d).some(f||(()=>1))).map(x=>x[0]);
function gambarBaru(){
  const d=BARU==='yakin'?drafAda():[];if(BARU==='yakin'&&!d.length)BARU='ada';
  const h=!BARU?'':`<div class="isi"><p>${BARU==='jalan'?'Memperbarui…':BARU==='yakin'?`Isian ${d.join(', ').replace(/, ([^,]*)$/,' dan $1')} belum disimpan dan akan hilang.`:'Versi baru sudah siap.'}</p>${
    BARU==='jalan'?'':`<button class="tb utama" data-a="perbarui">${BARU==='yakin'?'Tetap perbarui':'Perbarui'}</button>`}</div>`;
  if($('baru').innerHTML!==h)$('baru').innerHTML=h;
}
async function perbarui(){
  if(BARU==='jalan')return;
  const yakin=BARU==='yakin',tanya=()=>!yakin&&drafAda().length&&(BARU='yakin',gambarBaru(),true);
  if(tanya())return;
  simpanCatat();UNGGAH=null;BARU='jalan';gambarBaru();
  while(KIRIM)await new Promise(r=>setTimeout(r,200));   // yang sedang disimpan ditunggu selesai
  if(M){BARU='ada';return gambarBaru()}                  // sementara menunggu, jendela lain dibuka
  if(tanya())return;                                     // gagal tersimpan, jadi isiannya masih di sini
  sesi('baru',V.tab);sesi('baru-w',Date.now());location.reload();
}
if('serviceWorker' in navigator){
  const sw=navigator.serviceWorker,daftar=()=>{if(daftar.sudah)return;daftar.sudah=1;sw.register('sw.js').catch(()=>{})};
  const cek=()=>{wCek=Date.now();sw.controller?.postMessage('cek')};
  sw.addEventListener('message',ev=>{
    const v=ev.data?.versi;if(!v)return;
    if(!VERSI){VERSI=v;return daftar()}
    if(BARU==='jalan')return;
    if(v===VERSI){BARU='';return gambarBaru()}
    if(!BARU)BARU='ada';
    if(performance.now()<15e3&&!DISENTUH&&!M&&!KIRIM&&Date.now()-(sesi('baru-w')||0)>6e5)return perbarui();
    gambarBaru();
  });
  for(const j of ['pointerdown','keydown'])addEventListener(j,()=>{DISENTUH=true},{capture:true,once:true});
  sw.addEventListener('controllerchange',cek);
  cek();setTimeout(daftar,sw.controller?3000:0);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-wCek>6e4)cek()});
  setInterval(()=>{if(!document.hidden)cek()},9e5);
}
{const t=sesi('baru');if(t!==null){try{sessionStorage.removeItem(P+'baru')}catch{}if(['order','stok','konten','setoran','rapat','kalender'].includes(t))V.tab=t;setTimeout(()=>M?.j==='rilis'||kabar('TDL sudah versi terbaru'),0)}}

if(adaKunci()){const d=gudang.baca('data');if(d?.tugas&&d.isian){D=d;DS=gudang.baca('stok');if(!Array.isArray(DS?.item))DS=null;TK=gudang.baca('toko');if(!Array.isArray(TK?.produk))TK=null;const l=gudang.baca('rapat');if(l?.orang)RAPAT[l.m]={r:l,w:0};ANTRE=gudang.baca('antre-'+D.saya)||[];susun()}}
gambar();
tampilRilis(true);
sinkron();
}
