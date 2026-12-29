import { ikon } from './ikon.js';

/** Buat elemen. Isi selalu masuk sebagai teks, tidak pernah sebagai HTML, karena isi QR datang dari orang lain. */
export function el(tag, sifat = {}, ...anak) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(sifat)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'onclick') e.addEventListener('click', v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...anak.filter((a) => a !== null && a !== undefined && a !== false && a !== ''));
  return e;
}
export { ikon };

/* ---------- pemberitahuan singkat ---------- */
const kabarEl = document.getElementById('kabar');
let hitung = 0;
export function kabar(teks, { tombol, aksi, lama = tombol ? 6000 : 2600 } = {}) {
  clearTimeout(hitung);
  const lembar = document.querySelector('dialog[open]');
  if (kabarEl.showPopover && kabarEl.matches(':popover-open')) kabarEl.hidePopover();
  (lembar || document.body).append(kabarEl); // di dalam lembar yang terbuka, supaya tombolnya tetap bisa diketuk
  kabarEl.replaceChildren(el('span', {}, teks), tombol ? el('button', { type: 'button', onclick: () => { tutupKabar(); aksi(); } }, tombol) : '');
  kabarEl.showPopover?.();
  hitung = setTimeout(tutupKabar, lama);
}
export function tutupKabar() {
  clearTimeout(hitung);
  if (kabarEl.showPopover && kabarEl.matches(':popover-open')) kabarEl.hidePopover();
  document.body.append(kabarEl);
}

export async function salin(teks) {
  try { await navigator.clipboard.writeText(teks); return true; } catch { /* browser lama: cara di bawah */ }
  const k = el('textarea', { readonly: true, 'aria-hidden': 'true' });
  k.value = teks;
  (document.querySelector('dialog[open]') || document.body).append(k);
  k.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* ditolak */ }
  k.remove();
  return ok;
}
