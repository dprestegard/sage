// World state and rules: cities, sites, radar tracks, the sweep, IFF, weapons, combat
// and the two-tier alarms. No DOM, audio or drawing here, so the whole simulation also
// runs headless. The sim reports what happened through g.events; main.js turns that
// into juice, and g.log keeps a record for the headless checks.
//
// Distances are in pixels of the 768x480 grid. sonnet-5-5's numbers (measured on a
// 146-px scope) are multiplied by K = 230 / 146 so every timing stays the same.

import {
  SCOPE, AREA, K, CITY_DEFS, BASE_DEFS, SITE_DEFS, RADAR_DEFS, MISSILE_RANGE, radarForBearing,
} from './map.js';

export { SCOPE, AREA, K };

export const TUNE = {
  bomberSpeed: 2.6 * K,  // px/s at level 1
  fastMul: 1.75,         // fast high-altitude bomber, relative to a normal one
  missileMul: 2.75,      // carrier's fast missile, relative to the carrier
  knotsPerPx: 170 / K,   // display only
  f102Speed: 12 * K,
  f106Speed: 24 * K,
  bomarcSpeed: 44 * K,
  herculesSpeed: 82 * K,
  missileRange: MISSILE_RANGE,
  herculesRadius: 24 * K,
  genieRadius: 24 * K * 0.4,
  missileMax: 4,
  restock: 24,           // seconds per missile
  rearm: 12,
  replaceFighter: 45,
  iffDelay: 0.25,
  sweepPeriod: 2.6,
  dewExtra: 36 * K,      // DEW Line: bombers start this far beyond the scope rim
  maxCitiesLost: 3,
  reach: 5 * K,          // a fighter this close has the target in sight
  shotGap: 2.5,          // seconds between a fighter's two tries
  tries: 2,
  tailGunner: 0.15,
  iffMarkSweeps: 2.5,    // an IFF mark fades over this many sweeps
  staticHalf: 0.12,      // half-width of a static wedge, radians (about 7 degrees)
  staticReach: 1.3 * SCOPE.r, // how far an outlying radar can hear a static bomber
  fixSweeps: 2.5,        // sweeps of two crossing static lines before an S track appears
  siteRepair: 13,        // crew seconds to restore a knocked-out site
  hitRadius: 13,
};

// Chance that one shot hits. 0 means it can't catch the target.
export const HIT = {
  f102: { bomber: 0.75, fast: 0, static: 0.55, carrier: 0.75, fastmissile: 0 },
  f106: { bomber: 0.85, fast: 0.75, static: 0.65, carrier: 0.85, fastmissile: 0 },
  bomarc: { bomber: 0.8, fast: 0.7, static: 0.55, carrier: 0.8, fastmissile: 0.6, airliner: 0.8, sleigh: 0.8 },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export const bearing = (x, y) => {
  const a = Math.atan2(y - SCOPE.cy, x - SCOPE.cx);
  return a < 0 ? a + TAU : a;
};

export const angleDiff = (a, b) => {
  let d = Math.abs(a - b) % TAU;
  return d > Math.PI ? TAU - d : d;
};

export function clampToScope(x, y, r = SCOPE.r - 4) {
  const dx = x - SCOPE.cx;
  const dy = y - SCOPE.cy;
  const d = Math.hypot(dx, dy);
  if (d <= r) return { x, y };
  return { x: SCOPE.cx + (dx / d) * r, y: SCOPE.cy + (dy / d) * r };
}

export const defaultEffects = () => ({
  sweepMul: 1, sweepStop: false, flicker: false, jitter: 0,
  iffCorrupt: false, liarFrac: 0, offline: false, stale: -1, repairDark: -1,
});

export function createGame(seed = 1) {
  const g = {
    seed,
    rng: mulberry32(seed),
    time: 0,
    level: 1,
    score: 0,
    money: 0,
    over: false,
    ups: new Set(),
    events: [],
    log: [],
    cities: CITY_DEFS.map((c) => ({ ...c, hp: 1, alive: true })),
    bases: BASE_DEFS.map((b) => ({ ...b, out: false, armor: 0 })),
    sites: SITE_DEFS.map((s) => ({ ...s, out: false, armor: 0 })),
    radars: RADAR_DEFS.map((r) => ({ ...r, out: false, armor: 0 })),
    tracks: [],
    fighters: [],
    missiles: [],
    missileStock: TUNE.missileMax,
    missileMax: TUNE.missileMax,
    restockT: 0,
    nextTrack: 1,
    nextId: 1,
    selected: null,     // {kind: 'track' | 'fighter' | 'ground', id}
    effects: defaultEffects(),
    sweep: Math.PI * 1.5,
    sweepPeriod: TUNE.sweepPeriod,
    threats: [],
    alarmKeys: new Map(),   // active alarms: key -> tier
    offlineSince: 0,
    stats: {
      bombers: 0, byFighter: 0, byMissile: 0, fastKills: 0, airliners: 0, fightersLost: 0,
      ghostsChased: 0, citiesLost: 0, cityHits: 0, launchF: 0, launchM: 0, nukes: 0,
      bestBlast: 0, cantClimb: 0, repairs: 0, visualIds: 0, recalls: 0,
      missesF: 0, missesM: 0, shotsF: 0, gunnerDamaged: 0, gunnerLost: 0, wrongDiag: 0,
      offline: { tubes: 0, core: 0, modem: 0 }, sitesHit: 0, siteRepairs: 0,
      staticKills: 0, carrierKills: 0, missileKills: 0, missilesLaunched: 0, slipped: 0,
      sleigh: 0, genie: 0,
    },
  };
  g.bases.forEach((base, bi) => {
    for (let k = 0; k < 2; k++) {
      g.fighters.push({
        id: g.nextId++, callsign: ['BLUE', 'GOLD'][bi] + ' ' + (k + 1), base: bi, home: bi,
        x: base.x, y: base.y, state: 'ready', targetId: null, timer: 0, tries: 0, damaged: false,
      });
    }
  });
  return g;
}

export const emit = (g, type, data = {}) => g.events.push({ type, ...data });

export const fighterName = (g) => (g.ups.has('f106') ? 'F-106' : 'F-102');
export const missileName = (g) => (g.ups.has('hercules') ? 'HERCULES' : 'BOMARC');
export const fighterSpeed = (g) => (g.ups.has('f106') ? TUNE.f106Speed : TUNE.f102Speed);

export const trackById = (g, id) => g.tracks.find((t) => t.id === id) || null;
export const fighterById = (g, id) => g.fighters.find((f) => f.id === id) || null;
const AIR = new Set(['out', 'strain', 'id', 'attack', 'rtb']);
export const isAirborne = (f) => AIR.has(f.state);
const CHASING = new Set(['out', 'strain', 'id', 'attack']);
export const isChasing = (f) => CHASING.has(f.state);
export const readyFighters = (g) => g.fighters.filter((f) => f.state === 'ready' && !g.bases[f.base].out).length;
export const fighterOn = (g, trackId) => g.fighters.find((f) => f.targetId === trackId && isChasing(f)) || null;
export const missileOn = (g, trackId) => g.missiles.find((m) => m.targetId === trackId) || null;

// What kind of thing a track really is, by role.
export const isHostileKind = (kind) => kind === 'bomber' || kind === 'fast' || kind === 'static'
  || kind === 'carrier' || kind === 'fastmissile';
export const isAircraftHostile = (kind) => kind === 'bomber' || kind === 'fast' || kind === 'static' || kind === 'carrier';

// ---------------------------------------------------------------- ground targets

// Everything a bomber can be sent at: {type, i} -> the object.
export function goalObj(g, goal) {
  if (!goal) return null;
  if (goal.type === 'city') return g.cities[goal.i];
  if (goal.type === 'site') return g.sites[goal.i];
  if (goal.type === 'base') return g.bases[goal.i];
  if (goal.type === 'radar') return g.radars[goal.i];
  if (goal.type === 'exit') return goal;
  return null;
}

export const goalAlive = (g, goal) => {
  const o = goalObj(g, goal);
  if (!o) return false;
  if (goal.type === 'city') return o.alive;
  if (goal.type === 'exit') return true;
  return !o.out;
};

export function groundList(g) {
  const out = [];
  g.cities.forEach((o, i) => { if (o.alive) out.push({ type: 'city', i, o }); });
  g.sites.forEach((o, i) => out.push({ type: 'site', i, o }));
  g.bases.forEach((o, i) => out.push({ type: 'base', i, o }));
  g.radars.forEach((o, i) => out.push({ type: 'radar', i, o }));
  return out;
}

// ---------------------------------------------------------------- radar picture

export const shownPos = (t) => (t.paints.length ? t.paints[0] : clampToScope(t.x, t.y));

const holdFor = (period) => period * 1.35 + 0.15;

export const isVisible = (g, t) =>
  t.paints.length > 0
  && g.time - t.paints[0].t <= Math.max(t.paints[0].hold || 0, holdFor(g.sweepPeriod));

// Bearing sectors where the main radar hears only static.
export function staticSectors(g) {
  const out = [];
  for (const t of g.tracks) {
    if (t.kind === 'static' && t.alive && Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) < SCOPE.r + 30) {
      out.push({ a: bearing(t.x, t.y), half: TUNE.staticHalf, id: t.id });
    }
  }
  return out;
}

export const darkRadar = (g, i) => g.radars[i].out || g.effects.repairDark === i;

// Why the main radar can't paint this track right now, or ''.
export function paintBlock(g, t) {
  if (g.effects.sweepStop) return 'stopped';
  const b = bearing(t.x, t.y);
  const ri = radarForBearing(b);
  if (darkRadar(g, ri)) return 'dark';
  if (t.kind === 'static') return t.located ? '' : 'static';
  for (const s of staticSectors(g)) {
    if (s.id !== t.id && angleDiff(b, s.a) < s.half) return 'jammed';
  }
  return '';
}

export function paintTrack(g, t) {
  if (paintBlock(g, t)) return false;
  const e = g.effects;
  let px = t.x;
  let py = t.y;
  // A garbled modem link delivers late positions, and some never arrive.
  if (e.stale >= 0 && radarForBearing(bearing(t.x, t.y)) === e.stale && t.kind !== 'static') {
    if (g.rng() < 0.35) return false;
    const old = pastPos(t, g.time - g.sweepPeriod * 1.6);
    px = old.x;
    py = old.y;
  }
  const j = e.jitter;
  const p = clampToScope(
    px + (j ? (g.rng() * 2 - 1) * j : 0),
    py + (j ? (g.rng() * 2 - 1) * j : 0),
  );
  t.paints.unshift({ x: p.x, y: p.y, t: g.time, hold: holdFor(g.sweepPeriod) });
  if (t.paints.length > 7) t.paints.length = 7;
  return true;
}

// Where a track was at an earlier moment (its history is newest first).
function pastPos(t, when) {
  for (const h of t.hist) if (h.t <= when) return h;
  return t.hist.length ? t.hist[t.hist.length - 1] : { x: t.x, y: t.y };
}

export function updateSweep(g, dt) {
  if (g.effects.sweepStop) return;
  const prev = g.sweep;
  const delta = (TAU / g.sweepPeriod) * dt;
  g.sweep = (prev + delta) % TAU;
  for (const t of g.tracks) {
    const rel = (bearing(t.x, t.y) - prev + TAU) % TAU;
    if (rel < delta && (!t.paints.length || g.time - t.paints[0].t > 0.4)) paintTrack(g, t);
  }
}

// ---------------------------------------------------------------- tracks

const ALT = {
  fast: [55, 11], airliner: [25, 11], fastmissile: [2, 3], sleigh: [99, 1], static: [33, 9],
};

export function spawnTrack(g, o) {
  const dx = o.toX - o.x;
  const dy = o.toY - o.y;
  const d = Math.hypot(dx, dy) || 1;
  const knotsBase = o.speed * TUNE.knotsPerPx * (o.kind === 'airliner' ? 1.02 : 1);
  const [a0, as] = ALT[o.kind] || [29, 12];
  const t = {
    id: g.nextId++,
    num: 'T' + String(g.nextTrack++ % 100).padStart(2, '0'),
    kind: o.kind,
    x: o.x,
    y: o.y,
    vx: (dx / d) * o.speed,
    vy: (dy / d) * o.speed,
    speed: o.speed,
    remaining: o.remaining !== undefined ? o.remaining : d,
    goal: o.goal || null,
    reply: o.reply,
    knots: Math.round(knotsBase / 10) * 10,
    alt: o.alt !== undefined ? o.alt : a0 + Math.floor(g.rng() * as),
    paints: [],
    hist: [],
    histT: 0,
    iff: null,
    iffAt: 0,
    iffMarkAt: -99,
    iffLied: false,
    vis: null,
    born: g.time,
    alive: true,
    raid: o.raid || null,
    launchDist: o.launchDist || 0,
    launched: false,
    located: false,
    fixT: 0,
  };
  if (o.kind === 'sleigh') t.knots = 610;
  g.tracks.push(t);
  // Seed a short history behind the track so its heading reads immediately.
  if (paintTrack(g, t)) {
    for (let k = 1; k <= 3; k++) {
      const back = k * g.sweepPeriod;
      const p = clampToScope(t.x - t.vx * back, t.y - t.vy * back);
      t.paints.push({ x: p.x, y: p.y, t: g.time - back });
    }
  }
  emit(g, 'spawn', { track: t });
  return t;
}

export function removeTrack(g, t) {
  t.alive = false;
  const i = g.tracks.indexOf(t);
  if (i >= 0) g.tracks.splice(i, 1);
  if (g.selected && g.selected.kind === 'track' && g.selected.id === t.id) g.selected = null;
}

// Point a track at a new spot. `remaining` is the distance left to it.
export function aimTrack(t, x, y, extra = 0) {
  const dx = x - t.x;
  const dy = y - t.y;
  const d = Math.hypot(dx, dy) || 1;
  t.vx = (dx / d) * t.speed;
  t.vy = (dy / d) * t.speed;
  t.remaining = d - extra;
}

// ---------------------------------------------------------------- IFF

// What the interrogator says. With a core fault each ask can come back wrong, and a
// second ask may disagree with the first.
export function readIff(g, t) {
  if (t.kind === 'static') return 'GARBLED';
  if (t.kind === 'fastmissile') return 'NO REPLY';
  if (t.kind === 'sleigh') return 'FRIEND';
  if (t.kind === 'ghost') return g.rng() < 0.5 ? 'GARBLED' : 'NO REPLY';
  const lying = g.effects.iffCorrupt && !g.ups.has('markx') && g.rng() < g.effects.liarFrac;
  t.iffLied = lying;
  if (!lying) return t.reply;
  if (t.kind === 'airliner') return g.rng() < 0.7 ? 'NO REPLY' : 'GARBLED';
  return 'FRIEND';
}

export function interrogate(g, t) {
  if (t.iffAt) return false;
  if (g.effects.offline) {
    emit(g, 'iffOffline', { track: t });
    return false;
  }
  t.iffAt = g.time + TUNE.iffDelay;
  return true;
}

// Wipe every answer and mark: the computer forgot.
export function wipeIff(g) {
  for (const t of g.tracks) {
    t.iff = null;
    t.iffAt = 0;
    t.iffMarkAt = -99;
    t.iffLied = false;
  }
}

export function select(g, kind, id) {
  g.selected = { kind, id };
  if (kind === 'track') {
    const t = trackById(g, id);
    if (t) interrogate(g, t);
  }
}

export const selectedTrack = (g) =>
  g.selected && g.selected.kind === 'track' ? trackById(g, g.selected.id) : null;
export const selectedFighter = (g) =>
  g.selected && g.selected.kind === 'fighter' ? fighterById(g, g.selected.id) : null;
export const selectedGround = (g) =>
  g.selected && g.selected.kind === 'ground' ? g.selected.goal : null;

// ---------------------------------------------------------------- weapons

const nearest = (list, x, y, pos = (o) => o) => {
  let best = null;
  let bd = Infinity;
  for (const o of list) {
    const p = pos(o);
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = o; }
  }
  return { item: best, d: bd };
};

const fighterKey = (g) => (g.ups.has('f106') ? 'f106' : 'f102');

export function hitChance(g, weapon, kind) {
  let k = kind;
  if (k === 'static' && g.ups.has('sniffers')) k = 'bomber';
  const table = HIT[weapon];
  if (table[k] === undefined) return weapon === 'bomarc' ? 1 : 0;
  return table[k];
}

// Can a fighter be sent at this track? Returns {ok, fighter, reason, retask}.
export function fighterOption(g, t) {
  if (fighterOn(g, t.id)) return { ok: false, reason: 'SENT' };
  if (t.kind === 'fastmissile') return { ok: false, reason: 'FAST' };
  const p = shownPos(t);
  const ready = g.fighters.filter((f) => f.state === 'ready' && !g.bases[f.base].out);
  if (ready.length) {
    return { ok: true, fighter: nearest(ready, p.x, p.y, (f) => g.bases[f.base]).item };
  }
  // Nothing on the ground: turn around a healthy fighter that is heading home.
  const homing = g.fighters.filter((f) => f.state === 'rtb' && !f.damaged && f.tries > 0);
  if (homing.length) return { ok: true, retask: true, fighter: nearest(homing, p.x, p.y).item };
  if (g.fighters.some((f) => f.state === 'ready')) return { ok: false, reason: 'BASE' };
  return { ok: false, reason: 'NONE' };
}

export const beyondRim = (t) => Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) > SCOPE.r;

export function missileOption(g, t) {
  if (missileOn(g, t.id)) return { ok: false, reason: 'SENT' };
  if (g.missileStock < 1) return { ok: false, reason: 'EMPTY' };
  // A DEW Line contact is drawn on the rim but is really farther out.
  const p = beyondRim(t) ? t : shownPos(t);
  const open = g.sites.filter((s) => !s.out);
  const { item, d } = nearest(open, p.x, p.y);
  if (!item || d > TUNE.missileRange) {
    const any = nearest(g.sites, p.x, p.y);
    if (any.d <= TUNE.missileRange) return { ok: false, reason: 'SITE' };
    return { ok: false, reason: 'RANGE' };
  }
  return { ok: true, site: item };
}

export function sendFighter(g, f, t) {
  if (f.state === 'ready') {
    f.x = g.bases[f.base].x;
    f.y = g.bases[f.base].y;
    f.tries = TUNE.tries;
  }
  f.state = 'out';
  f.targetId = t.id;
  f.timer = 0;
}

export function launchFighter(g, t) {
  const o = fighterOption(g, t);
  if (!o.ok) {
    emit(g, 'deny', { weapon: 'fighter', reason: o.reason, track: t });
    return false;
  }
  sendFighter(g, o.fighter, t);
  g.stats.launchF++;
  const cost = g.ups.has('f106') ? 66000 : 41500;
  g.money += o.retask ? 0 : cost;
  emit(g, 'launchFighter', { fighter: o.fighter, track: t, retask: !!o.retask });
  return true;
}

export function launchMissile(g, t) {
  const o = missileOption(g, t);
  if (!o.ok) {
    emit(g, 'deny', { weapon: 'missile', reason: o.reason, track: t });
    return false;
  }
  const herc = g.ups.has('hercules');
  g.missileStock--;
  g.missiles.push({
    id: g.nextId++, x: o.site.x, y: o.site.y, targetId: t.id, herc, trail: [], age: 0, heading: 0,
  });
  g.stats.launchM++;
  g.money += herc ? 1447000 : 932000;
  emit(g, 'launchMissile', { track: t, site: o.site, herc });
  return true;
}

export function recallFighter(g, f) {
  if (!f || !isChasing(f)) return false;
  f.state = 'rtb';
  f.targetId = null;
  g.stats.recalls++;
  emit(g, 'recall', { fighter: f });
  return true;
}

const POINTS = { bomber: 100, fast: 250, static: 200, carrier: 150, fastmissile: 150 };

export function killTrack(g, t, by) {
  const pos = clampToScope(t.x, t.y);
  removeTrack(g, t);
  if (isHostileKind(t.kind)) {
    let pts = POINTS[t.kind] || 100;
    if (t.kind === 'carrier' && t.launched) pts = 100;
    g.score += pts;
    if (t.kind !== 'fastmissile') g.stats.bombers++;
    if (t.kind === 'fast') g.stats.fastKills++;
    if (t.kind === 'static') g.stats.staticKills++;
    if (t.kind === 'carrier') g.stats.carrierKills++;
    if (t.kind === 'fastmissile') g.stats.missileKills++;
    if (by === 'fighter' || by === 'genie') g.stats.byFighter++;
    else g.stats.byMissile++;
    emit(g, 'kill', { track: t, by, pts, ...pos });
  } else if (t.kind === 'airliner') {
    g.score = Math.max(0, g.score - 1000);
    g.stats.airliners++;
    g.money += 19000000;
    emit(g, 'scandal', { track: t, by, pts: -1000, ...pos });
  } else if (t.kind === 'sleigh') {
    g.score = Math.max(0, g.score - 2500);
    g.stats.sleigh++;
    g.money += 1225;
    emit(g, 'sleighDown', { track: t, by, pts: -2500, ...pos });
  } else {
    if (by !== 'fighter') g.stats.ghostsChased++;
    emit(g, 'ghostGone', { track: t, by, ...pos });
  }
}

function loseFighter(g, f, why) {
  f.state = 'lost';
  f.targetId = null;
  f.timer = TUNE.replaceFighter;
  g.stats.fightersLost++;
  g.score = Math.max(0, g.score - 300);
  g.money += 4500000;
  emit(g, why, { fighter: f, x: f.x, y: f.y });
}

// Area burst: everything inside the radius goes, friend or foe. Cities are spared.
export function areaBlast(g, x, y, R, by, spare = null) {
  const victims = g.tracks.filter((t) => dist(t.x, t.y, x, y) <= R);
  const hostile = victims.filter((t) => isAircraftHostile(t.kind)).length;
  for (const t of victims) killTrack(g, t, by);
  for (const f of g.fighters) {
    if (f !== spare && isAirborne(f) && dist(f.x, f.y, x, y) <= R) loseFighter(g, f, 'friendlyFire');
  }
  for (let i = g.missiles.length - 1; i >= 0; i--) {
    if (dist(g.missiles[i].x, g.missiles[i].y, x, y) <= R) g.missiles.splice(i, 1);
  }
  return { hostile, victims: victims.length };
}

// W31 warhead. It always goes off and it takes everything in the circle.
export function nuclearBlast(g, x, y) {
  const { hostile, victims } = areaBlast(g, x, y, TUNE.herculesRadius, 'hercules');
  g.stats.nukes++;
  g.stats.bestBlast = Math.max(g.stats.bestBlast, hostile);
  if (hostile > 1) g.score += 100 * hostile;
  g.log.push({ type: 'nuke', t: g.time, hostile, victims });
  emit(g, 'nuke', { x, y, bombers: hostile, victims });
}

// ---------------------------------------------------------------- sites under attack

function hitGround(g, t) {
  const goal = t.goal;
  removeTrack(g, t);
  if (!goal) return;
  if (goal.type === 'city') return hitCity(g, t, goal.i);
  const o = goalObj(g, goal);
  if (!o || o.out) return;
  if (o.armor > 0) {
    o.armor--;
    emit(g, 'siteShrug', { goal, o, x: o.x, y: o.y });
    return;
  }
  o.out = true;
  g.stats.sitesHit++;
  g.money += goal.type === 'site' ? 6200000 : goal.type === 'base' ? 8800000 : 3100000;
  if (goal.type === 'base') {
    // Airborne fighters divert to the other base.
    const other = g.bases.findIndex((b, i) => i !== goal.i && !b.out);
    for (const f of g.fighters) {
      if (f.base === goal.i && isAirborne(f) && other >= 0) f.base = other;
    }
  }
  g.log.push({ type: 'siteHit', t: g.time, goal: { ...goal } });
  emit(g, 'siteHit', { goal, o, x: o.x, y: o.y });
}

export function restoreSite(g, goal) {
  const o = goalObj(g, goal);
  if (!o || !o.out) return;
  o.out = false;
  g.stats.siteRepairs++;
  if (goal.type === 'base') {
    for (const f of g.fighters) if (f.home === goal.i && !isAirborne(f)) f.base = goal.i;
  }
  emit(g, 'siteRestored', { goal, o });
}

function retargetBombers(g, deadIdx) {
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  if (!alive.length) return;
  for (const t of g.tracks) {
    if (!t.goal || t.goal.type !== 'city' || t.goal.i !== deadIdx) continue;
    const { item } = nearest(alive, t.x, t.y, (o) => o.c);
    t.goal = { type: 'city', i: item.i };
    aimTrack(t, item.c.x, item.c.y, t.kind === 'ghost' ? 14 * K : 0);
  }
}

function hitCity(g, t, idx) {
  const city = g.cities[idx];
  if (!city || !city.alive) return;
  city.hp--;
  g.stats.cityHits++;
  const lost = city.hp <= 0;
  // Did the computer wave this one through?
  const slipped = !t.vis && t.iff === 'FRIEND' && t.kind !== 'fastmissile';
  if (slipped) g.stats.slipped++;
  if (lost) {
    city.alive = false;
    g.stats.citiesLost++;
    retargetBombers(g, idx);
  }
  g.log.push({ type: 'cityHit', t: g.time, city: idx, lost, kind: t.kind, slipped });
  emit(g, 'cityHit', { city, lost, kind: t.kind, slipped, x: city.x, y: city.y });
  if (g.stats.citiesLost >= TUNE.maxCitiesLost && !g.over) {
    g.over = true;
    g.log.push({ type: 'gameOver', t: g.time, level: g.level });
    emit(g, 'gameOver');
  }
}

// ---------------------------------------------------------------- update

function updateTracks(g, dt) {
  for (const t of [...g.tracks]) {
    if (!t.alive || g.over) continue;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.remaining -= t.speed * dt;
    t.histT -= dt;
    if (t.histT <= 0) {
      t.histT = 0.25;
      t.hist.unshift({ x: t.x, y: t.y, t: g.time });
      if (t.hist.length > 40) t.hist.length = 40;
    }
    if (t.iffAt && g.time >= t.iffAt) {
      t.iffAt = 0;
      if (!g.effects.offline) {
        const before = t.iff;
        t.iff = readIff(g, t);
        t.iffMarkAt = g.time;
        emit(g, 'iff', { track: t, changed: before !== null && before !== t.iff });
      }
    }
    if (t.remaining <= 0) {
      if (t.goal && t.goal.type === 'exit') removeTrack(g, t);
      else if (isHostileKind(t.kind)) hitGround(g, t);
      else {
        if (t.kind === 'airliner' && t.goal && t.goal.type === 'city') {
          emit(g, 'landed', { city: g.cities[t.goal.i] });
        }
        removeTrack(g, t);
      }
    }
  }
}

function moveToward(o, x, y, step) {
  const d = dist(o.x, o.y, x, y);
  if (d <= step) {
    o.x = x;
    o.y = y;
    return 0;
  }
  o.heading = Math.atan2(y - o.y, x - o.x);
  o.x += ((x - o.x) / d) * step;
  o.y += ((y - o.y) / d) * step;
  return d - step;
}

// One try at the target. Returns true when the target is gone.
function fighterShot(g, f, t) {
  const genie = g.ups.has('genie') && g.ups.has('f106');
  g.stats.shotsF++;
  let gone = false;
  if (genie) {
    g.stats.genie++;
    const x = t.x;
    const y = t.y;
    emit(g, 'genie', { fighter: f, x, y });
    areaBlast(g, x, y, TUNE.genieRadius, 'genie', f);
    gone = true;
  } else {
    const p = hitChance(g, fighterKey(g), t.kind);
    const hit = g.rng() < p;
    g.log.push({ type: 'shot', weapon: fighterKey(g), kind: t.kind, hit, t: g.time });
    if (hit) {
      killTrack(g, t, 'fighter');
      gone = true;
    } else {
      g.stats.missesF++;
      emit(g, 'miss', { by: 'fighter', fighter: f, track: t, ...clampToScope(t.x, t.y) });
    }
  }
  // The tail gunner fires back on every try.
  if (g.rng() < TUNE.tailGunner && f.state !== 'lost') {
    const lost = g.rng() < 1 / 3;
    g.log.push({ type: 'gunner', lost, t: g.time });
    if (lost) {
      g.stats.gunnerLost++;
      loseFighter(g, f, 'gunnerLost');
    } else {
      g.stats.gunnerDamaged++;
      f.damaged = true;
      f.state = 'rtb';
      f.targetId = null;
      emit(g, 'gunnerDamaged', { fighter: f, x: f.x, y: f.y });
    }
    return gone;
  }
  return gone;
}

function updateFighters(g, dt) {
  const speed = fighterSpeed(g);
  for (const f of g.fighters) {
    const base = g.bases[f.base];
    if (f.state === 'rearm') {
      f.timer -= dt;
      if (f.timer <= 0) {
        f.state = 'ready';
        f.damaged = false;
      }
      continue;
    }
    if (f.state === 'lost') {
      f.timer -= dt;
      if (f.timer <= 0) {
        f.state = 'ready';
        f.damaged = false;
        f.base = g.bases[f.home].out ? f.base : f.home;
        f.x = g.bases[f.base].x;
        f.y = g.bases[f.base].y;
        emit(g, 'replaced', { fighter: f });
      }
      continue;
    }
    if (f.state === 'ready') continue;

    if (f.state === 'rtb') {
      if (moveToward(f, base.x, base.y, speed * (f.damaged ? 0.7 : 1) * dt) <= 1) {
        f.state = 'rearm';
        f.timer = TUNE.rearm * (g.ups.has('hangars') ? 0.5 : 1) * (f.damaged ? 1.5 : 1);
      }
      continue;
    }

    const t = trackById(g, f.targetId);
    if (!t) {
      f.state = 'rtb';
      f.targetId = null;
      emit(g, 'targetGone', { fighter: f });
      continue;
    }

    if (f.state === 'id') {
      f.x = t.x - 4 * K;
      f.y = t.y + 4 * K;
      f.timer -= dt;
      if (f.timer <= 0) {
        if (isAircraftHostile(t.kind)) {
          f.state = 'attack';
          f.timer = 0.35;
        } else {
          f.state = 'rtb';
          f.targetId = null;
          if (t.kind === 'ghost') {
            g.stats.ghostsChased++;
            removeTrack(g, t);
          }
        }
      }
      continue;
    }

    if (f.state === 'attack') {
      // Stay on his tail between tries.
      moveToward(f, t.x - 4 * K, t.y + 4 * K, Math.max(speed, t.speed * 1.2) * dt);
      f.timer -= dt;
      if (f.timer <= 0) {
        f.tries--;
        const gone = fighterShot(g, f, t);
        if (f.state !== 'attack') continue; // damaged or lost
        if (gone) {
          f.state = 'rtb';
          f.targetId = null;
        } else if (f.tries > 0) {
          f.timer = TUNE.shotGap;
        } else {
          f.state = 'rtb';
          f.targetId = null;
          emit(g, 'winchester', { fighter: f, track: t });
        }
      }
      continue;
    }

    const d = dist(f.x, f.y, t.x, t.y);

    // The F-102 can get close to a fast high-altitude bomber, but never reach it.
    if (t.kind === 'fast' && !g.ups.has('f106')) {
      if (f.state === 'out' && d < 24 * K) {
        f.state = 'strain';
        f.timer = 2.4;
        emit(g, 'straining', { fighter: f, track: t });
      }
      if (f.state === 'strain') {
        moveToward(f, t.x, t.y, t.speed * 0.35 * dt);
        f.timer -= dt;
        if (f.timer <= 0) {
          f.state = 'rtb';
          f.targetId = null;
          g.stats.cantClimb++;
          emit(g, 'cantClimb', { fighter: f, track: t });
        }
        continue;
      }
    }

    moveToward(f, t.x, t.y, speed * dt);
    if (dist(f.x, f.y, t.x, t.y) < TUNE.reach) {
      if (t.vis) {
        // Already identified: go straight to work.
        if (isAircraftHostile(t.kind)) {
          f.state = 'attack';
          f.timer = 0.35;
        } else {
          f.state = 'rtb';
          f.targetId = null;
        }
        continue;
      }
      f.state = 'id';
      f.timer = 0.9;
      g.stats.visualIds++;
      g.score += 25;
      t.vis = visualOf(t);
      emit(g, 'visual', { fighter: f, track: t });
    }
  }
}

// Eyes on the target beat any electronics.
export function visualOf(t) {
  if (t.kind === 'carrier') return 'CARRIER';
  if (isAircraftHostile(t.kind)) return 'BOMBER';
  if (t.kind === 'airliner') return 'AIRLINER';
  if (t.kind === 'sleigh') return 'SLEIGH';
  return 'NOTHING';
}

function updateMissiles(g, dt) {
  for (let i = g.missiles.length - 1; i >= 0; i--) {
    const m = g.missiles[i];
    if (!m) continue; // a blast this frame may have removed it
    const t = trackById(g, m.targetId);
    if (!t) {
      g.missiles.splice(i, 1);
      emit(g, 'wasted', { x: m.x, y: m.y });
      continue;
    }
    m.age += dt;
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 14) m.trail.shift();
    const sp = (m.herc ? TUNE.herculesSpeed : TUNE.bomarcSpeed) * Math.min(1, 0.5 + m.age);
    const left = moveToward(m, t.x, t.y, sp * dt);
    if (left <= 2.5 * K) {
      g.missiles.splice(i, 1);
      if (m.herc) nuclearBlast(g, t.x, t.y);
      else if (t.kind === 'ghost') killTrack(g, t, 'missile');
      else {
        const p = hitChance(g, 'bomarc', t.kind);
        const hit = g.rng() < p;
        g.log.push({ type: 'shot', weapon: 'bomarc', kind: t.kind, hit, t: g.time });
        if (hit) killTrack(g, t, 'missile');
        else {
          g.stats.missesM++;
          emit(g, 'miss', { by: 'missile', track: t, ...clampToScope(t.x, t.y) });
        }
      }
    }
  }
}

export function updateUnits(g, dt) {
  if (g.over) return;
  g.time += dt;
  g.score += dt * 10;
  if (g.missileStock < g.missileMax) {
    g.restockT += dt;
    const need = TUNE.restock * (g.ups.has('contract') ? 0.7 : 1);
    if (g.restockT >= need) {
      g.restockT = 0;
      g.missileStock++;
      emit(g, 'restock');
    }
  } else g.restockT = 0;

  updateTracks(g, dt);
  updateFighters(g, dt);
  updateMissiles(g, dt);

  // Ground Observer Corps: binoculars identify anything that gets close to a city.
  if (g.ups.has('observers')) {
    for (const t of g.tracks) {
      if (t.vis || t.kind === 'ghost' || t.kind === 'fastmissile') continue;
      if (t.kind === 'static' && !t.located) continue;
      if (g.cities.some((c) => c.alive && dist(c.x, c.y, t.x, t.y) < 34 * K)) {
        t.vis = visualOf(t);
        emit(g, 'observed', { track: t });
      }
    }
  }
  if (g.selected && g.selected.kind === 'fighter') {
    const f = fighterById(g, g.selected.id);
    if (!f || !isAirborne(f)) g.selected = null;
  }
}

// ---------------------------------------------------------------- alarms

// What the system believes a track is, which decides the alarm tier.
//   hostile: last IFF answer NO REPLY, visual ID BOMBER or CARRIER, a located S
//            track, or a fast missile
//   unknown: last answer GARBLED, or never asked
//   none:    last answer FRIEND, or visual ID AIRLINER, NOTHING or SLEIGH
export function beliefOf(t) {
  if (t.kind === 'fastmissile') return 'hostile';
  if (t.vis) return t.vis === 'BOMBER' || t.vis === 'CARRIER' ? 'hostile' : 'none';
  if (t.kind === 'static') return t.located ? 'hostile' : 'none';
  if (t.iff === 'NO REPLY') return 'hostile';
  if (t.iff === 'FRIEND') return 'none';
  return 'unknown';
}

export const CRITICAL_ETA = 15;

// Ground targets that a track appears to be heading for, with time to arrival.
// The system only knows what it sees: position, heading and its own beliefs.
export function computeThreats(g) {
  const threats = [];
  if (g.effects.offline) return threats;
  const ground = groundList(g).filter((o) => o.type === 'city' || g.level >= 5);
  for (const t of g.tracks) {
    if (!isVisible(g, t)) continue;
    if (t.goal && t.goal.type === 'exit') continue;
    const tier = beliefOf(t);
    if (tier === 'none') continue;
    const p = shownPos(t);
    let best = null;
    for (const o of ground) {
      if (o.type !== 'city' && o.o.out) continue;
      const rx = o.o.x - p.x;
      const ry = o.o.y - p.y;
      const along = (rx * t.vx + ry * t.vy) / t.speed;
      if (along <= -2) continue;
      const cross = Math.abs(rx * t.vy - ry * t.vx) / t.speed;
      if (cross > 9 * K) continue;
      const eta = Math.max(0, along) / t.speed;
      if (eta > 60) continue;
      // The best guess is the target it points at most squarely.
      const score = cross + eta * 0.05;
      if (!best || score < best.score) best = { o, eta, score };
    }
    if (!best) continue;
    const critical = best.eta <= CRITICAL_ETA;
    threats.push({
      goal: { type: best.o.type, i: best.o.i }, eta: best.eta, track: t, tier, critical,
      key: t.id + ':' + best.o.type + best.o.i,
    });
  }
  threats.sort((a, b) => (a.tier === b.tier ? a.eta - b.eta : a.tier === 'hostile' ? -1 : 1));
  return threats;
}

// Turn threats into alarm starts and stops. A hostile alarm sounds the klaxon; an
// unknown one chimes once. Alarms follow the answers the moment they change.
export function updateAlarms(g) {
  g.threats = computeThreats(g);
  const now = new Map();
  for (const th of g.threats) {
    if (!th.critical) continue;
    const prev = now.get(th.key);
    if (!prev || (prev.tier !== 'hostile' && th.tier === 'hostile')) now.set(th.key, th);
  }
  for (const [key, th] of now) {
    const had = g.alarmKeys.get(key);
    if (had === th.tier) continue;
    const t = th.track;
    g.log.push({
      type: 'alarm', tier: th.tier, t: g.time, kind: t.kind, iff: t.iff, vis: t.vis,
      located: t.located, goal: th.goal.type,
    });
    emit(g, th.tier === 'hostile' ? 'klaxon' : 'chime', { threat: th });
  }
  g.alarmKeys = new Map([...now].map(([k, th]) => [k, th.tier]));
}

export const hostileCritical = (g) => g.threats.filter((t) => t.critical && t.tier === 'hostile');
