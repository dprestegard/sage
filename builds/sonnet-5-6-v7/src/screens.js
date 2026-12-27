// Everything that is not the scope: the recruiting poster (title), the card that
// opens each night, pop-up memos and Pravda, the choices between nights, pause
// and the endings.

import {
  W, H, BG, DIM, MID, AMBER, RED, CYAN, WHITE, CRIMSON, FLAG, TAN, CREAM, BRICK, OCHRE,
  clear, rect, frame, line, pset, disc, diamond, star, shade,
} from './render.js';
import { drawText, drawTextC, drawTextR, wrap, textWidth, money, clock } from './font.js';
import { drawPortrait, CAST } from './portraits.js';
import { NIGHTS, DECISIONS, ENDINGS, SLOGANS, endingFor } from './story.js';
import { DIFFS, citiesDown } from './units.js';
import { drawBomber, drawEagle, drawSpinner, drawMegamart, fillPoly } from './scope.js';

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
export const rectAt = (rects, x, y) => rects.findIndex((r) => inside(r, x, y));

function button(r, hot, color = AMBER) {
  if (hot) {
    rect(r.x, r.y, r.w, r.h, color);
    frame(r.x + 2, r.y + 2, r.w - 4, r.h - 4, CRIMSON);
  } else {
    rect(r.x, r.y, r.w, r.h, CRIMSON);
    frame(r.x, r.y, r.w, r.h, color);
    frame(r.x + 2, r.y + 2, r.w - 4, r.h - 4, BRICK);
  }
}

// Big letters with a hard black drop shadow.
function headline(text, x, y, c, scale) {
  const d = Math.max(1, Math.round(scale / 3));
  drawText(text, x + d, y + d, BG, scale);
  drawText(text, x, y, c, scale);
}

const headlineC = (text, cx, y, c, scale) =>
  headline(text, cx - textWidth(text, scale) / 2, y, c, scale);

// ---------------------------------------------------------------- posters

let angles = null;

// The sun of socialism, rising behind whatever needs it.
function sunburst(cx, cy, turn, a, b) {
  if (!angles || angles.cx !== cx || angles.cy !== cy) {
    const map = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) map[y * W + x] = Math.atan2(y - cy, x - cx) / (Math.PI / 14);
    }
    angles = { cx, cy, map };
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) pset(x, y, Math.floor(angles.map[y * W + x] + 28 + turn) & 1 ? a : b);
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

function kremlin(x, base, c) {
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

// ---------------------------------------------------------------- front desk

export const titleButtons = DIFFS.map((d, i) => ({ x: 28 + i * 198, y: 296, w: 188, h: 58 }));

export function drawTitle(now, mouse) {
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

  kremlin(378, 290, BG);

  rect(0, 292, W, 108, CRIMSON);
  rect(0, 292, W, 1, AMBER);
  titleButtons.forEach((r, i) => {
    const d = DIFFS[i];
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 2 ? RED : AMBER);
    drawTextC(d.name, r.x + r.w / 2, r.y + 8, hot ? CRIMSON : i === 2 ? RED : AMBER, textWidth(d.name, 2) > r.w - 12 ? 1 : 2);
    wrap(d.blurb, 29).forEach((l, n) => drawTextC(l, r.x + r.w / 2, r.y + 31 + n * 10, hot ? CRIMSON : CREAM));
  });
  if (Math.floor(now * 2) & 1) drawTextC('CLICK ONE TO REPORT FOR DUTY', W / 2, 364, AMBER, 2);
  drawTextC('NOTHING IS SAVED. EVERYTHING IS RECORDED.', W / 2, 388, TAN);
}

// ---------------------------------------------------------------- night card

export function drawNight(n, notes, age) {
  clear(CRIMSON);
  const night = NIGHTS[n - 1];
  for (let y = 0; y < H; y += 4) rect(0, y, W, 1, n >= 4 ? BRICK : CRIMSON);
  rect(20, 12, 600, 376, CRIMSON);
  frame(20, 12, 600, 376, OCHRE);
  frame(23, 15, 594, 370, BRICK);
  drawTextC(night.ru + '  /  NIGHT ' + n + ' OF 5', W / 2, 23, TAN, 2);
  headlineC(night.day, W / 2, 45, AMBER, 8);
  headlineC(night.title, W / 2, 110, CREAM, 3);
  rect(26, 140, 588, 20, FLAG);
  drawTextC(night.slogan[0] + '   ' + night.slogan[1], W / 2, 146, CREAM);
  drawPortrait(night.who, 62, 172, 6);
  drawTextC(CAST[night.who].name, 110, 288, AMBER);
  const typed = Math.floor(age * 220);
  let used = 0;
  wrap(night.body, 33).forEach((l, i) => {
    drawText(l.slice(0, Math.max(0, typed - used)), 182, 172 + i * 19, CREAM, 2);
    used += l.length;
  });
  notes.forEach((t, i) => drawTextC(t, W / 2, 316 + i * 12, AMBER));
  if (age > 0.9) {
    const hot = Math.floor(age * 2) & 1;
    drawTextC('CLICK OR PRESS SPACE TO TAKE YOUR SEAT', W / 2, 360, hot ? AMBER : TAN, 2);
  }
}

// ---------------------------------------------------------------- memos

function bossPortrait(id, x, y, now) {
  disc(x, y + 1, 26, BG);
  if (id === 'sam') {
    drawBomber(x, y, -0.25, RED, 1.1);
    star(x, y, 5, WHITE);
  } else if (id === 'eagle') drawEagle(x, y + 2, 0, now);
  else if (id === 'spinner') drawSpinner(x, y, now, true);
  else if (id === 'megamart') drawMegamart(x, y, now, false);
  else {
    for (let i = -3; i <= 3; i++) {
      const px = x - Math.abs(i) * 7 + 10;
      const py = y + i * 7;
      if (i & 1) {
        const f = Math.sin(now * 8 + i) * 3;
        line(px, py, px - 6, py - f, CYAN);
        line(px, py, px + 6, py - f, CYAN);
        disc(px, py + 1, 1.5, CYAN);
      } else diamond(px, py, 4, RED);
    }
  }
}

// card: {style, who, banner, headline, body, auto, boss}
export function drawCard(card, now) {
  // Dim the world behind; the game is paused while a card is up.
  shade();
  const paper = card.style === 'newsreel';
  const w = 480;
  const x = Math.round((W - w) / 2);
  const headScale = card.boss ? 3 : 2;
  const headLines = wrap(card.headline, card.boss ? 24 : 36);
  const bodyLines = wrap(card.body, 30);
  // A boss card keeps a taller title band, for the mugshot beside the name.
  const headH = Math.max(headLines.length * (headScale * 8 + 3), card.boss ? 46 : 0);
  const bodyH = Math.max(108, bodyLines.length * 18 + 6);
  const mast = paper ? 34 : 0;
  const h = 50 + mast + headH + bodyH + 22;
  const y = Math.round((H - h) / 2) - (card.age < 0.1 ? 8 : 0);
  const alarm = card.style === 'scandal' || !!card.boss;
  const ink = paper ? BG : CREAM;

  rect(x, y, w, h, paper ? CREAM : CRIMSON);
  frame(x, y, w, h, alarm ? RED : AMBER);
  frame(x + 3, y + 3, w - 6, h - 6, alarm ? RED : paper ? BG : AMBER);

  let ty = y + 8;
  if (paper) {
    headlineC('ПРАВДА', W / 2, y + 9, FLAG, 4);
    drawText('THE TRUTH.', x + 14, y + 20, BG);
    drawTextR('THERE IS NO OTHER.', x + w - 14, y + 20, BG);
    rect(x + 10, y + 40, w - 20, 2, BG);
    ty = y + 42;
  } else if (alarm) {
    for (let i = 0; i < w - 10; i++) {
      if (((i + Math.floor(now * 40)) % 14) < 7) {
        rect(x + 5 + i, y + 6, 1, 4, RED);
        rect(x + 5 + i, y + h - 10, 1, 4, RED);
      }
    }
    ty = y + 8;
  }
  rect(x + 10, ty + 8, w - 20, 13, paper ? BG : FLAG);
  drawTextC(card.banner, W / 2, ty + 11, paper ? CREAM : AMBER);
  ty += 29;
  const headTop = ty;
  const inset = card.boss ? Math.floor((headH - headLines.length * (headScale * 8 + 3)) / 2) : 0;
  headLines.forEach((l, i) => {
    drawTextC(l, W / 2 - (card.boss ? 20 : 0), headTop + inset + i * (headScale * 8 + 3), paper ? BG : alarm ? WHITE : AMBER, headScale);
  });
  ty = headTop + headH + 10;
  drawPortrait(card.who, x + 20, ty, 4);
  drawTextC(CAST[card.who].tag, x + 52, ty + 80, paper ? BG : AMBER);
  bodyLines.forEach((l, i) => drawText(l, x + 104, ty + i * 18, ink, 2));
  if (card.boss) bossPortrait(card.boss, x + w - 42, headTop + Math.floor(headH / 2) - 1, now);
  if (card.age > 0.6) drawTextR('CLICK OR SPACE >', x + w - 14, y + h - 22, paper ? BG : TAN);
}

// ---------------------------------------------------------------- choices

export const decisionButtons = (n) => {
  const count = DECISIONS[n - 1].options.length;
  const top = count === 3 ? 212 : 232;
  return Array.from({ length: count }, (_, i) => ({ x: 62, y: top + i * 52, w: 516, h: 44 }));
};

export function drawDecision(n, mouse, age) {
  clear(CRIMSON);
  const d = DECISIONS[n - 1];
  for (let y = 0; y < H; y += 3) rect(0, y, W, 1, BRICK);
  rect(30, 8, 580, 384, CRIMSON);
  frame(30, 8, 580, 384, OCHRE);
  drawTextC(d.banner, W / 2, 18, TAN);
  headlineC(d.title, W / 2, 34, AMBER, textWidth(d.title, 4) > 556 ? 3 : 4);
  drawPortrait(d.who, 52, 82, 5);
  drawTextC(CAST[d.who].tag, 92, 180, AMBER);
  wrap(d.body, 36).forEach((l, i) => drawText(l, 152, 82 + i * 19, CREAM, 2));
  decisionButtons(n).forEach((r, i) => {
    const o = d.options[i];
    const hot = age > 0.5 && inside(r, mouse.x, mouse.y);
    button(r, hot);
    drawText(String(i + 1), r.x + 12, r.y + 15, hot ? CRIMSON : TAN, 2);
    drawText(o.label, r.x + 36, r.y + 9, hot ? CRIMSON : AMBER, 2);
    drawText(o.note, r.x + 36, r.y + 30, hot ? CRIMSON : CREAM);
  });
  drawTextC('NOBODY WILL CHECK. EVERYBODY WILL REMEMBER.', W / 2, 378, TAN);
}

// ---------------------------------------------------------------- pause

export const pauseButtons = [
  { x: 224, y: 232, w: 192, h: 26 },
  { x: 224, y: 264, w: 192, h: 26 },
  { x: 224, y: 296, w: 192, h: 26 },
];

export function drawPause(muted, mouse, confirmQuit) {
  shade();
  rect(130, 60, 380, 280, CRIMSON);
  frame(130, 60, 380, 280, AMBER);
  headlineC('PAUSED', W / 2, 72, AMBER, 4);
  const rows = [
    ['CLICK A BLIP', 'IDENTIFY IT'],
    ['RIGHT-CLICK IT', 'ROCKET'],
    ['1 / 2 / 3', 'MIG-21 / MIG-25 / ROCKET'],
    ['TAB, R, ESC', 'NEXT, RECALL, DESELECT'],
    ['C / V / X', 'TEA / PAPERS / BIG BUTTON'],
    ['Y / N', 'THE TELEPHONE'],
    ['RED / CYAN / PINK', 'TROUBLE / FRIEND / NOT OURS'],
    ['GLOWING TUBE', 'CLICK IT'],
  ];
  rows.forEach(([k, v], i) => {
    drawText(k, 154, 110 + i * 14, CREAM);
    drawText(v, 278, 110 + i * 14, TAN);
  });
  const labels = ['BACK TO YOUR POST', muted ? 'SOUND: OFF' : 'SOUND: ON', confirmQuit ? 'DESERT? CLICK AGAIN' : 'QUIT TO TITLE'];
  pauseButtons.forEach((r, i) => {
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 2 ? RED : AMBER);
    drawTextC(labels[i], r.x + r.w / 2, r.y + 10, hot ? CRIMSON : i === 2 ? RED : AMBER);
  });
}

// ---------------------------------------------------------------- the end

export function medalsFor(g) {
  const s = g.stats;
  const list = [];
  if (s.bestChain >= 4) list.push(['ORDER OF SOLIDARITY', 'A CHAIN OF ' + s.bestChain]);
  if (s.airliners > 0) list.push(['AEROFLOT SERVICE RIBBON', 'FIRMNESS WITH PASSENGERS']);
  if (s.geese > 0) list.push(['STATE GOOSE PENALTY', s.geese + (s.geese > 1 ? ' GEESE' : ' GOOSE')]);
  if (s.saved > 0) list.push(['RETURNER OF CITIES', 'SHOT AN ABDUCTOR IN TIME']);
  if (s.perfect > 0) list.push(['HERO OF PERCUSSIVE REPAIR', 'A PERFECTLY TIMED SMACK']);
  if (s.fightersLost > 0) list.push(['FRIENDSHIP MEDAL (REVOKED)', 'THEN REINSTATED. CLERICAL.']);
  if (s.cantClimb > 0) list.push(['ICARUS, SECOND CLASS', 'SENT A MIG-21 TOO HIGH']);
  if (s.nukes > 0) list.push(['ORDER OF THE SECOND SUN', 'RESPONSIBLE USE OF THE ATOM']);
  if (s.coffees >= 6) list.push(['ORDER OF THE SAMOVAR', 'HAS NOT BLINKED SINCE TUESDAY']);
  if (g.money >= 60000000) list.push(['FIVE-YEAR SPENDING BANNER', 'OVERFULFILLED THE BUDGET']);
  if (s.missed >= 3) list.push(['UNAVAILABLE FOR COMMENT', 'LET IT RING']);
  list.push(['HERO OF SOCIALIST SITTING', 'FOR REMAINING SEATED']);
  return list.slice(0, 4);
}

export function buildReport(g, choices) {
  return {
    ending: endingFor(g), won: g.won, night: g.night, time: g.time, score: Math.floor(g.score),
    money: g.money, stats: { ...g.stats }, medals: medalsFor(g), choices: [...choices],
    down: citiesDown(g), diff: g.diff.name,
  };
}

export function drawReport(rep, now, age) {
  clear(CRIMSON);
  const e = ENDINGS[rep.ending];
  const bad = rep.ending === 'relieved';
  frame(8, 6, 624, 388, bad ? RED : AMBER);
  frame(11, 9, 618, 382, BRICK);
  drawTextC('ENDING ' + e.n + ' OF 6   -   ' + rep.diff, W / 2, 14, TAN);
  headlineC(e.title, W / 2, 28, bad ? RED : AMBER, textWidth(e.title, 3) > 600 ? 2 : 3);
  drawPortrait(e.who, 30, 60, 4);
  drawTextC(CAST[e.who].tag, 62, 140, AMBER);
  const typed = Math.floor(age * 70);
  let used = 0;
  wrap(e.body, 40).forEach((l, i) => {
    drawText(l.slice(0, Math.max(0, typed - used)), 124, 62 + i * 18, CREAM, 2);
    used += l.length;
  });
  rect(20, 156, 600, 1, OCHRE);

  const s = rep.stats;
  const left = [
    ['TIME AT THE SCOPE', clock(rep.time)],
    ['CAPITALISTS STOPPED', String(s.bombers)],
    ['VISITORS STOPPED', String(s.saucers)],
    ['BOSSES SENT HOME', s.bosses + ' OF 5'],
    ['LONGEST CHAIN', String(s.bestChain)],
    ['BEST COMBO', String(s.bestCombo)],
    ['BIG RED BUTTONS', String(s.bigFired)],
  ];
  const right = [
    ['CITIES LOST, OFFICIALLY', 'NONE'],
    ['CITIES LOST, ACTUALLY', String(rep.down)],
    ['AEROFLOT SHOT DOWN', String(s.airliners)],
    ['STATE GEESE', String(s.geese)],
    ['OUR OWN JETS LOST', String(s.fightersLost)],
    ['CALLS TAKEN / MISSED', s.calls + ' / ' + s.missed],
    ['RUBLES (SECRET)', money(rep.money)],
  ];
  const shown = Math.floor(age / 0.09);
  [[left, 28, 292], [right, 326, 612]].forEach(([rows, lx, rx], col) => {
    rows.slice(0, Math.max(0, shown - col * 7)).forEach(([k, v], i) => {
      const y = 165 + i * 12;
      drawText(k, lx, y, TAN);
      for (let x = lx + textWidth(k) + 6; x < rx - textWidth(v) - 4; x += 5) pset(x, y + 5, BRICK);
      drawTextR(v, rx, y, AMBER);
    });
  });

  rect(20, 252, 600, 1, OCHRE);
  drawText('FINAL SCORE', 28, 261, TAN);
  drawText(String(rep.score), 108, 258, WHITE, 2);
  const said = rep.choices.join('  /  ');
  if (said) wrap('YOU CHOSE: ' + said, 62).slice(0, 2).forEach((l, i) => drawTextR(l, 612, 258 + i * 10, CREAM));

  rect(20, 282, 600, 1, OCHRE);
  drawText('MEDALS AWARDED, BY ORDER OF THE PEOPLE', 28, 289, AMBER);
  rep.medals.slice(0, Math.max(0, Math.floor((age - 1.4) / 0.25))).forEach(([name, why], i) => {
    const x = 28 + (i % 2) * 300;
    const y = 304 + Math.floor(i / 2) * 32;
    rect(x, y, 11, 8, FLAG);
    rect(x + 4, y, 3, 8, AMBER);
    star(x + 5, y + 14, 6, AMBER);
    drawText(name, x + 18, y + 3, CREAM);
    drawText(why, x + 18, y + 14, TAN);
  });

  if (age > 2.2 && (Math.floor(now * 2) & 1)) drawTextC('CLICK OR PRESS ENTER FOR THE FRONT DESK', W / 2, 376, AMBER);
}
