// The world: radar tracks (bombers, fast high-altitude bombers, airliners, geese,
// machine ghosts), interceptors, missiles, missile sites, fighter bases and cities.
// No DOM. Everything that main.js should react to (sound, juice, teletype, cards)
// is pushed onto world.events.

import {
  SCOPE, TUNE, KNOTS_PER_PX, TAU, dist, clamp, bearingOf, fromBearing, angleDiff, makeRng,
} from './config.js';
import { CITY_NAMES } from './text.js';

export const PRICES = {
  f102: 18500, // fuel, one Falcon missile, two donuts
  f106: 26000,
  bomarc: 1650000,
  nike: 2900000,
  repair: 4200,
  kick: 11, // one boot, scuffed
  airliner: 25000000, // out-of-court settlement
  geese: 0,
};

export function createWorld(seed) {
  const rng = makeRng(seed);
  const w = {
    rng,
    time: 0,
    level: 1,
    tracks: [],
    fighters: [],
    missiles: [],
    bases: [],
    sites: [],
    cities: [],
    events: [],
    nextTrack: rng.int(101, 160),
    nextId: 1,
    fighterType: 'f102',
    missileType: 'bomarc',
    stock: TUNE.missileStock,
    stockMax: TUNE.missileStock,
    restockT: 0,
    // Machine-trouble effects, written by machine.js.
    fx: { iffLie: false, sweepMul: 1, jitter: 0, blind: null, ghosts: false },
    mods: {
      dew: false, iffMk10: false, crews: 1, duck: false, relay: false, percolator: false,
      hangar: false, bonds: false, texas: false, observer: false, hotline: 0, overtime: false, hotlineOwned: false,
    },
    hotlineT: 0, // > 0 while the Moscow hotline has bombers turned around
    stats: {
      bombers: 0, byFighter: 0, byMissile: 0, byNuke: 0, fast: 0, airliners: 0, geese: 0,
      ghostsShot: 0, visualIds: 0, cantClimb: 0, fightersLost: 0, launchesF: 0, launchesM: 0,
      repairs: 0, kicks: 0, citiesLost: 0, hits: 0, bestBlast: 0, nukes: 0, upgrades: [],
    },
    money: 0,
    score: 0,
    citiesLost: 0,
    over: false,
  };
  layout(w);
  return w;
}

// Fixed geography of "Sector 9": six cities, two fighter bases, three missile sites.
function layout(w) {
  const cityPos = [
    [0.35, 62], [1.45, 48], [2.45, 70], [3.5, 40], [4.6, 66], [5.6, 52],
  ];
  w.cities = cityPos.map(([b, r], i) => {
    const [x, y] = fromBearing(b, r);
    return { id: i, name: CITY_NAMES[i], x: Math.round(x), y: Math.round(y), hp: 1, alive: true, threat: null };
  });
  const basePos = [[0.9, 22], [4.0, 24]];
  w.bases = basePos.map(([b, r], i) => {
    const [x, y] = fromBearing(b, r);
    return { id: i, x: Math.round(x), y: Math.round(y), name: i === 0 ? 'DULUTH AFB' : 'KI SAWYER' };
  });
  const sitePos = [[0.0, 82], [2.1, 84], [4.2, 82]];
  w.sites = sitePos.map(([b, r], i) => {
    const [x, y] = fromBearing(b, r);
    return { id: i, x: Math.round(x), y: Math.round(y), name: 'SITE ' + 'ABC'[i] };
  });
  w.fighters = [];
  for (const base of w.bases) {
    for (let k = 0; k < TUNE.fightersPerBase; k++) addFighter(w, base);
  }
}

export function addFighter(w, base) {
  w.fighters.push({
    id: w.nextId++, num: w.fighters.length + 1, base: base.id, x: base.x, y: base.y,
    state: 'ready', target: null, rearmT: 0, trailT: 0, heading: 0,
  });
}

export const emit = (w, type, data = {}) => w.events.push({ type, ...data });
export const aliveCities = (w) => w.cities.filter((c) => c.alive);
export const trackById = (w, id) => w.tracks.find((t) => t.id === id && t.alive);
export const fighterById = (w, id) => w.fighters.find((f) => f.id === id);
export const fighterSpec = (w) => TUNE[w.fighterType];
export const missileSpec = (w) => TUNE[w.missileType];

// ---------------------------------------------------------------- spawning

function newTrack(w, kind, x, y, extra) {
  const t = {
    id: w.nextId++,
    num: w.nextTrack++,
    kind,
    x, y, vx: 0, vy: 0, speed: 0, alt: 0,
    alive: true,
    born: w.time,
    target: -1, // city id
    garbled: false, // honest garbled transponder (not a machine fault)
    lie: false, // decided when interrogated under a corrupt core
    iff: null, // shown result
    iffPending: 0, // seconds until a pending interrogation answers
    visual: null, // true identity, once a pilot has seen it
    painted: null, // {x, y, t} last radar paint
    trail: [],
    seen: false,
    chasedBy: 0,
    ...extra,
  };
  if (w.nextTrack > 999) w.nextTrack = 101;
  w.tracks.push(t);
  return t;
}

// Pick a spawn bearing and city so the bomber needs at least `minT` seconds.
function plotCourse(w, speed, minT, opposite) {
  const cities = aliveCities(w);
  if (!cities.length) return null;
  for (let tries = 0; tries < 40; tries++) {
    const city = w.rng.pick(cities);
    let b;
    if (opposite) {
      // Fast bombers come from the far side, so they cross the whole scope.
      b = bearingOf(city.x, city.y) + Math.PI + w.rng.range(-0.55, 0.55);
    } else {
      b = w.rng.range(0, TAU);
    }
    const [x, y] = fromBearing(b, SCOPE.r - 2);
    const d = dist(x, y, city.x, city.y);
    if (d / speed >= minT) return { city, x, y, d };
  }
  // Fall back: the farthest point of the rim from a random city, slowed if needed.
  const city = w.rng.pick(cities);
  const b = bearingOf(city.x, city.y) + Math.PI;
  const [x, y] = fromBearing(b, SCOPE.r - 2);
  return { city, x, y, d: dist(x, y, city.x, city.y), slow: true };
}

// The plan's 25 s first-threat floor holds through level 4, then eases 1 s per level.
export function minTravelFor(level) {
  return Math.max(TUNE.minTravelLate, TUNE.minTravel - Math.max(0, level - 4));
}

export function levelSpeed(w, level = w.level) {
  const l = Math.min(level, TUNE.rampCapLevel) - 1;
  return TUNE.bomberSpeed * Math.pow(TUNE.speedStep, l);
}

function aimAt(t, x, y, speed) {
  const d = dist(t.x, t.y, x, y) || 1;
  t.vx = ((x - t.x) / d) * speed;
  t.vy = ((y - t.y) / d) * speed;
  t.speed = speed;
}

export function spawnBomber(w, opts = {}) {
  const fast = !!opts.fast;
  let speed = levelSpeed(w) * (fast ? TUNE.fastSpeedMul : 1);
  let minT = w.stats.firstBomberDone ? (fast ? TUNE.minTravel : minTravelFor(w.level)) : TUNE.firstTravel;
  if (w.mods.dew) minT += 8;
  const c = opts.course || plotCourse(w, speed, minT, fast);
  if (!c) return null;
  if (c.d / speed < minT) speed = c.d / minT; // never break the first-threat time
  const t = newTrack(w, fast ? 'fast' : 'bomber', c.x, c.y, {
    alt: fast ? w.rng.int(58, 66) * 1000 : w.rng.int(29, 41) * 1000,
    target: c.city.id,
    garbled: !fast && w.rng.chance(0.16),
    raid: opts.raid || 0,
  });
  aimAt(t, c.city.x, c.city.y, speed);
  w.stats.firstBomberDone = true;
  emit(w, 'spawn', { kind: t.kind, id: t.id, raid: t.raid });
  return t;
}

// A raid: 3 (later 4) bombers in loose formation toward one city.
export function spawnRaid(w, n) {
  const speed = levelSpeed(w);
  let minT = minTravelFor(w.level) + (w.mods.dew ? 8 : 0);
  const c = plotCourse(w, speed, minT + 2, false);
  if (!c) return [];
  const raidId = w.nextId++;
  const out = [];
  const b = bearingOf(c.x, c.y);
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.085;
    const [x, y] = fromBearing(b + off, SCOPE.r - 2 - Math.abs(i - (n - 1) / 2) * 4);
    const d = dist(x, y, c.city.x, c.city.y);
    out.push(spawnBomber(w, { raid: raidId, course: { city: c.city, x, y, d } }));
  }
  emit(w, 'raid', { n });
  return out.filter(Boolean);
}

export function spawnAirliner(w) {
  const b = w.rng.range(0, TAU);
  const [x, y] = fromBearing(b, SCOPE.r - 2);
  // A chord across the scope, avoiding the dead centre so it does not look like an attack run.
  const exitB = b + Math.PI + w.rng.range(-0.9, 0.9);
  let [ex, ey] = fromBearing(exitB, SCOPE.r + 6);
  let landing = -1;
  const cities = aliveCities(w);
  if (cities.length && w.rng.chance(0.3)) {
    // Some airliners land at a city. Their tracks head straight for it, like a bomber would.
    const c = w.rng.pick(cities);
    ex = c.x; ey = c.y; landing = c.id;
  }
  const t = newTrack(w, 'airliner', x, y, {
    alt: w.rng.int(17, 26) * 1000,
    garbled: w.rng.chance(0.18),
    target: landing,
    dest: [ex, ey],
    carrier: w.rng.pick(['TRANSCONTINENTAL', 'NORTHSTAR', 'SKYCHIEF', 'GREAT LAKES', 'CONSOLIDATED', 'MAPLE LEAF']),
  });
  aimAt(t, ex, ey, TUNE.airlinerSpeed * w.rng.range(0.9, 1.1));
  return t;
}

export function spawnGeese(w) {
  const b = w.rng.range(0, TAU);
  const [x, y] = fromBearing(b, SCOPE.r - 3);
  const t = newTrack(w, 'geese', x, y, { alt: w.rng.int(2, 5) * 1000, wob: w.rng.range(0, TAU), life: 55 });
  const [tx, ty] = fromBearing(b + Math.PI + w.rng.range(-0.6, 0.6), SCOPE.r);
  aimAt(t, tx, ty, 0.9);
  t.baseVx = t.vx; t.baseVy = t.vy;
  return t;
}

// Machine ghost: looks like a bomber on the scope, flies at a city, never arrives.
export function spawnGhost(w) {
  const cities = aliveCities(w);
  const c = cities.length ? w.rng.pick(cities) : { x: SCOPE.cx, y: SCOPE.cy, id: -1 };
  const b = w.rng.range(0, TAU);
  const [x, y] = fromBearing(b, w.rng.range(80, SCOPE.r - 6));
  const t = newTrack(w, 'ghost', x, y, {
    alt: w.rng.int(29, 41) * 1000, target: c.id, life: w.rng.range(16, 24), garbled: w.rng.chance(0.5),
  });
  aimAt(t, c.x, c.y, levelSpeed(w) * w.rng.range(0.9, 1.2));
  return t;
}

// ---------------------------------------------------------------- IFF

// What the transponder (or the core) says right now.
export function iffAnswer(w, t) {
  let truth;
  if (t.kind === 'airliner') truth = 'FRIEND';
  else truth = 'NO REPLY';
  if (t.kind === 'ghost') truth = t.garbled ? 'GARBLED' : 'NO REPLY';
  else if (t.garbled) truth = 'GARBLED';
  if (w.fx.iffLie && !w.mods.iffMk10 && t.lie) {
    if (truth === 'FRIEND') return 'NO REPLY';
    if (truth === 'NO REPLY') return 'FRIEND';
  }
  return truth;
}

export function interrogate(w, t, instant = false) {
  t.iffPending = instant ? 0.0001 : TUNE.iffDelay;
}

// Re-roll which tracks the corrupt core lies about, and ask everyone again.
export function reinterrogateAll(w) {
  for (const t of w.tracks) {
    if (!t.alive) continue;
    t.lie = w.rng.chance(0.55);
    if (t.iff) interrogate(w, t);
  }
}

// Speed and altitude as the tag shows them.
export const knots = (t) => Math.round((t.speed * KNOTS_PER_PX) / 10) * 10;
export const isFastHigh = (t) => t.alt >= 55000;

// ---------------------------------------------------------------- orders

export function nearestReadyBase(w, x, y) {
  let best = null;
  let bd = 1e9;
  for (const f of w.fighters) {
    if (f.state !== 'ready') continue;
    const base = w.bases[f.base];
    const d = dist(base.x, base.y, x, y);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

// Returns a status string: 'ok', 'retarget', 'none'.
export function orderFighter(w, track) {
  if (!track || !track.alive) return 'none';
  const ready = nearestReadyBase(w, track.x, track.y);
  if (ready) {
    ready.state = 'out';
    ready.target = track.id;
    track.chasedBy++;
    w.stats.launchesF++;
    w.money += PRICES[w.fighterType];
    emit(w, 'launchF', { id: ready.id, x: ready.x, y: ready.y, track: track.id });
    return 'ok';
  }
  // No fighter on the ground: retarget the nearest airborne one that is not already on it.
  let best = null;
  let bd = 1e9;
  for (const f of w.fighters) {
    if (f.state !== 'out' && f.state !== 'rtb') continue;
    if (f.target === track.id) continue;
    const d = dist(f.x, f.y, track.x, track.y);
    if (d < bd) { bd = d; best = f; }
  }
  if (best) { retarget(w, best, track); return 'retarget'; }
  emit(w, 'noFighters');
  return 'none';
}

export function retarget(w, f, track) {
  const old = trackById(w, f.target);
  if (old) old.chasedBy = Math.max(0, old.chasedBy - 1);
  f.state = 'out';
  f.target = track.id;
  f.trailT = 0;
  track.chasedBy++;
  emit(w, 'retarget', { id: f.id, x: f.x, y: f.y });
}

export function recall(w, f) {
  if (!f || (f.state !== 'out' && f.state !== 'trail')) return false;
  const old = trackById(w, f.target);
  if (old) old.chasedBy = Math.max(0, old.chasedBy - 1);
  f.state = 'rtb';
  f.target = null;
  emit(w, 'recall', { id: f.id, x: f.x, y: f.y });
  return true;
}

// Recall whatever fighter is chasing this track.
export function recallOn(w, track) {
  const f = w.fighters.find((g) => (g.state === 'out' || g.state === 'trail') && g.target === track.id);
  return recall(w, f);
}

export function siteFor(w, track) {
  const spec = missileSpec(w);
  let best = null;
  let bd = 1e9;
  for (const s of w.sites) {
    const d = dist(s.x, s.y, track.x, track.y);
    if (d <= spec.range && d < bd) { bd = d; best = s; }
  }
  return best;
}

// Returns 'ok', 'empty', 'range'.
export function canFire(w, track) {
  if (w.stock < 1) return 'empty';
  if (!siteFor(w, track)) return 'range';
  return 'ok';
}

export function orderMissile(w, track) {
  if (!track || !track.alive) return 'none';
  const why = canFire(w, track);
  if (why !== 'ok') { emit(w, why === 'empty' ? 'missileEmpty' : 'outOfRange'); return why; }
  const site = siteFor(w, track);
  const spec = missileSpec(w);
  w.stock--;
  w.stats.launchesM++;
  w.money += PRICES[w.missileType];
  w.missiles.push({
    id: w.nextId++, type: w.missileType, x: site.x, y: site.y, target: track.id,
    lastX: track.x, lastY: track.y, speed: spec.speed, fuel: spec.range * 1.35, blast: spec.blast, trail: [],
  });
  emit(w, 'launchM', { weapon: w.missileType, x: site.x, y: site.y, track: track.id });
  return 'ok';
}

// ---------------------------------------------------------------- kills

function killTrack(w, t, by, extra = {}) {
  if (!t.alive) return;
  t.alive = false;
  t.deadAt = w.time;
  const k = t.kind;
  const base = { x: t.x, y: t.y, kind: k, by, num: t.num, id: t.id, ...extra };
  if (k === 'bomber' || k === 'fast') {
    w.stats.bombers++;
    if (k === 'fast') w.stats.fast++;
    if (by === 'fighter') w.stats.byFighter++;
    else if (by === 'nuke') w.stats.byNuke++;
    else w.stats.byMissile++;
    w.score += k === 'fast' ? 300 : 100;
    emit(w, 'kill', base);
  } else if (k === 'airliner') {
    w.stats.airliners++;
    w.score -= 1500;
    w.money += PRICES.airliner;
    emit(w, 'airlinerDown', { ...base, carrier: t.carrier });
  } else if (k === 'geese') {
    w.stats.geese++;
    w.score -= 50;
    emit(w, 'geeseDown', base);
  } else if (k === 'ghost') {
    w.stats.ghostsShot++;
    emit(w, 'ghostShot', base);
  }
}

function detonate(w, m, x, y) {
  if (m.blast > 0) {
    // W31: everything inside the radius goes, friend or foe. Cities are not harmed.
    let bombers = 0;
    for (const t of w.tracks) {
      if (!t.alive) continue;
      if (dist(t.x, t.y, x, y) <= m.blast) {
        if (t.kind === 'bomber' || t.kind === 'fast') bombers++;
        killTrack(w, t, 'nuke');
      }
    }
    for (const f of w.fighters) {
      if (f.state === 'ready' || f.state === 'rearm' || f.state === 'dead') continue;
      if (dist(f.x, f.y, x, y) <= m.blast) {
        f.state = 'dead';
        w.stats.fightersLost++;
        emit(w, 'fighterLost', { x: f.x, y: f.y, id: f.id });
      }
    }
    w.stats.nukes++;
    w.stats.bestBlast = Math.max(w.stats.bestBlast, bombers);
    if (bombers >= 2) w.score += bombers * 50;
    emit(w, 'nuke', { x, y, r: m.blast, bombers });
  } else {
    const t = trackById(w, m.target);
    if (t && dist(t.x, t.y, x, y) <= TUNE.killRange + 2) killTrack(w, t, 'missile');
    else emit(w, 'miss', { x, y });
  }
}

// ---------------------------------------------------------------- update

export function updateWorld(w, dt) {
  w.time += dt;
  if (w.hotlineT > 0) w.hotlineT -= dt;

  // Tracks
  for (const t of w.tracks) {
    if (!t.alive) continue;
    if (t.iffPending > 0) {
      t.iffPending -= dt;
      if (t.iffPending <= 0) {
        t.iffPending = 0;
        t.iff = iffAnswer(w, t);
        emit(w, 'iff', { id: t.id, result: t.iff });
      }
    }
    if (t.kind === 'geese') {
      t.wob += dt * 0.7;
      t.vx = t.baseVx + Math.cos(t.wob) * 0.6;
      t.vy = t.baseVy + Math.sin(t.wob * 1.3) * 0.6;
      t.life -= dt;
      if (t.life <= 0 || !onScope(t, 4)) t.alive = false;
    }
    if (t.kind === 'ghost') {
      t.life -= dt;
      if (t.life <= 0 || !w.fx.ghosts) { t.alive = false; t.vanished = true; continue; }
    }
    let mul = 1;
    // Moscow hotline: bombers turn around for a few seconds.
    if (w.hotlineT > 0 && (t.kind === 'bomber' || t.kind === 'fast')) mul = -0.6;
    t.x += t.vx * dt * mul;
    t.y += t.vy * dt * mul;

    if ((t.kind === 'bomber' || t.kind === 'fast') && t.target >= 0) {
      const c = w.cities[t.target];
      if (!c.alive) retargetBomber(w, t);
      else if (dist(t.x, t.y, c.x, c.y) < 2.5) hitCity(w, t, c);
    } else if (t.kind === 'airliner') {
      if (t.target >= 0) {
        const c = w.cities[t.target];
        if (dist(t.x, t.y, c.x, c.y) < 2.5) t.alive = false; // landed safely
      } else if (!onScope(t, -8)) t.alive = false;
    }
    if (t.alive && (t.kind === 'bomber' || t.kind === 'fast') && !onScope(t, -12)) t.alive = false;
  }

  updateFighters(w, dt);
  updateMissiles(w, dt);

  // Restock
  if (w.stock < w.stockMax) {
    w.restockT += dt;
    const need = TUNE.missileRestock * (w.mods.bonds ? 0.7 : 1);
    if (w.restockT >= need) {
      w.restockT = 0;
      w.stock++;
      emit(w, 'restock');
    }
  } else w.restockT = 0;

  updateThreats(w);
  // Drop dead tracks after their explosion is over (main reads deadAt for juice).
  if (w.tracks.length > 40 || (w.time * 2) % 1 < dt * 2) {
    w.tracks = w.tracks.filter((t) => t.alive || w.time - (t.deadAt || 0) < 1);
  }
}

function onScope(t, margin) {
  return dist(t.x, t.y, SCOPE.cx, SCOPE.cy) <= SCOPE.r - margin;
}

function retargetBomber(w, t) {
  const cities = aliveCities(w);
  if (!cities.length) { t.target = -1; return; }
  let best = cities[0];
  let bd = 1e9;
  for (const c of cities) {
    const d = dist(t.x, t.y, c.x, c.y);
    if (d < bd) { bd = d; best = c; }
  }
  t.target = best.id;
  aimAt(t, best.x, best.y, t.speed);
}

function hitCity(w, t, c) {
  t.alive = false;
  t.deadAt = w.time;
  t.bombed = true;
  c.hp--;
  w.stats.hits++;
  if (c.hp <= 0) {
    c.alive = false;
    w.citiesLost++;
    w.stats.citiesLost++;
    w.score -= 500;
    emit(w, 'cityLost', { city: c.id, name: c.name, x: c.x, y: c.y });
    if (w.citiesLost >= TUNE.citiesToLose) w.over = true;
  } else {
    emit(w, 'citySaved', { city: c.id, name: c.name, x: c.x, y: c.y });
  }
}

function updateFighters(w, dt) {
  const spec = fighterSpec(w);
  for (const f of w.fighters) {
    if (f.state === 'dead') continue;
    const base = w.bases[f.base];
    if (f.state === 'rearm') {
      f.rearmT -= dt;
      if (f.rearmT <= 0) { f.state = 'ready'; emit(w, 'rearmed', { id: f.id }); }
      continue;
    }
    if (f.state === 'ready') { f.x = base.x; f.y = base.y; continue; }

    let tx;
    let ty;
    let speed = spec.speed;
    const t = f.target != null ? trackById(w, f.target) : null;
    if (f.state === 'out') {
      if (!t) {
        // Target gone (killed by someone else, vanished, landed).
        f.state = 'rtb';
        f.target = null;
        continue;
      }
      tx = t.x; ty = t.y;
      if (dist(f.x, f.y, t.x, t.y) <= TUNE.visualIdRange) {
        engage(w, f, t);
        continue;
      }
    } else if (f.state === 'trail') {
      // F-102 under a fast high flyer: climbing, stalling, falling behind.
      f.trailT -= dt;
      if (t) {
        tx = t.x; ty = t.y;
        speed = Math.max(1.5, t.speed * 0.55);
      }
      if (f.trailT <= 0 || !t) {
        f.state = 'rtb';
        if (t) t.chasedBy = Math.max(0, t.chasedBy - 1);
        f.target = null;
        continue;
      }
    } else if (f.state === 'rtb') {
      tx = base.x; ty = base.y;
      if (dist(f.x, f.y, base.x, base.y) < 2) {
        f.x = base.x; f.y = base.y;
        f.state = 'rearm';
        f.rearmT = spec.rearm * (w.mods.hangar ? 0.5 : 1);
        continue;
      }
    }
    if (tx === undefined) continue;
    const d = dist(f.x, f.y, tx, ty) || 1;
    f.heading = Math.atan2(ty - f.y, tx - f.x);
    const step = Math.min(d, speed * dt);
    f.x += ((tx - f.x) / d) * step;
    f.y += ((ty - f.y) / d) * step;
  }
}

// A fighter has its target in sight.
function engage(w, f, t) {
  if (!t.visual) {
    t.visual = t.kind;
    w.stats.visualIds++;
    emit(w, 'visual', { id: t.id, kind: t.kind, x: t.x, y: t.y, carrier: t.carrier });
  }
  if (t.kind === 'bomber' || (t.kind === 'fast' && w.fighterType === 'f106')) {
    killTrack(w, t, 'fighter');
    f.state = 'rtb';
    f.target = null;
  } else if (t.kind === 'fast') {
    if (f.state !== 'trail') {
      f.state = 'trail';
      f.trailT = 3.2;
      w.stats.cantClimb++;
      emit(w, 'cantClimb', { id: f.id, x: f.x, y: f.y, track: t.id });
    }
  } else if (t.kind === 'ghost') {
    t.alive = false;
    t.vanished = true;
    f.state = 'rtb';
    f.target = null;
    emit(w, 'ghostGone', { x: t.x, y: t.y });
  } else {
    // Airliner or geese: identify, hold fire, go home.
    t.chasedBy = Math.max(0, t.chasedBy - 1);
    f.state = 'rtb';
    f.target = null;
  }
}

function updateMissiles(w, dt) {
  for (const m of w.missiles) {
    if (m.done) continue;
    const t = trackById(w, m.target);
    if (t) { m.lastX = t.x; m.lastY = t.y; }
    const d = dist(m.x, m.y, m.lastX, m.lastY);
    const step = m.speed * dt;
    m.trail.push([m.x, m.y]);
    if (m.trail.length > 6) m.trail.shift();
    if (d <= Math.max(step, TUNE.killRange)) {
      m.x = m.lastX; m.y = m.lastY;
      m.done = true;
      detonate(w, m, m.x, m.y);
      continue;
    }
    m.x += ((m.lastX - m.x) / d) * step;
    m.y += ((m.lastY - m.y) / d) * step;
    m.fuel -= step;
    if (m.fuel <= 0) {
      m.done = true;
      if (m.blast > 0) detonate(w, m, m.x, m.y);
      else emit(w, 'miss', { x: m.x, y: m.y });
    }
  }
  w.missiles = w.missiles.filter((m) => !m.done);
}

// For each city, the soonest non-friendly track heading for it, as the operator can know it.
function updateThreats(w) {
  for (const c of w.cities) c.threat = null;
  for (const t of w.tracks) {
    if (!t.alive || t.target < 0 || !t.painted) continue;
    if (t.kind === 'geese') continue;
    const c = w.cities[t.target];
    if (!c || !c.alive) continue;
    const d = dist(t.x, t.y, c.x, c.y);
    const eta = d / Math.max(0.1, t.speed);
    // A track that answers FRIEND only lights the marker when it is very close: IFF can lie.
    const shownFriend = (t.visual ? t.visual === 'airliner' : t.iff === 'FRIEND');
    if (shownFriend && eta > 9) continue;
    if (t.visual === 'airliner') continue;
    if (eta > 22) continue;
    if (!c.threat || eta < c.threat.eta) c.threat = { eta, track: t.id };
  }
}

export function useHotline(w) {
  if (w.mods.hotline <= 0 || w.hotlineT > 0) return false;
  w.mods.hotline--;
  w.hotlineT = 6;
  emit(w, 'hotline');
  return true;
}

export { clamp, angleDiff };
