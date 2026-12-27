// Machine trouble as a toy: one gag at a time, one click to fix, and it gives up
// by itself if ignored. DOM-free.

import { SCOPE, TUNE, emit } from './units.js';

export const GAG_LIFE = 26;
export const ROLL_SPAN = 400;

const NEW_EACH_NIGHT = ['tube', 'moth', 'sitter', 'abduct', 'roll'];
const POOL = [
  ['tube'],
  ['moth', 'tube'],
  ['sitter', 'moth', 'tube'],
  ['abduct', 'sitter', 'moth', 'tube'],
  ['abduct', 'roll', 'sitter', 'moth', 'tube'],
];

export function resetGags(g) {
  endGag(g, 'reset');
  g.gagAt = g.night === 1 ? 40 : 28 + g.rng() * 10;
  g.gagBag = [NEW_EACH_NIGHT[g.night - 1]];
}

function nextType(g) {
  for (;;) {
    if (!g.gagBag.length) {
      g.gagBag = [...POOL[g.night - 1]];
      for (let i = g.gagBag.length - 1; i > 0; i--) {
        const j = Math.floor(g.rng() * (i + 1));
        [g.gagBag[i], g.gagBag[j]] = [g.gagBag[j], g.gagBag[i]];
      }
    }
    const type = g.gagBag.shift();
    // The thief is one of theirs: it only calls on somebody who shot first.
    if (type !== 'abduct' || g.provoked) return type;
  }
}

export function startGag(g, type) {
  g.gag = { type, age: 0 };
  if (type === 'tube') g.gag.tube = Math.floor(g.rng() * 10);
  if (type === 'abduct') {
    g.gag.item = ['score', 'toys', 'news'][Math.floor(g.rng() * 3)];
    g.gag.seed = g.rng() * 10;
  }
  if (type === 'moth' || type === 'sitter') g.gag.seed = g.rng() * 10;
  emit(g, 'gagStart', { gag: g.gag });
}

// Where the wandering gags are right now, in scope coordinates.
export function gagPos(gag) {
  const a = gag.age + (gag.seed || 0);
  if (gag.type === 'moth') {
    return {
      x: SCOPE.cx + Math.sin(a * 0.9) * 105 + Math.sin(a * 3.7) * 18,
      y: SCOPE.cy + Math.cos(a * 0.7) * 90 + Math.cos(a * 4.9) * 16,
    };
  }
  if (gag.type === 'sitter') {
    // He wanders about near the long-range hangar.
    return {
      x: SCOPE.cx + Math.sin(a * 0.6) * 62 + Math.sin(a * 2.3) * 9,
      y: SCOPE.cy + 82 + Math.sin(a * 1.4) * 12,
    };
  }
  return {
    x: SCOPE.cx + Math.cos(a * 0.55) * 96,
    y: SCOPE.cy + Math.sin(a * 0.8) * 78,
  };
}

export function endGag(g, how) {
  const gag = g.gag;
  g.gag = null;
  g.sweepPeriod = TUNE.sweepPeriod;
  g.roll = 0;
  if (!gag || how === 'reset') return;
  const spare = g.ups.has('spares') ? 1.8 : 1;
  g.gagAt = g.nightTime + (30 + g.rng() * 18) * spare;
  emit(g, how === 'fixed' ? 'gagFix' : 'gagGone', { gag });
}

export function fixGag(g) {
  if (!g.gag) return false;
  g.stats.gags++;
  // Smack the cabinet as the picture comes round and it counts double.
  if (g.gag.type === 'roll' && (g.roll < 30 || g.roll > ROLL_SPAN - 30)) {
    g.gag.perfect = true;
    g.stats.perfect++;
    g.score += 500;
  }
  g.score += 100;
  endGag(g, 'fixed');
  return true;
}

export function updateGags(g, dt) {
  const gag = g.gag;
  if (gag) {
    gag.age += dt;
    if (gag.type === 'tube') g.sweepPeriod = TUNE.sweepPeriod * 1.8;
    if (gag.type === 'roll') g.roll = (g.roll + 120 * dt) % ROLL_SPAN;
    // The right precaution gets rid of him much sooner.
    if (gag.age >= (gag.type === 'sitter' && g.ups.has('coolant') ? 8 : GAG_LIFE)) endGag(g, 'gone');
    return;
  }
  if ((g.phase === 'wave' || (g.phase === 'boss' && g.night > 1 && g.night < 5)) && g.nightTime >= g.gagAt) {
    startGag(g, nextType(g));
  }
}
