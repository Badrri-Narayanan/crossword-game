#!/usr/bin/env node
/*
 * Draws the app icons as PNGs with no dependencies (raw pixels + zlib).
 * Run: node scripts/generate-icons.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'icons');

// 3x3 crossword motif: W = white square, B = block, Y = highlighted square.
const PATTERN = ['YWW', 'WBW', 'WWW'];
const COLORS = {
  bgTop: [59, 130, 246],
  bgBottom: [29, 78, 216],
  W: [255, 255, 255],
  B: [15, 23, 42],
  Y: [253, 224, 71]
};

function insideRoundRect(px, py, x, y, w, h, r) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

/** fullBleed: square background (maskable / Apple). scale: how much of the icon the grid fills. */
function draw(size, { fullBleed, scale }) {
  const px = Buffer.alloc(size * size * 4);
  const SS = 4; // supersampling per axis
  const bgRadius = fullBleed ? 0 : size * 0.22;
  const gridSize = size * scale;
  const gap = gridSize * 0.06;
  const cell = (gridSize - gap * 2) / 3;
  const origin = (size - gridSize) / 2;
  const cellRadius = cell * 0.16;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const fx = x + (sx + 0.5) / SS;
          const fy = y + (sy + 0.5) / SS;
          if (!insideRoundRect(fx, fy, 0, 0, size, size, bgRadius)) continue;
          const t = fy / size;
          let color = COLORS.bgTop.map((c, i) => c + (COLORS.bgBottom[i] - c) * t);
          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
              const cx = origin + col * (cell + gap);
              const cy = origin + row * (cell + gap);
              if (insideRoundRect(fx, fy, cx, cy, cell, cell, cellRadius)) color = COLORS[PATTERN[row][col]];
            }
          }
          r += color[0];
          g += color[1];
          b += color[2];
          a += 255;
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      const coverage = a / n / 255;
      px[o] = coverage ? Math.round(r / (n * coverage)) : 0;
      px[o + 1] = coverage ? Math.round(g / (n * coverage)) : 0;
      px[o + 2] = coverage ? Math.round(b / (n * coverage)) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, size, px);
}

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const ICONS = [
  ['icon-192.png', 192, { fullBleed: false, scale: 0.66 }],
  ['icon-512.png', 512, { fullBleed: false, scale: 0.66 }],
  ['icon-maskable-512.png', 512, { fullBleed: true, scale: 0.5 }],
  ['apple-touch-icon.png', 180, { fullBleed: true, scale: 0.62 }]
];

fs.mkdirSync(OUT, { recursive: true });
ICONS.forEach(([name, size, opts]) => {
  fs.writeFileSync(path.join(OUT, name), draw(size, opts));
  console.log(`wrote icons/${name}`);
});
