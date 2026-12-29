// Penghubung ke pembaca QR di worker, dan pembacaan dari berkas gambar.
let pekerja = null, nomor = 0;
const tunggu = new Map();

function mulai() {
  if (pekerja) return pekerja;
  const w = new Worker(new URL('./pembaca-worker.js', import.meta.url));
  const gagal = (pesan) => {
    if (pekerja === w) pekerja = null; // percobaan berikutnya memakai worker baru
    w.terminate();
    for (const { tolak } of tunggu.values()) tolak(new Error(pesan));
    tunggu.clear();
  };
  w.onmessage = ({ data }) => {
    if (data.gagal) return gagal(data.gagal);
    const t = tunggu.get(data.id);
    if (!t) return;
    tunggu.delete(data.id);
    if (data.galat) t.tolak(new Error(data.galat)); else t.jadi(data.kode);
  };
  w.onerror = (e) => gagal(e.message || 'Pembaca QR gagal dimuat');
  return (pekerja = w);
}
export const siapkan = () => { mulai(); };

/** Cari kode QR di ImageData. Hasil: [{ teks, sudut: 4 titik dalam piksel gambar }] */
export function baca(gambar, opsi = {}) {
  return new Promise((jadi, tolak) => {
    const id = ++nomor;
    const w = mulai();
    tunggu.set(id, { jadi, tolak });
    w.postMessage({ id, piksel: gambar.data.buffer, lebar: gambar.width, tinggi: gambar.height, opsi }, [gambar.data.buffer]);
  });
}

/** Baca dari foto atau tangkapan layar, dari ukuran sedang lalu lebih besar dan lebih kecil. */
export async function bacaBerkas(berkas) {
  const url = URL.createObjectURL(berkas);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const asli = Math.max(img.naturalWidth, img.naturalHeight);
    if (!asli) throw new Error('Gambar kosong');
    const kanvas = document.createElement('canvas');
    const ctx = kanvas.getContext('2d', { willReadFrequently: true });
    const ukuran = [...new Set([1400, 3000, 700, 380].map((u) => Math.min(u, asli)))];
    for (const u of ukuran) {
      const s = u / asli;
      const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
      const tepi = Math.round(u * 0.04) + 8; // kode yang dipotong pas di tepinya butuh ruang putih agar terbaca
      kanvas.width = w + tepi * 2; kanvas.height = h + tepi * 2;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, kanvas.width, kanvas.height);
      ctx.drawImage(img, tepi, tepi, w, h);
      const kode = await baca(ctx.getImageData(0, 0, kanvas.width, kanvas.height), { tryDenoise: true });
      if (kode.length) return [...new Set(kode.map((k) => k.teks))];
    }
    return [];
  } finally {
    URL.revokeObjectURL(url);
  }
}
