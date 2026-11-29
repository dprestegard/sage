// Machine trouble: diagnose it and time it.
//
//   Q  VACUUM TUBES  fault: sweep slows, trace dims and flickers; jitter from level 3
//                    repair: the sweep stops for ~5 s
//   W  CORE MEMORY   fault: some IFF answers come back wrong, ghost tracks appear
//                    repair: COMPUTER OFFLINE ~6 s. IFF answers, marks, alarms and
//                    S tracks are wiped; ghosts vanish when it's done
//   E  MODEM LINKS   fault: one radar site's wedge goes stale and drops blips, and its
//                    static line is lost
//                    repair: that wedge goes fully dark ~6 s (35% busy signal: +4 s)
//
// The banner and panel never name the subsystem: the player reads the symptoms and
// sends a crew with Q, W or E. A wrong guess takes a healthy subsystem offline for half
// a repair. Faults never clear by themselves. Crews also restore bombed sites.
// Nothing here locks the light gun or the weapons.

import {
  SCOPE, K, TUNE, spawnTrack, removeTrack, dist, emit, defaultEffects, wipeIff,
  goalObj, restoreSite,
} from './units.js';
import { loseSTracks } from './threats.js';
import { speedAt } from './director.js';

export const SYSTEMS = {
  tubes: { key: 'Q', name: 'TUBES', long: 'VACUUM TUBES', repair: 5, cost: 3200 },
  core: { key: 'W', name: 'CORE', long: 'CORE MEMORY', repair: 6, cost: 58000 },
  modem: { key: 'E', name: 'MODEM', long: 'MODEM LINKS', repair: 6, cost: 12000 },
};

export const MACHINE = {
  warn: 3.5,                      // seconds of warning before the effect lands (rule: >= 3)
  marginalExtra: 3,
  marginalName: 5,                // Marginal Checking names the fault this far into the warning
  first: 30,                      // first warning between 30 and 40 s into a run
  firstSpread: 10,
  gaps: [55, 48, 42, 36, 30],     // minimum seconds between new faults, by level
  spread: 7,
  rest: 5,                        // a crew's coffee break after each job
  redial: 4,
  busyChance: 0.35,
  inspectFrac: 0.5,
  ghostMax: 2,
  ghostEvery: 15,
};

export const gapFor = (level) => MACHINE.gaps[Math.min(level, MACHINE.gaps.length) - 1];
const confusion = (level) => Math.pow(1.06, level - 1);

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

export const crewFree = (m) => m.crews.find((c) => !c.job && c.rest <= 0) || null;
export const faultOf = (m, type) => m.faults.find((f) => f.type === type) || null;
export const jobOn = (m, type) => m.crews.find((c) => c.job && c.job.system === type) || null;
export const isOffline = (m, type) => !!jobOn(m, type);
export const siteJob = (m, goal) => m.crews.find((c) => c.job && c.job.kind === 'site'
  && c.job.goal.type === goal.type && c.job.goal.i === goal.i) || null;

const warnTotal = (g) => MACHINE.warn + (g.ups.has('marginal') ? MACHINE.marginalExtra : 0);

function drawType(g, m) {
  const busy = (t) => faultOf(m, t) || jobOn(m, t);
  if (!m.bag.length) {
    m.bag = ['tubes', 'core', 'modem'];
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(g.rng() * (i + 1));
      [m.bag[i], m.bag[j]] = [m.bag[j], m.bag[i]];
    }
  }
  const i = m.bag.findIndex((t) => !busy(t));
  if (i < 0) return null;
  return m.bag.splice(i, 1)[0];
}

// A modem fault garbles one radar site's link, usually one with traffic in its wedge.
function pickRadar(g) {
  const open = g.radars.map((r, i) => i).filter((i) => !g.radars[i].out);
  if (!open.length) return 0;
  return open[Math.floor(g.rng() * open.length)];
}

export function startFault(g, m, type) {
  const L = g.level;
  const f = {
    id: ++m.count,
    type,
    phase: 'warn',
    t: warnTotal(g),
    total: warnTotal(g),
    named: false,
    modes: [],
    ghosts: [],
    ghostT: 2.5,
    sweepMul: 1.6 + g.rng() * 0.25,
    radar: -1,
    started: g.time,
  };
  if (type === 'tubes') {
    f.modes = L >= 3 && !g.ups.has('spares') ? ['slow', 'jitter'] : ['slow'];
  } else if (type === 'core') {
    if (L >= 2) f.modes = ['iff', 'ghost'];
    else {
      // Level 1 gets one of the two; take turns.
      f.modes = [m.coreFlip];
      m.coreFlip = m.coreFlip === 'iff' ? 'ghost' : 'iff';
    }
  } else {
    f.modes = ['stale'];
    f.radar = pickRadar(g);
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
    const r = (70 + g.rng() * 68) * K;
    x = SCOPE.cx + Math.cos(a) * r;
    y = SCOPE.cy + Math.sin(a) * r;
    if (dist(x, y, city.x, city.y) > 55 * K) break;
  }
  const t = spawnTrack(g, {
    kind: 'ghost', x, y, toX: city.x, toY: city.y,
    speed: speedAt(g.level) * (0.9 + g.rng() * 0.2),
    remaining: Math.max(20 * K, dist(x, y, city.x, city.y) - 16 * K),
    goal: { type: 'city', i: g.cities.indexOf(city) },
    reply: 'GARBLED',
  });
  f.ghosts.push(t.id);
}

function clearGhosts(g, f) {
  for (const id of f.ghosts) {
    const t = g.tracks.find((tr) => tr.id === id);
    if (t) removeTrack(g, t);
  }
  f.ghosts = [];
}

function endJob(g, m, crew, outcome) {
  const job = crew.job;
  crew.job = null;
  crew.rest = MACHINE.rest;
  if (job.kind === 'fault') {
    const f = job.fault;
    const i = m.faults.indexOf(f);
    if (i >= 0) m.faults.splice(i, 1);
    clearGhosts(g, f);
    g.stats.repairs++;
    g.log.push({ type: 'faultEnd', system: f.type, t: g.time, how: 'fixed', id: f.id });
    emit(g, 'faultFixed', { fault: f, system: f.type });
  } else if (job.kind === 'inspect') {
    emit(g, 'nothingWrong', { system: job.system });
  } else if (job.kind === 'site') {
    restoreSite(g, job.goal);
  }
  if (outcome) emit(g, outcome, { system: job.system });
}

const speedUp = (g) => (g.ups.has('coffee') ? 0.6 : 1);

function repairTime(g, type) {
  let t = SYSTEMS[type].repair;
  if (type === 'tubes' && g.ups.has('spares')) t *= 0.5;
  return t * speedUp(g);
}

function startOffline(g, type) {
  if (type === 'core') {
    wipeIff(g);
    loseSTracks(g);
    g.offlineSince = g.time;
  }
}

// Send a crew to a subsystem: the player's diagnosis.
export function sendCrew(g, m, type) {
  const sys = SYSTEMS[type];
  if (jobOn(m, type)) {
    emit(g, 'crewDeny', { reason: 'CREW ALREADY ON THE ' + sys.name });
    return false;
  }
  const crew = crewFree(m);
  if (!crew) {
    emit(g, 'crewDeny', { reason: m.crews.some((c) => c.job) ? 'NO CREW FREE' : 'CREW ON COFFEE' });
    return false;
  }
  const f = faultOf(m, type);
  if (f) {
    crew.job = { kind: 'fault', system: type, fault: f, radar: f.radar };
    crew.timer = repairTime(g, type);
  } else {
    // Wrong guess: the healthy subsystem comes apart on the bench for a while anyway.
    const radar = type === 'modem' ? pickRadar(g) : -1;
    crew.job = { kind: 'inspect', system: type, radar };
    crew.timer = SYSTEMS[type].repair * MACHINE.inspectFrac * speedUp(g);
    g.stats.wrongDiag++;
    g.log.push({ type: 'wrongDiag', system: type, t: g.time });
  }
  crew.total = crew.timer;
  g.money += sys.cost;
  startOffline(g, type);
  emit(g, 'crewSent', { system: type, wrong: !f, fault: f });
  return true;
}

// Send a crew to a bombed site, base or radar.
export function sendCrewToSite(g, m, goal) {
  const o = goalObj(g, goal);
  if (!o || !o.out) {
    emit(g, 'crewDeny', { reason: 'NOTHING TO FIX THERE' });
    return false;
  }
  if (siteJob(m, goal)) {
    emit(g, 'crewDeny', { reason: 'CREW ALREADY THERE' });
    return false;
  }
  const crew = crewFree(m);
  if (!crew) {
    emit(g, 'crewDeny', { reason: m.crews.some((c) => c.job) ? 'NO CREW FREE' : 'CREW ON COFFEE' });
    return false;
  }
  crew.job = { kind: 'site', system: 'site', goal: { type: goal.type, i: goal.i } };
  crew.timer = TUNE.siteRepair * speedUp(g);
  crew.total = crew.timer;
  g.money += 250000;
  emit(g, 'crewSent', { system: 'site', goal, o });
  return true;
}

function applyEffects(g, m) {
  const e = defaultEffects();
  for (const f of m.faults) {
    if (f.phase !== 'active') continue;
    if (f.modes.includes('slow')) {
      e.sweepMul = Math.max(e.sweepMul, f.sweepMul);
      e.flicker = true;
    }
    if (f.modes.includes('jitter')) e.jitter = 2.2 * K * confusion(g.level - 2);
    if (f.modes.includes('iff')) {
      e.iffCorrupt = true;
      e.liarFrac = Math.min(0.7, 0.42 * confusion(g.level));
    }
    if (f.modes.includes('stale')) e.stale = f.radar;
  }
  for (const c of m.crews) {
    if (!c.job) continue;
    if (c.job.system === 'tubes') e.sweepStop = true;
    if (c.job.system === 'core') e.offline = true;
    if (c.job.system === 'modem') {
      e.repairDark = c.job.radar;
      if (e.stale === c.job.radar) e.stale = -1;
    }
  }
  if (e.sweepStop) {
    e.sweepMul = 1;
    e.jitter = 0;
  }
  g.effects = e;
  g.sweepPeriod = TUNE.sweepPeriod * e.sweepMul;
}

export function updateMachine(g, m, dt) {
  if (g.over) return;

  if (g.time >= m.nextAt) {
    const live = m.faults.length + m.crews.filter((c) => c.job && c.job.kind !== 'site').length;
    // Level 1 never stacks machine trouble.
    const blocked = g.level <= 1 && live > 0;
    if (!blocked) {
      const type = drawType(g, m);
      if (type === 'modem' && g.ups.has('relay') && g.rng() < 0.5) {
        emit(g, 'relayHeld');
        g.log.push({ type: 'relayHeld', t: g.time });
        m.nextAt = g.time + gapFor(g.level) + g.rng() * MACHINE.spread;
      } else if (type) {
        startFault(g, m, type);
        m.nextAt = g.time + gapFor(g.level) + g.rng() * MACHINE.spread;
      } else m.nextAt = g.time + 2;
    } else m.nextAt = g.time + 1;
  }

  for (const crew of m.crews) {
    if (!crew.job) {
      if (crew.rest > 0) crew.rest -= dt;
      continue;
    }
    if (crew.job.system !== 'site') g.stats.offline[crew.job.system] += dt;
    crew.timer -= dt;
    if (crew.timer <= 0) {
      const job = crew.job;
      if (job.system === 'modem' && job.kind === 'fault' && !job.redialed && !g.ups.has('relay')
        && g.rng() < MACHINE.busyChance) {
        job.redialed = true;
        crew.timer = MACHINE.redial * speedUp(g);
        crew.total = crew.timer;
        emit(g, 'busySignal', { system: 'modem' });
      } else {
        endJob(g, m, crew);
      }
    }
  }

  for (const f of m.faults) {
    if (f.phase === 'warn') {
      f.t -= dt;
      if (g.ups.has('marginal') && !f.named && f.total - f.t >= MACHINE.marginalName) {
        f.named = true;
        emit(g, 'faultNamed', { fault: f });
      }
      if (f.t <= 0) {
        f.phase = 'active';
        if (g.ups.has('marginal')) f.named = true;
        emit(g, 'faultActive', { fault: f });
      }
      continue;
    }
    // Ghosts keep coming while the core is sick and nobody is working on it.
    if (f.modes.includes('ghost') && !jobOn(m, 'core')) {
      f.ghosts = f.ghosts.filter((id) => g.tracks.some((t) => t.id === id));
      f.ghostT -= dt;
      if (f.ghostT <= 0 && f.ghosts.length < MACHINE.ghostMax) {
        spawnGhost(g, f);
        f.ghostT = MACHINE.ghostEvery * (0.85 + g.rng() * 0.3);
      }
    }
  }

  applyEffects(g, m);
}
