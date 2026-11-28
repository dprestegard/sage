// World state and rules: cities, radar tracks, interceptors, missiles, IFF.
// No DOM, audio or drawing here, so the whole simulation also runs headless.
// The sim reports what happened through g.events; main.js turns that into juice.

export const SCOPE = { cx: 156, cy: 150, r: 146 };
export const AREA = { x: 0, y: 0, w: 312, h: 300 };

export const TUNE = {
  bomberSpeed: 2.6,     // px/s at level 1
  fastMul: 1.75,        // fast high-altitude bomber, relative to a normal one
  knotsPerPx: 170,      // display only
  f102Speed: 12,
  f106Speed: 24,
  bomarcSpeed: 44,
  herculesSpeed: 82,    // Mach 3.65 next to BOMARC's slower cruise
  missileRange: 98,     // from the launch site
  herculesRadius: 24,
  missileMax: 4,
  restock: 24,          // seconds per missile
  rearm: 12,
  replaceFighter: 45,
  iffDelay: 0.25,
  sweepPeriod: 2.6,
  dewExtra: 36,         // DEW Line: bombers start this far beyond the scope rim
  maxCitiesLost: 3,
};

const at = (x, y) => ({ x: SCOPE.cx + x, y: SCOPE.cy + y });

const CITY_DEFS = [
  { name: 'DULUTH', ...at(-52, -48), label: 'below' },
  { name: 'BOSTON', ...at(58, -42), label: 'below' },
  { name: 'DETROIT', ...at(4, -10), label: 'below' },
  { name: 'NEW YORK', ...at(66, 24), label: 'below' },
  { name: 'OMAHA', ...at(-66, 22), label: 'below' },
  { name: 'TOLEDO', ...at(-8, 56), label: 'below' },
];

const BASE_DEFS = [
  { name: 'OTIS', ...at(30, -14) },
  { name: 'SELFRIDGE', ...at(-30, 16) },
];

const SITE_DEFS = [
  { name: 'NORTH SITE', ...at(2, -52) },
  { name: 'EAST SITE', ...at(46, 32) },
  { name: 'WEST SITE', ...at(-44, 36) },
];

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
  return a < 0 ? a + Math.PI * 2 : a;
};

export function clampToScope(x, y, r = SCOPE.r - 5) {
  const dx = x - SCOPE.cx;
  const dy = y - SCOPE.cy;
  const d = Math.hypot(dx, dy);
  if (d <= r) return { x, y };
  return { x: SCOPE.cx + (dx / d) * r, y: SCOPE.cy + (dy / d) * r };
}

export const defaultEffects = () => ({
  sweepMul: 1, jitter: 0, iffCorrupt: false, liarFrac: 0, blind: null,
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
    log: [],            // spawns and machine events, for checking the difficulty budget
    cities: CITY_DEFS.map((c) => ({ ...c, hp: 1, alive: true })),
    bases: BASE_DEFS.map((b) => ({ ...b })),
    sites: SITE_DEFS.map((s) => ({ ...s })),
    tracks: [],
    fighters: [],
    missiles: [],
    missileStock: TUNE.missileMax,
    missileMax: TUNE.missileMax,
    restockT: 0,
    nextTrack: 1,
    nextId: 1,
    selected: null,     // {kind: 'track' | 'fighter', id}
    effects: defaultEffects(),
    sweep: Math.PI * 1.5,
    sweepPeriod: TUNE.sweepPeriod,
    stats: {
      bombers: 0, byFighter: 0, byMissile: 0, fastKills: 0, airliners: 0, fightersLost: 0,
      ghostsChased: 0, citiesLost: 0, cityHits: 0, launchF: 0, launchM: 0, nukes: 0,
      bestBlast: 0, cantClimb: 0, repairs: 0, visualIds: 0, recalls: 0,
    },
  };
  g.bases.forEach((base, bi) => {
    for (let k = 0; k < 2; k++) {
      g.fighters.push({
        id: g.nextId++, callsign: ['BLUE', 'GOLD'][bi] + ' ' + (k + 1), base: bi,
        x: base.x, y: base.y, state: 'ready', targetId: null, timer: 0,
      });
    }
  });
  return g;
}

export const emit = (g, type, data = {}) => g.events.push({ type, ...data });

export const fighterName = (g) => (g.ups.has('f106') ? 'F-106' : 'F-102');
export const missileName = (g) => (g.ups.has('hercules') ? 'HERCULES' : 'BOMARC');
export const fighterSpeed = (g) => (g.ups.has('f106') ? TUNE.f106Speed : TUNE.f102Speed);
export const missileSpeed = (g) => (g.ups.has('hercules') ? TUNE.herculesSpeed : TUNE.bomarcSpeed);

export const trackById = (g, id) => g.tracks.find((t) => t.id === id) || null;
export const fighterById = (g, id) => g.fighters.find((f) => f.id === id) || null;
export const isAirborne = (f) => f.state === 'out' || f.state === 'strain' || f.state === 'id' || f.state === 'rtb';
export const readyFighters = (g) => g.fighters.filter((f) => f.state === 'ready').length;
export const fighterOn = (g, trackId) =>
  g.fighters.find((f) => f.targetId === trackId && (f.state === 'out' || f.state === 'strain' || f.state === 'id')) || null;
export const missileOn = (g, trackId) => g.missiles.find((m) => m.targetId === trackId) || null;

// Where the player currently sees a track (its newest radar paint).
export const shownPos = (t) => (t.paints.length ? t.paints[0] : clampToScope(t.x, t.y));

const holdFor = (period) => period * 1.35 + 0.15;

// A paint lasts at least as long as the sweep period it was made under, so blips do
// not blink out when a repair speeds the sweep back up.
export const isVisible = (g, t) =>
  t.paints.length > 0
  && g.time - t.paints[0].t <= Math.max(t.paints[0].hold || 0, holdFor(g.sweepPeriod));

export function paintTrack(g, t) {
  const e = g.effects;
  if (e.blind) {
    const rel = (bearing(t.x, t.y) - e.blind.a0 + Math.PI * 4) % (Math.PI * 2);
    if (rel < e.blind.width) return false;
  }
  const j = e.jitter;
  const p = clampToScope(
    t.x + (j ? (g.rng() * 2 - 1) * j : 0),
    t.y + (j ? (g.rng() * 2 - 1) * j : 0),
  );
  t.paints.unshift({ x: p.x, y: p.y, t: g.time, hold: holdFor(g.sweepPeriod) });
  if (t.paints.length > 7) t.paints.length = 7;
  return true;
}

// ---------------------------------------------------------------- tracks

export function spawnTrack(g, o) {
  const dx = o.toX - o.x;
  const dy = o.toY - o.y;
  const d = Math.hypot(dx, dy) || 1;
  const fast = o.kind === 'fast';
  const knotsBase = o.speed * TUNE.knotsPerPx * (o.kind === 'airliner' ? 1.02 : 1);
  const alt = fast ? 55 + Math.floor(g.rng() * 11)
    : o.kind === 'airliner' ? 25 + Math.floor(g.rng() * 11)
      : 29 + Math.floor(g.rng() * 12);
  const t = {
    id: g.nextId++,
    num: 'T' + String(g.nextTrack++).padStart(2, '0'),
    kind: o.kind,
    x: o.x,
    y: o.y,
    vx: (dx / d) * o.speed,
    vy: (dy / d) * o.speed,
    speed: o.speed,
    remaining: o.remaining !== undefined ? o.remaining : d,
    city: o.city !== undefined ? o.city : -1,
    reply: o.reply,                                   // honest transponder answer
    liar: g.effects.iffCorrupt && g.rng() < g.effects.liarFrac,
    knots: Math.round(knotsBase / 10) * 10,
    alt,
    paints: [],
    iff: null,
    iffAt: 0,
    vis: null,
    born: g.time,
    alive: true,
  };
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

export const isHostileKind = (kind) => kind === 'bomber' || kind === 'fast';

// What the IFF interrogator reports, including any core-memory lies.
export function readIff(g, t) {
  const lying = g.effects.iffCorrupt && t.liar && !g.ups.has('markx');
  if (!lying) return t.reply;
  if (t.kind === 'airliner') return 'NO REPLY';
  return 'FRIEND';
}

export function interrogate(g, t) {
  if (t.iff || t.iffAt) return;
  t.iffAt = g.time + TUNE.iffDelay;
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

// Can a fighter be sent at this track? Returns {ok, fighter, reason, retask}.
export function fighterOption(g, t) {
  if (fighterOn(g, t.id)) return { ok: false, reason: 'SENT' };
  const p = shownPos(t);
  const ready = g.fighters.filter((f) => f.state === 'ready');
  if (ready.length) {
    return { ok: true, fighter: nearest(ready, p.x, p.y, (f) => g.bases[f.base]).item };
  }
  // Nothing on the ground: turn around a fighter that is heading home.
  const homing = g.fighters.filter((f) => f.state === 'rtb');
  if (homing.length) return { ok: true, retask: true, fighter: nearest(homing, p.x, p.y).item };
  return { ok: false, reason: 'NONE' };
}

export const beyondRim = (t) => Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) > SCOPE.r;

export function missileOption(g, t) {
  if (missileOn(g, t.id)) return { ok: false, reason: 'SENT' };
  if (g.missileStock < 1) return { ok: false, reason: 'EMPTY' };
  // A DEW Line contact is drawn on the rim but is really farther out.
  const p = beyondRim(t) ? t : shownPos(t);
  const { item, d } = nearest(g.sites, p.x, p.y);
  if (d > TUNE.missileRange) return { ok: false, reason: 'RANGE' };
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
    id: g.nextId++, x: o.site.x, y: o.site.y, targetId: t.id, herc, trail: [], age: 0,
  });
  g.stats.launchM++;
  g.money += herc ? 1447000 : 932000;
  emit(g, 'launchMissile', { track: t, site: o.site, herc });
  return true;
}

export function recallFighter(g, f) {
  if (!f || !(f.state === 'out' || f.state === 'strain' || f.state === 'id')) return false;
  f.state = 'rtb';
  f.targetId = null;
  g.stats.recalls++;
  emit(g, 'recall', { fighter: f });
  return true;
}

export function killTrack(g, t, by) {
  const x = t.x;
  const y = t.y;
  const pos = clampToScope(x, y);
  removeTrack(g, t);
  if (isHostileKind(t.kind)) {
    const pts = t.kind === 'fast' ? 250 : 100;
    g.score += pts;
    g.stats.bombers++;
    if (t.kind === 'fast') g.stats.fastKills++;
    if (by === 'fighter') g.stats.byFighter++;
    else g.stats.byMissile++;
    emit(g, 'kill', { track: t, by, pts, ...pos });
  } else if (t.kind === 'airliner') {
    g.score = Math.max(0, g.score - 1000);
    g.stats.airliners++;
    g.money += 19000000;
    emit(g, 'scandal', { track: t, by, pts: -1000, ...pos });
  } else {
    emit(g, 'ghostGone', { track: t, by, ...pos });
  }
}

// W31 warhead: everything inside the radius goes, friend or foe. Cities are spared.
export function nuclearBlast(g, x, y) {
  const R = TUNE.herculesRadius;
  const victims = g.tracks.filter((t) => dist(t.x, t.y, x, y) <= R);
  const bombers = victims.filter((t) => isHostileKind(t.kind)).length;
  g.stats.nukes++;
  g.stats.bestBlast = Math.max(g.stats.bestBlast, bombers);
  for (const t of victims) killTrack(g, t, 'hercules');
  if (bombers > 1) g.score += 100 * bombers;
  for (const f of g.fighters) {
    if (isAirborne(f) && dist(f.x, f.y, x, y) <= R) {
      f.state = 'lost';
      f.targetId = null;
      f.timer = TUNE.replaceFighter;
      g.stats.fightersLost++;
      g.score = Math.max(0, g.score - 300);
      g.money += 4500000;
      emit(g, 'friendlyFire', { fighter: f, x: f.x, y: f.y });
    }
  }
  for (let i = g.missiles.length - 1; i >= 0; i--) {
    if (dist(g.missiles[i].x, g.missiles[i].y, x, y) <= R) g.missiles.splice(i, 1);
  }
  emit(g, 'nuke', { x, y, bombers, victims: victims.length });
}

// ---------------------------------------------------------------- update

function retargetBombers(g, deadIdx) {
  for (const t of g.tracks) {
    if (t.city !== deadIdx) continue;
    const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
    if (!alive.length) return;
    const { item } = nearest(alive, t.x, t.y, (o) => o.c);
    const dx = item.c.x - t.x;
    const dy = item.c.y - t.y;
    const d = Math.hypot(dx, dy) || 1;
    t.city = item.i;
    t.vx = (dx / d) * t.speed;
    t.vy = (dy / d) * t.speed;
    t.remaining = d - (t.kind === 'ghost' ? 14 : 0);
  }
}

function hitCity(g, t) {
  const idx = t.city;
  const city = g.cities[idx];
  removeTrack(g, t);
  if (!city || !city.alive) return;
  city.hp--;
  g.stats.cityHits++;
  const lost = city.hp <= 0;
  if (lost) {
    city.alive = false;
    g.stats.citiesLost++;
    retargetBombers(g, idx);
  }
  emit(g, 'cityHit', { city, lost, fast: t.kind === 'fast', x: city.x, y: city.y });
  if (g.stats.citiesLost >= TUNE.maxCitiesLost && !g.over) {
    g.over = true;
    emit(g, 'gameOver');
  }
}

function updateTracks(g, dt) {
  for (const t of [...g.tracks]) {
    if (!t.alive || g.over) continue;
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.remaining -= t.speed * dt;
    if (t.iffAt && g.time >= t.iffAt) {
      t.iffAt = 0;
      t.iff = readIff(g, t);
      emit(g, 'iff', { track: t });
    }
    if (t.remaining <= 0) {
      if (isHostileKind(t.kind)) hitCity(g, t);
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

function updateFighters(g, dt) {
  const speed = fighterSpeed(g);
  for (const f of g.fighters) {
    const base = g.bases[f.base];
    if (f.state === 'rearm') {
      f.timer -= dt;
      if (f.timer <= 0) f.state = 'ready';
      continue;
    }
    if (f.state === 'lost') {
      f.timer -= dt;
      if (f.timer <= 0) {
        f.state = 'ready';
        f.x = base.x;
        f.y = base.y;
        emit(g, 'replaced', { fighter: f });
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
      f.state = 'rtb';
      f.targetId = null;
      emit(g, 'targetGone', { fighter: f });
      continue;
    }

    if (f.state === 'id') {
      f.x = t.x - 4;
      f.y = t.y + 4;
      f.timer -= dt;
      if (f.timer <= 0) {
        f.state = 'rtb';
        f.targetId = null;
        if (isHostileKind(t.kind)) killTrack(g, t, 'fighter');
        else if (t.kind === 'ghost') {
          g.stats.ghostsChased++;
          removeTrack(g, t);
        }
      }
      continue;
    }

    const d = dist(f.x, f.y, t.x, t.y);

    // The F-102 can get close to a fast high-altitude bomber, but never reach it.
    if (t.kind === 'fast' && !g.ups.has('f106')) {
      if (f.state === 'out' && d < 24) {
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
    if (dist(f.x, f.y, t.x, t.y) < 5) {
      f.state = 'id';
      f.timer = 0.9;
      g.stats.visualIds++;
      g.score += 25;
      // Eyes on the target beat any electronics.
      t.vis = isHostileKind(t.kind) ? 'BOMBER' : t.kind === 'airliner' ? 'AIRLINER' : 'NOTHING';
      emit(g, 'visual', { fighter: f, track: t });
    }
  }
}

function updateMissiles(g, dt) {
  const speed = missileSpeed(g);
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
    const sp = (m.herc ? TUNE.herculesSpeed : speed) * Math.min(1, 0.5 + m.age);
    const left = moveToward(m, t.x, t.y, sp * dt);
    if (left <= 2.5) {
      g.missiles.splice(i, 1);
      if (m.herc) nuclearBlast(g, t.x, t.y);
      else {
        if (t.kind === 'ghost') g.stats.ghostsChased++;
        killTrack(g, t, 'missile');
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
      if (t.vis || t.kind === 'ghost') continue;
      if (g.cities.some((c) => c.alive && dist(c.x, c.y, t.x, t.y) < 34)) {
        t.vis = isHostileKind(t.kind) ? 'BOMBER' : 'AIRLINER';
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

// Cities that a not-known-friendly track is heading for, with time to arrival.
export function computeThreats(g) {
  const threats = [];
  for (const t of g.tracks) {
    if (!isVisible(g, t)) continue;
    if (t.vis === 'AIRLINER' || t.vis === 'NOTHING') continue;
    g.cities.forEach((c, ci) => {
      if (!c.alive) return;
      const rx = c.x - t.x;
      const ry = c.y - t.y;
      const along = (rx * t.vx + ry * t.vy) / t.speed;
      if (along <= -2) return;
      const cross = Math.abs(rx * t.vy - ry * t.vx) / t.speed;
      if (cross > 9) return;
      const eta = Math.max(0, along) / t.speed;
      // An IFF "friend" only earns a pass until it gets close.
      if (t.iff === 'FRIEND' && t.vis !== 'BOMBER' && eta > 11) return;
      if (eta > 60) return;
      threats.push({ city: ci, eta, track: t, critical: eta <= 15 });
    });
  }
  threats.sort((a, b) => a.eta - b.eta);
  return threats;
}
