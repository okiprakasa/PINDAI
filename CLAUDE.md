# PINDAI

PWA pemindai QR, modul ES tanpa build. Susunan file dan cara menguji ada di README.md. Teks layar berbahasa Indonesia yang sederhana, gaya mengikuti SMARTS (biru tua dan emas).

- Tetap sederhana: hanya memindai dan menampilkan. Tanpa iklan, akun, atau pengiriman data.
- Sesudah mengubah file: `node alat/versi.mjs`, lalu `node --test tests/isi.mjs tests/e2e.mjs`.
- Isi QR adalah data dari orang lain: selalu lewat `el()` sebagai teks, dan link hanya dari `kenali()`.
