'use strict';
// Encoders for the font list preview sheets (format of web-apps ComboBoxFonts.js, see docs/EXPERIMENTS.md 33):
//   .png.bin  12-byte big-endian header (width, rowHeight, rowCount), then the alpha of all rows top to bottom:
//             a byte 1..255 = one pixel of that alpha, 0 followed by n (1..255) = n fully transparent pixels
//   .png      RGBA, black text, same alpha (only used when the editor is told not to use the .bin)
const zlib = require('zlib');

function encodeBin(width, rowHeight, count, alpha) {
  const head = Buffer.alloc(12);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(rowHeight, 4); head.writeUInt32BE(count, 8);
  const body = Buffer.alloc(alpha.length * 2); // worst case 2 bytes per pixel
  let o = 0;
  for (let i = 0; i < alpha.length;) {
    const v = alpha[i];
    if (v !== 0) { body[o++] = v; i++; continue; }
    let n = 1;
    while (i + n < alpha.length && alpha[i + n] === 0 && n < 255) n++;
    body[o++] = 0; body[o++] = n; i += n;
  }
  return Buffer.concat([head, body.subarray(0, o)]);
}

// inverse of encodeBin (what the editor's loader does, for tests): -> {width, rowHeight, count, alpha}
function decodeBin(buf) {
  const width = buf.readUInt32BE(0), rowHeight = buf.readUInt32BE(4), count = buf.readUInt32BE(8);
  const alpha = new Uint8Array(width * rowHeight * count);
  let o = 0;
  for (let i = 12; i < buf.length;) {
    const v = buf[i++];
    if (v === 0) o += buf[i++]; else alpha[o++] = v;
  }
  return { width, rowHeight, count, alpha };
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}

function encodePng(width, height, alpha) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height); // filter byte 0 per row, pixels RGBA = 0,0,0,alpha
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw[y * stride + 1 + x * 4 + 3] = alpha[y * width + x];
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { encodeBin, decodeBin, encodePng };
