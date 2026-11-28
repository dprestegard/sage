// Palette, framebuffer, dither patterns, drawing primitives and presenting the frame.
// Everything draws palette indices (0-3) into one Uint8Array, so only the four
// palette colors can ever reach the screen.

import { W, H, BG, DIM, BRIGHT, AMBER } from './config.js';
export { W, H, BG, DIM, BRIGHT, AMBER };

// CGA-ish: near-black green, dim phosphor, bright phosphor, amber.
export const PALETTE = [
  [10, 18, 13],
  [38, 102, 66],
  [170, 255, 190],
  [255, 178, 62],
];
export const PALETTE_HEX = PALETTE.map((c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''));

export const fb = new Uint8Array(W * H);

// 4x4 Bayer matrix, values 0..15.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];
// True when (x,y) is "on" for a coverage level in 0..1.
export const dith = (x, y, level) => level * 16 > bayer(x, y) + 0.5;

// Optional circular clip (used to keep scope drawing inside the scope glass).
let clipC = null;
export function clipCircle(cx, cy, r) { clipC = { cx, cy, r2: r * r }; }
export function clipOff() { clipC = null; }

export function pset(x, y, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (clipC) {
    const dx = x - clipC.cx;
    const dy = y - clipC.cy;
    if (dx * dx + dy * dy > clipC.r2) return;
  }
  fb[y * W + x] = c;
}

export const pget = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? BG : fb[(y | 0) * W + (x | 0)]);

// Set a pixel only where the dither pattern says so.
export function dset(x, y, c, level) {
  if (dith(x | 0, y | 0, level)) pset(x, y, c);
}

export function clear(c = BG) { fb.fill(c); }

export function rect(x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) pset(i, j, c);
}

export function ditherRect(x, y, w, h, c, level) {
  x = Math.round(x); y = Math.round(y);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (dith(i, j, level)) pset(i, j, c);
}

export function frame(x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  for (let i = x; i < x + w; i++) { pset(i, y, c); pset(i, y + h - 1, c); }
  for (let j = y; j < y + h; j++) { pset(x, j, c); pset(x + w - 1, j, c); }
}

// Bresenham. `dash` = 0 for solid, n for n-on/n-off.
export function line(x0, y0, x1, y1, c, dash = 0, level = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let n = 0;
  for (;;) {
    if ((!dash || ((n / dash) | 0) % 2 === 0) && (level >= 1 || dith(x0, y0, level))) pset(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    n++;
  }
}

// Circle outline (or an arc from a0 to a1 in screen radians, 0 = east). `dash` like line().
export function arc(cx, cy, r, c, a0 = 0, a1 = Math.PI * 2, dash = 0) {
  const steps = Math.max(12, Math.ceil(Math.abs(a1 - a0) * r * 1.6));
  let lx = null;
  let ly = null;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r);
    if (x === lx && y === ly) continue;
    if (!dash || ((i / dash) | 0) % 2 === 0) pset(x, y, c);
    lx = x; ly = y;
  }
}

export function disc(cx, cy, r, c, level = 1) {
  const r2 = r * r;
  const x0 = Math.floor(cx - r);
  const x1 = Math.ceil(cx + r);
  const y0 = Math.floor(cy - r);
  const y1 = Math.ceil(cy + r);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2 && (level >= 1 || dith(x, y, level))) pset(x, y, c);
    }
  }
}

// Filled diamond (|dx|+|dy| <= r). r = 3 gives 25 pixels.
export function diamond(cx, cy, r, c, level = 1) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy);
    for (let dx = -w; dx <= w; dx++) {
      if (level >= 1 || dith(cx + dx, cy + dy, level)) pset(cx + dx, cy + dy, c);
    }
  }
}

export function diamondOutline(cx, cy, r, c) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy);
    pset(cx - w, cy + dy, c);
    pset(cx + w, cy + dy, c);
  }
}

// Draw a sprite given as rows of characters; `map` turns a character into a color (or null).
export function sprite(rows, x, y, map, scale = 1) {
  x = Math.round(x); y = Math.round(y);
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const c = map[row[i]];
      if (c === undefined || c === null) continue;
      if (scale === 1) pset(x + i, y + j, c);
      else rect(x + i * scale, y + j * scale, scale, scale, c);
    }
  }
}

// ---------------------------------------------------------------- presenting

let canvas = null;
let ctx = null;
let off = null;
let offCtx = null;
let img = null;
let rgba = null;
let lut = null;

export const view = { scale: 1, x: 0, y: 0, cssScale: 1 };

export function initDisplay(c) {
  canvas = c;
  ctx = canvas.getContext('2d');
  off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  offCtx = off.getContext('2d');
  img = offCtx.createImageData(W, H);
  rgba = new Uint32Array(img.data.buffer);
  // ImageData is little-endian RGBA in practice.
  lut = PALETTE.map(([r, g, b]) => (255 << 24) | (b << 16) | (g << 8) | r);
  resize();
  addEventListener('resize', resize);
}

// Whole-number scaling in device pixels when 2x or more fits, otherwise fit the window.
export function resize() {
  const dpr = window.devicePixelRatio || 1;
  const devW = Math.floor(innerWidth * dpr);
  const devH = Math.floor(innerHeight * dpr);
  const fit = Math.min(devW / W, devH / H);
  const scale = fit >= 2 ? Math.floor(fit) : fit;
  canvas.width = devW;
  canvas.height = devH;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  view.scale = scale;
  view.x = Math.floor((devW - W * scale) / 2);
  view.y = Math.floor((devH - H * scale) / 2);
  view.cssScale = scale / dpr;
  view.dpr = dpr;
}

// Convert a mouse event to internal pixel coordinates.
export function toInternal(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const dx = (clientX - r.left) * view.dpr;
  const dy = (clientY - r.top) * view.dpr;
  return [(dx - view.x) / view.scale, (dy - view.y) / view.scale];
}

export function present(shakeX = 0, shakeY = 0) {
  for (let i = 0; i < fb.length; i++) rgba[i] = lut[fb[i]];
  offCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = PALETTE_HEX[BG];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const s = view.scale;
  // Shake moves the whole picture by whole internal pixels so it stays crisp.
  ctx.drawImage(off, view.x + Math.round(shakeX) * s, view.y + Math.round(shakeY) * s, W * s, H * s);
}
