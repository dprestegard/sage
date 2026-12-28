// The visitor. From Wednesday something that is nobody's may cross the scope at
// any moment, far too fast to be ours or theirs. There is nothing to identify.
// Its wake swats whatever is flying, and the closer it comes to the radar site
// the more of the machine's tubes it puts out. A missile can bring it down,
// which is noticed. DOM-free, like the rest of the simulation.

import {
  SCOPE, TAU, emit, spawnTrack, removeTrack, trackById, baseSpeed, rimPoint, dist, fromHQ,
  loseFighter, isAirborne, isHostile,
} from './units.js';
import { spawnAttackers } from './campaign.js';
import { startCall } from './phone.js';
import { CALLS } from './story.js';

export const WAKE_LIFE = 3.5;
export const WAKE_RADIUS = 15;
const WAKE_STEP = 0.1;
const WAKE_ARM = 0.35;      // the air takes a moment to tear
const DARK_FROM = 115;      // distance from the radar site where the first tube goes
const DARK_FULL = 20;       // and where the last one does

// When it calls tonight. Wednesday it always does, once.
export function planUfo(g) {
  g.ufo = null;
  g.invasion = [];
  g.tubeFail = 0;
  g.ufoAt = [];
  if (g.night < 3) return;
  const between = (a, b) => a + g.rng() * (b - a);
  if (g.night === 3) {
    g.ufoAt.push(between(35, 90));
    return;
  }
  const first = between(25, 85);
  g.ufoAt.push(first);
  const finale = g.night === 5;
  if (!(finale && g.flags.plan === 'self') && g.rng() < 0.6) g.ufoAt.push(first + between(60, 110));
  if (finale && g.flags.plan === 'war') g.ufoAt.push(first + between(45, 60));
  g.ufoAt.sort((a, b) => a - b);
}

export const ufoTrack = (g) => (g.ufo && g.ufo.id !== null ? trackById(g, g.ufo.id) : null);

// Saucers that came to see about it, and have not been sent home yet.
export const invaded = (g) => g.invasion.length > 0 || g.tracks.some((t) => t.invader && isHostile(t));

export function spawnUfo(g) {
  const a = g.rng() * TAU;
  const from = rimPoint(a, SCOPE.r - 4);
  // Nearly through the middle: putting out the tubes is what the visit is for.
  const miss = (g.rng() - 0.5) * 30;
  const aim = { x: SCOPE.cx - Math.sin(a) * miss, y: SCOPE.cy + Math.cos(a) * miss };
  const d = dist(from.x, from.y, aim.x, aim.y);
  const ux = (aim.x - from.x) / d;
  const uy = (aim.y - from.y) / d;
  const speed = baseSpeed(g) * (2 + g.rng() * 2);
  const t = spawnTrack(g, {
    kind: 'ufo', x: from.x, y: from.y, toX: aim.x, toY: aim.y, speed, live: true,
    move: 'ufo', size: 2, noHistory: true,
  });
  g.ufo = {
    id: t.id, age: 0, s: 0, mid: d, from, ux, uy, speed, phase: g.rng() * TAU,
    wake: [], wakeT: 0, shot: false, rang: false, out: 0, darkest: 0,
  };
  // Tubes fail in a different order every time.
  for (let i = g.tubeOrder.length - 1; i > 0; i--) {
    const j = Math.floor(g.rng() * (i + 1));
    [g.tubeOrder[i], g.tubeOrder[j]] = [g.tubeOrder[j], g.tubeOrder[i]];
  }
  g.stats.ufoSeen++;
  emit(g, 'ufo', { track: t });
  return t;
}

function fly(g, u, t, dt) {
  u.s += u.speed * dt;
  // A slight weave that settles as it passes overhead.
  const w = Math.sin(u.s * 0.06 + u.phase) * 12 * Math.min(1, Math.abs(u.s - u.mid) / 110);
  const x = u.from.x + u.ux * u.s - u.uy * w;
  const y = u.from.y + u.uy * u.s + u.ux * w;
  if (dt > 0) {
    t.vx = (x - t.x) / dt;
    t.vy = (y - t.y) / dt;
  }
  t.x = t.bx = x;
  t.y = t.by = y;
  u.wakeT -= dt;
  if (u.wakeT <= 0) {
    u.wakeT = WAKE_STEP;
    u.wake.push({ x, y, age: 0 });
  }
  if (u.s > u.mid && fromHQ(t) > SCOPE.r + 12) {
    removeTrack(g, t);
    u.id = null;
    g.stats.ufoSpared++;
    emit(g, 'ufoGone');
  }
}

// Everything flying through the wake goes. Nobody is blamed for any of it.
function swat(g, u) {
  const live = u.wake.filter((p) => p.age >= WAKE_ARM);
  if (!live.length) return;
  const caught = (x, y, extra = 0) => live.some((p) => dist(p.x, p.y, x, y) <= WAKE_RADIUS + extra);

  for (const t of [...g.tracks]) {
    if (t.kind === 'ufo' || !t.alive || !caught(t.x, t.y, t.size)) continue;
    removeTrack(g, t);
    g.stats.wake++;
    const b = g.boss;
    if (b && !b.done) {
      if (b.core === t.id) b.swatted = true;
      if (b.id === 'geese' && t.boss === 'geese' && !g.tracks.some((o) => o.boss === 'geese' && o.kind === 'bomber')) b.swatted = true;
    }
    emit(g, 'swat', { track: t, x: t.x, y: t.y });
  }
  for (const f of g.fighters) {
    if (!isAirborne(f) || f.ufoSafe > g.time || (f.state === 'id' && f.targetId === u.id)) continue;
    if (!caught(f.x, f.y)) continue;
    loseFighter(g, f, true);
    emit(g, 'swatJet', { fighter: f, x: f.x, y: f.y });
  }
  for (let i = g.missiles.length - 1; i >= 0; i--) {
    const m = g.missiles[i];
    // The ones chasing it ride in behind.
    if (m.targetId === u.id || !caught(m.x, m.y)) continue;
    g.missiles.splice(i, 1);
    emit(g, 'swat', { x: m.x, y: m.y });
  }
}

// The answer to shooting it down: eight to ten ships, over about a quarter of a minute.
function startInvasion(g) {
  const at = (s) => g.nightTime + s;
  const hard = g.diff.id === 'hard';
  g.invasion = [
    { at: at(3), kind: 'saucer', size: 3 },
    { at: at(6), kind: 'hopper', size: 1 },
    { at: at(9), kind: 'saucer', size: g.diff.id === 'easy' ? 2 : 3 },
    { at: at(12), kind: 'abductor', size: 1 },
    { at: at(15), kind: 'impostor', size: 1 },
  ];
  if (hard) g.invasion.push({ at: at(17), kind: 'hopper', size: 1 });
  emit(g, 'invasion');
}

function updateInvasion(g) {
  while (g.invasion.length && g.nightTime >= g.invasion[0].at) {
    const next = g.invasion.shift();
    if (!g.cities.some((c) => c.alive)) return;
    for (const t of spawnAttackers(g, { kind: next.kind, size: next.size, spread: 15 })) t.invader = true;
  }
}

// Vacuum tubes dislike whatever it runs on.
function updateTubes(g, dt) {
  const t = ufoTrack(g);
  const want = t ? Math.max(0, Math.min(1, (DARK_FROM - fromHQ(t)) / (DARK_FROM - DARK_FULL))) : 0;
  // They come back a little more slowly than they went.
  g.tubeFail = want >= g.tubeFail ? want : Math.max(want, g.tubeFail - dt * 0.7);
  const u = g.ufo;
  if (!u) return;
  const out = Math.round(g.tubeFail * 10);
  if (out > u.out) emit(g, out === 10 ? 'blackout' : 'tubeOut', { n: out });
  else if (out < u.out) emit(g, out === 0 ? 'tubesBack' : 'tubeBack', { n: out });
  u.out = out;
}

export function updateUfo(g, dt) {
  if (g.phase === 'lost' || g.phase === 'won' || g.phase === 'clear') return;

  if (g.ufoAt.length && g.nightTime >= g.ufoAt[0]) {
    // Too late tonight once the boss is down. Otherwise it waits its turn.
    if (g.phase === 'mop') g.ufoAt = [];
    else if (!g.ufo && !invaded(g)) {
      g.ufoAt.shift();
      spawnUfo(g);
    }
  }

  const u = g.ufo;
  if (u) {
    u.age += dt;
    const t = ufoTrack(g);
    if (t) fly(g, u, t, dt);
    else u.id = null;
    for (const p of u.wake) p.age += dt;
    while (u.wake.length && u.wake[0].age > WAKE_LIFE) u.wake.shift();
    swat(g, u);
    if (u.shot && !u.answered) {
      u.answered = true;
      startInvasion(g);
    }
    // The first time it shows up, the telephone has a question.
    if (!u.rang && u.age > 2.5 && u.id !== null && !g.call) {
      u.rang = true;
      const def = CALLS.find((c) => c.on === 'ufo' && !g.usedCalls.has(c.id));
      if (def) startCall(g, def);
    }
  }
  updateTubes(g, dt);
  if (g.ufo && g.ufo.id === null && !g.ufo.wake.length && g.tubeFail <= 0 && g.ufo.out === 0) g.ufo = null;
  updateInvasion(g);
}
