// One scripted intercept, the same for every style, so the styles can be
// compared. Given the time into the cutscene it says where everything is.
// Nothing here draws.

import { rot, apply, headingOf, add, sub, mul, lerp, norm, len, cross } from './raster.js';
import { placePoint } from './mesh.js';
import { MODELS } from './models.js';

export const DURATION = 9.8;

// [seconds on screen, seconds in the world]: fast in, crawl through the hit.
const KEYS = [[0, 0], [2.2, 1.72], [4.2, 2.0], [7.0, 2.36], [9.8, 4.5]];
const W0 = 2.0;                 // the warhead goes off
const WB = W0 + 0.27;           // and the target comes to pieces

export function worldTime(real) {
  let i = 1;
  while (i < KEYS.length - 1 && real > KEYS[i][0]) i++;
  const [r0, w0] = KEYS[i - 1], [r1, w1] = KEYS[i];
  return { w: w0 + ((w1 - w0) * (real - r0)) / (r1 - r0), slow: (w1 - w0) / (r1 - r0) };
}

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const spread = (n) => {
  const y = hash(n) * 2 - 1, a = hash(n + 0.5) * Math.PI * 2, r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
};

export const SUBJECTS = {
  bomber: {
    model: 'bomber', track: 'T07', name: 'HEAVY BOMBER', alt: 34, speed: 30, det: [-3, 3, 11], chutes: 5, score: 100,
    // Each group flies off together: velocity and spin after the break.
    groups: [
      { parts: ['wingL', 'eng1', 'eng2', 'tankL'], v: [-7, 1, -5], w: [-0.7, 0.1, 0.15] },
      { parts: ['wingR'], v: [-12, 6, 9], w: [2.4, 0.6, -1.1] },
      { parts: ['eng3'], v: [-22, -3, 5], w: [0.5, 3, 4] },
      { parts: ['eng4', 'tankR'], v: [-16, 5, 13], w: [3, -2, 1] },
      { parts: ['nose', 'crew'], v: [4, -2, -1], w: [0.15, 0.2, -0.7] },
      { parts: ['aft', 'fin', 'tail', 'samovar', 'bombs'], v: [-9, -1, -2], w: [-0.4, -0.5, 0.55] },
    ],
    hits: [
      { part: 'wingR', title: 'RIGHT WING', sub: 'NOW OPTIONAL', at: 0.03 },
      { part: 'eng3', title: 'NO. 3 ENGINE', sub: 'RETIRED', at: 0.07, fire: true },
      { part: 'tankR', title: 'WING TANK', sub: 'NOW OUTSIDE', at: 0.11, fire: true },
      { part: 'bombs', title: 'BOMB BAY', sub: 'CLOSED EARLY', at: 0.16 },
      { part: 'samovar', title: 'SAMOVAR', sub: 'ALL TEA LOST', at: 0.21 },
      { part: 'crew', title: 'CREW OF 5', sub: 'REACHING FOR SILK', at: 0.25 },
    ],
  },
  kremlin: {
    model: 'kremlin', track: 'T23', name: 'THE FLYING KREMLIN', alt: 21, speed: 12, det: [9, 14, 17], look: 6, chutes: 8, score: 1500,
    groups: [
      { parts: ['domeC'], v: [-4, 16, 9], w: [2.5, 1, 1.5] },
      { parts: ['towerNE'], v: [6, -1, -7], w: [-0.9, 0, -0.8] },
      { parts: ['towerSE', 'wallE'], v: [7, -2, 6], w: [0.7, 0.2, -0.9] },
      { parts: ['thrusters', 'fuel'], v: [-5, -13, 1], w: [0.3, 0.4, 0.5] },
      { parts: ['domeA'], v: [-3, 7, -2], w: [-0.5, 0.4, 0.8] },
      { parts: ['domeB', 'domeD', 'hall', 'committee'], v: [-4, -1, 0], w: [0.12, 0, 0.18] },
      { parts: ['rock', 'wallN', 'wallS', 'wallW', 'towerNW', 'towerSW'], v: [-5, -5, 0], w: [-0.18, 0.05, -0.22] },
    ],
    hits: [
      { part: 'domeC', title: 'ONION DOME 3', sub: 'DEPARTED', at: 0.03 },
      { part: 'towerSE', title: 'EAST TOWER', sub: 'SEEKING ASYLUM', at: 0.07, fire: true },
      { part: 'hall', title: 'GIFT SHOP', sub: 'CLOSED', at: 0.11 },
      { part: 'committee', title: 'COMMITTEE', sub: 'ADJOURNED', at: 0.16 },
      { part: 'fuel', title: 'FUEL SUPPLY', sub: 'NATIONALIZED', at: 0.21, fire: true },
      { part: 'thrusters', title: 'THRUSTERS', sub: 'ON STRIKE', at: 0.25 },
    ],
  },
  saucer: {
    model: 'saucer', track: 'T31', name: 'VISITOR', alt: 45, speed: 44, det: [-2, 3, 7], chutes: 1, score: 150,
    groups: [
      { parts: ['dome'], v: [-13, 11, 3], w: [1.5, 2, 3] },
      { parts: ['disc'], v: [-5, -3, -3], w: [-3.4, 1.2, -0.6] },
      { parts: ['belly', 'orb'], v: [-2, -10, 1], w: [1, 0.5, 2] },
      { parts: ['legs'], v: [-10, -12, 6], w: [2, 1, -2] },
      { parts: ['pilot'], v: [1, 6, -1], w: [0, 1.5, 0] },
      { parts: ['cup'], v: [-8, 8, 10], w: [5, 3, 4] },
    ],
    hits: [
      { part: 'dome', title: 'CANOPY', sub: 'NOW A SKYLIGHT', at: 0.03 },
      { part: 'disc', title: 'HULL', sub: 'VENTILATED', at: 0.08 },
      { part: 'orb', title: 'POWER ORB', sub: 'NOT FROM HERE', at: 0.13, fire: true },
      { part: 'cup', title: 'CUPHOLDER', sub: 'EMPTY', at: 0.19 },
      { part: 'pilot', title: 'PILOT', sub: 'ANNOYED', at: 0.24 },
    ],
  },
};

export function sceneAt(subjectId, real) {
  const S = SUBJECTS[subjectId];
  const M = MODELS[S.model];
  const { w, slow } = worldTime(real);
  const s = Math.max(0.78, M.radius / 21);
  const up = [0, S.look || 0, 0];
  const vel = [S.speed, 0, 0];
  const T = (t) => [S.speed * t, Math.sin(t * 2.1) * (subjectId === 'saucer' ? 2.4 : 0.35), subjectId === 'saucer' ? Math.sin(t * 1.3) * 2 : 0];
  const baseRot = (t) => (subjectId === 'saucer'
    ? rot(t * 2.6, Math.sin(t * 2) * 0.06, Math.sin(t * 2.7) * 0.1)
    : rot(0, 0, Math.sin(t * 1.4) * 0.025));

  // The missile runs in from behind on the side the camera favours.
  const clos = [46, -6, -27];
  const missileDir = norm(add(vel, clos));
  const missilePos = (t) => add(add(T(t), S.det), mul(clos, t - W0));
  const mh = headingOf(missileDir);
  const missileRot = rot(mh.yaw, mh.pitch, t2roll(w));
  const boom = (tau) => add(add(T(W0), S.det), [S.speed * 0.5 * tau, 0, 0]);
  const tau = w - W0;

  // Where each part is now.
  const groupOf = new Map();
  for (const g of S.groups) {
    const members = [...M.parts, ...M.inner].filter((p) => g.parts.includes(p.name));
    const pivot = members.reduce((a, p) => add(a, mul(p.mesh.c, 1 / members.length)), [0, 0, 0]);
    for (const p of members) groupOf.set(p.name, { ...g, pivot });
  }
  const xfFor = (name, t) => {
    const g = groupOf.get(name);
    const xf = { rot: baseRot(Math.min(t, WB)), pos: T(t) };
    if (subjectId === 'saucer') xf.rot = baseRot(Math.min(t, WB + (t - WB) * 0.2));
    const u = t - WB;
    if (u > 0 && g) {
      xf.pivot = g.pivot;
      xf.d = add(mul(g.v, u), [-3 * u * u, -4.5 * u * u, 0]);
      xf.drot = rot(g.w[1] * u, g.w[2] * u, g.w[0] * u);
    }
    return xf;
  };
  const place = (p, extra) => ({ name: p.name, mesh: p.mesh, xf: xfFor(p.name, w), glassy: p.glassy, engine: p.engine, ...extra });
  const hitFor = (name) => S.hits.find((h) => h.part === name && tau >= h.at);
  const solids = M.parts.map((p) => place(p, { hit: hitFor(p.name) ? clamp01(1 - (tau - hitFor(p.name).at) / 0.5) : 0, damaged: !!hitFor(p.name) }));
  const inner = M.inner.map((p) => place(p, { damaged: !!hitFor(p.name) }));

  const labels = S.hits.filter((h) => tau >= h.at).map((h) => {
    const p = [...M.parts, ...M.inner].find((q) => q.name === h.part);
    return { ...h, anchor: placePoint(p.mesh, xfFor(h.part, w), p.mesh.c), age: real - realOf(W0 + h.at) };
  });

  // ------------------------------------------------------------ particles
  const puffs = [];
  const streaks = [];
  const mine = [];
  if (tau < 0) {
    mine.push({ name: 'missile', mesh: MODELS.missile.parts[0].mesh, xf: { rot: missileRot, pos: missilePos(w) } });
    puffs.push({ pos: sub(missilePos(w), mul(missileDir, 4.9)), r: 0.55 + hash(Math.floor(real * 30)) * 0.3, heat: 1, alpha: 1 });
  }
  for (let k = 1; k <= 46; k++) {           // missile smoke
    const t = Math.min(w, W0) - k * 0.034;
    if (t < 0) break;
    const age = w - t;
    puffs.push({ pos: sub(missilePos(t), mul(missileDir, 5.4)), r: 0.25 + age * 1.8, smoke: 0.85 - hash(k) * 0.15, alpha: 0.7 - age * 0.5 });
  }
  for (const p of solids) {                 // contrails
    if (!p.engine || (p.damaged && tau > 0.05)) continue;
    const tailAt = [p.mesh.c[0] - 3.6, p.mesh.c[1], p.mesh.c[2]];
    const from = placePoint(p.mesh, p.xf, tailAt);
    for (let k = 1; k < 28; k++) puffs.push({ pos: add(from, [-k * 1.5, 0, (hash(k + p.engine) - 0.5) * k * 0.05]), r: 0.35 + k * 0.05, smoke: 0.95, alpha: 0.42 - k * 0.014 });
  }
  for (const pt of M.thrusters || []) {     // the Kremlin stays up somehow
    const xf = xfFor('thrusters', w);
    const n = Math.floor(real * 24);
    for (let k = 0; k < 4; k++) {
      puffs.push({ pos: placePoint(MODELS.kremlin.parts.at(-1).mesh, xf, add(pt, [0, -k * 1.7, 0])), r: 1.5 - k * 0.22 + hash(n + k) * 0.4, heat: 0.95 - k * 0.2, alpha: tau > 0.3 ? 0.25 : 0.9 });
    }
  }
  if (tau >= 0) {
    if (tau < 0.025) puffs.push({ pos: boom(tau), r: 3.2 * s, heat: 1, alpha: 0.9 });
    for (let i = 0; i < 44; i++) {          // fireball, then its smoke
      const d = spread(i + 3), mag = 0.35 + hash(i + 40) * 0.65;
      const out = 10 * mag * (1 - Math.exp(-tau * 6)) + tau * 2;
      const heat = 1 - tau * 1.5 - mag * 0.25;
      puffs.push({
        pos: add(boom(tau), mul(d, out * s * 0.85)),
        r: (0.3 + 1.8 * (1 - Math.exp(-tau * 3.5))) * (0.6 + hash(i) * 0.7) * s,
        ...(heat > 0.12 ? { heat } : { smoke: 0.35 + hash(i + 9) * 0.3 }),
        alpha: clamp01(1.15 - tau * 0.55),
      });
    }
    if (tau < 0.9) {                        // warhead fragments
      for (let i = 0; i < 130; i++) {
        const d = spread(i + 101), sp = 55 + hash(i + 7) * 75;
        const p = add(boom(tau), mul(d, (sp * tau) / (1 + tau * 1.6)));
        streaks.push({ a: sub(p, mul(d, Math.min(sp * tau, 2.4))), b: p, heat: 1 - tau });
      }
    }
  }
  for (const h of S.hits) {                 // things on fire
    if (!h.fire || tau < h.at) continue;
    const p = [...M.parts, ...M.inner].find((q) => q.name === h.part);
    for (let k = 0; k < 16; k++) {
      const t = w - k * 0.045;
      if (t < W0 + h.at) break;
      const n = Math.floor(w * 40) - k;
      puffs.push({
        pos: add(placePoint(p.mesh, xfFor(h.part, t), p.mesh.c), [-(w - t) * (S.speed + 6), (hash(n) - 0.3) * k * 0.2, (hash(n + 5) - 0.5) * k * 0.25]),
        r: 0.9 + k * 0.17,
        ...(k < 5 ? { heat: 1 - k * 0.16 } : { smoke: 0.3 + hash(n) * 0.2 }),
        alpha: 0.95 - k * 0.055,
      });
    }
  }

  // ------------------------------------------------------------ parachutes
  const chutes = [];
  for (let i = 0; i < S.chutes; i++) {
    const u = w - (WB + 0.2 + i * 0.16);
    if (u <= 0) continue;
    const d = spread(i + 61);
    const pos = add(T(WB), [(i % 3) * 6 - 6 + d[0] * 14 * (1 - Math.exp(-u * 2)) + S.speed * 0.35 * u,
      -2 - u * 3.2 + 8 * (1 - Math.exp(-u * 2.5)), d[2] * 20 * (1 - Math.exp(-u * 1.5))]);
    const open = ease(u / 0.35);
    chutes.push({ name: 'chute', mesh: MODELS.chute.parts[0].mesh, xf: { rot: rot(0, Math.sin(w * 3 + i) * 0.18 * open, Math.cos(w * 2.3 + i * 2) * 0.12), pos }, open });
  }

  // ------------------------------------------------------------ camera
  let cam, shot;
  if (real < 2.2) {
    shot = 'chase';
    const mp = missilePos(w);
    const side = norm(cross(missileDir, [0, 1, 0]));
    cam = { pos: add(add(mp, mul(missileDir, -22)), add(mul(side, 8), [0, 5.5, 0])), target: lerp(add(mp, mul(missileDir, 14)), T(w), 0.6), fov: 46 };
  } else {
    let th, dist, high, C, fov = 42;
    if (real < 4.2) {
      shot = 'bullet';
      const u = ease((real - 2.2) / 2);
      th = 2.1 - 0.85 * u; dist = 50 - 12 * u; high = 3 + 7 * u;
      C = add(add(T(w), mul(S.det, 0.5)), up);
    } else if (real < 7.0) {
      shot = 'damage';
      const u = ease((real - 4.2) / 2.8);
      th = 1.25 - 0.55 * u; dist = 40 + 9 * u; high = 12 + 8 * u;
      C = add(add(T(w), mul(S.det, 0.25)), up);
    } else {
      shot = 'breakup';
      const u = ease((real - 7) / 2.8);
      th = 0.7 - 0.35 * u; dist = 52 + 42 * u; high = 20 - 9 * u;
      C = add(add(T(WB), [S.speed * (w - WB) * 0.55, -(w - WB) * 3.5, 0]), up);
    }
    cam = { pos: add(C, mul([Math.cos(th) * dist, high, Math.sin(th) * dist], s)), target: C, fov };
  }

  const frac = clamp01(tau / 0.3);
  return {
    real, w, tau, slow, shot, s, subject: S, id: subjectId,
    cam, solids, inner, mine, chutes, puffs, streaks, labels,
    centre: T(Math.min(w, WB)), det: add(T(W0), S.det), burst: tau >= 0 ? boom(tau) : null,
    missile: { pos: missilePos(Math.min(w, W0)), dir: missileDir, from: missilePos(0), live: tau < 0 },
    hull: Math.round(100 - 100 * ease(frac)),
    range: tau < 0 ? len(sub(missilePos(w), add(T(w), S.det))) : 0,
  };
}

const t2roll = (w) => w * 3.2;
function realOf(w) {
  let i = 1;
  while (i < KEYS.length - 1 && w > KEYS[i][1]) i++;
  const [r0, w0] = KEYS[i - 1], [r1, w1] = KEYS[i];
  return r0 + ((r1 - r0) * (w - w0)) / (w1 - w0);
}

export { apply };
