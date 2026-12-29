// Mengenali isi kode QR dan menentukan apa yang bisa dilakukan dengannya. Tanpa DOM, jadi bisa diuji langsung di Node (tests/isi.mjs).
//
// kenali(teks) mengembalikan:
//   jenis, ikon, label   macam isi, mis. "tautan" / "globe" / "Link web"
//   judul, sub           baris besar dan baris kecil di lembar hasil
//   rincian              [{ nama, nilai, href?, rahasia? }]
//   utama                tombol besar: { teks, ikon, href } atau { teks, ikon, aksi, nilai }
//   peringatan, catatan  kalimat peringatan (kuning) dan penjelasan biasa
//   salin                teks yang disalin tombol Salin
//   simpan               false = mengandung rahasia, jangan masuk Riwayat

/** Aplikasi yang dikenali dari alamat webnya. Cocok hanya bila domainnya sama persis atau subdomainnya, supaya "wa.me.contoh.com" tidak dikira WhatsApp. */
const APLIKASI = [
  ['WhatsApp', 'message-circle', ['wa.me', 'whatsapp.com', 'wa.link']],
  ['Telegram', 'message-circle', ['t.me', 'telegram.me']],
  ['Instagram', 'app-window', ['instagram.com', 'ig.me']],
  ['TikTok', 'video', ['tiktok.com']],
  ['YouTube', 'video', ['youtube.com', 'youtu.be']],
  ['Facebook', 'app-window', ['facebook.com', 'fb.com', 'fb.me', 'fb.watch']],
  ['X', 'app-window', ['x.com', 'twitter.com']],
  ['LinkedIn', 'app-window', ['linkedin.com']],
  ['Spotify', 'music', ['spotify.com', 'spotify.link']],
  ['Google Maps', 'map-pin', ['maps.app.goo.gl', 'maps.google.com', 'maps.google.co.id']],
  ['Google Meet', 'video', ['meet.google.com']],
  ['Zoom', 'video', ['zoom.us']],
  ['Google Form', 'file-text', ['forms.gle']],
  ['Google Drive', 'file-text', ['drive.google.com']],
  ['Google Dokumen', 'file-text', ['docs.google.com']],
  ['Play Store', 'download', ['play.google.com']],
  ['App Store', 'download', ['apps.apple.com']],
  ['Shopee', 'shopping-bag', ['shopee.co.id', 'shp.ee']],
  ['Tokopedia', 'shopping-bag', ['tokopedia.com', 'tokopedia.link']],
  ['Gojek', 'app-window', ['gojek.com', 'gojek.link']],
  ['Grab', 'app-window', ['grab.com', 'grab.onelink.me']],
];

/** Aplikasi yang dikenali dari skemanya, mis. gojek://... */
const SKEMA = {
  whatsapp: 'WhatsApp', tg: 'Telegram', instagram: 'Instagram', fb: 'Facebook', twitter: 'X', youtube: 'YouTube', vnd: 'YouTube',
  spotify: 'Spotify', zoommtg: 'Zoom', zoomus: 'Zoom', gojek: 'Gojek', grab: 'Grab', shopeeid: 'Shopee', tokopedia: 'Tokopedia',
  market: 'Play Store', 'itms-apps': 'App Store', dana: 'DANA', ovo: 'OVO', linkaja: 'LinkAja', comgooglemaps: 'Google Maps', line: 'LINE',
};

/** Alamat yang menjalankan kode atau membuka isi perangkat: hanya ditampilkan sebagai teks, tidak pernah diberi tombol buka. */
const TERLARANG = new Set(['javascript', 'data', 'vbscript', 'file', 'blob', 'about', 'content', 'filesystem', 'view-source', 'chrome', 'resource', 'ws', 'wss']);

const PEMENDEK = ['bit.ly', 'tinyurl.com', 's.id', 't.co', 'goo.gl', 'is.gd', 'ow.ly', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'rb.gy', 't.ly', 'linktr.ee', 'v.gd', 'qrco.de', 'me-qr.com', 'l.ead.me'];
const AKHIRAN = 'com|net|org|id|co|io|app|me|info|biz|site|online|store|shop|link|xyz|dev|gov|edu|sg|my|au|jp|cn|uk|run|web|tv|ai';

const domainCocok = (host, d) => host === d || host.endsWith(`.${d}`);
const rapikan = (s) => s.replace(/\s+/g, ' ').trim();
const potong = (s, n) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s);
const bukaKode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const nomorRapi = (s) => bukaKode(s).replace(/[^\d+*#,;() -]/g, '').trim();

export function kenali(mentah) {
  const teks = String(mentah ?? '').replace(/^\uFEFF/, '').trim();
  const hasil = (/^BEGIN:VCARD/i.test(teks) && vcard(teks))
    || (/^MECARD:/i.test(teks) && mecard(teks))
    || (/^BEGIN:(VCALENDAR|VEVENT)/i.test(teks) && acara(teks))
    || (/^WIFI:/i.test(teks) && wifi(teks))
    || (/^000201/.test(teks) && pembayaran(teks))
    || skema(teks)
    || tanpaSkema(teks)
    || tulisan(teks);
  return { rincian: [], peringatan: [], catatan: '', sub: '', utama: null, simpan: true, salin: teks, mentah: teks, ...hasil };
}

/* ---------- alamat web dan aplikasi ---------- */

function skema(teks) {
  const m = /^([a-z][a-z0-9+.-]*):(.*)$/is.exec(teks);
  if (!m) return null;
  const nama = m[1].toLowerCase(), sisa = m[2];
  if (nama === 'http' || nama === 'https') return web(teks);
  if (nama === 'urlto') return web(sisa.replace(/^[^:]*:(?=https?:)/i, ''));
  if (nama === 'tel') return telepon(sisa);
  if (nama === 'mailto') return surelLink(teks);
  if (nama === 'matmsg') return surelMatmsg(sisa);
  if (nama === 'sms' || nama === 'smsto' || nama === 'mmsto' || nama === 'mms') return sms(sisa);
  if (nama === 'geo') return lokasi(sisa);
  if (nama === 'otpauth' || nama === 'otpauth-migration') return kodeMasuk(teks);
  if (TERLARANG.has(nama)) {
    return { ...tulisan(teks), peringatan: ['Isinya perintah untuk browser, bukan alamat biasa, jadi tidak bisa dibuka dari sini.'] };
  }
  if (nama === 'intent') return niat(teks);
  if (/\s/.test(teks) || !(sisa.startsWith('//') || nama in SKEMA)) return null;
  return bukaAplikasi(teks, SKEMA[nama] || '', nama);
}

function web(teks) {
  if (/\s/.test(teks)) return null;
  let u;
  try { u = new URL(teks); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname) return null;
  const host = u.hostname.replace(/^www\./, '');
  const jalur = bukaKode(u.pathname + u.search + u.hash);
  const peringatan = [];
  if (u.username || u.password) peringatan.push(`Alamat ini sengaja disamarkan. Tujuan sebenarnya ${host}.`);
  if (/\.apk$/i.test(u.pathname)) peringatan.push('Link ini mengunduh aplikasi dari luar Play Store. Jangan dipasang bila Anda tidak yakin pengirimnya.');
  if (/^(\d{1,3}\.){3}\d{1,3}$|^\[/.test(u.hostname)) peringatan.push('Alamat ini berupa angka, bukan nama situs. Buka hanya bila Anda mengenalnya.');
  if (/(^|\.)xn--/.test(u.hostname)) peringatan.push('Nama situs ini memakai huruf khusus yang bisa meniru situs lain.');
  if (PEMENDEK.some((d) => domainCocok(host, d))) peringatan.push('Ini link pendek. Tujuan aslinya baru terlihat setelah dibuka.');
  if (u.protocol === 'http:') peringatan.push('Situs ini tidak terenkripsi. Jangan mengisi kata sandi atau data pribadi.');

  const [nama, ikon] = aplikasiWeb(host, u.pathname);
  const dasar = {
    jenis: nama ? 'aplikasi' : 'tautan', ikon: ikon || 'globe', label: nama ? `Link ${nama}` : 'Link web',
    judul: host, sub: jalur === '/' ? '' : jalur, peringatan, salin: teks,
    utama: { teks: nama ? `Buka ${nama}` : 'Buka link', ikon: 'arrow-up-right', href: u.href },
  };
  if (nama === 'WhatsApp') {
    const nomor = host === 'wa.me' ? /^\/(\d{6,})/.exec(u.pathname)?.[1] : u.searchParams.get('phone')?.replace(/\D/g, '');
    const pesan = u.searchParams.get('text');
    if (nomor) return { ...dasar, judul: `+${nomor}`, sub: 'Obrolan WhatsApp', rincian: pesan ? [{ nama: 'Pesan', nilai: pesan }] : [] };
    if (host === 'chat.whatsapp.com') return { ...dasar, judul: 'Undangan grup WhatsApp', sub: teks };
  }
  return dasar;
}

function aplikasiWeb(host, jalur) {
  if (/^google\.[a-z.]+$/.test(host) && jalur.startsWith('/maps')) return ['Google Maps', 'map-pin'];
  if (host === 'goo.gl' && jalur.startsWith('/maps')) return ['Google Maps', 'map-pin'];
  if (host === 'docs.google.com' && jalur.startsWith('/forms')) return ['Google Form', 'file-text'];
  return APLIKASI.find(([, , d]) => d.some((x) => domainCocok(host, x))) || [];
}

function bukaAplikasi(teks, nama, awalan) {
  return {
    jenis: 'aplikasi', ikon: 'app-window', label: 'Link aplikasi', judul: nama || `${awalan}://`, sub: teks,
    catatan: nama ? '' : 'Link ini dibuka oleh aplikasi tertentu di HP Anda.',
    utama: { teks: nama ? `Buka ${nama}` : 'Buka aplikasi', ikon: 'arrow-up-right', href: teks, aplikasi: true },
  };
}

/** intent://...#Intent;scheme=...;package=...;end, format khusus Android */
function niat(teks) {
  const paket = /[;#]package=([\w.]+)/.exec(teks)?.[1] || '';
  const sk = /[;#]scheme=([\w.+-]+)/.exec(teks)?.[1]?.toLowerCase() || '';
  if (TERLARANG.has(sk) || !/#Intent;.*end$/is.test(teks)) return tulisan(teks);
  const hasil = bukaAplikasi(teks, SKEMA[sk] || '', sk || 'intent');
  return { ...hasil, judul: SKEMA[sk] || paket || 'Aplikasi Android', catatan: 'Link ini hanya bisa dibuka di HP Android.' };
}

function tanpaSkema(teks) {
  if (/\s/.test(teks)) return null;
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(teks)) return surel(teks, '', '');
  if (new RegExp(`^(www\\.[a-z0-9-]+\\.[a-z.]{2,}|([a-z0-9-]+\\.)+(${AKHIRAN}))(:\\d+)?([/?#].*)?$`, 'i').test(teks)) return web(`https://${teks}`);
  if (/^(\+62|62|0)8\d{7,11}$/.test(teks)) return telepon(teks);
  return null;
}

/* ---------- telepon, pesan, email, lokasi ---------- */

function telepon(sisa) {
  const nomor = nomorRapi(sisa);
  if (!nomor) return null;
  return {
    jenis: 'telepon', ikon: 'phone', label: 'Nomor telepon', judul: nomor, salin: nomor,
    utama: { teks: 'Telepon', ikon: 'phone', href: `tel:${encodeURIComponent(nomor.replace(/[^\d+*#,;]/g, '')).replace(/%2B/g, '+')}` },
  };
}

function sms(sisa) {
  const m = /^([^:?]*)(?:[:]([\s\S]*)|\?(.*))?$/.exec(sisa);
  const nomor = nomorRapi(m?.[1] || '');
  const pesan = m?.[2] ?? new URLSearchParams(m?.[3] || '').get('body') ?? '';
  if (!nomor) return null;
  return {
    jenis: 'pesan', ikon: 'message-square-text', label: 'SMS', judul: nomor, salin: nomor,
    rincian: pesan ? [{ nama: 'Pesan', nilai: pesan }] : [],
    utama: { teks: 'Tulis SMS', ikon: 'message-square-text', href: `sms:${nomor.replace(/[^\d+]/g, '')}${pesan ? `?&body=${encodeURIComponent(pesan)}` : ''}` },
  };
}

function surel(alamat, perihal, isi) {
  const q = [perihal && `subject=${encodeURIComponent(perihal)}`, isi && `body=${encodeURIComponent(isi)}`].filter(Boolean).join('&');
  return {
    jenis: 'surel', ikon: 'mail', label: 'Email', judul: alamat, salin: alamat,
    rincian: [perihal && { nama: 'Perihal', nilai: perihal }, isi && { nama: 'Isi', nilai: isi }].filter(Boolean),
    utama: { teks: 'Tulis email', ikon: 'mail', href: `mailto:${encodeURIComponent(alamat).replace(/%40/g, '@').replace(/%2C/g, ',')}${q ? `?${q}` : ''}` },
  };
}
function surelLink(teks) {
  const [alamat, q = ''] = teks.slice(7).split(/\?(.*)/s);
  // Di mailto, tanda + berarti plus sungguhan, bukan spasi
  const p = new URLSearchParams(q.replace(/\+/g, '%2B'));
  return alamat || q ? surel(bukaKode(alamat), p.get('subject') || '', p.get('body') || '') : null;
}
function surelMatmsg(sisa) {
  const b = bidang(sisa);
  return b.TO ? surel(b.TO[0], b.SUB?.[0] || '', b.BODY?.[0] || '') : null;
}

function lokasi(sisa) {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(sisa);
  if (!m || Math.abs(m[1]) > 90 || Math.abs(m[2]) > 180) return null;
  const nama = new URLSearchParams(sisa.split('?')[1] || '').get('q') || '';
  const cari = +m[1] === 0 && +m[2] === 0 && nama ? nama : `${m[1]},${m[2]}`;
  return {
    jenis: 'lokasi', ikon: 'map-pin', label: 'Lokasi', judul: nama || cari, sub: nama && nama !== cari ? cari : '', salin: cari,
    utama: { teks: 'Buka di Maps', ikon: 'map-pin', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cari)}` },
  };
}

/* ---------- Wi-Fi dan kode masuk ---------- */

/** Baca "S:nama;T:WPA;P:sandi;;" dengan tanda \ sebagai pelindung karakter. */
function bidang(s) {
  const b = {};
  let kunci = null, isi = '';
  const simpan = () => { if (kunci) (b[kunci.toUpperCase()] ||= []).push(isi); kunci = null; isi = ''; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) isi += s[++i];
    else if (c === ';') simpan();
    else if (c === ':' && kunci === null) { kunci = isi.trim(); isi = ''; }
    else isi += c;
  }
  simpan();
  return b;
}

function wifi(teks) {
  const b = bidang(teks.slice(5));
  const nama = b.S?.[0], sandi = b.P?.[0] || '', jenis = (b.T?.[0] || '').toUpperCase();
  if (!nama) return null;
  const terbuka = !sandi || jenis === 'NOPASS';
  return {
    jenis: 'wifi', ikon: 'wifi', label: 'Wi-Fi', judul: nama, salin: terbuka ? nama : sandi, simpan: terbuka,
    rincian: terbuka ? [] : [{ nama: 'Kata sandi', nilai: sandi, rahasia: true }],
    catatan: `Buka Setelan > Wi-Fi, pilih ${nama}${terbuka ? '. Jaringan ini tanpa kata sandi.' : ', lalu tempel kata sandinya.'}`,
    utama: terbuka ? { teks: 'Salin nama Wi-Fi', ikon: 'copy', aksi: 'salin', nilai: nama } : { teks: 'Salin kata sandi', ikon: 'copy', aksi: 'salin', nilai: sandi },
  };
}

function kodeMasuk(teks) {
  let penerbit = '', akun = '';
  try {
    const u = new URL(teks);
    akun = bukaKode(u.pathname.replace(/^\/+/, '').split('/').pop());
    penerbit = u.searchParams.get('issuer') || (akun.includes(':') ? akun.split(':')[0] : '');
    akun = akun.replace(/^[^:]*:\s*/, '');
  } catch { /* tetap tampil tanpa rincian */ }
  return {
    jenis: 'kunci', ikon: 'key-round', label: 'Verifikasi 2 langkah', judul: penerbit || 'Kode masuk', sub: akun, simpan: false,
    peringatan: ['Jangan bagikan kode ini. Siapa pun yang memilikinya bisa membuat kode masuk akun Anda.'],
    utama: { teks: 'Buka aplikasi autentikator', ikon: 'arrow-up-right', href: teks, aplikasi: true },
  };
}

/* ---------- kontak dan acara ---------- */

/** Baris vCard/iCalendar: sambung baris yang dilipat, lalu pisahkan nama, parameter, dan nilainya. */
function baris(teks) {
  return teks.replace(/=\r?\n(?=[^\r\n])/g, '=\n').replace(/\r?\n[ \t]/g, '').split(/\r?\n/).map((b) => {
    const m = /^(?:[\w-]+\.)?([\w-]+)((?:;(?:"[^"]*"|[^:"])*)?):([\s\S]*)$/.exec(b);
    if (!m) return null;
    return { nama: m[1].toUpperCase(), param: m[2].toUpperCase(), nilai: /QUOTED-PRINTABLE/i.test(m[2]) ? cetakKutip(m[3]) : m[3] };
  }).filter(Boolean);
}
function cetakKutip(s) {
  const byte = [];
  for (let i = 0; i < s.length; i++) {
    const h = /^=([0-9A-F]{2})/i.exec(s.slice(i, i + 3));
    if (h) { byte.push(parseInt(h[1], 16)); i += 2; } else byte.push(...new TextEncoder().encode(s[i]));
  }
  return new TextDecoder().decode(new Uint8Array(byte));
}
const lepas = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1').trim();
const bagian = (s) => s.split(/(?<!\\);/).map(lepas);

function kontak({ nama, kantor, jabatan, telepon: tel, email, web: situs, alamat, vcf }) {
  const aman = situs.map((s) => ({ s, w: skema(s) || tanpaSkema(s) }));
  return {
    jenis: 'kontak', ikon: 'user-round', label: 'Kontak', judul: nama || kantor || tel[0] || 'Tanpa nama',
    sub: [jabatan, nama ? kantor : ''].filter(Boolean).join(', '),
    rincian: [
      ...tel.map((n) => ({ nama: 'Telepon', nilai: n, href: telepon(n)?.utama.href })),
      ...email.map((e) => ({ nama: 'Email', nilai: e, href: surel(e, '', '').utama.href })),
      ...aman.map(({ s, w }) => ({ nama: 'Situs', nilai: s, href: w?.utama?.href })),
      ...alamat.map((a) => ({ nama: 'Alamat', nilai: a })),
    ],
    salin: [nama, kantor, ...tel, ...email, ...situs, ...alamat].filter(Boolean).join('\n'),
    utama: { teks: 'Simpan kontak', ikon: 'user-round', aksi: 'berkas', nilai: vcf, namaBerkas: `${berkasAman(nama || kantor || 'kontak')}.vcf`, tipe: 'text/vcard' },
  };
}
const berkasAman = (s) => rapikan(s.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ')).slice(0, 60) || 'berkas';

function vcard(teks) {
  const b = baris(teks);
  const semua = (n) => b.filter((x) => x.nama === n).map((x) => x.nilai);
  const n = bagian(semua('N')[0] || '');
  return kontak({
    nama: rapikan(lepas(semua('FN')[0] || '')) || rapikan([n[3], n[1], n[2], n[0], n[4]].filter(Boolean).join(' ')),
    kantor: bagian(semua('ORG')[0] || '').filter(Boolean).join(', '), jabatan: lepas(semua('TITLE')[0] || ''),
    telepon: semua('TEL').map((s) => lepas(s).replace(/^tel:/i, '')).filter(Boolean), email: semua('EMAIL').map(lepas).filter(Boolean),
    web: semua('URL').map(lepas).filter(Boolean), alamat: semua('ADR').map((a) => bagian(a).filter(Boolean).join(', ')).filter(Boolean),
    vcf: `${teks.replace(/\r?\n/g, '\r\n')}\r\n`,
  });
}

function mecard(teks) {
  const b = bidang(teks.slice(7));
  const [belakang, depan] = (b.N?.[0] || '').split(',').map((s) => s.trim());
  const nama = [depan, belakang].filter(Boolean).join(' ');
  const d = { nama, kantor: b.ORG?.[0] || '', jabatan: '', telepon: b.TEL || [], email: b.EMAIL || [], web: b.URL || [], alamat: b.ADR || [] };
  const l = (s) => s.replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
  d.vcf = ['BEGIN:VCARD', 'VERSION:3.0', `N:${l(belakang || '')};${l(depan || '')};;;`, `FN:${l(nama)}`, d.kantor && `ORG:${l(d.kantor)}`,
    ...d.telepon.map((t) => `TEL:${l(t)}`), ...d.email.map((e) => `EMAIL:${l(e)}`), ...d.web.map((w) => `URL:${l(w)}`),
    ...d.alamat.map((a) => `ADR:;;${l(a)};;;;`), 'END:VCARD', ''].filter((x, i, a) => x || i === a.length - 1).join('\r\n');
  return kontak(d);
}

/** 20261229T090000Z menjadi "Selasa, 29 Desember 2026 pukul 16.00" (jam perangkat). */
function waktu(s, akhir) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(s || '');
  if (!m) return s || '';
  const [, th, bl, tg, j, mn, , z] = m;
  const seharian = j === undefined;
  const t = z ? new Date(Date.UTC(th, bl - 1, tg, j, mn)) : new Date(th, bl - 1, seharian && akhir ? tg - 1 : tg, j || 0, mn || 0);
  const tanggal = t.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return seharian ? tanggal : `${tanggal} pukul ${String(t.getHours()).padStart(2, '0')}.${String(t.getMinutes()).padStart(2, '0')}`;
}

function acara(teks) {
  const isi = /BEGIN:VEVENT[\s\S]*?(END:VEVENT|$)/i.exec(teks)?.[0];
  if (!isi) return null;
  const b = baris(isi);
  const ambil = (n) => b.find((x) => x.nama === n)?.nilai || '';
  const judul = lepas(ambil('SUMMARY')) || 'Acara';
  const mulai = waktu(ambil('DTSTART')), selesai = waktu(ambil('DTEND'), true);
  const tempat = lepas(ambil('LOCATION')), ket = lepas(ambil('DESCRIPTION'));
  const lengkap = /END:VEVENT/i.test(isi) ? isi : `${isi.trim()}\nEND:VEVENT`;
  const dilengkapi = [['UID', `${sidik(isi)}@pindai`], ['DTSTAMP', '20260101T000000Z']].filter(([n]) => !ambil(n)).map(([n, v]) => `${n}:${v}\n`).join('');
  const ics = /^BEGIN:VCALENDAR/i.test(teks) ? teks : `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//PINDAI//ID\n${lengkap.replace(/^BEGIN:VEVENT\r?\n/i, (a) => a + dilengkapi)}\nEND:VCALENDAR`;
  return {
    jenis: 'acara', ikon: 'calendar', label: 'Acara', judul,
    rincian: [['Mulai', mulai], ['Selesai', selesai === mulai ? '' : selesai], ['Tempat', tempat], ['Keterangan', ket]].filter(([, v]) => v).map(([nama, nilai]) => ({ nama, nilai })),
    salin: [judul, mulai, tempat, ket].filter(Boolean).join('\n'),
    utama: { teks: 'Simpan ke kalender', ikon: 'calendar', aksi: 'berkas', nilai: `${ics.trim().replace(/\r?\n/g, '\r\n')}\r\n`, namaBerkas: `${berkasAman(judul)}.ics`, tipe: 'text/calendar' },
  };
}
const sidik = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

/* ---------- pembayaran (QRIS / EMV) ---------- */

/** Pecah rangkaian "id 2 angka + panjang 2 angka + nilai". null bila susunannya tidak pas. Panjang dihitung per karakter. */
function tlv(s) {
  const o = {};
  for (let i = 0; i < s.length;) {
    const id = s.slice(i, i + 2), n = s.slice(i + 2, i + 4);
    if (!/^\d\d$/.test(id) || !/^\d\d$/.test(n) || i + 4 + +n > s.length) return null;
    o[id] = s.slice(i + 4, i + 4 + +n);
    i += 4 + +n;
  }
  return o;
}
/** CRC-16/CCITT-FALSE, pemeriksa keutuhan QRIS */
export function crc16(s) {
  let c = 0xffff;
  for (const b of new TextEncoder().encode(s)) {
    c ^= b << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

function pembayaran(teks) {
  const t = tlv(teks);
  if (!t || !t['59'] || !t['63']) return null;
  const utuh = crc16(teks.slice(0, -4)) === t['63'].toUpperCase();
  let qris = false, nmid = '';
  for (let i = 26; i <= 51; i++) {
    const d = t[i] && tlv(t[i]);
    if (d && /ID\.CO\.QRIS/i.test(d['00'] || '')) { qris = true; nmid = d['02'] || nmid; }
  }
  qris ||= t['58'] === 'ID';
  const nominal = t['54'] && Number(t['54']);
  const uang = Number.isFinite(nominal) && nominal > 0 ? (t['53'] === '360' ? `Rp${nominal.toLocaleString('id-ID')}` : `${nominal.toLocaleString('id-ID')} (mata uang ${t['53'] || '?'})`) : '';
  return {
    jenis: 'bayar', ikon: 'wallet', label: qris ? 'Pembayaran QRIS' : 'Pembayaran QR', judul: rapikan(t['59']), sub: rapikan(t['60'] || ''),
    rincian: [uang && { nama: 'Nominal', nilai: uang }, nmid && { nama: 'NMID', nilai: nmid }].filter(Boolean),
    peringatan: utuh ? [] : ['Kode ini rusak atau pernah diubah. Jangan dipakai membayar.'],
    catatan: utuh ? 'Untuk membayar, pindai kode ini dari aplikasi bank atau dompet digital. Cocokkan nama penerimanya dengan yang tertulis di atas.' : '',
  };
}

/* ---------- tulisan biasa ---------- */

function tulisan(teks) {
  const angka = /^\d{8,14}$/.test(teks);
  const link = [...new Set(teks.match(/https?:\/\/[^\s<>"']+/gi) || [])].slice(0, 3).map((s) => web(s.replace(/[.,;:!?)\]]+$/, ''))).filter(Boolean);
  return {
    jenis: 'teks', ikon: 'type', label: angka ? 'Angka' : 'Teks', judul: teks || '(kosong)', panjang: true,
    rincian: link.map((w) => ({ nama: 'Link', nilai: w.salin, href: w.utama.href })), peringatan: [...new Set(link.flatMap((w) => w.peringatan))],
    utama: teks ? { teks: 'Salin teks', ikon: 'copy', aksi: 'salin', nilai: teks } : null,
  };
}

/** Satu baris untuk daftar Riwayat */
export const ringkas = (h) => potong(rapikan(h.judul), 80);
