// Title screen, character / newsreel / scandal cards, pause overlay and the after-action report.

import { TAU, SCOPE } from './config.js';
import {
  W, H, BG, DIM, BRIGHT, AMBER, clear, rect, frame, line, arc, diamond, ditherRect, pset, disc,
} from './render.js';
import { drawText, drawTextC, drawTextR, wrap, drawPortrait, CAST, money, clock, textWidth } from './text.js';
import { doomsdayMinutes } from './panel.js';

// ---------------------------------------------------------------- title

export function drawTitle(now, audioOn) {
  clear(BG);
  // A small scope, idling, top right.
  const cx = 404;
  const cy = 62;
  const r = 52;
  for (const rr of [17, 34]) arc(cx, cy, rr, DIM, 0, TAU, 3);
  arc(cx, cy, r, DIM);
  const a = now * 1.6;
  for (let k = 0; k < 18; k++) {
    const b = a - k * 0.045;
    line(cx, cy, cx + Math.sin(b) * (r - 1), cy - Math.cos(b) * (r - 1), DIM, k < 1 ? 0 : 1 + (k >> 2));
  }
  const blips = [[-22, -18], [28, 10], [6, 34], [-30, 20]];
  blips.forEach(([dx, dy], i) => {
    let bb = Math.atan2(dx, -dy);
    if (bb < 0) bb += TAU;
    const age = ((((a % TAU) - bb) + TAU * 2) % TAU) / TAU;
    if (age < 0.9) diamond(cx + dx, cy + dy, i === 3 ? 2 : 3, BRIGHT, age < 0.55 ? 1 : 1 - (age - 0.55) * 2);
  });

  // Logo: chunky letters with a phosphor drop shadow.
  drawText('SAGE', 22, 14, DIM, 11);
  drawText('SAGE', 20, 12, AMBER, 11);
  drawText('SEMI-AUTOMATIC GROUND ENVIRONMENT  /  1958', 22, 72, AMBER);
  drawText('A NUCLEAR-ERA COMEDY OF ERRORS, IN FOUR COLORS', 22, 80, DIM);

  // Standing orders
  frame(14, 92, 216, 84, DIM);
  drawText('STANDING ORDERS', 20, 97, AMBER);
  const orders = [
    ['NO REPLY', 'PROBABLY HOSTILE. MISSILE IT.'],
    ['GARBLED', 'DOUBTFUL. SEND A FIGHTER TO LOOK.'],
    ['FRIEND', 'LEAVE IT ALONE. IT VOTES.'],
    ['! / ^ HIGH', 'OVER 55K FT: F-102 CANNOT CLIMB.'],
    ['40 KT', 'THAT IS GEESE. PLEASE.'],
    ['PARITY', 'IFF MAY LIE. TRUST A PILOT.'],
    ['CITY RING', 'A BOMBER IS COMING. NUMBER = ETA.'],
  ];
  orders.forEach(([k, v], i) => {
    drawText(k, 20, 107 + i * 9, BRIGHT);
    drawText(v, 66, 107 + i * 9, DIM);
  });

  frame(236, 122, 230, 54, DIM);
  drawText('THE CAST', 242, 127, AMBER);
  const cast = ['general', 'tech', 'senator', 'contractor'];
  cast.forEach((who, i) => {
    const x = 242 + i * 56;
    drawPortrait(who, x + 14, 135, 1);
    drawText(CAST[who].short.slice(0, 13), x, 153, BRIGHT);
    drawText(['GENERAL', 'TUBES', 'SENATOR', 'CONTRACTOR'][i], x, 160, DIM);
  });

  frame(14, 182, 452, 76, DIM);
  drawText('CONTROLS: KEEP YOUR EYES ON THE SCOPE', 20, 187, AMBER);
  const left = [
    ['CLICK', 'LIGHT GUN: PICK A BLIP, THEN A MENU ROW'],
    ['TAB', 'NEXT TRACK  (SHIFT+TAB: BACK)'],
    ['1 / F', 'SEND INTERCEPTOR AT SELECTED TRACK'],
    ['2 / B', 'FIRE MISSILE AT SELECTED TRACK'],
    ['R', 'RECALL THE FIGHTER ON THIS TRACK'],
    ['ESC', 'DESELECT  (OR RIGHT-CLICK)'],
  ];
  const right = [
    ['X', 'SEND A REPAIR CREW'],
    ['K', 'KICK THE CABINET (GAMBLE)'],
    ['H', 'MOSCOW HOTLINE (IF BOUGHT)'],
    ['P', 'PAUSE'],
    ['M', 'MUTE'],
    ['FIGHTER', 'CLICK IT, THEN A TRACK'],
  ];
  left.forEach(([k, v], i) => { drawText(k, 20, 198 + i * 9, BRIGHT); drawText(v, 50, 198 + i * 9, DIM); });
  right.forEach(([k, v], i) => { drawText(k, 300, 198 + i * 9, BRIGHT); drawText(v, 332, 198 + i * 9, DIM); });

  if (Math.floor(now * 2) & 1) {
    drawTextC(audioOn ? 'CLICK OR PRESS ENTER TO REPORT FOR DUTY' : 'CLICK TO WARM UP THE VACUUM TUBES', W / 2, 266, AMBER, 2);
  }
  drawTextC('LOSE 3 CITIES AND YOU ARE RELIEVED OF COMMAND.  ANY RESEMBLANCE TO ACTUAL GENERALS IS REGRETTABLE.', W / 2, 286, DIM);
}

// ---------------------------------------------------------------- cards

// card = {style: 'brief' | 'newsreel' | 'scandal', who, banner, headline, body, sub, t}
export function drawCard(card, now) {
  ditherRect(0, 0, W, H, BG, 0.7);
  const w = 340;
  const x = Math.round((W - w) / 2);
  const head = wrap(card.headline, card.style === 'brief' ? 40 : 26);
  const body = wrap(card.body, 50);
  const headScale = card.style === 'brief' ? 1 : 2;
  const h = 40 + head.length * (headScale * 5 + 4) + Math.max(40, body.length * 7 + 14) + (card.sub ? 10 : 0) + 12;
  // Drop in from slightly above.
  const drop = Math.max(0, 1 - card.t / 0.12) * 10;
  const y = Math.round((H - h) / 2 - drop);
  rect(x, y, w, h, BG);
  frame(x, y, w, h, AMBER);
  frame(x + 2, y + 2, w - 4, h - 4, card.style === 'brief' ? DIM : AMBER);

  if (card.style === 'newsreel') {
    // film sprockets running past
    const off = Math.floor(card.t * 40) % 12;
    for (let i = x + 4 - off; i < x + w - 8; i += 12) {
      if (i < x + 4) continue;
      rect(i, y + 5, 6, 3, DIM);
      rect(i, y + h - 8, 6, 3, DIM);
    }
  } else if (card.style === 'scandal') {
    for (let i = 0; i < w - 8; i++) {
      if (((i + Math.floor(now * 24)) % 10) < 5) { pset(x + 4 + i, y + 5, AMBER); pset(x + 4 + i, y + h - 6, AMBER); }
    }
  }

  rect(x + 8, y + 11, w - 16, 11, AMBER);
  drawTextC(card.banner, W / 2, y + 14, BG);
  let ty = y + 28;
  for (const l of head) { drawTextC(l, W / 2, ty, card.style === 'brief' ? BRIGHT : AMBER, headScale); ty += headScale * 5 + 4; }
  ty += 4;
  drawPortrait(card.who, x + 12, ty, 3);
  drawText(CAST[card.who].name, x + 62, ty, AMBER);
  drawText(CAST[card.who].role, x + 62, ty + 7, DIM);
  body.forEach((l, i) => drawText(l, x + 62, ty + 17 + i * 7, BRIGHT));
  ty += Math.max(48, 17 + body.length * 7 + 4);
  if (card.sub) { drawTextC(card.sub, W / 2, ty, AMBER); ty += 10; }
  if (card.t > 0.6) drawTextR('CLICK OR SPACE >', x + w - 10, y + h - 14, Math.floor(now * 2) & 1 ? DIM : BRIGHT);
}

export function drawPause(muted) {
  const x = 96;
  const y = 124;
  rect(x, y, 108, 46, BG);
  frame(x, y, 108, 46, AMBER);
  drawTextC('PAUSED', x + 54, y + 6, AMBER, 2);
  drawTextC('THE BOMBERS ARE ALSO WAITING', x + 54, y + 21, DIM);
  drawTextC('P TO RESUME', x + 54, y + 29, BRIGHT);
  drawTextC(muted ? 'M: SOUND OFF' : 'M: SOUND ON', x + 54, y + 37, DIM);
}

// ---------------------------------------------------------------- after-action report

export function medalsFor(w) {
  const s = w.stats;
  const out = [];
  out.push(['DISTINGUISHED SITTING MEDAL', 'FOR REMAINING IN THE CHAIR THROUGHOUT']);
  if (s.airliners > 0) out.push(['GOODWILL AMBASSADOR TO THE AIRLINES', 'PRESENTED BY THEIR LAWYERS']);
  if (s.nukes > 0) out.push(['ORDER OF THE EARLY SUNRISE', 'FOR ' + s.nukes + ' UNSCHEDULED DAWN' + (s.nukes > 1 ? 'S' : '')]);
  if (s.cantClimb > 0) out.push(['ICARUS CROSS, GROUND GRADE', 'FOR BELIEVING IN THE F-102']);
  if (s.geese > 0) out.push(['AUDUBON SOCIETY CITATION (NEGATIVE)', 'FOR ' + s.geese + ' FLOCK' + (s.geese > 1 ? 'S' : '') + ' OF GEESE']);
  if (s.ghostsShot > 0) out.push(['GHOSTBUSTING STAR, PROVISIONAL', 'FOR BRAVERY AGAINST NOTHING']);
  if (s.kicks >= 3) out.push(['PERCUSSIVE ENGINEERING BADGE', 'FOR ' + s.kicks + ' KICKS TO GOVERNMENT PROPERTY']);
  if (s.fightersLost > 0) out.push(['FRIENDLY FIRE APPRECIATION RIBBON', 'THE PILOTS SEND THEIR REGARDS']);
  if (s.bombers >= 25) out.push(['GOLD CLUSTER OF SOMETHING OR OTHER', 'THE GENERAL WAS GENUINELY MOVED']);
  if (s.visualIds >= 8) out.push(['EAGLE EYE TIE CLIP', 'FOR TRUSTING THE PILOTS']);
  if (w.money > 30000000) out.push(['FRIEND OF INDUSTRY PLAQUE', 'WITH THANKS FROM AMALGAMATED COMPUTING']);
  if (s.bombers < 5) out.push(['PARTICIPATION HEART', 'YOU WERE DEFINITELY IN THE BUILDING']);
  // Keep the first (always) plus the three funniest-ranked others.
  return [out[0], ...out.slice(1).slice(-3)];
}

export function buildReport(w, level) {
  const s = w.stats;
  let verdict;
  if (s.airliners >= 2) verdict = ['senator', 'I MOVE THAT WE REPLACE THIS OPERATOR WITH A SMALLER, CHEAPER OPERATOR.'];
  else if (s.nukes >= 3) verdict = ['general', 'YOU LIT UP THE SKY LIKE THE FOURTH OF JULY, SON. I HAVE NEVER BEEN PROUDER OR MORE DEAF.'];
  else if (s.bombers >= 25) verdict = ['general', 'FINEST LOSING EFFORT I EVER SAW. WE WERE WINNING RIGHT UP UNTIL WE WEREN\'T.'];
  else if (s.kicks >= 3) verdict = ['tech', 'THE MACHINE ASKED ME TO TELL YOU IT FORGIVES YOU. I DO NOT.'];
  else verdict = ['contractor', 'ON BEHALF OF AMALGAMATED COMPUTING: THE COMPUTER PERFORMED FLAWLESSLY. ANY FAILURE WAS HUMAN.'];
  return {
    time: w.time, level, score: Math.max(0, Math.floor(w.score)), money: w.money,
    stats: { ...s }, medals: medalsFor(w), verdict, doom: doomsdayMinutes(w),
  };
}

export function drawReport(rep, now, t) {
  clear(BG);
  ditherRect(0, 0, W, H, DIM, 0.08);
  rect(10, 6, 460, 288, BG);
  frame(10, 6, 460, 288, AMBER);
  drawTextC('AFTER-ACTION REPORT', W / 2, 11, AMBER, 3);
  drawTextC('CLASSIFIED: TOP SECRET.  IF FOUND, PLEASE DO NOT READ.  FORM 31-C, IN TRIPLICATE.', W / 2, 29, DIM);
  line(18, 37, 462, 37, DIM);

  const s = rep.stats;
  const rows = [
    ['TIME ON THE SCOPE', clock(rep.time) + '   LEVEL ' + rep.level],
    ['BOMBERS STOPPED', s.bombers + '  (' + s.byFighter + ' F / ' + s.byMissile + ' M / ' + s.byNuke + ' NUKE)'],
    ['FAST HIGH BOMBERS STOPPED', String(s.fast)],
    ['AIRLINERS SHOT DOWN', String(s.airliners)],
    ['GEESE ENGAGED', String(s.geese)],
    ['GHOSTS SHOT AT', String(s.ghostsShot)],
    ['PILOT VISUAL IDS', String(s.visualIds)],
    ['F-102 CEILING EMBARRASSMENTS', String(s.cantClimb)],
    ['OWN FIGHTERS VAPORIZED', String(s.fightersLost)],
    ['SORTIES / MISSILES', s.launchesF + ' / ' + s.launchesM],
    ['REPAIRS / KICKS', s.repairs + ' / ' + s.kicks],
    ['CITIES MISPLACED', String(s.citiesLost)],
    ['MONEY SPENT', money(rep.money)],
    ['DOOMSDAY CLOCK', rep.doom + ' MIN TO MIDNIGHT'],
  ];
  const shown = Math.floor(t / 0.09);
  rows.slice(0, shown).forEach(([k, v], i) => {
    const y = 42 + i * 8;
    drawText(k, 20, y, DIM);
    for (let x = 20 + textWidth(k) + 3; x < 136; x += 3) pset(x, y + 4, DIM);
    drawText(v, 140, y, k === 'MONEY SPENT' || k === 'AIRLINERS SHOT DOWN' ? AMBER : BRIGHT);
  });

  frame(322, 42, 140, 66, DIM);
  drawTextC('FINAL SCORE', 392, 48, DIM);
  if (t > 0.6) drawTextC(String(rep.score), 392, 58, AMBER, 4);
  drawTextC('SURVIVAL + KILLS - REGRETS', 392, 82, DIM);
  if (t > 1.2) drawPortrait(rep.verdict[0], 378, 90, 1);

  line(18, 157, 462, 157, DIM);
  drawText('MEDALS AWARDED, HOWEVER UNDESERVED', 20, 162, AMBER);
  const nm = Math.max(0, Math.floor((t - 1.4) / 0.3));
  rep.medals.slice(0, nm).forEach(([name, why], i) => {
    const x = i % 2 ? 244 : 20;
    const y = 172 + Math.floor(i / 2) * 18;
    rect(x, y, 7, 3, DIM); rect(x + 3, y, 1, 3, AMBER);
    diamond(x + 3, y + 7, 3, AMBER);
    drawText(name, x + 11, y, BRIGHT);
    drawText(why, x + 11, y + 7, DIM);
  });

  line(18, 212, 462, 212, DIM);
  if (t > 2.2) {
    drawText(CAST[rep.verdict[0]].name + ':', 20, 217, AMBER);
    wrap('"' + rep.verdict[1] + '"', 108).forEach((l, i) => drawText(l, 20, 225 + i * 7, BRIGHT));
  }
  // The stamp slams down.
  if (t > 2.6) {
    const k = Math.max(0, 1 - (t - 2.6) / 0.12);
    const sx = 300 - k * 6;
    const sy = 246 - k * 6;
    frame(sx, sy, 150, 22, AMBER);
    frame(sx + 2, sy + 2, 146, 18, AMBER);
    drawTextC('RELIEVED OF COMMAND', sx + 75, sy + 8, AMBER);
  }
  if (t > 3 && (Math.floor(now * 2) & 1)) drawText('CLICK OR ENTER TO RE-ENLIST', 20, 256, AMBER, 1);
  if (t > 3) drawText('A NEW SHIFT IS ALWAYS STARTING.', 20, 264, DIM);
}

export { SCOPE, disc };
