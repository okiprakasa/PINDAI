import { el, ikon, kabar, tutupKabar } from './dom.js';
import { bacaBerkas, siapkan } from './pembaca.js';
import { adalahPdf, bacaPdf } from './dokumen.js';
import * as kamera from './kamera.js';
import * as bidik from './bidik.js';
import { bilaTutup, buka, tampilkan, terbuka } from './lembar.js';

const $ = (id) => document.getElementById(id);
const panggung = $('panggung'), pesan = $('pesan'), petunjuk = $('petunjuk'), ulang = $('ulang');
const AJAKAN = 'Arahkan kamera ke kode QR';
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const TERPASANG = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ingat = { baca: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, tulis: (k, v) => { try { localStorage.setItem(k, v); } catch { /* tidak apa-apa */ } } };

/* ---------- pesan pengganti gambar kamera ---------- */

const KEADAAN = {
  awal: { logo: true, judul: 'Pindai QR tanpa iklan', teks: 'Tanpa akun. Gambar kamera hanya diolah di perangkat ini dan tidak dikirim ke mana pun.', tombol: 'Mulai memindai' },
  menunggu: { logo: true, judul: 'Izinkan kamera', teks: 'Pilih Izinkan pada pertanyaan dari browser.' },
  ditolak: {
    ikon: 'camera-off', judul: 'Kamera belum diizinkan', tombol: 'Coba lagi',
    teks: IOS ? 'Buka Pengaturan > Apps > Safari > Kamera, pilih Izinkan, lalu kembali ke sini.' : 'Ketuk ikon di sebelah kiri alamat web, buka Izin, lalu nyalakan Kamera. Bila sudah dipasang: tekan lama ikon PINDAI > Info aplikasi > Izin.',
  },
  takAda: { ikon: 'camera-off', judul: 'Kamera tidak ditemukan', teks: 'Anda tetap bisa membaca QR dari gambar atau PDF lewat tombol di bawah.', tombol: 'Coba lagi' },
  dipakai: { ikon: 'camera-off', judul: 'Kamera sedang dipakai', teks: 'Tutup aplikasi lain yang memakai kamera, lalu coba lagi.', tombol: 'Coba lagi' },
  takDukung: { ikon: 'camera-off', judul: 'Browser ini tidak bisa membuka kamera', teks: `Buka halaman ini di ${IOS ? 'Safari' : 'Chrome'}. Anda juga bisa membaca QR dari gambar atau PDF lewat tombol di bawah.` },
  rusak: { ikon: 'triangle-alert', judul: 'Pembaca QR gagal dimuat', teks: 'Periksa sambungan internet, lalu coba lagi. Sesudah terbuka sekali, PINDAI bisa dipakai offline.', tombol: 'Coba lagi' },
};
let keadaan = null, info = {};

function tampilkanPesan(nama) {
  keadaan = nama;
  const k = KEADAAN[nama];
  pesan.hidden = !k;
  petunjuk.textContent = k ? '' : AJAKAN;
  if (!k) return;
  panggung.classList.remove('menyiapkan');
  aturAlat();
  ulang.hidden = true;
  pesan.replaceChildren(
    k.logo ? el('img', { class: 'gambar', src: 'icons/logo.svg', alt: '' }) : Object.assign(ikon(k.ikon), {}),
    el('h2', {}, k.judul), el('p', {}, k.teks),
    k.tombol ? el('button', { type: 'button', class: 'besar-emas', onclick: nyalakan }, ikon('camera'), k.tombol) : '');
  if (!k.logo) pesan.firstChild.classList.add('besar');
}

/* ---------- kamera dan pemindaian ---------- */

/** Senter dan perbesaran baru diketahui sesudah kamera menyala. Yang terakhir diingat, supaya tombolnya sudah di tempat (redup) sejak awal dan tidak bergeser. */
function aturAlat() {
  const siap = panggung.classList.contains('menyala');
  const ingatan = ingat.baca('pindai-alat') || '';
  for (const nama of ['senter', 'zum']) {
    $(nama).hidden = !!keadaan || !(siap ? info[nama] : ingatan.includes(nama));
    $(nama).disabled = !siap;
  }
}
/** Layar selama kamera belum siap: bingkai dan tombol sudah tampil, gambarnya menyusul. */
function siapkanLayar() {
  panggung.classList.add('menyiapkan');
  petunjuk.textContent = 'Menyalakan kamera…';
  aturSenter(false, true);
  zum = 1;
  tulisZum();
  aturAlat();
}

let menyalakan = false;
async function nyalakan() {
  if (menyalakan) return;
  if (!navigator.mediaDevices?.getUserMedia) return tampilkanPesan('takDukung');
  menyalakan = true;
  if (keadaan) tampilkanPesan('menunggu'); else siapkanLayar();
  try {
    const hasil = await kamera.nyalakan({ terputus: () => { redup(); if (document.visibilityState === 'visible' && !terbuka()) nyalakan(); } });
    if (!hasil) return;
    info = hasil;
    ingat.tulis('pindai-izin', '1');
    ingat.tulis('pindai-alat', ['senter', 'zum'].filter((n) => info[n]).join(' '));
    tampilkanPesan(null);
    panggung.classList.remove('menyiapkan');
    panggung.classList.add('menyala');
    panggung.classList.toggle('cermin', info.cermin);
    aturSenter(false, true);
    zum = 1;
    tulisZum();
    aturAlat();
    if (terbuka()) kamera.jeda(true); else if (!membaca) pindai();
  } catch (e) {
    redup();
    tampilkanPesan({ NotAllowedError: 'ditolak', SecurityError: 'ditolak', NotFoundError: 'takAda', OverconstrainedError: 'takAda' }[e.name] || 'dipakai');
  } finally {
    menyalakan = false;
    if (keadaan === 'menunggu') tampilkanPesan('awal');
    if (!kamera.menyala() && !keadaan && document.visibilityState === 'visible' && !terbuka()) nyalakan(); // sempat pindah aplikasi saat kamera dinyalakan
  }
}
function redup() {
  kamera.matikan();
  panggung.classList.remove('menyala');
  if (!keadaan) panggung.classList.add('menyiapkan');
  aturAlat();
}

let memindai = 0, terakhir = null, terlihat = 0, gagal = 0;
const tidur = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function pindai() {
  const ini = ++memindai;
  const jalan = () => ini === memindai && kamera.menyala() && !terbuka();
  while (jalan()) {
    const mulai = performance.now();
    let kode = [];
    try { kode = await kamera.lihat(); gagal = 0; } catch { if (++gagal >= 3) { gagal = 0; redup(); return tampilkanPesan('rusak'); } }
    if (!jalan()) return;
    const kini = performance.now();
    if (terakhir !== null && kode.some((k) => k.teks === terakhir)) terlihat = kini;
    // Kode yang baru saja dibaca tidak dibuka lagi sampai ia keluar dari kamera
    if (terakhir !== null && kini - terlihat > 1200) { terakhir = null; ulang.hidden = true; petunjuk.hidden = false; }
    const baru = kode.filter((k) => k.teks !== terakhir);
    if (baru.length) return dapat(baru);
    if (kode.length && ulang.hidden) { ulang.hidden = false; petunjuk.hidden = true; }
    await tidur(Math.max(20, 90 - (kini - mulai)));
  }
}

/** Bila ada beberapa kode, ambil yang paling dekat dengan tengah layar. */
async function dapat(kode) {
  memindai++;
  const calon = kode.map((k) => ({ teks: k.teks, layar: k.sudut.map((p) => kamera.keLayar(p, info.cermin)) }));
  const jauh = ({ layar }) => Math.hypot(layar.reduce((n, p) => n + p[0], 0) / 4 - innerWidth / 2, layar.reduce((n, p) => n + p[1], 0) / 4 - innerHeight * 0.45);
  const { teks, layar } = calon.sort((a, b) => jauh(a) - jauh(b))[0];
  kamera.jeda(true);
  navigator.vibrate?.(35);
  ulang.hidden = true; petunjuk.hidden = false; petunjuk.textContent = '';
  await bidik.peluk(layar);
  await tidur(140);
  if (terbuka()) return;
  terakhir = teks;
  tampilkan(teks);
}
ulang.addEventListener('click', () => { if (terakhir !== null) { memindai++; kamera.jeda(true); tampilkan(terakhir); } });

let hemat = 0, membaca = null; // membaca: berkas yang sedang dicari kodenya
/** Kamera dimatikan bila lembar dibiarkan terbuka lama, supaya baterai awet. */
new MutationObserver(() => {
  clearTimeout(hemat);
  if (!$('lembar').open) return;
  if (membaca) membaca.batal = true; // pengguna sudah beralih ke hal lain
  kamera.jeda(true);
  hemat = setTimeout(redup, 25000);
}).observe($('lembar'), { attributes: true, attributeFilter: ['open'] });

bilaTutup(() => {
  bidik.lepaskan();
  terlihat = performance.now();
  if (keadaan) return;
  petunjuk.textContent = AJAKAN;
  if (kamera.menyala()) { kamera.jeda(false); if (!membaca) pindai(); } else nyalakan();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { memindai++; redup(); } else if (!keadaan && !terbuka()) nyalakan();
});

/* ---------- alat ---------- */

const isiTombol = (b, gambar, teks) => b.replaceChildren(el('span', { class: 'bulat' }, gambar), teks);
isiTombol($('galeri'), ikon('image'), 'Galeri');
isiTombol($('pdf'), ikon('file-text'), 'PDF');
isiTombol($('riwayat'), ikon('history'), 'Riwayat');
$('riwayat').addEventListener('click', () => { memindai++; buka('riwayat'); });

function aturSenter(ya, awal) {
  $('senter').setAttribute('aria-pressed', ya);
  isiTombol($('senter'), ikon(ya ? 'flashlight' : 'flashlight-off'), 'Senter');
  if (!awal) kamera.senter(ya).catch(() => { $('senter').hidden = true; kabar('Senter tidak bisa dinyalakan.'); });
}
$('senter').addEventListener('click', () => aturSenter($('senter').getAttribute('aria-pressed') !== 'true'));

let zum = 1;
function tulisZum() {
  const n = zum.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  isiTombol($('zum'), `${n}×`, 'Perbesar');
  $('zum').setAttribute('aria-label', `Perbesar, sekarang ${n} kali`);
}
function aturZum(n) {
  zum = Math.min(info.zum.max, Math.max(info.zum.min, n));
  tulisZum();
  kamera.perbesar(zum)?.catch(() => {});
}
$('zum').addEventListener('click', () => { const pilihan = [1, 2, 3, 5].filter((n) => n <= info.zum.max); aturZum(pilihan.find((n) => n > zum + 0.05) || pilihan[0]); });

// Cubit untuk memperbesar
const jari = new Map();
let cubit = null;
const rentang = () => { const [a, b] = [...jari.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
panggung.addEventListener('pointerdown', (e) => { jari.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (jari.size === 2 && info.zum) cubit = { r: rentang(), z: zum }; });
panggung.addEventListener('pointermove', (e) => {
  if (!jari.has(e.pointerId)) return;
  jari.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (cubit && jari.size === 2) aturZum((cubit.z * rentang()) / Math.max(1, cubit.r));
});
for (const j of ['pointerup', 'pointercancel', 'pointerleave']) panggung.addEventListener(j, (e) => { jari.delete(e.pointerId); if (jari.size < 2) cubit = null; });

/* ---------- gambar dan PDF dari galeri, berkas, tempelan, seretan, dan kiriman aplikasi lain ---------- */

async function dariBerkas(berkas) {
  if (!berkas) return;
  if (membaca) membaca.batal = true;
  const ini = membaca = { batal: false };
  memindai++;
  let hasil = null, pesan = '';
  try {
    if (await adalahPdf(berkas)) {
      hasil = await dariPdf(berkas, ini);
      pesan = 'Tidak ada kode QR di PDF itu.';
    } else if (berkas.type && !berkas.type.startsWith('image/')) {
      pesan = 'Pilih gambar atau PDF. Dokumen lain bisa disimpan sebagai PDF dulu.';
    } else {
      const lama = setTimeout(() => { if (!ini.batal) kabar('Mencari kode QR…', { lama: 20000 }); }, 350);
      try { hasil = (await bacaBerkas(berkas)).map((teks) => ({ teks })); } finally { clearTimeout(lama); }
      pesan = 'Tidak ada kode QR di gambar itu. Coba potong gambarnya di sekitar kode.';
    }
  } catch (e) {
    pesan = e.name === 'PasswordException' ? 'PDF itu dikunci kata sandi. Buka dulu, lalu pindai tangkapan layarnya.' : 'Berkas itu tidak bisa dibuka.';
  }
  if (membaca === ini) membaca = null;
  if (ini.batal) { if (membaca) return; } else {
    if (hasil?.length === 1) return tampilkan(hasil[0].teks);
    if (hasil?.length) return buka('pilih', hasil);
    if (ini.berhenti) tutupKabar(); else kabar(pesan, { lama: 4500 });
  }
  if (!keadaan && !terbuka() && kamera.menyala()) { kamera.jeda(false); pindai(); }
}

/** PDF bisa panjang: tampilkan halaman yang sedang dibaca, dan boleh dihentikan. Kode yang sudah ketemu tetap ditampilkan. */
function dariPdf(berkas, ini) {
  const tulisan = el('span', {}, 'Membuka PDF…');
  kabar(tulisan, { lama: 36e5, tombol: 'Berhenti', aksi: () => { ini.berhenti = true; } });
  return bacaPdf(berkas, (hal, jumlah) => {
    tulisan.textContent = jumlah > 1 ? `Mencari QR, halaman ${hal} dari ${jumlah}` : 'Mencari kode QR…';
    return !ini.batal && !ini.berhenti;
  });
}
for (const [tombol, masukan] of [['galeri', 'berkas'], ['pdf', 'berkas-pdf']]) {
  $(tombol).addEventListener('click', () => $(masukan).click());
  $(masukan).addEventListener('change', (e) => { const [b] = e.target.files; e.target.value = ''; dariBerkas(b); });
}
addEventListener('paste', (e) => { const b = [...(e.clipboardData?.files || [])].find((f) => /^image\/|^application\/pdf$/.test(f.type)); if (b) dariBerkas(b); });
addEventListener('dragover', (e) => { e.preventDefault(); $('seret').hidden = false; });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('seret').hidden = true; });
addEventListener('drop', (e) => { e.preventDefault(); $('seret').hidden = true; dariBerkas(e.dataTransfer.files[0]); });

/** Gambar atau PDF yang dibagikan dari aplikasi lain dititipkan service worker di cache (lihat sw.js). */
async function ambilKiriman() {
  if (!new URLSearchParams(location.search).has('kiriman')) return;
  history.replaceState(null, '', './');
  const c = await caches.open('pindai-kiriman');
  const r = await c.match('gambar');
  await c.delete('gambar');
  await dariBerkas(r && (await r.blob()));
}

/* ---------- pemasangan dan mulai ---------- */

const pasang = $('pasang');
pasang.append(ikon('download'), 'Pasang');
let tawaran = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); tawaran = e; pasang.hidden = false; });
addEventListener('appinstalled', () => { pasang.hidden = true; });
if (IOS && !TERPASANG) pasang.hidden = false;
pasang.addEventListener('click', async () => {
  if (!tawaran) { memindai++; return buka('pasang'); }
  await tawaran.prompt();
  tawaran = null;
  pasang.hidden = true;
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

async function mulai() {
  siapkan();
  if (ingat.baca('pindai-izin')) siapkanLayar();
  await ambilKiriman().catch(() => {});
  let izin = '';
  try { izin = (await navigator.permissions.query({ name: 'camera' })).state; } catch { /* tidak didukung */ }
  if (terbuka()) return; // hasil kiriman sedang tampil; kamera menyala sesudah ditutup
  if (izin === 'granted' || (izin !== 'denied' && ingat.baca('pindai-izin'))) nyalakan();
  else tampilkanPesan(izin === 'denied' ? 'ditolak' : 'awal');
}
mulai();
