// What every film is made from: actors, debris, fire, smoke, parachutes, and
// the gun camera's furniture round the edge of the picture.

import { fb, W, AMBER, WHITE, RED, BG, rect, pset } from '../render.js';
import { drawText, drawTextR, drawTextC, textWidth } from '../font.js';
import {
  R, col, add, sub, mul, norm, len, rot, headingOf, clamp01, ease, hash, puff, fireball, line3,
} from './raster.js';
import { drawMesh, placePoint } from './mesh.js';
import { getModel } from './models/index.js';
import { skinFor } from './skins.js';
import { fogFor, SUNS } from './land.js';

export { getModel };

export const spread = (n) => {
  const y = hash(n * 3 + 1) * 2 - 1, a = hash(n * 3 + 2) * Math.PI * 2, r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

export const bezier = (a, b, c, u) => [0, 1, 2].map((k) => a[k] * (1 - u) * (1 - u) + b[k] * 2 * u * (1 - u) + c[k] * u * u);

// ---------------------------------------------------------------- actors

export function lighting(side, extra) {
  return { light: SUNS[side], ambient: 0.3, diffuse: 0.6, spec: 0.3, ...extra };
}

export function drawParts(t, cam, m, xfFor, o, only) {
  for (let i = 0; i < m.parts.length; i++) {
    const p = m.parts[i];
    if (only && !only(p.name)) continue;
    const xf = typeof xfFor === 'function' ? xfFor(p, i) : xfFor;
    if (xf) drawMesh(t, cam, p.mesh, xf, { ...o, tex: skinFor(m, p), tone: m.shade });
  }
}

// Where part `i` of a model is, u seconds after it came apart. `force` scales
// the whole business; `down` is what gravity does to it.
export function breakXf(m, part, i, base, u, { force = 1, down = 1, seed = 0, drag = 6 } = {}) {
  if (u <= 0) return base;
  const c = part.mesh.c;
  const k = seed + i * 7;
  let away = sub(c, m.centre);
  away = len(away) < m.radius * 0.08 ? spread(k + 5) : norm(away);
  const speed = (m.radius * 0.6 + 3) * (0.55 + hash(k + 11) * 0.8);
  const v = add(mul(away, speed), mul(spread(k + 23), speed * 0.35));
  const g = (m.radius / 22 + 0.45) * down;
  const d = add(mul(v, u * force), [-drag * u * u * force, -4.5 * u * u * g, 0]);
  const spin = (n) => (hash(k + n) - 0.5) * 4.4;
  return { rot: base.rot, pos: base.pos, pivot: c, d, drot: rot(spin(31) * u, spin(37) * u, spin(41) * u) };
}

export const partAt = (m, name) => m.parts.find((p) => p.name === name) || m.inner.find((p) => p.name === name);
export const centreOf = (part, xf) => placePoint(part.mesh, xf, part.mesh.c);

// A missile in flight: body pointing along `dir`, boosters that let go `sep`
// seconds ago (negative while still attached), and its fire.
export function drawMissile(t, cam, m, pos, dir, o, { sep = -1, roll = 0, motor = true, seed = 0 } = {}) {
  const h = headingOf(dir);
  const base = { rot: rot(h.yaw, h.pitch, roll), pos };
  const boosters = m.boosters || [];
  drawParts(t, cam, m, (p, i) => {
    if (!boosters.includes(p.name) || sep <= 0) return base;
    if (sep > 0.45) return null;                     // gone, and out of the way
    const c = p.mesh.c;
    const out = Math.hypot(c[1], c[2]) > 0.2 ? norm([0, c[1], c[2]]) : [0, -0.4, 0.2];
    return {
      rot: base.rot, pos, pivot: c,
      d: add(mul(out, sep * 5 + sep * sep * 9), [-(sep * 9 + sep * sep * 34), -sep * sep * 7, 0]),
      drot: rot(sep * 1.4 * (i & 1 ? 1 : -1), sep * 2.2, sep * 0.8),
    };
  }, o);
  if (!motor) return;
  const list = sep > 0 && m.sustain ? m.sustain : m.exhaust;
  list.forEach((e, k) => flame(t, cam, placePoint(m.parts[0].mesh, base, e), mul(dir, -1), m.size[0] * (sep > 0 || !m.sustain ? 0.11 : 0.2), seed + k));
}

// ---------------------------------------------------------------- fire and smoke

export function flame(t, cam, at, back, size, seed) {
  for (let k = 0; k < 4; k++) {
    const r = size * (0.62 - k * 0.11) * (0.8 + hash(seed + k) * 0.45);
    puff(t, cam, add(at, mul(back, k * size * 0.62)), r, R.FIRE, 1 - k * 0.2, 0.95 - k * 0.18, seed + k);
  }
}

// Smoke left along a path: posAt(time) is where the thing was, `drift` is how
// the air moves past in the aircraft's own frame.
export function trail(t, cam, posAt, now, { from = 0, step = 0.03, count = 36, drift = [0, 0, 0], r0 = 0.3, grow = 2.2, alpha = 0.75, shade = 0.85, fade = 0.55, fog = null } = {}) {
  for (let k = count; k >= 1; k--) {
    const at = now - k * step;
    if (at < from) continue;
    const age = now - at;
    const a = alpha - age * fade;
    if (a <= 0.03) continue;
    puff(t, cam, add(posAt(at), mul(drift, age)), r0 + age * grow, R.SMOKE, shade - hash(k) * 0.16, a, k, fog);
  }
}

// A warhead, tau seconds old.
export function explosion(t, cam, at, tau, { s = 1, seed = 0, drift = [0, 0, 0], count = 34, fragments = 90 } = {}) {
  if (tau < 0) return;
  const c = add(at, mul(drift, tau));
  if (tau < 0.035) puff(t, cam, c, 5 * s, R.FIRE, 1, 0.95, seed);
  const blobs = [];
  for (let i = 0; i < count; i++) {
    const d = spread(seed + i + 3);
    const mag = 0.35 + hash(seed + i + 40) * 0.65;
    const out = (9 * mag * (1 - Math.exp(-tau * 6)) + tau * 2.2) * s;
    const p = add(c, [d[0] * out, d[1] * out + tau * tau * 1.5 * s, d[2] * out]);
    const depth = (p[0] - cam.pos[0]) * cam.f[0] + (p[1] - cam.pos[1]) * cam.f[1] + (p[2] - cam.pos[2]) * cam.f[2];
    blobs.push({ i, p, depth, mag });
  }
  blobs.sort((a, b) => b.depth - a.depth);
  for (const { i, p, mag } of blobs) {
    const heat = 1 - tau * 1.3 - mag * 0.25;
    const r = (0.4 + 1.9 * (1 - Math.exp(-tau * 3.5))) * (0.6 + hash(seed + i) * 0.7) * s;
    const a = clamp01(1.15 - tau * 0.55);
    if (heat > 0.12) puff(t, cam, p, r, R.FIRE, 0.35 + 0.65 * heat, a, i);
    else puff(t, cam, p, r, R.SMOKE, 0.3 + hash(seed + i + 9) * 0.32, a, i);
  }
  if (tau < 0.55) fireball(t, cam, c, s * (1.4 + 4.6 * (1 - Math.exp(-tau * 9))), 1 - tau * 1.5, tau * 3, { seed, solid: tau < 0.3 });
  if (tau < 0.8) {
    for (let i = 0; i < fragments; i++) {
      const d = spread(seed + i + 101);
      const sp = (45 + hash(seed + i + 7) * 75) * s;
      const out = (sp * tau) / (1 + tau * 1.6);
      const p = add(c, mul(d, out));
      line3(t, cam, sub(p, mul(d, Math.min(out, 2.2 * s))), p, col(R.FIRE, 9 + (1 - tau) * 6), { bias: 1.01 });
    }
  }
}

// Something burning, and the smoke it leaves behind.
export function burning(t, cam, at, s, now, seed, drift) {
  for (let k = 13; k >= 0; k--) {
    const n = Math.floor(now * 30) - k;
    const p = add(add(at, mul(drift, k * 0.03)), [(hash(n + seed) - 0.5) * k * 0.14 * s, (hash(n + seed + 3) - 0.3) * k * 0.14 * s, (hash(n + seed + 5) - 0.5) * k * 0.16 * s]);
    if (k < 4) puff(t, cam, p, (0.7 + k * 0.2) * s, R.FIRE, 1 - k * 0.18, 0.95 - k * 0.08, n);
    else puff(t, cam, p, (0.7 + k * 0.22) * s, R.SMOKE, 0.26 + hash(n) * 0.2, 0.9 - k * 0.055, n);
  }
}

// ---------------------------------------------------------------- parachutes

export function parachutes(t, cam, side, count, from, u, s, o) {
  const m = getModel('chute');
  for (let i = 0; i < count; i++) {
    const age = u - i * 0.11;
    if (age <= 0) continue;
    const d = spread(i + 61);
    const fall = 1 - Math.exp(-age * 2.4);
    const pos = add(from, [((i % 3) - 1) * s * 0.5 + d[0] * s * 1.1 * fall - age * 7, -age * 5 - s * 0.1 + s * 0.5 * fall, d[2] * s * 1.3 * fall + ((i % 2) * 2 - 1) * 4]);
    const open = ease(age / 0.3);
    const xf = { rot: rot(i, Math.sin(age * 6 + i) * 0.16 * open, Math.cos(age * 4.6 + i * 2) * 0.12), pos };
    if (open > 0.35) drawParts(t, cam, m, xf, o);
    else puff(t, cam, pos, 1.2, R.WHITE, 0.8, 0.8, i);
  }
}

// ---------------------------------------------------------------- the screen

// Copy a film frame into the game's framebuffer.
export function blit(t, x0, y0, scale = 1) {
  for (let y = 0; y < t.h * scale; y++) {
    const row = ((y / scale) | 0) * t.w;
    const at = (y0 + y) * W + x0;
    if (scale === 1) fb.set(t.c.subarray(row, row + t.w), at);
    else for (let x = 0; x < t.w * scale; x++) fb[at + x] = t.c[row + ((x / scale) | 0)];
  }
}

// A picture that has been hit by something: rows slide sideways.
export function tear(t, amount, seed) {
  if (amount <= 0) return;
  const row = new Uint8Array(t.w);
  for (let y = 0; y < t.h; y++) {
    const band = (y / 3) | 0;
    const r = hash(band * 17 + seed);
    if (r > amount) continue;
    const shift = Math.round((hash(band + seed * 3) - 0.5) * t.w * 0.22 * amount);
    row.set(t.c.subarray(y * t.w, (y + 1) * t.w));
    for (let x = 0; x < t.w; x++) t.c[y * t.w + x] = row[(x - shift + t.w * 4) % t.w];
    if (r < amount * 0.18) for (let x = 0; x < t.w; x += 1 + ((hash(x + seed) * 4) | 0)) t.c[y * t.w + x] = col(R.WHITE, (hash(x * 7 + y) * 15) | 0);
  }
}

// Text on a black bar, so it can be read over anything.
export function tag(text, x, y, color, align = 'left') {
  const w = textWidth(text);
  const left = align === 'right' ? x - w : align === 'centre' ? Math.round(x - w / 2) : x;
  rect(left - 2, y - 1, w + 4, 9, BG);
  drawText(text, left, y, color);
}

export function corners(x, y, w, h, color = AMBER) {
  for (const [cx, cy, sx, sy] of [[x + 1, y + 1, 1, 1], [x + w - 2, y + 1, -1, 1], [x + 1, y + h - 2, 1, -1], [x + w - 2, y + h - 2, -1, -1]]) {
    for (let i = 0; i < 9; i++) pset(cx + sx * i, cy, color);
    for (let i = 0; i < 7; i++) pset(cx, cy + sy * i, color);
  }
}

export const CAMERA = {
  usa: { name: 'GUN CAM 2', base: 'SELFRIDGE' },
  ussr: { name: 'FOTOKONTROL', base: 'KUBINKA' },
};

export function cameraFurniture(side, x, y, w, h, t) {
  corners(x, y, w, h);
  tag(CAMERA[side].name, x + 6, y + 5, WHITE);
  if (Math.floor(t * 3) & 1) rect(x + 9 + textWidth(CAMERA[side].name), y + 6, 4, 4, RED);
  tag(CAMERA[side].base, x + w - 6, y + 5, WHITE, 'right');
}

export function crosshair(cx, cy, color = AMBER) {
  for (let i = 4; i < 11; i++) { pset(cx - i, cy, color); pset(cx + i, cy, color); pset(cx, cy - i, color); pset(cx, cy + i, color); }
}

export { drawText, drawTextC, drawTextR, textWidth, fogFor, SUNS };
