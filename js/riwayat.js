// Riwayat pindaian, hanya di perangkat ini (localStorage).
const KUNCI = 'pindai-riwayat', BATAS = 200;

export function semua() {
  try {
    const d = JSON.parse(localStorage.getItem(KUNCI));
    return Array.isArray(d) ? d.filter((r) => typeof r?.t === 'string' && Number.isFinite(r.w)) : [];
  } catch { return []; }
}
export function tulis(d) {
  try { localStorage.setItem(KUNCI, JSON.stringify(d.slice(0, BATAS))); } catch { /* penyimpanan penuh atau diblokir: pindaian tetap jalan */ }
}
/** Kode yang sama naik ke atas, tidak dicatat dua kali. */
export const catat = (teks) => tulis([{ t: teks, w: Date.now() }, ...semua().filter((r) => r.t !== teks)]);
export const hapus = (teks) => tulis(semua().filter((r) => r.t !== teks));

export function kapan(w, kini = new Date()) {
  const d = new Date(w);
  const jam = `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  const awal = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const hari = Math.round((awal(kini) - awal(d)) / 864e5);
  if (hari === 0) return `Hari ini ${jam}`;
  if (hari === 1) return `Kemarin ${jam}`;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: d.getFullYear() === kini.getFullYear() ? undefined : 'numeric' });
}
