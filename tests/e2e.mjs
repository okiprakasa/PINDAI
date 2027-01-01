// Uji di browser sungguhan dengan kamera tiruan: node --test tests/e2e.mjs (butuh Google Chrome; uji WebKit dilewati bila tidak terpasang)
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright-core';
import { AKAR, argKamera, kamera, layani, pdf, png, SEMENTARA } from './alat-uji.mjs';

const LINK = 'https://contoh.id/halaman?a=1';
let s;
before(async () => { s = await layani(); });
after(() => s.tutup());

/** Buka PINDAI di Chrome. kode = isi video kamera tiruan. */
async function buka(t, { kode = [], izin = true, sw = 'block', awal } = {}) {
  const b = await chromium.launch({ channel: 'chrome', args: argKamera(await kamera(t.name.replace(/\W+/g, '-'), kode)) });
  t.after(() => b.close());
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: izin ? ['camera', 'clipboard-read', 'clipboard-write'] : [], serviceWorkers: sw, locale: 'id-ID' });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  const galat = [], luar = [];
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  p.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(s.alamat)) luar.push(r.url()); });
  if (awal) await p.addInitScript(awal);
  await p.goto(s.alamat);
  t.after(() => { assert.deepEqual(galat, [], 'galat di halaman'); assert.deepEqual(luar, [], 'permintaan ke server lain'); });
  return { p, c };
}
const tengah = (teks, lain = {}) => ({ teks, x: 640, y: 330, sisi: 200, ...lain });
const judul = (p) => p.locator('#lembar[open] #judul-lembar').innerText();
const tertutup = (p) => p.waitForFunction(() => !document.getElementById('lembar').open);

const opsi = { concurrency: 4 };
test('kamera', opsi, async (t) => {
  await Promise.all([
    t.test('kode di depan kamera langsung tampil', async (t) => {
      const { p } = await buka(t, { kode: [tengah(LINK)] });
      assert.equal(await judul(p), 'contoh.id');
      const a = p.locator('a.utama');
      assert.equal(await a.getAttribute('href'), LINK); assert.equal(await a.getAttribute('target'), '_blank'); assert.match(await a.getAttribute('rel'), /noopener/);
      await p.click('text=Salin'); await p.waitForSelector('text=Tersalin');
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), LINK);
      // Kode yang sama masih di depan kamera: tidak terbuka sendiri lagi, tetapi bisa dibuka lagi
      await p.goBack(); await tertutup(p); assert.ok(p.url().startsWith(s.alamat), 'tombol Kembali hanya menutup lembar');
      await p.waitForSelector('#ulang:visible'); await p.waitForTimeout(1500);
      assert.equal(await p.locator('#lembar[open]').count(), 0);
      await p.click('#ulang'); assert.equal(await judul(p), 'contoh.id');
      await p.keyboard.press('Escape'); await tertutup(p);
    }),
    t.test('kode miring, kecil, dan terbalik', async (t) => {
      await Promise.all([['miring', { putar: 37 }], ['kecil', { sisi: 70 }], ['terbalik', { putar: 180 }]].map(([n, k]) => t.test(n, async (t) => {
        const { p } = await buka(t, { kode: [tengah(LINK, k)] });
        assert.equal(await judul(p), 'contoh.id');
      })));
    }),
    t.test('dua kode: yang di tengah yang dipilih', async (t) => {
      const { p } = await buka(t, { kode: [tengah('https://tengah.id'), tengah('https://pinggir.id', { x: 1000 })] });
      assert.equal(await judul(p), 'tengah.id');
    }),
    t.test('pertama kali dibuka: minta izin lewat tombol', async (t) => {
      const { p } = await buka(t, { awal: () => { navigator.permissions.query = async () => ({ state: 'prompt' }); } });
      await p.click('text=Mulai memindai'); await p.waitForSelector('.menyala');
      await p.reload(); await p.waitForSelector('.menyala'); // berikutnya langsung menyala
    }),
    t.test('kamera ditolak atau tidak ada: tetap bisa dari galeri', async (t) => {
      const { p } = await buka(t, { awal: () => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; } });
      await p.waitForSelector('text=Kamera belum diizinkan');
      await p.setInputFiles('#berkas', await png('Halo', 'halo')); assert.equal(await judul(p), 'Halo');
      await p.click('[aria-label="Tutup"]'); await tertutup(p); assert.ok(await p.isVisible('text=Coba lagi'));
    }),
    t.test('senter dan perbesaran', async (t) => {
      const { p } = await buka(t, { awal: () => {
        window.diminta = [];
        MediaStreamTrack.prototype.getCapabilities = () => ({ torch: true, zoom: { min: 1, max: 4 } });
        MediaStreamTrack.prototype.applyConstraints = async (k) => { window.diminta.push(k.advanced[0]); };
      } });
      await p.click('#senter'); assert.equal(await p.getAttribute('#senter', 'aria-pressed'), 'true');
      await p.click('#zum'); assert.match(await p.innerText('#zum'), /2×/);
      assert.deepEqual(await p.evaluate(() => window.diminta), [{ torch: true }, { zoom: 2 }]);
    }),
    t.test('selama kamera disiapkan: tombol sudah di tempat dan tidak bergeser', async (t) => {
      const { p } = await buka(t, { awal: () => {
        MediaStreamTrack.prototype.getCapabilities = () => ({ torch: true, zoom: { min: 1, max: 4 } });
        MediaStreamTrack.prototype.applyConstraints = async () => {};
        const asli = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async (k) => { if (localStorage.getItem('pindai-alat')) await new Promise((r) => { window.lanjut = r; }); return asli(k); };
      } });
      const letak = () => p.evaluate(() => [...document.querySelectorAll('.dok button')].map((b) => Math.round(b.getBoundingClientRect().left)));
      await p.waitForSelector('.menyala');
      await p.reload(); await p.waitForFunction(() => window.lanjut);
      assert.equal(await p.innerText('#petunjuk'), 'Menyalakan kamera…');
      assert.ok(await p.locator('.menyiapkan #bidik').count());
      assert.ok(await p.isDisabled('#senter')); assert.ok(await p.isDisabled('#zum'));
      const sebelum = await letak();
      assert.equal(sebelum.length, 5); assert.ok(await p.isVisible('#senter')); assert.ok(await p.isVisible('#zum'));
      if (process.env.POTRET) { await p.waitForTimeout(500); await p.screenshot({ path: process.env.POTRET }); }
      await p.evaluate(() => window.lanjut()); await p.waitForSelector('.menyala');
      assert.deepEqual(await letak(), sebelum);
      assert.ok(await p.isEnabled('#senter')); assert.ok(await p.isEnabled('#zum'));
      assert.equal(await p.innerText('#petunjuk'), 'Arahkan kamera ke kode QR');
    }),
    t.test('kamera mati saat aplikasi disembunyikan', async (t) => {
      const { p } = await buka(t);
      await p.waitForSelector('.menyala');
      const ubah = (v) => p.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
      await ubah('hidden'); assert.equal(await p.evaluate(() => document.getElementById('video').srcObject), null);
      await ubah('visible'); await p.waitForSelector('.menyala');
    }),
  ]);
});

test('hasil dan riwayat', opsi, async (t) => {
  await Promise.all([
    t.test('isi berbahaya tampil sebagai teks', async (t) => {
      const { p } = await buka(t);
      const jahat = '<img src=x onerror="document.title=1">';
      await p.setInputFiles('#berkas', await png(jahat, 'jahat')); assert.equal(await judul(p), jahat); assert.equal(await p.title(), 'PINDAI');
      await p.setInputFiles('#berkas', await png('javascript:alert(1)', 'js')); await p.waitForSelector('text=Isinya perintah untuk browser');
      assert.equal(await p.locator('#lembar a').count(), 0);
    }),
    t.test('HP miring: peringatan link tidak tertutup tombol', async (t) => {
      const { p } = await buka(t);
      await p.setViewportSize({ width: 740, height: 360 });
      await p.setInputFiles('#berkas', await png('http://bit.ly/undangan', 'miring')); await p.waitForSelector('.awas');
      const [awas, tombol] = await p.evaluate(() => [[...document.querySelectorAll('.awas')].pop().getBoundingClientRect().bottom, document.querySelector('.kaki').getBoundingClientRect().top]);
      assert.ok(awas <= tombol, `${awas} <= ${tombol}`);
      assert.ok(await p.evaluate(() => { const i = document.querySelector('.isi'); return i.scrollHeight <= i.clientHeight + 1; }), 'isi tidak terpotong');
    }),
    t.test('riwayat: catat, buka, kembali, hapus, urungkan, tanpa rahasia', async (t) => {
      const { p } = await buka(t);
      for (const [n, isi] of [['a', 'https://satu.id'], ['b', 'WIFI:T:WPA;S:Kafe;P:rahasia123;;'], ['c', 'Dua']]) {
        await p.setInputFiles('#berkas', await png(isi, `r-${n}`)); await p.waitForSelector('#lembar[open]');
        if (n === 'b') { await p.click('[aria-label="Tampilkan kata sandi"]'); assert.ok(await p.isVisible('text=rahasia123')); }
        await p.click('[aria-label="Tutup"]'); await tertutup(p);
      }
      assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('rahasia123'));
      await p.click('#riwayat'); assert.equal(await p.locator('.daftar li').count(), 2);
      await p.click('.daftar .buka >> nth=1'); assert.equal(await judul(p), 'satu.id');
      await p.click('[aria-label="Kembali"]'); await p.waitForSelector('.daftar');
      await p.click('[aria-label="Hapus Dua"]'); assert.equal(await p.locator('.daftar li').count(), 1);
      await p.click('text=Urungkan'); assert.equal(await p.locator('.daftar li').count(), 2);
      await p.click('text=Hapus semua'); await p.waitForSelector('text=Belum ada');
      await p.click('[aria-label="Tutup"]'); await tertutup(p);
    }),
    t.test('kontak diunduh sebagai berkas', async (t) => {
      const { p } = await buka(t);
      await p.setInputFiles('#berkas', await png('MECARD:N:Santoso,Budi;TEL:0812;;', 'kontak'));
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Simpan kontak')]);
      assert.equal(d.suggestedFilename(), 'Budi Santoso.vcf');
    }),
    t.test('gambar tanpa kode, bukan gambar, dan dua kode sekaligus', async (t) => {
      const { p } = await buka(t);
      await p.setInputFiles('#berkas', join(AKAR, 'icons/pindai-192.png'));
      await p.waitForSelector('text=Tidak ada kode QR');
      const rusak = join(SEMENTARA, 'rusak.png'); writeFileSync(rusak, 'bukan gambar');
      await p.setInputFiles('#berkas', rusak); await p.waitForSelector('text=tidak bisa dibuka');
      const [a, b] = await Promise.all([png('https://satu.id', 'g1'), png('https://dua.id', 'g2')]);
      const url = await p.evaluate(async (gambar) => {
        const k = document.createElement('canvas'); k.width = 900; k.height = 420; const x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 420);
        for (const [i, g] of gambar.entries()) { const im = new Image(); im.src = g; await im.decode(); x.drawImage(im, 20 + i * 450, 10, 400, 400); }
        return k.toDataURL();
      }, [a, b].map((f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`));
      const dua = join(SEMENTARA, 'dua.png'); writeFileSync(dua, Buffer.from(url.split(',')[1], 'base64'));
      await p.setInputFiles('#berkas', dua); assert.equal(await judul(p), 'Ada 2 kode QR');
      await p.click('text=dua.id'); assert.equal(await judul(p), 'dua.id');
    }),
  ]);
});

test('dokumen PDF', opsi, async (t) => {
  await Promise.all([
    t.test('QR kecil di halaman 3, kamera tidak menyela', async (t) => {
      const { p } = await buka(t);
      await p.waitForSelector('.menyala');
      const [pilih] = await Promise.all([p.waitForEvent('filechooser'), p.click('#pdf')]);
      await pilih.setFiles(await pdf('kecil', [[], [], [{ teks: LINK, x: 480, y: 40, sisi: 34 }]]));
      assert.equal(await judul(p), 'contoh.id');
      await p.click('[aria-label="Tutup"]'); await tertutup(p);
    }),
    t.test('beberapa kode: nomor halaman, yang sama hanya sekali, tanda tangan elektronik ikut', async (t) => {
      const { p } = await buka(t);
      const sama = { teks: 'https://sama.id' };
      await p.setInputFiles('#berkas-pdf', await pdf('banyak', [[sama], [sama, { teks: 'https://ttd.id', x: 400, ttd: true }]]));
      assert.equal(await judul(p), 'Ada 2 kode QR');
      assert.deepEqual(await p.locator('.daftar small').allInnerTexts(), ['Link web, halaman 1', 'Link web, halaman 2']);
      await p.click('text=ttd.id'); assert.equal(await judul(p), 'ttd.id');
    }),
    t.test('tanpa kode, rusak, terkunci, dan bukan PDF', async (t) => {
      const { p } = await buka(t);
      await p.setInputFiles('#berkas-pdf', await pdf('kosong', [[]])); await p.waitForSelector('text=Tidak ada kode QR di PDF itu');
      const tulis = (n, isi) => { const f = join(SEMENTARA, n); writeFileSync(f, isi, 'latin1'); return f; };
      await p.setInputFiles('#berkas-pdf', tulis('rusak.pdf', 'bukan pdf')); await p.waitForSelector('text=tidak bisa dibuka');
      const kunci = readFileSync(await pdf('kunci', [[]]), 'latin1').replace('/Root 1 0 R', `/Root 1 0 R/ID[<00><00>]/Encrypt<</Filter/Standard/V 2/R 3/Length 128/P -4/O<${'11'.repeat(32)}>/U<${'22'.repeat(32)}>>>`);
      await p.setInputFiles('#berkas-pdf', tulis('kunci.pdf', kunci)); await p.waitForSelector('text=dikunci kata sandi');
      await p.setInputFiles('#berkas-pdf', tulis('surat.docx', 'PK')); await p.waitForSelector('text=Pilih gambar atau PDF');
    }),
    t.test('dokumen panjang: dihentikan, atau ditinggal ke Riwayat', async (t) => {
      const { p } = await buka(t);
      const panjang = await pdf('panjang', [[{ teks: LINK }], ...Array.from({ length: 80 }, () => [])]);
      await p.setInputFiles('#berkas-pdf', panjang); await p.waitForSelector('text=/halaman ([3-9]|[1-8][0-9]) dari 81/');
      await p.click('text=Berhenti'); assert.equal(await judul(p), 'contoh.id');
      await p.click('[aria-label="Tutup"]'); await tertutup(p);
      await p.setInputFiles('#berkas-pdf', panjang); await p.waitForSelector('text=/halaman ([3-9]|[1-8][0-9]) dari 81/');
      await p.click('#riwayat'); assert.equal(await judul(p), 'Riwayat'); await p.waitForTimeout(800); assert.equal(await judul(p), 'Riwayat');
    }),
  ]);
});

test('PWA dan browser lain', opsi, async (t) => {
  await Promise.all([
    t.test('offline dan PDF kiriman aplikasi lain', async (t) => {
      const { p, c } = await buka(t, { sw: 'allow' });
      await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
      await c.setOffline(true); await p.reload(); await p.waitForSelector('.menyala');
      await p.setInputFiles('#berkas', await png('Tanpa internet', 'offline')); assert.equal(await judul(p), 'Tanpa internet');
      await p.click('[aria-label="Tutup"]'); await tertutup(p);
      await p.setInputFiles('#berkas-pdf', await pdf('offline', [[{ teks: 'PDF tanpa internet' }]])); assert.equal(await judul(p), 'PDF tanpa internet');
      await p.click('[aria-label="Tutup"]'); await tertutup(p);
      // Tiru lembar Bagikan Android: formulir POST ke ./terima
      const b64 = readFileSync(await pdf('kiriman', [[{ teks: 'Dari WhatsApp' }]])).toString('base64');
      await p.evaluate((b64) => {
        const f = document.createElement('form'); f.method = 'POST'; f.action = './terima'; f.enctype = 'multipart/form-data';
        const i = document.createElement('input'); i.type = 'file'; i.name = 'gambar';
        const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), (x) => x.charCodeAt(0))], 'a.pdf', { type: 'application/pdf' })); i.files = d.files;
        f.append(i); document.body.append(f); f.submit();
      }, b64);
      await p.waitForURL((u) => u.pathname === '/' && !u.search); assert.equal(await judul(p), 'Dari WhatsApp');
    }),
    t.test('mesin Safari (WebKit): baca dari galeri', async (t) => {
      let b; try { b = await webkit.launch(); } catch { return t.skip('WebKit belum terpasang'); }
      t.after(() => b.close());
      const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage(); p.setDefaultTimeout(8000);
      const galat = []; p.on('pageerror', (e) => galat.push(e.message));
      await p.goto(s.alamat); await p.setInputFiles('#berkas', await png(LINK, 'webkit')); assert.equal(await judul(p), 'contoh.id');
      await p.click('[aria-label="Tutup"]'); await tertutup(p); assert.deepEqual(galat, []);
    }),
  ]);
});
