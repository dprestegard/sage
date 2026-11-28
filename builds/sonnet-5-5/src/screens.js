// Title, character and newsreel cards, pause, and the after-action report.

import {
  W, H, BG, DIM, BRIGHT, AMBER, clear, rect, frame, line, arc, diamond, ditherRect, pset,
} from './render.js';
import { drawText, drawTextC, drawTextR, wrap, drawPortrait, CAST, money, clock } from './text.js';
import { TUNE } from './units.js';

// ---------------------------------------------------------------- title

export function drawTitle(now, powered) {
  clear(BG);
  // a lazy scope behind the logo
  const cx = 396;
  const cy = 82;
  for (const r of [24, 48, 72]) arc(cx, cy, r, DIM, 0, Math.PI * 2, r === 72 ? 0 : 2);
  const a = now * 1.9;
  for (let k = 0; k < 26; k++) {
    const b = a - k * 0.04;
    line(cx, cy, cx + Math.cos(b) * 71, cy + Math.sin(b) * 71, DIM, k < 2 ? 0 : 1 + (k >> 2));
  }
  diamond(cx - 30, cy - 22, 3, BRIGHT);
  diamond(cx + 38, cy + 18, 3, BRIGHT);
  diamond(cx + 4, cy + 46, 3, BRIGHT);

  drawText('SAGE', 22, 18, AMBER, 12);
  drawText('SEMI-AUTOMATIC GROUND ENVIRONMENT, 1958', 24, 84, AMBER);
  drawText('A COLD WAR COMEDY IN FOUR COLORS', 24, 93, DIM);

  frame(16, 108, 288, 62, DIM);
  drawText('STANDING ORDERS', 24, 113, AMBER);
  const orders = [
    ['NO REPLY', 'PROBABLY HOSTILE. A MISSILE WILL DO.'],
    ['GARBLED', 'DOUBTFUL. SEND A FIGHTER TO LOOK.'],
    ['FAST + HIGH', 'MISSILES ONLY. THE F-102 CANNOT CLIMB.'],
    ['PARITY ALARM', 'IFF MAY LIE. TRUST A PILOT\'S EYES.'],
    ['FRIEND', 'LEAVE IT ALONE. CONGRESS FLIES.'],
  ];
  orders.forEach(([k, v], i) => {
    drawText(k, 24, 124 + i * 9, BRIGHT);
    drawText(v, 80, 124 + i * 9, DIM);
  });

  frame(16, 176, 448, 80, DIM);
  drawText('CONTROLS - KEEP YOUR EYES ON THE SCOPE', 24, 181, AMBER);
  const left = [
    ['CLICK', 'LIGHT GUN: PICK A BLIP'],
    ['TAB', 'NEXT TRACK (SHIFT: BACK)'],
    ['1 OR F', 'SEND INTERCEPTOR'],
    ['2 OR B', 'FIRE MISSILE'],
    ['R', 'RECALL INTERCEPTOR'],
    ['ESC', 'DESELECT'],
  ];
  const right = [
    ['SPACE', 'CREW TO THE WORST FAULT'],
    ['Q W E', 'FIX TUBES / CORE / MODEMS'],
    ['P', 'PAUSE'],
    ['M', 'MUTE'],
    ['CLICK FIGHTER', 'THEN A TRACK: RETARGET'],
    ['LOSE 3 CITIES', 'AND YOUR TOUR IS OVER'],
  ];
  left.forEach(([k, v], i) => { drawText(k, 24, 193 + i * 10, BRIGHT); drawText(v, 60, 193 + i * 10, DIM); });
  right.forEach(([k, v], i) => { drawText(k, 244, 193 + i * 10, BRIGHT); drawText(v, 304, 193 + i * 10, DIM); });

  const blink = Math.floor(now * 2) & 1;
  const prompt = powered ? 'CLICK OR PRESS ENTER TO REPORT FOR DUTY' : 'CLICK TO WARM UP THE VACUUM TUBES';
  if (blink) drawTextC(prompt, W / 2, 268, AMBER, 2);
  drawTextC('NO ACTUAL CITIES WERE CONSULTED.', W / 2, 288, DIM);
}

// ---------------------------------------------------------------- cards

// card: {style: 'memo' | 'newsreel' | 'scandal', who, banner, headline, body, auto}
export function drawCard(card, now) {
  // Dim the scope behind; the game is paused while a card is up.
  ditherRect(0, 0, W, H, BG, 0.6);
  const w = 336;
  const x = Math.round((W - w) / 2);
  const bodyLines = wrap(card.body, 48);
  const headLines = wrap(card.headline, 30);
  const h = 54 + headLines.length * 13 + Math.max(58, bodyLines.length * 8 + 18);
  const y = Math.round((H - h) / 2) - (card.age < 0.12 ? 6 : 0);

  rect(x, y, w, h, BG);
  frame(x, y, w, h, AMBER);
  frame(x + 2, y + 2, w - 4, h - 4, AMBER);

  if (card.style === 'newsreel') {
    // film sprocket holes
    for (let i = x + 6; i < x + w - 8; i += 14) {
      rect(i, y + 5, 7, 4, DIM);
      rect(i, y + h - 9, 7, 4, DIM);
    }
  } else if (card.style === 'scandal') {
    for (let i = 0; i < w - 8; i++) {
      if (((i + Math.floor(now * 30)) % 12) < 6) {
        rect(x + 4 + i, y + 5, 1, 4, AMBER);
        rect(x + 4 + i, y + h - 9, 1, 4, AMBER);
      }
    }
  }

  rect(x + 8, y + 13, w - 16, 11, AMBER);
  drawTextC(card.banner, W / 2, y + 16, BG);
  let ty = y + 30;
  for (const l of headLines) { drawTextC(l, W / 2, ty, AMBER, 2); ty += 13; }
  ty += 4;
  drawPortrait(card.who, x + 14, ty, 3);
  drawText(CAST[card.who].name, x + 72, ty, AMBER);
  bodyLines.forEach((l, i) => drawText(l, x + 72, ty + 11 + i * 8, BRIGHT));
  if (card.age > 0.5) drawTextR('CLICK OR SPACE >', x + w - 10, y + h - 19, DIM);
}

export function drawPause(muted) {
  rect(104, 128, 104, 40, BG);
  frame(104, 128, 104, 40, AMBER);
  drawTextC('PAUSED', 156, 135, AMBER, 2);
  drawTextC('P TO RESUME', 156, 150, DIM);
  drawTextC(muted ? 'M: SOUND IS OFF' : 'M: SOUND IS ON', 156, 158, DIM);
}

// ---------------------------------------------------------------- after action

export function medalsFor(g) {
  const s = g.stats;
  const list = [['DISTINGUISHED SITTING CROSS', 'FOR REMAINING SEATED']];
  if (s.airliners > 0) list.push(['AIRLINE CUSTOMER SERVICE RIBBON', 'FOR AIRLINE OUTREACH']);
  if (s.nukes > 0) list.push(['WARM GLOW COMMENDATION', 'FOR RESPONSIBLE USE OF THE SUN']);
  if (s.cantClimb > 0) list.push(['ORDER OF ICARUS, JUNIOR GRADE', 'FOR HOPING A JET COULD FLY HIGHER']);
  if (s.ghostsChased > 0) list.push(['PHANTOM SQUADRON STAR', 'FOR BRAVERY AGAINST NOTHING']);
  if (s.fightersLost > 0) list.push(['FRIENDSHIP MEDAL (REVOKED)', 'THEN REINSTATED, CLERICAL ERROR']);
  if (s.bombers >= 20) list.push(['GOLD STAR FOR SOMETHING', 'THE COMMITTEE WAS VERY IMPRESSED']);
  if (s.repairs >= 5) list.push(['TUBE WHISPERER, THIRD CLASS', 'FOR STANDING NEAR A WRENCH']);
  if (g.money >= 40000000) list.push(['CONGRESSIONAL PORK CLUSTER', 'FOR KEEPING A DISTRICT EMPLOYED']);
  if (s.bombers < 5) list.push(['PARTICIPATION PURPLE HEART', 'YOU WERE DEFINITELY THERE']);
  return list.slice(0, 4);
}

export function buildReport(g) {
  return {
    time: g.time, level: g.level, score: Math.floor(g.score), money: g.money,
    stats: { ...g.stats }, medals: medalsFor(g),
    verdict: g.stats.airliners > 2
      ? ['congress', 'I MOVE THAT WE REPLACE THIS OPERATOR WITH A SMALLER BUDGET.']
      : g.stats.bombers >= 20
        ? ['general', 'FINEST LOSS I EVER SAW. WE WERE ALMOST WINNING THE WHOLE TIME.']
        : ['tech', 'S-SIR, FOR WHAT IT IS WORTH, THE COMPUTER IS FINE.'],
  };
}

export function drawReport(rep, now, age) {
  clear(BG);
  ditherRect(0, 0, W, H, DIM, 0.1);
  rect(14, 8, 452, 284, BG);
  frame(14, 8, 452, 284, AMBER);
  drawTextC('AFTER-ACTION REPORT', W / 2, 15, AMBER, 3);
  drawTextC('FORM 17-B. FILE IN TRIPLICATE. BURN TWO. LOSE ONE.', W / 2, 34, DIM);
  rect(22, 42, 436, 1, DIM);

  const s = rep.stats;
  const rows = [
    ['TIME SURVIVED', clock(rep.time) + '  (LEVEL ' + rep.level + ')'],
    ['BOMBERS STOPPED', s.bombers + '  (' + s.byFighter + ' FIGHTER, ' + s.byMissile + ' MISSILE)'],
    ['FAST BOMBERS STOPPED', String(s.fastKills)],
    ['AIRLINERS SHOT DOWN', String(s.airliners)],
    ['FRIENDLY AIRCRAFT VAPORIZED', String(s.fightersLost)],
    ['PILOT VISUAL IDENTIFICATIONS', String(s.visualIds)],
    ['GHOSTS BRAVELY ENGAGED', String(s.ghostsChased)],
    ['SORTIES / MISSILES FIRED', s.launchF + ' / ' + s.launchM],
    ['BEST NUCLEAR BLAST', s.nukes ? s.bestBlast + ' BOMBERS' : 'NOT YET'],
    ['REPAIRS COMPLETED', String(s.repairs)],
    ['CITIES MISPLACED', String(s.citiesLost)],
    ['MONEY SPENT', money(rep.money)],
  ];
  const shown = Math.floor(age / 0.12);
  rows.slice(0, shown).forEach(([k, v], i) => {
    const y = 49 + i * 9;
    drawText(k, 28, y, DIM);
    for (let x = 28 + k.length * 4 + 2; x < 160; x += 4) pset(x, y + 4, DIM);
    drawText(v, 164, y, AMBER);
  });

  frame(308, 48, 148, 112, DIM);
  drawTextC('FINAL SCORE', 382, 56, DIM);
  drawTextC(String(rep.score), 382, 66, AMBER, 4);
  if (age > 1.6) drawPortrait(rep.verdict[0], 358, 98, 3);

  rect(22, 164, 436, 1, DIM);
  drawText('MEDALS AWARDED', 28, 170, AMBER);
  rep.medals.slice(0, Math.max(0, Math.floor((age - 1.5) / 0.25))).forEach(([name, why], i) => {
    const y = 181 + i * 17;
    // ribbon and disc
    rect(30, y, 7, 4, DIM);
    rect(33, y, 1, 4, AMBER);
    diamond(33, y + 8, 3, AMBER);
    drawText(name, 44, y + 1, BRIGHT);
    drawText(why, 44, y + 8, DIM);
  });

  rect(22, 250, 436, 1, DIM);
  drawText(CAST[rep.verdict[0]].name + ':', 28, 256, AMBER);
  wrap(rep.verdict[1], 105).forEach((l, i) => drawText(l, 28, 264 + i * 7, DIM));
  if (age > 2 && (Math.floor(now * 2) & 1)) drawTextC('CLICK OR PRESS ENTER TO RE-ENLIST', W / 2, 279, AMBER);
}

export const CITIES_TO_LOSE = TUNE.maxCitiesLost;
