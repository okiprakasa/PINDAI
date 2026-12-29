// Mengisi VERSI di sw.js dari isi semua file yang disimpan offline, supaya pengguna selalu mendapat pembaruan.
//   node alat/versi.mjs         perbarui
//   node alat/versi.mjs --cek   gagal bila belum diperbarui atau ada file JS yang belum terdaftar
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname.replace(/%20/g, ' '));
const sw = readFileSync('sw.js', 'utf8');
const aset = [...sw.matchAll(/^  '\.\/(.*)',$/gm)].map((m) => m[1]);
const hilang = readdirSync('js').filter((f) => !aset.includes(`js/${f}`));
if (hilang.length) { console.error(`Belum terdaftar di ASET sw.js: ${hilang.join(', ')}`); process.exit(1); }
const h = createHash('sha256').update(sw.replace(/^const VERSI = .*$/m, ''));
for (const a of aset) h.update(a).update(readFileSync(a || 'index.html'));
const versi = h.digest('hex').slice(0, 10);
const baru = sw.replace(/^const VERSI = .*$/m, `const VERSI = '${versi}';`);
if (process.argv.includes('--cek')) { if (baru !== sw) { console.error('VERSI di sw.js belum diperbarui: jalankan node alat/versi.mjs'); process.exit(1); } console.log(`Versi ${versi} sudah sesuai`); } else { writeFileSync('sw.js', baru); console.log(`Versi ${versi}`); }
