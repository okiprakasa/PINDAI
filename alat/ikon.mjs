// Membuat ulang js/ikon.js dari paket lucide-static: node alat/ikon.mjs <folder lucide-static/icons>
import { readFileSync, writeFileSync } from 'node:fs';
const NAMA = `app-window arrow-left arrow-up-right calendar camera camera-off check chevron-right clock copy download file-text flashlight flashlight-off globe history
image key-round link map-pin message-circle message-square-text eye eye-off mail music phone qr-code scan-line share share-2 shopping-bag smartphone square-plus trash-2
triangle-alert type user-round video wallet wifi x`.split(/\s+/);
const isi = NAMA.map((n) => {
  const svg = readFileSync(`${process.argv[2]}/${n}.svg`, 'utf8').replace(/<!--.*?-->/gs, '');
  const badan = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>');
  return `  '${n}': '${badan}',`;
}).join('\n');
writeFileSync('js/ikon.js', `// Dibuat oleh alat/ikon.mjs, jangan diubah dengan tangan. Ikon Lucide (https://lucide.dev), lisensi ISC.
const IKON = {
${isi}
};

export function ikon(nama) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ic');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = IKON[nama] || IKON['qr-code'];
  return s;
}
`);
