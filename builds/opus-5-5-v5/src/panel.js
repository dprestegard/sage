// The console beside the scope (VGA layer, x 480-767): nixie wells, cities, the flight,
// ground status, the machine room and the teletype. The machine room shows pictures,
// never the word FAULT next to a subsystem: the player reads the clues.

import {
  C, rect, frame, pset, drawText, drawTextC, drawTextR, bevel, well,
} from './vga.js';
import { TUNE, fighterName, missileName, goalObj, isAirborne } from './units.js';
import { SYSTEMS, faultOf, jobOn } from './machine.js';
import { TW, TH, rowWidth } from './nixie.js';

const X = 480;
const L = X + 8;       // left text margin
const RT = 760;        // right text margin
const blinkAt = (now, hz) => (Math.floor(now * hz) & 1) === 0;

function heading(text, y, color = C.AMBER) {
  drawText(text, L, y, color);
  rect(L + text.length * 8 + 4, y + 3, RT - (L + text.length * 8 + 4), 1, C.SLATE);
}

// Nixie positions, so main.js can draw the glowing tubes after the VGA layer.
export function nixieSpots(g) {
  const spent = Math.min(99999.9, g.money / 1e6);
  const t = Math.floor(g.time);
  const mm = String(Math.min(99, Math.floor(t / 60))).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return [
    { x: L, y: 36, text: mm + ':' + ss },
    { x: RT - rowWidth('000000') + 1, y: 36, text: String(Math.min(999999, Math.floor(g.score))).padStart(6, ' ') },
    { x: L, y: 72, text: String(Math.min(99, g.missileStock)).padStart(2, ' ') },
    { x: RT - rowWidth('0000.0') + 1, y: 72, text: spent.toFixed(1).padStart(6, ' ') },
  ];
}

function nixieWells(g) {
  for (const n of nixieSpots(g)) {
    const w = rowWidth(n.text);
    well(n.x - 2, n.y - 2, w + 3, TH + 4, C.BLACK);
  }
  drawText('MISSION TIME', L, 26, C.GRAY);
  drawTextR('SCORE', RT, 26, C.GRAY);
  drawText(g.ups.has('hercules') ? 'HERCULES' : 'BOMARCS', L, 62, C.GRAY);
  drawTextR('SPENT $ MILLIONS', RT, 62, C.GRAY);
  // missile restock bar next to the stock tubes
  const mx = L + rowWidth('00') + 8;
  drawText('OF ' + g.missileMax, mx, 74, C.GRAY);
  if (g.missileStock < g.missileMax) {
    const need = TUNE.restock * (g.ups.has('contract') ? 0.7 : 1);
    frame(mx, 85, 40, 5, C.SLATE);
    rect(mx + 1, 86, 38 * (g.restockT / need), 3, C.AMBER);
  } else drawText('FULL', mx, 84, C.OLIVE);
}

function cities(g, threats, now) {
  heading('CITIES', 100);
  const hit = new Map();
  for (const th of threats) {
    if (th.goal.type !== 'city' || !th.critical) continue;
    if (!hit.has(th.goal.i) || th.tier === 'hostile') hit.set(th.goal.i, th.tier);
  }
  g.cities.forEach((c, i) => {
    const x = L + (i % 2) * 140;
    const y = 112 + Math.floor(i / 2) * 10;
    const tier = hit.get(i);
    drawText(c.name, x, y, c.alive ? (tier === 'hostile' ? C.AMBER : C.WHITE) : C.SLATE);
    let st = c.alive ? (c.hp > 1 ? 'OK+' : 'OK') : 'ASH';
    let col = c.alive ? C.P7 : C.SLATE;
    if (c.alive && tier === 'hostile') {
      st = 'ATTACK';
      col = blinkAt(now, 3) ? C.RED : C.AMBER;
    } else if (c.alive && tier === 'unknown') {
      st = '?';
      col = C.GRAY;
    }
    drawTextR(st, x + 128, y, col);
  });
}

const FWORD = {
  ready: 'READY', out: 'OUTBOUND', strain: 'CLIMBING', id: 'LOOKING', attack: 'ATTACK', rtb: 'RETURN',
};

function flight(g) {
  heading(fighterName(g) + ' FLIGHT', 146);
  g.fighters.forEach((f, i) => {
    const x = L + (i % 2) * 140;
    const y = 158 + Math.floor(i / 2) * 10;
    let word = FWORD[f.state] || '';
    let col = f.state === 'ready' ? C.P7 : C.GRAY;
    if (f.state === 'rearm') word = 'REARM ' + Math.ceil(f.timer);
    if (f.state === 'lost') {
      word = 'GONE ' + Math.ceil(f.timer);
      col = C.SLATE;
    }
    if (f.state === 'rtb' && f.damaged) {
      word = 'DAMAGED';
      col = C.RED;
    }
    if (f.state === 'attack') col = C.AMBER;
    if (f.state === 'ready' && g.bases[f.base].out) {
      word = 'BASE OUT';
      col = C.RED;
    }
    drawText(f.callsign, x, y, C.WHITE);
    drawTextR(word, x + 128, y, col);
  });
}

function lamp(x, y, on, color = C.P7, offColor = C.STEEL) {
  rect(x, y, 6, 6, on ? color : offColor);
  pset(x + 1, y + 1, on ? C.WHITE : C.SLATE);
}

function ground(g, now) {
  heading('GROUND', 182);
  const row = (labelText, list, y) => {
    drawText(labelText, L, y, C.GRAY);
    let x = L + 56;
    for (const o of list) {
      const blink = blinkAt(now, 3);
      lamp(x, y + 1, true, o.out ? (blink ? C.RED : C.MAROON) : o.armor > 0 ? C.CYAN : C.P7);
      drawText(o.short, x + 9, y, o.out ? C.RED : C.GRAY);
      x += 9 + o.short.length * 8 + 6;
    }
  };
  row('SITES', g.sites, 194);
  row('BASES', g.bases, 204);
  row('RADARS', g.radars.map((r) => ({ ...r })), 214);
}

// ---------------------------------------------------------------- machine room

function tubeBank(g, m, now, y) {
  const f = faultOf(m, 'tubes');
  const off = !!jobOn(m, 'tubes');
  const sick = f ? (f.id * 7) % 16 : -1;
  drawText('TUBES', L, y + 4, C.GRAY);
  for (let i = 0; i < 16; i++) {
    const x = L + 56 + i * 12;
    frame(x, y, 7, 12, C.SLATE);
    pset(x + 3, y - 1, C.SLATE);
    if (off) continue;
    if (i === sick) {
      if (Math.random() < 0.45) rect(x + 1, y + 2, 5, 9, Math.random() < 0.5 ? C.AMBER : C.ICE);
    } else rect(x + 3, y + 4, 1, 6, C.BROWN);
  }
  if (off) drawText('OFFLINE', L + 56 + 50, y + 3, blinkAt(now, 2) ? C.AMBER : C.BROWN);
}

function corePlane(g, m, now, y) {
  const f = faultOf(m, 'core');
  const off = !!jobOn(m, 'core');
  drawText('CORE', L, y + 6, C.GRAY);
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 48; i++) {
      const x = L + 56 + i * 4;
      const yy = y + j * 4;
      if (off) {
        pset(x, yy, C.STEEL);
        continue;
      }
      const bad = f && Math.random() < 0.06;
      rect(x, yy, 2, 2, bad ? (Math.random() < 0.5 ? C.AMBER : C.ICE) : C.SLATE);
    }
  }
  if (off) drawText('OFFLINE', L + 56 + 50, y + 6, blinkAt(now, 2) ? C.AMBER : C.BROWN);
}

function modemBoard(g, m, now, y) {
  const f = faultOf(m, 'modem');
  const job = jobOn(m, 'modem');
  drawText('MODEMS', L, y + 1, C.GRAY);
  let x = L + 56;
  g.radars.forEach((r, i) => {
    const garbled = f && f.radar === i && f.phase === 'active' && !(job && job.job.radar === i);
    const warn = f && f.radar === i && f.phase === 'warn';
    const dialing = job && job.job.radar === i;
    let on = true;
    let col = C.P7;
    if (r.out) col = C.SLATE;
    if (garbled) on = Math.random() < 0.3;
    if (warn) on = Math.random() < 0.7;
    if (dialing) {
      on = blinkAt(now, 6);
      col = C.AMBER;
    }
    lamp(x, y + 1, on && !r.out, col);
    drawText(r.short, x + 9, y, C.GRAY);
    x += 9 + r.short.length * 8 + 6;
  });
}

function machineRoom(g, m, now) {
  heading('MACHINE ROOM', 228);
  // A generic trouble lamp: it never says what.
  const warn = m.faults.some((f) => f.phase === 'warn');
  const any = m.faults.length > 0;
  const lit = warn ? blinkAt(now, 5) : any;
  rect(RT - 54, 227, 54, 10, lit ? (warn ? C.AMBER : C.BROWN) : C.STEEL);
  drawTextC('TROUBLE', RT - 27, 228, lit ? C.BLACK : C.SLATE);

  tubeBank(g, m, now, 242);
  corePlane(g, m, now, 260);
  modemBoard(g, m, now, 284);

  const named = m.faults.find((f) => f.named && g.ups.has('marginal'));
  if (named) drawText('MARGINAL CHECK: ' + SYSTEMS[named.type].long, L, 296, C.CYAN);

  m.crews.forEach((crew, i) => {
    const y = 306 + i * 10;
    drawText('CREW ' + (i + 1), L, y, C.GRAY);
    if (crew.job) {
      const where = crew.job.kind === 'site' ? goalObj(g, crew.job.goal).name : 'AT ' + SYSTEMS[crew.job.system].name;
      drawText(where, L + 56, y, C.AMBER);
      const u = 1 - Math.max(0, crew.timer) / crew.total;
      frame(RT - 74, y, 60, 7, C.SLATE);
      rect(RT - 73, y + 1, 58 * u, 5, C.AMBER);
      drawTextR(String(Math.ceil(Math.max(0, crew.timer))), RT, y, C.AMBER);
    } else if (crew.rest > 0) {
      drawText('COFFEE BREAK', L + 56, y, C.BROWN);
      drawTextR(String(Math.ceil(crew.rest)), RT, y, C.BROWN);
    } else drawText('READY. Q W E OR CLICK A SITE', L + 56, y, C.P7);
  });
}

// ---------------------------------------------------------------- teletype

export const TELETYPE_COLS = 35;

function teletype(tele, mood, top) {
  heading('TELETYPE', top);
  if (mood) drawTextR(mood.text, RT, top, mood.color);
  const n = Math.floor((478 - (top + 12)) / 10);
  const lines = tele.visible(n);
  lines.forEach((l, i) => drawText(l.text, L, top + 12 + i * 10, l.color));
}

// The General's mood, for the record.
export function moodOf(g, threats) {
  const crit = threats.filter((t) => t.critical && t.tier === 'hostile').length;
  const lost = g.stats.citiesLost;
  const score = crit * 2 + lost * 2 + (g.effects.offline ? 1 : 0);
  const words = ['GEN: SERENE', 'GEN: TESTY', 'GEN: LIVID', 'GEN: CHEWING CIGAR', 'GEN: APOPLECTIC'];
  const cols = [C.OLIVE, C.GRAY, C.AMBER, C.AMBER, C.RED];
  const i = Math.min(4, score);
  return { text: words[i], color: cols[i] };
}

// ---------------------------------------------------------------- frame

export function drawPanel(g, m, tele, threats, now) {
  rect(X, 0, 288, 480, C.NAVY);
  rect(X, 0, 1, 480, C.SLATE);
  rect(X + 1, 0, 1, 480, C.BLACK);
  drawText('SAGE', L, 4, C.AMBER, true, C.BROWN);
  drawText('AN/FSQ-7', L + 40, 9, C.WHITE);
  drawTextR('DIRECTION CTR DC-7', RT, 9, C.GRAY);
  nixieWells(g);
  cities(g, threats, now);
  flight(g);
  ground(g, now);
  machineRoom(g, m, now);
  const top = 306 + m.crews.length * 10 + 6;
  teletype(tele, moodOf(g, threats), top);
}

export { bevel, isAirborne };
