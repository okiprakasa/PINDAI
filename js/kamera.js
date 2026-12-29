// Kamera: menyalakan, mematikan, mengambil potongan gambar untuk dibaca, senter, dan perbesaran.
import { baca } from './pembaca.js';

const video = document.getElementById('video');
const kanvas = document.createElement('canvas');
const ctx = kanvas.getContext('2d', { willReadFrequently: true });
let aliran = null, giliran = 0, putaran = 0;

export const menyala = () => !!aliran;
const jalur = () => aliran?.getVideoTracks()[0];

/** Nyalakan kamera belakang. Melempar galat getUserMedia bila tidak bisa; mengembalikan null bila sempat dimatikan sambil menunggu izin. */
export async function nyalakan({ terputus }) {
  matikan();
  const ini = giliran;
  const minta = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: minta });
  if (ini !== giliran) { s.getTracks().forEach((t) => t.stop()); return null; }
  aliran = s;
  const t = jalur();
  t.addEventListener('ended', () => { if (aliran === s) { matikan(); terputus(); } });
  video.srcObject = s;
  await video.play().catch(() => {});
  if (ini !== giliran) return null;
  const bisa = t.getCapabilities?.() || {};
  if (bisa.focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  const hadap = t.getSettings?.().facingMode;
  const zum = bisa.zoom && bisa.zoom.max > 1 ? { min: Math.max(1, bisa.zoom.min), max: Math.min(8, bisa.zoom.max) } : null;
  return { senter: !!bisa.torch, zum: zum && zum.max >= 1.5 ? zum : null, cermin: hadap === 'user' || (!hadap && matchMedia('(pointer: fine)').matches) };
}

export function matikan() {
  giliran++;
  aliran?.getTracks().forEach((t) => t.stop());
  aliran = null;
  video.srcObject = null;
}
export const jeda = (ya) => { if (aliran) { if (ya) video.pause(); else video.play().catch(() => {}); } };
export const senter = (ya) => jalur().applyConstraints({ advanced: [{ torch: ya }] });
export const perbesar = (n) => jalur()?.applyConstraints({ advanced: [{ zoom: n }] });

/** Baca satu gambar kamera. Bergantian: seluruh gambar, lalu bagian tengah pada ketajaman penuh untuk kode yang kecil atau jauh. */
export async function lihat() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!aliran || !vw || video.readyState < 2) return [];
  const tengah = putaran++ % 2 === 1;
  const sisi = Math.min(vw, vh) * 0.62;
  const [sx, sy, sw, sh] = tengah ? [(vw - sisi) / 2, (vh - sisi) / 2, sisi, sisi] : [0, 0, vw, vh];
  const skala = Math.min(1, (tengah ? 900 : 1100) / Math.max(sw, sh));
  kanvas.width = Math.round(sw * skala); kanvas.height = Math.round(sh * skala);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, kanvas.width, kanvas.height);
  const kode = await baca(ctx.getImageData(0, 0, kanvas.width, kanvas.height), { maxNumberOfSymbols: 4, tryDenoise: putaran % 8 >= 6 });
  return kode.map((k) => ({ teks: k.teks, sudut: k.sudut.map(([x, y]) => [x / skala + sx, y / skala + sy]) }));
}

/** Titik di gambar kamera menjadi titik di layar (video memakai object-fit: cover). */
export function keLayar([x, y], cermin) {
  const w = video.clientWidth, h = video.clientHeight;
  const s = Math.max(w / video.videoWidth, h / video.videoHeight);
  const lx = (x - video.videoWidth / 2) * s + w / 2;
  return [cermin ? w - lx : lx, (y - video.videoHeight / 2) * s + h / 2];
}
