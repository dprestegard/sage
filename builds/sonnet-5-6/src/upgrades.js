// Upgrade pool, the between-nights pick screen, and the vectorscope card drawings.
// The traced card art is carried over from the sonnet-5-5 build.

import {
  W, H, BG, DIM, MID, BRIGHT, AMBER, clear, rect, frame, line, pset, dset, disc, ditherRect, bayer,
} from './render.js';
import { drawText, drawTextC, wrap, textWidth, money } from './font.js';

export const UPGRADES = [
  { id: 'hercules', name: 'NIKE HERCULES', big: true, minBreak: 2, weight: 2.5, cost: 28000000,
    effect: 'MISSILES BECOME NUCLEAR. EVERYTHING IN THE BLAST GOES.',
    memo: 'EVERYTHING IN THE CIRCLE, SON. EVERYTHING. ISN\'T IT BEAUTIFUL?', from: 'GEN. HARDWICK' },
  { id: 'f106', name: 'F-106 DELTA DART', big: true, minBreak: 2, weight: 2.5, cost: 21000000,
    effect: 'FAST JET. CATCHES HIGH FLYERS. STILL LOOKS FIRST.',
    memo: 'IT GOES VERY FAST AND IT IS ASSEMBLED IN MY DISTRICT.', from: 'REP. PORKWELL' },
  { id: 'shrapnel', name: 'SHRAPNEL SHELLS', cost: 1200000,
    effect: 'EXPLOSIONS REACH FARTHER. MUCH BIGGER CHAINS.',
    memo: 'WE FILLED THEM WITH SURPLUS PAPERCLIPS. THOUSANDS.', from: 'THE ARSENAL' },
  { id: 'earmark', name: 'PERMANENT EARMARK', cost: 66000000,
    effect: 'THE BIG RED BUTTON LOADS MUCH FASTER.',
    memo: 'IT IS IN THE BUDGET FOREVER NOW. LIKE A BARNACLE.', from: 'REP. PORKWELL' },
  { id: 'percolator', icon: 'coffee', name: 'INDUSTRIAL PERCOLATOR', cost: 380000,
    effect: 'COFFEE LASTS LONGER, AND ONE MORE CUP A NIGHT.',
    memo: 'F-FORTY CUPS, SIR. I CAN SEE THE ELECTRONS NOW.', from: 'SGT. PEMBERTON' },
  { id: 'dew', name: 'DEW LINE', cost: 9000000,
    effect: 'BOMBERS ARE SEEN FARTHER OUT. MORE TIME TO REACT.',
    memo: 'MEN IN PARKAS WILL TELL YOU EARLIER THAT WE ARE DOOMED.', from: 'ARCTIC COMMAND' },
  { id: 'markx', name: 'IFF MARK X', cost: 4000000,
    effect: 'IFF STAYS CLEAR EVEN WITH A MOTH IN THE WORKS.',
    memo: 'MARKS I THROUGH IX ARE NOT DISCUSSED.', from: 'THE CONTRACTOR' },
  { id: 'pamphlets', name: 'DUCK AND COVER', cost: 12000,
    effect: 'EACH CITY SURVIVES ONE EXTRA HIT.',
    memo: 'TESTED AGAINST A SMALL FIRECRACKER. RESULTS INCONCLUSIVE.', from: 'CIVIL DEFENSE' },
  { id: 'contract', name: 'MISSILE APPROPRIATION', cost: 33000000,
    effect: 'HOLD 2 MORE MISSILES AND RESTOCK 30% FASTER.',
    memo: 'I OPPOSED THIS UNTIL THEY MENTIONED THE SECOND FACTORY.', from: 'REP. PORKWELL' },
  { id: 'hangars', name: 'ALERT HANGARS', cost: 2200000,
    effect: 'INTERCEPTORS REARM TWICE AS FAST.',
    memo: 'PILOTS NOW SLEEP IN THE COCKPIT. MORALE IS A RUMOR.', from: 'GEN. HARDWICK' },
  { id: 'phosphor', name: 'LONG PHOSPHOR', cost: 90000,
    effect: 'LONGER TRAILS AND A HEADING LINE ON EVERY TRACK.',
    memo: 'DO NOT LICK THE SCOPE. THIS IS A DIFFERENT PHOSPHOR.', from: 'THE LAB' },
  { id: 'observers', name: 'GROUND OBSERVERS', cost: 4500,
    effect: 'ANYTHING NEAR A CITY IS IDENTIFIED FOR FREE.',
    memo: 'VOLUNTEERS WITH BINOCULARS. MOSTLY THEY WERE UP ANYWAY.', from: 'MRS. ABERNATHY' },
  { id: 'spares', name: 'CRATE OF SPARE TUBES', cost: 150000,
    effect: 'MACHINE TROUBLE COMES FAR LESS OFTEN.',
    memo: 'SOME OF THESE ARE EVEN THE CORRECT TUBE, SIR.', from: 'SGT. PEMBERTON' },
];

export const upgradeById = (id) => UPGRADES.find((u) => u.id === id);

// Three random cards from what is left. breakNight is the night just survived.
export function offerUpgrades(g, breakNight) {
  const pool = UPGRADES.filter((u) => !g.ups.has(u.id) && breakNight >= (u.minBreak || 1));
  const picks = [];
  // The big toys are never left to chance: Tuesday offers the Hercules, Wednesday the other.
  const sure = breakNight === 2 ? 'hercules' : breakNight >= 3 ? (g.ups.has('hercules') ? 'f106' : 'hercules') : null;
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
  if (id === 'pamphlets') for (const c of g.cities) if (c.alive) c.hp++;
  if (id === 'contract') {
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
  f106: {
    w: 144, h: 108,
    strokes: [
      // spine, long nose and canopy
      poly(143, 48, 128, 45, 108, 42, 100, 37, 90, 35, 82, 40, 66, 43, 52, 42, 24, 40, 14, 42),
      poly(100, 37, 94, 42, 82, 40),
      poly(94, 42, 90, 35),
      // area-ruled belly: the fuselage pinches where the wing is widest
      poly(143, 48, 124, 53, 100, 55, 84, 54, 70, 50, 58, 50, 44, 55, 24, 56, 14, 54),
      // intake
      poly(98, 45, 92, 45, 90, 52, 97, 53, 98, 45),
      // exhaust
      poly(14, 42, 8, 44, 8, 52, 14, 54, 14, 42),
      // clipped, swept tail fin
      poly(54, 42, 28, 12, 14, 12, 22, 40),
      poly(36, 22, 20, 22),
      // delta wing seen a little from below
      poly(100, 52, 20, 76, 18, 71, 34, 55),
      poly(20, 76, 46, 62, 100, 52),
      poly(30, 73, 40, 57),
      // pitot boom
      poly(143, 48, 144, 48),
      poly(136, 47, 144, 46),
    ],
    labels: [
      { text: 'AREA-RULED WAIST', x: 143, y: 13, anchor: 'right', to: [66, 46] },
      { text: 'DELTA WING', x: 90, y: 82, anchor: 'center', to: [56, 66] },
      { text: 'TOP SPEED MACH 2.3', x: 72, y: 99, anchor: 'center', big: true },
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
  clear(BG);
  ditherRect(0, 0, W, H, DIM, 0.07);
  rect(0, 0, W, 40, BG);
  drawTextC('EMERGENCY APPROPRIATIONS', W / 2, 8, AMBER, 2);
  drawTextC('CHOOSE ONE. THE OTHER TWO GO TO A GOLF COURSE.', W / 2, 30, MID);
  const rects = cardRects(pick.cards.length);
  pick.cards.forEach((u, i) => {
    const r = rects[i];
    const hot = hover === i;
    rect(r.x, r.y, r.w, r.h, BG);
    frame(r.x, r.y, r.w, r.h, hot ? AMBER : DIM);
    if (hot) frame(r.x + 1, r.y + 1, r.w - 2, r.h - 2, AMBER);
    const title = wrap(u.name, 16);
    title.forEach((t, n) => drawTextC(t, r.x + r.w / 2, r.y + 8 + n * 18 + (title.length > 1 ? 0 : 8), AMBER, 2));

    // art window with a faint graticule
    const bx = r.x + 6;
    const by = r.y + 46;
    frame(bx, by, 192, 142, DIM);
    for (let gx = bx + 24; gx < bx + 190; gx += 36) for (let gy = by + 3; gy < by + 140; gy += 5) pset(gx, gy, DIM);
    for (let gy = by + 18; gy < by + 140; gy += 36) for (let gx = bx + 3; gx < bx + 190; gx += 5) pset(gx, gy, DIM);
    if (u.big) drawArt(u.id, bx + 2, by + 2, pick.age, 1.3);
    else drawArt(u.icon || u.id, bx + 40, by + 15, pick.age, 2);

    let y = r.y + 198;
    for (const l of wrap(u.effect, 31)) { drawTextC(l, r.x + r.w / 2, y, BRIGHT); y += 10; }
    y = r.y + 236;
    drawText('MEMO FROM ' + u.from + ':', r.x + 8, y, AMBER);
    y += 12;
    for (const l of wrap('"' + u.memo + '"', 31)) { drawText(l, r.x + 8, y, MID); y += 10; }
    drawTextC('CONTRACT: ' + money(u.cost), r.x + r.w / 2, r.y + r.h - 14, MID);
  });
  drawTextC('CLICK A CARD', W / 2, 387, AMBER);
}
