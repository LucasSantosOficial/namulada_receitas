/**
 * Gera ícones PNG válidos de cor sólida (placeholder da marca) sem dependências.
 * Usado só uma vez para criar os assets/ícones do PWA e do app. Cor: primaryVivid.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function makePng(size, [r, g, b]) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLen = size * 3;
  const raw = Buffer.alloc((rowLen + 1) * size);
  for (let y = 0; y < size; y++) {
    const off = y * (rowLen + 1);
    raw[off] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const p = off + 1 + x * 3;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const brand = [0xe8, 0x59, 0x0c]; // primaryVivid #E8590C
const assets = path.join(__dirname, '..', 'assets');
const pub = path.join(__dirname, '..', 'public');
fs.mkdirSync(assets, { recursive: true });
fs.mkdirSync(pub, { recursive: true });

// Ícones do app/Expo
fs.writeFileSync(path.join(assets, 'icon.png'), makePng(1024, brand));
fs.writeFileSync(path.join(assets, 'adaptive-icon.png'), makePng(1024, brand));
fs.writeFileSync(path.join(assets, 'splash-icon.png'), makePng(512, brand));
fs.writeFileSync(path.join(assets, 'favicon.png'), makePng(48, brand));

// Ícones do PWA (referenciados no manifest e nas meta tags do iOS)
fs.writeFileSync(path.join(pub, 'icon-192.png'), makePng(192, brand));
fs.writeFileSync(path.join(pub, 'icon-512.png'), makePng(512, brand));
fs.writeFileSync(path.join(pub, 'apple-touch-icon.png'), makePng(180, brand));

console.log('Ícones gerados em assets/ e public/');
