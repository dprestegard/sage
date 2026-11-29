// The VGA layer: one 768x480 indexed framebuffer and a 16-entry palette picked as if
// from VGA's 18-bit DAC (6 bits per channel). Everything here draws palette indices, so
// only these 16 colors can reach this layer. Index 255 is "no pixel": the analog scope
// shows through. Safe to import without a DOM; only createPresenter() touches a canvas.

import { FONT8, FONT16 } from './font.js';

export const W = 768;
export const H = 480;
export const CLEAR = 255;

// 6-bit DAC values, as a VGA programmer would have typed them in.
const DAC = [
  [0, 0, 0],      // 0  BLACK
  [2, 4, 10],     // 1  NAVY     console background
  [8, 12, 20],    // 2  STEEL    raised panels, frames
  [18, 23, 32],   // 3  SLATE    bezels, dim chrome
  [34, 38, 44],   // 4  GRAY     secondary text
  [56, 58, 60],   // 5  WHITE    primary text
  [63, 42, 6],    // 6  AMBER    alerts, own weapons, headings
  [30, 17, 4],    // 7  BROWN    dim amber, wood, hair
  [56, 8, 6],     // 8  RED      critical
  [52, 38, 28],   // 9  SKIN     portraits
  [46, 52, 16],   // 10 P7       tag text, matches the scope's phosphor
  [18, 22, 6],    // 11 OLIVE    dim green, uniforms
  [16, 44, 54],   // 12 CYAN     friendly, info
  [52, 56, 63],   // 13 ICE      bright highlight
  [54, 50, 38],   // 14 PAPER    teletype paper, cards
  [26, 3, 3],     // 15 MAROON   blink backgrounds
];

export const PALETTE = DAC.map(([r, g, b]) => [r, g, b].map((v) => Math.round((v * 255) / 63)));
export const PALETTE_HEX = PALETTE.map((c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''));

export const C = {
  BLACK: 0, NAVY: 1, STEEL: 2, SLATE: 3, GRAY: 4, WHITE: 5, AMBER: 6, BROWN: 7, RED: 8,
  SKIN: 9, P7: 10, OLIVE: 11, CYAN: 12, ICE: 13, PAPER: 14, MAROON: 15,
};

export const fb = new Uint8Array(W * H);

export function clear(c = CLEAR) {
  fb.fill(c);
}

export function pset(x, y, c) {
  x |= 0;
  y |= 0;
  if (x >= 0 && y >= 0 && x < W && y < H) fb[y * W + x] = c;
}

export function rect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  if (x1 <= x0) return;
  for (let yy = y0; yy < y1; yy++) fb.fill(c, yy * W + x0, yy * W + x1);
}

export function frame(x, y, w, h, c) {
  rect(x, y, w, 1, c);
  rect(x, y + h - 1, w, 1, c);
  rect(x, y, 1, h, c);
  rect(x + w - 1, y, 1, h, c);
}

// A raised VGA-style panel: light top-left edge, dark bottom-right edge.
export function bevel(x, y, w, h, face = C.STEEL, hi = C.SLATE, lo = C.BLACK) {
  rect(x, y, w, h, face);
  rect(x, y, w, 1, hi);
  rect(x, y, 1, h, hi);
  rect(x, y + h - 1, w, 1, lo);
  rect(x + w - 1, y, 1, h, lo);
}

// A sunken well (for nixies, screens, gauges).
export function well(x, y, w, h, face = C.BLACK) {
  rect(x, y, w, h, face);
  rect(x - 1, y - 1, w + 2, 1, C.BLACK);
  rect(x - 1, y - 1, 1, h + 2, C.BLACK);
  rect(x - 1, y + h, w + 2, 1, C.SLATE);
  rect(x + w, y - 1, 1, h + 2, C.SLATE);
}

// Bresenham line. dash > 0 draws `dash` pixels on, `dash` off.
export function line(x0, y0, x1, y1, c, dash = 0) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let n = 0;
  for (let guard = 0; guard < 4000; guard++) {
    if (!dash || (n % (dash * 2)) < dash) pset(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    n++;
  }
}

// Fill everything except a disc (used to cut the round scope out of the console).
export function fillOutsideCircle(x, y, w, h, cx, cy, r, c) {
  const r2 = r * r;
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
    const dy = yy + 0.5 - cy;
    const span = dy * dy < r2 ? Math.sqrt(r2 - dy * dy) : -1;
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
      const dx = xx + 0.5 - cx;
      if (span < 0 || Math.abs(dx) > span) fb[yy * W + xx] = c;
    }
  }
}

// ---------------------------------------------------------------- text

export const textWidth = (s, big = false) => String(s).length * 8;

export function drawText(s, x, y, c, big = false, shadow = -1) {
  const font = big ? FONT16 : FONT8;
  s = String(s).toUpperCase();
  x = Math.round(x);
  y = Math.round(y);
  for (let i = 0; i < s.length; i++) {
    const glyph = font.glyphs.get(s[i]);
    if (!glyph) continue;
    const gx = x + i * 8;
    for (let row = 0; row < font.h; row++) {
      const bits = glyph[row];
      if (!bits) continue;
      const yy = y + row;
      if (yy < 0 || yy >= H) continue;
      for (let col = 0; col < 8; col++) {
        if (bits & (0x80 >> col)) {
          const xx = gx + col;
          if (xx < 0 || xx >= W) continue;
          if (shadow >= 0 && xx + 1 < W && yy + 1 < H) fb[(yy + 1) * W + xx + 1] = shadow;
          fb[yy * W + xx] = c;
        }
      }
    }
  }
}

export const drawTextC = (s, cx, y, c, big = false, shadow = -1) =>
  drawText(s, cx - textWidth(s) / 2, y, c, big, shadow);

export const drawTextR = (s, rx, y, c, big = false, shadow = -1) =>
  drawText(s, rx - textWidth(s), y, c, big, shadow);

// Text on a solid box, the usual way to keep labels readable over the scope.
export function label(s, x, y, c, bg = C.BLACK, big = false) {
  const w = textWidth(s);
  const h = big ? 16 : 8;
  rect(x - 2, y - 1, w + 3, h + 2, bg);
  drawText(s, x, y, c, big);
}

export function labelC(s, cx, y, c, bg = C.BLACK, big = false) {
  label(s, Math.round(cx - textWidth(s) / 2), y, c, bg, big);
}

export function wrap(s, maxChars) {
  const out = [];
  let cur = '';
  for (const word of String(s).split(' ')) {
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= maxChars) cur += ' ' + word;
    else { out.push(cur); cur = word; }
  }
  if (cur) out.push(cur);
  return out;
}

// Draw a small bitmap given as rows of characters mapped through `map` ('.' is clear).
export function sprite(rows, x, y, scale, map) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.') continue;
      const c = map[ch];
      if (c !== undefined) rect(x + i * scale, y + j * scale, scale, scale, c);
    }
  }
}

// ---------------------------------------------------------------- presenter

// Converts the indexed framebuffer to RGBA on its own 768x480 canvas. The caller scales
// that canvas onto the screen with smoothing off.
export function createPresenter(doc) {
  const canvas = doc.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(W, H);
  const out = new Uint32Array(image.data.buffer);
  const lut = new Uint32Array(256);
  PALETTE.forEach(([r, g, b], i) => {
    lut[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // little-endian RGBA
  });
  lut[CLEAR] = 0;
  return {
    canvas,
    present() {
      for (let i = 0; i < out.length; i++) out[i] = lut[fb[i]];
      ctx.putImageData(image, 0, 0);
      return canvas;
    },
  };
}
