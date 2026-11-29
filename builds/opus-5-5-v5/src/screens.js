// Title, briefing and newsreel cards, pause, and the after-action report (VGA layer).

import {
  W, H, C, rect, frame, pset, line, drawText, drawTextC, drawTextR, wrap, bevel, well,
  fillOutsideCircle, clear, textWidth,
} from './vga.js';
import { FONT8 } from './font.js';
import { drawPortrait, CAST, money, clock } from './text.js';
import { TUNE } from './units.js';

// Big blocky letters from the 8x8 font, for the title.
function drawBig(s, x, y, color, scale, shadow = -1) {
  s = String(s).toUpperCase();
  for (let i = 0; i < s.length; i++) {
    const glyph = FONT8.glyphs.get(s[i]);
    if (!glyph) continue;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (!(glyph[row] & (0x80 >> col))) continue;
        const px = x + (i * 8 + col) * scale;
        const py = y + row * scale;
        if (shadow >= 0) rect(px + scale / 2, py + scale / 2, scale, scale, shadow);
        rect(px, py, scale, scale, color);
      }
    }
  }
}

// ---------------------------------------------------------------- title

export const TITLE_SCOPE = { x: 650, y: 70, r: 58 };

export function drawTitle(now, powered) {
  clear(C.NAVY);
  // clear the round window for the analog scope
  const { x: sx, y: sy, r: sr } = TITLE_SCOPE;
  for (let y = sy - sr - 6; y <= sy + sr + 6; y++) {
    for (let x = sx - sr - 6; x <= sx + sr + 6; x++) {
      if ((x + 0.5 - sx) ** 2 + (y + 0.5 - sy) ** 2 <= (sr + 5) ** 2) pset(x, y, 255);
    }
  }
  drawBig('SAGE', 28, 18, C.AMBER, 9, C.BROWN);
  drawText('SEMI-AUTOMATIC GROUND ENVIRONMENT, 1958', 32, 98, C.WHITE);
  drawText('A COLD WAR COMEDY ON ONE ROUND SCREEN', 32, 110, C.GRAY);
  drawText('A CARTOON. EVERY NUMBER IN IT IS MADE UP.', 32, 122, C.SLATE);

  bevel(24, 140, 720, 128, C.STEEL, C.SLATE, C.BLACK);
  drawText('STANDING ORDERS', 36, 148, C.AMBER, true);
  const orders = [
    ['NO REPLY', 'PROBABLY HOSTILE. A MISSILE WILL DO. MISSILES CAN MISS.'],
    ['GARBLED', 'DOUBTFUL. SEND A FIGHTER TO LOOK. HE GETS TWO TRIES.'],
    ['FAST + HIGH', 'MISSILES ONLY. THE F-102 CANNOT CLIMB TO HIM.'],
    ['STATIC', 'A NOISY WEDGE. WAIT FOR THE COMPUTER\'S S TRACK, THEN SHOOT.'],
    ['TROUBLE LAMP', 'SOMETHING BROKE. READ THE CLUES, PICK Q, W OR E. TIME IT.'],
    ['FRIEND', 'LEAVE IT ALONE. CONGRESS FLIES. (UNLESS THE CORE IS LYING.)'],
  ];
  orders.forEach(([k, v], i) => {
    drawText(k, 36, 170 + i * 15, C.P7);
    drawText(v, 160, 170 + i * 15, C.WHITE);
  });

  bevel(24, 276, 720, 140, C.STEEL, C.SLATE, C.BLACK);
  drawText('CONTROLS: KEEP YOUR EYES ON THE SCOPE', 36, 284, C.AMBER, true);
  const left = [
    ['CLICK', 'LIGHT GUN: PICK A BLIP'],
    ['TAB', 'NEXT TRACK (SHIFT: BACK)'],
    ['1 OR F', 'SEND FIGHTER'],
    ['2 OR B', 'FIRE MISSILE'],
    ['R', 'RECALL FIGHTER'],
    ['ESC', 'DESELECT'],
  ];
  const right = [
    ['Q W E', 'CREW TO TUBES/CORE/MODEMS'],
    ['C', 'CREW TO A BOMBED SITE'],
    ['P', 'PAUSE'],
    ['M', 'MUTE'],
    ['CLICK FIGHTER', 'THEN A TRACK: RETARGET'],
    ['LOSE 3 CITIES', 'AND YOUR TOUR IS OVER'],
  ];
  left.forEach(([k, v], i) => { drawText(k, 36, 306 + i * 17, C.P7); drawText(v, 112, 306 + i * 17, C.WHITE); });
  right.forEach(([k, v], i) => { drawText(k, 392, 306 + i * 17, C.P7); drawText(v, 520, 306 + i * 17, C.WHITE); });

  const blink = Math.floor(now * 2) & 1;
  const prompt = powered ? 'CLICK OR PRESS ENTER TO REPORT FOR DUTY' : 'CLICK TO WARM UP THE VACUUM TUBES';
  if (blink) drawTextC(prompt, W / 2, 430, C.AMBER, true);
  drawTextC('NO ACTUAL CITIES WERE CONSULTED.  ?SEED=N REPEATS A RUN.', W / 2, 460, C.SLATE);
}

// ---------------------------------------------------------------- cards

// Little pictures of each fault's panel clue, for the first briefing of each type.
function illus(kind, x, y, now) {
  well(x, y, 170, 44, C.NAVY);
  if (kind === 'tubes') {
    for (let i = 0; i < 12; i++) {
      const tx = x + 8 + i * 13;
      frame(tx, y + 14, 8, 16, C.SLATE);
      if (i === 7) {
        if (Math.random() < 0.5) rect(tx + 1, y + 16, 6, 13, Math.random() < 0.5 ? C.AMBER : C.ICE);
      } else rect(tx + 3, y + 19, 2, 8, C.BROWN);
    }
    drawText('ONE TUBE FLICKERS', x + 4, y + 34, C.GRAY);
  } else if (kind === 'core') {
    for (let j = 0; j < 5; j++) {
      for (let i = 0; i < 40; i++) {
        rect(x + 6 + i * 4, y + 6 + j * 4, 2, 2, Math.random() < 0.07 ? C.AMBER : C.SLATE);
      }
    }
    drawText('THE CORE PLANE SPARKLES', x + 4, y + 34, C.GRAY);
  } else if (kind === 'modem') {
    for (let i = 0; i < 5; i++) {
      const on = i === 2 ? Math.random() < 0.3 : true;
      rect(x + 10 + i * 32, y + 12, 8, 8, on ? C.P7 : C.STEEL);
    }
    drawText('ONE LAMP GOES DARK', x + 4, y + 34, C.GRAY);
  }
}

// card: {style: 'memo' | 'newsreel' | 'scandal', who, banner, headline, body, auto, illus}
export function drawCard(card, now) {
  const w = 540;
  const x = Math.round((W - w) / 2);
  const bodyLines = wrap(card.body, 52);
  const headLines = wrap(card.headline, 30);
  const portraitH = 18 * 3 + 6;
  const bodyH = Math.max(portraitH, bodyLines.length * 11 + 14 + (card.illus ? 54 : 0));
  const h = 46 + headLines.length * 20 + bodyH + 28;
  const y = Math.round((H - h) / 2) - (card.age < 0.12 ? 6 : 0);

  rect(x + 6, y + 6, w, h, C.BLACK);
  bevel(x, y, w, h, card.style === 'scandal' ? C.MAROON : C.STEEL, C.GRAY, C.BLACK);
  frame(x + 4, y + 4, w - 8, h - 8, card.style === 'scandal' ? C.RED : C.SLATE);

  if (card.style === 'newsreel') {
    for (let i = x + 10; i < x + w - 14; i += 18) {
      rect(i, y + 7, 9, 5, C.BLACK);
      rect(i, y + h - 12, 9, 5, C.BLACK);
    }
  } else if (card.style === 'scandal') {
    for (let i = 0; i < w - 16; i++) {
      if (((i + Math.floor(now * 40)) % 16) < 8) {
        rect(x + 8 + i, y + 7, 1, 5, C.AMBER);
        rect(x + 8 + i, y + h - 12, 1, 5, C.AMBER);
      }
    }
  }

  rect(x + 12, y + 16, w - 24, 12, card.style === 'scandal' ? C.RED : C.AMBER);
  drawTextC(card.banner, W / 2, y + 18, C.BLACK);
  let ty = y + 36;
  for (const l of headLines) {
    drawTextC(l, W / 2, ty, card.style === 'scandal' ? C.WHITE : C.AMBER, true, C.BLACK);
    ty += 20;
  }
  ty += 4;
  drawPortrait(card.who, x + 20, ty + 3, 3);
  const cast = CAST[card.who];
  drawText(cast.name, x + 86, ty, cast.color);
  bodyLines.forEach((l, i) => drawText(l, x + 86, ty + 14 + i * 11, C.WHITE));
  if (card.illus) illus(card.illus, x + 86, ty + 18 + bodyLines.length * 11, now);
  if (card.age > 0.5) drawTextR('CLICK OR SPACE >', x + w - 14, y + h - 22, C.GRAY);
}

export function drawPause(muted) {
  const x = 240 - 90;
  const y = 240 - 34;
  rect(x + 4, y + 4, 180, 68, C.BLACK);
  bevel(x, y, 180, 68);
  drawTextC('PAUSED', 240, y + 10, C.AMBER, true);
  drawTextC('P TO RESUME', 240, y + 34, C.WHITE);
  drawTextC(muted ? 'M: SOUND IS OFF' : 'M: SOUND IS ON', 240, y + 48, C.GRAY);
}

// ---------------------------------------------------------------- after action

export function medalsFor(g) {
  const s = g.stats;
  const list = [['DISTINGUISHED SITTING CROSS', 'FOR REMAINING SEATED']];
  if (s.sleigh > 0) list.push(['NAUGHTY LIST, PERMANENT', 'FOR WHAT YOU DID ON CHRISTMAS']);
  if (s.airliners > 0) list.push(['AIRLINE CUSTOMER SERVICE RIBBON', 'FOR AIRLINE OUTREACH']);
  if (s.nukes > 0) list.push(['WARM GLOW COMMENDATION', 'FOR RESPONSIBLE USE OF THE SUN']);
  if (s.wrongDiag >= 3) list.push(['WRONG WRENCH CITATION', 'FOR FIXING THINGS THAT WORKED']);
  if (s.offline.core > 30) list.push(['ORDER OF THE BLANK SCREEN', 'FOR FLYING BY THE SEAT OF YOUR PANTS']);
  if (s.slipped > 0) list.push(['GOOD FAITH MEDAL', 'FOR BELIEVING WHAT YOU WERE TOLD']);
  if (s.gunnerLost > 0) list.push(['TAIL GUNNER APPRECIATION PIN', 'AWARDED BY THE OTHER SIDE']);
  if (s.missesF + s.missesM >= 6) list.push(['MARKSMANSHIP RIBBON (HONORARY)', 'THE AIR WAS VERY THOROUGHLY SHOT']);
  if (s.cantClimb > 0) list.push(['ORDER OF ICARUS, JUNIOR GRADE', 'FOR HOPING A JET COULD FLY HIGHER']);
  if (s.ghostsChased > 0) list.push(['PHANTOM SQUADRON STAR', 'FOR BRAVERY AGAINST NOTHING']);
  if (s.bombers >= 25) list.push(['GOLD STAR FOR SOMETHING', 'THE COMMITTEE WAS VERY IMPRESSED']);
  if (s.repairs >= 6) list.push(['TUBE WHISPERER, THIRD CLASS', 'FOR STANDING NEAR A WRENCH']);
  if (g.money >= 60000000) list.push(['CONGRESSIONAL PORK CLUSTER', 'FOR KEEPING A DISTRICT EMPLOYED']);
  if (s.bombers < 5) list.push(['PARTICIPATION PURPLE HEART', 'YOU WERE DEFINITELY THERE']);
  return list.slice(0, 4);
}

export function buildReport(g) {
  const s = g.stats;
  return {
    time: g.time, level: g.level, score: Math.floor(g.score), money: g.money,
    stats: { ...s, offline: { ...s.offline } }, medals: medalsFor(g),
    verdict: s.sleigh > 0
      ? ['operator', 'THE LITTLE GIRL CALLED BACK, SIR. SHE WANTS TO SPEAK TO YOUR MOTHER.']
      : s.slipped > 0
        ? ['general', 'IT SAID IT WAS A FRIEND. NEXT TIME, SON, ASK IT TWICE.']
        : s.airliners > 2
          ? ['congress', 'I MOVE THAT WE REPLACE THIS OPERATOR WITH A SMALLER BUDGET.']
          : s.wrongDiag >= 4
            ? ['tech', 'S-SIR, WITH RESPECT, THE TUBES WERE FINE ALL FOUR TIMES.']
            : s.bombers >= 25
              ? ['general', 'FINEST LOSS I EVER SAW. WE WERE ALMOST WINNING THE WHOLE TIME.']
              : ['tech', 'S-SIR, FOR WHAT IT IS WORTH, THE COMPUTER IS FINE. MOSTLY.'],
  };
}

export const REPORT_SCORE = { x: 560, y: 80, k: 2 };

export function drawReport(rep, now, age) {
  clear(C.NAVY);
  bevel(16, 10, 736, 460, C.STEEL, C.SLATE, C.BLACK);
  drawTextC('AFTER-ACTION REPORT', W / 2, 18, C.AMBER, true, C.BLACK);
  drawTextC('FORM 17-B. FILE IN TRIPLICATE. BURN TWO. LOSE ONE.', W / 2, 38, C.GRAY);
  rect(28, 50, 712, 1, C.SLATE);

  const s = rep.stats;
  const off = s.offline;
  const offTotal = off.tubes + off.core + off.modem;
  const rows = [
    ['TIME SURVIVED', clock(rep.time) + '  (LEVEL ' + rep.level + ')'],
    ['BOMBERS STOPPED', s.bombers + '  (' + s.byFighter + ' FIGHTER, ' + s.byMissile + ' MISSILE)'],
    ['FAST BOMBERS / STATIC / CARRIERS', s.fastKills + ' / ' + s.staticKills + ' / ' + s.carrierKills],
    ['FAST MISSILES STOPPED', s.missileKills + ' OF ' + s.missilesLaunched],
    ['SHOTS THAT MISSED', (s.missesF + s.missesM) + '  (' + s.missesF + ' FIGHTER, ' + s.missesM + ' MISSILE)'],
    ['FIGHTERS HIT BY TAIL GUNNERS', s.gunnerDamaged + ' DAMAGED, ' + s.gunnerLost + ' LOST'],
    ['FRIENDLY AIRCRAFT VAPORIZED', String(Math.max(0, s.fightersLost - s.gunnerLost))],
    ['AIRLINERS SHOT DOWN', String(s.airliners)],
    ['PILOT VISUAL IDENTIFICATIONS', String(s.visualIds)],
    ['GHOSTS BRAVELY ENGAGED', String(s.ghostsChased)],
    ['SORTIES / MISSILES FIRED', s.launchF + ' / ' + s.launchM],
    ['BEST NUCLEAR BLAST', s.nukes ? s.bestBlast + ' BOMBERS' : 'NOT YET'],
    ['REPAIRS / WRONG DIAGNOSES', s.repairs + ' / ' + s.wrongDiag],
    ['TIME OFFLINE (TUBES/CORE/MODEM)', Math.round(off.tubes) + 'S / ' + Math.round(off.core) + 'S / ' + Math.round(off.modem) + 'S  = ' + Math.round(offTotal) + 'S'],
    ['SITES KNOCKED OUT / RESTORED', s.sitesHit + ' / ' + s.siteRepairs],
    ['WAVED THROUGH AS "FRIEND"', String(s.slipped)],
    ['CITIES MISPLACED', String(s.citiesLost)],
    ['MONEY SPENT', money(rep.money)],
  ];
  const shown = Math.floor(age / 0.1);
  rows.slice(0, shown).forEach(([k, v], i) => {
    const y = 58 + i * 12;
    drawText(k, 32, y, C.GRAY);
    for (let x = 32 + k.length * 8 + 4; x < 290; x += 4) pset(x, y + 6, C.SLATE);
    drawText(v, 296, y, C.WHITE);
  });

  well(540, 58, 196, 92, C.BLACK);
  drawTextC('FINAL SCORE', 638, 64, C.GRAY);
  if (age > 1.8) drawPortrait(rep.verdict[0], 614, 166, 3);

  rect(28, 284, 712, 1, C.SLATE);
  drawText('MEDALS AWARDED', 32, 292, C.AMBER, true);
  rep.medals.slice(0, Math.max(0, Math.floor((age - 1.8) / 0.25))).forEach(([name, why], i) => {
    const y = 314 + i * 24;
    rect(34, y, 9, 5, C.RED);
    rect(38, y, 1, 5, C.WHITE);
    rect(35, y + 7, 7, 7, C.AMBER);
    pset(38, y + 10, C.WHITE);
    drawText(name, 52, y + 1, C.AMBER);
    drawText(why, 52, y + 11, C.GRAY);
  });

  rect(28, 414, 712, 1, C.SLATE);
  const cast = CAST[rep.verdict[0]];
  drawText(cast.name + ':', 32, 422, cast.color);
  wrap(rep.verdict[1], 88).forEach((l, i) => drawText(l, 32, 434 + i * 10, C.WHITE));
  if (age > 2 && (Math.floor(now * 2) & 1)) drawTextC('CLICK OR PRESS ENTER TO RE-ENLIST', W / 2, 456, C.AMBER);
}

export const CITIES_TO_LOSE = TUNE.maxCitiesLost;
export { line, textWidth };
