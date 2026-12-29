// Everything that is not the scope: the choice of side, each side's title, the
// card that opens each night, memos and newspapers, the choices between nights,
// pause and the endings.

import {
  W, H, BG, DIM, MID, BRIGHT, AMBER, RED, CYAN, PINK, WHITE, DKRED, CRIMSON, FLAG, TAN, CREAM, BRICK,
  OCHRE, clear, rect, frame, line, arc, pset, disc, diamond, star, shade, shadeArea,
} from './render.js';
import { drawText, drawTextC, drawTextR, wrap, textWidth, money, clock } from './font.js';
import { drawPortrait, CAST } from './portraits.js';
import { NIGHTS, DECISIONS, ENDINGS, endingFor } from './story.js';
import { DIFFS, citiesDown } from './units.js';
import { SIDE } from './side.js';
import { drawSpinner, headline, headlineC } from './shapes.js';
import { drawEmblem } from './sides/ussr-art.js';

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

// ---------------------------------------------------------------- whose side

// America on the left, the Soviet Union on the right. Order matters to main.js.
export const sideButtons = [{ x: 20, y: 66, w: 290, h: 290 }, { x: 330, y: 66, w: 290, h: 290 }];

function americanPoster(r, p, now, hot) {
  const cx = r.x + r.w / 2;
  rect(r.x, r.y, r.w, r.h, BG);
  frame(r.x, r.y, r.w, r.h, hot ? AMBER : MID);
  frame(r.x + 3, r.y + 3, r.w - 6, r.h - 6, hot ? AMBER : DIM);
  const sy = r.y + 74;
  for (const q of [20, 40, 62]) arc(cx, sy, q, DIM, 0, Math.PI * 2, q === 62 ? 0 : 2);
  const a = now * 1.6;
  for (let k = 0; k < 30; k++) {
    const b = a - k * 0.035;
    line(cx, sy, cx + Math.cos(b) * 61, sy + Math.sin(b) * 61, k < 2 ? MID : DIM, k < 2 ? 0 : 1 + (k >> 2));
  }
  diamond(cx - 30, sy - 22, 4, BRIGHT);
  diamond(cx + 34, sy + 12, 4, RED);
  diamond(cx + 4, sy + 40, 4, CYAN);
  drawTextC(p.name, cx, r.y + 142, AMBER, 8);
  for (let y = r.y + 142; y < r.y + 196; y += 8) rect(cx - 98, y + 6, 196, 2, BG);
  drawTextC(p.place, cx, r.y + 208, BRIGHT, 2);
  p.lines.forEach((l, i) => drawTextC(l, cx, r.y + 228 + i * 10, MID));
}

function sovietPoster(r, p, now, hot) {
  const cx = r.x + r.w / 2;
  rect(r.x, r.y, r.w, r.h, DKRED);
  // rays, turning slowly
  for (let k = 0; k < 16; k++) {
    const a = now * 0.12 + (k * Math.PI) / 8;
    for (let t = 30; t < 74; t++) pset(cx + Math.cos(a) * t, r.y + 74 + Math.sin(a) * t, RED);
  }
  frame(r.x, r.y, r.w, r.h, hot ? WHITE : AMBER);
  frame(r.x + 3, r.y + 3, r.w - 6, r.h - 6, hot ? AMBER : RED);
  star(cx, r.y + 74, 58, AMBER);
  star(cx, r.y + 75, 51, RED);
  drawEmblem(cx, r.y + 82, 18, AMBER);
  headlineC(p.name, cx, r.y + 146, AMBER, 6);
  headlineC(p.place, cx, r.y + 208, WHITE, 2);
  p.lines.forEach((l, i) => drawTextC(l, cx, r.y + 228 + i * 10, AMBER));
}

// Something crosses both posters now and then. Nobody at this desk has met it.
function teaser(now) {
  const T = 13;
  const u = ((now + 7) % T) / 2.2;
  if (u > 1.5) return;
  const round = Math.floor((now + 7) / T);
  const dir = round & 1 ? -1 : 1;
  const at = (q) => ({
    x: (dir > 0 ? -30 : W + 30) + dir * q * 700,
    y: 110 + (round % 3) * 80 + q * 40 + Math.sin(q * 17) * 9,
  });
  for (let k = 14; k >= 1; k--) {
    const q = u - k * 0.022;
    if (q < 0 || q > 1.1) continue;
    const p = at(q);
    disc(p.x, p.y, 3 + k * 0.6, k < 5 ? AMBER : DIM, 0.55 - k * 0.033);
  }
  if (u > 1.1) return;
  const p = at(u);
  diamond(p.x, p.y, 4, BRIGHT);
  drawText('?', p.x + 7, p.y - 9, BRIGHT);
  // the lights flicker as it goes over the middle
  const near = 1 - Math.abs(p.x - W / 2) / 130;
  if (near > 0) shadeArea(0, 0, W, H, near * 0.75 + (Math.random() - 0.5) * 0.2, 0);
}

export function drawSides(now, mouse, sides) {
  clear(BG);
  headlineC('ONE BAD WEEK', W / 2, 10, AMBER, 5);
  drawTextC('TWO RADAR ROOMS. ONE SKY. WHICH CHAIR IS YOURS?', W / 2, 52, MID);
  [sides.usa, sides.ussr].forEach((side, i) => {
    const r = sideButtons[i];
    const hot = inside(r, mouse.x, mouse.y);
    (i ? sovietPoster : americanPoster)(r, side.poster, now, hot);
    const bar = { x: r.x + 12, y: r.y + r.h - 30, w: r.w - 24, h: 22 };
    rect(bar.x, bar.y, bar.w, bar.h, hot ? AMBER : BG);
    frame(bar.x, bar.y, bar.w, bar.h, AMBER);
    drawTextC((i + 1) + '  ' + side.poster.button, r.x + r.w / 2, bar.y + 4, hot ? BG : AMBER, 2);
  });
  drawTextC('WHAT COMES ACROSS IT IS THE SAME ON BOTH SIDES.', W / 2, 366, BRIGHT);
  if (Math.floor(now * 2) & 1) drawTextC('CLICK A POSTER, OR PRESS 1 OR 2', W / 2, 382, AMBER);
  teaser(now);
}

// ---------------------------------------------------------------- front desk

export const titleButtons = DIFFS.map((d, i) => ({ x: 28 + i * 198, y: 296, w: 188, h: 58 }));
export const defectButton = { x: 552, y: 370, w: 76, h: 22 };

export function drawTitle(now, mouse) {
  SIDE.art.title(now);
  titleButtons.forEach((r, i) => {
    const d = DIFFS[i];
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 2 ? RED : AMBER);
    drawTextC(d.name, r.x + r.w / 2, r.y + 8, hot ? CRIMSON : i === 2 ? RED : AMBER, textWidth(d.name, 2) > r.w - 12 ? 1 : 2);
    wrap(d.blurb, 29).forEach((l, n) => drawTextC(l, r.x + r.w / 2, r.y + 31 + n * 10, hot ? CRIMSON : CREAM));
  });
  if (Math.floor(now * 2) & 1) drawTextC(SIDE.art.prompt, W / 2, 364, AMBER, 2);
  drawTextC(SIDE.art.motto, W / 2, 388, TAN);
  const hot = inside(defectButton, mouse.x, mouse.y);
  button(defectButton, hot);
  drawTextC(SIDE.text.defect + ' [D]', defectButton.x + defectButton.w / 2, defectButton.y + 8, hot ? CRIMSON : AMBER);
}

// ---------------------------------------------------------------- night card

export function drawNight(n, notes, age) {
  clear(CRIMSON);
  const night = NIGHTS[n - 1];
  for (let y = 0; y < H; y += 4) rect(0, y, W, 1, n >= 4 ? BRICK : CRIMSON);
  rect(20, 12, 600, 376, CRIMSON);
  frame(20, 12, 600, 376, OCHRE);
  frame(23, 15, 594, 370, BRICK);
  drawTextC((night.ru ? night.ru + '  /  ' : '') + 'NIGHT ' + n + ' OF 5', W / 2, 23, TAN, 2);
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
  if (id === 'geese') {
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
  } else if (id === 'spinner') drawSpinner(x, y, now, true);
  else SIDE.art.boss[id](x, y + (SIDE.art.portraitDy[id] || 0), id === 'big' ? -0.25 : 0, now, false);
}

// card: {style, who, banner, headline, body, auto, boss}
export function drawCard(card, now) {
  // Dim the world behind; the game is paused while a card is up.
  shade();
  const news = card.style === 'newsreel';
  // The East prints on newsprint. The West shows it at the pictures.
  const paper = news && SIDE.id === 'ussr';
  const w = 480;
  const x = Math.round((W - w) / 2);
  const headScale = card.boss ? 3 : 2;
  const headLines = wrap(card.headline, card.boss ? 20 : 36);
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
  } else if (news) {
    // sprocket holes
    for (let i = x + 8; i < x + w - 12; i += 16) {
      rect(i, y + 6, 8, 4, MID);
      rect(i, y + h - 10, 8, 4, MID);
    }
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
  drawTextC(SIDE.text.decisionFooter, W / 2, 378, TAN);
}

// ---------------------------------------------------------------- pause

export const pauseButtons = [
  { x: 224, y: 232, w: 192, h: 26 },
  { x: 224, y: 264, w: 192, h: 26 },
  { x: 224, y: 296, w: 192, h: 26 },
  { x: 224, y: 328, w: 192, h: 26 },
];

export function drawPause(muted, mouse, confirmQuit, filmsOn) {
  shade();
  rect(130, 60, 380, 308, CRIMSON);
  frame(130, 60, 380, 308, AMBER);
  headlineC('PAUSED', W / 2, 72, AMBER, 4);
  SIDE.text.pauseRows.forEach(([k, v], i) => {
    drawText(k, 154, 110 + i * 14, CREAM);
    drawText(v, 278, 110 + i * 14, TAN);
  });
  drawText('F', 154, 110 + SIDE.text.pauseRows.length * 14, CREAM);
  drawText('GUN CAMERA FILMS', 278, 110 + SIDE.text.pauseRows.length * 14, TAN);
  const [back, sure] = SIDE.text.pauseButtons;
  const labels = [back, muted ? 'SOUND: OFF' : 'SOUND: ON', filmsOn ? 'FILMS: ON' : 'FILMS: OFF', confirmQuit ? sure : 'QUIT TO TITLE'];
  pauseButtons.forEach((r, i) => {
    const hot = inside(r, mouse.x, mouse.y);
    button(r, hot, i === 3 ? RED : AMBER);
    drawTextC(labels[i], r.x + r.w / 2, r.y + 10, hot ? CRIMSON : i === 3 ? RED : AMBER);
  });
}

// ---------------------------------------------------------------- the end

export function buildReport(g, choices) {
  return {
    ending: endingFor(g), won: g.won, night: g.night, time: g.time, score: Math.floor(g.score),
    money: g.money, stats: { ...g.stats }, medals: SIDE.medals(g).slice(0, 4), choices: [...choices],
    down: citiesDown(g), diff: g.diff.name,
  };
}

export function drawReport(rep, now, age) {
  clear(CRIMSON);
  const e = ENDINGS[rep.ending];
  const bad = rep.ending === 'relieved';
  frame(8, 6, 624, 388, bad ? RED : AMBER);
  frame(11, 9, 618, 382, BRICK);
  drawTextC('ENDING ' + e.n + ' OF ' + Object.keys(ENDINGS).length + '   -   ' + rep.diff, W / 2, 14, TAN);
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
    SIDE.reportLeft(rep),
    ['VISITORS STOPPED', String(s.saucers)],
    ['BOSSES SENT HOME', s.bosses + ' OF 5'],
    ['LONGEST CHAIN', String(s.bestChain)],
    ['BEST COMBO', String(s.bestCombo)],
    ['BIG RED BUTTONS', String(s.bigFired)],
  ];
  const right = SIDE.reportRight(rep, money);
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
  drawText(SIDE.text.medalsTitle, 28, 289, AMBER);
  rep.medals.slice(0, Math.max(0, Math.floor((age - 1.4) / 0.25))).forEach(([name, why], i) => {
    const x = 28 + (i % 2) * 300;
    const y = 304 + Math.floor(i / 2) * 32;
    rect(x, y, 11, 8, FLAG);
    rect(x + 4, y, 3, 8, AMBER);
    SIDE.art.mark(x + 5, y + 14, 6, AMBER);
    drawText(name, x + 18, y + 3, CREAM);
    drawText(why, x + 18, y + 14, TAN);
  });

  if (age > 2.2 && (Math.floor(now * 2) & 1)) drawTextC(SIDE.text.endPrompt, W / 2, 376, AMBER);
}
