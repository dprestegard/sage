// Machine trouble: vacuum tubes, magnetic core memory, and the modem links to the radar sites.
// Few, big, telegraphed events whose effects land on the radar picture. Repairs use crews and
// have a side cost, but never lock input. See BUILD_NOTES.md.
import { rand, pick, TAU } from './config.js';
import { spawnTrack, reinterrogateAll, COST } from './units.js';
import { levelMult } from './director.js';

const SITES = ['P-31 BANGOR', 'P-49 MONTAUK', 'P-10 CHARLESTON', 'P-63 BROOKFIELD', 'P-80 GIBBSBORO', 'P-2 NORTH TRURO', 'P-21 FINLEY', 'GAP-FILLER P-31A'];
const WARN = 3.5;

export function initMachine(G) {
  G.mach = {
    events: [], next: rand(32, 42), crews: 1, lastEnd: -99,
    fx: { wrongIff: false, ghosts: 0, jitter: 0, blind: null, slow: false },
    flicker: 1, blank: 0, coreReload: false, log: [],
  };
}

const gapFor = (L) => Math.max(22, 52 - 6.5 * (L - 1)) * rand(0.87, 1.13);

function startEvent(G, forced) {
  const M = G.mach, L = G.level;
  const activeTypes = new Set(M.events.map((e) => e.type));
  const opts = [];
  if (!activeTypes.has('tube')) opts.push(['tube', G.upg.tubecart ? 0.5 : 1]);
  if (!activeTypes.has('core')) opts.push(['core', 1]);
  if (!activeTypes.has('link')) opts.push(['link', G.upg.relay ? 0.5 : 1]);
  if (!opts.length) return null;
  let type = forced;
  if (!type) {
    let sum = opts.reduce((a, o) => a + o[1], 0), r = Math.random() * sum;
    type = opts[opts.length - 1][0];
    for (const [t, w] of opts) { if ((r -= w) <= 0) { type = t; break; } }
  }
  const ev = { type, phase: 'warn', t: 0, warn: WARN, repairing: false, rt: 0, tries: 0 };
  if (type === 'tube') {
    ev.label = `TUBE BANK ${Math.floor(rand(3, 58))}`; ev.short = 'TUBES';
    ev.mode = 'slow';
    G.sayL('tubeWarn'); G.sfx('tubeWarn');
  } else if (type === 'core') {
    ev.label = 'CORE PARITY'; ev.short = 'CORE';
    ev.mode = L <= 2 ? (G.upg.iffx ? 'ghosts' : pick(['iff', 'ghosts'])) : 'both';
    G.sayL('coreWarn'); G.sfx('parity');
  } else {
    ev.site = pick(SITES); ev.label = `LINK ${ev.site}`; ev.short = 'LINK';
    ev.mode = L <= 2 ? pick(['blind', 'jitter']) : 'both';
    ev.sector = { a: rand(0, TAU), w: Math.min(80, 50 + 3 * L) * Math.PI / 180 };
    G.sayL('linkWarn'); G.sfx('modem');
  }
  M.events.push(ev);
  M.log.push({ t: +G.t.toFixed(1), L, type, mode: ev.mode });
  G.alert('machine', `${ev.label} FAILING`, ev.sector ? ev.sector.a : null, WARN + 2);
  return ev;
}

function activate(G, ev) {
  ev.phase = 'active';
  const L = G.level;
  if (ev.type === 'core' && (ev.mode === 'ghosts' || ev.mode === 'both')) {
    const n = 1 + Math.floor((L - 1) / 3);
    for (let i = 0; i < n; i++) spawnTrack(G, 'ghost', { mult: levelMult(L) });
  }
  if (ev.type === 'core' && (ev.mode === 'iff' || ev.mode === 'both')) reinterrogateAll(G);
  const what = { slow: 'SWEEP SLOWED', iff: 'IFF UNRELIABLE', ghosts: 'GHOST TRACKS', both: 'IFF BAD + GHOSTS', blind: 'BLIND SECTOR', jitter: 'TRACKS JITTERING' }[ev.mode] || '';
  const linkBoth = ev.type === 'link' && ev.mode === 'both' ? 'BLIND SECTOR + JITTER' : what;
  G.say('SAGE', `${ev.label}: ${linkBoth}. PRESS X OR CLICK THE BADGE TO REPAIR.`);
  G.sfx('alarm');
}

function finish(G, ev) {
  const M = G.mach;
  M.events = M.events.filter((e) => e !== ev);
  M.lastEnd = G.t;
  if (ev.type === 'core') {
    for (const t of G.tracks) if (t.kind === 'ghost') t.alive = false;
    G.tracks = G.tracks.filter((t) => t.alive);
    reinterrogateAll(G);
  }
  G.sayL('repairDone'); G.sfx('repairDone');
}

export function busyCrews(G) { return G.mach.events.filter((e) => e.repairing).length; }

// Send a crew to an event (or the oldest one not already being repaired).
export function repair(G, ev) {
  const M = G.mach;
  if (!ev) ev = M.events.find((e) => !e.repairing);
  if (!ev) { G.say('TECH', 'NOTHING IS BROKEN, SIR. YET.'); G.sfx('bad'); return; }
  if (ev.repairing) return;
  if (busyCrews(G) >= M.crews) { G.sayL('busy'); G.sfx('bad'); return; }
  ev.repairing = true; ev.rt = 0; G.stats.repairs++;
  G.sfx('repairStart');
  if (ev.type === 'tube') {
    ev.rdur = G.upg.tubecart ? 3.5 : 7;
    M.blank = 1.5; G.stats.money += COST.tube;
    G.say('SAGE', 'SWITCHING TO STANDBY COMPUTER. SCOPE BLANK 1.5 S.');
  } else if (ev.type === 'core') {
    ev.rdur = 6; G.stats.money += COST.core;
    G.say('SAGE', 'RELOADING CORE FROM DRUM. IFF OFFLINE UNTIL DONE.');
  } else {
    ev.rdur = 3; G.stats.money += COST.link + COST.call;
    G.say('SAGE', `REDIALING ${ev.site}...`);
  }
}

export function updateMachine(G, dt) {
  const M = G.mach, L = G.level;
  if (G.t >= M.next) {
    // Levels 1-2: never more than one event (so never two confusion effects) at once.
    const blocked = (L <= 2 && M.events.length > 0) || G.t < M.lastEnd + 12 && L <= 2;
    if (blocked) M.next = G.t + 1;
    else { if (startEvent(G)) M.next = G.t + gapFor(L); else M.next = G.t + 5; }
  }
  for (const ev of [...M.events]) {
    ev.t += dt;
    if (ev.phase === 'warn' && ev.t >= ev.warn) activate(G, ev);
    if (ev.repairing) {
      ev.rt += dt;
      if (ev.type === 'link') {
        if (ev.rt >= ev.rdur) {
          ev.tries++;
          if (G.upg.relay || Math.random() < 0.55) finish(G, ev);
          else { ev.rt = 0; G.stats.money += COST.call; G.say('SAGE', `${ev.site}: BUSY SIGNAL. REDIALING.`); G.sfx('modem'); }
        }
      } else if (ev.rt >= ev.rdur) finish(G, ev);
    }
  }
  // Recompute effects from active events.
  const fx = { wrongIff: false, ghosts: 0, jitter: 0, blind: null, slow: false };
  let flick = 1;
  for (const ev of M.events) {
    if (ev.phase === 'warn') {
      if (ev.type === 'tube') flick = Math.random() < 0.35 ? rand(0.25, 0.7) : 1;
      continue;
    }
    if (ev.type === 'tube') { fx.slow = true; if (Math.random() < 0.04) flick = rand(0.4, 0.8); }
    if (ev.type === 'core') { if (ev.mode !== 'ghosts') fx.wrongIff = true; if (ev.mode !== 'iff') fx.ghosts++; }
    if (ev.type === 'link') {
      if (ev.mode !== 'jitter') fx.blind = ev.sector;
      if (ev.mode !== 'blind') fx.jitter = 3 + Math.min(2, (L - 1) * 0.3);
    }
  }
  M.fx = fx; M.flicker = flick;
  M.blank = Math.max(0, M.blank - dt);
  M.coreReload = M.events.some((e) => e.type === 'core' && e.repairing);
  G.sweep.period = G.sweep.base * (fx.slow ? 1.6 : 1);
}

export { startEvent };
