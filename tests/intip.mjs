// Memotret layar untuk dilihat sendiri: node tests/intip.mjs <folder> [lebar] [tinggi] [terang|gelap]
import { chromium } from 'playwright-core';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { argKamera, kamera, layani, png, SEMENTARA } from './alat-uji.mjs';
import { crc16 } from '../js/isi.js';
const [ke = SEMENTARA, lebar = 390, tinggi = 844, tema = 'terang'] = process.argv.slice(2);
const q = '00020101021226370014ID.CO.QRIS.WWW0215ID10200000000015204581253033605405250005802ID5911WARUNG BUDI6007JAKARTA6304';
const ISI = {
  link: 'https://www.kemenkeu.go.id/informasi-publik/berita?id=2026', wa: 'https://wa.me/6281234567890?text=Halo%2C%20saya%20mau%20pesan', awas: 'http://bit.ly/undangan',
  wifi: 'WIFI:T:WPA;S:Kopi Senja;P:rahasia123;;', qris: q + crc16(q), teks: 'Ruang rapat lantai 3.\nBawa kartu identitas dan datang 10 menit lebih awal.',
  kontak: 'BEGIN:VCARD\nVERSION:3.0\nN:Santoso;Budi\nFN:Budi Santoso\nORG:PT Contoh Maju\nTITLE:Manajer\nTEL:+62 812 0000 0000\nEMAIL:budi@contoh.id\nURL:https://contoh.id\nEND:VCARD',
};
const s = await layani();
const opsi = { viewport: { width: +lebar, height: +tinggi }, deviceScaleFactor: 1, colorScheme: tema === 'gelap' ? 'dark' : 'light', serviceWorkers: 'block', locale: 'id-ID' };
const potret = async (p, n) => { await p.waitForTimeout(450); await p.screenshot({ path: join(ke, `${n}.png`) }); };
const b = await chromium.launch({ channel: 'chrome', args: argKamera(await kamera('kosong', [])) });
const awal = await (await b.newContext(opsi)).newPage(); awal.setDefaultTimeout(8000);
await awal.addInitScript(() => { navigator.permissions.query = async () => ({ state: 'prompt' }); });
await awal.goto(s.alamat); await potret(awal, '1-awal');
const p = await (await b.newContext({ ...opsi, permissions: ['camera'] })).newPage();
p.setDefaultTimeout(8000); p.on('pageerror', (e) => console.log('GALAT', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('KONSOL', m.text()));
await p.goto(s.alamat); await p.waitForSelector('.menyala'); await potret(p, '2-kamera');
let i = 3;
for (const [n, t] of Object.entries(ISI)) {
  await p.setInputFiles('#berkas', await png(t, n)); await p.waitForSelector('#lembar[open]'); await potret(p, `${i++}-${n}`);
  await p.click('[aria-label="Tutup"]'); await p.waitForSelector('#lembar[open]', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(350);
}
await p.click('#riwayat'); await potret(p, `${i++}-riwayat`);
await b.close();
const b2 = await chromium.launch({ channel: 'chrome', args: argKamera(await kamera('miring', [{ teks: ISI.link, x: 640, y: 330, sisi: 210, putar: 14 }])) });
const p2 = await (await b2.newContext({ ...opsi, permissions: ['camera'] })).newPage();
p2.setDefaultTimeout(8000); await p2.goto(s.alamat); await p2.waitForSelector('.dapat'); await p2.waitForTimeout(260); await p2.screenshot({ path: join(ke, `${i}-dapat.png`) });
await b2.close();
// Satukan semua potret menjadi satu gambar
const b3 = await chromium.launch({ channel: 'chrome' });
const g = await b3.newPage({ viewport: { width: 6 * (+lebar + 12), height: 400 } });
const berkas = readdirSync(ke).filter((f) => /^\d+-.*\.png$/.test(f)).sort((a, c) => parseInt(a, 10) - parseInt(c, 10));
await g.setContent(`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:12px">${berkas.map((f) => `<img width="${lebar}" src="data:image/png;base64,${readFileSync(join(ke, f)).toString('base64')}">`).join('')}`);
await g.waitForTimeout(300); await g.screenshot({ path: join(ke, 'gabungan.png'), fullPage: true });
await b3.close(); s.tutup();
