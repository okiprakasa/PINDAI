// Membaca QR dari PDF, halaman demi halaman, seluruhnya di perangkat ini. Mesin: PDF.js (vendor/pdfjs), baru dimuat saat dibutuhkan.
import { baca } from './pembaca.js';

const di = (f) => new URL(`../vendor/pdfjs/${f}`, import.meta.url).href;
const SISI = 3000; // piksel sisi panjang halaman, supaya QR kecil di kertas A4 tetap tajam

/** PDF dikenali dari isinya juga, karena sebagian aplikasi tidak menyebut jenis berkasnya. */
export async function adalahPdf(berkas) {
  if (berkas.type === 'application/pdf') return true;
  return (await berkas.slice(0, 1024).text().catch(() => '')).includes('%PDF-');
}

/** Hasil: [{ teks, hal }], tiap kode sekali saja. maju(hal, jumlah) dipanggil di awal tiap halaman; mengembalikan false berarti berhenti. */
export async function bacaPdf(berkas, maju) {
  const pdfjs = await import(di('pdf.js'));
  pdfjs.GlobalWorkerOptions.workerSrc = di('pdf.worker.js');
  // Huruf digambar sebagai garis: tidak perlu memasang font dari dokumen orang lain ke halaman ini
  const tugas = pdfjs.getDocument({ data: await berkas.arrayBuffer(), wasmUrl: di('wasm/'), disableFontFace: true, verbosity: 0 });
  const temuan = new Map();
  let rusak = 0;
  try {
    const pdf = await tugas.promise;
    const kanvas = document.createElement('canvas');
    const ctx = kanvas.getContext('2d', { willReadFrequently: true });
    for (let hal = 1; hal <= pdf.numPages; hal++) {
      if (maju(hal, pdf.numPages) === false) break;
      try {
        const lembar = await pdf.getPage(hal);
        const asli = lembar.getViewport({ scale: 1 });
        const viewport = lembar.getViewport({ scale: SISI / Math.max(asli.width, asli.height) });
        kanvas.width = Math.ceil(viewport.width); kanvas.height = Math.ceil(viewport.height);
        await lembar.render({ canvas: kanvas, canvasContext: ctx, viewport }).promise;
        lembar.cleanup();
      } catch { rusak++; continue; } // satu halaman rusak tidak menghentikan halaman lain
      const kode = await baca(ctx.getImageData(0, 0, kanvas.width, kanvas.height), { tryDenoise: true });
      for (const { teks } of kode) if (!temuan.has(teks)) temuan.set(teks, hal);
    }
    if (rusak === pdf.numPages) throw new Error('Semua halaman gagal dibuka');
    kanvas.width = kanvas.height = 0; // lepaskan memori, penting di iPhone
  } finally {
    tugas.destroy().catch(() => {});
  }
  return [...temuan].map(([teks, hal]) => ({ teks, hal }));
}
