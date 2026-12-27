// The console beside the scope: heroism, cities, both tiers of jets, rockets,
// the toys, the big red button, the tube bank and the telephone or teletype.
// America's is more tube. The Soviet one is a MiG cockpit: turquoise paint, with
// everything that glows set into a black instrument window.

import {
  BG, DIM, MID, AMBER, RED, WHITE, DKRED, DKAMBER, CRIMSON, FLAG, TAN, CREAM, BRICK, OCHRE,
  TURQ, TURQ_DEEP, TURQ_LIGHT, INK, INK_RED,
  rect, frame, line, arc, pset, disc, ellipse, ditherRect, shadeArea,
} from './render.js';
import { drawText, drawTextC, drawTextR, textWidth, wrap, clock } from './font.js';
import { drawPortrait, CAST } from './portraits.js';
import { NIGHTS } from './story.js';
import { RING_SECONDS } from './phone.js';
import { ROLL_SPAN } from './gags.js';
import { BIG } from './arsenal.js';
import { TUNE, jetName, missileName, isAirborne, rearmTime, coolantDry, tubesDead } from './units.js';
import { SIDE } from './side.js';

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
      this.queue.push({ text: name + ':', color: AMBER, head: true });
      for (const r of rows) this.queue.push({ text: ' ' + r, color: CREAM });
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
        out.push({ ...this.cur, text: this.cur.text.slice(0, Math.floor(this.typed)) });
        if (out.length > TELE_ROWS) out.shift();
      }
      return out;
    },
  };
}

// ---------------------------------------------------------------- layout

// Six short-range slots on one row, two long-range slots on the next, matching
// the order of g.fighters.
export const PANEL = {
  pause: { x: 618, y: 19, w: 16, h: 12 },
  jets: [
    ...Array.from({ length: 6 }, (_, i) => ({ x: 470 + i * 27, y: 99, w: 26, h: 24 })),
    ...Array.from({ length: 2 }, (_, i) => ({ x: 470 + i * 42, y: 125, w: 40, h: 24 })),
  ],
  coffee: { x: 408, y: 171, w: 111, h: 21 },
  ping: { x: 523, y: 171, w: 111, h: 21 },
  big: { x: 408, y: 195, w: 226, h: 41 },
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

// What things are painted when they sit straight on the console's face.
const PAINT = {
  usa: {
    face: CRIMSON, ink: CREAM, label: TAN, off: BRICK, note: OCHRE, key: AMBER,
    good: AMBER, bad: RED, edge: OCHRE, quiet: BRICK, hint: BRICK, windows: false,
  },
  ussr: {
    face: TURQ, ink: INK, label: INK, off: TURQ_DEEP, note: INK, key: INK,
    good: INK, bad: INK_RED, edge: INK, quiet: INK, hint: TAN, windows: true,
  },
};
let paint = PAINT.usa;

// A black instrument window with a screw at each corner. Only the cockpit has them.
function well(x, y, w, h) {
  if (!paint.windows) return;
  rect(x, y, w, h, BG);
  rect(x, y, w, 1, TURQ_DEEP);
  rect(x, y, 1, h, TURQ_DEEP);
  rect(x, y + h, w, 1, TURQ_LIGHT);
  rect(x + w, y, 1, h + 1, TURQ_LIGHT);
  for (const [px, py] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) pset(px, py, TURQ_DEEP);
}

const rule = (y) => {
  if (!paint.windows) rect(404, y, 232, 1, BRICK);
  else {
    rect(404, y, 232, 1, TURQ_DEEP);
    rect(404, y + 1, 232, 1, TURQ_LIGHT);
  }
};

// The dark behind a button, in a window or straight on the face.
const buttonBack = () => (paint.windows ? BG : CRIMSON);

function button(r, hot, enabled = true, color = AMBER) {
  if (hot && enabled) rect(r.x, r.y, r.w, r.h, color);
  else {
    rect(r.x, r.y, r.w, r.h, buttonBack());
    frame(r.x, r.y, r.w, r.h, enabled ? color : BRICK);
  }
  return hot && enabled ? CRIMSON : enabled ? CREAM : BRICK;
}

// Nose to the right. The long-range jet is longer, with twin fins.
function jetIcon(x, y, c, type) {
  if (type === 'longjet') {
    rect(x + 2, y + 5, 19, 3, c);
    line(x + 21, y + 6, x + 23, y + 6, c);
    line(x + 14, y + 5, x + 8, y, c);
    line(x + 14, y + 7, x + 8, y + 12, c);
    line(x + 8, y, x + 6, y, c);
    line(x + 8, y + 12, x + 6, y + 12, c);
    line(x + 5, y + 5, x + 1, y + 1, c);
    line(x + 5, y + 7, x + 1, y + 11, c);
    line(x + 10, y + 5, x + 9, y + 3, c);
    return;
  }
  line(x + 2, y + 6, x + 17, y + 6, c);
  line(x + 2, y + 7, x + 15, y + 7, c);
  line(x + 11, y + 6, x + 5, y + 1, c);
  line(x + 11, y + 7, x + 5, y + 12, c);
  line(x + 2, y + 6, x + 2, y + 3, c);
  pset(x + 7, y + 5, c);
  pset(x + 7, y + 8, c);
}

function drawHeader(g, ui) {
  const at = SIDE.art.brand();
  drawText(clock(g.time), at.x, at.y, paint.label);
  drawTextR(g.diff.name, RIGHT, 5, paint.label);
  const night = NIGHTS[g.night - 1];
  drawText(night.title, X, 23, paint.ink);
  const hot = inside(PANEL.pause, ui.mouse.x, ui.mouse.y);
  const ink = button(PANEL.pause, hot);
  rect(PANEL.pause.x + 5, PANEL.pause.y + 3, 2, 6, ink);
  rect(PANEL.pause.x + 9, PANEL.pause.y + 3, 2, 6, ink);
  rule(34);
}

function drawScore(g, ui) {
  drawText(SIDE.text.score, X, 39, paint.label);
  well(504, 36, 132, 23);
  const figures = paint.windows ? RIGHT - 2 : RIGHT;
  if (hidden(g, 'score')) {
    drawTextR('?????', figures, 38, RED, 3);
    drawText('TAKEN!', X, 50, paint.bad);
  } else {
    drawTextR(String(Math.floor(g.score)), figures, 38, ui.scoreBump > 0 ? WHITE : AMBER, 3);
    if (g.triple > 0) drawText('TRIPLE X' + g.triple, X, 50, paint.good);
  }
  rule(60);
}

function drawCities(g, ui) {
  const now = ui.now;
  g.cities.forEach((c, i) => {
    const x = X + (i % 2) * 116;
    const y = 64 + Math.floor(i / 2) * 11;
    const w = 110;
    if (!c.alive) {
      drawText(c.name, x, y, paint.off);
      line(x, y + 3, x + textWidth(c.name), y + 3, paint.bad);
      drawTextR(SIDE.text.cityDead, x + w, y, paint.bad);
      return;
    }
    const th = ui.threats.find((t) => t.city === i);
    if (th) well(x - 2, y - 1, w + 3, 9);    // a threatened city lights up
    const col = th && th.critical ? (Math.floor(now * 6) & 1 ? RED : AMBER) : th ? AMBER : paint.label;
    drawText(c.name, x, y, col);
    drawTextR(c.hp > 1 ? 'OK+' : 'OK', x + w, y, th ? col : paint.ink);
  });
  rule(96);
}

const JET_STATE = { ready: 'RDY', out: 'OUT', strain: 'HIGH', id: 'LOOK', rtb: 'HOME', rearm: 'ARM', lost: 'LOST' };

function drawJet(g, ui, f, r) {
  const s = f.state;
  const dry = f.type === 'longjet' && coolantDry(g) && (s === 'ready' || s === 'rearm');
  const color = dry ? RED : s === 'ready' ? AMBER : s === 'rtb' ? TAN : s === 'rearm' ? OCHRE : s === 'lost' ? BRICK : CREAM;
  const hot = isAirborne(f) && inside(r, ui.mouse.x, ui.mouse.y);
  if (hot) frame(r.x, r.y - 1, r.w, r.h + 1, AMBER);
  const long = f.type === 'longjet';
  jetIcon(r.x + Math.round((r.w - (long ? 24 : 18)) / 2), r.y, color, f.type);
  drawTextC(dry ? 'DRY' : JET_STATE[s] || s, r.x + r.w / 2 + 1, r.y + 14, color);
  if (s === 'rearm' || s === 'lost') {
    const total = s === 'lost' ? TUNE.replaceFighter : rearmTime(g, f.type);
    rect(r.x + 3, r.y + 22, (r.w - 6) * Math.max(0, Math.min(1, 1 - f.timer / total)), 1, AMBER);
  }
}

function drawDefense(g, ui) {
  const label = (key, name, y, on, note) => {
    drawText(key, X, y, on ? paint.key : paint.off);
    drawText(name, X + 11, y, on ? paint.ink : paint.off);
    if (note) drawText(note, X + 11, y + 10, paint.note);
  };
  well(465, 98, 170, 52);
  well(465, 152, 170, 14);
  const free = (type) => g.fighters.some((f) => f.type === type && f.state === 'ready');
  label('1', jetName(g, 'shortjet'), 102, free('shortjet'), 'SHORT');
  label('2', jetName(g, 'longjet'), 128, free('longjet') && !coolantDry(g), 'LONG');
  g.fighters.forEach((f, i) => {
    const r = PANEL.jets[i];
    if (r) drawJet(g, ui, f, r);
  });

  drawText('3', X, 156, g.missileStock ? paint.key : paint.off);
  drawText(missileName(g), X + 11, 156, g.missileStock ? paint.ink : paint.off);
  for (let i = 0; i < g.missileMax && i < 12; i++) {
    const x = 470 + i * 13;
    const full = i < g.missileStock;
    const c = full ? AMBER : BRICK;
    if (full) rect(x + 2, 155, 4, 9, c);
    else frame(x + 2, 155, 4, 9, c);
    pset(x + 3, 153, c);
    pset(x + 4, 153, c);
    rect(x + 1, 154, 6, 1, c);
    pset(x + 1, 164, c);
    pset(x + 6, 164, c);
    if (i === g.missileStock) {
      const u = g.restockT / (TUNE.restock * (g.ups.has('stock') ? 0.7 : 1));
      rect(x + 2, 164 - 9 * u, 4, 9 * u, OCHRE);
    }
  }
  rule(168);
}

function drawToys(g, ui) {
  if (hidden(g, 'toys')) {
    well(X, 171, 225, 20);
    frame(X, 171, 226, 21, BRICK);
    drawTextC(SIDE.text.toysHidden, X + 113, 178, RED);
    return;
  }
  const draw = (r, key, label, n, active) => {
    const hot = inside(r, ui.mouse.x, ui.mouse.y);
    const lit = hot && (n > 0 || active);
    const ink = button(r, hot, n > 0 || active);
    drawText(key, r.x + 5, r.y + 7, lit ? CRIMSON : n > 0 ? AMBER : BRICK);
    drawText(label, r.x + 16, r.y + 7, ink);
    for (let i = 0; i < n && i < 6; i++) rect(r.x + r.w - 9 - i * 7, r.y + 6, 5, 8, lit ? CRIMSON : AMBER);
  };
  draw(PANEL.coffee, 'C', g.coffee > 0 ? SIDE.text.brewing : SIDE.text.coffee, g.charges.coffee, g.coffee > 0);
  draw(PANEL.ping, 'V', SIDE.text.ping, g.charges.ping, false);
  if (g.coffee > 0) {
    const max = g.ups.has('brewer') ? 10 : 6;
    rect(PANEL.coffee.x + 2, PANEL.coffee.y + PANEL.coffee.h - 3, (PANEL.coffee.w - 4) * Math.min(1, g.coffee / max), 2, WHITE);
  }
}

function drawBigButton(g, ui) {
  const r = PANEL.big;
  const now = ui.now;
  const hot = inside(r, ui.mouse.x, ui.mouse.y);
  const need = g.diff.need * (g.ups.has('budget') ? 0.7 : 1);
  if (!g.big) {
    well(r.x, r.y, r.w - 1, r.h - 1);
    frame(r.x, r.y, r.w, r.h, BRICK);
    drawTextC('BIG RED BUTTON', r.x + r.w / 2, r.y + 5, TAN);
    const n = 20;
    const fill = Math.floor(Math.min(1, g.meter / need) * n);
    for (let i = 0; i < n; i++) {
      const x = r.x + 13 + i * 10;
      if (i < fill) rect(x, r.y + 16, 8, 10, i > 15 ? RED : AMBER);
      else frame(x, r.y + 16, 8, 10, BRICK);
    }
    drawTextC(SIDE.text.bigFill, r.x + r.w / 2, r.y + 30, paint.hint);
    return;
  }
  const big = BIG[g.big];
  if (ui.armed) {
    const on = Math.floor(now * 8) & 1;
    rect(r.x, r.y, r.w, r.h, on ? RED : DKRED);
    frame(r.x, r.y, r.w, r.h, WHITE);
    drawTextC('FIRE!', r.x + r.w / 2, r.y + 5, WHITE, 3);
    drawTextC('CLICK AGAIN OR PRESS X', r.x + r.w / 2, r.y + 30, WHITE);
    return;
  }
  // loaded: a hazard-striped cover over the button
  rect(r.x, r.y, r.w, r.h, FLAG);
  for (let i = 0; i < r.w; i += 1) {
    if (((i + Math.floor(now * 24)) % 14) < 7) {
      rect(r.x + i, r.y, 1, 4, AMBER);
      rect(r.x + i, r.y + r.h - 4, 1, 4, AMBER);
    }
  }
  frame(r.x, r.y, r.w, r.h, hot ? WHITE : AMBER);
  drawTextC(big.name, r.x + r.w / 2, r.y + 6, Math.floor(now * 3) & 1 ? WHITE : AMBER, textWidth(big.name, 2) > r.w - 8 ? 1 : 2);
  drawTextC(big.hint, r.x + r.w / 2, r.y + 22, CREAM);
  drawTextC(hot ? 'CLICK TO LIFT THE COVER' : 'LOADED! CLICK OR PRESS X', r.x + r.w / 2, r.y + 30, hot ? WHITE : AMBER);
}

function drawTube(r, i, now, broken, dead) {
  const x = r.x + 2;
  const y = r.y + 1;
  const glass = broken ? RED : dead ? BRICK : MID;
  // glass envelope
  ellipse(x + 5, y + 6, 5, 6, glass);
  rect(x, y + 6, 11, 14, BG);
  line(x, y + 6, x, y + 19, glass);
  line(x + 10, y + 6, x + 10, y + 19, glass);
  rect(x - 1, y + 20, 13, 3, DIM);
  for (const p of [2, 5, 8]) rect(x + p, y + 23, 1, 3, DIM);
  if (broken) {
    const on = Math.floor(now * 12) & 1;
    ditherRect(x + 1, y + 3, 9, 16, on ? RED : AMBER, 0.6);
    line(x + 2, y + 16, x + 8, y + 6, WHITE);
    for (let k = 0; k < 3; k++) {
      const u = (now * 0.9 + k / 3) % 1;
      disc(x + 5 + Math.sin(u * 7 + k) * 4, y - u * 13, 1 + u * 2, TAN, 1 - u);
    }
  } else if (dead) {
    // cold filament, and now and then one last spark
    line(x + 4, y + 15, x + 4, y + 8, BRICK);
    line(x + 6, y + 15, x + 6, y + 8, BRICK);
    if (Math.sin(now * 23 + i * 9) > 0.96) pset(x + 5, y + 8, WHITE);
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
  drawText('MACHINE ROOM', X, 242, paint.label);
  const out = Math.round(g.tubeFail * 10);
  const blink = Math.floor(now * 4) & 1 ? paint.bad : paint.good;
  if (out) drawTextR(out >= 10 ? 'ALL TUBES OUT' : out + ' OF 10 TUBES OUT', RIGHT, 242, blink);
  else if (gag) drawTextR(SIDE.text.trouble[gag.type], RIGHT, 242, blink);
  else drawTextR(SIDE.text.machineOk, RIGHT, 242, paint.quiet);

  well(404, 251, 154, 31);
  const dead = new Set(g.tubeOrder.slice(0, out));
  PANEL.tubes.forEach((r, i) => drawTube(r, i, now, !!(gag && gag.type === 'tube' && gag.tube === i), dead.has(i)));

  const r = PANEL.smack;
  const rolling = gag && gag.type === 'roll';
  const sweet = rolling && (g.roll < 30 || g.roll > ROLL_SPAN - 30);
  const hot = inside(r, ui.mouse.x, ui.mouse.y);
  const jolt = ui.smackAge < 0.15 ? Math.round(Math.sin(ui.smackAge * 120) * 2) : 0;
  const x = r.x + jolt;
  rect(x, r.y, r.w, r.h, sweet ? WHITE : hot ? DKAMBER : buttonBack());
  frame(x, r.y, r.w, r.h, rolling ? (Math.floor(now * 8) & 1 ? RED : AMBER) : BRICK);
  for (const [dx, dy] of [[3, 3], [r.w - 5, 3], [3, r.h - 5], [r.w - 5, r.h - 5]]) rect(x + dx, r.y + dy, 2, 2, TAN);
  drawTextC(sweet ? 'NOW!' : 'SMACK', x + r.w / 2, r.y + (rolling ? 7 : 8), sweet ? RED : rolling ? AMBER : TAN, sweet ? 2 : 1);
  if (!sweet) drawTextC('HERE', x + r.w / 2, r.y + (rolling ? 16 : 17), rolling ? AMBER : TAN);
  if (rolling && !sweet) {
    // where the picture is: smack as the marker reaches either end
    const u = g.roll / ROLL_SPAN;
    rect(x + 8, r.y + r.h - 4, r.w - 16, 1, BRICK);
    rect(x + 8 + (r.w - 19) * u, r.y + r.h - 6, 3, 4, AMBER);
  }
  rule(285);
}

function drawPhone(g, ui) {
  const { def, t } = g.call;
  const now = ui.now;
  const shaking = t > RING_SECONDS - 1.2 ? Math.round(Math.sin(now * 60)) : 0;
  const ring = Math.floor(now * 6) & 1;
  well(404, 288, 231, 109);
  frame(404 + shaking, 288, 232, 110, ring ? AMBER : TAN);
  // handset
  const hx = 414 + shaking;
  arc(hx + 4, 297, 5, AMBER, Math.PI, Math.PI * 2);
  disc(hx - 1, 298, 2, AMBER);
  disc(hx + 9, 298, 2, AMBER);
  drawText(CAST[def.who].name, 430 + shaking, 293, AMBER);
  drawTextR(Math.ceil(t) + 'S', 630 + shaking, 293, t < 4 ? RED : TAN);
  drawPortrait(def.who, 412 + shaking, 308, 2);
  wrap(def.line, 30).slice(0, 6).forEach((l, i) => drawText(l, 452 + shaking, 308 + i * 10, CREAM));
  for (const [r, key, opt] of [[PANEL.yes, 'Y', def.a], [PANEL.no, 'N', def.b]]) {
    const hot = inside(r, ui.mouse.x, ui.mouse.y);
    const ink = button(r, hot);
    drawText(key, r.x + 4, r.y + 7, hot ? CRIMSON : AMBER);
    drawText(opt.label, r.x + 14, r.y + 7, ink);
  }
  rect(408, 393, 226 * (t / RING_SECONDS), 2, t < 4 ? RED : AMBER);
}

function drawTeletype(g, ui) {
  well(404, 288, 231, 109);
  if (hidden(g, 'news')) {
    for (let i = 0; i < 260; i++) pset(406 + Math.random() * 228, 290 + Math.random() * 106, BRICK);
    rect(440, 334, 160, 14, buttonBack());
    frame(440, 334, 160, 14, RED);
    drawTextC('THE TELETYPE IS GONE', 520, 338, RED);
    return;
  }
  // The newest message is bright; everything above it has been read.
  const rows = ui.tele.rows();
  const latest = rows.map((r) => !!r.head).lastIndexOf(true);
  rows.forEach((r, i) => {
    const old = i < latest;
    drawText(r.text, X, 292 + i * 10.6, old ? (r.head ? OCHRE : TAN) : r.color);
  });
}

export function drawPanel(g, ui) {
  paint = PAINT[SIDE.id];
  rect(400, 0, 240, 400, paint.face);
  rect(400, 0, 1, 400, AMBER);
  rect(402, 0, 1, 400, paint.edge);
  drawHeader(g, ui);
  drawScore(g, ui);
  drawCities(g, ui);
  drawDefense(g, ui);
  drawToys(g, ui);
  drawBigButton(g, ui);
  rule(238);
  // The console goes dim with the tubes. The machine room, which shows why, and
  // the telephone and teletype, which run on something older, do not.
  if (g.tubeFail > 0.01) {
    shadeArea(403, 0, 237, 237, g.tubeFail * 1.2, tubesDead(g) ? (g.tubeFail - 0.7) * 1.8 : 0);
  }
  drawMachine(g, ui);
  if (g.call) drawPhone(g, ui);
  else drawTeletype(g, ui);
  SIDE.art.mark(401, 200, SIDE.id === 'usa' ? 2 : 4, AMBER);
}
