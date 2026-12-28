// What the Soviet scope looks like: onion domes, a red star, the Bald Eagle,
// the Megamart, the Flying Pentagon, the American Dream, a bear, a cockroach
// and a refreshed mechanic.

import {
  rect, frame, line, arc, pset, disc, ellipse, sprite, star, W, H, BG, DIM, MID, BRIGHT, AMBER, RED,
  PINK, WHITE, DKRED, DKAMBER, BRICK, TAN, CREAM, CRIMSON, FLAG, OCHRE,
} from '../render.js';
import { drawText, drawTextC } from '../font.js';
import { fillPoly, turn, drawBomber, drawShield, headline, headlineC } from '../shapes.js';
import { SLOGANS } from '../story.js';

const TAU = Math.PI * 2;

// Home: the radar station in the middle of everything, under a red star.
function hq(x, y, now) {
  const a = now * 2;
  star(x, y, 5, RED);
  arc(x, y, 9, MID, a, a + 2.2);
  line(x, y, x + Math.cos(a + 1.1) * 9, y + Math.sin(a + 1.1) * 9, DIM);
}

// A tower with a star on it and two onion domes.
function city(x, y, c, dark) {
  rect(x - 7, y + 1, 15, 5, c);
  rect(x - 2, y - 3, 5, 4, c);
  rect(x - 1, y - 6, 3, 2, c);
  rect(x - 2, y - 5, 5, 1, c);
  line(x, y - 9, x, y - 7, c);
  pset(x - 1, y - 8, c);
  pset(x + 1, y - 8, c);
  for (const s of [-5, 5]) {
    rect(x + s - 1, y - 2, 3, 3, c);
    rect(x + s - 2, y - 1, 5, 1, c);
    pset(x + s, y - 3, c);
    pset(x + s, y - 4, c);
  }
  for (const dx of [-5, -2, 2, 5]) rect(x + dx, y + 3, 1, 2, dark);
}

function eagle(x, y, a, now) {
  const flap = Math.sin(now * 6) * 5;
  const s = Math.cos(a) < 0 ? -1 : 1;
  for (const w of [-1, 1]) {
    const wing = [[x + 3 * w, y - 2], [x + 25 * w, y - 9 - flap], [x + 20 * w, y - 2 - flap * 0.5],
      [x + 23 * w, y + 1 - flap * 0.4], [x + 16 * w, y + 3], [x + 19 * w, y + 6], [x + 4 * w, y + 6]];
    fillPoly(wing, BRICK);
    for (let i = 0; i < wing.length - 1; i++) line(wing[i][0], wing[i][1], wing[i + 1][0], wing[i + 1][1], TAN);
  }
  fillPoly([[x - 4, y + 9], [x + 4, y + 9], [x + 7, y + 17], [x - 7, y + 17]], WHITE);
  ellipse(x, y + 2, 6, 9, BRICK, true);
  ellipse(x, y + 2, 6, 9, TAN);
  disc(x + 3 * s, y - 9, 5, WHITE);
  pset(x + 4 * s, y - 10, BG);
  pset(x + 5 * s, y - 10, BG);
  fillPoly([[x + 7 * s, y - 10], [x + 14 * s, y - 8], [x + 9 * s, y - 4]], AMBER);
  line(x - 3, y + 11, x - 3, y + 14, AMBER);
  line(x + 3, y + 11, x + 3, y + 14, AMBER);
}

// The mothership, now a department store.
function megamart(x, y, now, shield) {
  ellipse(x, y + 5, 28, 11, PINK, true, 0.55);
  ellipse(x, y + 5, 28, 11, PINK);
  rect(x - 17, y - 14, 35, 14, BG);
  frame(x - 17, y - 14, 35, 14, WHITE);
  drawText('SALE', x - 11, y - 11, Math.floor(now * 3) & 1 ? AMBER : WHITE);
  for (let i = -17; i <= 12; i += 6) {
    rect(x + i, y, 3, 3, RED);
    rect(x + i + 3, y, 3, 3, WHITE);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + now * 1.4;
    if (Math.sin(a) > -0.2) disc(x + Math.cos(a) * 23, y + 6 + Math.sin(a) * 8, 1.5, (i + Math.floor(now * 6)) % 3 === 0 ? WHITE : AMBER);
  }
  if (shield) drawShield(x, y, 33, now);
  else disc(x, y + 8, 4 + Math.sin(now * 10), Math.floor(now * 8) & 1 ? WHITE : RED);
}

// Engines underneath, for anything that was not built to fly.
function thrust(x, y, now, seed = 0) {
  const len = 4 + ((Math.floor(now * 14) + seed) % 3) * 2;
  fillPoly([[x - 3, y], [x + 3, y], [x, y + len]], AMBER);
  line(x, y, x, y + Math.max(1, len - 3), WHITE);
}

// Five sides, a courtyard, and it should not be up here.
function pentagon(x, y, now, shield) {
  const ring = (r) => Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * TAU) / 5;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.78];
  });
  for (const dx of [-10, 0, 10]) thrust(x + dx, y + (dx ? 10 : 12), now, dx);
  const outer = ring(19);
  fillPoly(outer, DKRED);
  const mid = ring(13);
  const inner = ring(6);
  for (const pts of [outer, mid, inner]) {
    for (let i = 0; i < 5; i++) line(pts[i][0], pts[i][1], pts[(i + 1) % 5][0], pts[(i + 1) % 5][1], pts === outer ? RED : BRICK);
  }
  fillPoly(inner, BG);
  for (let i = 0; i < 5; i++) {
    line(inner[i][0], inner[i][1], outer[i][0], outer[i][1], BRICK);
    pset((outer[i][0] + mid[i][0]) / 2, (outer[i][1] + mid[i][1]) / 2, Math.floor(now * 5 + i) % 3 ? TAN : WHITE);
  }
  if (shield) drawShield(x, y, 25, now);
}

// Three bedrooms, two cars, one lawn. Airborne.
function house(x, y, now, shield) {
  const bob = Math.round(Math.sin(now * 2) * 2);
  y += bob;
  for (const dx of [-18, -2, 16]) thrust(x + dx, y + 16, now, dx);
  // the lawn it brought with it
  ellipse(x, y + 13, 30, 4, BRIGHT, true);
  for (let dx = -28; dx <= 28; dx += 4) rect(x + dx, y + 8, 1, 4, WHITE);
  rect(x - 28, y + 9, 57, 1, WHITE);
  // the house
  rect(x - 16, y - 4, 24, 16, TAN);
  fillPoly([[x - 19, y - 4], [x - 4, y - 17], [x + 11, y - 4]], RED);
  rect(x + 1, y - 17, 4, 7, BRICK);
  rect(x - 6, y + 3, 6, 9, BRICK);
  for (const dx of [-13, 2]) {
    rect(x + dx, y, 5, 5, Math.floor(now * 2 + dx) & 1 ? AMBER : WHITE);
    line(x + dx + 2, y, x + dx + 2, y + 4, BRICK);
  }
  // the two-car garage
  rect(x + 8, y + 1, 18, 11, TAN);
  rect(x + 7, y - 1, 20, 2, RED);
  rect(x + 10, y + 4, 6, 8, DKAMBER);
  rect(x + 18, y + 4, 6, 8, DKAMBER);
  if (shield) drawShield(x, y, 35, now);
}

// A station wagon with the good wood panelling.
function wagon(x, y, now) {
  rect(x - 6, y - 1, 13, 4, RED);
  rect(x - 4, y - 4, 8, 3, RED);
  rect(x - 3, y - 3, 3, 2, BRIGHT);
  rect(x + 1, y - 3, 2, 2, BRIGHT);
  rect(x - 5, y, 11, 1, DKAMBER);
  disc(x - 4, y + 3, 1.5, WHITE);
  disc(x + 4, y + 3, 1.5, WHITE);
  if (Math.floor(now * 10) & 1) pset(x - 8, y + 1, AMBER);
}

// A shopping cart.
function cart(x, y) {
  frame(x - 4, y - 3, 8, 6, PINK);
  line(x - 7, y - 5, x - 4, y - 3, PINK);
  pset(x - 3, y + 5, WHITE);
  pset(x + 2, y + 5, WHITE);
  line(x - 2, y - 2, x - 2, y + 1, PINK);
  line(x + 1, y - 2, x + 1, y + 1, PINK);
}

// A little escort jet, pointing the way the ring is turning.
function escort(x, y, a) {
  fillPoly(turn(x, y, a, [[6, 0], [-4, 4], [-2, 0], [-4, -4]]), RED);
  pset(x, y, WHITE);
}

const BEAR = [
  '....aaa........aaa....',
  '...aeeea......aeeea...',
  '...aeeaaaaaaaaaaeea...',
  '....aaaaaaaaaaaaaa....',
  '...aaaaaaaaaaaaaaaa...',
  '...aaa00aaaaaa00aaa...',
  '...aaa80aaaaaa80aaa...',
  '...aaaaaaeeeeaaaaaa...',
  '...aaaaaee00eeaaaaa...',
  '....aaaaee00eeaaaa....',
  '.....aaaee88eeaaa.....',
  '......aaaeeeeaaa......',
  '..dddddddddddddddddd..',
  '.aaaaaddddddddddaaaaa.',
  'aaaaaaaaaaaaaaaaaaaaaa',
  'aaaa.aaaaaaaaaaaa.aaaa',
  '.ee...aaaa..aaaa...ee.',
  '......eeee..eeee......',
];

// A capitalist cockroach, two frames of legs.
const ROACH = [
  ['...e.....e...', '....e...e....', 'e....eee....e', '.ee.eeeee.ee.', '...eeedeee...', 'eeeeedddeeeee', '...eeedeee...', '.ee.eeeee.ee.', 'e....eee....e'],
  ['....e...e....', '.....e.e.....', '.e...eee...e.', '..e.eeeee.e..', '.eeeeedeeeee.', '...eedddee...', '.eeeeedeeeee.', '..e.eeeee.e..', '.e...eee...e.'],
];

// The mechanic, refreshed.
const MECHANIC = [
  '....2222.....',
  '...222222....',
  '....eeee.....',
  '....0ee0.....',
  '....e55e...6.',
  '.....ee....6.',
  '...333333e666',
  '..33333333666',
  '..e.3333..666',
  '....3333.....',
  '...333333....',
  '...33..333...',
  '..222...222..',
];

// ---------------------------------------------------------------- the recruiting poster

let angles = null;

// The sun of socialism, rising behind whatever needs it.
function sunburst(cx, cy, spin, a, b) {
  if (!angles) {
    const map = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) map[y * W + x] = Math.atan2(y - cy, x - cx) / (Math.PI / 14);
    }
    angles = map;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) pset(x, y, Math.floor(angles[y * W + x] + 28 + spin) & 1 ? a : b);
  }
}

// Hammer and sickle, radius R.
export function drawEmblem(cx, cy, R, c) {
  for (let y = -Math.ceil(R); y <= Math.ceil(R); y++) {
    for (let x = -Math.ceil(R); x <= Math.ceil(R); x++) {
      if (Math.hypot(x, y) > R || Math.hypot(x + R * 0.17, y + R * 0.17) < R * 0.84) continue;
      const a = Math.atan2(y, x);
      if (a < -1.9 || a > 2.45) continue;
      pset(cx + x, cy + y, c);
    }
  }
  const p = (x, y) => [cx + x * R, cy + y * R];
  // sickle grip
  fillPoly([p(-0.72, 0.5), p(-0.58, 0.66), p(-0.9, 0.98), p(-1.04, 0.84)], c);
  // hammer: handle, then a head square across it
  fillPoly([p(-0.34, -0.18), p(-0.18, -0.34), p(0.74, 0.58), p(0.58, 0.74)], c);
  fillPoly([p(-0.72, -0.24), p(-0.3, -0.68), p(0.02, -0.6), p(-0.06, -0.5), p(-0.14, -0.5), p(-0.46, -0.04)], c);
}

function skylineWall(x, base, c) {
  // the wall, with swallow-tail battlements
  rect(x, base - 26, 244, 26, c);
  for (let i = 0; i < 244; i += 12) {
    rect(x + i, base - 33, 3, 7, c);
    rect(x + i + 5, base - 33, 3, 7, c);
  }
  // three towers with tents and stars
  for (const [tx, h, w] of [[14, 58, 26], [102, 82, 32], [206, 50, 24]]) {
    const mid = x + tx + w / 2;
    rect(x + tx, base - h, w, h, c);
    rect(x + tx - 3, base - h, w + 6, 4, c);
    fillPoly([[x + tx + 2, base - h], [x + tx + w - 2, base - h], [mid, base - h - 24]], c);
    line(mid, base - h - 28, mid, base - h - 23, c);
    star(mid, base - h - 33, 5, RED);
    for (let k = -1; k <= 1; k += 2) rect(mid + k * 5 - 1, base - h + 10, 3, 6, AMBER);
  }
  // onion domes
  for (const [dx, h, r] of [[62, 56, 11], [160, 48, 9], [182, 62, 12]]) {
    const mid = x + dx;
    rect(mid - r / 2, base - h, r, h, c);
    disc(mid, base - h - r * 0.7, r, c);
    fillPoly([[mid - r * 0.8, base - h - r * 1.1], [mid + r * 0.8, base - h - r * 1.1], [mid, base - h - r * 2.6]], c);
    for (let k = -r + 2; k < r - 1; k += 5) line(mid + k, base - h - r * 0.2, mid + k * 0.3, base - h - r * 1.7, AMBER);
    line(mid, base - h - r * 2.6 - 6, mid, base - h - r * 2.6, AMBER);
    line(mid - 2, base - h - r * 2.6 - 4, mid + 2, base - h - r * 2.6 - 4, AMBER);
  }
}

function migSilhouette(x, y, c) {
  fillPoly([[x + 14, y - 6], [x + 3, y - 1], [x + 1, y + 9], [x - 3, y + 9], [x - 2, y + 2], [x - 10, y + 6],
    [x - 14, y + 4], [x - 8, y], [x - 12, y - 6], [x - 8, y - 7], [x - 3, y - 2]], c);
}

function title(now) {
  sunburst(520, 84, now * 0.35, CRIMSON, BRICK);

  // jets climbing past the sun, with contrails
  const drift = (now * 22) % 150;
  [[392, 118, 0], [428, 136, 0.33], [356, 132, 0.66]].forEach(([x, y, off]) => {
    const u = (drift + off * 150) % 150;
    const px = x + u * 1.5;
    const py = y - u * 0.62;
    line(px - 12, py + 5, px - 90, py + 37, CREAM, 3);
    migSilhouette(px, py, CREAM);
  });

  // the emblem: a red star, gold-edged, carrying the tools of the workers
  star(526, 78, 66, AMBER);
  star(526, 79, 59, FLAG);
  drawEmblem(526, 86, 20, AMBER);

  headline('VOZDUKH', 26, 16, AMBER, 9);
  headline('THE FIVE-DAY PLAN', 28, 88, CREAM, 3);
  headline('MOSCOW AIR DEFENCE DISTRICT. 1972.', 28, 118, CREAM, 1);

  // the slogan banner
  const [ru, en] = SLOGANS[Math.floor(now / 5) % SLOGANS.length];
  rect(0, 134, W, 36, FLAG);
  rect(0, 134, W, 2, AMBER);
  rect(0, 168, W, 2, AMBER);
  headlineC(ru, W / 2, 139, CREAM, 2);
  drawTextC(en, W / 2, 158, AMBER);

  rect(20, 176, 344, 112, CRIMSON);
  frame(20, 176, 344, 112, OCHRE);
  const rows = [
    ['CLICK A BLIP', 'FIND OUT WHO IT IS'],
    ['RIGHT-CLICK IT', 'ROCKET, AT ONCE'],
    ['1  2  3', 'MIG-21 / MIG-25 / ROCKET AT IT'],
    ['C  V  X', 'TEA / PAPERS / BIG RED BUTTON'],
    ['Y  N', 'ANSWER THE TELEPHONE'],
    ['P  M', 'PAUSE / MUTE'],
  ];
  rows.forEach(([k, v], i) => {
    drawText(k, 30, 184 + i * 14, AMBER);
    drawText(v, 126, 184 + i * 14, CREAM);
  });
  drawText('ONE BLAST SETS OFF THE NEXT. SPARE AEROFLOT.', 30, 273, TAN);

  skylineWall(378, 290, BG);

  rect(0, 292, W, 108, CRIMSON);
  rect(0, 292, W, 1, AMBER);
}

// The top of the console.
function brand() {
  rect(404, 3, 106, 18, BG);    // a black data plate on the turquoise
  star(414, 12, 7, AMBER);
  drawText('VOZDUKH', 425, 5, AMBER, 2);
  return { x: 514, y: 9 };
}

export default {
  title,
  prompt: 'CLICK ONE TO REPORT FOR DUTY',
  motto: 'NOTHING IS SAVED. EVERYTHING IS RECORDED.',
  portraitDy: { bird: 2, crawler: 2 },
  brand,
  hq,
  city,
  mark: star,
  boss: {
    big: (x, y, a) => {
      drawBomber(x, y, a, RED, 1.15);
      star(x, y, 5, WHITE);
    },
    bird: eagle,
    command: (x, y, a, now, shield) => pentagon(x, y, now, shield),
    crawler: (x, y, a, now, shield) => house(x, y, now, shield),
    mother: (x, y, a, now, shield) => megamart(x, y, now, shield),
  },
  guard: { command: escort, crawler: (x, y, a, now) => wagon(x, y, now), mother: (x, y) => cart(x, y) },
  guardName: { command: 'ESCORT', crawler: 'WAGON', mother: 'CART', spinner: 'GUARD' },
  beast: BEAR,
  shoutWord: 'УРА!',
  shoutColor: RED,
  vermin: ROACH,
  sitter: MECHANIC,
};
