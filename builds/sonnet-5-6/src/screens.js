// Everything that is not the scope: the front desk (title), the card that opens
// each night, pop-up memos, the choices between nights, pause and the endings.

import {
  W, H, BG, DIM, MID, BRIGHT, AMBER, RED, CYAN, PINK, WHITE, DKRED, DKAMBER, clear, rect, frame,
  line, arc, diamond, disc, ditherRect, pset, shade,
} from './render.js';
import { drawText, drawTextC, drawTextR, wrap, textWidth, money, clock } from './font.js';
import { drawPortrait, CAST } from './portraits.js';
import { NIGHTS, DECISIONS, ENDINGS, endingFor } from './story.js';
import { DIFFS, citiesDown } from './units.js';
import { drawBomber, drawHen, drawSpinner, drawMothership } from './scope.js';

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
export const rectAt = (rects, x, y) => rects.findIndex((r) => inside(r, x, y));

function button(r, hot, color = AMBER) {
  if (hot) rect(r.x, r.y, r.w, r.h, color);
  else {
    rect(r.x, r.y, r.w, r.h, BG);
    frame(r.x, r.y, r.w, r.h, color);
    frame(r.x + 2, r.y + 2, r.w - 4, r.h - 4, DIM);
  }
}

// ---------------------------------------------------------------- front desk

export const titleButtons = DIFFS.map((d, i) => ({ x: 28 + i * 198, y: 296, w: 188, h: 58 }));

export function drawTitle(now, mouse) {
  clear(BG);
  // a lazy scope behind the logo
  const cx = 512;
  const cy = 94;
  for (const r of [28, 56, 84]) arc(cx, cy, r, DIM, 0, Math.PI * 2, r === 84 ? 0 : 2);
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
  drawMothership(cx + Math.sin(now * 0.3) * 24, 212 + Math.sin(now * 1.1) * 3, now, false);

  // the logo, printed in scan lines
  drawText('SAGE', 26, 24, AMBER, 14);
  for (let y = 24; y < 122; y += 14) rect(26, y + 12, 360, 2, BG);
  drawText('ONE BAD WEEK', 28, 136, BRIGHT, 4);
  drawText('DETROIT AIR DEFENSE SECTOR, 1958. FIVE NIGHTS. ONE CHAIR.', 29, 174, MID);

  frame(28, 194, 392, 92, DIM);
  const rows = [
    ['CLICK A BLIP', 'FIND OUT WHO IT IS'],
    ['RIGHT-CLICK IT', 'MISSILE, AT ONCE'],
    ['1 / 2', 'FIGHTER / MISSILE ON THE SELECTED BLIP'],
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

  titleButtons.forEach((r, i) => {
    const d = DIFFS[i];
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 2 ? RED : AMBER);
    drawTextC(d.name, r.x + r.w / 2, r.y + 8, hot ? BG : i === 2 ? RED : AMBER, 2);
    wrap(d.blurb, 29).forEach((l, n) => drawTextC(l, r.x + r.w / 2, r.y + 30 + n * 10, hot ? BG : MID));
  });
  if (Math.floor(now * 2) & 1) drawTextC('CLICK ONE TO START MONDAY', W / 2, 366, AMBER, 2);
  drawTextC('NOTHING IS SAVED. NO ACTUAL CITIES WERE CONSULTED.', W / 2, 388, DIM);
}

// ---------------------------------------------------------------- night card

export function drawNight(n, notes, age) {
  clear(BG);
  const night = NIGHTS[n - 1];
  for (let y = 0; y < H; y += 4) rect(0, y, W, 1, n >= 4 ? DIM : BG);
  rect(20, 14, 600, 372, BG);
  frame(20, 14, 600, 372, DIM);
  drawTextC('NIGHT ' + n + ' OF 5', W / 2, 24, MID, 2);
  drawTextC(night.day, W / 2, 48, AMBER, 8);
  drawTextC(night.title, W / 2, 118, BRIGHT, 3);
  rect(60, 150, 520, 1, DIM);
  drawPortrait(night.who, 62, 168, 6);
  drawTextC(CAST[night.who].name, 110, 284, AMBER);
  const typed = Math.floor(age * 220);
  let used = 0;
  wrap(night.body, 33).forEach((l, i) => {
    drawText(l.slice(0, Math.max(0, typed - used)), 182, 168 + i * 19, BRIGHT, 2);
    used += l.length;
  });
  notes.forEach((t, i) => drawTextC(t, W / 2, 316 + i * 12, CYAN));
  if (age > 0.9) {
    const hot = Math.floor(age * 2) & 1;
    drawTextC('CLICK OR PRESS SPACE TO TAKE YOUR SEAT', W / 2, 360, hot ? AMBER : MID, 2);
  }
}

// ---------------------------------------------------------------- memos

function bossPortrait(id, x, y, now) {
  if (id === 'boris') drawBomber(x, y, -0.25, RED, 1.1);
  else if (id === 'hen') drawHen(x, y + 2, 0, now);
  else if (id === 'spinner') drawSpinner(x, y, now, true);
  else if (id === 'mothership') drawMothership(x, y, now, true);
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
  const w = 480;
  const x = Math.round((W - w) / 2);
  const headScale = card.boss ? 3 : 2;
  const headLines = wrap(card.headline, card.boss ? 24 : 36);
  const bodyLines = wrap(card.body, 30);
  const headH = headLines.length * (headScale * 8 + 3);
  const bodyH = Math.max(108, bodyLines.length * 18 + 6);
  const h = 50 + headH + bodyH + 22;
  const y = Math.round((H - h) / 2) - (card.age < 0.1 ? 8 : 0);
  const accent = card.style === 'scandal' || card.boss ? RED : AMBER;

  rect(x, y, w, h, BG);
  frame(x, y, w, h, accent);
  frame(x + 3, y + 3, w - 6, h - 6, accent);
  if (card.style === 'newsreel') {
    for (let i = x + 8; i < x + w - 12; i += 16) {
      rect(i, y + 6, 8, 4, MID);
      rect(i, y + h - 10, 8, 4, MID);
    }
  } else if (card.style === 'scandal' || card.boss) {
    for (let i = 0; i < w - 10; i++) {
      if (((i + Math.floor(now * 40)) % 14) < 7) {
        rect(x + 5 + i, y + 6, 1, 4, RED);
        rect(x + 5 + i, y + h - 10, 1, 4, RED);
      }
    }
  }
  rect(x + 10, y + 16, w - 20, 13, accent);
  drawTextC(card.banner, W / 2, y + 19, BG);
  let ty = y + 37;
  for (const l of headLines) {
    drawTextC(l, W / 2, ty, accent === RED ? WHITE : AMBER, headScale);
    ty += headScale * 8 + 3;
  }
  ty += 10;
  drawPortrait(card.who, x + 20, ty, 4);
  drawTextC(CAST[card.who].tag, x + 52, ty + 80, AMBER);
  bodyLines.forEach((l, i) => drawText(l, x + 104, ty + i * 18, BRIGHT, 2));
  if (card.boss) bossPortrait(card.boss, x + w - 54, y + 54, now);
  if (card.age > 0.6) drawTextR('CLICK OR SPACE >', x + w - 14, y + h - 22, MID);
}

// ---------------------------------------------------------------- choices

export const decisionButtons = (n) => {
  const count = DECISIONS[n - 1].options.length;
  const top = count === 3 ? 212 : 232;
  return Array.from({ length: count }, (_, i) => ({ x: 62, y: top + i * 52, w: 516, h: 44 }));
};

export function drawDecision(n, mouse, age) {
  clear(BG);
  const d = DECISIONS[n - 1];
  ditherRect(0, 0, W, H, DIM, 0.07);
  rect(30, 8, 580, 384, BG);
  frame(30, 8, 580, 384, DIM);
  drawTextC(d.banner, W / 2, 18, MID);
  drawTextC(d.title, W / 2, 34, AMBER, 4);
  drawPortrait(d.who, 52, 82, 5);
  drawTextC(CAST[d.who].tag, 92, 180, AMBER);
  wrap(d.body, 36).forEach((l, i) => drawText(l, 152, 82 + i * 19, BRIGHT, 2));
  decisionButtons(n).forEach((r, i) => {
    const o = d.options[i];
    const hot = age > 0.5 && inside(r, mouse.x, mouse.y);
    button(r, hot);
    drawText(String(i + 1), r.x + 12, r.y + 15, hot ? BG : MID, 2);
    drawText(o.label, r.x + 36, r.y + 9, hot ? BG : AMBER, 2);
    drawText(o.note, r.x + 36, r.y + 30, hot ? BG : MID);
  });
  drawTextC('NOBODY WILL CHECK. SOMEBODY WILL REMEMBER.', W / 2, 378, DIM);
}

// ---------------------------------------------------------------- pause

export const pauseButtons = [
  { x: 224, y: 232, w: 192, h: 26 },
  { x: 224, y: 264, w: 192, h: 26 },
  { x: 224, y: 296, w: 192, h: 26 },
];

export function drawPause(muted, mouse, confirmQuit) {
  shade();
  rect(130, 60, 380, 280, BG);
  frame(130, 60, 380, 280, AMBER);
  drawTextC('PAUSED', W / 2, 72, AMBER, 4);
  const rows = [
    ['CLICK A BLIP', 'IDENTIFY IT'],
    ['RIGHT-CLICK IT', 'MISSILE'],
    ['1 OR F / 2 OR B', 'FIGHTER / MISSILE'],
    ['TAB, R, ESC', 'NEXT, RECALL, DESELECT'],
    ['C / V / X', 'COFFEE / PING / BIG BUTTON'],
    ['Y / N', 'THE TELEPHONE'],
    ['RED / CYAN / PINK', 'TROUBLE / FRIEND / NOT FROM HERE'],
    ['GLOWING TUBE', 'CLICK IT'],
  ];
  rows.forEach(([k, v], i) => {
    drawText(k, 160, 110 + i * 14, BRIGHT);
    drawText(v, 280, 110 + i * 14, MID);
  });
  const labels = ['BACK TO WORK', muted ? 'SOUND: OFF' : 'SOUND: ON', confirmQuit ? 'SURE? CLICK AGAIN' : 'QUIT TO TITLE'];
  pauseButtons.forEach((r, i) => {
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 2 ? RED : AMBER);
    drawTextC(labels[i], r.x + r.w / 2, r.y + 10, hot ? BG : i === 2 ? RED : AMBER);
  });
}

// ---------------------------------------------------------------- the end

export function medalsFor(g) {
  const s = g.stats;
  const list = [];
  if (s.bestChain >= 4) list.push(['DOMINO THEORY STAR', 'A CHAIN OF ' + s.bestChain]);
  if (s.airliners > 0) list.push(['CUSTOMER SERVICE RIBBON', 'FOR AIRLINE OUTREACH']);
  if (s.geese > 0) list.push(['CANADIAN INCIDENT CROSS', s.geese + (s.geese > 1 ? ' GEESE' : ' GOOSE')]);
  if (s.perfect > 0) list.push(['ORDER OF THE OPEN PALM', 'A PERFECTLY TIMED SMACK']);
  if (s.fightersLost > 0) list.push(['FRIENDSHIP MEDAL (REVOKED)', 'THEN REINSTATED. CLERICAL.']);
  if (s.cantClimb > 0) list.push(['ICARUS, JUNIOR GRADE', 'HOPED A JET COULD FLY HIGHER']);
  if (s.nukes > 0) list.push(['WARM GLOW COMMENDATION', 'RESPONSIBLE USE OF THE SUN']);
  if (s.coffees >= 6) list.push(['PERCOLATOR CLUSTER', 'HAS NOT BLINKED SINCE TUESDAY']);
  if (g.money >= 60000000) list.push(['CONGRESSIONAL PORK LEAF', 'KEPT A DISTRICT EMPLOYED']);
  if (s.missed >= 3) list.push(['UNAVAILABLE FOR COMMENT', 'LET IT RING']);
  list.push(['DISTINGUISHED SITTING CROSS', 'FOR REMAINING SEATED']);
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
  clear(BG);
  const e = ENDINGS[rep.ending];
  const bad = rep.ending === 'relieved';
  frame(8, 6, 624, 388, bad ? DKRED : AMBER);
  drawTextC('ENDING ' + e.n + ' OF 6   -   ' + rep.diff, W / 2, 14, MID);
  drawTextC(e.title, W / 2, 28, bad ? RED : AMBER, 3);
  drawPortrait(e.who, 30, 60, 4);
  drawTextC(CAST[e.who].tag, 62, 140, AMBER);
  const typed = Math.floor(age * 70);
  let used = 0;
  wrap(e.body, 40).forEach((l, i) => {
    drawText(l.slice(0, Math.max(0, typed - used)), 124, 62 + i * 18, BRIGHT, 2);
    used += l.length;
  });
  rect(20, 156, 600, 1, DIM);

  const s = rep.stats;
  const left = [
    ['TIME AT THE SCOPE', clock(rep.time)],
    ['BOMBERS STOPPED', String(s.bombers)],
    ['VISITORS STOPPED', String(s.saucers)],
    ['BOSSES SENT HOME', s.bosses + ' OF 5'],
    ['LONGEST CHAIN', String(s.bestChain)],
    ['BEST COMBO', String(s.bestCombo)],
    ['BIG RED BUTTONS', String(s.bigFired)],
  ];
  const right = [
    ['CITIES MISPLACED', String(rep.down)],
    ['AIRLINERS SHOT DOWN', String(s.airliners)],
    ['GEESE', String(s.geese)],
    ['FIGHTERS VAPORIZED', String(s.fightersLost)],
    ['CALLS TAKEN / MISSED', s.calls + ' / ' + s.missed],
    ['REPAIRS (PERFECT)', s.gags + ' (' + s.perfect + ')'],
    ['MONEY SPENT', money(rep.money)],
  ];
  const shown = Math.floor(age / 0.09);
  [[left, 28, 204], [right, 326, 612]].forEach(([rows, lx, rx], col) => {
    rows.slice(0, Math.max(0, shown - col * 7)).forEach(([k, v], i) => {
      const y = 165 + i * 12;
      drawText(k, lx, y, MID);
      for (let x = lx + textWidth(k) + 6; x < rx - textWidth(v) - 4; x += 5) pset(x, y + 5, DIM);
      drawTextR(v, col ? 612 : 290, y, AMBER);
    });
  });

  rect(20, 252, 600, 1, DIM);
  drawText('FINAL SCORE', 28, 261, MID);
  drawText(String(rep.score), 108, 258, WHITE, 2);
  const said = rep.choices.join('  /  ');
  if (said) wrap('YOU CHOSE: ' + said, 62).slice(0, 2).forEach((l, i) => drawTextR(l, 612, 258 + i * 10, CYAN));

  rect(20, 282, 600, 1, DIM);
  drawText('MEDALS AWARDED', 28, 289, AMBER);
  rep.medals.slice(0, Math.max(0, Math.floor((age - 1.4) / 0.25))).forEach(([name, why], i) => {
    const x = 28 + (i % 2) * 300;
    const y = 304 + Math.floor(i / 2) * 32;
    rect(x, y, 11, 6, DKAMBER);
    rect(x + 4, y, 3, 6, AMBER);
    diamond(x + 5, y + 12, 5, AMBER);
    disc(x + 5, y + 12, 1.5, WHITE);
    drawText(name, x + 18, y + 3, BRIGHT);
    drawText(why, x + 18, y + 14, MID);
  });

  if (age > 2.2 && (Math.floor(now * 2) & 1)) drawTextC('CLICK OR PRESS ENTER FOR THE FRONT DESK', W / 2, 376, AMBER);
}
