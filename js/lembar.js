// Lembar yang naik dari bawah: hasil pindaian, pilihan bila kodenya lebih dari satu, riwayat, dan cara memasang.
// Tiap lembar punya satu langkah di riwayat browser, supaya tombol Kembali di Android menutup lembar, bukan keluar aplikasi.
import { el, ikon, kabar, salin, tutupKabar } from './dom.js';
import { kenali, ringkas } from './isi.js';
import * as riwayat from './riwayat.js';

const d = document.getElementById('lembar');
const tenang = matchMedia('(prefers-reduced-motion: reduce)');
const isiLembar = {}; // nama lembar -> data yang sedang ditampilkan
let menutup = null, saatTutup = () => {};

export const terbuka = () => d.open && !menutup;
export const bilaTutup = (f) => { saatTutup = f; };

export function buka(nama, data) {
  const dalam = (terbuka() && history.state?.dalam) || 0;
  isiLembar[nama] = data;
  history.pushState({ lembar: nama, dalam: dalam + 1 }, '');
  gambar();
}
/** Tutup semua lembar dan kembali ke kamera. */
export function tutup() { if (history.state?.dalam) history.go(-history.state.dalam); else gambar(); }

function gambar() {
  const { lembar: nama, dalam } = history.state || {};
  tutupKabar();
  if (!nama || !(nama in isiLembar)) return sembunyikan();
  d.replaceChildren(...LEMBAR[nama](isiLembar[nama], dalam > 1));
  d.dataset.nama = nama;
  if (menutup) { menutup.cancel(); menutup = null; }
  if (!d.open) {
    d.showModal();
    if (!tenang.matches) d.animate([{ transform: 'translateY(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  (d.querySelector('[data-fokus]') || d).focus({ preventScroll: true });
}
function sembunyikan() {
  if (!d.open || menutup) return;
  const akhir = () => { menutup = null; d.style.transform = ''; d.close(); d.replaceChildren(); saatTutup(); };
  if (tenang.matches) return akhir();
  const a = menutup = d.animate([{}, { transform: 'translateY(70%)', opacity: 0 }], { duration: 180, easing: 'ease-in' });
  a.onfinish = () => { if (menutup === a) akhir(); };
}
if (history.state?.lembar) history.replaceState(null, '');
addEventListener('popstate', gambar);
d.addEventListener('cancel', (e) => { e.preventDefault(); if (history.state?.dalam) history.back(); });
d.addEventListener('click', (e) => { // ketuk di luar lembar
  if (e.target !== d) return;
  const r = d.getBoundingClientRect();
  if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) tutup();
});

// Tarik pegangan ke bawah untuk menutup
let tarik = null;
d.addEventListener('pointerdown', (e) => { if (e.target.closest('.pegangan') && !e.target.closest('button')) { tarik = { y: e.clientY, w: e.timeStamp }; d.setPointerCapture(e.pointerId); } });
d.addEventListener('pointermove', (e) => { if (tarik) d.style.transform = `translateY(${Math.max(0, e.clientY - tarik.y)}px)`; });
const lepas = (e) => {
  if (!tarik) return;
  const jauh = e.clientY - tarik.y, cepat = jauh / Math.max(1, e.timeStamp - tarik.w);
  tarik = null;
  if (e.type === 'pointerup' && (jauh > 110 || (jauh > 30 && cepat > 0.5))) tutup(); else d.style.transform = '';
};
d.addEventListener('pointerup', lepas);
d.addEventListener('pointercancel', lepas);

/* ---------- potongan bersama ---------- */

function kepala({ gambarIkon, judul, kembali, utama }) {
  return el('div', { class: 'pegangan' }, el('div', { class: 'kepala' },
    kembali && el('button', { type: 'button', class: 'ikon-btn', 'aria-label': 'Kembali', onclick: () => history.back() }, ikon('arrow-left')),
    gambarIkon && el('span', { class: 'lencana' }, ikon(gambarIkon)),
    utama ? el('h2', { class: 'jenis', id: 'judul-lembar', tabindex: '-1', 'data-fokus': true }, judul) : el('p', { class: 'jenis' }, judul),
    el('button', { type: 'button', class: 'ikon-btn', 'aria-label': 'Tutup', onclick: tutup }, ikon('x'))));
}
const barisIsi = (h, bawah, aksi) => el('button', { type: 'button', class: 'buka', onclick: aksi },
  el('span', { class: 'lencana' }, ikon(h.ikon)), el('span', { class: 'teks' }, el('b', {}, ringkas(h)), el('small', {}, bawah)));

async function salinDanKabari(teks, pesan = 'Tersalin') { kabar((await salin(teks)) ? pesan : 'Tidak bisa menyalin. Tekan lama tulisannya, lalu pilih Salin.'); }

/** Sesudah link aplikasi diketuk: bila halaman ini masih di depan, berarti aplikasinya tidak ada. */
function pantauAplikasi() {
  const w = setTimeout(() => { if (document.visibilityState === 'visible' && document.hasFocus()) kabar('Aplikasinya belum terpasang di perangkat ini.', { lama: 4000 }); }, 1800);
  document.addEventListener('visibilitychange', () => clearTimeout(w), { once: true });
}
const tautan = (href, sifat, ...anak) => el('a', { href, ...(/^https?:/i.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}), ...sifat }, ...anak);

function unduh({ nilai, namaBerkas, tipe }) {
  const url = URL.createObjectURL(new Blob([nilai], { type: `${tipe};charset=utf-8` }));
  el('a', { href: url, download: namaBerkas }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  kabar('Berkas diunduh. Buka berkasnya untuk menyimpan.', { lama: 4500 });
}

/* ---------- lembar ---------- */

const LEMBAR = {
  hasil(teks, kembali) {
    const h = kenali(teks);
    const u = h.utama;
    const bagikan = navigator.share && h.simpan; // rahasia tidak diberi tombol Bagikan
    const isiUtama = u && [ikon(u.ikon), u.teks];
    return [
      kepala({ gambarIkon: h.ikon, judul: h.label, kembali }),
      el('div', { class: 'isi' },
        el('h2', { class: `judul${h.panjang ? ` panjang${h.judul.length <= 40 && !h.judul.includes('\n') ? ' pendek' : ''}` : ''}`, id: 'judul-lembar', tabindex: '-1', 'data-fokus': true }, h.judul),
        h.sub && el('p', { class: 'sub' }, h.sub),
        ...h.peringatan.map((p) => el('p', { class: 'awas' }, ikon('triangle-alert'), el('span', {}, p))),
        h.rincian.length > 0 && el('dl', { class: 'rincian' }, ...h.rincian.map(barisRincian)),
        h.catatan && el('p', { class: 'catatan' }, h.catatan)),
      el('div', { class: 'kaki' },
        u && (u.href
          ? tautan(u.href, { class: 'tombol utama', onclick: u.aplikasi && pantauAplikasi }, ...isiUtama)
          : el('button', { type: 'button', class: 'tombol utama', onclick: () => (u.aksi === 'berkas' ? unduh(u) : salinDanKabari(u.nilai)) }, ...isiUtama)),
        u?.aksi !== 'salin' && el('button', { type: 'button', class: `tombol${bagikan ? '' : ' lebar'}`, onclick: () => salinDanKabari(h.salin) }, ikon('copy'), 'Salin'),
        bagikan && el('button', { type: 'button', class: `tombol${u?.aksi === 'salin' ? ' lebar' : ''}`, onclick: () => navigator.share({ text: h.salin }).catch(() => {}) }, ikon('share-2'), 'Bagikan')),
    ];
  },

  pilih(daftar) {
    return [
      kepala({ gambarIkon: 'qr-code', judul: `Ada ${daftar.length} kode QR`, utama: true }),
      el('div', { class: 'isi' }, el('ul', { class: 'daftar' }, ...daftar.map(({ teks, hal }) => { const h = kenali(teks); return el('li', {}, barisIsi(h, hal ? `${h.label}, halaman ${hal}` : h.label, () => tampilkan(teks))); }))),
      el('div', { class: 'kaki' }),
    ];
  },

  riwayat() {
    const semua = riwayat.semua();
    const segarkan = () => { if (d.open && d.dataset.nama === 'riwayat') d.replaceChildren(...LEMBAR.riwayat()); };
    const urungkan = (pesan) => { segarkan(); kabar(pesan, { tombol: 'Urungkan', aksi: () => { riwayat.tulis(semua); segarkan(); } }); };
    return [
      kepala({ judul: 'Riwayat', utama: true }),
      el('div', { class: 'isi' },
        semua.length
          ? el('ul', { class: 'daftar' }, ...semua.map((r) => {
            const h = kenali(r.t);
            return el('li', {}, barisIsi(h, `${h.label}, ${riwayat.kapan(r.w)}`, () => buka('hasil', r.t)),
              el('button', { type: 'button', class: 'ikon-btn', 'aria-label': `Hapus ${ringkas(h)}`, onclick: () => { riwayat.hapus(r.t); urungkan('Dihapus'); } }, ikon('trash-2')));
          }))
          : el('div', { class: 'kosong' }, ikon('history'), el('p', {}, 'Belum ada. Kode yang Anda pindai akan muncul di sini.')),
        semua.length > 0 && el('p', { class: 'catatan' }, 'Hanya tersimpan di perangkat ini. Kata sandi dan kode masuk tidak dicatat.')),
      el('div', { class: 'kaki' }, semua.length > 0 && el('button', { type: 'button', class: 'tombol lebar', onclick: () => { riwayat.tulis([]); urungkan('Riwayat dihapus'); } }, ikon('trash-2'), 'Hapus semua')),
    ];
  },

  pasang() {
    const langkah = [['share', 'Ketuk tombol Bagikan di Safari'], ['square-plus', 'Pilih Tambah ke Layar Utama'], ['check', 'Ketuk Tambah']];
    return [
      kepala({ gambarIkon: 'smartphone', judul: 'Pasang di iPhone', utama: true }),
      el('div', { class: 'isi' }, el('ol', { class: 'langkah' }, ...langkah.map(([i, t]) => el('li', {}, el('span', { class: 'lencana' }, ikon(i)), t)))),
      el('div', { class: 'kaki' }),
    ];
  },
};

function barisRincian({ nama, nilai, href, rahasia }) {
  const isi = el('dd', {}, rahasia ? '••••••••' : href ? tautan(href, {}, nilai) : nilai);
  if (!rahasia) return el('div', {}, el('dt', {}, nama), isi);
  const mata = el('button', { type: 'button', class: 'ikon-btn', 'aria-label': `Tampilkan ${nama.toLowerCase()}`, 'aria-pressed': 'false' }, ikon('eye'));
  mata.addEventListener('click', () => {
    const tampil = mata.getAttribute('aria-pressed') !== 'true';
    mata.setAttribute('aria-pressed', tampil);
    mata.replaceChildren(ikon(tampil ? 'eye-off' : 'eye'));
    isi.textContent = tampil ? nilai : '••••••••';
  });
  return el('div', {}, el('dt', {}, nama), isi, mata);
}

/** Tampilkan hasil pindaian baru dan catat di Riwayat (kecuali yang mengandung rahasia). */
export function tampilkan(teks) {
  if (kenali(teks).simpan) riwayat.catat(teks);
  buka('hasil', teks);
}
