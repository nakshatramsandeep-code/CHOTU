// Draws the app icons (a white microphone on the Chotu green) into public/icons. Run: node scripts/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const SS = 4; // supersampling per axis

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const TOP = [0x2d, 0xe0, 0xaa];
const BOTTOM = [0x0f, 0x9c, 0x74];

const dSeg = (px, py, ax, ay, bx, by) => {
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
};

// Microphone in a 100x100 box, white where it returns true.
function micHit(x, y) {
  if (dSeg(x, y, 50, 30, 50, 47) <= 12) return true; // capsule
  const r = Math.hypot(x - 50, y - 47);
  if (y >= 47 && Math.abs(r - 23) <= 2.8) return true; // cradle
  if (x >= 47.4 && x <= 52.6 && y >= 69 && y <= 81) return true; // stem
  if (dSeg(x, y, 41, 82, 59, 82) <= 3) return true; // base
  return false;
}

function render(size, { rounded, glyph }) {
  const rgba = Buffer.alloc(size * size * 4);
  const radius = size * 0.22;
  const inShape = (x, y) => {
    if (!rounded) return true;
    const cx = Math.min(Math.max(x, radius), size - radius);
    const cy = Math.min(Math.max(y, radius), size - radius);
    return Math.hypot(x - cx, y - cy) <= radius;
  };
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let cover = 0, white = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = px + (sx + 0.5) / SS, y = py + (sy + 0.5) / SS;
          if (!inShape(x, y)) continue;
          cover++;
          // glyph box: centred, `glyph` of the icon wide
          const u = ((x / size - 0.5) / glyph + 0.5) * 100;
          const v = ((y / size - 0.5) / glyph + 0.5) * 100;
          if (u >= 0 && u <= 100 && v >= 0 && v <= 100 && micHit(u, v)) white++;
        }
      }
      const total = SS * SS;
      const bg = mix(TOP, BOTTOM, py / size);
      const k = cover ? white / cover : 0;
      const col = mix(bg, [255, 255, 255], k);
      const i = (py * size + px) * 4;
      rgba[i] = col[0]; rgba[i + 1] = col[1]; rgba[i + 2] = col[2];
      rgba[i + 3] = Math.round((cover / total) * 255);
    }
  }
  return rgba;
}

function png(size, rgba) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(OUT, { recursive: true });
const jobs = [
  ['icon-192.png', 192, { rounded: true, glyph: 0.62 }],
  ['icon-512.png', 512, { rounded: true, glyph: 0.62 }],
  ['icon-maskable-512.png', 512, { rounded: false, glyph: 0.5 }], // full bleed, glyph inside the 80% safe zone
  ['apple-touch-icon.png', 180, { rounded: false, glyph: 0.6 }],
];
for (const [name, size, opts] of jobs) {
  fs.writeFileSync(path.join(OUT, name), png(size, render(size, opts)));
  console.log('wrote', name);
}
