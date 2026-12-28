// What the American scope looks like: office towers, Mother Hen, the
// mothership, the Flying Kremlin, the Workers' Paradise, a moose, a moth and a
// congressman who will not get out of the jet.

import {
  rect, frame, line, arc, pset, disc, ellipse, diamond, clear, W, BG, DIM, MID, BRIGHT, AMBER, RED,
  CYAN, PINK, WHITE, DKRED, DKAMBER,
} from '../render.js';
import { drawText, drawTextC } from '../font.js';
import { SLOGANS } from '../story.js';
import { fillPoly, turn, drawBomber, drawShield } from '../shapes.js';

const TAU = Math.PI * 2;

// Home: the radar station in the middle of everything.
function hq(x, y, now) {
  const a = now * 2;
  disc(x, y, 2, MID);
  arc(x, y, 8, MID, a, a + 2.2);
  line(x, y, x + Math.cos(a + 1.1) * 8, y + Math.sin(a + 1.1) * 8, DIM);
}

// Three office towers with the lights on.
function city(x, y, c, dark) {
  rect(x - 7, y - 1, 4, 7, c);
  rect(x - 2, y - 6, 5, 12, c);
  rect(x + 4, y - 3, 4, 9, c);
  pset(x, y - 8, c);
  for (const [dx, dy] of [[-6, 1], [-6, 3], [-1, -3], [1, -3], [-1, 0], [1, 0], [-1, 3], [1, 3], [5, -1], [5, 2]]) pset(x + dx, y + dy, dark);
}

function hen(x, y, a, now) {
  const flap = Math.sin(now * 9) * 3;
  const s = Math.cos(a) < 0 ? -1 : 1;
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

function mothership(x, y, now, shield) {
  ellipse(x, y + 3, 28, 11, PINK, true, 0.55);
  ellipse(x, y + 3, 28, 11, PINK);
  ellipse(x, y - 4, 13, 9, BG, true);
  ellipse(x, y - 4, 13, 9, WHITE);
  disc(x - 4, y - 7, 1.5, WHITE);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + now * 1.4;
    if (Math.sin(a) > -0.2) disc(x + Math.cos(a) * 23, y + 3 + Math.sin(a) * 8, 1.5, (i + Math.floor(now * 6)) % 3 === 0 ? WHITE : AMBER);
  }
  if (shield) drawShield(x, y, 33, now);
  else disc(x, y + 6, 5 + Math.sin(now * 10), Math.floor(now * 8) & 1 ? WHITE : RED);
}

// Engines underneath, for anything that was not built to fly.
function thrust(x, y, now, seed = 0) {
  const len = 4 + ((Math.floor(now * 14) + seed) % 3) * 2;
  fillPoly([[x - 3, y], [x + 3, y], [x, y + len]], AMBER);
  line(x, y, x, y + Math.max(1, len - 3), WHITE);
}

// An onion dome on a drum, with a spike.
function onion(x, y, r, a, b) {
  rect(x - r + 1, y, r * 2 - 1, 4, RED);
  fillPoly([[x - r, y], [x - r - 1, y - r * 0.7], [x - r * 0.4, y - r * 1.4], [x, y - r * 2.2], [x + r * 0.4, y - r * 1.4], [x + r + 1, y - r * 0.7], [x + r, y]], a);
  line(x - r * 0.6, y - 1, x, y - r * 1.8, b);
  line(x + r * 0.6, y - 1, x, y - r * 1.8, b);
  line(x, y - r * 2.2, x, y - r * 2.2 - 3, AMBER);
}

// The whole Kremlin, pulled up by the roots.
function kremlin(x, y, now, shield) {
  y += Math.round(Math.sin(now * 2) * 2);
  for (const dx of [-14, 0, 14]) thrust(x + dx, y + 14, now, dx);
  // the wall, with its swallowtail battlements
  rect(x - 22, y + 3, 45, 11, RED);
  for (let dx = -22; dx <= 20; dx += 6) rect(x + dx, y, 3, 3, RED);
  for (let dx = -18; dx <= 18; dx += 7) rect(x + dx, y + 7, 2, 4, DKRED);
  onion(x - 14, y - 2, 5, WHITE, CYAN);
  onion(x + 14, y - 2, 5, AMBER, RED);
  // the tall tower and its star
  rect(x - 4, y - 14, 9, 17, RED);
  disc(x, y - 8, 2, WHITE);
  onion(x, y - 17, 4, AMBER, WHITE);
  disc(x, y - 30, 2, Math.floor(now * 4) & 1 ? RED : WHITE);
  if (shield) drawShield(x, y - 6, 28, now);
}

// Nine floors, one window each family, no elevator. Airborne.
function block(x, y, now, shield) {
  y += Math.round(Math.sin(now * 1.6) * 2);
  for (const dx of [-12, 0, 12]) thrust(x + dx, y + 21, now, dx);
  rect(x - 17, y - 20, 35, 41, DIM);
  frame(x - 17, y - 20, 35, 41, BRIGHT);
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      const lit = (row * 7 + col * 3 + Math.floor(now * 0.8)) % 5;
      rect(x - 14 + col * 6, y - 17 + row * 5, 4, 3, lit === 0 ? AMBER : lit === 1 ? WHITE : BG);
    }
  }
  // the door, the aerial and somebody's washing
  rect(x - 2, y + 16, 5, 5, BG);
  line(x + 6, y - 20, x + 6, y - 27, BRIGHT);
  line(x + 2, y - 26, x + 10, y - 26, BRIGHT);
  line(x - 17, y - 3, x - 29, y - 1, MID);
  rect(x - 22, y - 2, 3, 4, CYAN);
  rect(x - 27, y - 1, 3, 3, WHITE);
  if (shield) drawShield(x, y, 35, now);
}

// A collective-farm tractor, somehow keeping up.
function tractor(x, y, now) {
  rect(x - 4, y - 2, 9, 4, RED);
  rect(x - 4, y - 6, 4, 4, RED);
  rect(x - 3, y - 5, 2, 2, BRIGHT);
  line(x + 3, y - 2, x + 3, y - 5, MID);
  disc(x - 3, y + 3, 3, WHITE);
  disc(x - 3, y + 3, 1, BG);
  disc(x + 5, y + 4, 1.5, WHITE);
  if (Math.floor(now * 6) & 1) pset(x + 3, y - 7, DIM);
}

// The mothership's little friends.
function orb(x, y, now) {
  disc(x, y, 3, PINK);
  pset(x, y, WHITE);
  arc(x, y, 5, PINK, now * 5, now * 5 + 3.4);
}

function escort(x, y, a) {
  fillPoly(turn(x, y, a, [[6, 0], [-4, 4], [-2, 0], [-4, -4]]), RED);
  pset(x, y, WHITE);
}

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

// A moth, two frames of wings.
const MOTH = [
  ['.............', '88....8....88', '8888..a..8888', '88888.a.88888', '.88888a88888.', '...888a888...', '..88..a..88..', '......a......', '.............'],
  ['.............', '.............', '..88..a..88..', '..888.a.888..', '...888a888...', '....88a88....', '.....8a8.....', '......a......', '.............'],
];

// Representative Porkwell, with cigar, comfortably installed.
const CONGRESSMAN = [
  '....8888.....',
  '...888888....',
  '..88888888...',
  '....4444.....',
  '....0440.....',
  '....444444...',
  '....4554..9..',
  '.....44......',
  '..222828222..',
  '.22228882222.',
  '.42222822224.',
  '..222222222..',
  '..22.....22..',
];

// ---------------------------------------------------------------- the front desk

function title(now) {
  clear(BG);
  // a lazy scope behind the logo
  const cx = 512;
  const cy = 94;
  for (const r of [28, 56, 84]) arc(cx, cy, r, DIM, 0, TAU, r === 84 ? 0 : 2);
  const a = now * 1.6;
  for (let k = 0; k < 40; k++) {
    const b = a - k * 0.028;
    line(cx, cy, cx + Math.cos(b) * 83, cy + Math.sin(b) * 83, k < 2 ? MID : DIM, k < 2 ? 0 : 1 + (k >> 2));
  }
  diamond(cx - 34, cy - 26, 4, BRIGHT);
  diamond(cx + 44, cy + 20, 4, RED);
  diamond(cx + 6, cy + 52, 4, CYAN);
  const t = now * 0.4;
  const sx = cx + Math.cos(t) * 52;
  const sy = cy + Math.sin(t * 1.7) * 36;
  disc(sx, sy, 5, PINK);
  line(sx - 10, sy + 1, sx + 10, sy + 1, PINK);
  mothership(cx + Math.sin(now * 0.3) * 24, 212 + Math.sin(now * 1.1) * 3, now, false);

  // the logo, printed in scan lines
  drawText('SAGE', 26, 24, AMBER, 14);
  for (let y = 24; y < 122; y += 14) rect(26, y + 12, 360, 2, BG);
  drawText('ONE BAD WEEK', 28, 130, BRIGHT, 4);
  drawText('DETROIT AIR DEFENSE SECTOR, 1958. FIVE NIGHTS. ONE CHAIR.', 29, 163, MID);
  const [shout, small] = SLOGANS[Math.floor(now / 5) % SLOGANS.length];
  drawText(shout + '  ' + small, 29, 177, AMBER);

  frame(28, 194, 392, 92, DIM);
  const rows = [
    ['CLICK A BLIP', 'FIND OUT WHO IT IS'],
    ['RIGHT-CLICK IT', 'MISSILE, AT ONCE'],
    ['1  2  3', 'F-102 / F-106 / MISSILE AT IT'],
    ['C  V  X', 'COFFEE / PING / BIG RED BUTTON'],
    ['Y  N', 'ANSWER THE PHONE'],
    ['P  M', 'PAUSE / MUTE'],
  ];
  rows.forEach(([k, v], i) => {
    drawText(k, 38, 202 + i * 13, BRIGHT);
    drawText(v, 136, 202 + i * 13, MID);
  });
  drawText('BLOW ONE UP NEXT TO ANOTHER', 436, 244, AMBER);
  drawText('AND WATCH THEM BOTH GO.', 436, 256, AMBER);
  drawText('SHOOT AIRLINERS NEVER.', 436, 274, MID);
}

// The top of the console.
function brand() {
  drawText('SAGE', 408, 5, AMBER, 2);
  drawText('AN/FSQ-7', 462, 5, MID);
  return { x: 462, y: 14 };
}

export default {
  title,
  prompt: 'CLICK ONE TO START MONDAY',
  motto: 'NOTHING IS SAVED. NO ACTUAL CITIES WERE CONSULTED.',
  portraitDy: { command: 8, crawler: 0 },
  brand,
  hq,
  city,
  mark: diamond,
  boss: {
    big: (x, y, a) => drawBomber(x, y, a, RED, 1.15),
    bird: hen,
    command: (x, y, a, now, shield) => kremlin(x, y, now, shield),
    crawler: (x, y, a, now, shield) => block(x, y, now, shield),
    mother: (x, y, a, now, shield) => mothership(x, y, now, shield),
  },
  guard: { command: escort, crawler: (x, y, a, now) => tractor(x, y, now), mother: (x, y, a, now) => orb(x, y, now) },
  guardName: { command: 'ESCORT', crawler: 'TRACTOR', mother: 'GUARD', spinner: 'GUARD' },
  beast: MOOSE,
  shoutWord: null,
  shoutColor: CYAN,
  vermin: MOTH,
  sitter: CONGRESSMAN,
};
