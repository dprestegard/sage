// The console beside the scope: score, cities, what you have left to throw, the
// toys, the big red button, the tube bank and the telephone or teletype.

import {
  BG, DIM, MID, BRIGHT, AMBER, RED, CYAN, WHITE, DKRED, DKAMBER, rect, frame, line, arc, pset,
  disc, ellipse, diamond, ditherRect,
} from './render.js';
import { drawText, drawTextC, drawTextR, textWidth, wrap, clock } from './font.js';
import { drawPortrait, CAST } from './portraits.js';
import { NIGHTS } from './story.js';
import { RING_SECONDS } from './phone.js';
import { ROLL_SPAN } from './gags.js';
import { BIG } from './arsenal.js';
import { TUNE, fighterName, missileName, isAirborne } from './units.js';

const X = 408;
const RIGHT = 634;

// ---------------------------------------------------------------- teletype

const TELE_CHARS = 37;
const TELE_ROWS = 10;

export function createTeletype() {
  return {
    done: [],       // {text, color} rows already printed
    queue: [],      // rows waiting
    cur: null,
    typed: 0,
    say(who, text) {
      const name = CAST[who] ? CAST[who].name : who;
      const rows = wrap(text, TELE_CHARS - 1);
      this.queue.push({ text: name + ':', color: AMBER });
      for (const r of rows) this.queue.push({ text: ' ' + r, color: BRIGHT });
      // Never fall far behind: old news is printed at once.
      while (this.queue.length > 14) this.done.push(this.queue.shift());
      if (this.done.length > 40) this.done.splice(0, this.done.length - 40);
    },
    // Returns true when the printer clacks.
    update(dt) {
      if (!this.cur) {
        if (!this.queue.length) return false;
        this.cur = this.queue.shift();
        this.typed = 0;
      }
      const before = Math.floor(this.typed);
      this.typed += dt * (this.queue.length > 4 ? 140 : 60);
      if (this.typed >= this.cur.text.length) {
        this.done.push(this.cur);
        if (this.done.length > 40) this.done.shift();
        this.cur = null;
      }
      return Math.floor(this.typed) !== before && Math.floor(this.typed) % 2 === 0;
    },
    reset() {
      this.done = [];
      this.queue = [];
      this.cur = null;
    },
    rows() {
      const out = this.done.slice(-TELE_ROWS);
      if (this.cur) {
        out.push({ text: this.cur.text.slice(0, Math.floor(this.typed)), color: this.cur.color });
        if (out.length > TELE_ROWS) out.shift();
      }
      return out;
    },
  };
}

// ---------------------------------------------------------------- layout

export const PANEL = {
  pause: { x: 618, y: 19, w: 16, h: 12 },
  jets: Array.from({ length: 4 }, (_, i) => ({ x: 480 + i * 39, y: 110, w: 35, h: 16 })),
  coffee: { x: 408, y: 154, w: 111, h: 22 },
  ping: { x: 523, y: 154, w: 111, h: 22 },
  big: { x: 408, y: 184, w: 226, h: 50 },
  tubes: Array.from({ length: 10 }, (_, i) => ({ x: 407 + i * 15, y: 253, w: 14, h: 28 })),
  smack: { x: 562, y: 251, w: 72, h: 30 },
  yes: { x: 408, y: 370, w: 112, h: 21 },
  no: { x: 522, y: 370, w: 112, h: 21 },
};

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const hidden = (g, item) => !!(g.gag && g.gag.type === 'abduct' && g.gag.item === item);

export function panelHit(g, x, y) {
  if (x < 400) return null;
  if (inside(PANEL.pause, x, y)) return { type: 'pause' };
  if (g.call) {
    if (inside(PANEL.yes, x, y)) return { type: 'answer', which: 'a' };
    if (inside(PANEL.no, x, y)) return { type: 'answer', which: 'b' };
  }
  if (!hidden(g, 'toys')) {
    if (inside(PANEL.coffee, x, y)) return { type: 'coffee' };
    if (inside(PANEL.ping, x, y)) return { type: 'ping' };
  }
  if (inside(PANEL.big, x, y)) return { type: 'big' };
  const tube = PANEL.tubes.findIndex((r) => inside(r, x, y));
  if (tube >= 0) return { type: 'tube', tube };
  if (inside(PANEL.smack, x, y)) return { type: 'smack' };
  const jet = PANEL.jets.findIndex((r) => inside(r, x, y));
  if (jet >= 0 && g.fighters[jet] && isAirborne(g.fighters[jet])) return { type: 'fighter', id: g.fighters[jet].id };
  return { type: 'chassis' };
}

// ---------------------------------------------------------------- pieces

const rule = (y) => rect(404, y, 232, 1, DIM);

function button(r, hot, enabled = true, color = AMBER) {
  if (hot && enabled) rect(r.x, r.y, r.w, r.h, color);
  else {
    rect(r.x, r.y, r.w, r.h, BG);
    frame(r.x, r.y, r.w, r.h, enabled ? color : DIM);
  }
  return hot && enabled ? BG : enabled ? BRIGHT : DIM;
}

function jetIcon(x, y, c) {
  // nose to the right
  line(x + 2, y + 6, x + 17, y + 6, c);
  line(x + 2, y + 7, x + 15, y + 7, c);
  line(x + 11, y + 6, x + 5, y + 1, c);
  line(x + 11, y + 7, x + 5, y + 12, c);
  line(x + 2, y + 6, x + 2, y + 3, c);
  pset(x + 7, y + 5, c);
  pset(x + 7, y + 8, c);
}

function drawHeader(g, ui) {
  drawText('SAGE', X, 5, AMBER, 2);
  drawText('AN/FSQ-7', X + 54, 5, MID);
  drawTextR(g.diff.name, RIGHT, 5, MID);
  drawText(clock(g.time), X + 54, 14, MID);
  const night = NIGHTS[g.night - 1];
  drawText(night.title, X, 23, BRIGHT);
  const hot = inside(PANEL.pause, ui.mouse.x, ui.mouse.y);
  const ink = button(PANEL.pause, hot);
  rect(PANEL.pause.x + 5, PANEL.pause.y + 3, 2, 6, ink);
  rect(PANEL.pause.x + 9, PANEL.pause.y + 3, 2, 6, ink);
  rule(35);
}

function drawScore(g, ui) {
  drawText('SCORE', X, 40, MID);
  if (hidden(g, 'score')) {
    drawTextR('?????', RIGHT, 39, RED, 3);
    drawText('TAKEN!', X, 51, RED);
  } else {
    drawTextR(String(Math.floor(g.score)), RIGHT, 39, ui.scoreBump > 0 ? WHITE : AMBER, 3);
    if (g.triple > 0) drawText('TRIPLE X' + g.triple, X, 51, AMBER);
  }
  rule(63);
}

function drawCities(g, ui) {
  const now = ui.now;
  g.cities.forEach((c, i) => {
    const x = X + (i % 2) * 118;
    const y = 68 + Math.floor(i / 2) * 12;
    const w = 108;
    if (!c.alive) {
      drawText(c.name, x, y, DKRED);
      line(x, y + 3, x + textWidth(c.name), y + 3, RED);
      drawTextR('ASH', x + w, y, RED);
      return;
    }
    const th = ui.threats.find((t) => t.city === i);
    const col = th && th.critical ? (Math.floor(now * 6) & 1 ? RED : AMBER) : th ? AMBER : MID;
    drawText(c.name, x, y, col);
    drawTextR(c.hp > 1 ? 'OK+' : 'OK', x + w, y, th ? col : CYAN);
  });
  rule(104);
}

const JET_STATE = { ready: 'READY', out: 'OUT', strain: 'CLIMB', id: 'LOOK', attack: 'GUNS', rtb: 'HOME', rearm: 'ARM', lost: 'LOST' };

function drawDefense(g, ui) {
  drawText('1', X, 115, AMBER);
  drawText(fighterName(g), X + 11, 115, MID);
  g.fighters.forEach((f, i) => {
    const r = PANEL.jets[i];
    if (!r) return;
    const s = f.state;
    const color = s === 'ready' ? AMBER : s === 'rtb' ? MID : s === 'rearm' ? DIM : s === 'lost' ? DKRED : BRIGHT;
    const hot = isAirborne(f) && inside(r, ui.mouse.x, ui.mouse.y);
    if (hot) frame(r.x, r.y - 1, r.w, r.h + 2, AMBER);
    jetIcon(r.x + 8, r.y - 1, color);
    drawTextC(JET_STATE[s] || s, r.x + r.w / 2, r.y + 13, color);
    if (s === 'rearm' || s === 'lost') {
      const total = s === 'lost' ? TUNE.replaceFighter : TUNE.rearm * (g.ups.has('hangars') ? 0.5 : 1);
      rect(r.x + 3, r.y + 21, (r.w - 6) * Math.max(0, 1 - f.timer / total), 1, MID);
    }
  });

  drawText('2', X, 137, g.missileStock ? AMBER : DIM);
  drawText(missileName(g), X + 11, 137, MID);
  for (let i = 0; i < g.missileMax && i < 11; i++) {
    const x = 484 + i * 13;
    const full = i < g.missileStock;
    const c = full ? AMBER : DIM;
    if (full) rect(x + 2, 136, 4, 9, c);
    else frame(x + 2, 136, 4, 9, c);
    pset(x + 3, 134, c);
    pset(x + 4, 134, c);
    rect(x + 1, 135, 6, 1, c);
    pset(x + 1, 145, c);
    pset(x + 6, 145, c);
    if (i === g.missileStock) {
      const u = g.restockT / (TUNE.restock * (g.ups.has('contract') ? 0.7 : 1));
      rect(x + 2, 145 - 9 * u, 4, 9 * u, MID);
    }
  }
  rule(149);
}

function drawToys(g, ui) {
  if (hidden(g, 'toys')) {
    frame(X, 154, 226, 22, DIM);
    drawTextC('A SAUCER HAS YOUR COFFEE', X + 113, 162, RED);
    rule(179);
    return;
  }
  const draw = (r, key, label, n, active) => {
    const hot = inside(r, ui.mouse.x, ui.mouse.y);
    const ink = button(r, hot, n > 0 || active);
    drawText(key, r.x + 5, r.y + 8, hot && n > 0 ? BG : n > 0 ? AMBER : DIM);
    drawText(label, r.x + 16, r.y + 8, ink);
    for (let i = 0; i < n && i < 6; i++) rect(r.x + r.w - 9 - i * 7, r.y + 7, 5, 8, hot && n > 0 ? BG : AMBER);
  };
  draw(PANEL.coffee, 'C', g.coffee > 0 ? 'BREWING' : 'COFFEE', g.charges.coffee, g.coffee > 0);
  draw(PANEL.ping, 'V', 'PING', g.charges.ping, false);
  if (g.coffee > 0) {
    const max = g.ups.has('percolator') ? 10 : 6;
    rect(PANEL.coffee.x + 2, PANEL.coffee.y + PANEL.coffee.h - 3, (PANEL.coffee.w - 4) * (g.coffee / max), 2, WHITE);
  }
  rule(179);
}

function drawBigButton(g, ui) {
  const r = PANEL.big;
  const now = ui.now;
  const hot = inside(r, ui.mouse.x, ui.mouse.y);
  const need = g.diff.need * (g.ups.has('earmark') ? 0.7 : 1);
  if (!g.big) {
    frame(r.x, r.y, r.w, r.h, DIM);
    drawTextC('BIG RED BUTTON', r.x + r.w / 2, r.y + 8, MID);
    const n = 20;
    const fill = Math.floor(Math.min(1, g.meter / need) * n);
    for (let i = 0; i < n; i++) {
      const x = r.x + 13 + i * 10;
      if (i < fill) rect(x, r.y + 22, 8, 10, i > 15 ? RED : AMBER);
      else frame(x, r.y + 22, 8, 10, DIM);
    }
    drawTextC('SHOOT THINGS TO FUND IT', r.x + r.w / 2, r.y + 38, DIM);
    return;
  }
  const big = BIG[g.big];
  if (ui.armed) {
    const on = Math.floor(now * 8) & 1;
    rect(r.x, r.y, r.w, r.h, on ? RED : DKRED);
    frame(r.x, r.y, r.w, r.h, WHITE);
    drawTextC('FIRE!', r.x + r.w / 2, r.y + 9, WHITE, 3);
    drawTextC('CLICK AGAIN OR PRESS X', r.x + r.w / 2, r.y + 36, WHITE);
    return;
  }
  // loaded: a hazard-striped cover over the button
  rect(r.x, r.y, r.w, r.h, BG);
  for (let i = 0; i < r.w; i += 1) {
    if (((i + Math.floor(now * 24)) % 14) < 7) {
      rect(r.x + i, r.y, 1, 4, AMBER);
      rect(r.x + i, r.y + r.h - 4, 1, 4, AMBER);
    }
  }
  frame(r.x, r.y, r.w, r.h, hot ? WHITE : AMBER);
  drawTextC(big.name, r.x + r.w / 2, r.y + 9, Math.floor(now * 3) & 1 ? WHITE : AMBER, big.name.length > 17 ? 1 : 2);
  drawTextC(big.hint, r.x + r.w / 2, r.y + 26, BRIGHT);
  drawTextC(hot ? 'CLICK TO LIFT THE COVER' : 'LOADED! CLICK OR PRESS X', r.x + r.w / 2, r.y + 37, hot ? WHITE : MID);
}

function drawTube(r, i, now, broken) {
  const x = r.x + 2;
  const y = r.y + 1;
  // glass envelope
  ellipse(x + 5, y + 6, 5, 6, broken ? RED : MID);
  rect(x, y + 6, 11, 14, BG);
  line(x, y + 6, x, y + 19, broken ? RED : MID);
  line(x + 10, y + 6, x + 10, y + 19, broken ? RED : MID);
  rect(x - 1, y + 20, 13, 3, DIM);
  for (const p of [2, 5, 8]) rect(x + p, y + 23, 1, 3, DIM);
  if (broken) {
    const on = Math.floor(now * 12) & 1;
    ditherRect(x + 1, y + 3, 9, 16, on ? RED : AMBER, 0.6);
    line(x + 2, y + 16, x + 8, y + 6, WHITE);
    for (let k = 0; k < 3; k++) {
      const u = (now * 0.9 + k / 3) % 1;
      disc(x + 5 + Math.sin(u * 7 + k) * 4, y - u * 13, 1 + u * 2, MID, 1 - u);
    }
  } else {
    const glow = 0.5 + 0.5 * Math.sin(now * 2 + i * 1.7);
    line(x + 4, y + 15, x + 4, y + 8, DKAMBER);
    line(x + 6, y + 15, x + 6, y + 8, DKAMBER);
    pset(x + 5, y + 8, glow > 0.6 ? AMBER : DKAMBER);
  }
}

function drawMachine(g, ui) {
  const gag = g.gag;
  const now = ui.now;
  drawText('MACHINE ROOM', X, 242, MID);
  if (gag && gag.type === 'tube') drawTextR('PULL THE HOT TUBE', RIGHT, 242, RED);
  else if (gag && gag.type === 'roll') drawTextR('SMACK THE CABINET', RIGHT, 242, RED);
  else if (gag && gag.type === 'moth') drawTextR('MOTH ON THE SCOPE', RIGHT, 242, RED);
  else if (gag && gag.type === 'abduct') drawTextR('CLICK THAT SAUCER', RIGHT, 242, RED);
  else drawTextR('ALL NOMINAL-ISH', RIGHT, 242, DIM);

  PANEL.tubes.forEach((r, i) => drawTube(r, i, now, !!(gag && gag.type === 'tube' && gag.tube === i)));

  const r = PANEL.smack;
  const rolling = gag && gag.type === 'roll';
  const sweet = rolling && (g.roll < 30 || g.roll > ROLL_SPAN - 30);
  const hot = inside(r, ui.mouse.x, ui.mouse.y);
  const jolt = ui.smackAge < 0.15 ? Math.round(Math.sin(ui.smackAge * 120) * 2) : 0;
  const x = r.x + jolt;
  rect(x, r.y, r.w, r.h, sweet ? WHITE : hot ? DKAMBER : BG);
  frame(x, r.y, r.w, r.h, rolling ? (Math.floor(now * 8) & 1 ? RED : AMBER) : DIM);
  for (const [dx, dy] of [[3, 3], [r.w - 5, 3], [3, r.h - 5], [r.w - 5, r.h - 5]]) rect(x + dx, r.y + dy, 2, 2, MID);
  drawTextC(sweet ? 'NOW!' : 'SMACK', x + r.w / 2, r.y + (rolling ? 7 : 8), sweet ? RED : rolling ? AMBER : MID, sweet ? 2 : 1);
  if (!sweet) drawTextC('HERE', x + r.w / 2, r.y + (rolling ? 16 : 17), rolling ? AMBER : MID);
  if (rolling && !sweet) {
    // where the picture is: smack as the marker reaches either end
    const u = g.roll / ROLL_SPAN;
    rect(x + 8, r.y + r.h - 4, r.w - 16, 1, DIM);
    rect(x + 8 + (r.w - 19) * u, r.y + r.h - 6, 3, 4, AMBER);
  }
  rule(285);
}

function drawPhone(g, ui) {
  const { def, t } = g.call;
  const now = ui.now;
  const shaking = t > RING_SECONDS - 1.2 ? Math.round(Math.sin(now * 60)) : 0;
  const ring = Math.floor(now * 6) & 1;
  frame(404 + shaking, 288, 232, 110, ring ? AMBER : MID);
  // handset
  const hx = 414 + shaking;
  arc(hx + 4, 297, 5, AMBER, Math.PI, Math.PI * 2);
  disc(hx - 1, 298, 2, AMBER);
  disc(hx + 9, 298, 2, AMBER);
  drawText(CAST[def.who].name, 430 + shaking, 293, AMBER);
  drawTextR(Math.ceil(t) + 'S', 630 + shaking, 293, t < 4 ? RED : MID);
  drawPortrait(def.who, 412 + shaking, 308, 2);
  wrap(def.line, 30).slice(0, 6).forEach((l, i) => drawText(l, 452 + shaking, 308 + i * 10, BRIGHT));
  for (const [r, key, opt] of [[PANEL.yes, 'Y', def.a], [PANEL.no, 'N', def.b]]) {
    const hot = inside(r, ui.mouse.x, ui.mouse.y);
    const ink = button(r, hot);
    drawText(key, r.x + 4, r.y + 7, hot ? BG : AMBER);
    drawText(opt.label, r.x + 14, r.y + 7, ink);
  }
  rect(408, 393, 226 * (t / RING_SECONDS), 2, t < 4 ? RED : AMBER);
}

function drawTeletype(g, ui) {
  if (hidden(g, 'news')) {
    for (let i = 0; i < 260; i++) pset(406 + Math.random() * 228, 290 + Math.random() * 106, DIM);
    rect(440, 334, 160, 14, BG);
    frame(440, 334, 160, 14, RED);
    drawTextC('THE TELETYPE IS GONE', 520, 338, RED);
    return;
  }
  // The newest message is bright; everything above it has been read.
  const rows = ui.tele.rows();
  const latest = rows.map((r) => r.color).lastIndexOf(AMBER);
  rows.forEach((r, i) => drawText(r.text, X, 292 + i * 10.6, r.color === BRIGHT && i < latest ? MID : r.color));
}

export function drawPanel(g, ui) {
  rect(400, 0, 240, 400, BG);
  rect(400, 0, 1, 400, MID);
  rect(402, 0, 1, 400, DIM);
  drawHeader(g, ui);
  drawScore(g, ui);
  drawCities(g, ui);
  drawDefense(g, ui);
  drawToys(g, ui);
  drawBigButton(g, ui);
  rule(238);
  drawMachine(g, ui);
  if (g.call) drawPhone(g, ui);
  else drawTeletype(g, ui);
  diamond(401, 200, 2, MID);
}
