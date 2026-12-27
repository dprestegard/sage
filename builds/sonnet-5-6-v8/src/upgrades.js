// Upgrade pool, the between-nights pick screen, and the vectorscope card drawings.

import {
  W, H, BG, DIM, MID, BRIGHT, AMBER, CRIMSON, FLAG, TAN, CREAM, BRICK, clear, rect, frame, line, pset,
  dset, disc, bayer,
} from './render.js';
import { drawText, drawTextC, wrap, textWidth, money } from './font.js';
import { SIDE, onSide } from './side.js';

// What each card does is the same on both sides. What it is called, what it
// looks like and who is asking come from the side.
const RULES = [
  { id: 'nuke', big: true, minBreak: 2, weight: 2.5 },
  { id: 'upjet', big: true, minBreak: 2, weight: 2.5 },
  ...['shrapnel', 'budget', 'brewer', 'radar', 'iff', 'shelters', 'stock', 'hangars', 'coolant',
    'phosphor', 'spotters', 'spares'].map((id) => ({ id })),
];

export let UPGRADES = [];
onSide((side) => { UPGRADES = RULES.map((r) => ({ ...r, ...side.upgrades[r.id] })); });

export const upgradeById = (id) => UPGRADES.find((u) => u.id === id);

// Three random cards from what is left. breakNight is the night just survived.
export function offerUpgrades(g, breakNight) {
  const pool = UPGRADES.filter((u) => !g.ups.has(u.id) && breakNight >= (u.minBreak || 1));
  const picks = [];
  // The big toys are never left to chance: Tuesday offers the nuclear missile, then the better jet.
  const sure = breakNight === 2 ? 'nuke' : breakNight >= 3 ? (g.ups.has('nuke') ? 'upjet' : 'nuke') : null;
  const at = pool.findIndex((u) => u.id === sure);
  if (at >= 0) picks.push(pool.splice(at, 1)[0]);
  while (picks.length < 3 && pool.length) {
    const total = pool.reduce((s, u) => s + (u.weight || 1), 0);
    let r = g.rng() * total;
    let i = 0;
    while (i < pool.length - 1 && r > (pool[i].weight || 1)) {
      r -= pool[i].weight || 1;
      i++;
    }
    picks.push(pool.splice(i, 1)[0]);
  }
  return picks;
}

export function applyUpgrade(g, id) {
  if (g.ups.has(id)) return;
  g.ups.add(id);
  const u = upgradeById(id);
  g.money += u ? u.cost : 0;
  if (id === 'shelters') for (const c of g.cities) if (c.alive) c.hp++;
  if (id === 'stock') {
    g.missileMax += 2;
    g.missileStock += 2;
  }
}

// ---------------------------------------------------------------- vector art

const poly = (...pts) => {
  const out = [];
  for (let i = 0; i < pts.length; i += 2) out.push([pts[i], pts[i + 1]]);
  return out;
};

const ring = (cx, cy, rx, ry = rx, a0 = 0, a1 = Math.PI * 2, n = 20) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
};

// A broken line, as several short strokes.
const dashed = (x0, y0, x1, y1, n = 6) => Array.from({ length: n }, (_, i) => {
  const a = i / n;
  const b = (i + 0.55) / n;
  return poly(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b);
});

// Big diagrams are drawn in a 144 x 108 box; icons in a 56 x 56 box.
const ART = {
  hercules: {
    w: 144, h: 108,
    strokes: [
      // nose cone and forward body with the warhead bay
      poly(143, 46, 131, 43, 118, 40, 104, 40, 104, 52, 118, 52, 131, 49, 143, 46),
      poly(118, 40, 118, 52),
      ring(111, 46, 4.5, 3.5, 0, Math.PI * 2, 12),
      // canard strakes
      poly(120, 40, 112, 35, 108, 40),
      poly(120, 52, 112, 57, 108, 52),
      // sustainer
      poly(104, 40, 60, 40, 60, 52, 104, 52),
      poly(98, 40, 66, 22, 62, 22, 62, 40),
      poly(98, 52, 66, 70, 62, 70, 62, 52),
      poly(76, 28, 76, 40),
      poly(76, 52, 76, 64),
      // interstage
      poly(60, 40, 54, 34),
      poly(60, 52, 54, 58),
      // four strapped boosters (three show in side view, the fourth behind)
      poly(55, 29, 14, 29, 14, 39, 55, 39, 61, 34, 55, 29),
      poly(55, 53, 14, 53, 14, 63, 55, 63, 61, 58, 55, 53),
      poly(55, 41, 14, 41, 14, 51, 55, 51, 61, 46, 55, 41),
      poly(44, 29, 44, 63),
      poly(24, 29, 24, 63),
      // nozzles
      poly(14, 31, 9, 29, 9, 39, 14, 37),
      poly(14, 43, 9, 41, 9, 51, 14, 49),
      poly(14, 55, 9, 53, 9, 63, 14, 61),
      // booster fins
      poly(34, 29, 18, 15, 12, 15, 16, 29),
      poly(34, 63, 18, 77, 12, 77, 16, 63),
    ],
    labels: [
      { text: 'W31 WARHEAD', x: 143, y: 12, anchor: 'right', to: [111, 42] },
      { text: 'SUSTAINER', x: 82, y: 84, anchor: 'center', to: [84, 54] },
      { text: '4X BOOSTER CLUSTER', x: 1, y: 3, anchor: 'left', to: [36, 29] },
      { text: 'MACH 3.65', x: 72, y: 99, anchor: 'center', big: true },
    ],
  },
  dew: {
    w: 56, h: 56,
    strokes: [
      ring(24, 22, 17, 17, Math.PI * 0.25, Math.PI * 1.25),
      poly(36, 34, 12, 10),
      poly(24, 22, 36, 10),
      ring(37, 9, 2),
      poly(20, 34, 12, 52, 36, 52, 28, 37),
      poly(16, 44, 32, 44),
      ring(36, 10, 9, 9, -1.4, 0.2, 8),
      ring(36, 10, 15, 15, -1.4, 0.2, 10),
    ],
  },
  earmark: {
    w: 56, h: 56,
    strokes: [
      poly(4, 16, 52, 16, 52, 46, 4, 46, 4, 16), poly(4, 16, 28, 34, 52, 16), poly(4, 46, 20, 28), poly(52, 46, 36, 28),
      ring(28, 8, 6), poly(30, 5, 26, 6, 26, 8, 30, 9, 30, 11, 26, 11), poly(28, 3, 28, 13),
    ],
  },
  pamphlets: {
    w: 56, h: 56,
    strokes: [
      poly(8, 6, 34, 6, 46, 18, 46, 50, 8, 50, 8, 6),
      poly(34, 6, 34, 18, 46, 18),
      poly(14, 30, 40, 30),
      poly(17, 30, 17, 44), poly(37, 30, 37, 44),
      ring(25, 38, 4), poly(28, 40, 34, 42, 30, 44),
      poly(14, 14, 28, 14), poly(14, 20, 28, 20),
    ],
  },
  coffee: {
    w: 56, h: 56,
    strokes: [
      poly(14, 18, 36, 18, 38, 52, 12, 52, 14, 18),
      poly(18, 18, 22, 11, 28, 11, 32, 18),
      ring(25, 8, 3),
      poly(36, 24, 47, 26, 46, 40, 37, 42),
      poly(13, 30, 4, 20, 3, 24, 13, 38),
      poly(18, 44, 32, 44),
      poly(46, 14, 43, 9, 48, 4), poly(52, 16, 50, 11, 54, 6),
    ],
  },
  f104: {
    w: 144, h: 108,
    strokes: [
      // a needle with a cockpit, nose to the right
      poly(143, 54, 128, 51, 100, 49, 14, 49, 14, 59, 100, 59, 128, 57, 143, 54),
      ring(112, 54, 9, 3, 0, Math.PI * 2, 14),
      // half-moon intakes
      poly(94, 49, 90, 44, 72, 44, 68, 49),
      poly(94, 59, 90, 64, 72, 64, 68, 59),
      // wings, such as they are, with a tank on each tip
      poly(70, 44, 60, 19, 50, 19, 48, 49),
      poly(70, 64, 60, 89, 50, 89, 48, 59),
      ring(56, 15, 16, 3.5, 0, Math.PI * 2, 18),
      ring(56, 93, 16, 3.5, 0, Math.PI * 2, 18),
      // tailplane, high on the fin
      poly(30, 49, 20, 33, 13, 33, 16, 49),
      poly(30, 59, 20, 75, 13, 75, 16, 59),
      poly(38, 54, 9, 54),
      poly(14, 50, 7, 49, 7, 59, 14, 58),
    ],
    labels: [
      { text: 'MOSTLY ENGINE', x: 143, y: 12, anchor: 'right', to: [98, 50] },
      { text: 'WINGS: SOME', x: 143, y: 84, anchor: 'right', to: [62, 84] },
      { text: 'MACH 2', x: 72, y: 99, anchor: 'center', big: true },
    ],
  },
  // Two posts and a velvet rope.
  rope: {
    w: 56, h: 56,
    strokes: [
      poly(10, 16, 10, 50), poly(46, 16, 46, 50),
      poly(3, 50, 17, 50), poly(39, 50, 53, 50),
      ring(10, 13, 3), ring(46, 13, 3),
      ring(28, 17, 18, 12, 0, Math.PI, 18),
      ring(28, 21, 18, 12, 0, Math.PI, 18),
    ],
  },
  vega: {
    w: 144, h: 108,
    strokes: [
      // nose and warhead bay
      poly(143, 54, 128, 49, 112, 48, 112, 60, 128, 59, 143, 54),
      ring(120, 54, 4.5, 3.5, 0, Math.PI * 2, 12),
      poly(122, 49, 116, 43, 112, 48),
      poly(122, 59, 116, 65, 112, 60),
      // sustainer
      poly(112, 48, 20, 48, 20, 60, 112, 60),
      poly(20, 50, 12, 49, 12, 59, 20, 58),
      // long cruciform wings
      poly(96, 48, 62, 22, 52, 22, 46, 36),
      poly(96, 60, 62, 86, 52, 86, 46, 72),
      // strap-on boosters
      poly(74, 36, 18, 36, 18, 47, 74, 47, 84, 42, 74, 36),
      poly(74, 61, 18, 61, 18, 72, 74, 72, 84, 66, 74, 61),
      poly(56, 36, 56, 47), poly(56, 61, 56, 72),
      // nozzles
      poly(18, 38, 11, 36, 11, 47, 18, 45),
      poly(18, 63, 11, 61, 11, 72, 18, 70),
      // tail fins
      poly(32, 36, 19, 24, 13, 24, 16, 36),
      poly(32, 72, 19, 84, 13, 84, 16, 72),
    ],
    labels: [
      { text: 'NUCLEAR OPTION', x: 143, y: 10, anchor: 'right', to: [120, 51] },
      { text: '4 BOOSTERS', x: 1, y: 8, anchor: 'left', to: [34, 36] },
      { text: 'SUSTAINER', x: 120, y: 80, anchor: 'center', to: [96, 58] },
      { text: 'RANGE: VERY', x: 72, y: 99, anchor: 'center', big: true },
    ],
  },
  mig23: {
    w: 144, h: 108,
    strokes: [
      // fuselage, nose to the right
      poly(143, 54, 126, 50, 100, 47, 40, 46, 16, 48, 16, 60, 40, 62, 100, 61, 126, 58, 143, 54),
      ring(110, 54, 9, 3, 0, Math.PI * 2, 14),
      // box intakes and wing gloves
      poly(98, 47, 92, 42, 68, 42, 64, 46),
      poly(98, 61, 92, 66, 68, 66, 64, 62),
      poly(90, 42, 76, 34, 60, 34, 62, 42),
      poly(90, 66, 76, 74, 60, 74, 62, 66),
      // wings spread
      poly(76, 34, 62, 4, 54, 4, 60, 34),
      poly(76, 74, 62, 104, 54, 104, 60, 74),
      // wings swept, dashed
      ...dashed(74, 34, 32, 18), ...dashed(32, 18, 60, 36, 4),
      ...dashed(74, 74, 32, 90), ...dashed(32, 90, 60, 72, 4),
      // tailplanes, fin and nozzle
      poly(40, 46, 22, 26, 14, 26, 20, 47),
      poly(40, 62, 22, 82, 14, 82, 20, 61),
      poly(46, 54, 12, 54),
      poly(16, 50, 9, 49, 9, 59, 16, 58),
    ],
    labels: [
      { text: 'WINGS MOVE!', x: 143, y: 12, anchor: 'right', to: [60, 14] },
      { text: 'BIGGER RING', x: 143, y: 84, anchor: 'right', to: [46, 84] },
      { text: 'MACH 2.35', x: 72, y: 99, anchor: 'center', big: true },
    ],
  },
  // The big Soviet wall of aerials.
  duga: {
    w: 56, h: 56,
    strokes: [
      poly(6, 52, 6, 8), poly(20, 52, 20, 8), poly(36, 52, 36, 8), poly(50, 52, 50, 8),
      poly(6, 12, 50, 12), poly(6, 22, 50, 22), poly(6, 32, 50, 32),
      poly(6, 12, 20, 22, 36, 12, 50, 22), poly(2, 52, 54, 52),
      ring(48, 6, 6, 6, -1.4, 0.2, 8), ring(48, 6, 10, 10, -1.4, 0.2, 8),
    ],
  },
  markx: {
    w: 56, h: 56,
    strokes: [
      poly(4, 12, 40, 12, 40, 44, 4, 44, 4, 12),
      ring(15, 24, 6),
      poly(15, 24, 19, 20),
      poly(9, 36, 14, 36, 14, 32, 20, 32, 20, 36, 24, 36, 24, 32, 30, 32, 30, 36, 35, 36),
      poly(26, 20, 30, 25, 36, 17),
      poly(44, 18, 52, 38),
      poly(52, 18, 44, 38),
    ],
  },
  shrapnel: {
    w: 56, h: 56,
    strokes: [
      ring(28, 28, 7), poly(28, 18, 28, 4), poly(28, 38, 28, 52), poly(18, 28, 4, 28), poly(38, 28, 52, 28),
      poly(35, 21, 46, 10), poly(21, 35, 10, 46), poly(35, 35, 46, 46), poly(21, 21, 10, 10),
      ring(46, 10, 3), ring(10, 46, 3), ring(52, 28, 3),
    ],
  },
  // Hammer and sickle.
  brigade: {
    w: 56, h: 56,
    strokes: [
      ring(26, 26, 20, 20, -Math.PI * 0.48, Math.PI * 0.74, 26),
      ring(24, 24, 15, 15, -Math.PI * 0.4, Math.PI * 0.68, 22),
      poly(12, 40, 8, 48, 12, 52, 18, 44),
      poly(14, 14, 24, 4, 32, 12, 22, 22, 14, 14),
      poly(26, 18, 48, 44, 43, 49, 21, 23),
    ],
  },
  masks: {
    w: 56, h: 56,
    strokes: [
      ring(28, 22, 18, 18),
      ring(20, 18, 6), ring(36, 18, 6),
      ring(28, 36, 7), ring(28, 36, 3),
      poly(21, 38, 14, 44, 12, 54), poly(35, 38, 42, 44, 44, 54),
      poly(10, 22, 3, 18), poly(46, 22, 53, 18),
    ],
  },
  tea: {
    w: 56, h: 56,
    strokes: [
      poly(18, 20, 38, 20, 41, 34, 34, 44, 22, 44, 15, 34, 18, 20),
      poly(20, 20, 24, 13, 32, 13, 36, 20), poly(25, 13, 25, 7, 31, 7, 31, 13),
      poly(16, 24, 8, 24, 8, 32, 16, 34), poly(40, 24, 48, 24, 48, 32, 40, 34),
      poly(28, 34, 28, 40, 33, 40, 33, 43),
      poly(22, 44, 17, 52, 39, 52, 34, 44),
      poly(24, 5, 21, 2), poly(32, 5, 35, 1),
    ],
  },
  contract: {
    w: 56, h: 56,
    strokes: [
      poly(12, 52, 12, 18, 16, 6, 20, 18, 20, 52, 12, 52), poly(12, 40, 6, 52), poly(20, 40, 26, 52),
      poly(32, 52, 32, 18, 36, 6, 40, 18, 40, 52, 32, 52), poly(32, 40, 26, 52), poly(40, 40, 46, 52),
      poly(52, 12, 46, 14, 52, 18, 46, 22), poly(49, 9, 49, 25),
    ],
  },
  hangars: {
    w: 56, h: 56,
    strokes: [
      ring(28, 46, 24, 28, Math.PI, Math.PI * 2),
      poly(2, 46, 54, 46),
      poly(28, 24, 28, 44), poly(28, 30, 12, 44, 44, 44, 28, 30),
      poly(24, 44, 22, 46), poly(32, 44, 34, 46),
      poly(8, 8, 14, 8, 8, 14, 14, 14), poly(18, 2, 22, 2, 18, 6, 22, 6),
    ],
  },
  locker: {
    w: 56, h: 56,
    strokes: [
      ring(19, 14, 12, 4), poly(7, 14, 7, 48), poly(31, 14, 31, 48), ring(19, 48, 12, 4, 0, Math.PI, 12),
      poly(7, 24, 31, 24), poly(7, 38, 31, 38),
      poly(34, 32, 52, 32, 52, 48, 34, 48, 34, 32),
      ring(43, 32, 6, 9, Math.PI, Math.PI * 2, 12),
      ring(43, 39, 2), poly(43, 41, 43, 44),
    ],
  },
  phosphor: {
    w: 56, h: 56,
    strokes: [
      ring(28, 28, 26),
      ring(28, 28, 15),
      poly(28, 28, 46, 10),
      poly(12, 40, 14, 38, 16, 40, 14, 42, 12, 40),
      poly(20, 34, 23, 31, 26, 34, 23, 37, 20, 34),
      poly(31, 27, 35, 23, 39, 27, 35, 31, 31, 27),
      poly(39, 23, 48, 14),
    ],
  },
  observers: {
    w: 56, h: 56,
    strokes: [
      ring(16, 34, 12), ring(40, 34, 12),
      ring(16, 34, 6), ring(40, 34, 6),
      poly(8, 25, 14, 10, 22, 10, 24, 23),
      poly(48, 25, 42, 10, 34, 10, 32, 23),
      poly(23, 18, 33, 18), poly(26, 31, 30, 31),
    ],
  },
  spares: {
    w: 56, h: 56,
    strokes: [
      poly(18, 40, 18, 16, 22, 8, 28, 5, 34, 8, 38, 16, 38, 40, 18, 40),
      poly(16, 40, 40, 40, 40, 46, 16, 46, 16, 40),
      poly(21, 46, 21, 54), poly(28, 46, 28, 54), poly(35, 46, 35, 54),
      poly(23, 36, 23, 20, 33, 20, 33, 36),
      poly(23, 24, 26, 28, 30, 24, 33, 28),
      poly(44, 12, 52, 8), poly(45, 22, 54, 22), poly(12, 12, 4, 8),
    ],
  },
};

export const TRACE_SECONDS = 1.6;

// Trace the strokes like a vectorscope: a bright beam dot, fresh lines still hot.
// (x, y) is the top left of the box and k scales the drawing.
export function drawArt(id, x, y, age, k = 1) {
  const art = ART[id];
  if (!art) return;
  const segs = [];
  let total = 0;
  for (const s of art.strokes) {
    for (let i = 1; i < s.length; i++) {
      const a = [s[i - 1][0] * k, s[i - 1][1] * k];
      const b = [s[i][0] * k, s[i][1] * k];
      const len = Math.max(0.5, Math.hypot(b[0] - a[0], b[1] - a[1]));
      segs.push({ a, b, start: total, len });
      total += len;
    }
  }
  const head = Math.min(1, age / TRACE_SECONDS) * total;
  const perSec = total / TRACE_SECONDS;
  let beam = null;
  for (const s of segs) {
    if (s.start >= head) break;
    const frac = Math.min(1, (head - s.start) / s.len);
    const steps = Math.max(1, Math.ceil(s.len * 1.4));
    for (let n = 0; n <= steps * frac; n++) {
      const u = n / steps;
      const px = Math.round(x + s.a[0] + (s.b[0] - s.a[0]) * u);
      const py = Math.round(y + s.a[1] + (s.b[1] - s.a[1]) * u);
      // seconds since the beam passed this point
      const since = (age * perSec - (s.start + s.len * u)) / perSec;
      if (since < 0.22) {
        pset(px, py, BRIGHT);
        dset(px + 1, py, MID, 0.5);
        dset(px, py + 1, MID, 0.5);
      } else if (since < 0.6) {
        pset(px, py, bayer(px, py) < 0.75 ? BRIGHT : MID);
      } else {
        pset(px, py, bayer(px, py) < 0.5 ? BRIGHT : MID);
      }
    }
    if (frac < 1 && age < TRACE_SECONDS) {
      beam = [x + s.a[0] + (s.b[0] - s.a[0]) * frac, y + s.a[1] + (s.b[1] - s.a[1]) * frac];
    }
  }
  if (beam) {
    disc(beam[0], beam[1], 5, DIM, 0.6);
    disc(beam[0], beam[1], 2, BRIGHT);
  }
  // Labels pop in one after another once the trace is complete.
  if (art.labels && age > TRACE_SECONDS) {
    const shown = Math.floor((age - TRACE_SECONDS) / 0.14) + 1;
    art.labels.slice(0, shown).forEach((l) => {
      const w = textWidth(l.text);
      const ax = x + l.x * k;
      const lx = Math.round(l.anchor === 'right' ? ax - w : l.anchor === 'center' ? ax - w / 2 : ax);
      const ly = Math.round(y + l.y * k);
      if (l.to) {
        const tx = x + l.to[0] * k;
        const ty = y + l.to[1] * k;
        line(Math.max(lx, Math.min(lx + w, tx)), ty > ly ? ly + 9 : ly - 2, tx, ty, AMBER);
        disc(tx, ty, 1, AMBER);
      }
      rect(lx - 2, ly - 1, w + 4, 9, BG);
      drawText(l.text, lx, ly, AMBER);
    });
  }
}

// ---------------------------------------------------------------- pick screen

export const cardRects = (n) => {
  const w = 204;
  const gap = 8;
  const x0 = Math.round((W - (n * w + (n - 1) * gap)) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + gap), y: 46, w, h: 332 }));
};

export function drawPickScreen(pick, hover) {
  clear(CRIMSON);
  rect(0, 0, W, 40, FLAG);
  drawTextC(SIDE.text.pickTitle, W / 2, 8, CREAM, 2);
  drawTextC(SIDE.text.pickSub, W / 2, 29, AMBER);
  const rects = cardRects(pick.cards.length);
  pick.cards.forEach((u, i) => {
    const r = rects[i];
    const hot = hover === i;
    rect(r.x, r.y, r.w, r.h, CRIMSON);
    frame(r.x, r.y, r.w, r.h, hot ? AMBER : BRICK);
    if (hot) frame(r.x + 1, r.y + 1, r.w - 2, r.h - 2, AMBER);
    const title = wrap(u.name, 16);
    title.forEach((t, n) => drawTextC(t, r.x + r.w / 2, r.y + 8 + n * 18 + (title.length > 1 ? 0 : 8), AMBER, 2));

    // art window with a faint graticule: a little green tube in all that red
    const bx = r.x + 6;
    const by = r.y + 46;
    rect(bx, by, 192, 142, BG);
    frame(bx, by, 192, 142, DIM);
    for (let gx = bx + 24; gx < bx + 190; gx += 36) for (let gy = by + 3; gy < by + 140; gy += 5) pset(gx, gy, DIM);
    for (let gy = by + 18; gy < by + 140; gy += 36) for (let gx = bx + 3; gx < bx + 190; gx += 5) pset(gx, gy, DIM);
    if (u.big) drawArt(u.art, bx + 2, by + 2, pick.age, 1.3);
    else drawArt(u.art, bx + 40, by + 15, pick.age, 2);

    let y = r.y + 198;
    for (const l of wrap(u.effect, 31)) { drawTextC(l, r.x + r.w / 2, y, CREAM); y += 10; }
    y = r.y + 236;
    drawText('MEMO FROM ' + u.from + ':', r.x + 8, y, AMBER);
    y += 12;
    for (const l of wrap('"' + u.memo + '"', 31)) { drawText(l, r.x + 8, y, TAN); y += 10; }
    drawTextC(SIDE.text.pickCost + money(u.cost), r.x + r.w / 2, r.y + r.h - 14, TAN);
  });
  drawTextC('CLICK A CARD', W / 2, 387, AMBER);
}
