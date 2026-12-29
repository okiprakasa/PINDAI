// Uji pengenalan isi QR, tanpa browser: node tests/isi.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { crc16, kenali } from '../js/isi.js';

const qris = (isi) => { const s = `${isi}6304`; return s + crc16(s); };
const QRIS = qris('00020101021126370014ID.CO.QRIS.WWW0215ID10200000000015204581253033605802ID5911WARUNG BUDI6007JAKARTA');

test('link web', () => {
  const h = kenali('https://www.kemenkeu.go.id/berita?id=1');
  assert.equal(h.jenis, 'tautan'); assert.equal(h.judul, 'kemenkeu.go.id'); assert.equal(h.sub, '/berita?id=1');
  assert.equal(h.utama.href, 'https://www.kemenkeu.go.id/berita?id=1'); assert.deepEqual(h.peringatan, []);
  assert.equal(kenali('HTTPS://SMARTS.RUN').judul, 'smarts.run');
  assert.equal(kenali('smarts.run/kirim').utama.href, 'https://smarts.run/kirim');
  assert.equal(kenali('www.contoh.co.id').utama.href, 'https://www.contoh.co.id/');
  assert.equal(kenali('URLTO:Contoh:https://contoh.com/a').utama.href, 'https://contoh.com/a');
});
test('link aplikasi dikenali dari domain aslinya saja', () => {
  assert.equal(kenali('https://wa.me/6281234567890?text=Halo%20kak').judul, '+6281234567890');
  assert.equal(kenali('https://wa.me/6281234567890?text=Halo%20kak').rincian[0].nilai, 'Halo kak');
  assert.equal(kenali('https://wa.me/qr/ABC').utama.teks, 'Buka WhatsApp');
  assert.equal(kenali('https://maps.app.goo.gl/x').utama.teks, 'Buka Google Maps');
  assert.equal(kenali('https://www.google.co.id/maps/place/x').utama.teks, 'Buka Google Maps');
  for (const palsu of ['https://wa.me.contoh.com/628', 'https://instagram.com.login.xyz', 'https://notyoutube.com']) assert.equal(kenali(palsu).jenis, 'tautan', palsu);
});
test('skema aplikasi', () => {
  assert.equal(kenali('gojek://gopay/x').utama.teks, 'Buka Gojek');
  assert.equal(kenali('aplikasiku://masuk?id=1').utama.href, 'aplikasiku://masuk?id=1');
  assert.equal(kenali('intent://x#Intent;scheme=grab;package=com.grab;end').judul, 'Grab');
  assert.equal(kenali('intent://x#Intent;scheme=javascript;end').jenis, 'teks');
});
test('perintah browser tidak pernah bisa dibuka', () => {
  for (const s of ['javascript:alert(1)', 'JavaScript://x%0aalert(1)', ' javascript:alert(1)', 'data:text/html,<script>1</script>', 'file:///etc/passwd', 'vbscript:x', 'blob:https://a.b/1']) {
    const h = kenali(s);
    assert.equal(h.jenis, 'teks', s); assert.ok(!h.utama.href, s); assert.equal(h.peringatan.length, 1, s);
  }
  const k = kenali('BEGIN:VCARD\nFN:A\nURL:javascript:alert(1)\nEND:VCARD');
  assert.ok(!k.rincian[0].href);
});
test('peringatan link', () => {
  const ada = (s, kata) => assert.ok(kenali(s).peringatan.some((p) => p.includes(kata)), `${s}: ${kata}`);
  ada('http://contoh.com', 'tidak terenkripsi'); ada('https://bit.ly/abc', 'link pendek'); ada('https://s.id/abc', 'link pendek');
  ada('https://bankbca.com@jahat.xyz/', 'jahat.xyz'); ada('https://192.168.1.1/', 'berupa angka'); ada('https://contoh.com/undangan.apk', 'Play Store');
  ada('https://аррӏе.com/', 'huruf khusus');
});
test('teks biasa bukan link', () => {
  for (const s of ['Catatan: beli susu', 'Halo dunia', 'INV-2026.001', 'Ruang 3.14', '1:2', 'nota.pdf', 'https://ada spasi.com']) assert.equal(kenali(s).jenis, 'teks', s);
  assert.equal(kenali('baris 1\nbaris 2').judul, 'baris 1\nbaris 2'); assert.equal(kenali('').utama, null);
});
test('link di dalam teks', () => {
  const h = kenali('Info lengkap di https://contoh.com/a, atau http://b.id.');
  assert.equal(h.jenis, 'teks'); assert.deepEqual(h.rincian.map((r) => r.href), ['https://contoh.com/a', 'http://b.id/']); assert.equal(h.peringatan.length, 1);
});
test('telepon, SMS, email, lokasi', () => {
  assert.equal(kenali('tel:+62 812-3456').utama.href, 'tel:+628123456');
  assert.equal(kenali('081234567890').jenis, 'telepon');
  assert.equal(kenali('SMSTO:+62812:Halo: apa kabar').rincian[0].nilai, 'Halo: apa kabar');
  assert.equal(kenali('sms:0812?body=Hai%20ya').rincian[0].nilai, 'Hai ya');
  const e = kenali('mailto:a+b@contoh.id?subject=Tanya%20harga&body=C%2B%2B');
  assert.equal(e.judul, 'a+b@contoh.id'); assert.equal(e.rincian[0].nilai, 'Tanya harga'); assert.equal(e.rincian[1].nilai, 'C++');
  assert.equal(kenali('MATMSG:TO:a@b.id;SUB:Hai;BODY:Isi;;').rincian.length, 2);
  assert.equal(kenali('budi@contoh.co.id').jenis, 'surel');
  assert.equal(kenali('geo:-6.175,106.827').salin, '-6.175,106.827');
  assert.equal(kenali('geo:0,0?q=Monas').judul, 'Monas'); assert.equal(kenali('geo:200,1').jenis, 'teks');
});
test('Wi-Fi: karakter khusus dan rahasia', () => {
  const h = kenali('WIFI:T:WPA;S:Kopi\\;Senja;P:a\\:b\\\\c\\,d;H:false;;');
  assert.equal(h.judul, 'Kopi;Senja'); assert.equal(h.utama.nilai, 'a:b\\c,d'); assert.equal(h.simpan, false);
  assert.equal(kenali('WIFI:P:x:y;S:A;T:WPA;;').utama.nilai, 'x:y');
  assert.equal(kenali('WIFI:T:nopass;S:Tamu;;').simpan, true);
  assert.equal(kenali('otpauth://totp/Contoh:budi@a.id?secret=ABC&issuer=Contoh').simpan, false);
});
test('kontak', () => {
  const v = kenali('BEGIN:VCARD\r\nVERSION:3.0\r\nN:Santoso;Budi;;;\r\nFN:Budi Santoso\r\nORG:PT Maju\\, Tbk;Gudang\r\nitem1.TEL;TYPE=CELL:+62 812 3\r\nEMAIL:budi@\r\n maju.id\r\nADR;TYPE=WORK:;;Jl. Raya 1;Jakarta;;10110;ID\r\nEND:VCARD');
  assert.equal(v.judul, 'Budi Santoso'); assert.equal(v.sub, 'PT Maju, Tbk, Gudang');
  assert.deepEqual(v.rincian.map((r) => r.nilai), ['+62 812 3', 'budi@maju.id', 'Jl. Raya 1, Jakarta, 10110, ID']);
  assert.equal(kenali('BEGIN:VCARD\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;Ren=C3=A9;;;\nEND:VCARD').judul, 'René');
  const m = kenali('MECARD:N:Santoso,Budi;TEL:0812;EMAIL:b@c.id;;');
  assert.equal(m.judul, 'Budi Santoso'); assert.match(m.utama.nilai, /FN:Budi Santoso\r\nTEL:0812/); assert.equal(m.utama.namaBerkas, 'Budi Santoso.vcf');
});
test('acara', () => {
  const a = kenali('BEGIN:VEVENT\nSUMMARY:Rapat\nDTSTART:20261229T090000\nDTEND:20261229T100000\nLOCATION:Aula\nEND:VEVENT');
  assert.equal(a.judul, 'Rapat'); assert.match(a.rincian[0].nilai, /Selasa, 29 Desember 2026 pukul 09\.00/);
  assert.match(a.utama.nilai, /^BEGIN:VCALENDAR\r\n[\s\S]*UID:[\s\S]*END:VCALENDAR\r\n$/);
});
test('QRIS', () => {
  assert.equal(crc16('123456789'), '29B1'); // nilai baku CRC-16/CCITT-FALSE
  const h = kenali(QRIS);
  assert.equal(h.label, 'Pembayaran QRIS'); assert.equal(h.judul, 'WARUNG BUDI'); assert.equal(h.sub, 'JAKARTA'); assert.equal(h.rincian[0].nilai, 'ID1020000000001');
  assert.deepEqual(h.peringatan, []);
  assert.match(kenali(QRIS.replace('BUDI', 'ANDI')).peringatan[0], /Jangan dipakai membayar/);
  assert.equal(kenali(qris('00020101021252045812530336054051500058' + '02ID5904TOKO6004KOTA')).rincian[0].nilai, 'Rp15.000');
  assert.equal(kenali('000201 bukan qris').jenis, 'teks');
});
