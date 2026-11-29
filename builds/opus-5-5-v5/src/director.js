// Wave spawning and the difficulty ramp.
//
// Level 1 is the only calm level. From level 2 each level raises the bomber spawn rate
// by 11% and bomber speed by 6%, and levels 2-7 each bring one new threat:
//   2 fast bomber, 3 raids that split, 4 static bombers, 5 attacks on your bases,
//   6 missile carriers, 7 bigger raids (sometimes led by a static bomber), 8+ caps rise.
// The wait for the next bomber is held in "level-1 seconds" and drains faster at
// higher levels. A raid counts one spawn per bomber, so raids never raise the rate.

import {
  SCOPE, K, TUNE, spawnTrack, dist, emit, goalObj,
} from './units.js';

export const RAMP = {
  rate: 1.09,            // spawn rate step per level, levels 2-7
  lateRate: 1.22,        // spawn rate step per level from lateFrom on
  lateFrom: 8,
  speed: 1.06,
  interval: 14.5,        // seconds between bombers at level 1
  minTravel: 26.5,       // seconds from appearing to reaching its goal (rule: >= 25)
  firstTravel: 31,
  carrierTravel: 38,     // carriers need room to be stopped before they launch
  carrierFlight: 7,      // seconds the fast missile flies, when there is room
  unlock: { fast: 2, raid: 3, static: 4, sites: 5, carrier: 6, bigRaid: 7 },
  raidChance: 0.22,
  fastChance: 0.18,
  staticChance: 0.16,
  carrierChance: 0.16,
  siteChance: 0.28,
  bigRaidChance: 0.45,
  airlinerGap: 14,
  spacing: 20,           // px between raid neighbours (rule: <= 0.1 R)
};

export const LEVEL_SECONDS = 60;
export const INTRO_ORDER = ['fast', 'raid', 'static', 'sites', 'carrier', 'bigRaid'];

// Spawn rate relative to level 1. A gentler step while the new threats arrive
// (levels 2-7), a steeper one once they are all in (8+). See BUILD_NOTES.md.
export const rateAt = (level) => {
  let r = 1;
  for (let L = 2; L <= level; L++) r *= L < RAMP.lateFrom ? RAMP.rate : RAMP.lateRate;
  return r;
};
export const speedAt = (level) => TUNE.bomberSpeed * Math.pow(RAMP.speed, level - 1);
export const intervalAt = (level) => RAMP.interval / rateAt(level);

export function createDirector(g) {
  return {
    wait: 6,
    nextAirliner: 14,
    bombers: 0,
    airliners: 0,
    sinceRaid: 9,
    introduced: new Set(),
    raidSeq: 0,
    sleighAt: g && g.rng() < 0.6 ? 230 + g.rng() * 200 : Infinity,
    sleighDone: false,
  };
}

const rimPoint = (a, r) => ({ x: SCOPE.cx + Math.cos(a) * r, y: SCOPE.cy + Math.sin(a) * r });

// Candidate goals. Cities always; sites, bases and radars when the bomber is sent at one.
function goalsOf(g, type) {
  const out = [];
  if (type === 'city') g.cities.forEach((o, i) => { if (o.alive) out.push({ goal: { type: 'city', i }, o }); });
  else {
    g.sites.forEach((o, i) => { if (!o.out) out.push({ goal: { type: 'site', i }, o }); });
    g.bases.forEach((o, i) => { if (!o.out) out.push({ goal: { type: 'base', i }, o }); });
    g.radars.forEach((o, i) => { if (!o.out) out.push({ goal: { type: 'radar', i }, o }); });
  }
  return out;
}

// Distance from point c to the segment p-q.
function segDist(p, q, c) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len2 = dx * dx + dy * dy || 1;
  const u = Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / len2));
  return Math.hypot(p.x + dx * u - c.x, p.y + dy * u - c.y);
}

// A course that flies straight over some other city would set off that city's alarm
// for nothing, so courses keep clear of everything but their own goal.
function clearPath(g, p, o) {
  for (const c of g.cities) {
    if (c === o || !c.alive) continue;
    if (segDist(p, o, c) < 26) return false;
  }
  if (g.level >= 5) {
    for (const s of [...g.sites, ...g.bases, ...g.radars]) {
      if (s !== o && segDist(p, o, s) < 16) return false;
    }
  }
  return true;
}

// Pick a goal and an entry bearing that leave enough time to react.
function plotCourse(g, speed, minTravel, type = 'city', near = null) {
  let list = goalsOf(g, type);
  if (!list.length) list = goalsOf(g, 'city');
  const rim = SCOPE.r - 4;
  const need = speed * minTravel;
  let best = null;
  for (let tries = 0; tries < 120; tries++) {
    const { goal, o } = list[Math.floor(g.rng() * list.length)];
    const a = near === null ? g.rng() * Math.PI * 2 : near + (g.rng() - 0.5) * 0.5;
    const p = rimPoint(a, rim);
    const d = dist(p.x, p.y, o.x, o.y);
    const clear = tries > 100 || clearPath(g, p, o);
    if (clear && (!best || d > best.d)) best = { goal, o, a, d };
    if (d >= need && clear) return { goal, o, a, d };
  }
  // Fall back to the longest run available: enter from the far side.
  for (const { goal, o } of list) {
    const a = Math.atan2(SCOPE.cy - o.y, SCOPE.cx - o.x);
    const p = rimPoint(a, rim);
    const d = dist(p.x, p.y, o.x, o.y);
    if (d > best.d) best = { goal, o, a, d };
  }
  return best;
}

const bomberReply = (g) => (g.rng() < 0.18 ? 'GARBLED' : 'NO REPLY');

function logSpawn(g, t, extra = {}) {
  g.log.push({
    type: 'bomber', kind: t.kind, t: g.time, level: g.level, speed: t.speed,
    travel: t.remaining / t.speed, goal: t.goal ? t.goal.type : null, ...extra,
  });
}

function startAt(g, a) {
  const dew = g.ups.has('dew') ? TUNE.dewExtra : 0;
  return rimPoint(a, SCOPE.r - 4 + dew);
}

function introduce(g, d, what, track) {
  if (d.introduced.has(what)) return;
  d.introduced.add(what);
  g.log.push({ type: 'unlock', what, t: g.time, level: g.level });
  emit(g, 'introduce', { what, track });
}

// ---------------------------------------------------------------- spawners

export function spawnSingle(g, d, { kind = 'bomber', goalType = 'city' } = {}) {
  const first = d.bombers === 0;
  const base = speedAt(g.level) * (0.97 + g.rng() * 0.06);
  let speed = kind === 'fast' ? base * TUNE.fastMul : base;
  const course = plotCourse(g, speed, first ? RAMP.firstTravel : RAMP.minTravel, goalType);
  speed = Math.min(speed, course.d / RAMP.minTravel);
  const p = startAt(g, course.a);
  const t = spawnTrack(g, {
    kind, x: p.x, y: p.y, toX: course.o.x, toY: course.o.y, speed, goal: course.goal,
    // The first bomber always answers "NO REPLY", to teach the clear case.
    reply: first || kind === 'fast' ? 'NO REPLY' : bomberReply(g),
  });
  t.entry = { x: t.x, y: t.y };
  d.bombers++;
  logSpawn(g, t);
  if (kind === 'fast') {
    emit(g, 'fastBomber', { track: t });
    introduce(g, d, 'fast', t);
  }
  if (kind === 'static') {
    emit(g, 'staticBomber', { track: t });
    introduce(g, d, 'static', t);
  }
  if (goalType !== 'city') {
    emit(g, 'siteAttack', { track: t });
    introduce(g, d, 'sites', t);
  }
  return [t];
}

// One tight formation. `sizes` lists the groups; each group is a vic that splits.
export function spawnRaid(g, d, sizes = [3], { staticLead = false } = {}) {
  const base = speedAt(g.level) * (0.97 + g.rng() * 0.06);
  const made = [];
  let firstA = null;
  sizes.forEach((size, gi) => {
    const near = firstA === null ? null : firstA + (gi % 2 ? 1 : -1) * (0.32 + 0.1 * Math.ceil(gi / 2));
    const course = plotCourse(g, base, RAMP.minTravel + 2, 'city', near);
    if (firstA === null) firstA = course.a;
    const speed = Math.min(base, course.d / RAMP.minTravel);
    const lead = startAt(g, course.a);
    const ux = (course.o.x - lead.x) / course.d;
    const uy = (course.o.y - lead.y) / course.d;
    const nx = -uy;
    const ny = ux;
    const s = RAMP.spacing;
    const offsets = size === 1 ? [[0, 0]]
      : size === 2 ? [[0, 0], [-s * 0.866, (g.rng() < 0.5 ? 1 : -1) * s * 0.5]]
        : [[0, 0], [-s * 0.866, s * 0.5], [-s * 0.866, -s * 0.5]];
    const travel = course.d / speed;
    const raid = {
      id: ++d.raidSeq, size, goal: course.goal, split: false,
      splitTime: g.time + travel * (0.35 + g.rng() * 0.2),
    };
    // One wing breaks hard, the other more gently, toward their own sides.
    const big = (72 + g.rng() * 8) * (Math.PI / 180);
    const small = (38 + g.rng() * 10) * (Math.PI / 180);
    const hardFirst = g.rng() < 0.5;
    offsets.forEach(([fwd, side], k) => {
      const x = lead.x + ux * fwd + nx * side;
      const y = lead.y + uy * fwd + ny * side;
      const kind = staticLead && gi === 0 && k === 0 ? 'static' : 'bomber';
      const t = spawnTrack(g, {
        kind, x, y, toX: x + ux * 100, toY: y + uy * 100, speed, goal: course.goal,
        remaining: course.d - fwd, reply: 'NO REPLY', raid,
      });
      t.entry = { x: t.x, y: t.y };
      t.raidState = 'formation';
      const sgn = Math.sign(side) || 1;
      t.turn = k === 0 ? 0 : sgn * (size === 2 ? big * 0.88 : (k === 1) === hardFirst ? big : small);
      t.dogleg = 8 + g.rng() * 3;
      made.push(t);
      d.bombers++;
      logSpawn(g, t, { raid: raid.id, splitTime: raid.splitTime });
    });
  });
  const total = sizes.reduce((a, b) => a + b, 0);
  emit(g, 'raid', { tracks: made, size: total, staticLead });
  if (total > 3) introduce(g, d, 'bigRaid', made[0]);
  else introduce(g, d, 'raid', made[0]);
  if (staticLead) emit(g, 'staticBomber', { track: made[0], leading: true });
  return made;
}

export function spawnCarrier(g, d) {
  let speed = speedAt(g.level) * (0.95 + g.rng() * 0.06);
  const course = plotCourse(g, speed, RAMP.carrierTravel, 'city');
  speed = Math.min(speed, course.d / RAMP.carrierTravel);
  const v = speed;
  const d0 = course.d;
  const flightFrac = 1 - 1 / TUNE.missileMul;
  let launch = Math.min(v * TUNE.missileMul * RAMP.carrierFlight, d0 - 15 * v, (d0 - 25 * v) / flightFrac);
  launch = Math.max(launch, 2 * v);
  const p = startAt(g, course.a);
  const t = spawnTrack(g, {
    kind: 'carrier', x: p.x, y: p.y, toX: course.o.x, toY: course.o.y, speed, goal: course.goal,
    reply: 'NO REPLY', launchDist: launch,
  });
  t.entry = { x: t.x, y: t.y };
  d.bombers++;
  logSpawn(g, t, {
    launchAfter: (t.remaining - launch) / speed,
    missileArrive: (t.remaining - launch) / speed + launch / (speed * TUNE.missileMul),
  });
  introduce(g, d, 'carrier', t);
  return [t];
}

export function spawnAirliner(g, d, { reply, landing } = {}) {
  const rim = SCOPE.r - 4;
  const speed = speedAt(Math.min(g.level, 6)) * (0.85 + g.rng() * 0.28);
  const r = reply || (g.rng() < 0.2 ? 'GARBLED' : 'FRIEND');
  const toCity = landing !== undefined ? landing : g.rng() < 0.35;
  let t;
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  if (toCity && alive.length) {
    const { c, i } = alive[Math.floor(g.rng() * alive.length)];
    const away = Math.atan2(SCOPE.cy - c.y, SCOPE.cx - c.x) + (g.rng() - 0.5) * 2.2;
    const p = rimPoint(away, rim);
    t = spawnTrack(g, {
      kind: 'airliner', x: p.x, y: p.y, toX: c.x, toY: c.y, speed, goal: { type: 'city', i }, reply: r,
    });
  } else {
    const a = g.rng() * Math.PI * 2;
    const b = a + Math.PI + (g.rng() - 0.5) * 1.5;
    const p = rimPoint(a, rim);
    const q = rimPoint(b, rim + 1);
    t = spawnTrack(g, { kind: 'airliner', x: p.x, y: p.y, toX: q.x, toY: q.y, speed, reply: r });
  }
  d.airliners++;
  g.log.push({ type: 'airliner', t: g.time, level: g.level, reply: r, landing: !!t.goal });
  return t;
}

// Zany: an unscheduled, very jolly overflight, north to south.
export function spawnSleigh(g, d) {
  const a = -Math.PI / 2 + (g.rng() - 0.5) * 0.8;
  const p = rimPoint(a, SCOPE.r - 4);
  const q = rimPoint(a + Math.PI + (g.rng() - 0.5) * 0.6, SCOPE.r);
  const t = spawnTrack(g, {
    kind: 'sleigh', x: p.x, y: p.y, toX: q.x, toY: q.y, speed: TUNE.bomberSpeed * 1.4, reply: 'FRIEND',
  });
  d.sleighDone = true;
  g.log.push({ type: 'sleigh', t: g.time, level: g.level });
  emit(g, 'sleigh', { track: t });
  return t;
}

// ---------------------------------------------------------------- schedule

const countKind = (g, kind) => g.tracks.filter((t) => t.kind === kind).length;

function chooseSpawn(g, d) {
  const L = g.level;
  const U = RAMP.unlock;
  const late = L >= 8;
  // One new threat per level: the first spawn after it unlocks shows it.
  const intro = INTRO_ORDER.find((k) => L >= U[k] && !d.introduced.has(k));
  if (intro) return intro;
  const r = () => g.rng();
  if (L >= U.raid && d.sinceRaid >= (late ? 2 : 3) && r() < RAMP.raidChance * (late ? 1.3 : 1)) {
    return L >= U.bigRaid && r() < RAMP.bigRaidChance ? 'bigRaid' : 'raid';
  }
  if (L >= U.carrier && countKind(g, 'carrier') < (late ? 2 : 1) && r() < RAMP.carrierChance) return 'carrier';
  if (L >= U.static && countKind(g, 'static') < (late ? 2 : 1) && r() < RAMP.staticChance) return 'static';
  if (L >= U.fast && countKind(g, 'fast') < (late ? 2 : 1) && r() < RAMP.fastChance) return 'fast';
  if (L >= U.sites && r() < RAMP.siteChance) return 'sites';
  return 'bomber';
}

function spawnPlanned(g, d, plan) {
  switch (plan) {
    case 'fast': return spawnSingle(g, d, { kind: 'fast' });
    case 'static': return spawnSingle(g, d, { kind: 'static' });
    case 'sites': return spawnSingle(g, d, { goalType: 'site' });
    case 'carrier': return spawnCarrier(g, d);
    case 'raid': return spawnRaid(g, d, [3]);
    case 'bigRaid': {
      const n = 4 + Math.floor(g.rng() * 3);
      const sizes = n === 4 ? [2, 2] : n === 5 ? [3, 2] : g.rng() < 0.5 ? [3, 3] : [2, 2, 2];
      return spawnRaid(g, d, sizes, { staticLead: g.rng() < 0.4 });
    }
    default: return spawnSingle(g, d);
  }
}

export function updateDirector(g, d, dt) {
  if (g.over) return;
  const L = g.level;

  d.wait -= dt * rateAt(L);
  if (d.wait <= 0) {
    const plan = chooseSpawn(g, d);
    const made = spawnPlanned(g, d, plan);
    const n = made.length;
    d.sinceRaid = n > 1 ? 0 : d.sinceRaid + 1;
    d.wait += n * RAMP.interval * (0.88 + g.rng() * 0.24);
  }

  if (g.time >= d.nextAirliner) {
    const out = countKind(g, 'airliner');
    if (out < 3) {
      // Level 1 script: an ordinary friend first, then one doubtful track to teach the fighter.
      if (d.airliners === 0) spawnAirliner(g, d, { reply: 'FRIEND', landing: false });
      else if (d.airliners === 1) spawnAirliner(g, d, { reply: 'GARBLED', landing: true });
      else spawnAirliner(g, d);
    }
    d.nextAirliner = g.time + RAMP.airlinerGap * (0.8 + g.rng() * 0.45);
  }

  if (!d.sleighDone && g.time >= d.sleighAt && L >= 3) spawnSleigh(g, d);
}

export { goalObj, K };
