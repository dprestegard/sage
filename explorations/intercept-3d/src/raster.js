// A small software renderer in the spirit of 1993: indexed colour (16 ramps of
// 16 shades), a z-buffer, flat / gouraud / textured triangles, ordered
// dithering and colormap fog. No DOM, so stills can be rendered headless.

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

export const R = {
  NIGHT: 0, ALU: 1, DARK: 2, RED: 3, WHITE: 4, GLASS: 5, FIRE: 6, SMOKE: 7,
  SKY: 8, FIELD: 9, SOIL: 10, OLIVE: 11, PINK: 12, TUBE: 13, AMBER: 14, BLUE: 15,
};
export const col = (ramp, s) => ramp * 16 + Math.max(0, Math.min(15, s | 0));
export const shadeAt = (ramp, i, x, y) => {
  const s = (i * 15 + bayer(x, y)) | 0;
  return ramp * 16 + (s < 0 ? 0 : s > 15 ? 15 : s);
};

export const createTarget = (w, h) => ({ w, h, c: new Uint8Array(w * h), z: new Float32Array(w * h) });
export const clearTarget = (t, c = 0) => { t.c.fill(c); t.z.fill(0); };

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

export function makePalette(ramps) {
  const rgb = new Uint8Array(256 * 3);
  for (const [name, stops] of Object.entries(ramps)) {
    for (let s = 0; s < 16; s++) {
      const f = (s / 15) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      const a = hex(stops[i]);
      const b = hex(stops[i + 1]);
      for (let k = 0; k < 3; k++) rgb[(R[name] * 16 + s) * 3 + k] = Math.round(a[k] + (b[k] - a[k]) * (f - i));
    }
  }
  return rgb;
}

// Doom-style colormaps: for each fog level, which palette entry each colour becomes.
export function fogMaps(pal, hazeHex, levels = 10, max = 0.9) {
  const haze = hex(hazeHex);
  return Array.from({ length: levels }, (_, l) => {
    const k = (l / (levels - 1)) * max;
    const map = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      const want = [0, 1, 2].map((c) => pal[i * 3 + c] + (haze[c] - pal[i * 3 + c]) * k);
      let best = 0;
      let bd = Infinity;
      for (let j = 0; j < 256; j++) {
        const d = (pal[j * 3] - want[0]) ** 2 * 2 + (pal[j * 3 + 1] - want[1]) ** 2 * 4 + (pal[j * 3 + 2] - want[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      map[i] = best;
    }
    return map;
  });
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

const NEAR = 1;

export function makeCam(pos, target, fov, w, h, roll = 0) {
  const f = norm(sub(target, pos));
  let r = norm(cross(f, [0, 1, 0]));
  let u = cross(r, f);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const r2 = add(mul(r, c), mul(u, s));
    u = add(mul(u, c), mul(r, -s));
    r = r2;
  }
  return { pos, f, r, u, w, h, focal: w / 2 / Math.tan((fov * Math.PI) / 360) };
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

// Vertices are {x, y, iz, i, u, v} with u and v already multiplied by iz.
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
      if (m.depthOnly) { if (m.depthColor !== undefined) t.c[k] = m.depthColor; continue; }
      let ramp = m.ramp;
      let i = w0 * a.i + w1 * b.i + w2 * c.i;
      if (m.tex) {
        const u = (w0 * a.u + w1 * b.u + w2 * c.u) / iz;
        const v = (w0 * a.v + w1 * b.v + w2 * c.v) / iz;
        const tx = m.tex(u, v, ramp);
        ramp = tx[0];
        i *= tx[1];
      }
      let out = shadeAt(ramp, i, x, y);
      if (m.fog) out = m.fog[out];
      t.c[k] = out;
    }
  }
}

// ---------------------------------------------------------------- 2D

export const pset = (t, x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < t.w && y < t.h) t.c[y * t.w + x] = c;
};
export function rect(t, x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(t.w, Math.round(x + w)), y1 = Math.min(t.h, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) if (x1 > x0) t.c.fill(c, yy * t.w + x0, yy * t.w + x1);
}
export function frame(t, x, y, w, h, c) {
  rect(t, x, y, w, 1, c); rect(t, x, y + h - 1, w, 1, c);
  rect(t, x, y, 1, h, c); rect(t, x + w - 1, y, 1, h, c);
}
export function line(t, x0, y0, x1, y1, c, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  if (n > 2000) return;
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
  if (n > 3000) return;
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
export function puff(t, cam, p, radius, ramp, i, alpha = 1, fog = null) {
  const s = screenOf(cam, p);
  if (!s) return;
  const r = radius * cam.focal * s.iz;
  if (r < 0.4) return;
  const x0 = Math.max(0, Math.floor(s.x - r)), x1 = Math.min(t.w - 1, Math.ceil(s.x + r));
  const y0 = Math.max(0, Math.floor(s.y - r)), y1 = Math.min(t.h - 1, Math.ceil(s.y + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // Lumpy edges, three pixels to a lump, so a fireball is not a circle.
      const n = Math.sin(Math.floor((x - s.x) / 3) * 127.1 + Math.floor((y - s.y) / 3) * 311.7 + radius * 7) * 43758.5453;
      const d = Math.hypot(x - s.x, y - s.y) / r + (n - Math.floor(n) - 0.5) * 0.45;
      if (d > 1) continue;
      const k = y * t.w + x;
      if (s.iz < t.z[k]) continue;
      if (alpha * (1 - d * d * 0.75) <= bayer(x, y)) continue;
      let out = shadeAt(ramp, i * (1.15 - d * 0.45), x + 2, y + 1);
      if (fog) out = fog[out];
      t.c[k] = out;
    }
  }
}
