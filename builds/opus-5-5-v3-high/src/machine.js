// Machine trouble: vacuum tubes, magnetic core memory and the 24 modem-linked radar sites.
// No DOM.
//
// Design: few, big, telegraphed faults. Each fault warns for 4 s (sound + scope rim),
// then hurts the radar picture for ~28 s unless a crew fixes it. Crews are limited
// (1, or 2 with an upgrade) and repairs take several seconds while the effect carries
// on. Or the operator can kick the cabinet: free and instant, but a coin flip that can
// make the fault last longer. Input is never locked.

import { TUNE, TAU, shuffle } from './config.js';
import { emit, reinterrogateAll, spawnGhost } from './units.js';

export const SYSTEMS = {
  tube: { name: 'TUBES', long: 'VACUUM TUBE BANK', key: 'tube', repair: 7 },
  core: { name: 'CORE', long: 'CORE MEMORY', key: 'core', repair: 8 },
  modem: { name: 'MODEM', long: 'MODEM LINK', key: 'modem', repair: 6 },
};

export const WARN_TIME = 4;
export const FAULT_TIME = 28;

export function createMachine(w) {
  return {
    faults: [],
    nextT: w.rng.range(32, 40),
    bag: [],
    crewsBusy: 0,
    ghostT: 0,
    coreMode: 0, // alternates in levels 1-2: 0 = IFF lies, 1 = ghosts
    log: [],
    seen: { tube: false, core: false, modem: false },
  };
}

export function gapFor(level) {
  return level <= 1 ? 50 : level === 2 ? 45 : level === 3 ? 38 : level === 4 ? 33 : 28;
}

function drawSystem(m, w) {
  if (!m.bag.length) {
    const base = ['tube', 'core', 'modem', 'tube', 'core', 'modem'];
    // Microwave relays: modem links fail less often.
    const list = w.mods.relay ? base.filter((s, i) => !(s === 'modem' && i > 2)) : base;
    m.bag = shuffle(w.rng, list);
  }
  return m.bag.pop();
}

export function updateMachine(m, w, dt) {
  // Schedule new faults.
  m.nextT -= dt;
  const active = m.faults.length;
  const maxAt = w.level <= 2 ? 1 : 2;
  if (m.nextT <= 0) {
    if (active < maxAt) {
      startFault(m, w, drawSystem(m, w));
      m.nextT = gapFor(w.level) + w.rng.range(0, 8);
    } else {
      m.nextT = 3; // wait for the current fault to clear
    }
  }

  for (const f of m.faults) {
    f.t += dt;
    if (f.phase === 'warn' && f.t >= WARN_TIME) {
      f.phase = 'active';
      f.t = 0;
      applyFault(m, w, f, true);
      emit(w, 'machineHit', { sys: f.sys, first: !m.seen[f.sys] });
      m.seen[f.sys] = true;
      m.log.push({ t: w.time, level: w.level, sys: f.sys, phase: 'hit' });
    }
    if (f.crew != null) {
      f.crew += dt;
      if (f.crew >= f.repairTime) {
        if (f.sys === 'modem' && !w.mods.relay && !f.redialed && w.rng.chance(0.3)) {
          f.redialed = true;
          f.repairTime += 4;
          emit(w, 'busy');
        } else {
          f.fixed = true;
          w.stats.repairs++;
          w.money += 4200;
          emit(w, 'machineFixed', { sys: f.sys });
        }
      }
    }
    if (f.phase === 'active' && f.t >= f.dur) f.ended = true;
  }

  const gone = m.faults.filter((f) => f.fixed || f.ended);
  if (gone.length) {
    for (const f of gone) {
      if (f.crew != null) m.crewsBusy--;
      if (f.phase === 'active') applyFault(m, w, f, false);
      if (f.ended && !f.fixed) emit(w, 'machineEnd', { sys: f.sys });
      m.log.push({ t: w.time, level: w.level, sys: f.sys, phase: f.fixed ? 'fixed' : 'ended' });
    }
    m.faults = m.faults.filter((f) => !f.fixed && !f.ended);
    recomputeEffects(m, w);
  }

  // Ghosts trickle in while the core is producing them.
  if (w.fx.ghosts) {
    m.ghostT -= dt;
    const alive = w.tracks.filter((t) => t.alive && t.kind === 'ghost').length;
    if (m.ghostT <= 0 && alive < (w.level <= 2 ? 2 : 3)) {
      spawnGhost(w);
      m.ghostT = w.rng.range(5, 8);
    }
  }
}

function startFault(m, w, sys) {
  const f = {
    sys, phase: 'warn', t: 0, dur: FAULT_TIME, crew: null, kicked: false,
    repairTime: SYSTEMS[sys].repair * (w.mods.overtime ? 0.6 : 1),
  };
  if (sys === 'modem') {
    // A 60-degree wedge goes blind: 4 of the 24 sites.
    const site = w.rng.int(0, 23);
    f.sites = [site, (site + 1) % 24, (site + 2) % 24, (site + 3) % 24];
    f.b0 = (site / 24) * TAU;
    f.b1 = ((site + 4) / 24) * TAU;
  }
  if (sys === 'core') {
    f.mode = w.level <= 2 ? m.coreMode : 2; // 2 = both
    if (w.level <= 2) m.coreMode ^= 1;
    // IFF Mark X makes the lying harmless, so prefer ghosts then.
    if (w.mods.iffMk10 && f.mode === 0) f.mode = 1;
  }
  m.faults.push(f);
  emit(w, 'machineWarn', { sys, b0: f.b0, b1: f.b1 });
  m.log.push({ t: w.time, level: w.level, sys, phase: 'warn' });
}

function applyFault(m, w, f, on) {
  recomputeEffects(m, w);
  if (f.sys === 'core' && (f.mode === 0 || f.mode === 2)) reinterrogateAll(w);
  if (f.sys === 'core' && on && (f.mode === 1 || f.mode === 2)) m.ghostT = 0.5;
}

// Rebuild world.fx from the active faults.
function recomputeEffects(m, w) {
  const fx = { iffLie: false, sweepMul: 1, jitter: 0, blind: null, ghosts: false };
  for (const f of m.faults) {
    if (f.phase !== 'active') continue;
    if (f.sys === 'tube') {
      fx.sweepMul = 1.8;
      if (w.level >= 3) fx.jitter = 2.5;
    } else if (f.sys === 'core') {
      if (f.mode === 0 || f.mode === 2) fx.iffLie = true;
      if (f.mode === 1 || f.mode === 2) fx.ghosts = true;
    } else if (f.sys === 'modem') {
      fx.blind = { b0: f.b0, b1: f.b1, sites: f.sites };
    }
  }
  const wasLie = w.fx.iffLie;
  w.fx = fx;
  if (wasLie && !fx.iffLie) reinterrogateAll(w);
}

// Which fault should a crew take? Active before warning, then whichever has longest left.
export function worstFault(m, unassigned = true) {
  let best = null;
  let score = -1;
  for (const f of m.faults) {
    if (unassigned && f.crew != null) continue;
    const s = (f.phase === 'active' ? 100 : 0) + (f.phase === 'active' ? f.dur - f.t : 50);
    if (s > score) { score = s; best = f; }
  }
  return best;
}

export function crewsFree(m, w) {
  return w.mods.crews - m.crewsBusy;
}

// Send a crew. Returns 'ok', 'busy' (no crew free), 'none' (nothing to fix).
export function sendCrew(m, w, f = null) {
  f = f || worstFault(m);
  if (!f) return m.faults.length ? 'busy' : 'none';
  if (f.crew != null) return 'busy';
  if (crewsFree(m, w) <= 0) return 'busy';
  f.crew = 0;
  m.crewsBusy++;
  emit(w, 'crewSent', { sys: f.sys });
  return 'ok';
}

// Kick the cabinet: 40% the fault clears now, otherwise it lasts 6 s longer. Once per fault.
export function kick(m, w) {
  const f = m.faults.find((g) => !g.kicked && g.phase === 'active') || m.faults.find((g) => !g.kicked);
  if (!f) return 'none';
  f.kicked = true;
  w.stats.kicks++;
  w.money += 11;
  if (w.rng.chance(0.4)) {
    f.fixed = true;
    if (f.crew != null) { f.crew = null; m.crewsBusy--; }
    if (f.phase === 'active') {
      m.faults = m.faults.filter((g) => g !== f);
      applyFault(m, w, f, false);
      recomputeEffects(m, w);
    } else {
      m.faults = m.faults.filter((g) => g !== f);
    }
    m.log.push({ t: w.time, level: w.level, sys: f.sys, phase: 'kicked' });
    emit(w, 'kick', { good: true, sys: f.sys });
    return 'good';
  }
  f.dur += 6;
  emit(w, 'kick', { good: false, sys: f.sys });
  return 'bad';
}

export { TUNE };
