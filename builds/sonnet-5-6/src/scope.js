// The radar scope: sweep and phosphor, blips, bosses, the pop-up menu at the blip,
// edge alerts and light-gun hit testing.
// Colour rule: unknown blips are BRIGHT, real trouble RED, friends CYAN, visitors
// PINK, your own weapons AMBER. The furniture stays DIM and MID.
//
// The world is drawn first. A rolling picture then shifts those rows, and the
// text overlays go on top so they hold still.

import {
  fb, W, BG, DIM, MID, BRIGHT, AMBER, RED, CYAN, PINK, WHITE, DKRED, DKCYAN,
  rect, frame, line, arc, pset, dset, disc, ellipse, diamond, sprite, ditherRect, bayer,
} from './render.js';
import { drawText, drawTextC, drawTextR, textWidth } from './font.js';
import {
  SCOPE, AREA, TAU, TUNE, HQ, NIGHT_TUNE, shownPos, isVisible, bearing, dist, isAirborne,
  isHostile, isAlien, belief, fighterName, missileName, fighterOption, missileOption, fighterOn,
  missilesOn, readyFighters, selectedTrack, selectedFighter, trackById, clampToScope, beyondRim,
} from './units.js';
import { gagPos, ROLL_SPAN } from './gags.js';
import { bossCore } from './bosses.js';
import { NIGHTS, BOSSES } from './story.js';
import { drawScars, drawBooms, drawCallouts, drawCombo, drawFlash } from './fx.js';

const { cx, cy, r: R } = SCOPE;
const SWEEP_TAIL = 1.1;
const mod = (v, n) => ((v % n) + n) % n;

export const toScreenY = (g, y) => mod(y - g.roll, ROLL_SPAN);
export const toSceneY = (g, y) => mod(y + g.roll, ROLL_SPAN);

// ---------------------------------------------------------------- backdrop

// Pre-computed polar coordinates of every pixel inside the scope.
const polarPx = (() => {
  const idx = [];
  const ang = [];
  for (let y = AREA.y; y < AREA.h; y++) {
    for (let x = AREA.x; x < AREA.w; x++) {
      if (Math.hypot(x - cx, y - cy) <= R) {
        idx.push(y * W + x);
        let a = Math.atan2(y - cy, x - cx);
        if (a < 0) a += TAU;
        ang.push(a);
      }
    }
  }
  return { idx: Int32Array.from(idx), ang: Float32Array.from(ang) };
})();

function drawSweep(g) {
  const head = g.sweep;
  for (let i = 0; i < polarPx.idx.length; i++) {
    let behind = head - polarPx.ang[i];
    if (behind < 0) behind += TAU;
    if (behind >= SWEEP_TAIL) continue;
    const p = polarPx.idx[i];
    const level = (1 - behind / SWEEP_TAIL) ** 2 * 0.62;
    if (level > bayer(p % W, (p / W) | 0)) fb[p] = DIM;
  }
  line(cx, cy, cx + Math.cos(head) * (R - 1), cy + Math.sin(head) * (R - 1), MID);
}

function drawGraticule() {
  arc(cx, cy, R, MID);
  for (const r of [48, 96, 144]) arc(cx, cy, r, DIM, 0, TAU, 1);
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12;
    for (let r = 14; r < R - 7; r += 8) pset(cx + Math.cos(a) * r, cy + Math.sin(a) * r, DIM);
    line(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6), cx + Math.cos(a) * R, cy + Math.sin(a) * R, MID);
  }
}

function drawNoise(g) {
  let n = 22;
  if (g.gag && g.gag.type === 'tube') n = 180;
  if (g.blackout > 0) n = 900;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const r = Math.sqrt(Math.random()) * (R - 2);
    pset(cx + Math.cos(a) * r, cy + Math.sin(a) * r, DIM);
  }
}

// ---------------------------------------------------------------- ground

function drawSites(g, now) {
  for (const b of g.bases) {
    arc(b.x, b.y, 5, DIM);
    rect(b.x - 3, b.y, 7, 1, MID);
    rect(b.x, b.y - 3, 1, 7, MID);
  }
  for (const s of g.sites) {
    const c = g.missileStock ? MID : DIM;
    line(s.x, s.y - 5, s.x - 5, s.y + 4, c);
    line(s.x, s.y - 5, s.x + 5, s.y + 4, c);
    line(s.x - 5, s.y + 4, s.x + 5, s.y + 4, c);
    pset(s.x, s.y + 1, c);
  }
  // Home: the radar station in the middle of everything.
  const a = now * 2;
  disc(HQ.x, HQ.y, 2, MID);
  arc(HQ.x, HQ.y, 8, MID, a, a + 2.2);
  line(HQ.x, HQ.y, HQ.x + Math.cos(a + 1.1) * 8, HQ.y + Math.sin(a + 1.1) * 8, DIM);
  drawTextC(HQ.name, HQ.x, HQ.y + 11, g.boss && g.boss.id === 'mothership' && !g.boss.done ? AMBER : DIM);
}

function skyline(x, y, c, dark) {
  rect(x - 7, y - 1, 4, 7, c);
  rect(x - 2, y - 6, 5, 12, c);
  rect(x + 4, y - 3, 4, 9, c);
  pset(x, y - 8, c);
  for (const [dx, dy] of [[-6, 1], [-6, 3], [-1, -3], [1, -3], [-1, 0], [1, 0], [-1, 3], [1, 3], [5, -1], [5, 2]]) pset(x + dx, y + dy, dark);
}

function drawCities(g, threats, now) {
  const blink = (Math.floor(now * 6) & 1) === 0;
  g.cities.forEach((c, i) => {
    const th = threats.find((t) => t.city === i);
    if (!c.alive) {
      disc(c.x, c.y + 3, 7, DKRED, 0.6);
      line(c.x - 5, c.y - 4, c.x + 5, c.y + 6, RED);
      line(c.x - 5, c.y + 6, c.x + 5, c.y - 4, RED);
      drawTextC('ASH', c.x, c.y + 10, DKRED);
      return;
    }
    const col = th ? (th.critical && blink ? RED : AMBER) : MID;
    skyline(c.x, c.y, col, BG);
    for (let k = 1; k < c.hp; k++) arc(c.x, c.y, 11, DIM, 0, TAU, 2);
    if (th) {
      if (th.critical) {
        const col2 = blink ? RED : AMBER;
        arc(c.x, c.y, 13, col2);
        if (blink) arc(c.x, c.y, 17, col2);
      } else arc(c.x, c.y, 13, AMBER, 0, TAU, 3);
    }
    const label = th && th.critical ? c.name + ' ' + Math.ceil(th.eta) : c.name;
    drawTextC(label, c.x, c.y + (th ? 20 : 10), col === MID ? MID : col);
  });
}

// ---------------------------------------------------------------- shapes

// Fill a polygon given in screen coordinates.
function fillPoly(pts, c, level = 1) {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) {
        if (level >= 1) pset(x, y, c);
        else dset(x, y, c, level);
      }
    }
  }
}

// Local coordinates (x forward, y to the side) turned to a heading.
const turn = (x, y, a, pts) => {
  const u = Math.cos(a);
  const v = Math.sin(a);
  return pts.map(([px, py]) => [x + px * u - py * v, y + px * v + py * u]);
};

export function drawBomber(x, y, a, c, k = 1) {
  const shapes = [
    [[18, 0], [13, 3], [-13, 3], [-17, 0], [-13, -3], [13, -3]],
    [[5, 2], [-5, 20], [-11, 20], [-4, 2]],
    [[5, -2], [-5, -20], [-11, -20], [-4, -2]],
    [[-10, 2], [-16, 9], [-20, 9], [-15, 0]],
    [[-10, -2], [-16, -9], [-20, -9], [-15, 0]],
  ];
  for (const s of shapes) fillPoly(turn(x, y, a, s.map(([px, py]) => [px * k, py * k])), c);
  for (const side of [-1, 1]) {
    for (const d of [8, 14]) {
      const [p] = turn(x, y, a, [[(1 - d * 0.35) * k, side * d * k]]);
      disc(p[0], p[1], 1, BRIGHT);
    }
  }
  const [nose] = turn(x, y, a, [[13 * k, 0]]);
  disc(nose[0], nose[1], 1, WHITE);
}

export function drawHen(x, y, a, now) {
  const flap = Math.sin(now * 9) * 3;
  const facingLeft = Math.cos(a) < 0;
  const s = facingLeft ? -1 : 1;
  fillPoly([[x - 8 * s, y - 2], [x - 18 * s, y - 11], [x - 17 * s, y - 2], [x - 20 * s, y + 3], [x - 9 * s, y + 4]], BRIGHT);
  ellipse(x, y + 1, 12, 9, WHITE, true);
  disc(x + 10 * s, y - 8, 5, WHITE);
  for (let i = 0; i < 3; i++) disc(x + (7 + i * 3) * s, y - 14 - (i === 1 ? 1 : 0), 1.5, RED);
  fillPoly([[x + 14 * s, y - 9], [x + 20 * s, y - 7], [x + 14 * s, y - 5]], AMBER);
  pset(x + 11 * s, y - 9, BG);
  pset(x + 12 * s, y - 9, BG);
  ellipse(x - 2 * s, y + 1 + flap / 2, 6, 4 - Math.abs(flap) / 3, MID, true);
  line(x - 3, y + 10, x - 4, y + 13, AMBER);
  line(x + 3, y + 10, x + 4, y + 13, AMBER);
}

export function drawSpinner(x, y, now, shield) {
  const a = now * 3;
  for (let k = 0; k < 3; k++) {
    const b = a + (k * TAU) / 3;
    fillPoly([
      [x + Math.cos(b - 0.35) * 6, y + Math.sin(b - 0.35) * 6],
      [x + Math.cos(b + 0.25) * 15, y + Math.sin(b + 0.25) * 15],
      [x + Math.cos(b + 0.6) * 6, y + Math.sin(b + 0.6) * 6],
    ], PINK);
    disc(x + Math.cos(b + 0.25) * 14, y + Math.sin(b + 0.25) * 14, 1.5, WHITE);
  }
  disc(x, y, 8, PINK);
  disc(x, y, 4, BG);
  disc(x, y, 2, Math.floor(now * 8) & 1 ? WHITE : PINK);
  if (shield) {
    arc(x, y, 19, CYAN, now * 1.5, now * 1.5 + TAU, 4);
    arc(x, y, 20, DKCYAN, -now * 1.2, -now * 1.2 + TAU, 3);
  }
}

export function drawMothership(x, y, now, shield) {
  ellipse(x, y + 3, 28, 11, PINK, true, 0.55);
  ellipse(x, y + 3, 28, 11, PINK);
  ellipse(x, y - 4, 13, 9, BG, true);
  ellipse(x, y - 4, 13, 9, WHITE);
  disc(x - 4, y - 7, 1.5, WHITE);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + now * 1.4;
    const front = Math.sin(a) > -0.2;
    if (front) disc(x + Math.cos(a) * 23, y + 3 + Math.sin(a) * 8, 1.5, (i + Math.floor(now * 6)) % 3 === 0 ? WHITE : AMBER);
  }
  if (shield) {
    arc(x, y, 33, CYAN, now, now + TAU, 5);
    arc(x, y, 35, DKCYAN, -now * 0.8, -now * 0.8 + TAU, 3);
  } else {
    disc(x, y + 6, 5 + Math.sin(now * 10), Math.floor(now * 8) & 1 ? WHITE : RED);
  }
}

function drawSaucer(x, y, now, seed, legs, c = PINK) {
  ellipse(x, y + 1, 8, 3, c, true);
  ellipse(x, y - 2, 4, 3, c);
  pset(x - 1, y - 3, WHITE);
  const k = Math.floor(now * 7 + seed) % 3;
  pset(x - 4 + k * 4, y + 1, WHITE);
  if (legs) {
    line(x - 4, y + 4, x - 6, y + 7, c);
    line(x + 4, y + 4, x + 6, y + 7, c);
  }
}

function drawGoose(x, y, now, seed) {
  const f = Math.sin(now * 8 + seed) * 3;
  line(x, y, x - 7, y - f, CYAN);
  line(x, y, x + 7, y - f, CYAN);
  line(x, y + 1, x - 6, y - f + 1, CYAN);
  line(x, y + 1, x + 6, y - f + 1, CYAN);
  disc(x, y + 1, 2, CYAN);
}

// ---------------------------------------------------------------- tracks

export function drawBracket(x, y, h, c) {
  x = Math.round(x);
  y = Math.round(y);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      rect(x + sx * h - (sx > 0 ? 3 : 0), y + sy * h, 4, 1, c);
      rect(x + sx * h, y + sy * h - (sy > 0 ? 3 : 0), 1, 4, c);
    }
  }
}

const blipColor = (t) => {
  if (isAlien(t)) return PINK;
  const b = belief(t);
  return b === 'hostile' ? RED : b === 'friend' ? CYAN : BRIGHT;
};

function drawBossTrack(g, t, x, y, now) {
  const a = Math.atan2(t.vy, t.vx);
  if (t.boss === 'boris') drawBomber(x, y, a, RED);
  else if (t.boss === 'hen') drawHen(x, y, a, now);
  else if (t.boss === 'spinner') drawSpinner(x, y, now, t.shield);
  else drawMothership(x, y, now, t.shield);
}

function drawTrack(g, t, now) {
  const p = shownPos(t);
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  if (t.kind === 'boss') {
    drawBossTrack(g, t, x, y, now);
  } else if (t.kind === 'drone') {
    disc(x, y, 3, PINK);
    pset(x, y, WHITE);
    arc(x, y, 5, PINK, now * 5, now * 5 + 3.4);
  } else {
    const paint = t.paints[0];
    const age = t.live ? 0.4 : (g.time - paint.t) / g.sweepPeriod;
    const color = blipColor(t);

    // Fading trail of earlier paints.
    const long = g.ups.has('phosphor');
    const trail = long ? 5 : 3;
    for (let i = Math.min(trail, t.paints.length - 1); i >= 1; i--) {
      const q = t.paints[i];
      if (dist(q.x, q.y, x, y) < 4) continue;
      if (i === 1) diamond(q.x, q.y, 2, MID, 0.7);
      else if (i === 2) diamond(q.x, q.y, 2, DIM);
      else diamond(q.x, q.y, 1, DIM);
    }
    const v = Math.hypot(t.vx, t.vy) || 1;
    if (long) line(x + (t.vx / v) * 7, y + (t.vy / v) * 7, x + (t.vx / v) * 24, y + (t.vy / v) * 24, MID, 2);
    if (t.live) {
      for (let k = 1; k <= 3; k++) pset(x - (t.vx / v) * (6 + k * 4), y - (t.vy / v) * (6 + k * 4), MID);
    }

    if (age < 0.16) disc(x, y, 7, color === BRIGHT ? MID : color, 0.35);
    if (t.kind === 'saucer') drawSaucer(x, y, now, t.wob, false);
    else if (t.kind === 'hopper') drawSaucer(x, y, now, t.wob, true);
    else if (t.kind === 'egg') {
      ellipse(x, y, 3, 4, RED, true);
      ellipse(x, y, 1, 2, WHITE, true);
    } else if (t.kind === 'goose' && t.vis === 'GOOSE') drawGoose(x, y, now, t.wob);
    else if (t.kind === 'ghost' && t.vis === 'NOTHING') {
      arc(x, y, 4, DIM, 0, TAU, 2);
    } else {
      diamond(x, y, 4, color);
      if (color === RED) rect(x - 1, y - 1, 2, 2, WHITE);
      if (age > 0.72) {
        // the outer ring cools, never to nothing
        for (let dy = -4; dy <= 4; dy++) {
          const w = 4 - Math.abs(dy);
          for (const dx of w ? [-w, w] : [0]) {
            if (bayer(x + dx, y + dy) < Math.min(0.75, (age - 0.72) * 1.5)) pset(x + dx, y + dy, DIM);
          }
        }
      }
    }
    if (t.stun > 0 && (Math.floor(now * 10) & 1)) {
      line(x - 7, y - 7, x - 3, y - 3, CYAN);
      line(x + 7, y - 7, x + 3, y - 3, CYAN);
    }

    // What the player has learned about this track.
    const mx = x + 6;
    const my = y - 11;
    if (t.vis === 'BOMBER') {
      rect(mx - 1, my - 1, 9, 11, RED);
      drawText('H', mx + 1, my + 1, WHITE);
    } else if (t.vis === 'AIRLINER') drawText('OK', mx, my, CYAN);
    else if (t.vis === 'GOOSE') drawText('G', mx + 3, my, CYAN);
    else if (t.vis === 'NOTHING') drawText('0', mx, my, DIM);
    else if (!isAlien(t) && t.kind !== 'egg') {
      if (t.iff === 'NO REPLY') drawText('!', mx, my, RED);
      else if (t.iff === 'GARBLED') drawText('?', mx, my, AMBER);
      else if (t.iff === 'FRIEND') drawText('F', mx, my, CYAN);
    }
  }

  // Brackets show that a weapon is already on it.
  const h = t.kind === 'boss' ? t.size + 10 : 9;
  const m = missilesOn(g, t.id);
  if (m.length && (Math.floor(now * 8) & 1)) drawBracket(x, y, h + 1, AMBER);
  else if (m.length || fighterOn(g, t.id)) drawBracket(x, y, h, AMBER);
}

function drawOwnUnits(g, now) {
  for (const own of g.fighters) {
    if (!isAirborne(own)) continue;
    const f = { ...own, ...clampToScope(own.x, own.y) };
    if (f.targetId) {
      const t = trackById(g, f.targetId);
      if (t && isVisible(g, t)) {
        const p = shownPos(t);
        line(f.x, f.y, p.x, p.y, DIM, 3);
      }
    }
    const a = f.state === 'id' ? 0 : f.heading || 0;
    const shape = turn(f.x, f.y, a, [[7, 0], [-5, 5], [-2, 0], [-5, -5]]);
    fillPoly(shape, AMBER);
    if (f.state === 'strain') drawText('...', f.x + 6, f.y - 10, AMBER);
    if (f.state === 'id') arc(f.x + 5, f.y - 5, 12, AMBER, now * 4, now * 4 + TAU, 3);
  }
  for (const m of g.missiles) {
    const hot = m.soviet ? RED : AMBER;
    for (let i = 0; i < m.trail.length; i++) {
      const q = m.trail[i];
      const u = i / m.trail.length;
      dset(q.x, q.y, i > m.trail.length - 7 ? hot : MID, 0.35 + u * 0.65);
      if (m.herc && u > 0.5) dset(q.x + 1, q.y, hot, u - 0.3);
    }
    if (m.herc) {
      disc(m.x, m.y, 3, WHITE);
      arc(m.x, m.y, 5, AMBER, now * 9, now * 9 + TAU, 2);
    } else {
      rect(m.x - 1, m.y - 1, 3, 3, hot);
      if (m.soviet) {
        pset(m.x, m.y - 3, RED);
        pset(m.x, m.y + 3, RED);
        pset(m.x - 3, m.y, RED);
        pset(m.x + 3, m.y, RED);
      }
    }
  }
}

// ---------------------------------------------------------------- the big toys

const MOOSE = [
  '.a.a..............a.a.',
  '.a.a.a..........a.a.a.',
  '.aaaaaa........aaaaaa.',
  '..aaaaaa......aaaaaa..',
  '....aaaaa....aaaaa....',
  '.......aaa..aaa.......',
  '.....4...a44a...4.....',
  '.....44.444444.44.....',
  '......4444444444......',
  '......4444444444......',
  '......4484444844......',
  '......4444444444......',
  '.......44444444.......',
  '.......aaaaaaaa.......',
  '......aaaaaaaaaa......',
  '......aa0aaaa0aa......',
  '.......aaaaaaaa.......',
  '........aaaaaa........',
];

function drawMoose(g, now) {
  const m = g.moose;
  if (!m) return;
  const bob = Math.sin(now * 14) * 2;
  for (let k = 1; k <= 5; k++) {
    disc(m.x - Math.cos(m.a) * k * 15, m.y - Math.sin(m.a) * k * 15 + 8, 5 - k * 0.6, DKRED, 0.6);
  }
  arc(m.x, m.y + bob, 29, AMBER, now * 6, now * 6 + TAU, 4);
  sprite(MOOSE, Math.round(m.x - 22), Math.round(m.y - 19 + bob), 2);
}

function drawDegauss(g, now) {
  const d = g.degauss;
  if (!d) return;
  for (let k = 0; k < 3; k++) {
    const r = d.r - k * 13;
    if (r <= 4) continue;
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * TAU;
      const rr = r + Math.sin(a * 11 + now * 30 + k) * 4;
      if (rr < R) pset(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, k === 0 ? WHITE : CYAN);
    }
  }
}

function drawBlastMarks(g, now) {
  for (const b of g.blasts) {
    if (b.stray) continue;
    const r = 7 + Math.max(0, b.t) * 16;
    arc(b.x, b.y, r, AMBER, now * 5, now * 5 + TAU, 3);
    line(b.x - 4, b.y, b.x + 4, b.y, AMBER);
    line(b.x, b.y - 4, b.x, b.y + 4, AMBER);
  }
}

// ---------------------------------------------------------------- gags

const MOTH = [
  ['88....8....88', '8888..a..8888', '88888.a.88888', '.88888a88888.', '...888a888...', '..88..a..88..', '......a......'],
  ['.............', '..88..a..88..', '..888.a.888..', '...888a888...', '....88a88....', '.....8a8.....', '......a......'],
];

const ITEM_NAMES = { score: 'YOUR SCORE', toys: 'YOUR COFFEE', news: 'THE TELETYPE' };

function drawGagSprites(g, now) {
  const gag = g.gag;
  if (!gag || (gag.type !== 'moth' && gag.type !== 'abduct')) return;
  const p = gagPos(gag);
  if (gag.type === 'moth') {
    sprite(MOTH[Math.floor(now * 14) & 1], Math.round(p.x - 13), Math.round(p.y - 7), 2);
    if (Math.floor(now * 3) & 1) arc(p.x, p.y, 17, AMBER, 0, TAU, 3);
    return;
  }
  // A small saucer making off with a piece of the console.
  fillPoly([[p.x - 5, p.y + 5], [p.x + 5, p.y + 5], [p.x + 13, p.y + 24], [p.x - 13, p.y + 24]], PINK, 0.3);
  ellipse(p.x, p.y + 2, 15, 5, PINK, true);
  ellipse(p.x, p.y - 3, 8, 6, WHITE);
  for (let i = 0; i < 3; i++) pset(p.x - 8 + i * 8, p.y + 2, (i + Math.floor(now * 7)) % 3 === 0 ? BG : WHITE);
  const label = ITEM_NAMES[gag.item];
  const w = textWidth(label) + 6;
  const by = p.y + 22 + Math.sin(now * 5) * 2;
  rect(p.x - w / 2, by, w, 11, BG);
  frame(p.x - w / 2, by, w, 11, AMBER);
  drawTextC(label, p.x, by + 2, AMBER);
}

// Shift the finished picture: the vertical hold has let go.
const scratch = new Uint8Array(400 * 400);

function applyRoll(g) {
  const off = Math.round(g.roll) % ROLL_SPAN;
  if (!g.gag || g.gag.type !== 'roll') return;
  for (let y = 0; y < 400; y++) scratch.set(fb.subarray(y * W, y * W + 400), y * 400);
  for (let y = 0; y < 400; y++) {
    const from = mod(y + off, 400);
    fb.set(scratch.subarray(from * 400, from * 400 + 400), y * W);
  }
  // the seam between one frame and the next
  const seam = mod(-off, 400);
  for (let k = -7; k <= 7; k++) {
    const y = mod(seam + k, 400);
    ditherRect(0, y, 400, 1, BG, 0.95 - Math.abs(k) * 0.08);
    for (let i = 0; i < 14; i++) pset(Math.random() * 400, y, Math.abs(k) < 3 ? MID : DIM);
  }
}

// ---------------------------------------------------------------- pop-up

const POP_W = 122;
const HEAD_H = 10;
const ROW_H = 15;

function trackHeader(g, t) {
  const lines = [];
  const status = t.kind === 'boss' ? BOSSES[t.boss].name
    : t.kind === 'egg' ? 'EGG'
      : t.kind === 'drone' ? 'GUARD'
        : t.vis ? 'SEEN: ' + t.vis
          : t.iff ? t.iff : isAlien(t) ? 'BEEP' : 'IFF...';
  lines.push({ text: t.kind === 'boss' ? status : t.num + ' ' + status, color: BRIGHT });
  if (t.kind !== 'boss') lines.push({ text: t.knots + 'KT ' + t.alt + 'K FT', color: MID });

  if (t.shield) lines.push({ text: 'SHIELDED', color: CYAN });
  else if (t.kind === 'boss') lines.push({ text: 'HITS LEFT: ' + t.hp, color: AMBER });
  else if (t.kind === 'egg') lines.push({ text: 'MISSILES ONLY', color: RED });
  else if (isAlien(t)) lines.push({ text: 'NOT FROM HERE', color: PINK });
  else if (t.vis === 'BOMBER') lines.push({ text: 'CONFIRMED HOSTILE', color: RED });
  else if (t.vis === 'AIRLINER') lines.push({ text: 'CIVILIAN. HOLD!', color: CYAN });
  else if (t.vis === 'GOOSE') lines.push({ text: 'A GOOSE. HOLD!', color: CYAN });
  else if (t.vis === 'NOTHING') lines.push({ text: 'CHAFF. NOTHING.', color: MID });
  else if (t.iff === 'NO REPLY') lines.push({ text: 'LIKELY HOSTILE', color: RED });
  else if (t.iff === 'GARBLED') lines.push({ text: 'DOUBTFUL: LOOK', color: AMBER });
  else if (t.iff === 'FRIEND') lines.push({ text: 'SQUAWKS FRIEND', color: CYAN });
  if (t.kind === 'fast') lines.push({ text: 'FAST AND HIGH', color: AMBER });
  if (beyondRim(t)) lines.push({ text: 'FAR OUT (DEW)', color: AMBER });
  return lines;
}

function trackRows(g, t) {
  const f = fighterOption(g, t);
  const fWhy = { SENT: 'SENT', NONE: 'NONE', FAST: 'NO', SHIELD: 'NO' };
  const m = missileOption(g, t);
  const mWhy = { SENT: 'SENT', EMPTY: 'EMPTY', RANGE: 'FAR', SHIELD: 'NO' };
  const rows = [
    {
      action: 'fighter', key: '1', label: fighterName(g),
      info: f.ok ? (f.retask ? 'TURN' : 'X' + readyFighters(g)) : fWhy[f.reason],
      enabled: f.ok,
    },
    {
      action: 'missile', key: '2', label: missileName(g),
      info: m.ok ? 'X' + g.missileStock : mWhy[m.reason],
      enabled: m.ok,
    },
  ];
  if (fighterOn(g, t.id)) rows.push({ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true });
  return rows;
}

// Friends the player knows about that a nuclear warhead on this track would take too.
export function knownFriendsInBlast(g, t) {
  const p = shownPos(t);
  const r = TUNE.herculesRadius;
  let n = g.fighters.filter((f) => isAirborne(f) && dist(f.x, f.y, p.x, p.y) <= r).length;
  for (const o of g.tracks) {
    if (!isVisible(g, o) || belief(o) !== 'friend') continue;
    const q = shownPos(o);
    if (dist(q.x, q.y, p.x, p.y) <= r) n++;
  }
  return n;
}

// Place a box beside the blip: never over it, always inside the scope area.
function placeBox(g, px, py, w, h, gap) {
  const options = [
    [px + gap, py - 18], [px - gap - w, py - 18],
    [px - w / 2, py + gap], [px - w / 2, py - gap - h],
    [px + gap, py + gap], [px - gap - w, py - gap - h],
  ];
  let best = null;
  options.forEach(([ox, oy], pref) => {
    const x = Math.round(Math.max(AREA.x + 2, Math.min(AREA.w - w - 2, ox)));
    const y = Math.round(Math.max(AREA.y + 2, Math.min(AREA.h - h - 2, oy)));
    let cost = pref;
    if (px > x - 9 && px < x + w + 9 && py > y - 9 && py < y + h + 9) cost += 10000;
    for (const t of g.tracks) {
      if (!isVisible(g, t)) continue;
      const q = shownPos(t);
      const qy = toScreenY(g, q.y);
      if (q.x > x - 6 && q.x < x + w + 6 && qy > y - 6 && qy < y + h + 6) cost += isHostile(t) ? 20 : 9;
    }
    // Hiding a city is worse than hiding open sky: it may be the one under attack.
    for (const c of g.cities) {
      if (c.alive && c.x > x - 8 && c.x < x + w + 8 && c.y > y - 8 && c.y < y + h + 8) cost += 26;
    }
    if (!best || cost < best.cost) best = { x, y, w, h, cost };
  });
  return best;
}

// The tag and menu for the current selection, or null. Used for drawing and clicks.
export function layoutPopup(g) {
  let head;
  let rows;
  let foot = [];
  let anchor;
  let gap = 14;
  const t = selectedTrack(g);
  const f = selectedFighter(g);
  if (t) {
    if (!t.paints.length || g.blackout > 0) return null;
    anchor = shownPos(t);
    gap = 14 + t.size;
    head = trackHeader(g, t);
    if (!isVisible(g, t)) head.push({ text: 'SIGNAL LOST', color: AMBER });
    rows = trackRows(g, t);
    if (g.ups.has('hercules')) {
      const n = knownFriendsInBlast(g, t);
      if (n) foot.push({ text: '! ' + n + (n > 1 ? ' FRIENDS' : ' FRIEND') + ' IN BLAST', color: AMBER });
    }
  } else if (f) {
    anchor = clampToScope(f.x, f.y);
    const target = f.targetId ? trackById(g, f.targetId) : null;
    head = [
      { text: f.callsign + ' ' + fighterName(g), color: BRIGHT },
      { text: target ? 'CHASING ' + target.num : 'HEADING HOME', color: MID },
    ];
    rows = target ? [{ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true }] : [];
    foot = [{ text: 'CLICK A TRACK TO', color: AMBER }, { text: 'SEND HIM THERE', color: AMBER }];
  } else return null;

  const w = POP_W;
  const h = 4 + head.length * HEAD_H + rows.length * ROW_H + foot.length * HEAD_H + 2;
  const px = Math.round(anchor.x);
  const py = Math.round(toScreenY(g, anchor.y));
  const box = placeBox(g, px, py, w, h, gap);
  let y = box.y + 4 + head.length * HEAD_H;
  for (const row of rows) {
    row.x = box.x + 3;
    row.y = y;
    row.w = w - 6;
    row.h = ROW_H - 2;
    y += ROW_H;
  }
  return {
    ...box, head, rows, foot, footY: y + 1, anchor: { x: px, y: py },
    close: { x: box.x + w - 12, y: box.y + 2, w: 10, h: 10 },
  };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

function drawPopup(pop, mouse) {
  rect(pop.x, pop.y, pop.w, pop.h, BG);
  frame(pop.x, pop.y, pop.w, pop.h, AMBER);
  pop.head.forEach((l, i) => drawText(l.text, pop.x + 4, pop.y + 4 + i * HEAD_H, l.color));
  rect(pop.close.x, pop.close.y, pop.close.w, pop.close.h, BG);
  drawText('X', pop.close.x + 3, pop.close.y + 2, inside(pop.close, mouse.x, mouse.y) ? WHITE : MID);
  for (const row of pop.rows) {
    const hot = row.enabled && inside(row, mouse.x, mouse.y);
    if (hot) rect(row.x, row.y, row.w, row.h, AMBER);
    else frame(row.x, row.y, row.w, row.h, row.enabled ? AMBER : DIM);
    const ink = hot ? BG : row.enabled ? BRIGHT : MID;
    drawText(row.key, row.x + 4, row.y + 3, hot ? BG : row.enabled ? AMBER : DIM);
    drawText(row.label, row.x + 14, row.y + 3, ink);
    if (row.info) drawTextR(row.info, row.x + row.w - 4, row.y + 3, ink);
  }
  pop.foot.forEach((l, i) => drawText(l.text, pop.x + 4, pop.footY + i * HEAD_H, l.color));
}

// ---------------------------------------------------------------- overlays

function drawCorners(g, now) {
  const night = NIGHTS[g.night - 1];
  drawText(night.day, 4, 4, AMBER);
  if (g.phase === 'wave' || g.phase === 'calm') {
    const u = Math.min(1, g.nightTime / NIGHT_TUNE[g.night - 1].wave);
    frame(4, 14, 62, 6, DIM);
    rect(5, 15, 60 * u, 4, u > 0.9 && (Math.floor(now * 4) & 1) ? RED : MID);
    drawText('NIGHT ' + g.night + '/5', 4, 23, MID);
  } else {
    drawText(g.phase === 'boss' ? 'BOSS!' : 'MOP UP', 4, 14, g.phase === 'boss' ? RED : AMBER);
    drawText('NIGHT ' + g.night + '/5', 4, 23, MID);
  }

  drawTextR('CITIES LOST', 396, 4, MID);
  const limit = g.diff.limit;
  const lost = g.cities.filter((c) => !c.alive).length;
  for (let i = 0; i < limit; i++) {
    const x = 396 - (limit - i) * 11;
    if (i < lost) {
      rect(x, 14, 9, 9, RED);
      line(x + 2, 16, x + 6, 20, BG);
      line(x + 6, 16, x + 2, 20, BG);
    } else frame(x, 14, 9, 9, MID);
  }

  let y = 388;
  if (g.coffee > 0) {
    drawText('COFFEE ' + Math.ceil(g.coffee) + 'S', 4, y, AMBER);
    y -= 11;
  }
  if (g.triple > 0) drawText('X3 NEXT ' + g.triple, 4, y, AMBER);
  if (g.coffee > 0) arc(cx, cy, R - 2, AMBER, -now * 0.4, -now * 0.4 + TAU, 3);
}

function drawRimAlerts(g, threats, now) {
  const fast = (Math.floor(now * 8) & 1) === 0;
  const seen = new Set();
  for (const th of threats) {
    if (!th.critical || seen.has(th.track.id)) continue;
    seen.add(th.track.id);
    if (!fast) continue;
    const p = shownPos(th.track);
    const a = Math.atan2(p.y - cy, p.x - cx);
    for (let r = R - 2; r <= R + 5; r++) arc(cx, cy, r, RED, a - 0.14, a + 0.14);
    const tip = R - 14;
    const tx = cx + Math.cos(a) * tip;
    const ty = cy + Math.sin(a) * tip;
    line(tx, ty, cx + Math.cos(a - 0.05) * (R - 3), cy + Math.sin(a - 0.05) * (R - 3), RED);
    line(tx, ty, cx + Math.cos(a + 0.05) * (R - 3), cy + Math.sin(a + 0.05) * (R - 3), RED);
  }
}

function drawBossBar(g, now) {
  const b = g.boss;
  if (!b || b.done || g.phase !== 'boss') return;
  const name = BOSSES[b.id].name;
  let text = '';
  let have = 0;
  let max = 0;
  let color = RED;
  if (b.id === 'geese') {
    have = g.tracks.filter((t) => t.boss === 'geese' && t.kind === 'bomber').length;
    max = 5;
    text = name + ': ' + have + ' BOMBERS';
  } else {
    const core = bossCore(g);
    if (!core) return;
    if (core.shield) {
      have = g.tracks.filter((t) => t.kind === 'drone').length;
      max = b.drones.length;
      color = CYAN;
      text = name + ': ' + have + ' GUARDS';
    } else {
      have = core.hp;
      max = core.maxHp;
      text = name;
    }
  }
  const w = 150;
  const x = cx - w / 2;
  rect(x - 3, 15, w + 6, 19, BG);
  drawTextC(text, cx, 17, color);
  const seg = w / max;
  for (let i = 0; i < max; i++) {
    if (i < have) rect(x + i * seg, 27, Math.max(1, seg - 1), 5, color);
    else frame(x + i * seg, 27, Math.max(2, seg - 1), 5, DIM);
  }
}

function drawBanner(g, ui, now) {
  const blink = (Math.floor(now * 4) & 1) === 0;
  let text = '';
  let color = AMBER;
  let urgent = false;
  const crit = ui.threats.find((t) => t.critical);
  if (crit) {
    const name = crit.city === -2 ? HQ.name : g.cities[crit.city].name;
    text = name + ' UNDER ATTACK ' + Math.ceil(crit.eta) + 'S';
    urgent = true;
    color = RED;
  } else if (ui.banner && now < ui.banner.until) {
    text = ui.banner.text;
    color = ui.banner.color || AMBER;
  } else if (g.blackout > 0) {
    text = 'DEGAUSSING. PLEASE HOLD.';
    color = CYAN;
  }
  if (!text) return;
  const w = textWidth(text);
  rect(cx - w / 2 - 4, 2, w + 8, 11, urgent && blink ? color : BG);
  drawTextC(text, cx, 4, urgent && blink ? BG : color);
}

function drawHint(g, ui) {
  if (!ui.hint) return;
  // The coaching hint gives way when a threat is arriving along the bottom edge.
  const fromBelow = ui.threats.some((t) => t.critical
    && Math.abs(bearing(shownPos(t.track).x, shownPos(t.track).y) - Math.PI / 2) < 0.65);
  if (fromBelow) return;
  const w = textWidth(ui.hint);
  rect(cx - w / 2 - 4, 385, w + 8, 12, BG);
  frame(cx - w / 2 - 4, 385, w + 8, 12, DIM);
  drawTextC(ui.hint, cx, 388, AMBER);
}

// ---------------------------------------------------------------- frame

export function drawScope(g, ui) {
  const now = ui.now;
  const dark = g.blackout > 0;
  rect(AREA.x, AREA.y, AREA.w, AREA.h, BG);
  drawGraticule();
  drawScars(ui.fx);
  drawSweep(g);
  drawNoise(g);

  const sel = selectedTrack(g);
  if (sel && missileOption(g, sel).reason === 'RANGE') {
    for (const s of g.sites) arc(s.x, s.y, TUNE.missileRange, MID, 0, TAU, 4);
  }

  drawSites(g, now);
  drawCities(g, ui.threats, now);

  if (!dark) {
    drawOwnUnits(g, now);
    // Bosses go under the small fry so nothing hides beneath one.
    for (const t of g.tracks) if (t.kind === 'boss' && isVisible(g, t)) drawTrack(g, t, now);
    for (const t of g.tracks) if (t.kind !== 'boss' && isVisible(g, t)) drawTrack(g, t, now);
  }

  drawBlastMarks(g, now);
  drawBooms(ui.fx);
  drawMoose(g, now);
  drawDegauss(g, now);

  if (ui.pingAt && now - ui.pingAt < 0.9) {
    const u = (now - ui.pingAt) / 0.9;
    arc(cx, cy, R * u, CYAN);
    arc(cx, cy, Math.max(0, R * u - 3), DKCYAN);
  }

  if (ui.hover && ui.hover.type === 'track' && !dark) {
    const t = trackById(g, ui.hover.id);
    if (t) {
      const p = shownPos(t);
      arc(p.x, p.y, 11 + t.size, MID);
    }
  }
  if (sel && sel.paints.length && !dark) {
    const p = shownPos(sel);
    drawBracket(p.x, p.y, 13 + sel.size, AMBER);
    if (g.ups.has('hercules')) arc(p.x, p.y, TUNE.herculesRadius, AMBER, now % TAU, (now % TAU) + TAU, 3);
  }
  const sf = selectedFighter(g);
  if (sf) {
    const p = clampToScope(sf.x, sf.y);
    drawBracket(p.x, p.y, 12, AMBER);
  }

  applyRoll(g);
  // Under the text, so a big bang never hides what you need to read.
  drawFlash(ui.fx);

  if (!dark) drawGagSprites(g, now);

  // The visitors have been watching your light gun.
  if (ui.mimic) {
    const { x, y } = ui.mimic;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      for (let k = 3; k <= 7; k++) pset(x + dx * k, y + dy * k, PINK);
    }
    arc(x, y, 9, PINK, 0, TAU, 3);
  }

  drawCorners(g, now);
  drawBanner(g, ui, now);
  drawBossBar(g, now);
  drawHint(g, ui);
  drawRimAlerts(g, ui.threats, now);
  const mapY = (y) => toScreenY(g, y);
  drawCombo(ui.fx, mapY);
  drawCallouts(ui.fx, mapY);
  const pop = layoutPopup(g);
  if (pop) drawPopup(pop, ui.mouse);
}

// The light gun's crosshair.
export function drawCursor(x, y, color = AMBER) {
  x = Math.round(x);
  y = Math.round(y);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    for (let k = 3; k <= 7; k++) pset(x + dx * k, y + dy * k, color);
    pset(x + dx * 3 + dy, y + dy * 3 + dx, BG);
  }
  pset(x, y, color);
}

// ---------------------------------------------------------------- light gun

export function hitTest(g, x, y) {
  const pop = layoutPopup(g);
  if (pop) {
    if (inside(pop.close, x, y)) return { type: 'close' };
    for (const row of pop.rows) if (inside(row, x, y)) return { type: 'menu', action: row.action };
    if (inside(pop, x, y)) return { type: 'popup' };
  }
  if (g.blackout > 0) return null;
  const gag = g.gag;
  if (gag && (gag.type === 'moth' || gag.type === 'abduct')) {
    const p = gagPos(gag);
    if (gag.type === 'moth' && dist(p.x, p.y, x, y) <= 17) return { type: 'gag' };
    if (gag.type === 'abduct' && (dist(p.x, p.y, x, y) <= 19 || (Math.abs(x - p.x) <= 40 && y > p.y + 18 && y < p.y + 36))) {
      return { type: 'gag' };
    }
  }
  const sy = toSceneY(g, y);
  let best = null;
  let bd = 13;
  for (const t of g.tracks) {
    if (!isVisible(g, t)) continue;
    const p = shownPos(t);
    const d = Math.max(0, dist(p.x, p.y, x, sy) - t.size * 0.8);
    if (d < bd) { bd = d; best = { type: 'track', id: t.id }; }
  }
  for (const f of g.fighters) {
    if (!isAirborne(f)) continue;
    const p = clampToScope(f.x, f.y);
    const d = dist(p.x, p.y, x, sy);
    if (d < bd - 2) { bd = d; best = { type: 'fighter', id: f.id }; }
  }
  return best;
}

// Tab: start with the most urgent track, then walk clockwise around the scope.
export function nextTrack(g, threats, dir = 1) {
  const list = g.tracks.filter((t) => isVisible(g, t));
  if (!list.length) return null;
  const cur = selectedTrack(g);
  if (!cur) {
    const urgent = threats.find((th) => !fighterOn(g, th.track.id) && !missilesOn(g, th.track.id).length);
    if (urgent) return urgent.track;
    if (threats.length) return threats[0].track;
  }
  const byBearing = [...list].sort((a, b) => bearing(a.x, a.y) - bearing(b.x, b.y));
  if (!cur) return byBearing[0];
  let i = byBearing.findIndex((t) => t.id === cur.id);
  if (i < 0) return byBearing[0];
  i = (i + dir + byBearing.length) % byBearing.length;
  return byBearing[i];
}
