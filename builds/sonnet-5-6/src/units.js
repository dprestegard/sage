// World state and rules: cities, radar tracks, IFF, fighters, missiles, chain
// reactions and the big blasts. No DOM, audio or drawing, so it runs headless.
// The sim reports what happened through g.events; main.js turns that into juice.

export const SCOPE = { cx: 200, cy: 200, r: 192 };
export const AREA = { x: 0, y: 0, w: 400, h: 400 };
export const TAU = Math.PI * 2;

export const TUNE = {
  bomberSpeed: 4.3,       // px/s on Monday
  fastMul: 1.75,
  knotsPerPx: 120,        // display only
  f102Speed: 17,
  f106Speed: 32,
  bomarcSpeed: 60,
  herculesSpeed: 110,
  missileRange: 128,
  herculesRadius: 32,
  shrapnel: 18,
  shrapnelBig: 30,
  shrapnelDelay: 0.22,
  comboWindow: 3.5,
  missileMax: 5,
  restock: 14,
  rearm: 10,
  replaceFighter: 40,
  iffDelay: 0.25,
  sweepPeriod: 2.6,
  dewExtra: 44,
};

// How each night is paced. `bomber` is seconds between attackers on REGULATION.
export const NIGHT_TUNE = [
  { wave: 105, bomber: 9.6, speed: 1.0, raid: 0, fast: 0, saucer: 0, airliner: 13 },
  { wave: 122, bomber: 7.8, speed: 1.07, raid: 0.3, fast: 0, saucer: 0, airliner: 14 },
  { wave: 128, bomber: 7.0, speed: 1.12, raid: 0.28, fast: 0.25, saucer: 0, airliner: 14 },
  { wave: 126, bomber: 5.6, speed: 1.15, raid: 0.12, fast: 0.08, saucer: 0.85, airliner: 16 },
  { wave: 108, bomber: 4.9, speed: 1.2, raid: 0.28, fast: 0.18, saucer: 0.45, airliner: 17 },
];

export const baseSpeed = (g) => TUNE.bomberSpeed * NIGHT_TUNE[g.night - 1].speed * g.diff.speed;

export const DIFFS = [
  { id: 'easy', name: 'COFFEE BREAK', blurb: 'A SLOW WEEK. ONE EXTRA CITY TO SPARE.', interval: 1.35, speed: 0.86, limit: 4, charges: 3, need: 12, boss: 0.75 },
  { id: 'normal', name: 'REGULATION', blurb: 'AS THE MANUAL INTENDS.', interval: 0.94, speed: 1, limit: 3, charges: 2, need: 15, boss: 1 },
  { id: 'hard', name: 'DEFCON 1', blurb: 'FASTER, THICKER, ONE OF EACH TOY.', interval: 0.68, speed: 1.2, limit: 3, charges: 1, need: 18, boss: 1.35 },
];

export const polar = (deg, frac) => ({
  x: SCOPE.cx + Math.cos((deg * Math.PI) / 180) * frac * SCOPE.r,
  y: SCOPE.cy + Math.sin((deg * Math.PI) / 180) * frac * SCOPE.r,
});

const CITY_DEFS = [
  { name: 'DULUTH', ...polar(-137, 0.72) },
  { name: 'BOSTON', ...polar(-36, 0.75) },
  { name: 'NEW YORK', ...polar(14, 0.7) },
  { name: 'WASHINGTON', ...polar(60, 0.7) },
  { name: 'ST. LOUIS', ...polar(122, 0.7) },
  { name: 'OMAHA', ...polar(178, 0.74) },
];

const BASE_DEFS = [
  { name: 'OTIS', ...polar(-14, 0.22) },
  { name: 'SELFRIDGE', ...polar(166, 0.22) },
];

const SITE_DEFS = [
  { name: 'NORTH', ...polar(-88, 0.4) },
  { name: 'EAST', ...polar(30, 0.38) },
  { name: 'WEST', ...polar(150, 0.38) },
];

export const HQ = { name: 'DETROIT', x: SCOPE.cx, y: SCOPE.cy };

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
    cities: CITY_DEFS.map((c) => ({ ...c, hp: 1, alive: true })),
    bases: BASE_DEFS.map((b) => ({ ...b })),
    sites: SITE_DEFS.map((s) => ({ ...s })),
    tracks: [],
    fighters: [],
    missiles: [],
    shrapnel: [],
    blasts: [],           // queued blasts from the big button
    moose: null,
    degauss: null,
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
    coffee: 0,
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
    stats: {
      bombers: 0, saucers: 0, fast: 0, airliners: 0, geese: 0, fightersLost: 0, ghosts: 0,
      cityHits: 0, citiesLost: 0, launchF: 0, launchM: 0, nukes: 0, bestChain: 0, bestCombo: 0,
      bigFired: 0, coffees: 0, pings: 0, calls: 0, missed: 0, gags: 0, perfect: 0, visualIds: 0,
      bosses: 0, cantClimb: 0,
    },
  };
  g.bases.forEach((base, bi) => {
    for (let k = 0; k < 2; k++) {
      g.fighters.push({
        id: g.nextId++, callsign: ['BLUE', 'GOLD'][bi] + ' ' + (k + 1), base: bi,
        x: base.x, y: base.y, state: 'ready', targetId: null, timer: 0, passes: 0,
      });
    }
  });
  return g;
}

export const emit = (g, type, data = {}) => g.events.push({ type, ...data });

export const fighterName = (g) => (g.ups.has('f106') ? 'F-106' : 'F-102');
export const missileName = (g) => (g.ups.has('hercules') ? 'HERCULES' : 'BOMARC');
export const shrapnelRadius = (g) => (g.ups.has('shrapnel') ? TUNE.shrapnelBig : TUNE.shrapnel);
export const citiesDown = (g) => g.cities.filter((c) => !c.alive).length;

export const trackById = (g, id) => g.tracks.find((t) => t.id === id) || null;
export const fighterById = (g, id) => g.fighters.find((f) => f.id === id) || null;
export const isBusy = (f) => f.state === 'out' || f.state === 'strain' || f.state === 'id' || f.state === 'attack';
export const isAirborne = (f) => isBusy(f) || f.state === 'rtb';
export const readyFighters = (g) => g.fighters.filter((f) => f.state === 'ready').length;
export const fighterOn = (g, trackId) => g.fighters.find((f) => f.targetId === trackId && isBusy(f)) || null;
export const missilesOn = (g, trackId) => g.missiles.filter((m) => m.targetId === trackId);

const HOSTILE = new Set(['bomber', 'fast', 'saucer', 'hopper', 'egg', 'drone', 'boss']);
export const isHostile = (t) => HOSTILE.has(t.kind);
const ALIEN = new Set(['saucer', 'hopper', 'drone']);
export const isAlien = (t) => ALIEN.has(t.kind) || t.boss === 'spinner' || t.boss === 'mothership';

// What the computer thinks a track is, from what the player has actually learned.
export function belief(t) {
  if (t.boss && t.kind === 'boss') return 'hostile';
  if (ALIEN.has(t.kind) || t.kind === 'egg') return 'hostile';
  if (t.vis === 'BOMBER') return 'hostile';
  if (t.vis === 'AIRLINER' || t.vis === 'NOTHING' || t.vis === 'GOOSE') return 'friend';
  if (t.iff === 'NO REPLY') return 'hostile';
  if (t.iff === 'FRIEND') return 'friend';
  return 'unknown';
}

// ---------------------------------------------------------------- tracks

export const targetOf = (g, t) => (t.city === -2 ? HQ : t.city >= 0 ? g.cities[t.city] : null);

// Where the player currently sees a track: its newest radar paint, or the real
// position for the big boss contacts, which never drop off the scope.
export const shownPos = (t) => (t.live || !t.paints.length ? clampToScope(t.x, t.y) : t.paints[0]);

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
  const alt = kind === 'fast' ? 55 + Math.floor(g.rng() * 11)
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
    stun: 0,
    hopT: 3 + g.rng() * 2,
    splitAt: o.splitAt || 0,
    wob: g.rng() * TAU,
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
  const delta = (TAU / g.sweepPeriod) * dt;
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
  if (t.iffAt) return;
  // An answer garbled by the moth is worth asking again once it is gone.
  if (t.iff && !(t.bugged && !(g.gag && g.gag.type === 'moth'))) return;
  t.iffAt = g.time + TUNE.iffDelay;
  t.asked = true;
}

export function answerIff(g, t) {
  t.iffAt = 0;
  t.bugged = !!(g.gag && g.gag.type === 'moth') && !g.ups.has('markx');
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

export function fighterOption(g, t) {
  if (t.kind === 'egg') return { ok: false, reason: 'FAST' };
  if (t.shield) return { ok: false, reason: 'SHIELD' };
  if (fighterOn(g, t.id)) return { ok: false, reason: 'SENT' };
  const p = shownPos(t);
  const ready = g.fighters.filter((f) => f.state === 'ready');
  if (ready.length) return { ok: true, fighter: nearest(ready, p.x, p.y, (f) => g.bases[f.base]).item };
  const homing = g.fighters.filter((f) => f.state === 'rtb');
  if (homing.length) return { ok: true, retask: true, fighter: nearest(homing, p.x, p.y).item };
  return { ok: false, reason: 'NONE' };
}

export const beyondRim = (t) => Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) > SCOPE.r;

export function missileOption(g, t) {
  if (t.shield) return { ok: false, reason: 'SHIELD' };
  if (missilesOn(g, t.id).length >= t.hp) return { ok: false, reason: 'SENT' };
  if (g.missileStock < 1) return { ok: false, reason: 'EMPTY' };
  const p = beyondRim(t) ? t : shownPos(t);
  const { item, d } = nearest(g.sites, p.x, p.y);
  if (d > TUNE.missileRange + t.size) return { ok: false, reason: 'RANGE' };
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
  f.passes = 0;
}

export function launchFighter(g, t) {
  const o = fighterOption(g, t);
  if (!o.ok) {
    emit(g, 'deny', { weapon: 'fighter', reason: o.reason, track: t });
    return false;
  }
  sendFighter(g, o.fighter, t);
  g.stats.launchF++;
  g.money += o.retask ? 0 : g.ups.has('f106') ? 66000 : 41500;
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
  const herc = g.ups.has('hercules');
  g.missileStock--;
  pushMissile(g, o.site, t, herc);
  g.stats.launchM++;
  g.money += herc ? 1447000 : 932000;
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
  if (g.meter >= g.diff.need * (g.ups.has('earmark') ? 0.7 : 1)) loadBig(g);
}

export function loadBig(g) {
  if (g.big) return;
  const list = ['punch', 'moose', 'degauss', 'salvo'];
  // Never hand out the same toy twice running.
  const pool = list.filter((id) => id !== g.lastBig);
  g.big = pool[Math.floor(g.rng() * pool.length)];
  g.lastBig = g.big;
  g.meter = 0;
  emit(g, 'bigReady', { id: g.big });
}

const POINTS = { bomber: 100, fast: 250, saucer: 150, hopper: 250, egg: 100, drone: 150, boss: 2000 };

// Hurt a track. Boss contacts take several hits; everything else takes one.
export function damage(g, t, n, by, chain = 0) {
  if (!t.alive) return false;
  if (t.shield) {
    emit(g, 'shielded', { track: t, x: t.x, y: t.y });
    return false;
  }
  if (isHostile(t)) {
    t.hp -= n;
    if (t.hp > 0) {
      emit(g, 'bossHit', { track: t, by, x: t.x, y: t.y });
      return false;
    }
  }
  killTrack(g, t, by, chain);
  return true;
}

export function killTrack(g, t, by, chain = 0) {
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
    if (t.kind === 'saucer' || t.kind === 'hopper' || t.kind === 'drone') g.stats.saucers++;
    else if (t.kind !== 'boss') g.stats.bombers++;
    if (t.kind === 'fast') g.stats.fast++;
    let fill = t.kind === 'egg' || t.kind === 'drone' ? 0.5 : 1;
    if (chain > 0) fill += 0.5;
    if (g.flags.plan === 'general' && isAlien(t)) fill *= 1.5;
    addMeter(g, fill);
    g.shrapnel.push({ x: t.x, y: t.y, t: TUNE.shrapnelDelay, r: shrapnelRadius(g), chain: chain + 1 });
    emit(g, 'kill', { track: t, by, pts, chain, combo: g.combo, ...pos });
  } else if (t.kind === 'airliner') {
    g.score = Math.max(0, g.score - 1000);
    g.stats.airliners++;
    g.money += 19000000;
    emit(g, 'scandal', { track: t, by, ...pos });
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
    // Airliners and geese are never hurt by shrapnel.
    const hit = g.tracks.filter((t) => (isHostile(t) || t.kind === 'ghost') && !t.shield
      && dist(t.x, t.y, s.x, s.y) <= s.r + t.size);
    if (hit.length) emit(g, 'shrapnel', { x: s.x, y: s.y, r: s.r, chain: s.chain, n: hit.length });
    for (const t of hit) {
      if (t.kind === 'ghost') removeTrack(g, t);
      else damage(g, t, 1, 'chain', s.chain);
    }
  }
}

// The big warhead: everything inside goes, friend or foe. Cities are spared.
export function nuclearBlast(g, x, y, R = TUNE.herculesRadius) {
  const victims = g.tracks.filter((t) => dist(t.x, t.y, x, y) <= R + t.size);
  const enemies = victims.filter(isHostile).length;
  g.stats.nukes++;
  emit(g, 'nuke', { x, y, enemies, r: R });
  for (const t of victims) if (t.alive) damage(g, t, t.boss && t.kind === 'boss' ? 2 : 99, 'hercules');
  for (const f of g.fighters) {
    if (isAirborne(f) && dist(f.x, f.y, x, y) <= R) loseFighter(g, f);
  }
}

export function loseFighter(g, f) {
  f.state = 'lost';
  f.targetId = null;
  f.timer = TUNE.replaceFighter;
  g.stats.fightersLost++;
  g.score = Math.max(0, g.score - 300);
  g.money += 4500000;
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
    aimAt(t, item.c.x, item.c.y);
  }
}

function hitCity(g, t) {
  const idx = t.city;
  const city = targetOf(g, t);
  removeTrack(g, t);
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
  emit(g, 'cityHit', { city, lost, track: t, x: city.x, y: city.y });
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
  if (t.move === 'orbit') return;   // bosses.js places these
  t.bx += t.vx * dt;
  t.by += t.vy * dt;
  t.remaining -= t.speed * dt;
  let off = 0;
  if (t.move === 'goose') off = Math.sin(g.time * 2.4 + t.wob) * 6;
  else if (t.move === 'weave') off = Math.sin(g.time * 1.1 + t.wob) * 16 * Math.min(1, t.remaining / 80);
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

function updateTracks(g, dt) {
  for (const t of [...g.tracks]) {
    if (!t.alive || g.phase === 'lost') continue;
    moveTrack(g, t, dt);
    maybeSplit(g, t);
    if (t.iffAt && g.time >= t.iffAt) {
      answerIff(g, t);
      emit(g, 'iff', { track: t });
    }
    if (t.move !== 'orbit' && t.remaining <= 0) {
      if (isHostile(t)) hitCity(g, t);
      else {
        if (t.kind === 'airliner' && t.city >= 0) emit(g, 'landed', { city: g.cities[t.city] });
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

function goHome(f) {
  f.state = 'rtb';
  f.targetId = null;
}

function updateFighters(g, dt) {
  const speed = g.ups.has('f106') ? TUNE.f106Speed : TUNE.f102Speed;
  for (const f of g.fighters) {
    const base = g.bases[f.base];
    if (f.state === 'rearm' || f.state === 'lost') {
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
        f.timer = TUNE.rearm * (g.ups.has('hangars') ? 0.5 : 1);
      }
      continue;
    }

    const t = trackById(g, f.targetId);
    if (!t) {
      goHome(f);
      emit(g, 'targetGone', { fighter: f });
      continue;
    }

    if (f.state === 'id') {
      f.x = t.x - 6 - t.size;
      f.y = t.y + 6;
      f.timer -= dt;
      if (f.timer > 0) continue;
      if (isHostile(t)) {
        f.passes++;
        damage(g, t, 1, 'fighter');
        if (t.alive && !t.shield && f.passes < 2) {
          f.state = 'attack';
          f.timer = 2.2;
        } else goHome(f);
      } else {
        if (t.kind === 'ghost') killTrack(g, t, 'fighter');
        goHome(f);
      }
      continue;
    }

    if (f.state === 'attack') {
      // Circle while the guns reload.
      f.timer -= dt;
      const a = g.time * 3;
      moveToward(f, t.x + Math.cos(a) * (14 + t.size), t.y + Math.sin(a) * (14 + t.size), speed * 2 * dt);
      if (f.timer <= 0) f.state = 'out';
      continue;
    }

    const d = dist(f.x, f.y, t.x, t.y);

    // The F-102 can get close to a fast high-altitude bomber, but never reach it.
    if (t.kind === 'fast' && !g.ups.has('f106')) {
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
      f.timer = f.passes ? 0.3 : 0.7;
      if (!f.passes) {
        g.stats.visualIds++;
        g.score += 25;
        // Eyes on the target beat any electronics.
        t.vis = isHostile(t) ? 'BOMBER' : t.kind === 'airliner' ? 'AIRLINER'
          : t.kind === 'goose' ? 'GOOSE' : 'NOTHING';
        emit(g, 'visual', { fighter: f, track: t });
      }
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
      const near = nearest(g.tracks.filter((o) => isHostile(o) && !o.shield), m.x, m.y);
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
    const sp = (m.herc ? TUNE.herculesSpeed : m.speed || TUNE.bomarcSpeed) * Math.min(1, 0.5 + m.age);
    if (moveToward(m, t.x, t.y, sp * dt) <= 3 + t.size) {
      g.missiles.splice(i, 1);
      if (m.herc) nuclearBlast(g, t.x, t.y);
      else damage(g, t, 1, m.soviet ? 'soviet' : 'missile');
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
    if (g.restockT >= TUNE.restock * (g.ups.has('contract') ? 0.7 : 1)) {
      g.restockT = 0;
      g.missileStock++;
      emit(g, 'restock');
    }
  } else g.restockT = 0;

  updateTracks(g, dt);
  updateFighters(g, dt);
  updateMissiles(g, dt);
  updateShrapnel(g, dt);

  // Ground Observer Corps: binoculars identify anything that gets close to a city.
  if (g.ups.has('observers')) {
    for (const t of g.tracks) {
      if (t.vis || t.kind === 'ghost' || t.boss) continue;
      if (g.cities.some((c) => c.alive && dist(c.x, c.y, t.x, t.y) < 44)) {
        t.vis = isHostile(t) ? 'BOMBER' : t.kind === 'goose' ? 'GOOSE' : 'AIRLINER';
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
    if (!isVisible(g, t) || t.move === 'orbit') continue;
    const b = belief(t);
    if (b === 'friend') continue;
    const c = targetOf(g, t);
    if (!c || c.alive === false) continue;
    const eta = dist(t.x, t.y, c.x, c.y) / t.speed;
    if (eta > 60) continue;
    const critical = b === 'hostile' ? eta <= 15 : eta <= (t.asked ? 5 : 8);
    threats.push({ city: t.city, eta, track: t, critical, sure: b === 'hostile' });
  }
  threats.sort((a, b) => a.eta - b.eta);
  return threats;
}
