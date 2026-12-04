// Pure Node.js PNG generator using zlib — ETUD'IA Brand Edition (#111536 + #6929E8 + #8955F5)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function createEtudiaPNG(size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.writeUInt8(8, 8);
  ihdr.writeUInt8(2, 9);
  ihdr.writeUInt8(0, 10);
  ihdr.writeUInt8(0, 11);
  ihdr.writeUInt8(0, 12);

  function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = crc32(Buffer.concat([typeBuf, data]));
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const rowLength = 1 + size * 3;
  const rawData = Buffer.alloc(size * rowLength);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * rowLength;
    rawData[rowOffset] = 0;
    const ny = y / size;

    for (let x = 0; x < size; x++) {
      const pxOffset = rowOffset + 1 + x * 3;
      const nx = x / size;

      // Fond dégradé Bleu nuit #111536 -> Violet #6929E8
      let r = Math.round(17 + (105 - 17) * (nx * 0.45 + ny * 0.55));
      let g = Math.round(21 + (41 - 21) * (nx * 0.45 + ny * 0.55));
      let b = Math.round(54 + (232 - 54) * (nx * 0.45 + ny * 0.55));

      // Cadre central violet lumineux
      const dx = Math.abs(nx - 0.5);
      const dy = Math.abs(ny - 0.5);
      if (dx < 0.34 && dy < 0.34 && (dx < 0.29 || dy < 0.29 || Math.hypot(dx - 0.29, dy - 0.29) < 0.05)) {
        r = Math.round(105 + (137 - 105) * (1 - ny));
        g = Math.round(41 + (85 - 41) * (1 - ny));
        b = Math.round(232 + (245 - 232) * (1 - ny));
      }

      // Losange toque universitaire blanc au centre-haut
      const capY = (ny - 0.36) / 0.12;
      const capX = (nx - 0.50) / 0.24;
      if (Math.abs(capX) + Math.abs(capY) <= 1.0) {
        r = 255; g = 255; b = 255;
      }

      // Base livre ouvert lavande/blanc
      if (ny > 0.55 && ny < 0.72 && Math.abs(nx - 0.5) < 0.21) {
        const wave = 0.57 + 0.04 * (1 - Math.abs(nx - 0.5) / 0.21);
        if (ny > wave && Math.abs(nx - 0.5) > 0.012) {
          r = 237; g = 231; b = 255;
        }
      }

      // Pastille vert validation #18B981 en haut à droite
      if (Math.hypot(nx - 0.73, ny - 0.27) < 0.055) {
        r = 24; g = 185; b = 129;
      }

      rawData[pxOffset] = Math.max(0, Math.min(255, r));
      rawData[pxOffset + 1] = Math.max(0, Math.min(255, g));
      rawData[pxOffset + 2] = Math.max(0, Math.min(255, b));
    }
  }

  const compressedData = zlib.deflateSync(rawData);
  return Buffer.concat([signature, makeChunk('IHDR', ihdr), makeChunk('IDAT', compressedData), makeChunk('IEND', Buffer.alloc(0))]);
}

const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c;
}
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const dir = path.join(__dirname);
fs.writeFileSync(path.join(dir, 'icon-192.png'), createEtudiaPNG(192));
fs.writeFileSync(path.join(dir, 'icon-512.png'), createEtudiaPNG(512));
console.log('Generated ETUD\'IA icon-192.png and icon-512.png successfully!');
