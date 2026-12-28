// What is underneath: farmland in Michigan at evening, or the Moscow district
// under snow at dawn, with sky, haze and a thin layer of cloud between.
// Every pixel casts a ray. `scroll` moves the ground past the aircraft.

import { R, bayer, shadeAt, noise, hash2, norm } from './raster.js';
import { GUNCAM, hazeMaps } from './palette.js';

export const GROUND = -420;
export const SUNS = { usa: norm([0.55, 0.34, 0.5]), ussr: norm([-0.42, 0.28, 0.66]) };

const fogs = {};
export const fogFor = (side) => fogs[side] || (fogs[side] = hazeMaps(GUNCAM[side].colors, GUNCAM[side].haze));

// The answer of the last ground lookup (kept out of the heap).
let ramp = 0, level = 0;

function michigan(X, Z) {
  const wob = noise(X / 500, Z / 500) * 22;
  const fx = (X + wob) / 135, fz = (Z - wob) / 135;           // square-mile thinking
  const cx = Math.floor(fx), cz = Math.floor(fz);
  const h = hash2(cx, cz);
  const half = h > 0.5 ? Math.floor(fx * 2) : Math.floor(fz * 2);
  ramp = hash2(half * 7 + cx, cz * 13 + half) > 0.56 ? R.SOIL : R.FIELD;
  level = 0.3 + hash2(cz + half, cx) * 0.34;
  if (h > 0.22 && h < 0.42) level += (Math.floor(fx * 16) & 1) * 0.12 - 0.06;
  if (fx - cx < 0.045 || fz - cz < 0.045) { ramp = R.SOIL; level = 0.64; }
  if (noise(X / 420 + 5, Z / 420) > 0.66) { ramp = R.OLIVE; level = 0.18 + noise(X / 20, Z / 20) * 0.36; }
  const river = Math.abs(Z + 250 - Math.sin(X / 330) * 170 - noise(X / 90, 3) * 50);
  if (river < 30) { ramp = R.GLASS; level = river < 10 ? 0.8 : 0.55; }
}

function moscow(X, Z) {
  const wob = noise(X / 700, Z / 700) * 90;
  const fx = (X + Z * 0.3 + wob) / 340, fz = (Z - X * 0.14 + wob) / 165;   // collective strips
  const cx = Math.floor(fx), cz = Math.floor(fz);
  const h = hash2(cx, cz);
  ramp = R.FIELD;
  level = 0.56 + hash2(cz, cx) * 0.24 + (noise(X / 55, Z / 55) - 0.5) * 0.16;
  if (h > 0.74) { ramp = R.SOIL; level = 0.46 + (Math.floor(fz * 11) & 1) * 0.14; }
  if (fx - cx < 0.022 || fz - cz < 0.04) { ramp = R.SOIL; level = 0.34; }
  const n = noise(X / 390 + 11, Z / 390);
  if (n > 0.55) {                                              // forest, birch at its edge
    ramp = R.OLIVE;
    level = 0.12 + noise(X / 13, Z / 13) * 0.55;
    if (n < 0.585 && hash2(Math.floor(X / 8), Math.floor(Z / 8)) > 0.62) { ramp = R.FIELD; level = 0.62; }
  } else if (noise(X / 260 + 3, Z / 260) > 0.72 && hash2(Math.floor(X / 17), Math.floor(Z / 17)) > 0.9) {
    ramp = R.DARK; level = 0.42;                               // a village
  }
  const river = Math.abs(Z - 290 - Math.sin(X / 420) * 210 - noise(X / 110, 8) * 60);
  if (river < 36) { ramp = R.GLASS; level = river < 28 ? 0.74 : 0.34; }
}

// o: {scroll, ring: {x, z, r}, glow: {x, z, r, k}, dim}
export function landscape(t, cam, side, o = {}) {
  const fog = fogFor(side);
  const ground = side === 'ussr' ? moscow : michigan;
  const sun = SUNS[side];
  const scroll = o.scroll || 0;
  const dim = o.dim === undefined ? 1 : o.dim;
  const { ring, glow } = o;
  const { w, h } = t;
  t.z.fill(0);
  for (let y = 0; y < h; y++) {
    const sy = (h / 2 - y - 0.5) / cam.focal;
    for (let x = 0; x < w; x++) {
      const sx = (x + 0.5 - w / 2) / cam.focal;
      let dx = cam.f[0] + cam.r[0] * sx + cam.u[0] * sy;
      let dy = cam.f[1] + cam.r[1] * sx + cam.u[1] * sy;
      let dz = cam.f[2] + cam.r[2] * sx + cam.u[2] * sy;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dx /= l; dy /= l; dz /= l;
      const k = y * w + x;
      if (dy > -0.014) {
        const az = Math.atan2(dz, dx);
        const ridge = side === 'ussr'
          ? -0.008 + Math.max(0, noise(az * 9, 4) - 0.35) * 0.05 + noise(az * 120, 1) * 0.012
          : -0.012 + Math.max(0, noise(az * 7, 2) - 0.3) * 0.075 + noise(az * 31, 9) * 0.012;
        if (dy < ridge) {
          t.c[k] = fog[5 + (bayer(x, y) > 0.6 ? 1 : 0)][shadeAt(R.OLIVE, (0.3 + noise(az * 90, dy * 240) * 0.3) * dim, x, y)];
          continue;
        }
        const s = Math.max(0, dx * sun[0] + dy * sun[1] + dz * sun[2]);
        let i = 0.93 - Math.pow(Math.max(0, dy), 0.55) * 1.02 + s ** 24 * 0.35 + (s > 0.9992 ? 0.5 : 0);
        const c = noise(az * 3, dy * 26);
        if (dy < 0.22 && c > 0.62) i += (c - 0.62) * 0.7;
        t.c[k] = shadeAt(R.SKY, i * dim, x, y);
        continue;
      }
      const d = (GROUND - cam.pos[1]) / dy;
      const X = cam.pos[0] + dx * d + scroll, Z = cam.pos[2] + dz * d;
      ground(X, Z);
      if (ring || glow) {
        const wx = cam.pos[0] + dx * d, wz = Z;
        if (glow) {
          const near = 1 - Math.hypot(wx - glow.x, wz - glow.z) / glow.r;
          if (near > 0 && near * glow.k > bayer(x + 1, y + 1)) { ramp = R.FIRE; level = 0.25 + near * glow.k * 0.5; }
        }
        if (ring) {
          const off = Math.hypot(wx - ring.x, wz - ring.z) - ring.r;
          if (off > -70 && off < 14 && (off + 70) / 84 > bayer(x, y)) { ramp = R.WHITE; level = off > -8 ? 0.85 : 0.5; }
        }
      }
      let out = shadeAt(ramp, level * dim, x, y);
      // Thin cloud between here and there.
      const cd = (-150 - cam.pos[1]) / dy;
      if (cd > 0 && cd < d) {
        const cx = cam.pos[0] + dx * cd + scroll, cz = cam.pos[2] + dz * cd;
        const n = noise(cx / 130, cz / 130) * 0.7 + noise(cx / 37, cz / 37) * 0.3;
        if (n - (side === 'ussr' ? 0.57 : 0.62) > bayer(x + 2, y + 1) * 0.3) out = shadeAt(R.WHITE, (0.42 + (n - 0.6) * 1.2) * dim, x, y);
      }
      t.c[k] = fog[Math.min(9, (Math.min(1, d / 4200) * 9 + bayer(x, y)) | 0)][out];
    }
  }
}
