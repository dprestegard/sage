// A small software renderer in the spirit of 1993: indexed colour, a z-buffer,
// flat and gouraud triangles and ordered dithering. It draws into any
// {w, h, c, z} target, including the game's framebuffer. No DOM.

import { bayer } from '../render.js';
import { FILM_BASE, R } from './palette.js';

export { R, bayer };

export const col = (ramp, s) => FILM_BASE + ramp * 16 + Math.max(0, Math.min(15, s | 0));
export const shadeAt = (ramp, i, x, y) => {
  const s = (i * 15 + bayer(x, y)) | 0;
  return FILM_BASE + ramp * 16 + (s < 0 ? 0 : s > 15 ? 15 : s);
};

export const createTarget = (w, h, c) => ({ w, h, c: c || new Uint8Array(w * h), z: new Float32Array(w * h) });

// ---------------------------------------------------------------- noise

// Integer hashes: these are called millions of times a second.
export const hash = (n) => {
  let h = Math.imul(n | 0, 374761393) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const hash3 = (x, y, z) => hash2(x + Math.imul(z, 57), y + Math.imul(z, 131));
const soft = (t) => t * t * (3 - 2 * t);
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = soft(x - xi), v = soft(y - yi);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = soft(x - xi), v = soft(y - yi), w = soft(z - zi);
  const lerp1 = (a, b, t) => a + (b - a) * t;
  const plane = (k) => lerp1(
    lerp1(hash3(xi, yi, k), hash3(xi + 1, yi, k), u),
    lerp1(hash3(xi, yi + 1, k), hash3(xi + 1, yi + 1, k), u), v,
  );
  return lerp1(plane(zi), plane(zi + 1), w);
}

// ---------------------------------------------------------------- vectors

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = (u) => soft(clamp01(u));

// Rotation matrix: roll about x (forward), then pitch about z, then yaw about y (up).
export function rot(yaw = 0, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return [
    cy * cp, -cy * sp * cr + sy * sr, cy * sp * sr + sy * cr,
    sp, cp * cr, -cp * sr,
    -sy * cp, sy * sp * cr + cy * sr, -sy * sp * sr + cy * cr,
  ];
}
export const apply = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2],
  m[3] * p[0] + m[4] * p[1] + m[5] * p[2],
  m[6] * p[0] + m[7] * p[1] + m[8] * p[2],
];
export const headingOf = (d) => ({ yaw: Math.atan2(-d[2], d[0]), pitch: Math.asin(d[1] / (len(d) || 1)) });

// ---------------------------------------------------------------- camera

export const NEAR = 0.3;

export function makeCam(pos, target, fov, t, roll = 0) {
  const f = norm(sub(target, pos));
  let r = norm(cross(f, [0, 1, 0]));
  let u = cross(r, f);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const r2 = add(mul(r, c), mul(u, s));
    u = add(mul(u, c), mul(r, -s));
    r = r2;
  }
  return { pos, f, r, u, w: t.w, h: t.h, focal: t.w / 2 / Math.tan((fov * Math.PI) / 360) };
}
export const toView = (cam, p) => {
  const d = sub(p, cam.pos);
  return [dot(d, cam.r), dot(d, cam.u), dot(d, cam.f)];
};
export const project = (cam, v) => ({
  x: cam.w / 2 + (v[0] / v[2]) * cam.focal,
  y: cam.h / 2 - (v[1] / v[2]) * cam.focal,
  iz: 1 / v[2],
});
// World point to screen, or null if behind the eye.
export const screenOf = (cam, p) => {
  const v = toView(cam, p);
  return v[2] > NEAR ? project(cam, v) : null;
};

// ---------------------------------------------------------------- triangles

// A texture answers with a brightness multiplier for a point in model space,
// and may change the ramp by setting TX.ramp.
export const TX = { ramp: 0 };

// Vertices are {x, y, iz, i, a, b, c} with the model position (a, b, c)
// already multiplied by iz. m: {ramp, alpha, noDepth, noDepthWrite, tex, fog}.
export function tri(t, a, b, c, m) {
  const { w, h } = t;
  const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const maxX = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const maxY = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(area) < 1e-7) return;
  const inv = 1 / area;
  const alpha = m.alpha === undefined ? 1 : m.alpha;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const w0 = ((b.x - px) * (c.y - py) - (b.y - py) * (c.x - px)) * inv;
      if (w0 < -1e-4) continue;
      const w1 = ((c.x - px) * (a.y - py) - (c.y - py) * (a.x - px)) * inv;
      if (w1 < -1e-4) continue;
      const w2 = 1 - w0 - w1;
      if (w2 < -1e-4) continue;
      const iz = w0 * a.iz + w1 * b.iz + w2 * c.iz;
      const k = y * w + x;
      if (!m.noDepth && iz < t.z[k]) continue;
      if (alpha < 1 && alpha <= bayer(x + 1, y + 2)) continue;
      if (!m.noDepthWrite) t.z[k] = iz;
      let i = w0 * a.i + w1 * b.i + w2 * c.i;
      let ramp = m.ramp;
      if (m.tex) {
        TX.ramp = ramp;
        i *= m.tex((w0 * a.a + w1 * b.a + w2 * c.a) / iz, (w0 * a.b + w1 * b.b + w2 * c.b) / iz, (w0 * a.c + w1 * b.c + w2 * c.c) / iz, ramp);
        ramp = TX.ramp;
      }
      const out = shadeAt(ramp, i, x, y);
      t.c[k] = m.fog ? m.fog[out] : out;
    }
  }
}

// ---------------------------------------------------------------- 2D

export const pset = (t, x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < t.w && y < t.h) t.c[y * t.w + x] = c;
};
export function line(t, x0, y0, x1, y1, c, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  if (!(n <= 2000)) return;
  for (let i = 0; i <= n; i++) {
    if (dash && i % (dash * 2) >= dash) continue;
    pset(t, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
  }
}

// A world-space line with a depth test.
export function line3(t, cam, p0, p1, c, { test = true, dash = 0, bias = 1.02 } = {}) {
  let a = toView(cam, p0);
  let b = toView(cam, p1);
  if (a[2] < NEAR && b[2] < NEAR) return;
  if (a[2] < NEAR) a = lerp(a, b, (NEAR - a[2]) / (b[2] - a[2]));
  if (b[2] < NEAR) b = lerp(b, a, (NEAR - b[2]) / (a[2] - b[2]));
  const A = project(cam, a), B = project(cam, b);
  const n = Math.max(1, Math.round(Math.max(Math.abs(B.x - A.x), Math.abs(B.y - A.y))));
  if (!(n <= 3000)) return;
  for (let i = 0; i <= n; i++) {
    if (dash && i % (dash * 2) >= dash) continue;
    const u = i / n;
    const x = Math.round(A.x + (B.x - A.x) * u);
    const y = Math.round(A.y + (B.y - A.y) * u);
    if (x < 0 || y < 0 || x >= t.w || y >= t.h) continue;
    const k = y * t.w + x;
    if (test && (A.iz + (B.iz - A.iz) * u) * bias < t.z[k]) continue;
    t.c[k] = c;
  }
}

// A dithered ball of smoke or fire, depth tested but never occluding.
export function puff(t, cam, p, radius, ramp, i, alpha = 1, seed = 0, fog = null) {
  const s = screenOf(cam, p);
  if (!s) return;
  const r = radius * cam.focal * s.iz;
  if (r < 0.4 || r > t.w) return;
  const x0 = Math.max(0, Math.floor(s.x - r)), x1 = Math.min(t.w - 1, Math.ceil(s.x + r));
  const y0 = Math.max(0, Math.floor(s.y - r)), y1 = Math.min(t.h - 1, Math.ceil(s.y + r));
  const lump = Math.max(2, Math.min(6, r / 6)) | 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // Lumpy edges, so a fireball is not a circle.
      const n = hash2(Math.floor((x - s.x) / lump) + seed, Math.floor((y - s.y) / lump));
      const d = Math.hypot(x - s.x, y - s.y) / r + (n - 0.5) * 0.45;
      if (d > 1) continue;
      const k = y * t.w + x;
      if (s.iz < t.z[k]) continue;
      if (alpha * (1 - d * d * 0.75) <= bayer(x, y)) continue;
      const out = shadeAt(ramp, i * (1.15 - d * 0.45), x + 2, y + 1);
      t.c[k] = fog ? fog[out] : out;
    }
  }
}

// A boiling ball: the surface is displaced by noise that moves with time, and
// it is coloured by how hot each patch is. `heat` 1 is white, 0 is soot.
export function fireball(t, cam, p, radius, heat, time, { seed = 0, solid = true, violet = 0 } = {}) {
  const s = screenOf(cam, p);
  if (!s) return;
  const r = radius * cam.focal * s.iz;
  if (r < 0.6) return;
  const reach = r * (violet ? 1.5 : 1.25);
  const x0 = Math.max(0, Math.floor(s.x - reach)), x1 = Math.min(t.w - 1, Math.ceil(s.x + reach));
  const y0 = Math.max(0, Math.floor(s.y - reach)), y1 = Math.min(t.h - 1, Math.ceil(s.y + reach));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - s.x) / r, dy = (y + 0.5 - s.y) / r;
      const d = Math.hypot(dx, dy);
      const k = y * t.w + x;
      if (s.iz < t.z[k] * 0.9) continue;
      const dz = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d)));
      const n = noise3(dx * 2.6 + seed, dy * 2.6 - time * 1.4, dz * 2.6 + time * 0.6) * 0.65
        + noise3(dx * 6.5 + seed, dy * 6.5 - time * 2.6, dz * 6.5) * 0.35;
      const edge = d - (n - 0.5) * 0.55;
      if (edge > 1) {
        // The air around a young fireball glows violet.
        if (violet && d < 1.5 && violet * (1.5 - d) * 1.6 > bayer(x + 1, y)) t.c[k] = shadeAt(R.PINK, 0.35 + violet * 0.3, x, y);
        continue;
      }
      if (!solid && heat * (1.15 - edge * edge * 0.6) <= bayer(x, y)) continue;
      const i = clamp01(heat * (1.25 - edge * 0.55) + (n - 0.5) * 1.5 * (1 - heat * 0.6));
      t.c[k] = i > 0.2 ? shadeAt(R.FIRE, i, x, y) : shadeAt(R.SMOKE, 0.12 + n * 0.45 - edge * 0.1, x, y);
    }
  }
}
