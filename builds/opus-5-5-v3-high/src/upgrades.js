// Upgrade pool, the pick-1-of-3 screen, and the vectorscope card drawings traced live.

import { TUNE, TAU, shuffle } from './config.js';
import {
  W, H, BG, DIM, BRIGHT, AMBER, rect, frame, line, pset, disc, ditherRect, clear,
} from './render.js';
import { drawText, drawTextC, textWidth, wrap, CAST, drawPortrait } from './text.js';
import { addFighter } from './units.js';

// ---------------------------------------------------------------- the pool

export const UPGRADES = [
  {
    id: 'nike', name: 'NIKE HERCULES', minBreak: 3, weight: 2.2, big: true,
    effect: 'MISSILE SITES SWITCH TO NIKE HERCULES. MACH 3.65, LONGER REACH, CATCHES ANYTHING. W31 NUCLEAR BLAST KILLS EVERYTHING IN THE CIRCLE. EVERYTHING.',
    memo: ['general', 'FINALLY, A MISSILE WITH SOME CONVICTION. MIND THE AIRLINERS. OR DON\'T. I AM NOT YOUR MOTHER.'],
  },
  {
    id: 'f106', name: 'F-106 DELTA DART', minBreak: 3, weight: 2.2, big: true,
    effect: 'INTERCEPTORS BECOME F-106s. MUCH FASTER, CEILING 70,000 FT: CAN CATCH FAST HIGH BOMBERS. KEEPS VISUAL ID AND RECALL.',
    memo: ['contractor', 'THE ULTIMATE INTERCEPTOR. WE SAID THAT ABOUT THE LAST ONE TOO, BUT THIS TIME WE PRINTED IT IN BOLD.'],
  },
  {
    id: 'dew', name: 'DEW LINE', minBreak: 1, weight: 1,
    effect: 'DISTANT EARLY WARNING RADARS IN THE ARCTIC. BOMBERS ARE PICKED UP FARTHER OUT: ABOUT 8 S MORE BEFORE THEY REACH A CITY.',
    memo: ['senator', 'RADAR STATIONS IN THE ARCTIC. WHO VOTES THERE? POLAR BEARS? FINE. FINE.'],
  },
  {
    id: 'iffmk10', name: 'IFF MARK X', minBreak: 1, weight: 1,
    effect: 'NEW TRANSPONDER CODES. IFF STAYS HONEST EVEN WHEN THE CORE MEMORY IS CORRUPTED.',
    memo: ['tech', 'IT ASKS THE PLANE WHO IT IS, AND THEN, UH, IT BELIEVES IT. LIKE A GOOD FRIEND.'],
  },
  {
    id: 'crew2', name: 'SECOND REPAIR CREW', minBreak: 1, weight: 1,
    effect: 'A SECOND CREW REPORTS FOR DUTY. TWO REPAIRS CAN RUN AT ONCE.',
    memo: ['tech', 'THIS IS MY COUSIN DWAYNE. HE IS VERY GOOD WITH TUBES. HE IS NOT ALLOWED NEAR THE COFFEE.'],
  },
  {
    id: 'duck', name: 'DUCK AND COVER PAMPHLETS', minBreak: 1, weight: 1,
    effect: 'EVERY CITY SURVIVES ONE EXTRA HIT. (CITIES ALREADY LOST STAY LOST.)',
    memo: ['senator', 'TEN MILLION PAMPHLETS. STUDIES SHOW THEY ARE VERY EFFECTIVE AT BEING PAMPHLETS.'],
  },
  {
    id: 'relay', name: 'MICROWAVE RELAY LINKS', minBreak: 1, weight: 1,
    effect: 'RADAR SITES TALK BY MICROWAVE TOWER. MODEM LINKS FAIL HALF AS OFTEN AND REDIALING ALWAYS WORKS.',
    memo: ['contractor', 'NO MORE PARTY LINES. NO MORE MRS. OLSEN IN DULUTH READING HER RECIPES INTO OUR RADAR.'],
  },
  // Builder's own
  {
    id: 'texas', name: 'TEXAS TOWERS', minBreak: 1, weight: 1,
    effect: 'OFFSHORE RADAR PLATFORMS. UNIDENTIFIED TRACKS SHOW A DOTTED COURSE LINE 14 S AHEAD.',
    memo: ['general', 'A RADAR STATION ON STILTS IN THE ATLANTIC. WHAT COULD GO WRONG? DON\'T ANSWER THAT.'],
  },
  {
    id: 'observer', name: 'GROUND OBSERVER CORPS', minBreak: 1, weight: 1,
    effect: 'VOLUNTEERS WITH BINOCULARS ON EVERY ROOF. TRACKS NEAR A CITY ARE VISUALLY IDENTIFIED FOR FREE.',
    memo: ['general', 'MRS. EDNA KOWALSKI, 71, SPOTTED THREE BOMBERS AND A HAWK LAST WEEK. SHE GETS A MEDAL. THE HAWK GETS A WARNING.'],
  },
  {
    id: 'bonds', name: 'DEFENSE BOND DRIVE', minBreak: 1, weight: 1,
    effect: '+2 MISSILE STOCK, AND MISSILES RESTOCK 30% FASTER.',
    memo: ['senator', 'SCHOOLCHILDREN BOUGHT THESE MISSILES WITH THEIR LUNCH MONEY. DO NOT WASTE THEM ON GEESE.'],
  },
  {
    id: 'hangar', name: 'ALERT HANGARS', minBreak: 1, weight: 1,
    effect: 'ONE MORE INTERCEPTOR AT EACH BASE, AND REARMING TAKES HALF AS LONG.',
    memo: ['general', 'PILOTS NOW SLEEP IN THEIR COCKPITS. MORALE IS, I AM TOLD, A WORD.'],
  },
  {
    id: 'overtime', name: 'MANDATORY OVERTIME', minBreak: 1, weight: 1,
    effect: 'REPAIR CREWS WORK 40% FASTER. NOBODY ASKED THEM.',
    memo: ['tech', 'I HAVE NOT SEEN MY APARTMENT SINCE APRIL. I THINK MY PLANT IS DEAD. I THINK I AM A PLANT.'],
  },
  {
    id: 'hotline', name: 'MOSCOW HOTLINE', minBreak: 2, weight: 1,
    effect: 'ONCE PER LEVEL, PRESS H TO CALL THE PREMIER: ALL BOMBERS TURN BACK FOR 6 S. HE ALWAYS CALLS THEM ON AGAIN.',
    memo: ['general', 'A DIRECT LINE TO THE ENEMY. I ASKED FOR A DIRECT LINE TO A BOMB. CLOSE ENOUGH.'],
  },
];

export const byId = (id) => UPGRADES.find((u) => u.id === id);

// Draw 3 cards for the break after `levelDone`, without repeats or taken ones.
export function drawOffer(rng, taken, levelDone) {
  const pool = UPGRADES.filter((u) => !taken.includes(u.id) && levelDone >= u.minBreak);
  const out = [];
  const bag = pool.slice();
  while (out.length < 3 && bag.length) {
    const total = bag.reduce((s, u) => s + u.weight, 0);
    let r = rng.next() * total;
    let k = 0;
    for (; k < bag.length - 1; k++) { r -= bag[k].weight; if (r <= 0) break; }
    out.push(bag[k]);
    bag.splice(k, 1);
  }
  return shuffle(rng, out);
}

export function applyUpgrade(w, id) {
  const m = w.mods;
  switch (id) {
    case 'nike': w.missileType = 'nike'; break;
    case 'f106': w.fighterType = 'f106'; break;
    case 'dew': m.dew = true; break;
    case 'iffmk10': m.iffMk10 = true; break;
    case 'crew2': m.crews = 2; break;
    case 'duck': for (const c of w.cities) if (c.alive) c.hp += 1; m.duck = true; break;
    case 'relay': m.relay = true; break;
    case 'texas': m.texas = true; break;
    case 'observer': m.observer = true; break;
    case 'bonds': w.stockMax += 2; w.stock += 2; m.bonds = true; break;
    case 'hangar': for (const b of w.bases) addFighter(w, b); m.hangar = true; break;
    case 'overtime': m.overtime = true; break;
    case 'hotline': m.hotline = 1; m.hotlineOwned = true; break;
    default: break;
  }
  w.stats.upgrades.push(id);
}

// ---------------------------------------------------------------- vector art

// Each drawing: list of polylines in its own coordinates, plus labels shown after tracing.
const circle = (cx, cy, r, n = 14, a0 = 0, a1 = TAU) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};

const ART = {
  // Side view, nose to the right. 136 x 60.
  nike: {
    w: 136, h: 60,
    lines: [
      // booster: four-rocket cluster seen from the side (three tubes visible)
      [[4, 20], [50, 20], [50, 40], [4, 40], [4, 20]],
      [[4, 26.7], [50, 26.7]], [[4, 33.3], [50, 33.3]],
      [[4, 21], [1, 19], [1, 41], [4, 39]],
      // booster fins
      [[8, 20], [3, 7], [20, 7], [26, 20]],
      [[8, 40], [3, 53], [20, 53], [26, 40]],
      // interstage
      [[50, 23], [55, 26]], [[50, 37], [55, 34]],
      // sustainer body
      [[55, 26], [118, 26]], [[55, 34], [118, 34]], [[55, 26], [55, 34]],
      // sustainer fins
      [[58, 26], [66, 13], [78, 13], [80, 26]],
      [[58, 34], [66, 47], [78, 47], [80, 34]],
      // W31 warhead section
      [[95, 26], [95, 34]], [[107, 26], [107, 34]], [[98, 28], [104, 32]], [[98, 32], [104, 28]],
      // canards
      [[110, 26], [113, 21], [116, 26]], [[110, 34], [113, 39], [116, 34]],
      // nose cone
      [[118, 26], [134, 30], [118, 34]],
    ],
    labels: [
      { text: '4-ROCKET BOOSTER', x: 2, y: 0, to: [24, 20] },
      { text: 'SUSTAINER', x: 52, y: 54, to: [72, 34] },
      { text: 'W31', x: 92, y: 13, to: [101, 26] },
      { text: 'MACH 3.65', x: 82, y: 0, big: false, amber: true },
    ],
  },
  f106: {
    w: 136, h: 60,
    lines: [
      // area-ruled fuselage (pinched at the wing)
      [[134, 31], [120, 27], [104, 25], [86, 25], [70, 26], [56, 28], [44, 26], [24, 25], [8, 26], [8, 34],
        [24, 35], [44, 35], [56, 33], [70, 35], [86, 36], [104, 35], [120, 33], [134, 31]],
      // canopy
      [[104, 25], [99, 19], [88, 19], [84, 25]],
      // intake
      [[84, 28], [78, 30.5], [84, 33]],
      // the squared-off tail
      [[14, 25], [6, 5], [20, 5], [32, 25]],
      // delta wing, below the fuselage in light perspective
      [[76, 34], [18, 52], [14, 52], [14, 36]],
      [[60, 39], [22, 50]],
      // exhaust
      [[8, 27], [4, 28], [4, 32], [8, 33]],
    ],
    labels: [
      { text: 'AREA RULE', x: 40, y: 12, to: [56, 28] },
      { text: 'DELTA WING', x: 30, y: 54, to: [40, 44] },
      { text: 'MACH 2.3', x: 92, y: 4, amber: true },
    ],
  },
  // Small icons, 40 x 40.
  dew: { w: 40, h: 40, lines: [circle(20, 18, 9, 16, Math.PI, TAU), [[11, 18], [29, 18]], [[17, 18], [14, 34], [26, 34], [23, 18]], [[8, 34], [32, 34]], circle(20, 18, 14, 8, -2.4, -0.7), circle(20, 18, 18, 8, -2.4, -0.7)] },
  iffmk10: { w: 40, h: 40, lines: [[[6, 16], [34, 16], [34, 34], [6, 34], [6, 16]], [[12, 20], [20, 30]], [[20, 20], [12, 30]], [[24, 22], [30, 22]], [[24, 27], [30, 27]], [[28, 16], [28, 4]], circle(28, 4, 3, 6, Math.PI, TAU)] },
  crew2: { w: 40, h: 40, lines: [circle(12, 10, 4, 10), [[12, 14], [12, 26], [7, 36]], [[12, 26], [17, 36]], [[6, 18], [18, 18]], circle(28, 10, 4, 10), [[28, 14], [28, 26], [23, 36]], [[28, 26], [33, 36]], [[22, 18], [36, 14]], [[36, 14], [38, 10]], [[36, 14], [39, 16]]] },
  duck: { w: 40, h: 40, lines: [[[8, 4], [28, 4], [32, 8], [32, 36], [8, 36], [8, 4]], [[28, 4], [28, 8], [32, 8]], circle(18, 22, 7, 10, Math.PI, TAU), [[11, 22], [25, 22]], circle(26, 17, 2.5, 6), [[12, 12], [26, 12]], [[12, 30], [28, 30]]] },
  relay: { w: 40, h: 40, lines: [[[14, 38], [20, 8], [26, 38]], [[16, 28], [24, 28]], [[17, 20], [23, 20]], [[16, 28], [23, 20]], [[24, 28], [17, 20]], circle(20, 8, 4, 10), circle(30, 8, 6, 6, -0.9, 0.9), circle(30, 8, 10, 6, -0.9, 0.9)] },
  texas: { w: 40, h: 40, lines: [[[6, 22], [34, 22], [32, 18], [8, 18], [6, 22]], circle(20, 14, 5, 10, Math.PI, TAU), [[10, 22], [10, 34]], [[20, 22], [20, 34]], [[30, 22], [30, 34]], [[2, 32], [6, 30], [10, 32], [14, 30], [18, 32], [22, 30], [26, 32], [30, 30], [34, 32], [38, 30]]] },
  observer: { w: 40, h: 40, lines: [circle(12, 24, 7, 12), circle(28, 24, 7, 12), [[19, 22], [21, 22]], [[9, 17], [12, 8], [17, 8], [18, 18]], [[31, 17], [28, 8], [23, 8], [22, 18]]] },
  bonds: { w: 40, h: 40, lines: [[[4, 8], [36, 8], [36, 32], [4, 32], [4, 8]], [[7, 11], [33, 11], [33, 29], [7, 29], [7, 11]], [[23, 15], [17, 15], [16, 18], [24, 22], [23, 25], [16, 25]], [[20, 13], [20, 27]]] },
  hangar: { w: 40, h: 40, lines: [circle(20, 34, 16, 14, Math.PI, TAU), [[4, 34], [36, 34]], [[12, 28], [28, 28]], [[20, 24], [20, 32]], [[16, 28], [20, 22], [24, 28]]] },
  overtime: { w: 40, h: 40, lines: [circle(20, 20, 15, 18), [[20, 20], [20, 9]], [[20, 20], [28, 24]], [[20, 4], [20, 6]], [[36, 20], [34, 20]], [[20, 36], [20, 34]], [[4, 20], [6, 20]]] },
  hotline: { w: 40, h: 40, lines: [[[6, 14], [10, 8], [30, 8], [34, 14], [28, 18], [24, 14], [16, 14], [12, 18], [6, 14]], [[10, 22], [30, 22], [34, 36], [6, 36], [10, 22]], circle(20, 29, 4, 10)] },
};

// Total length and per-segment cumulative lengths, cached.
function prep(art) {
  if (art.segs) return art;
  const segs = [];
  let total = 0;
  for (const pl of art.lines) {
    for (let i = 0; i < pl.length - 1; i++) {
      const [x0, y0] = pl[i];
      const [x1, y1] = pl[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      segs.push({ x0, y0, x1, y1, len, start: total });
      total += len;
    }
    total += 6; // the beam blanks between strokes
  }
  art.segs = segs;
  art.total = total;
  return art;
}

// Trace `art` into a box. t is seconds since the card appeared. Returns true when done.
export function drawArt(id, bx, by, bw, bh, t, traceTime) {
  const art = prep(ART[id]);
  const scale = Math.min(bw / art.w, bh / art.h);
  const ox = bx + (bw - art.w * scale) / 2;
  const oy = by + (bh - art.h * scale) / 2;
  const P = (x, y) => [ox + x * scale, oy + y * scale];
  const s = art.total * Math.min(1, t / traceTime);
  let beam = null;
  for (const g of art.segs) {
    if (g.start >= s) break;
    const f = Math.min(1, (s - g.start) / g.len);
    const [ax, ay] = P(g.x0, g.y0);
    const [ex, ey] = P(g.x0 + (g.x1 - g.x0) * f, g.y0 + (g.y1 - g.y0) * f);
    const age = t - ((g.start + g.len * f) / art.total) * traceTime;
    if (age < 0.4 && t < traceTime + 0.4) {
      // Fresh phosphor: a dim halo around a bright core.
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(ax + dx, ay + dy, ex + dx, ey + dy, DIM);
    }
    line(ax, ay, ex, ey, BRIGHT);
    if (f < 1 || g.start + g.len >= s - 0.01) beam = [ex, ey];
  }
  const done = t >= traceTime;
  if (!done && beam) {
    disc(beam[0], beam[1], 2.2, DIM);
    rect(beam[0] - 1, beam[1] - 1, 3, 3, BRIGHT);
  }
  if (done && art.labels) {
    const k = Math.min(art.labels.length, Math.floor((t - traceTime) / 0.12) + 1);
    for (const l of art.labels.slice(0, k)) {
      const [lx, ly] = P(l.x, l.y);
      if (l.to) {
        const [tx, ty] = P(l.to[0], l.to[1]);
        const cx = lx + textWidth(l.text) / 2;
        const cy = ly < ty ? ly + 6 : ly - 1;
        line(cx, cy, tx, ty, DIM, 1);
      }
      drawText(l.text, Math.round(lx), Math.round(ly), AMBER);
    }
  }
  return done;
}

// ---------------------------------------------------------------- the pick screen

export function createPick(rng, w, levelDone) {
  const offer = drawOffer(rng, w.stats.upgrades, levelDone);
  return { offer, t: 0, levelDone, hover: -1, chosen: -1, chosenT: 0 };
}

const CARD = { y: 34, w: 150, h: 236, gap: 7 };
export const cardX = (i) => Math.round((W - (CARD.w * 3 + CARD.gap * 2)) / 2) + i * (CARD.w + CARD.gap);

export function cardAt(x, y) {
  for (let i = 0; i < 3; i++) {
    const cx = cardX(i);
    if (x >= cx && x < cx + CARD.w && y >= CARD.y && y < CARD.y + CARD.h) return i;
  }
  return -1;
}

export function drawPick(p, w, now) {
  clear(BG);
  ditherRect(0, 0, W, H, DIM, 0.06);
  rect(0, 0, W, 26, BG);
  drawTextC('LEVEL ' + p.levelDone + ' SURVIVED. REQUISITION FORM 22-J', W / 2, 5, AMBER, 2);
  drawTextC('CONGRESS HAS APPROVED ONE (1) ITEM. CHOOSE WISELY, OR AT LEAST QUICKLY.', W / 2, 18, DIM);
  p.offer.forEach((u, i) => {
    const x = cardX(i);
    const y = CARD.y;
    const hot = p.hover === i || p.chosen === i;
    const tIn = p.t - i * 0.15; // cards trace one after another, slightly staggered
    rect(x, y, CARD.w, CARD.h, BG);
    frame(x, y, CARD.w, CARD.h, hot ? AMBER : DIM);
    if (u.big) frame(x + 2, y + 2, CARD.w - 4, CARD.h - 4, hot ? AMBER : DIM);
    // header
    rect(x + 4, y + 4, CARD.w - 8, 11, hot ? AMBER : DIM);
    drawTextC((i + 1) + '  ' + u.name, x + CARD.w / 2, y + 7, BG);
    // vectorscope art panel
    const ay = y + 19;
    const ah = u.big ? 100 : 76;
    rect(x + 5, ay, CARD.w - 10, ah, BG);
    frame(x + 5, ay, CARD.w - 10, ah, DIM);
    // faint graticule like a scope face
    for (let gx = x + 5 + 14; gx < x + CARD.w - 5; gx += 14) for (let gy = ay + 2; gy < ay + ah; gy += 3) pset(gx, gy, DIM);
    if (tIn > 0) {
      if (u.big) drawArt(u.id, x + 8, ay + 4, CARD.w - 16, ah - 8, tIn, 1.7);
      else drawArt(u.id, x + CARD.w / 2 - 32, ay + 6, 64, ah - 12, tIn, 1.2);
    }
    // effect
    let ty = ay + ah + 6;
    for (const l of wrap(u.effect, 34)) { drawText(l, x + 6, ty, BRIGHT); ty += 7; }
    ty += 4;
    // memo, with a tiny portrait
    const [who, text] = u.memo;
    line(x + 6, ty - 3, x + CARD.w - 7, ty - 3, DIM, 1);
    drawPortrait(who, x + 6, ty + 1, 1);
    drawText('MEMO: ' + CAST[who].short, x + 24, ty + 2, AMBER);
    ty += 10;
    for (const l of wrap('"' + text + '"', 30)) {
      if (ty > y + CARD.h - 10) break;
      drawText(l, x + 24, ty, DIM);
      ty += 7;
    }
    if (p.chosen === i && Math.floor(now * 10) & 1) frame(x - 2, y - 2, CARD.w + 4, CARD.h + 4, AMBER);
  });
  drawTextC('PRESS 1, 2 OR 3, OR CLICK A CARD', W / 2, H - 22, AMBER);
  drawTextC('M: MUTE', W / 2, H - 12, DIM);
}

export { TUNE };
