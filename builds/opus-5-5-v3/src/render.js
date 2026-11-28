// Indexed framebuffer, ordered dithering, drawing primitives, and presenting the frame.
import { W, H, PAL } from './config.js';

export const fb = new Uint8Array(W * H);
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => B4[((y & 3) << 2) | (x & 3)];

export function clear(c = 0) { fb.fill(c); }

export function pset(x, y, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  fb[y * W + x] = c;
}
// Dithered set: lvl 0..1 is the fraction of pixels covered.
export function dpset(x, y, lvl, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  if (B4[((y & 3) << 2) | (x & 3)] < lvl * 16) fb[y * W + x] = c;
}
export function rect(x, y, w, h, c, lvl = 1) {
  x = Math.round(x); y = Math.round(y);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    if (lvl >= 1) pset(i, j, c); else dpset(i, j, lvl, c);
  }
}
export function frame(x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y);
  for (let i = x; i < x + w; i++) { pset(i, y, c); pset(i, y + h - 1, c); }
  for (let j = y; j < y + h; j++) { pset(x, j, c); pset(x + w - 1, j, c); }
}
// Bresenham line. dash > 0 draws dash-on / dash-off.
export function line(x0, y0, x1, y1, c, lvl = 1, dash = 0) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  for (;;) {
    if (!dash || ((n / dash) | 0) % 2 === 0) { if (lvl >= 1) pset(x0, y0, c); else dpset(x0, y0, lvl, c); }
    n++;
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
export function circle(cx, cy, r, c, lvl = 1, dotted = 0) {
  const n = Math.max(12, Math.ceil(r * 6.4));
  for (let k = 0; k < n; k++) {
    if (dotted && k % dotted) continue;
    const a = (k / n) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    if (lvl >= 1) pset(x, y, c); else dpset(x, y, lvl, c);
  }
}
export function fillCircle(cx, cy, r, c, lvl = 1) {
  cx = Math.round(cx); cy = Math.round(cy);
  const rr = r * r + r * 0.6;
  for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
    if (dx * dx + dy * dy <= rr) { if (lvl >= 1) pset(cx + dx, cy + dy, c); else dpset(cx + dx, cy + dy, lvl, c); }
  }
}
export function diamond(cx, cy, r, c) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    const w = r - Math.abs(dy);
    for (let dx = -w; dx <= w; dx++) pset(cx + dx, cy + dy, c);
  }
}

let img = null, u32 = null, palU32 = null, bg = '#000';
export function initPresent(ctx) {
  img = ctx.createImageData(W, H);
  u32 = new Uint32Array(img.data.buffer);
  palU32 = PAL.map(([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0);
  bg = `rgb(${PAL[0].join(',')})`;
}
// flash shifts every pixel up one palette step for a frame (still only the 4 colors).
export function present(ctx, ox = 0, oy = 0, flash = false) {
  const p = flash ? [palU32[1], palU32[2], palU32[3], palU32[3]] : palU32;
  for (let i = 0; i < fb.length; i++) u32[i] = p[fb[i]];
  if (ox || oy) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
  ctx.putImageData(img, ox | 0, oy | 0);
}
