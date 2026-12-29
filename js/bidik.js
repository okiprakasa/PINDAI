// Bingkai bidik: empat siku yang diam di tengah layar, lalu melompat memeluk kode begitu terbaca.
const svg = document.getElementById('bidik'), redup = document.getElementById('redup'), siku = document.getElementById('siku');
const tenang = matchMedia('(prefers-reduced-motion: reduce)');
let kini = null, gerak = 0, terkunci = false;

function diam() {
  const w = innerWidth, h = innerHeight;
  const miring = w > h && h < 560;
  const s = Math.min(w * 0.7, h * (miring ? 0.62 : 0.44), 340) / 2;
  const x = miring ? (w - 128) / 2 : w / 2, y = miring ? h / 2 : h * 0.45;
  return [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]];
}

const menuju = (a, b, d) => { const p = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + ((b[0] - a[0]) * d) / p, a[1] + ((b[1] - a[1]) * d) / p]; };
const t = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

function gambar(q) {
  kini = q;
  const sisi = Math.min(...q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1])));
  const r = Math.min(30, sisi * 0.16), lengan = Math.min(58, sisi * 0.3);
  let penuh = '', garis = '';
  q.forEach((p, i) => {
    const a = q[(i + 3) % 4], b = q[(i + 1) % 4];
    penuh += `${i ? 'L' : 'M'}${t(menuju(p, a, r))}Q${t(p)} ${t(menuju(p, b, r))}`;
    garis += `M${t(menuju(p, a, lengan))}L${t(menuju(p, a, r))}Q${t(p)} ${t(menuju(p, b, r))}L${t(menuju(p, b, lengan))}`;
  });
  redup.setAttribute('d', `M0 0H${innerWidth}V${innerHeight}H0Z${penuh}Z`);
  siku.setAttribute('d', garis);
}

function geser(tujuan, lama) {
  cancelAnimationFrame(gerak);
  if (tenang.matches || !kini) { gambar(tujuan); return Promise.resolve(); }
  const asal = kini, mulai = performance.now();
  return new Promise((selesai) => {
    const langkah = (w) => {
      const n = Math.min(1, Math.max(0, (w - mulai) / lama)), e = 1 - (1 - n) ** 3;
      gambar(asal.map((p, i) => [p[0] + (tujuan[i][0] - p[0]) * e, p[1] + (tujuan[i][1] - p[1]) * e]));
      if (n < 1) gerak = requestAnimationFrame(langkah); else selesai();
    };
    gerak = requestAnimationFrame(langkah);
    setTimeout(selesai, lama + 150); // rAF berhenti di tab yang tersembunyi
  });
}

/** Peluk kode di empat titik layar, dengan sedikit jarak. */
export function peluk(sudut) {
  terkunci = true;
  svg.parentElement.classList.add('dapat');
  // Urutkan searah jarum jam dari kiri atas supaya bingkai tidak berputar saat kodenya terbalik
  const cx = sudut.reduce((n, p) => n + p[0], 0) / 4, cy = sudut.reduce((n, p) => n + p[1], 0) / 4;
  const urut = [...sudut].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const awal = urut.reduce((m, p, i) => (p[0] + p[1] < urut[m][0] + urut[m][1] ? i : m), 0);
  const q = [0, 1, 2, 3].map((i) => urut[(awal + i) % 4]).map((p) => { const d = Math.hypot(p[0] - cx, p[1] - cy) || 1; return [p[0] + ((p[0] - cx) / d) * 16, p[1] + ((p[1] - cy) / d) * 16]; });
  return geser(q, 220);
}
export function lepaskan() {
  terkunci = false;
  svg.parentElement.classList.remove('dapat');
  return geser(diam(), 260);
}
addEventListener('resize', () => { if (!terkunci) { cancelAnimationFrame(gerak); gambar(diam()); } });
gambar(diam());
