// Machine trouble: three subsystems, a few big telegraphed events, one-key triage.
//
//   Q  VACUUM TUBES   sweep slows down (from level 3 the picture also jitters)
//   W  CORE MEMORY    IFF lies, or ghost tracks appear (from level 3, both)
//   E  MODEM LINKS    a wedge of the scope goes blind
//
// Every event warns for 4 s, then runs until a repair crew fixes it or it burns out
// by itself. Crews are limited, so the choice is what to fix first, or to ride it out.
// Repairs never lock the light gun or the weapons.

import { SCOPE, TUNE, spawnTrack, removeTrack, interrogate, selectedTrack, bearing, dist, emit, defaultEffects } from './units.js';
import { speedAt } from './director.js';

export const SYSTEMS = {
  tubes: { key: 'Q', name: 'TUBES', alarm: 'TUBE BANK FAILING', repair: 7, life: 30, cost: 3200 },
  core: { key: 'W', name: 'CORE', alarm: 'PARITY ALARM', repair: 8, life: 30, cost: 58000 },
  modem: { key: 'E', name: 'MODEM', alarm: 'MODEM LINK DROPPING', repair: 6, life: 34, cost: 12000 },
};

export const MACHINE = {
  warn: 4,
  first: 34,                      // first warning, seconds into a run (budget: >= ~30)
  firstSpread: 7,
  // Minimum seconds between warnings, by level, plus up to `spread` more.
  gaps: [52, 48, 43, 37, 30],
  spread: 7,
  rest: 5,                        // a crew's coffee break after a job
  redial: 4,
  busyChance: 0.35,
};

export const gapFor = (level) => MACHINE.gaps[Math.min(level, MACHINE.gaps.length) - 1];

export function createMachine(g) {
  return {
    nextAt: MACHINE.first + g.rng() * MACHINE.firstSpread,
    bag: [],
    faults: [],
    crews: [{ job: null, timer: 0, total: 1, rest: 0 }],
    coreFlip: g.rng() < 0.5 ? 'iff' : 'ghost',
    count: 0,
  };
}

const confusion = (level) => Math.pow(1.06, level - 1);

function drawType(g, m) {
  const active = new Set(m.faults.map((f) => f.type));
  if (!m.bag.length) {
    m.bag = ['tubes', 'core', 'modem'];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(g.rng() * (i + 1));
      [m.bag[i], m.bag[j]] = [m.bag[j], m.bag[i]];
    }
  }
  const i = m.bag.findIndex((t) => !active.has(t));
  if (i < 0) return null;
  return m.bag.splice(i, 1)[0];
}

// Aim the blind wedge at traffic most of the time, so the player feels it.
function pickSector(g, width) {
  const hostiles = g.tracks.filter((t) => t.kind !== 'airliner' && t.kind !== 'ghost');
  let center = g.rng() * Math.PI * 2;
  if (hostiles.length && g.rng() < 0.6) {
    const t = hostiles[Math.floor(g.rng() * hostiles.length)];
    center = bearing(t.x, t.y) + (g.rng() - 0.5) * width * 0.5;
  }
  return { a0: (center - width / 2 + Math.PI * 4) % (Math.PI * 2), width };
}

export function startFault(g, m, type) {
  const L = g.level;
  const spare = g.ups.has('spares') && type === 'tubes';
  const f = {
    id: ++m.count,
    type,
    phase: 'warn',
    t: MACHINE.warn,
    life: SYSTEMS[type].life * (spare ? 0.5 : 1),
    crew: null,
    redialed: false,
    modes: [],
    ghosts: [],
    ghostQueue: 0,
    ghostT: 0,
  };
  if (type === 'tubes') {
    f.modes = L >= 3 && !g.ups.has('spares') ? ['slow', 'jitter'] : ['slow'];
  } else if (type === 'core') {
    if (L >= 3) f.modes = ['iff', 'ghost'];
    else {
      // Levels 1-2 get one confusion effect at a time; take turns.
      f.modes = [m.coreFlip];
      m.coreFlip = m.coreFlip === 'iff' ? 'ghost' : 'iff';
    }
    if (g.ups.has('markx')) f.modes = ['ghost'];
  } else {
    f.modes = ['blind'];
    f.site = 1 + Math.floor(g.rng() * 24);
    f.sector = pickSector(g, 0.84 * confusion(L));
  }
  m.faults.push(f);
  g.log.push({ type: 'fault', system: type, modes: [...f.modes], t: g.time, level: L, id: f.id });
  emit(g, 'faultWarn', { fault: f });
  return f;
}

function spawnGhost(g, f) {
  const alive = g.cities.filter((c) => c.alive);
  if (!alive.length) return;
  const city = alive[Math.floor(g.rng() * alive.length)];
  let x;
  let y;
  for (let i = 0; i < 12; i++) {
    const a = g.rng() * Math.PI * 2;
    const r = 70 + g.rng() * 68;
    x = SCOPE.cx + Math.cos(a) * r;
    y = SCOPE.cy + Math.sin(a) * r;
    if (dist(x, y, city.x, city.y) > 55) break;
  }
  const t = spawnTrack(g, {
    kind: 'ghost', x, y, toX: city.x, toY: city.y,
    speed: speedAt(g.level) * (0.9 + g.rng() * 0.2),
    remaining: Math.max(20, dist(x, y, city.x, city.y) - 16),
    city: g.cities.indexOf(city),
    reply: g.rng() < 0.5 ? 'GARBLED' : 'NO REPLY',
  });
  f.ghosts.push(t.id);
}

function onActive(g, f) {
  if (f.modes.includes('ghost')) {
    f.ghostQueue = Math.round(2 * confusion(g.level));
    f.ghostT = 0;
  }
  emit(g, 'faultActive', { fault: f });
}

function endFault(g, m, f, how) {
  const i = m.faults.indexOf(f);
  if (i >= 0) m.faults.splice(i, 1);
  for (const crew of m.crews) {
    if (crew.job === f) {
      crew.job = null;
      crew.rest = MACHINE.rest;
    }
  }
  for (const id of f.ghosts) {
    const t = g.tracks.find((tr) => tr.id === id);
    if (t) removeTrack(g, t);
  }
  g.log.push({ type: 'faultEnd', system: f.type, t: g.time, how, id: f.id });
  emit(g, how === 'fixed' ? 'faultFixed' : 'faultExpired', { fault: f });
}

export const crewFree = (m) => m.crews.find((c) => !c.job && c.rest <= 0) || null;

// Which fault should a bare SPACE press go to: one that is live, the worst first.
export function urgentFault(m) {
  const order = { core: 3, modem: 2, tubes: 1 };
  return m.faults
    .filter((f) => !f.crew)
    .sort((a, b) => order[b.type] - order[a.type])[0] || null;
}

export function sendCrew(g, m, type) {
  const f = type ? m.faults.find((x) => x.type === type) : urgentFault(m);
  if (!f) {
    emit(g, 'crewDeny', { reason: type ? SYSTEMS[type].name + ' IS FINE' : 'NOTHING TO FIX' });
    return false;
  }
  if (f.crew) {
    emit(g, 'crewDeny', { reason: 'CREW ALREADY ON IT' });
    return false;
  }
  const crew = crewFree(m);
  if (!crew) {
    emit(g, 'crewDeny', { reason: m.crews.some((c) => c.job) ? 'CREW IS BUSY' : 'CREW ON COFFEE' });
    return false;
  }
  crew.job = f;
  crew.timer = SYSTEMS[f.type].repair * (g.ups.has('coffee') ? 0.6 : 1);
  crew.total = crew.timer;
  f.crew = crew;
  g.money += SYSTEMS[f.type].cost;
  emit(g, 'crewSent', { fault: f });
  return true;
}

function applyEffects(g, m) {
  const e = defaultEffects();
  for (const f of m.faults) {
    if (f.phase !== 'active') continue;
    if (f.modes.includes('slow')) e.sweepMul = 1.85;
    if (f.modes.includes('jitter')) e.jitter = 2.2 * confusion(g.level - 2);
    if (f.modes.includes('iff')) {
      e.iffCorrupt = true;
      e.liarFrac = Math.min(0.75, 0.45 * confusion(g.level));
    }
    if (f.modes.includes('blind')) e.blind = f.sector;
  }
  const was = g.effects.iffCorrupt;
  g.effects = e;
  g.sweepPeriod = TUNE.sweepPeriod * e.sweepMul;
  if (was !== e.iffCorrupt) {
    if (e.iffCorrupt) {
      for (const t of g.tracks) t.liar = g.rng() < e.liarFrac;
      // A parity alarm that changes nothing would be a dud: make at least one lie.
      const real = g.tracks.filter((t) => t.kind !== 'ghost');
      if (real.length && !real.some((t) => t.liar)) real[Math.floor(g.rng() * real.length)].liar = true;
    }
    // Old answers are stale either way. Re-ask about the track being looked at.
    for (const t of g.tracks) {
      t.iff = null;
      t.iffAt = 0;
    }
    const sel = selectedTrack(g);
    if (sel) interrogate(g, sel);
  }
}

export function updateMachine(g, m, dt) {
  if (g.over) return;

  if (g.time >= m.nextAt) {
    // Early levels never stack machine events, so confusion effects cannot overlap.
    const blocked = (g.level <= 2 && m.faults.length > 0) || m.faults.length >= 2;
    if (!blocked) {
      const type = drawType(g, m);
      if (type === 'modem' && g.ups.has('relay') && g.rng() < 0.5) {
        emit(g, 'relayHeld');
        m.nextAt = g.time + gapFor(g.level) + g.rng() * MACHINE.spread;
      } else if (type) {
        startFault(g, m, type);
        m.nextAt = g.time + gapFor(g.level) + g.rng() * MACHINE.spread;
      }
    }
  }

  for (const crew of m.crews) {
    if (!crew.job) {
      if (crew.rest > 0) crew.rest -= dt;
      continue;
    }
    crew.timer -= dt;
    if (crew.timer <= 0) {
      const f = crew.job;
      if (f.type === 'modem' && !f.redialed && !g.ups.has('relay') && g.rng() < MACHINE.busyChance) {
        f.redialed = true;
        crew.timer = MACHINE.redial;
        crew.total = crew.timer;
        emit(g, 'busySignal', { fault: f });
      } else {
        g.stats.repairs++;
        endFault(g, m, f, 'fixed');
      }
    }
  }

  for (const f of [...m.faults]) {
    f.t -= dt;
    if (f.phase === 'warn') {
      if (f.t <= 0) {
        f.phase = 'active';
        f.t = f.life;
        onActive(g, f);
      }
      continue;
    }
    if (f.ghostQueue > 0) {
      f.ghostT -= dt;
      if (f.ghostT <= 0) {
        spawnGhost(g, f);
        f.ghostQueue--;
        f.ghostT = 2.5;
      }
    }
    if (f.t <= 0) endFault(g, m, f, 'expired');
  }

  applyEffects(g, m);
}
