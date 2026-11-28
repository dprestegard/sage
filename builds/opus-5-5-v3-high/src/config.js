// Shared constants, tuning and small helpers. No DOM here, so the simulation
// modules (units, director, machine) can run headless under Node.

export const W = 480;
export const H = 300;

// Palette indices. The framebuffer stores only these four values.
export const BG = 0;
export const DIM = 1;
export const BRIGHT = 2;
export const AMBER = 3;

// The scope: a circle on the left square of the screen. World units are screen pixels.
export const SCOPE = { cx: 150, cy: 150, r: 141 };
export const PANEL_X = 302;

// Sweep period in seconds (slower while the tube fault is active).
export const SWEEP_PERIOD = 4;

// px/s to knots shown on the tag.
export const KNOTS_PER_PX = 150;

export const TUNE = {
  levelLength: 60,
  citiesToLose: 3,

  // Director ramp (per level step, inside the plan's 5-8% budget).
  spawnInterval: 14.5, // seconds between bomber "slots" at level 1
  rateStep: 1.07, // spawn rate x1.07 per level
  bomberSpeed: 2.7, // px/s at level 1
  speedStep: 1.06, // speed x1.06 per level
  rampCapLevel: 30, // the ramp stops growing here (about 30 minutes in)
  minTravel: 25, // seconds from a bomber's first appearance to its city (levels 1-4)
  minTravelLate: 18, // ...falling 1 s per level after level 4 to this floor (fast bombers keep 25)
  firstTravel: 31, // the very first bomber gets longer

  fastFrom: 3, // fast high-altitude bombers from this level
  fastSpeedMul: 1.75,
  raidFrom: 4, // raids from this level

  airlinerEvery: 17,
  airlinerSpeed: 3.2,
  geeseEvery: 50,

  // Interceptors
  f102: { speed: 9, ceiling: 54000, rearm: 11, name: 'F-102' },
  f106: { speed: 15.5, ceiling: 70000, rearm: 9, name: 'F-106' },
  fightersPerBase: 2,

  // Missiles
  bomarc: { speed: 42, range: 104, name: 'BOMARC', blast: 0 },
  nike: { speed: 74, range: 128, name: 'NIKE-H', blast: 23 },
  missileStock: 4,
  missileRestock: 23,

  iffDelay: 0.22,
  visualIdRange: 7,
  killRange: 4,
};

// ---------------------------------------------------------------- math

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const TAU = Math.PI * 2;

export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

// Bearing on the scope: 0 = north (up), clockwise. Screen y grows downward.
export function bearingOf(x, y) {
  let a = Math.atan2(x - SCOPE.cx, -(y - SCOPE.cy));
  if (a < 0) a += TAU;
  return a;
}

export function fromBearing(b, r) {
  return [SCOPE.cx + Math.sin(b) * r, SCOPE.cy - Math.cos(b) * r];
}

export function inScope(x, y, margin = 0) {
  return dist(x, y, SCOPE.cx, SCOPE.cy) <= SCOPE.r - margin;
}

// ---------------------------------------------------------------- seeded RNG

// mulberry32. `rng.next()` in [0,1). Seeded from the URL (?seed=N) or the clock.
export function makeRng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    get seed() { return seed; },
  };
}

export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
