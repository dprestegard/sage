// The spicy ones. The double flash, the boiling ball and the violet air round
// it, the ring of cloud, the shock arriving at the camera, and then the
// mushroom standing up. On the console for a warhead; full screen, twice the
// size and with a parachute, for the argument-ender.

import { AMBER, WHITE, CYAN, BG, rect } from '../render.js';
import {
  R, col, add, sub, mul, lerp, norm, rot, clamp01, ease, hash, createTarget, makeCam, puff, fireball, bayer, len,
} from './raster.js';
import { landscape, fogFor, GROUND, SUNS } from './land.js';
import {
  getModel, lighting, drawParts, drawMissile, breakXf, bezier, trail, parachutes, blit, tear, cameraFurniture,
  tag, spread, drawText, drawTextC, textWidth,
} from './stage.js';

// Draw far things first: puffs do not occlude one another.
function cloud(t, cam, blobs) {
  for (const b of blobs) b.depth = (b.p[0] - cam.pos[0]) * cam.f[0] + (b.p[1] - cam.pos[1]) * cam.f[1] + (b.p[2] - cam.pos[2]) * cam.f[2];
  blobs.sort((a, b) => b.depth - a.depth);
  for (const b of blobs) puff(t, cam, b.p, b.r, b.ramp, b.i, b.a, b.seed);
}

export function createNukeFilm(spec, big = false) {
  const { side, seed = 0 } = spec;
  const w = big ? 320 : 231, h = big ? 200 : 109;
  const screen = createTarget(w, h);
  const K = big ? 1.75 : 1;
  const T0 = big ? 2.0 : 0.85;                       // detonation
  const duration = big ? 8.6 : 6.2;
  const weapon = big ? getModel(side === 'usa' ? 'doomsday' : 'tsar') : getModel(spec.weapon || (side === 'usa' ? 'hercules' : 's200'));
  const flashAt = T0;

  // Whoever was standing too close.
  const caught = (spec.targets || []).slice(0, 4).map((key, i) => ({
    m: getModel(key),
    at: [[14, 0, 4], [-46, 7, 50], [-66, -5, -36], [34, -10, -62]][i],
  }));
  const det = [0, 0, 0];

  const missileAt = (t) => bezier([-330, -230, -90], [-170, -4, -6], det, Math.pow(clamp01((t + 0.4) / (T0 + 0.4)), 1.1));
  const bombAt = (t) => [0, (T0 - t) * 26, 0];

  function before(t) {
    const o = lighting(side);
    if (big) {
      const b = bombAt(t);
      const u = t / T0;
      const cam = makeCam(add(b, [30 - u * 10, 3 + u * 9, 31 + u * 14]), add(b, [0, 4 - u * 4, 0]), 40, screen);
      landscape(screen, cam, side, { scroll: seed * 131 });
      const xf = { rot: rot(0, -Math.PI / 2 + Math.sin(t * 2.6) * 0.09, Math.sin(t * 1.9) * 0.08), pos: b };
      drawParts(screen, cam, weapon, xf, o);
      return;
    }
    const m = missileAt(t);
    // First beside the warhead, then a wide shot: it on the way in, its customers waiting.
    const near = t < 0.45;
    const cam = near ? makeCam(add(m, [8 - t * 26, 5, 24]), add(m, [1, 0, 0]), 40, screen)
      : makeCam([-52 + (t - 0.45) * 30, 20, 200], [-46 + (t - 0.45) * 40, -12, 0], 40, screen);
    landscape(screen, cam, side, { scroll: t * 230 + seed * 131 });
    caught.forEach((c) => drawParts(screen, cam, c.m, { rot: rot(0, 0, 0), pos: c.at }, o));
    trail(screen, cam, missileAt, t, { from: -0.4, step: 0.03, count: 34, drift: [-45, 0, 0], r0: 1, grow: 6, alpha: 0.85, shade: 0.92, fade: 0.55 });
    const d = norm(sub(missileAt(Math.min(t, T0 - 0.02) + 0.01), missileAt(Math.min(t, T0 - 0.02))));
    drawMissile(screen, cam, weapon, m, d, o, { sep: t - 0.2, roll: t * 3, seed: Math.floor(t * 30) });
  }

  // tau: seconds since the flash.
  function after(tau) {
    const far = ease(tau / 4.2);
    // Close on the ball, then back and down until ground and cap both fit.
    const capY = (30 + Math.max(0, tau - 0.7) * 58) * K;
    const age = tau - 0.9;
    const tube = Math.min(100, 30 + Math.max(0, age) * 27) * K;
    const top = capY + tube * 1.25;
    const wide = ease((tau - 0.35) / 1.25);
    const dist = 560 * K + ((top - GROUND) * 0.61 / (Math.tan((20 * Math.PI) / 180) * (h / w)) - 560 * K) * wide;
    const th = 1.45 - tau * 0.045;
    const look = [0, 6 * K + ((top + GROUND) / 2 - 6 * K) * wide, 0];
    const shockAt = 1.35;
    const shake = tau > shockAt && tau < shockAt + 0.8 ? (1 - (tau - shockAt) / 0.8) : 0;
    const jitter = mul(spread(Math.floor(tau * 37) + 5), shake * dist * 0.012);
    const cam = makeCam(
      add([Math.cos(th) * dist, (40 + far * 190) * K, Math.sin(th) * dist], jitter),
      add(look, jitter), 40, screen,
    );
    const glow = Math.max(0, 1 - tau / 3.2);
    landscape(screen, cam, side, {
      scroll: seed * 131,
      dim: tau < 0.55 ? 0.55 + tau * 0.8 : 1,
      glow: glow > 0 ? { x: 0, z: 0, r: (420 + tau * 260) * K, k: glow * 1.2 } : null,
      ring: tau > 0.1 && tau < 3.6 ? { x: 0, z: 0, r: (80 + tau * 520) * K } : null,
    });

    // The bits of the people who were there.
    const o = lighting(side);
    caught.forEach((c, k) => {
      const u = (tau - 0.16) * 1.3;
      if (tau > 2.2) return;
      const push = mul(norm(sub(c.at, det)), Math.max(0, u) * 150 * K);
      drawParts(screen, cam, c.m, (p, i) => breakXf(c.m, p, i, { rot: rot(0, 0, 0), pos: add(c.at, push) }, u, { force: 2.2, seed: k * 41 + seed, drag: 2 }), u < 0 ? { ...o, tone: 0.1, ambient: 0.06, diffuse: 0.1 } : o);
    });

    const sun = SUNS[side];
    const blobs = [];
    if (age > 0) {
      const ringR = Math.min(215, 46 + age * 62) * K;
      const solid = clamp01(age * 1.8);
      // Stem, sucking dirt upward.
      for (let n = 0; n < 24; n++) {
        const up = ((n / 24) + tau * 0.16) % 1;
        const y = GROUND + up * (capY - GROUND - tube * 0.35);
        const waist = (26 + Math.pow(1 - up, 3) * 62 + Math.pow(up, 4) * 30) * K * clamp01(age * 1.3 + 0.2);
        const wob = (hash(n * 3 + seed) - 0.5) * waist * 0.5;
        const heat = 0.75 - age * 0.32 - (1 - up) * 0.25;
        blobs.push({ p: [wob, y, (hash(n * 7 + seed) - 0.5) * waist * 0.5], r: waist, ramp: heat > 0.18 ? R.FIRE : up < 0.4 ? R.SOIL : R.SMOKE, i: heat > 0.18 ? heat : 0.3 + hash(n) * 0.25, a: solid, seed: n });
      }
      // Dust rolling out along the ground.
      for (let n = 0; n < 22; n++) {
        const a = (n / 22) * 6.283 + seed;
        const r = (90 + age * 120) * K * (0.8 + hash(n + 70) * 0.35);
        blobs.push({ p: [Math.cos(a) * r, GROUND + 20 * K, Math.sin(a) * r], r: (34 + age * 14) * K, ramp: R.SOIL, i: 0.42 + hash(n) * 0.2, a: clamp01(0.95 - age * 0.14), seed: n });
      }
      // The cap: a ring that rolls, with a dome over it.
      for (let j = 0; j < 22; j++) {
        const a = (j / 22) * 6.283 + seed;
        for (let k = 0; k < 4; k++) {
          const phi = (k / 4) * 6.283 + tau * 1.7 + hash(j) * 0.7;
          const rr = ringR + Math.cos(phi) * tube * 0.55;
          const p = [Math.cos(a) * rr, capY + Math.sin(phi) * tube * 0.55, Math.sin(a) * rr];
          const lit = (Math.cos(a) * sun[0] + Math.sin(a) * sun[2]) * 0.12 + Math.sin(phi) * 0.2;
          const heat = 1.05 - age * 0.34 - Math.sin(phi) * 0.3 + (hash(j * 4 + k) - 0.5) * 0.3;
          blobs.push({ p, r: tube * (0.62 + hash(j * 9 + k) * 0.2), ramp: heat > 0.3 ? R.FIRE : R.SMOKE, i: heat > 0.3 ? heat : 0.45 + lit, a: solid, seed: j * 5 + k });
        }
      }
      for (let n = 0; n < 12; n++) {
        const a = (n / 12) * 6.283;
        const rr = ringR * 0.5 * (0.4 + hash(n + 3) * 0.8);
        const heat = 0.8 - age * 0.3;
        blobs.push({ p: [Math.cos(a) * rr, capY + tube * (0.45 + hash(n) * 0.25), Math.sin(a) * rr], r: tube * 0.72, ramp: heat > 0.3 ? R.FIRE : R.SMOKE, i: heat > 0.3 ? heat : 0.62 + hash(n) * 0.2, a: solid, seed: n + 90 });
      }
      cloud(screen, cam, blobs);
    }

    // The ball itself, on top until it has turned into cloud.
    if (tau < 2.3) {
      const radius = (34 + 118 * (1 - Math.exp(-tau * 2.4))) * K * (tau > 1.5 ? 1 - (tau - 1.5) * 0.45 : 1);
      fireball(screen, cam, [0, tau < 0.7 ? 0 : capY * 0.9, 0], radius, 1.05 - tau * 0.36, tau * 1.1, { seed, solid: tau < 1.5, violet: Math.max(0, 1 - tau * 0.75) });
    }
    // The ring of condensed air.
    if (tau > 0.22 && tau < 2.1) {
      const ring = [];
      const r = (70 + tau * 250) * K;
      for (let n = 0; n < 76; n++) {
        const a = (n / 76) * 6.283;
        ring.push({ p: [Math.cos(a) * r, Math.sin(n * 2.3) * 4, Math.sin(a) * r], r: (15 + tau * 15) * K, ramp: R.WHITE, i: 0.85, a: 0.62 * clamp01(1 - (tau - 0.5) / 1.6), seed: n });
      }
      cloud(screen, cam, ring);
    }
    return { shake };
  }

  // A full-screen whiteout, or a thinning one.
  function whiteout(amount) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (amount > bayer(x, y)) screen.c[y * w + x] = col(R.WHITE, 15);
  }

  function render(t) {
    const tau = t - flashAt;
    if (tau < 0) { before(t); return tau; }
    if (tau < 0.11) { screen.c.fill(col(R.WHITE, 15)); return tau; }
    const { shake } = after(tau);
    // Two flashes, the way the real ones do it.
    if (tau < 0.2) whiteout(0.15);
    else if (tau < 0.34) whiteout(0.95);
    else if (tau < 0.62) whiteout(0.95 * (1 - (tau - 0.34) / 0.28));
    if (shake > 0) tear(screen, shake * 0.7, Math.floor(t * 30));
    return tau;
  }

  const ussr = side === 'ussr';
  const words = big
    ? { name: weapon.name, yield: ussr ? 'YIELD: 50 MT' : 'YIELD: ALL OF IT', end: ussr ? 'THE PLAN IS FULFILLED' : 'THAT SHOULD SETTLE IT' }
    : { name: weapon.name, yield: 'YIELD: 20 KT', end: ussr ? 'RADIATION IS WITHIN PLAN' : 'DUCK. NOW COVER.' };

  function overlay(x, y, scale, t, tau) {
    const W2 = w * scale, H2 = h * scale;
    if (tau >= 0 && tau < 0.34) return;
    cameraFurniture(side, x, y, W2, H2, t);
    const low = y + H2 - (big ? 20 : 10);
    if (tau < 0) {
      tag(words.name, x + 8, low, WHITE);
      if (big) tag(ussr ? 'ALTITUDE 4,000 M' : 'ALTITUDE 13,000 FT', x + W2 - 8, low, AMBER, 'right');
    } else {
      if (tau > 0.7) tag(words.yield, x + 8, low, WHITE);
      if (tau > 1.1 && spec.count) tag('CAUGHT: ' + spec.count, x + W2 - 8, low, AMBER, 'right');
      if (tau > (big ? 3.6 : 2.4)) {
        if (big) {
          const width = textWidth(words.end, 3);
          rect(x + (W2 - width) / 2 - 8, y + 34, width + 16, 29, BG);
          drawTextC(words.end, x + W2 / 2, y + 38, AMBER, 3);
        } else tag(words.end, x + (W2 >> 1), y + 15, CYAN, 'centre');
      }
    }
  }

  const cues = big
    ? [{ at: 0.1, name: 'filmWhistle' }, { at: T0, name: 'filmNuke' }, { at: T0 + 1.35, name: 'filmShock' }, { at: T0 + 2.2, name: 'geiger' }]
    : [];

  return {
    kind: big ? 'finisher' : 'nuke', duration, spec, cues, T0,
    show(t, x, y) {
      const tau = render(t);
      const scale = big ? 2 : 1;
      blit(screen, x, y, scale);
      overlay(x, y, scale, t, tau);
    },
  };
}
