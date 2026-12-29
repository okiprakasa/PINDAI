# PINDAI

Pemindai kode QR tanpa iklan dan tanpa akun. Arahkan kamera, isinya langsung tampil, lalu buka di browser atau aplikasi terkait. Bisa juga dari gambar di galeri dan dari PDF. PWA, bisa dipakai offline, gambar kamera dan dokumen tidak pernah dikirim ke server.

## Yang dikenali

Link web, link aplikasi (WhatsApp, Maps, Play Store, `gojek://`, `intent://`, dan lainnya), Wi-Fi, kontak, acara, telepon, SMS, email, lokasi, QRIS (nama penerima, nominal, dan keutuhan kode), kode verifikasi 2 langkah, dan teks biasa.

## Susunan

Modul ES biasa tanpa build.

| Letak | Isi |
| --- | --- |
| `js/isi.js` | Mengenali isi QR, tombol yang ditawarkan, dan peringatan link. Tambah jenis atau aplikasi baru di sini |
| `js/kamera.js`, `js/pembaca.js`, `js/pembaca-worker.js` | Kamera dan pembacaan kode |
| `js/dokumen.js` | Membaca QR dari PDF, halaman demi halaman |
| `js/bidik.js` | Bingkai bidik |
| `js/lembar.js` | Lembar hasil, riwayat, cara memasang |
| `js/riwayat.js` | Riwayat di perangkat (localStorage) |
| `js/app.js` | Alur utama |
| `sw.js` | Offline dan penerima gambar dan PDF dari menu Bagikan Android |

## Mengubah dan menguji

```bash
cd tests && npm install && cd ..
node alat/versi.mjs                  # wajib setelah mengubah file apa pun, supaya pengguna mendapat pembaruan
node --test tests/isi.mjs tests/e2e.mjs
node tests/intip.mjs <folder> 390 844 gelap   # potret semua layar
```

Aturan: isi QR selalu masuk ke halaman sebagai teks lewat `el()`, tidak pernah `innerHTML`. Skema seperti `javascript:` tidak boleh diberi tombol buka.

## Pihak ketiga

[zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT, `vendor/zxing`), [PDF.js](https://github.com/mozilla/pdf.js) 6.5.438 versi legacy (Apache 2.0, `vendor/pdfjs`; `.mjs` dinamai `.js`), [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans) (OFL, `font`), ikon [Lucide](https://lucide.dev) (ISC).
