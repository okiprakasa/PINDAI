// Simpan semua file aplikasi supaya berjalan offline. VERSI diisi oleh `node alat/versi.mjs` dari isi file, jangan diubah dengan tangan.
const VERSI = 'c20fd0221c';
const CACHE = `pindai-${VERSI}`;
const ASET = [
  './',
  './manifest.webmanifest',
  './css/app.css',
  './font/jakarta.woff2',
  './icons/logo.svg',
  './js/app.js',
  './js/bidik.js',
  './js/dokumen.js',
  './js/dom.js',
  './js/ikon.js',
  './js/isi.js',
  './js/kamera.js',
  './js/lembar.js',
  './js/pembaca.js',
  './js/pembaca-worker.js',
  './js/riwayat.js',
  './vendor/pdfjs/pdf.js',
  './vendor/pdfjs/pdf.worker.js',
  './vendor/pdfjs/wasm/jbig2.wasm',
  './vendor/pdfjs/wasm/openjpeg.wasm',
  './vendor/pdfjs/wasm/qcms_bg.wasm',
  './vendor/zxing/zxing-reader.js',
  './vendor/zxing/zxing_reader.wasm',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASET.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('pindai-') && n !== CACHE && n !== 'pindai-kiriman').map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/terima')) return e.respondWith(terima(e.request));
  if (e.request.method !== 'GET') return;
  const kunci = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(kunci, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});

/** Gambar atau PDF yang dibagikan dari aplikasi lain (share_target di manifest): titipkan, lalu buka aplikasinya. */
async function terima(permintaan) {
  const gambar = (await permintaan.formData()).get('gambar');
  if (gambar) await (await caches.open('pindai-kiriman')).put('gambar', new Response(gambar, { headers: { 'Content-Type': gambar.type } }));
  return Response.redirect('./?kiriman=1', 303);
}
