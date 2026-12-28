// One intercept, replayed for the console screen: the launch, the run in, the
// hit and whatever is left. The camera flies with the target (+x is ahead), so
// the air, the smoke and the ground all stream backwards.

import { AMBER, WHITE, CYAN, RED } from '../render.js';
import {
  R, col, add, sub, mul, lerp, norm, cross, len, rot, clamp01, ease, hash, createTarget, makeCam, line3, puff,
} from './raster.js';
import { placePoint } from './mesh.js';
import { landscape, fogFor } from './land.js';
import {
  getModel, lighting, drawParts, drawMissile, breakXf, partAt, centreOf, bezier, flame, trail, explosion, burning,
  parachutes, blit, cameraFurniture, crosshair, tag, spread,
} from './stage.js';

const LAUNCH = 0.45;           // the missile leaves the rail
const CHASE = 0.9;             // cut to riding behind it
const HIT = 1.45;
const PULL = HIT + 1.15;       // slow motion ends, camera pulls back
export const DURATION = 3.9;
const AIR = [-160, 0, 0];      // how the air passes, in the target's frame

// Time since the hit, in the world: it crawls just after.
export const tauAt = (t) => (t < HIT ? t - HIT : t < PULL ? (t - HIT) * 0.3 : (PULL - HIT) * 0.3 + (t - PULL) * 1.5);

const BIRDS = new Set(['goose']);
const SAUCERS = new Set(['saucer', 'hopper', 'abductor', 'impostor', 'orb', 'spinlet']);

export function createIntercept(spec, w = 231, h = 109) {
  const { side, seed = 0 } = spec;
  const hurt = spec.hit === 'damage';
  const target = getModel(spec.target);
  const s = Math.max(4.5, Math.min(34, target.radius));
  const jet = spec.jet ? getModel(spec.jet) : null;
  const weapon = getModel(jet ? jet.aam : spec.weapon);
  const screen = createTarget(w, h);
  const boss = !!target.report;
  // Tall things need the camera further back on a wide, shallow screen.
  const fit = Math.max(1, (target.size[1] / s) * 1.5);
  const det = [-target.size[0] * (boss ? 0.3 : 0.17), target.centre[1] + target.size[1] * 0.02, target.size[2] * 0.07];

  const targetRot = (t) => (SAUCERS.has(spec.target)
    ? rot(t * 2.4, Math.sin(t * 2) * 0.07, Math.sin(t * 2.7) * 0.1)
    : rot(0, 0, Math.sin(t * 1.4 + seed) * (BIRDS.has(spec.target) ? 0.2 : 0.028)));
  const targetPos = (t) => [0, Math.sin(t * 2.1 + seed) * s * 0.012, 0];

  // ---- who fires, and along what path
  const jetPos = (t) => [-(s * 1.6 + 80) + t * 8, -7 - s * 0.1, s * 0.7 + 16];
  const jetRot = (t) => rot(0, 0, Math.sin(t * 2.3) * 0.05 + ease((t - LAUNCH - 0.25) / 0.6) * 0.45);
  const store = jet ? jet.stores[0] : [0, 0, 0];
  const from = jet ? add(jetPos(LAUNCH), store) : add(det, [-250, -185, -55]);
  const via = jet ? add(from, [62, -2.5, 0]) : add(det, [-145, -6, -8]);
  const weaponAt = (t) => {
    if (jet) {
      if (t <= LAUNCH) return add(jetPos(t), store);
      return bezier(from, via, det, Math.pow(clamp01((t - LAUNCH) / (HIT - LAUNCH)), 1.6));
    }
    return bezier(from, via, det, Math.pow(clamp01((t + 0.55) / (HIT + 0.55)), 1.15));
  };
  const weaponDir = (t) => {
    if (jet && t <= LAUNCH + 0.02) return [1, 0, 0];
    const u = Math.min(t, HIT - 0.012);
    return norm(sub(weaponAt(u + 0.01), weaponAt(u)));
  };

  function camera(t) {
    if (t < CHASE) {
      if (jet) {
        const J = jetPos(t), L = jet.size[0], u = t / CHASE;
        return [add(J, [L * (0.95 - u * 0.4), L * (0.28 - u * 0.05), L * (1.18 + u * 0.14)]), add(J, [L * (0.04 + u * 0.3), -1.4, 0]), 40];
      }
      const m = weaponAt(t), L = weapon.size[0];
      return [add(m, [L * 0.8 - (t - 0.4) * 17, L * 0.24, L * 1.5]), add(m, [0.5, 0, 0]), 40];
    }
    if (t < HIT) {
      const m = weaponAt(t), d = weaponDir(t), L = Math.max(3.2, weapon.size[0]);
      const sideways = norm(cross(d, [0, 1, 0]));
      const pos = add(add(add(m, mul(d, -L * 2.5)), mul(sideways, L * 0.8)), [0, L * 0.65, 0]);
      return [pos, lerp(add(m, mul(d, L * 3)), [0, 0, 0], 0.7), 44];
    }
    if (t < PULL) {
      const u = ease((t - HIT) / (PULL - HIT));
      const C = mul(det, 0.5);
      const th = 2.05 - u * 1.0, dist = s * fit * (2.45 + u * 0.45), high = s * (0.2 + u * 0.4);
      return [add(C, [Math.cos(th) * dist, high, Math.sin(th) * dist]), C, 42];
    }
    const u = ease((t - PULL) / (DURATION - PULL));
    const C = hurt ? mul(det, 0.3) : [-s * 0.35 * u, -s * 0.3 * u, 0];
    const th = 1.05 - u * 0.28, dist = s * fit * (2.9 + (hurt ? 0.3 : 1.7) * u), high = s * (0.6 + 0.25 * u);
    return [add(C, [Math.cos(th) * dist, high, Math.sin(th) * dist]), C, 42];
  }

  // ---- what comes apart, and how
  const burn = target.parts.map((p) => p.name).filter((n) => /^(eng|body|aft|disc|store|core)/.test(n)).slice(seed % 2, (seed % 2) + 2);
  const xfOf = (part, i, t, tau) => {
    const at = Math.min(t, HIT + 0.2);
    const base = { rot: targetRot(at), pos: targetPos(at) };
    return hurt ? base : breakXf(target, part, i, base, tau - 0.05, { seed });
  };

  function render(t) {
    const tau = tauAt(t);
    const [pos, look, fov] = camera(t);
    const jitter = tau > 0 && tau < 0.12 ? (0.12 - tau) * s * 0.5 : 0;
    const cam = makeCam(add(pos, mul(spread(Math.floor(t * 60)), jitter)), look, fov, screen);
    const fog = fogFor(side);
    landscape(screen, cam, side, { scroll: t * 230 + seed * 97 });
    const o = lighting(side);
    const hot = tau >= 0 && tau < 0.09;

    // Contrails from the engines, until something is wrong with them.
    if (tau < 0.02 && !SAUCERS.has(spec.target)) {
      target.exhaust.forEach((e, k) => {
        for (let n = 14; n >= 1; n--) {
          puff(screen, cam, add(placePoint(target.parts[0].mesh, { rot: targetRot(t), pos: targetPos(t) }, e), [-n * s * 0.11, 0, (hash(n + k * 31) - 0.5) * n * s * 0.006]), s * (0.022 + n * 0.0042), R.WHITE, 0.72, 0.5 - n * 0.032, n + k);
        }
      });
    }

    drawParts(screen, cam, target, (p, i) => xfOf(p, i, t, tau), hot ? { ...o, ambient: 0.75 } : o);
    if (boss) {
      target.exhaust.forEach((e, k) => {
        const thr = partAt(target, 'thrusters');
        if (thr) flame(screen, cam, placePoint(thr.mesh, xfOf(thr, 0, t, tau), e), [0, -1, 0], s * 0.09, Math.floor(t * 24) + k);
      });
    }

    if (jet) {
      const xf = { rot: jetRot(t), pos: jetPos(t) };
      drawParts(screen, cam, jet, xf, o, (name) => !(jet.bay || []).includes(name) || (t > 0.12 && t < LAUNCH + 0.35));
      jet.exhaust.forEach((e, k) => flame(screen, cam, placePoint(jet.parts[0].mesh, xf, e), [-1, 0, 0], t > LAUNCH ? 1.7 : 1.1, Math.floor(t * 30) + k));
      jet.stores.forEach((at, k) => {
        if (k === 0) return;
        drawMissile(screen, cam, weapon, placePoint(jet.parts[0].mesh, xf, at), [1, 0, 0], o, { motor: false });
      });
      if (t <= LAUNCH) drawMissile(screen, cam, weapon, placePoint(jet.parts[0].mesh, xf, store), [1, 0, 0], o, { motor: false });
    }

    if (tau < 0 && (!jet || t > LAUNCH)) {
      const m = weaponAt(t);
      trail(screen, cam, weaponAt, t, {
        from: jet ? LAUNCH : -0.5, step: 0.028, count: 40, drift: mul(AIR, 0.25), r0: weapon.size[0] * 0.09,
        grow: weapon.size[0] * (jet ? 0.55 : 0.42), alpha: jet ? 0.62 : 0.85, shade: 0.9, fade: jet ? 1.1 : 0.62, fog: null,
      });
      drawMissile(screen, cam, weapon, m, weaponDir(t), o, { sep: jet ? -1 : t - 0.55, roll: t * 3.4, seed: Math.floor(t * 30) });
    }

    if (tau >= 0) {
      const k = s / 22;
      explosion(screen, cam, det, tau, { s: hurt ? k * 0.7 : k * 1.15, seed, drift: [-s * 0.55, 0, 0] });
      if (hurt) {
        if (tau > 0.08) burning(screen, cam, det, s / 18, t, seed, [-s * 7, 0, 0]);
      } else if (tau > 0.1) {
        burn.forEach((name, n) => {
          const i = target.parts.findIndex((p) => p.name === name);
          const part = target.parts[i];
          if (tau > 0.1 + n * 0.08) burning(screen, cam, centreOf(part, xfOf(part, i, t, tau)), s / 22, t, seed + n * 9, [-s * 5.5, s * 0.6, 0]);
        });
        if (target.chutes) parachutes(screen, cam, side, target.chutes, add(det, [-s * 0.5 * tau, 0, 0]), tau - 0.35, s, o);
      }
    }
    return { tau, cam, fog };
  }

  function overlay(x, y, t, tau) {
    cameraFurniture(side, x, y, w, h, t);
    const low = y + h - 10;
    const left = x + 6, right = x + w - 6;
    if (t < CHASE) {
      tag(jet ? jet.name : weapon.name, left, low, WHITE);
      if (jet && t >= LAUNCH) tag(side === 'usa' ? 'FOX TWO' : 'PUSK!', right, low, AMBER, 'right');
      if (!jet && t > 0.55) tag(side === 'usa' ? 'SEPARATION' : 'STAGE 2', right, low, AMBER, 'right');
    } else if (t < HIT) {
      crosshair(x + (w >> 1), y + (h >> 1), AMBER);
      tag(target.name, left, low, WHITE);
      const range = Math.round(len(sub(weaponAt(t), det)) * 3.3);
      tag(range + ' FT', right, low, AMBER, 'right');
    } else if (t < PULL) {
      tag(target.name, left, low, WHITE);
      tag('REPLAY X0.3', right, low, CYAN, 'right');
    } else {
      const text = hurt ? (side === 'usa' ? 'HIT. NOT ENOUGH.' : 'HIT. MORE IS REQUIRED.')
        : (side === 'usa' ? 'SPLASH ONE' : 'TARGET IS DOWN') + (spec.pts ? '  +' + spec.pts : '');
      tag(text, x + (w >> 1), low, hurt ? RED : AMBER, 'centre');
    }
    if (spec.chain && tau > 0.15) tag('CHAIN X' + (spec.chain + 1), x + (w >> 1), y + 15, AMBER, 'centre');
  }

  return {
    kind: 'intercept', duration: DURATION, spec,
    show(t, x, y) {
      const { tau } = render(t);
      // The picture comes in like a set warming up.
      if (t < 0.14) {
        for (let row = 0; row < h; row++) {
          if (Math.abs(row - h / 2) > (t / 0.14) * h / 2 + 1) screen.c.fill(col(R.NIGHT, 0), row * w, (row + 1) * w);
        }
      }
      blit(screen, x, y);
      overlay(x, y, t, tau);
    },
  };
}
