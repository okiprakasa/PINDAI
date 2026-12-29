// Membuat ulang ikon PNG dari icons/*.svg: node tests/gambar.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const di = (f) => fileURLToPath(new URL(`../icons/${f}`, import.meta.url));
const b = await chromium.launch({ channel: 'chrome' });
for (const [asal, ke, u] of [['logo.svg', 'pindai-192.png', 192], ['logo.svg', 'pindai-512.png', 512], ['icon.svg', 'pindai-maskable-512.png', 512], ['icon.svg', 'apple-touch-icon.png', 180]]) {
  const p = await b.newPage({ viewport: { width: u, height: u } });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${u}px;height:${u}px}</style>${readFileSync(di(asal), 'utf8')}`);
  await p.screenshot({ path: di(ke), omitBackground: true });
  await p.close();
}
await b.close();
