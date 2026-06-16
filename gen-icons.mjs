// Pure-JS PNG icon generator (no deps). Draws an app-like "card stack" mark.
import zlib from "node:zlib";
import { writeFileSync } from "node:fs";

function makePNG(size) {
  const W = size, H = size;
  const buf = Buffer.alloc(W * H * 4);

  const rr = size * 0.22; // outer rounded-corner radius
  function inRounded(x, y, x0, y0, x1, y1, r) {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r);
    const cy = Math.min(Math.max(y, y0 + r), y1 - r);
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = 0, g = 0, b = 0, a = 0;

      // Background: indigo -> violet vertical gradient, rounded square
      if (inRounded(x, y, 0, 0, W - 1, H - 1, rr)) {
        const t = y / H;
        r = Math.round(79 + (124 - 79) * t);   // 4f -> 7c
        g = Math.round(70 + (58 - 70) * t);     // 46 -> 3a
        b = Math.round(229 + (200 - 229) * t);  // e5 -> c8
        a = 255;
      }

      // Back card (offset, slightly transparent white)
      const bx0 = W * 0.30, by0 = H * 0.26, bx1 = W * 0.74, by1 = H * 0.70;
      if (inRounded(x, y, bx0, by0, bx1, by1, size * 0.05)) {
        r = 255; g = 255; b = 255; a = 150;
      }
      // Front card (white)
      const fx0 = W * 0.24, fy0 = H * 0.32, fx1 = W * 0.68, fy1 = H * 0.76;
      if (inRounded(x, y, fx0, fy0, fx1, fy1, size * 0.05)) {
        r = 255; g = 255; b = 255; a = 255;
      }
      // "Q" lines on the front card (indigo bars)
      const lineX0 = W * 0.30, lineX1 = W * 0.62;
      const lh = size * 0.035;
      for (let li = 0; li < 3; li++) {
        const ly = H * (0.42 + li * 0.10);
        const lx1 = li === 2 ? W * 0.52 : lineX1;
        if (x >= lineX0 && x <= lx1 && y >= ly && y <= ly + lh) {
          r = 99; g = 102; b = 241; a = 255;
        }
      }

      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
    }
  }

  // Encode PNG (RGBA, 8-bit) with filter byte 0 per scanline
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0;
    buf.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0, 0);
    return Buffer.concat([len, t, data, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

writeFileSync(new URL("./icon-512.png", import.meta.url), makePNG(512));
writeFileSync(new URL("./icon-192.png", import.meta.url), makePNG(192));
writeFileSync(new URL("./apple-touch-icon.png", import.meta.url), makePNG(180));
console.log("icons written: 512, 192, 180");
