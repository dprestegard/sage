// Side console: status, weapons, cities, machine lamps, doomsday clock and the teletype.
// Everything here is a repeat of something the scope already shows; the player never
// needs the panel to decide.

import { PANEL_X, TUNE, H } from './config.js';
import { BG, DIM, BRIGHT, AMBER, rect, frame, line, pset, ditherRect, arc, disc } from './render.js';
import { drawText, drawTextR, drawTextC, wrap, CAST, clock, textWidth } from './text.js';
import { fighterSpec, missileSpec } from './units.js';
import { SYSTEMS, crewsFree, WARN_TIME } from './machine.js';

const X = PANEL_X + 4;
const PW = 480 - X - 3;
const TT_CHARS = Math.floor((PW - 4) / 4);

export function createTeletype() {
  return { queue: [], lines: [], cur: null, curPos: 0, tick: 0, lastWho: null };
}

// Queue a message. `prio` messages jump the queue (critical alerts).
export function say(tt, who, text, prio = false) {
  const msg = { who, text };
  if (prio) tt.queue.unshift(msg);
  else {
    // Keep the queue short so the teletype never lags far behind the action.
    if (tt.queue.length >= 3) tt.queue.shift();
    tt.queue.push(msg);
  }
}

// Returns true when a character was printed (main plays a tick for some of them).
export function updateTeletype(tt, dt) {
  if (!tt.cur && tt.queue.length) {
    const m = tt.queue.shift();
    const name = CAST[m.who] ? CAST[m.who].short : m.who;
    const wrapped = wrap(name + ': ' + m.text, TT_CHARS);
    tt.cur = { who: m.who, name, rows: wrapped, total: wrapped.join('').length };
    tt.curPos = 0;
  }
  if (!tt.cur) return false;
  const before = Math.floor(tt.curPos);
  tt.curPos += dt * (tt.queue.length ? 95 : 62);
  if (tt.curPos >= tt.cur.total) {
    for (const r of tt.cur.rows) tt.lines.push({ text: r, who: tt.cur.who, nameLen: r === tt.cur.rows[0] ? tt.cur.name.length + 1 : 0 });
    while (tt.lines.length > 14) tt.lines.shift();
    tt.cur = null;
    return true;
  }
  return Math.floor(tt.curPos) !== before;
}

export function drawPanel(w, m, tt, ui, now) {
  rect(PANEL_X, 0, 480 - PANEL_X, H, BG);
  line(PANEL_X, 0, PANEL_X, H - 1, DIM);
  let y = 3;

  // Header
  drawText('SAGE  DIRECTION CENTER 9', X, y, AMBER);
  y += 8;
  drawText('LEVEL ' + w.level, X, y, BRIGHT);
  drawTextR(clock(w.time), X + PW, y, BRIGHT);
  y += 7;
  // Level progress
  const prog = Math.min(1, ui.levelClock / TUNE.levelLength);
  frame(X, y, PW, 4, DIM);
  rect(X + 1, y + 1, Math.round((PW - 2) * prog), 2, DIM);
  y += 7;
  drawText('SCORE', X, y, DIM);
  drawTextR(String(Math.max(0, Math.floor(w.score))), X + PW, y, BRIGHT);
  y += 9;

  // Doomsday clock
  const mins = doomsdayMinutes(w);
  drawDoomsday(X + PW - 13, y + 8, mins, now);
  drawText('DOOMSDAY', X, y + 2, DIM);
  drawText('CLOCK', X, y + 9, DIM);
  drawText(mins.toFixed(1).replace('.0', '') + ' MIN TO', X + 38, y + 2, mins < 3 ? AMBER : BRIGHT);
  drawText('MIDNIGHT', X + 38, y + 9, mins < 3 ? AMBER : BRIGHT);
  y += 21;

  // Weapons
  line(X, y, X + PW, y, DIM);
  y += 3;
  const fs = fighterSpec(w);
  drawText(fs.name, X, y, BRIGHT);
  let fx = X + 30;
  for (const f of w.fighters) {
    const c = f.state === 'ready' ? AMBER : DIM;
    if (f.state === 'dead') { drawText('X', fx, y, DIM); fx += 8; continue; }
    // little jet icon
    pset(fx + 2, y, c); rect(fx + 1, y + 1, 3, 1, c); rect(fx, y + 2, 5, 1, c); pset(fx + 2, y + 3, c); rect(fx + 1, y + 4, 3, 1, c);
    if (f.state === 'rearm') rect(fx, y + 6, Math.round(5 * (1 - f.rearmT / (fs.rearm * (w.mods.hangar ? 0.5 : 1)))), 1, DIM);
    fx += 8;
  }
  y += 9;
  const ms = missileSpec(w);
  drawText(ms.name, X, y, BRIGHT);
  for (let i = 0; i < w.stockMax; i++) {
    const px = X + 30 + i * 6;
    if (i < w.stock) { rect(px + 1, y, 2, 5, AMBER); pset(px + 1, y - 1, AMBER); pset(px + 2, y - 1, AMBER); }
    else frame(px + 1, y, 2, 5, DIM);
  }
  if (w.stock < w.stockMax) {
    const need = TUNE.missileRestock * (w.mods.bonds ? 0.7 : 1);
    const bx = X + 30;
    rect(bx, y + 7, Math.round((w.stockMax * 6 - 2) * (w.restockT / need)), 1, DIM);
  }
  y += 11;
  if (w.mods.hotlineOwned) {
    drawText('H HOTLINE', X, y, w.mods.hotline > 0 ? AMBER : DIM);
    drawTextR(w.hotlineT > 0 ? 'TALKING' : w.mods.hotline > 0 ? 'READY' : 'USED', X + PW, y, w.mods.hotline > 0 ? BRIGHT : DIM);
    y += 8;
  }

  // Cities
  line(X, y, X + PW, y, DIM);
  y += 3;
  const blink = Math.floor(now * 4) & 1;
  w.cities.forEach((c, i) => {
    const cx = X + (i % 2) * (PW / 2);
    const cy = y + Math.floor(i / 2) * 7;
    if (!c.alive) { drawText(c.name, cx, cy, DIM); line(cx, cy + 2, cx + textWidth(c.name), cy + 2, DIM); return; }
    const threatened = !!c.threat;
    drawText(c.name, cx, cy, threatened && blink ? AMBER : BRIGHT);
    if (c.hp > 1) drawText('+', cx + textWidth(c.name) + 2, cy, DIM);
    if (threatened) drawTextR(String(Math.ceil(c.threat.eta)), cx + PW / 2 - 4, cy, AMBER);
  });
  y += 22;
  drawText('CITIES LOST ' + w.citiesLost + ' OF ' + TUNE.citiesToLose, X, y, w.citiesLost ? AMBER : DIM);
  y += 9;

  // Machine
  line(X, y, X + PW, y, DIM);
  y += 3;
  drawText('MACHINE', X, y, DIM);
  drawTextR('CREWS ' + crewsFree(m, w) + '/' + w.mods.crews, X + PW, y, BRIGHT);
  y += 8;
  for (const key of ['tube', 'core', 'modem']) {
    const f = m.faults.find((g) => g.sys === key);
    let state = 'OK';
    let c = DIM;
    if (f && f.phase === 'warn') { state = 'WARNING'; c = blink ? AMBER : DIM; }
    else if (f) { state = 'FAULT ' + Math.max(0, Math.ceil(f.dur - f.t)) + 'S'; c = AMBER; }
    disc(X + 2, y + 2, 2, c);
    drawText(SYSTEMS[key].name, X + 7, y, f ? BRIGHT : DIM);
    drawText(state, X + 34, y, c === DIM ? DIM : AMBER);
    if (f && f.crew != null) {
      const bx = X + PW - 30;
      frame(bx, y, 30, 5, DIM);
      rect(bx + 1, y + 1, Math.round(28 * Math.min(1, f.crew / f.repairTime)), 3, BRIGHT);
    }
    y += 7;
  }
  drawText('X CREW  K KICK CABINET', X, y, DIM);
  y += 9;

  // Teletype
  line(X, y, X + PW, y, DIM);
  y += 2;
  const ttTop = y;
  const ttRows = Math.floor((H - 3 - ttTop) / 7);
  const shown = tt.lines.slice();
  if (tt.cur) {
    let left = Math.floor(tt.curPos);
    tt.cur.rows.forEach((r, k) => {
      const n = Math.max(0, Math.min(r.length, left));
      left -= r.length;
      shown.push({ text: r.slice(0, n), who: tt.cur.who, nameLen: k === 0 ? tt.cur.name.length + 1 : 0, live: true, cursor: n < r.length && n >= 0 && left < 0 && left + r.length >= 0 });
    });
  }
  const vis = shown.slice(-ttRows);
  vis.forEach((l, k) => {
    const ly = ttTop + k * 7;
    const recent = l.live || k >= vis.length - 3;
    if (l.nameLen) {
      drawText(l.text.slice(0, l.nameLen), X, ly, AMBER);
      drawText(l.text.slice(l.nameLen), X + l.nameLen * 4, ly, recent ? BRIGHT : DIM);
    } else drawText(l.text, X, ly, recent ? BRIGHT : DIM);
    if (l.cursor && (Math.floor(now * 6) & 1)) rect(X + l.text.length * 4, ly, 3, 5, DIM);
  });
}

// Minutes to midnight: starts at 7, falls with every disaster, creeps back with kills.
export function doomsdayMinutes(w) {
  const s = w.stats;
  const m = 7 - s.citiesLost * 1.5 - s.airliners * 1 - s.nukes * 0.25 - s.hits * 0.25 + Math.min(2, s.bombers * 0.02);
  return Math.max(0.5, Math.round(m * 2) / 2);
}

function drawDoomsday(cx, cy, mins, now) {
  arc(cx, cy, 8, DIM);
  // Minute hand: 60 min = full turn; it shows mins before 12.
  const a = -Math.PI / 2 - (mins / 60) * Math.PI * 2;
  line(cx, cy, cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, mins < 3 ? AMBER : BRIGHT);
  line(cx, cy, cx, cy - 4, BRIGHT); // hour hand at twelve
  pset(cx, cy - 8, AMBER);
}

export { ditherRect, drawTextC, WARN_TIME };
