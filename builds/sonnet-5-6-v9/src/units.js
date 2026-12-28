// World state and rules: cities, radar tracks, IFF, the two tiers of
// interceptors, rockets, chain reactions and the big blasts. No DOM, audio or
// drawing, so it runs headless. The sim reports what happened through g.events;
// main.js turns that into juice.

import { SIDE, onSide } from './side.js';

export const SCOPE = { cx: 200, cy: 200, r: 192 };
export const AREA = { x: 0, y: 0, w: 400, h: 400 };
export const TAU = Math.PI * 2;

export const TUNE = {
  bomberSpeed: 4.3,       // px/s on Monday
  fastMul: 1.75,
  knotsPerPx: 120,        // display only
  shortSpeed: 20,
  upSpeed: 28,            // the short-range jet after its upgrade
  longSpeed: 46,
  shortReach: 150,        // from the radar site, in pixels
  upReach: 172,
  missileSpeed: 60,
  nukeSpeed: 115,
  missileReach: 122,      // from a launch site
  nukeReach: 160,
  nukeRadius: 32,
  shrapnel: 18,
  shrapnelBig: 30,
  shrapnelDelay: 0.22,
  comboWindow: 3.5,
  missileMax: 5,
  restock: 14,
  rearmShort: 9,
  rearmLong: 15,
  replaceFighter: 35,
  iffDelay: 0.25,
  sweepPeriod: 2.6,
  radarExtra: 44,
  beamSeconds: 10,        // how long an abduction takes
  filmSeconds: 26,        // how long a spy plane needs
  spyRadius: 174,
  carrierStandoff: 164,
  carrierFuse: 11,
};

// How each night is paced. `bomber` is seconds between attackers on the
// middle difficulty. The lists are seconds into the night for the set pieces.
// Saucers only come if somebody shoots the UFO: see ufo.js.
export const NIGHT_TUNE = [
  { wave: 102, bomber: 9.4, speed: 1.0, raid: 0, fast: 0, airliner: 13, spyAt: [24, 76], carrierAt: [] },
  { wave: 115, bomber: 7.7, speed: 1.06, raid: 0.3, fast: 0, airliner: 14, spyAt: [20, 78], carrierAt: [] },
  { wave: 120, bomber: 7.5, speed: 1.08, raid: 0.22, fast: 0.2, airliner: 14, spyAt: [52], carrierAt: [24, 78] },
  { wave: 120, bomber: 7.6, speed: 1.13, raid: 0.14, fast: 0.1, airliner: 15, spyAt: [30, 80], carrierAt: [40, 92] },
  { wave: 108, bomber: 6.2, speed: 1.18, raid: 0.22, fast: 0.15, airliner: 17, spyAt: [30, 74], carrierAt: [16, 64] },
];

export const baseSpeed = (g) => TUNE.bomberSpeed * NIGHT_TUNE[g.night - 1].speed * g.diff.speed;

export const DIFFS = [
  { id: 'easy', name: '', blurb: '', interval: 1.35, speed: 0.86, limit: 4, charges: 3, need: 12, boss: 0.75 },
  { id: 'normal', name: '', blurb: '', interval: 0.94, speed: 1, limit: 3, charges: 2, need: 15, boss: 1 },
  { id: 'hard', name: '', blurb: '', interval: 0.68, speed: 1.2, limit: 3, charges: 1, need: 17, boss: 1.2 },
];

export const polar = (deg, frac) => ({
  x: SCOPE.cx + Math.cos((deg * Math.PI) / 180) * frac * SCOPE.r,
  y: SCOPE.cy + Math.sin((deg * Math.PI) / 180) * frac * SCOPE.r,
});

// Where things are is the same on both sides; what they are called is not.
const CITY_DEFS = [polar(-137, 0.72), polar(-36, 0.75), polar(14, 0.7), polar(60, 0.7), polar(122, 0.7), polar(178, 0.74)];

// Two bases of three short-range jets, one of two long-range ones.
const BASE_DEFS = [
  { type: 'shortjet', count: 3, ...polar(-14, 0.22) },
  { type: 'shortjet', count: 3, ...polar(166, 0.22) },
  { type: 'longjet', count: 2, ...polar(90, 0.28) },
];

const SITE_DEFS = [
  { name: 'NORTH', ...polar(-88, 0.4) },
  { name: 'EAST', ...polar(30, 0.38) },
  { name: 'WEST', ...polar(150, 0.38) },
];

export const HQ = { name: '', x: SCOPE.cx, y: SCOPE.cy };

onSide((side) => {
  HQ.name = side.hq;
  side.diffs.forEach((d, i) => Object.assign(DIFFS[i], d));
});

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

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const fromHQ = (p) => dist(SCOPE.cx, SCOPE.cy, p.x, p.y);

export const bearing = (x, y) => {
  const a = Math.atan2(y - SCOPE.cy, x - SCOPE.cx);
  return a < 0 ? a + TAU : a;
};

export function clampToScope(x, y, r = SCOPE.r - 6) {
  const dx = x - SCOPE.cx;
  const dy = y - SCOPE.cy;
  const d = Math.hypot(dx, dy);
  if (d <= r) return { x, y };
  return { x: SCOPE.cx + (dx / d) * r, y: SCOPE.cy + (dy / d) * r };
}

export const rimPoint = (a, r = SCOPE.r - 5) => ({ x: SCOPE.cx + Math.cos(a) * r, y: SCOPE.cy + Math.sin(a) * r });

export function createGame(seed = 1, diffIndex = 1) {
  const g = {
    seed,
    rng: mulberry32(seed),
    diff: DIFFS[diffIndex] || DIFFS[1],
    time: 0,
    night: 1,
    nightTime: 0,
    phase: 'wave',        // wave | calm | boss | mop | clear | won | lost
    phaseT: 0,
    score: 0,
    money: 0,
    won: false,
    ups: new Set(),
    flags: { trust: 0, reported: false, pork: 0, doomsday: false, doomsdayUsed: false, plan: null },
    events: [],
    cities: CITY_DEFS.map((c, i) => ({ ...c, name: SIDE.cities[i], hp: 1, alive: true })),
    bases: BASE_DEFS.map((b, i) => ({ ...b, name: SIDE.bases[i][0], call: SIDE.bases[i][1] })),
    sites: SITE_DEFS.map((s) => ({ ...s })),
    tracks: [],
    fighters: [],
    missiles: [],
    shrapnel: [],
    blasts: [],           // queued blasts from the big button
    beast: null,          // the Atomic Moose, or Bear
    shout: null,          // the Degausser, or the Great Hurrah
    blackout: 0,
    missileStock: TUNE.missileMax,
    missileMax: TUNE.missileMax,
    restockT: 0,
    nextTrack: 1,
    nextId: 1,
    selected: null,       // {kind: 'track' | 'fighter', id}
    sweep: Math.PI * 1.5,
    sweepPeriod: TUNE.sweepPeriod,
    roll: 0,
    combo: 0,
    comboT: 0,
    triple: 0,
    meter: 0,
    big: null,            // id of the loaded big-button weapon
    coffee: 0,            // tea, strictly speaking
    charges: { coffee: 0, ping: 0 },
    chargeBonus: 0,
    nextPing: 0,
    gag: null,
    gagAt: 0,
    gagBag: [],
    call: null,
    callAt: 0,
    usedCalls: new Set(),
    boss: null,
    ufo: null,            // the visitor on the scope, if any (ufo.js)
    ufoAt: [],            // seconds into the night when it calls
    provoked: false,      // somebody shot it down
    invasion: [],         // saucers on their way because of that
    tubeFail: 0,          // 0..1: how much of the machine the visitor has put out
    tubeOrder: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    stats: {
      bombers: 0, saucers: 0, fast: 0, airliners: 0, geese: 0, fightersLost: 0, ghosts: 0,
      cityHits: 0, citiesLost: 0, launchF: 0, launchShort: 0, launchLong: 0, launchM: 0, nukes: 0,
      bestChain: 0, bestCombo: 0, bigFired: 0, coffees: 0, pings: 0, calls: 0, missed: 0, gags: 0,
      perfect: 0, visualIds: 0, bosses: 0, cantClimb: 0, spies: 0, photos: 0, carriers: 0,
      saved: 0, impostors: 0, ufoSeen: 0, ufoShot: 0, ufoFired: 0, ufoSpared: 0, wake: 0,
    },
  };
  g.bases.forEach((base, bi) => {
    for (let k = 0; k < base.count; k++) {
      g.fighters.push({
        id: g.nextId++, callsign: base.call + ' ' + (k + 1), type: base.type, base: bi,
        x: base.x, y: base.y, state: 'ready', targetId: null, timer: 0,
      });
    }
  });
  return g;
}

export const emit = (g, type, data = {}) => g.events.push({ type, ...data });

export const jetName = (g, type) => (type === 'longjet' ? SIDE.jets.long : g.ups.has('upjet') ? SIDE.jets.upjet : SIDE.jets.short);
export const missileName = (g) => (g.ups.has('nuke') ? SIDE.missiles.nuke : SIDE.missiles.std);
export const shortRange = (g) => (g.ups.has('upjet') ? TUNE.upReach : TUNE.shortReach);
export const missileRange = (g) => (g.ups.has('nuke') ? TUNE.nukeReach : TUNE.missileReach);
export const jetSpeed = (g, type) => (type === 'longjet' ? TUNE.longSpeed : g.ups.has('upjet') ? TUNE.upSpeed : TUNE.shortSpeed);
export const rearmTime = (g, type) => (type === 'longjet' ? TUNE.rearmLong * (g.ups.has('coolant') ? 0.7 : 1) : TUNE.rearmShort)
  * (g.ups.has('hangars') ? 0.5 : 1);
// Somebody is in the way of the long-range jets: a mechanic, or a congressman.
export const coolantDry = (g) => !!(g.gag && g.gag.type === 'sitter');
// With most of the tubes out, nothing can be told to do anything.
export const TUBES_DEAD = 0.75;
export const tubesDead = (g) => g.tubeFail >= TUBES_DEAD;
export const shrapnelRadius = (g) => (g.ups.has('shrapnel') ? TUNE.shrapnelBig : TUNE.shrapnel);
export const citiesDown = (g) => g.cities.filter((c) => !c.alive).length;

export const trackById = (g, id) => g.tracks.find((t) => t.id === id) || null;
export const fighterById = (g, id) => g.fighters.find((f) => f.id === id) || null;
export const isBusy = (f) => f.state === 'out' || f.state === 'strain' || f.state === 'id';
export const isAirborne = (f) => isBusy(f) || f.state === 'rtb';
export const readyFighters = (g, type) => g.fighters.filter((f) => f.state === 'ready' && (!type || f.type === type)).length;
export const jetsOn = (g, trackId) => g.fighters.filter((f) => f.targetId === trackId && isBusy(f));
export const fighterOn = (g, trackId) => jetsOn(g, trackId)[0] || null;
export const missilesOn = (g, trackId) => g.missiles.filter((m) => m.targetId === trackId);

const HOSTILE = new Set(['bomber', 'fast', 'saucer', 'hopper', 'egg', 'cruise', 'drone', 'boss', 'spy', 'carrier', 'abductor', 'impostor']);
export const isHostile = (t) => HOSTILE.has(t.kind);
const ALIEN = new Set(['saucer', 'hopper', 'drone', 'abductor', 'impostor']);
// A boss's escorts are only from elsewhere if the boss is.
const otherworldly = (t) => ALIEN.has(t.kind) && !t.earthly;
export const isAlienKind = (kind) => ALIEN.has(kind);
// An impostor looks like anyone else until somebody has seen under the hat.
export const isAlien = (t) => (otherworldly(t) && !(t.kind === 'impostor' && !t.vis))
  || t.boss === 'spinner' || t.boss === 'mother';
export const needsRocket = (t) => t.kind === 'egg' || t.kind === 'cruise';

// What the computer thinks a track is, from what the player has actually learned.
export function belief(t) {
  if (t.kind === 'boss') return 'hostile';
  if (t.kind === 'impostor') return t.vis ? 'hostile' : t.iff ? 'friend' : 'unknown';
  if (ALIEN.has(t.kind) || needsRocket(t)) return 'hostile';
  if (t.vis === 'BOMBER' || t.vis === 'SPY') return 'hostile';
  if (t.vis === 'AIRLINER' || t.vis === 'NOTHING' || t.vis === 'GOOSE') return 'friend';
  if (t.iff === 'NO REPLY') return 'hostile';
  if (t.iff === 'FRIEND') return 'friend';
  return 'unknown';
}

// What a pair of eyes reports.
export function seenAs(t) {
  if (t.kind === 'spy') return 'SPY';
  if (otherworldly(t)) return 'SAUCER';
  if (isHostile(t)) return 'BOMBER';
  return t.kind === 'airliner' ? 'AIRLINER' : t.kind === 'goose' ? 'GOOSE' : 'NOTHING';
}

// ---------------------------------------------------------------- tracks

export const targetOf = (g, t) => (t.city === -2 ? HQ : t.city >= 0 ? g.cities[t.city] : null);

// Where an abductor hangs while it works.
export const hoverPoint = (c) => ({ x: c.x, y: c.y - 17 });

// Where the player currently sees a track: its newest radar paint, or the real
// position for the contacts that never drop off the scope.
export const shownPos = (t) => (t.live || !t.paints.length ? clampToScope(t.x, t.y) : t.paints[0]);

export const inShortRange = (g, t) => fromHQ(shownPos(t)) <= shortRange(g) + t.size;

const holdFor = (period) => period * 1.35 + 0.15;

export const isVisible = (g, t) => t.live
  || (t.paints.length > 0 && g.time - t.paints[0].t <= Math.max(t.paints[0].hold || 0, holdFor(g.sweepPeriod)));

export function paintTrack(g, t) {
  const p = clampToScope(t.x, t.y);
  t.paints.unshift({ x: p.x, y: p.y, t: g.time, hold: holdFor(g.sweepPeriod) });
  if (t.paints.length > 7) t.paints.length = 7;
}

export function spawnTrack(g, o) {
  const dx = o.toX - o.x;
  const dy = o.toY - o.y;
  const d = Math.hypot(dx, dy) || 1;
  const kind = o.kind;
  const alt = kind === 'spy' ? 70 + Math.floor(g.rng() * 5)
    : kind === 'fast' ? 55 + Math.floor(g.rng() * 11)
      : kind === 'airliner' ? 25 + Math.floor(g.rng() * 11)
        : kind === 'goose' ? 2 + Math.floor(g.rng() * 3)
          : 29 + Math.floor(g.rng() * 12);
  const speed = o.speed;
  const t = {
    id: g.nextId++,
    num: 'T' + String(g.nextTrack++).padStart(2, '0'),
    kind,
    x: o.x, y: o.y, bx: o.x, by: o.y,
    vx: (dx / d) * speed,
    vy: (dy / d) * speed,
    speed,
    remaining: o.remaining !== undefined ? o.remaining : d,
    city: o.city !== undefined ? o.city : -1,
    move: o.move || 'straight',
    reply: o.reply || 'NO REPLY',
    knots: Math.round((speed * TUNE.knotsPerPx) / 10) * 10,
    alt,
    paints: [],
    iff: null,
    iffAt: 0,
    asked: false,
    vis: null,
    hp: o.hp || 1,
    maxHp: o.hp || 1,
    size: o.size || 0,       // extra hit radius for big contacts
    boss: o.boss || null,
    live: !!o.live,
    shield: !!o.shield,
    earthly: !!o.earthly,
    stun: 0,
    hopT: 3 + g.rng() * 2,
    splitAt: o.splitAt || 0,
    wob: g.rng() * TAU,
    ang: o.ang || 0,         // spy planes circle
    dir: o.dir || 1,
    film: 0,
    beaming: false,
    beam: 0,
    holding: false,
    fuse: 0,
    leaving: false,
    born: g.time,
    alive: true,
  };
  g.tracks.push(t);
  paintTrack(g, t);
  // Seed a short history behind the track so its heading reads immediately.
  if (!o.noHistory) {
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

// Point a track at a new target from wherever it is now.
export function aimAt(t, x, y) {
  const dx = x - t.bx;
  const dy = y - t.by;
  const d = Math.hypot(dx, dy) || 1;
  t.vx = (dx / d) * t.speed;
  t.vy = (dy / d) * t.speed;
  t.remaining = d;
}

function aimAtCity(t, c) {
  const p = t.kind === 'abductor' ? hoverPoint(c) : c;
  aimAt(t, p.x, p.y);
}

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

export function updateSweep(g, dt) {
  const prev = g.sweep;
  // Dying tubes drag the sweep; with all of them out it stops.
  const power = g.tubeFail >= 0.95 ? 0 : 1 - 0.7 * g.tubeFail;
  const delta = (TAU / g.sweepPeriod) * dt * power;
  g.sweep = (prev + delta) % TAU;
  for (const t of g.tracks) {
    const rel = (bearing(t.x, t.y) - prev + TAU) % TAU;
    if (rel < delta && (!t.paints.length || g.time - t.paints[0].t > 0.4)) paintTrack(g, t);
  }
}

// Pick a target city and an entry bearing that leave at least `minTravel` seconds.
export function plotCourse(g, speed, minTravel, r = SCOPE.r - 5) {
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  const need = speed * minTravel;
  let best = null;
  for (let tries = 0; tries < 60; tries++) {
    const { c, i } = alive[Math.floor(g.rng() * alive.length)];
    const a = g.rng() * TAU;
    const p = rimPoint(a, r);
    const d = dist(p.x, p.y, c.x, c.y);
    if (!best || d > best.d) best = { city: i, a, d };
    if (d >= need) return { city: i, a, d };
  }
  // Fall back to the longest run available: enter from the far side.
  for (const { c, i } of alive) {
    const a = Math.atan2(SCOPE.cy - c.y, SCOPE.cx - c.x);
    const p = rimPoint(a, r);
    const d = dist(p.x, p.y, c.x, c.y);
    if (d > best.d) best = { city: i, a, d };
  }
  return best;
}

// ---------------------------------------------------------------- IFF

export function interrogate(g, t) {
  if (t.iffAt || t.kind === 'ufo') return;   // it has no transponder to ask
  // An answer garbled by the cockroach is worth asking again once it is gone.
  if (t.iff && !(t.bugged && !(g.gag && g.gag.type === 'moth'))) return;
  t.iffAt = g.time + TUNE.iffDelay;
  t.asked = true;
}

export function answerIff(g, t) {
  t.iffAt = 0;
  t.bugged = !!(g.gag && g.gag.type === 'moth') && !g.ups.has('iff');
  t.iff = t.bugged ? 'GARBLED' : t.reply;
  t.asked = true;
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

// ---------------------------------------------------------------- weapons

export function fighterOption(g, t, type) {
  if (tubesDead(g)) return { ok: false, reason: 'TUBES' };
  if (needsRocket(t)) return { ok: false, reason: 'ROCKET' };
  if (t.shield) return { ok: false, reason: 'SHIELD' };
  // A tough contact can take several jets at once; everything else takes one.
  if (jetsOn(g, t.id).length >= Math.min(3, t.hp)) return { ok: false, reason: 'SENT' };
  if (type === 'shortjet' && !inShortRange(g, t)) return { ok: false, reason: 'RANGE_JET' };
  if (type === 'longjet' && coolantDry(g)) return { ok: false, reason: 'DRY' };
  const p = shownPos(t);
  const mine = g.fighters.filter((f) => f.type === type);
  const ready = mine.filter((f) => f.state === 'ready');
  if (ready.length) return { ok: true, fighter: nearest(ready, p.x, p.y, (f) => g.bases[f.base]).item };
  const homing = mine.filter((f) => f.state === 'rtb');
  if (homing.length) return { ok: true, retask: true, fighter: nearest(homing, p.x, p.y).item };
  return { ok: false, reason: 'NONE' };
}

export const beyondRim = (t) => Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) > SCOPE.r;

export function missileOption(g, t) {
  if (tubesDead(g)) return { ok: false, reason: 'TUBES' };
  if (t.shield) return { ok: false, reason: 'SHIELD' };
  if (t.kind === 'spy' && !g.ups.has('nuke')) return { ok: false, reason: 'HIGH' };
  if (missilesOn(g, t.id).length >= t.hp) return { ok: false, reason: 'SENT' };
  if (g.missileStock < 1) return { ok: false, reason: 'EMPTY' };
  const p = beyondRim(t) ? t : shownPos(t);
  const reach = missileRange(g) + t.size;
  let { item, d } = nearest(g.sites, p.x, p.y);
  if (d > reach) return { ok: false, reason: 'RANGE' };
  // Something that quick is best met head on, from a site it is coming toward.
  if (t.kind === 'ufo') {
    const ahead = { x: p.x + t.vx * 2.5, y: p.y + t.vy * 2.5 };
    item = nearest(g.sites.filter((s) => dist(s.x, s.y, p.x, p.y) <= reach), ahead.x, ahead.y).item;
  }
  return { ok: true, site: item };
}

export function sendFighter(g, f, t) {
  if (f.state === 'ready') {
    f.x = g.bases[f.base].x;
    f.y = g.bases[f.base].y;
  }
  f.state = 'out';
  f.targetId = t.id;
  f.timer = 0;
}

// Redirecting a jet by hand obeys the same limits as sending one.
export function canRedirect(g, f, t) {
  if (tubesDead(g)) return { ok: false, reason: 'TUBES' };
  if (needsRocket(t)) return { ok: false, reason: 'ROCKET' };
  if (t.shield) return { ok: false, reason: 'SHIELD' };
  if (f.type === 'shortjet' && !inShortRange(g, t)) return { ok: false, reason: 'RANGE_JET' };
  if (f.targetId === t.id || jetsOn(g, t.id).length >= Math.min(3, t.hp)) return { ok: false, reason: 'SENT' };
  return { ok: true };
}

export function launchFighter(g, t, type) {
  const o = fighterOption(g, t, type);
  if (!o.ok) {
    emit(g, 'deny', { weapon: type, reason: o.reason, track: t });
    return false;
  }
  sendFighter(g, o.fighter, t);
  g.stats.launchF++;
  g.stats[type === 'longjet' ? 'launchLong' : 'launchShort']++;
  g.money += o.retask ? 0 : type === 'longjet' ? 210000 : 64000;
  emit(g, 'launchFighter', { fighter: o.fighter, track: t, retask: !!o.retask });
  return true;
}

export function pushMissile(g, site, t, herc, extra = {}) {
  g.missiles.push({
    id: g.nextId++, x: site.x, y: site.y, targetId: t.id, herc, trail: [], age: 0, ...extra,
  });
}

export function launchMissile(g, t) {
  const o = missileOption(g, t);
  if (!o.ok) {
    emit(g, 'deny', { weapon: 'missile', reason: o.reason, track: t });
    return false;
  }
  const herc = g.ups.has('nuke');
  g.missileStock--;
  pushMissile(g, o.site, t, herc);
  g.stats.launchM++;
  if (t.kind === 'ufo') g.stats.ufoFired++;
  g.money += herc ? 1900000 : 700000;
  emit(g, 'launchMissile', { track: t, site: o.site, herc });
  return true;
}

export function recallFighter(g, f) {
  if (!f || !isBusy(f)) return false;
  f.state = 'rtb';
  f.targetId = null;
  emit(g, 'recall', { fighter: f });
  return true;
}

// ---------------------------------------------------------------- damage

export function addMeter(g, n) {
  if (g.big) return;
  g.meter += n;
  if (g.meter >= g.diff.need * (g.ups.has('budget') ? 0.7 : 1)) loadBig(g);
}

export function loadBig(g) {
  if (g.big) return;
  const list = ['barrage', 'beast', 'shout', 'spree'];
  // Never hand out the same toy twice running.
  const pool = list.filter((id) => id !== g.lastBig);
  g.big = pool[Math.floor(g.rng() * pool.length)];
  g.lastBig = g.big;
  g.meter = 0;
  emit(g, 'bigReady', { id: g.big });
}

const POINTS = {
  bomber: 100, fast: 250, saucer: 150, hopper: 250, egg: 100, cruise: 200, drone: 150,
  boss: 2000, spy: 500, carrier: 300, abductor: 350, impostor: 350, ufo: 1000,
};

// Hurt a track. Boss contacts take several hits; everything else takes one.
// `how` says what did it ({jet} or {herc}), for anyone who wants to film it.
export function damage(g, t, n, by, chain = 0, how) {
  if (!t.alive) return false;
  if (t.shield) {
    emit(g, 'shielded', { track: t, x: t.x, y: t.y });
    return false;
  }
  if (isHostile(t)) {
    t.hp -= n;
    if (t.hp > 0) {
      emit(g, 'bossHit', { track: t, by, how, x: t.x, y: t.y });
      return false;
    }
  }
  killTrack(g, t, by, chain, how);
  return true;
}

export function killTrack(g, t, by, chain = 0, how) {
  const pos = clampToScope(t.x, t.y);
  removeTrack(g, t);
  if (isHostile(t)) {
    g.combo = g.comboT > 0 ? g.combo + 1 : 1;
    g.comboT = TUNE.comboWindow;
    g.stats.bestCombo = Math.max(g.stats.bestCombo, g.combo);
    g.stats.bestChain = Math.max(g.stats.bestChain, chain + 1);
    const triple = g.triple > 0 ? 3 : 1;
    if (g.triple > 0) g.triple--;
    const pts = POINTS[t.kind] * Math.min(5, g.combo) * triple;
    g.score += pts;
    if (otherworldly(t)) g.stats.saucers++;
    else if (t.kind !== 'boss') g.stats.bombers++;
    if (t.kind === 'fast') g.stats.fast++;
    if (t.kind === 'spy') g.stats.spies++;
    if (t.kind === 'carrier' && !t.leaving) g.stats.carriers++;
    if (t.kind === 'impostor') g.stats.impostors++;
    let fill = needsRocket(t) || t.kind === 'drone' ? 0.5 : 1;
    if (chain > 0) fill += 0.5;
    if (g.night === 5 && g.flags.plan === 'war') fill *= 1.25;
    addMeter(g, fill);
    g.shrapnel.push({ x: t.x, y: t.y, t: TUNE.shrapnelDelay, r: shrapnelRadius(g), chain: chain + 1 });
    emit(g, 'kill', { track: t, by, how, pts, chain, combo: g.combo, ...pos });
    if (t.kind === 'abductor' && t.beaming) {
      const city = targetOf(g, t);
      g.stats.saved++;
      g.score += 300;
      emit(g, 'saved', { city, x: city.x, y: city.y });
    }
  } else if (t.kind === 'airliner') {
    g.score = Math.max(0, g.score - 1000);
    g.stats.airliners++;
    g.money += 8000000;
    emit(g, 'scandal', { track: t, by, ...pos });
  } else if (t.kind === 'ufo') {
    // Only a deliberate shot does this, and it cannot be taken back.
    g.score += POINTS.ufo;
    g.stats.ufoShot++;
    g.provoked = true;
    if (g.ufo) g.ufo.shot = true;
    emit(g, 'ufoDown', { track: t, by, how, ...pos });
  } else if (t.kind === 'goose') {
    g.score = Math.max(0, g.score - 300);
    g.stats.geese++;
    emit(g, 'goose', { track: t, by, ...pos });
  } else {
    g.stats.ghosts++;
    emit(g, 'ghostGone', { track: t, by, ...pos });
  }
}

function updateShrapnel(g, dt) {
  for (let i = g.shrapnel.length - 1; i >= 0; i--) {
    const s = g.shrapnel[i];
    s.t -= dt;
    if (s.t > 0) continue;
    g.shrapnel.splice(i, 1);
    // Airliners and geese are never hurt by shrapnel. Nor is anyone wearing
    // an airliner's hat that nobody has looked under.
    const hit = g.tracks.filter((t) => (isHostile(t) || t.kind === 'ghost') && !t.shield
      && !(t.kind === 'impostor' && !t.vis) && dist(t.x, t.y, s.x, s.y) <= s.r + t.size);
    if (hit.length) emit(g, 'shrapnel', { x: s.x, y: s.y, r: s.r, chain: s.chain, n: hit.length });
    for (const t of hit) {
      if (t.kind === 'ghost') removeTrack(g, t);
      else damage(g, t, 1, 'chain', s.chain);
    }
  }
}

// The big warhead: everything inside goes, friend or foe. Cities are spared.
// `spareUfo` is for blasts nobody aimed: only a deliberate shot provokes the visitor.
export function nuclearBlast(g, x, y, R = TUNE.nukeRadius, spareUfo = false) {
  const victims = g.tracks.filter((t) => dist(t.x, t.y, x, y) <= R + t.size && !(spareUfo && t.kind === 'ufo'));
  const enemies = victims.filter(isHostile).length;
  g.stats.nukes++;
  emit(g, 'nuke', { x, y, enemies, r: R, kinds: victims.filter(isHostile).map((t) => ({ kind: t.kind, boss: t.boss })) });
  for (const t of victims) if (t.alive) damage(g, t, t.kind === 'boss' ? 2 : 99, 'nuke');
  for (const f of g.fighters) {
    if (isAirborne(f) && dist(f.x, f.y, x, y) <= R) loseFighter(g, f);
  }
}

// `blameless` is for jets swatted by the visitor's wake: nobody's fault.
export function loseFighter(g, f, blameless = false) {
  f.state = 'lost';
  f.targetId = null;
  f.timer = TUNE.replaceFighter;
  if (blameless) return;
  g.stats.fightersLost++;
  g.score = Math.max(0, g.score - 300);
  g.money += 3000000;
  emit(g, 'friendlyFire', { fighter: f, x: f.x, y: f.y });
}

// ---------------------------------------------------------------- update

export function retargetFrom(g, deadIdx) {
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  if (!alive.length) return;
  for (const t of g.tracks) {
    if (t.city !== deadIdx) continue;
    const { item } = nearest(alive, t.x, t.y, (o) => o.c);
    t.city = item.i;
    t.beaming = false;
    t.beam = 0;
    aimAtCity(t, item.c);
  }
}

function hitCity(g, t) {
  const idx = t.city;
  const city = targetOf(g, t);
  const abducted = t.kind === 'abductor';
  removeTrack(g, t);
  // A boss that gets through was not shot down: see finish() in bosses.js.
  const b = g.boss;
  if (b && !b.done && (b.core === t.id || (b.id === 'geese' && t.boss === 'geese'
    && !g.tracks.some((o) => o.boss === 'geese' && o.kind === 'bomber')))) b.escaped = true;
  if (idx === -2) {
    g.phase = 'lost';
    emit(g, 'hqHit', { x: HQ.x, y: HQ.y });
    emit(g, 'gameOver');
    return;
  }
  if (!city || !city.alive) return;
  city.hp--;
  g.stats.cityHits++;
  const lost = city.hp <= 0;
  if (lost) {
    city.alive = false;
    g.stats.citiesLost++;
    retargetFrom(g, idx);
  }
  emit(g, 'cityHit', { city, lost, abducted, track: t, x: city.x, y: city.y });
  if (citiesDown(g) >= g.diff.limit && g.phase !== 'lost') {
    g.phase = 'lost';
    emit(g, 'gameOver');
  }
}

function moveTrack(g, t, dt) {
  if (t.stun > 0) {
    t.stun -= dt;
    return;
  }
  if (t.move === 'orbit' || t.move === 'ufo') return;   // bosses.js and ufo.js place these
  if (t.move === 'arc') {
    // A spy plane flies a long curve along the edge.
    t.ang += (t.speed / TUNE.spyRadius) * t.dir * dt;
    const p = rimPoint(t.ang, TUNE.spyRadius);
    t.x = t.bx = p.x;
    t.y = t.by = p.y;
    t.vx = -Math.sin(t.ang) * t.speed * t.dir;
    t.vy = Math.cos(t.ang) * t.speed * t.dir;
    return;
  }
  if (t.beaming || t.holding) return;
  t.bx += t.vx * dt;
  t.by += t.vy * dt;
  t.remaining -= t.speed * dt;
  let off = 0;
  if (t.move === 'goose') off = Math.sin(g.time * 2.4 + t.wob) * 6;
  else if (t.move === 'weave') off = Math.sin(g.time * 1.1 + t.wob) * 16 * Math.min(1, t.remaining / 80);
  else if (t.move === 'jitter') off = Math.sin(g.time * 5 + t.wob) * 4 * Math.min(1, t.remaining / 40);
  else if (t.move === 'hop') {
    t.hopT -= dt;
    if (t.hopT <= 0 && t.remaining > 60) {
      const jump = 22;
      const side = (g.rng() * 2 - 1) * 26;
      const ux = t.vx / t.speed;
      const uy = t.vy / t.speed;
      const from = clampToScope(t.x, t.y);
      t.bx += ux * jump - uy * side;
      t.by += uy * jump + ux * side;
      const inside = clampToScope(t.bx, t.by);
      t.bx = inside.x;
      t.by = inside.y;
      const c = targetOf(g, t);
      if (c) aimAt(t, c.x, c.y);
      t.hopT = 3.4 + g.rng() * 1.6;
      t.x = t.bx;
      t.y = t.by;
      paintTrack(g, t);
      emit(g, 'hop', { from, to: { x: t.x, y: t.y }, track: t });
    }
  }
  t.x = t.bx - (t.vy / t.speed) * off;
  t.y = t.by + (t.vx / t.speed) * off;
}

// A formation breaks up: the wingmen pick cities of their own.
function maybeSplit(g, t) {
  if (!t.splitAt || t.remaining > t.splitAt) return;
  t.splitAt = 0;
  const alive = g.cities.map((c, i) => ({ c, i }))
    .filter((o) => o.c.alive && o.i !== t.city && dist(o.c.x, o.c.y, t.x, t.y) > 70);
  if (!alive.length) return;
  const o = alive[Math.floor(g.rng() * alive.length)];
  t.city = o.i;
  aimAt(t, o.c.x, o.c.y);
}

// What the spy, the carrier, the abductor and the impostor do besides fly.
function updateRoles(g, t, dt) {
  if (t.kind === 'spy') {
    t.film += dt;
    if (t.film >= TUNE.filmSeconds) {
      removeTrack(g, t);
      g.stats.photos++;
      g.score = Math.max(0, g.score - 500);
      if (!g.big) g.meter = Math.max(0, g.meter - 5);
      emit(g, 'photographed', { x: t.x, y: t.y });
    }
  } else if (t.kind === 'carrier') {
    if (!t.holding && !t.leaving && fromHQ(t) <= TUNE.carrierStandoff) {
      t.holding = true;
      t.live = true;
      t.fuse = TUNE.carrierFuse;
      emit(g, 'carrierHold', { track: t });
    } else if (t.holding && t.stun <= 0) {
      t.fuse -= dt;
      const c = targetOf(g, t);
      if (t.fuse <= 0 && c) {
        spawnTrack(g, {
          kind: 'cruise', x: t.x, y: t.y, toX: c.x, toY: c.y, city: t.city,
          speed: baseSpeed(g) * 1.8, live: true, noHistory: true,
        });
        emit(g, 'cruise', { x: t.x, y: t.y, city: c });
        // Job done, it turns for home.
        t.holding = false;
        t.leaving = true;
        t.city = -1;
        t.speed *= 1.7;
        const away = rimPoint(bearing(t.x, t.y), SCOPE.r + 24);
        t.bx = t.x;
        t.by = t.y;
        aimAt(t, away.x, away.y);
      }
    }
  } else if (t.kind === 'abductor') {
    if (t.beaming && t.stun <= 0) {
      t.beam += dt;
      if (t.beam >= TUNE.beamSeconds) hitCity(g, t);
    } else if (!t.beaming && t.remaining <= 0) {
      t.beaming = true;
      t.live = true;
      paintTrack(g, t);
      emit(g, 'beamStart', { track: t, city: targetOf(g, t) });
    }
  } else if (t.kind === 'impostor' && !t.vis) {
    const c = targetOf(g, t);
    if (c && dist(c.x, c.y, t.x, t.y) / t.speed <= 9) {
      t.vis = 'SAUCER';
      emit(g, 'unmask', { track: t, itself: true, ...clampToScope(t.x, t.y) });
    }
  }
}

function updateTracks(g, dt) {
  for (const t of [...g.tracks]) {
    if (!t.alive || g.phase === 'lost') continue;
    moveTrack(g, t, dt);
    maybeSplit(g, t);
    updateRoles(g, t, dt);
    if (!t.alive) continue;
    if (t.iffAt && g.time >= t.iffAt) {
      answerIff(g, t);
      emit(g, 'iff', { track: t });
    }
    if (t.move === 'orbit' || t.move === 'arc' || t.move === 'ufo' || t.beaming || t.holding || t.kind === 'abductor') continue;
    if (t.remaining > 0) continue;
    if (isHostile(t) && !t.leaving) hitCity(g, t);
    else {
      if (t.kind === 'airliner' && t.city >= 0) emit(g, 'landed', { city: g.cities[t.city] });
      removeTrack(g, t);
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

function goHome(f) {
  f.state = 'rtb';
  f.targetId = null;
}

function updateFighters(g, dt) {
  for (const f of g.fighters) {
    const speed = jetSpeed(g, f.type);
    const base = g.bases[f.base];
    if (f.state === 'rearm' || f.state === 'lost') {
      // Nobody refuels a long-range jet with a man in the way.
      if (f.type === 'longjet' && coolantDry(g)) continue;
      f.timer -= dt;
      if (f.timer <= 0) {
        if (f.state === 'lost') emit(g, 'replaced', { fighter: f });
        f.state = 'ready';
        f.x = base.x;
        f.y = base.y;
      }
      continue;
    }
    if (f.state === 'ready') continue;

    if (f.state === 'rtb') {
      if (moveToward(f, base.x, base.y, speed * dt) <= 1) {
        f.state = 'rearm';
        f.timer = rearmTime(g, f.type);
      }
      continue;
    }

    const t = trackById(g, f.targetId);
    if (!t) {
      goHome(f);
      emit(g, 'targetGone', { fighter: f });
      continue;
    }
    if (f.type === 'shortjet' && fromHQ(t) > shortRange(g) + t.size + 8) {
      goHome(f);
      emit(g, 'bingo', { fighter: f });
      continue;
    }

    if (f.state === 'id') {
      f.x = t.x - 6 - t.size;
      f.y = t.y + 6;
      f.timer -= dt;
      if (f.timer > 0) continue;
      const how = { jet: jetName(g, f.type) };
      if (isHostile(t)) damage(g, t, f.type === 'longjet' && t.kind === 'boss' ? 2 : 1, 'fighter', 0, how);
      else if (t.kind === 'ghost') killTrack(g, t, 'fighter', 0, how);
      goHome(f);
      continue;
    }

    const d = dist(f.x, f.y, t.x, t.y);

    // The short-range jet can get close to a high flyer, but never reach it.
    if (t.kind === 'fast' && f.type === 'shortjet') {
      if (f.state === 'out' && d < 30) {
        f.state = 'strain';
        f.timer = 2.2;
        emit(g, 'straining', { fighter: f, track: t });
      }
      if (f.state === 'strain') {
        moveToward(f, t.x, t.y, t.speed * 0.35 * dt);
        f.timer -= dt;
        if (f.timer <= 0) {
          goHome(f);
          g.stats.cantClimb++;
          emit(g, 'cantClimb', { fighter: f, track: t });
        }
        continue;
      }
    }

    moveToward(f, t.x, t.y, speed * dt);
    if (dist(f.x, f.y, t.x, t.y) < 7 + t.size) {
      f.state = 'id';
      f.timer = f.type === 'longjet' ? 0.5 : 0.7;
      // A pilot can look at the visitor all he likes; there is nothing to name.
      if (t.kind === 'ufo') {
        f.ufoSafe = g.time + 4;
        emit(g, 'visual', { fighter: f, track: t });
        continue;
      }
      g.stats.visualIds++;
      g.score += 25;
      // Eyes on the target beat any electronics.
      const unmasking = t.kind === 'impostor' && !t.vis;
      t.vis = seenAs(t);
      emit(g, 'visual', { fighter: f, track: t });
      if (unmasking) emit(g, 'unmask', { track: t, ...clampToScope(t.x, t.y) });
    }
  }
}

function updateMissiles(g, dt) {
  for (let i = g.missiles.length - 1; i >= 0; i--) {
    const m = g.missiles[i];
    if (!m) continue;
    let t = trackById(g, m.targetId);
    if (!t) {
      // Its target went up in a chain: find another close by, or bring it home.
      const near = nearest(g.tracks.filter((o) => isHostile(o) && !o.shield && belief(o) !== 'friend'
        && (m.herc || o.kind !== 'spy')), m.x, m.y);
      if (near.item && near.d < 90) {
        m.targetId = near.item.id;
        t = near.item;
      } else {
        g.missiles.splice(i, 1);
        if (!m.free) g.missileStock = Math.min(g.missileMax, g.missileStock + 1);
        emit(g, 'recovered', { x: m.x, y: m.y });
        continue;
      }
    }
    m.age += dt;
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > 16) m.trail.shift();
    const sp = (m.herc ? TUNE.nukeSpeed : m.speed || TUNE.missileSpeed) * Math.min(1, 0.5 + m.age);
    if (moveToward(m, t.x, t.y, sp * dt) <= 3 + t.size) {
      g.missiles.splice(i, 1);
      if (m.herc) nuclearBlast(g, t.x, t.y);
      else damage(g, t, 1, m.west ? 'west' : 'missile', 0, { herc: false });
    }
  }
}

export function updateUnits(g, dt) {
  g.time += dt;
  g.score += dt * 5;
  if (g.comboT > 0) {
    g.comboT -= dt;
    if (g.comboT <= 0) g.combo = 0;
  }
  if (g.missileStock < g.missileMax) {
    g.restockT += dt;
    if (g.restockT >= TUNE.restock * (g.ups.has('stock') ? 0.7 : 1)) {
      g.restockT = 0;
      g.missileStock++;
      emit(g, 'restock');
    }
  } else g.restockT = 0;

  updateTracks(g, dt);
  updateFighters(g, dt);
  updateMissiles(g, dt);
  updateShrapnel(g, dt);

  // Volunteers with binoculars identify anything that gets close to a city.
  if (g.ups.has('spotters')) {
    for (const t of g.tracks) {
      if (t.vis || t.kind === 'ghost' || t.kind === 'ufo' || t.boss) continue;
      if (g.cities.some((c) => c.alive && dist(c.x, c.y, t.x, t.y) < 44)) {
        t.vis = seenAs(t);
        emit(g, 'observed', { track: t });
      }
    }
  }
  if (g.selected && g.selected.kind === 'fighter') {
    const f = fighterById(g, g.selected.id);
    if (!f || !isAirborne(f)) g.selected = null;
  }
}

// ---------------------------------------------------------------- threats

// Targets that a not-known-friendly track is bound for, with time to arrival.
// The computer has worked out where each one is going; passing by is not a threat.
// Two tiers: `critical` rings the klaxon, the rest only mark the city.
export function computeThreats(g) {
  const threats = [];
  for (const t of g.tracks) {
    if (!isVisible(g, t) || t.move === 'orbit' || t.move === 'arc' || t.leaving) continue;
    const b = belief(t);
    if (b === 'friend') continue;
    const c = targetOf(g, t);
    if (!c || c.alive === false) continue;
    let eta;
    if (t.kind === 'abductor') {
      const p = hoverPoint(c);
      eta = t.beaming ? TUNE.beamSeconds - t.beam : dist(t.x, t.y, p.x, p.y) / t.speed + TUNE.beamSeconds;
    } else if (t.kind === 'carrier') {
      // Time left before something leaves it, plus that thing's short flight.
      const run = t.holding ? t.fuse : Math.max(0, fromHQ(t) - TUNE.carrierStandoff) / t.speed + TUNE.carrierFuse;
      eta = run + 5;
    } else eta = dist(t.x, t.y, c.x, c.y) / t.speed;
    if (eta > 60) continue;
    const critical = b === 'hostile' ? eta <= 15 : eta <= (t.asked ? 5 : 8);
    threats.push({ city: t.city, eta, track: t, critical, sure: b === 'hostile' });
  }
  threats.sort((a, b) => a.eta - b.eta);
  return threats;
}
