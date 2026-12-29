// Membaca QR di utas terpisah supaya layar kamera tetap lancar. Mesin: ZXing (vendor/zxing).
/* global ZXingWASM */
importScripts('../vendor/zxing/zxing-reader.js');

const siap = ZXingWASM.prepareZXingModule({
  overrides: { locateFile: (f) => new URL(`../vendor/zxing/${f}`, self.location.href).href },
  fireImmediately: true,
});
siap.then(() => postMessage({ siap: true }), (e) => postMessage({ gagal: String(e) }));

onmessage = async ({ data: { id, piksel, lebar, tinggi, opsi } }) => {
  try {
    const gambar = new ImageData(new Uint8ClampedArray(piksel), lebar, tinggi);
    const hasil = await ZXingWASM.readBarcodes(gambar, { formats: ['QRCode'], textMode: 'Plain', tryRotate: false, ...opsi });
    postMessage({ id, kode: hasil.filter((h) => h.isValid && h.text).map(({ text, position: p }) => ({ teks: text, sudut: [p.topLeft, p.topRight, p.bottomRight, p.bottomLeft].map(({ x, y }) => [x, y]) })) });
  } catch (e) {
    postMessage({ id, galat: String(e) });
  }
};
