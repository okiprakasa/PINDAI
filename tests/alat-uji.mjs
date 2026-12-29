// Dipakai bersama: server kecil, pembuat gambar QR, dan video kamera tiruan.
import { createReadStream, existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

export const AKAR = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const SEMENTARA = mkdtempSync(join(tmpdir(), 'pindai-'));
prepareZXingModule({ overrides: { wasmBinary: readFileSync(new URL('./node_modules/zxing-wasm/dist/writer/zxing_writer.wasm', import.meta.url)).buffer } });

const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export async function layani() {
  const s = http.createServer((q, r) => {
    const f = join(AKAR, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(AKAR) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': JENIS[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    createReadStream(f).pipe(r);
  });
  await new Promise((j) => { s.listen(0, '127.0.0.1', j); });
  return { alamat: `http://localhost:${s.address().port}/`, tutup: () => { s.closeAllConnections(); s.close(); } };
}

export async function png(teks, nama, scale = 8) {
  const { image, error } = await writeBarcode(teks, { format: 'QRCode', scale });
  if (error) throw new Error(error);
  const f = join(SEMENTARA, `${nama}.png`);
  writeFileSync(f, Buffer.from(await image.arrayBuffer()));
  return f;
}

/** PDF A4 buatan tangan. halaman: [[{ teks, x, y, sisi, ttd }]] dalam titik (1/72 inci); ttd = QR di dalam kolom tanda tangan elektronik. */
export async function pdf(nama, halaman) {
  const objek = ['<</Type/Catalog/Pages 2 0 R>>', ''], anak = [];
  const tambah = (isi) => objek.push(isi) && objek.length;
  const aliran = (kamus, isi) => tambah(`<<${kamus}/Length ${isi.length}>>stream\n${isi}\nendstream`);
  for (const kode of halaman) {
    let isi = 'BT /F 12 Tf 60 780 Td (Surat keterangan) Tj ET\n';
    const catatan = [];
    for (const { teks, x = 60, y = 60, sisi = 60, ttd } of kode) {
      const { symbol } = await writeBarcode(teks, { format: 'QRCode', scale: 1 });
      const n = symbol.width, u = sisi / n;
      let kotak = '0 g\n';
      for (let b = 0; b < n; b++) for (let k = 0; k < n; k++) if (symbol.data[b * n + k] <= 127) kotak += `${(k * u).toFixed(3)} ${((n - 1 - b) * u).toFixed(3)} ${u.toFixed(3)} ${u.toFixed(3)} re\n`;
      kotak += 'f\n';
      if (ttd) catatan.push(tambah(`<</Type/Annot/Subtype/Widget/FT/Sig/T(ttd)/F 132/Rect[${x} ${y} ${x + sisi} ${y + sisi}]/AP<</N ${aliran(`/Type/XObject/Subtype/Form/BBox[0 0 ${sisi} ${sisi}]`, kotak)} 0 R>>>>`));
      else isi += `q 1 0 0 1 ${x} ${y} cm\n${kotak}Q\n`;
    }
    const c = aliran('', isi);
    anak.push(tambah(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${c} 0 R/Annots[${catatan.map((a) => `${a} 0 R`).join(' ')}]/Resources<</Font<</F<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>`));
  }
  objek[1] = `<</Type/Pages/Count ${anak.length}/Kids[${anak.map((a) => `${a} 0 R`).join(' ')}]>>`;
  let s = '%PDF-1.7\n';
  const letak = objek.map((o, i) => { const l = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return l; });
  const x = s.length;
  s += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n${letak.map((l) => `${String(l).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objek.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  const f = join(SEMENTARA, `${nama}.pdf`);
  writeFileSync(f, s, 'latin1');
  return f;
}

/** Video 1280x720 berisi kode QR, diputar lewat fungsi titik (x, y) kode -> terang. kode: [{ teks, x, y, sisi, putar }] */
export async function kamera(nama, kode) {
  const W = 1280, H = 720, Y = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) Y[y * W + x] = 120 + 30 * Math.sin(x / 90) * Math.cos(y / 70);
  for (const k of kode) {
    const { symbol } = await writeBarcode(k.teks, { format: 'QRCode', scale: 1 });
    const n = symbol.width, tepi = 4, a = ((k.putar || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), j = Math.ceil(k.sisi * 1.2);
    for (let y = -j; y < j; y++) for (let x = -j; x < j; x++) {
      const u = Math.floor(((x * c + y * s) / k.sisi + 0.5) * n), v = Math.floor(((-x * s + y * c) / k.sisi + 0.5) * n);
      const px = Math.round(k.x + x), py = Math.round(k.y + y);
      if (u < -tepi || v < -tepi || u >= n + tepi || v >= n + tepi || px < 0 || py < 0 || px >= W || py >= H) continue;
      const dalam = u >= 0 && v >= 0 && u < n && v < n; // di luar itu tepi putih kertasnya
      Y[py * W + px] = dalam && symbol.data[v * n + u] <= 127 ? 30 : 225;
    }
  }
  const f = join(SEMENTARA, `${nama}.y4m`);
  const bingkai = Buffer.concat([Buffer.from('FRAME\n'), Y, Buffer.alloc((W * H) / 2, 128)]);
  writeFileSync(f, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420mpeg2\n`), bingkai, bingkai]));
  return f;
}
export const argKamera = (f) => ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${f}`];
