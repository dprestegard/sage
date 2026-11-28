// Wave spawning and the difficulty ramp.
// Budget: each level raises bomber spawn rate by 7.5% and bomber speed by 6.5%.
// The wait for the next bomber is held in "level-1 seconds" and drains faster at higher
// levels, so the rate follows the level immediately. A raid of three counts as three
// bombers (it earns a triple wait), so raids never add to bombers per minute.

import { SCOPE, TUNE, spawnTrack, dist, emit } from './units.js';

export const RAMP = {
  rate: 1.075,
  speed: 1.065,
  interval: 14.5,          // seconds between bombers at level 1
  minTravel: 26.5,       // seconds from appearing to reaching a city (budget: >= 25)
  firstTravel: 31,
  raidLevel: 4,
  fastLevel: 3,
  raidChance: 0.2,
  fastChance: 0.2,
  airlinerGap: 14,
};

export const LEVEL_SECONDS = 60;

export const rateAt = (level) => Math.pow(RAMP.rate, level - 1);
export const speedAt = (level) => TUNE.bomberSpeed * Math.pow(RAMP.speed, level - 1);
export const intervalAt = (level) => RAMP.interval / rateAt(level);

export function createDirector() {
  return {
    wait: 6,                // level-1 seconds until the next bomber
    nextAirliner: 14,
    bombers: 0,
    airliners: 0,
    sinceRaid: 9,
    fastIntroduced: false,
  };
}

const rimPoint = (a, r) => ({ x: SCOPE.cx + Math.cos(a) * r, y: SCOPE.cy + Math.sin(a) * r });

// Pick a target city and an entry bearing that leave enough time to react.
function plotCourse(g, speed, minTravel) {
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  const rim = SCOPE.r - 4;
  const need = speed * minTravel;
  let best = null;
  for (let tries = 0; tries < 60; tries++) {
    const { c, i } = alive[Math.floor(g.rng() * alive.length)];
    const a = g.rng() * Math.PI * 2;
    const p = rimPoint(a, rim);
    const d = dist(p.x, p.y, c.x, c.y);
    if (!best || d > best.d) best = { city: i, a, d };
    if (d >= need) return { city: i, a, d };
  }
  // Fall back to the longest run available: enter from the far side.
  for (const { c, i } of alive) {
    const a = Math.atan2(SCOPE.cy - c.y, SCOPE.cx - c.x);
    const p = rimPoint(a, rim);
    const d = dist(p.x, p.y, c.x, c.y);
    if (d > best.d) best = { city: i, a, d };
  }
  return best;
}

function bomberReply(g) {
  return g.rng() < 0.18 ? 'GARBLED' : 'NO REPLY';
}

function spawnAttacker(g, o) {
  const dew = g.ups.has('dew') ? TUNE.dewExtra : 0;
  const rim = SCOPE.r - 4 + dew;
  const start = rimPoint(o.a, rim);
  const c = g.cities[o.city];
  const t = spawnTrack(g, {
    kind: o.kind,
    x: start.x,
    y: start.y,
    toX: c.x,
    toY: c.y,
    speed: o.speed,
    city: o.city,
    reply: o.reply,
  });
  g.log.push({
    type: 'bomber', kind: o.kind, t: g.time, level: g.level, speed: o.speed,
    travel: t.remaining / o.speed,
  });
  return t;
}

export function spawnBomberGroup(g, d, { size = 1, fast = false } = {}) {
  const first = d.bombers === 0;
  const base = speedAt(g.level) * (0.97 + g.rng() * 0.06);
  let speed = fast ? base * TUNE.fastMul : base;
  const minTravel = first ? RAMP.firstTravel : RAMP.minTravel;
  const course = plotCourse(g, speed, minTravel);
  // At very high levels the scope is only so big; the reaction time still holds.
  speed = Math.min(speed, course.d / RAMP.minTravel);
  const kind = fast ? 'fast' : 'bomber';
  const made = [];
  for (let k = 0; k < size; k++) {
    const offset = size === 1 ? 0 : (k - (size - 1) / 2) * 0.068;
    made.push(spawnAttacker(g, {
      kind,
      a: course.a + offset,
      city: course.city,
      speed,
      // The first bomber always answers "NO REPLY", to teach the clear case.
      reply: first ? 'NO REPLY' : fast || size > 1 ? 'NO REPLY' : bomberReply(g),
    }));
    d.bombers++;
  }
  if (size > 1) emit(g, 'raid', { tracks: made });
  if (fast) emit(g, 'fastBomber', { track: made[0] });
  return made;
}

export function spawnAirliner(g, d, { reply, landing } = {}) {
  const rim = SCOPE.r - 4;
  const speed = speedAt(g.level) * (0.85 + g.rng() * 0.28);
  const r = reply || (g.rng() < 0.2 ? 'GARBLED' : 'FRIEND');
  const toCity = landing !== undefined ? landing : g.rng() < 0.35;
  let t;
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  if (toCity && alive.length) {
    const { c, i } = alive[Math.floor(g.rng() * alive.length)];
    const away = Math.atan2(SCOPE.cy - c.y, SCOPE.cx - c.x) + (g.rng() - 0.5) * 2.2;
    const p = rimPoint(away, rim);
    t = spawnTrack(g, { kind: 'airliner', x: p.x, y: p.y, toX: c.x, toY: c.y, speed, city: i, reply: r });
  } else {
    const a = g.rng() * Math.PI * 2;
    const b = a + Math.PI + (g.rng() - 0.5) * 1.5;
    const p = rimPoint(a, rim);
    const q = rimPoint(b, rim + 1);
    t = spawnTrack(g, { kind: 'airliner', x: p.x, y: p.y, toX: q.x, toY: q.y, speed, reply: r });
  }
  d.airliners++;
  g.log.push({ type: 'airliner', t: g.time, level: g.level, reply: r });
  return t;
}

export function updateDirector(g, d, dt) {
  if (g.over) return;
  const L = g.level;

  d.wait -= (dt * rateAt(L));
  if (d.wait <= 0) {
    const fastOut = g.tracks.filter((t) => t.kind === 'fast').length;
    const fastCap = L >= 8 ? 2 : 1;
    let size = 1;
    let fast = false;
    if (L >= RAMP.fastLevel && !d.fastIntroduced) {
      fast = true;
      d.fastIntroduced = true;
    } else if (L >= RAMP.raidLevel && d.sinceRaid >= 3 && g.rng() < RAMP.raidChance) {
      size = 3;
    } else if (L >= RAMP.fastLevel && fastOut < fastCap && g.rng() < RAMP.fastChance) {
      fast = true;
    }
    spawnBomberGroup(g, d, { size, fast });
    d.sinceRaid = size > 1 ? 0 : d.sinceRaid + 1;
    d.wait += size * RAMP.interval * (0.88 + g.rng() * 0.24);
  }

  if (g.time >= d.nextAirliner) {
    const out = g.tracks.filter((t) => t.kind === 'airliner').length;
    if (out < 3) {
      // Level 1 script: an ordinary friend first, then one doubtful track to teach the fighter.
      if (d.airliners === 0) spawnAirliner(g, d, { reply: 'FRIEND', landing: false });
      else if (d.airliners === 1) spawnAirliner(g, d, { reply: 'GARBLED', landing: true });
      else spawnAirliner(g, d);
    }
    d.nextAirliner = g.time + RAMP.airlinerGap * (0.8 + g.rng() * 0.45);
  }
}
