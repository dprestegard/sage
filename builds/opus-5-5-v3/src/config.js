// Shared constants and tiny helpers. No DOM access, so the sim modules can run headless.
export const W = 480, H = 300;
export const SC = { x: 150, y: 150, r: 142 };   // scope circle
export const SCOPE_W = 300;                      // scope square is x 0..299
// 4-color palette: black, dim phosphor, bright phosphor, amber (own forces / UI highlights)
export const PAL = [[6, 12, 8], [34, 108, 58], [150, 255, 165], [255, 186, 66]];
export const BLACK = 0, DIM = 1, BRIGHT = 2, AMBER = 3;
export const LEVEL_LEN = 60;   // seconds per level
export const RAMP = 1.065;     // per-level step for bomber rate and speed (~6.5%)
export const TAU = Math.PI * 2;

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
// Bearing from the scope center, clockwise from north, 0..TAU.
export function bearing(x, y) {
  const a = Math.atan2(x - SC.x, -(y - SC.y));
  return a < 0 ? a + TAU : a;
}
// How far angle a is clockwise ahead of angle b, 0..TAU.
export function angAhead(a, b) {
  let d = (a - b) % TAU;
  return d < 0 ? d + TAU : d;
}
export function inSector(a, sec) {
  if (!sec) return false;
  let d = Math.abs(((a - sec.a) % TAU + TAU * 1.5) % TAU - Math.PI);
  return d < sec.w / 2;
}
export const pad = (n, w, ch = '0') => String(n).padStart(w, ch);
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
