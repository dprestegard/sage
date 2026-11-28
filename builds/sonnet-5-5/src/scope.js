// The radar scope: sweep and phosphor, blips and trails, the track tag and pop-up
// menu at the blip, edge alerts, corner readouts, and light-gun hit testing.
// Colour rule: BRIGHT is for blips (plus the small tag/menu text). Everything the
// scope draws as background stays DIM; alerts and the player's own weapons are AMBER.

import {
  fb, W, BG, DIM, BRIGHT, AMBER, rect, frame, line, arc, pset, dset, disc, diamond, bayer,
} from './render.js';
import { drawText, drawTextC, drawTextR, textWidth, clock } from './text.js';
import {
  SCOPE, AREA, TUNE, shownPos, isVisible, paintTrack, bearing, dist, isAirborne,
  fighterName, missileName, fighterOption, missileOption, fighterOn, missileOn,
  readyFighters, selectedTrack, selectedFighter, trackById, fighterById, clampToScope, beyondRim,
} from './units.js';
import { SYSTEMS, crewFree } from './machine.js';
import { drawBooms, drawCallouts, drawFlash } from './fx.js';

const { cx, cy, r: R } = SCOPE;
const TAU = Math.PI * 2;
const SWEEP_TAIL = 1.0; // radians of afterglow behind the beam

// ---------------------------------------------------------------- sweep

export function updateSweep(g, dt) {
  const prev = g.sweep;
  const delta = (TAU / g.sweepPeriod) * dt;
  g.sweep = (prev + delta) % TAU;
  for (const t of g.tracks) {
    const rel = (bearing(t.x, t.y) - prev + TAU) % TAU;
    if (rel < delta && (!t.paints.length || g.time - t.paints[0].t > 0.4)) paintTrack(g, t);
  }
}

// Pre-computed polar coordinates of every pixel inside the scope.
const polar = (() => {
  const idx = [];
  const ang = [];
  for (let y = AREA.y; y < AREA.h; y++) {
    for (let x = AREA.x; x < AREA.w; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= R) {
        idx.push(y * W + x);
        let a = Math.atan2(y - cy, x - cx);
        if (a < 0) a += TAU;
        ang.push(a);
      }
    }
  }
  return { idx: Int32Array.from(idx), ang: Float32Array.from(ang) };
})();

function drawSweep(g) {
  const head = g.sweep;
  for (let i = 0; i < polar.idx.length; i++) {
    let behind = head - polar.ang[i];
    if (behind < 0) behind += TAU;
    if (behind >= SWEEP_TAIL) continue;
    const p = polar.idx[i];
    const level = (1 - behind / SWEEP_TAIL) * 0.55;
    if (level > bayer(p % W, (p / W) | 0)) fb[p] = DIM;
  }
  line(cx, cy, cx + Math.cos(head) * (R - 1), cy + Math.sin(head) * (R - 1), DIM);
}

function drawGraticule() {
  arc(cx, cy, R, DIM);
  for (const r of [37, 74, 111]) arc(cx, cy, r, DIM, 0, TAU, 1);
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12;
    for (let r = 10; r < R - 6; r += 7) pset(cx + Math.cos(a) * r, cy + Math.sin(a) * r, DIM);
    line(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5), cx + Math.cos(a) * R, cy + Math.sin(a) * R, DIM);
  }
  pset(cx, cy, DIM);
  arc(cx, cy, 2, DIM);
}

function drawNoise(g, m) {
  let n = 14;
  if (m.faults.length) n = 50;
  if (g.effects.jitter) n = 140;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const r = Math.sqrt(Math.random()) * (R - 2);
    pset(cx + Math.cos(a) * r, cy + Math.sin(a) * r, DIM);
  }
}

function drawSectors(g, m, now) {
  for (const f of m.faults) {
    if (f.type !== 'modem') continue;
    const { a0, width } = f.sector;
    const a1 = a0 + width;
    const live = f.phase === 'active';
    if (live) {
      for (let i = 0; i < polar.idx.length; i++) {
        const rel = (polar.ang[i] - a0 + TAU) % TAU;
        if (rel >= width) continue;
        const p = polar.idx[i];
        const x = p % W;
        const y = (p / W) | 0;
        fb[p] = ((x + y) % 6 === 0) ? DIM : BG;
      }
    }
    const blink = Math.floor(now * 5) & 1;
    const col = live ? AMBER : blink ? AMBER : DIM;
    line(cx, cy, cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, col, 3);
    line(cx, cy, cx + Math.cos(a1) * R, cy + Math.sin(a1) * R, col, 3);
    arc(cx, cy, R - 3, col, a0, a1);
    const mid = a0 + width / 2;
    const lx = cx + Math.cos(mid) * 98;
    const ly = cy + Math.sin(mid) * 98;
    const label = live ? 'NO LINK ' + f.site : 'LINK ' + f.site + '?';
    rect(lx - textWidth(label) / 2 - 2, ly - 2, textWidth(label) + 4, 9, BG);
    drawTextC(label, lx, ly, col);
  }
}

// ---------------------------------------------------------------- ground

function drawSites(g) {
  for (const b of g.bases) {
    rect(b.x - 3, b.y, 7, 1, DIM);
    rect(b.x, b.y - 3, 1, 7, DIM);
    rect(b.x - 1, b.y + 3, 3, 1, DIM);
  }
  for (const s of g.sites) {
    line(s.x, s.y - 3, s.x - 3, s.y + 3, DIM);
    line(s.x, s.y - 3, s.x + 3, s.y + 3, DIM);
    line(s.x - 3, s.y + 3, s.x + 3, s.y + 3, DIM);
  }
}

function drawCities(g, threats, now) {
  const blink = (Math.floor(now * 6) & 1) === 0;
  g.cities.forEach((c, i) => {
    const th = threats.find((t) => t.city === i);
    if (!c.alive) {
      line(c.x - 4, c.y - 4, c.x + 4, c.y + 4, DIM);
      line(c.x - 4, c.y + 4, c.x + 4, c.y - 4, DIM);
      drawTextC('ASH', c.x, c.y + 7, DIM);
      return;
    }
    const col = th ? AMBER : DIM;
    rect(c.x - 4, c.y, 3, 4, col);
    rect(c.x - 1, c.y - 4, 3, 8, col);
    rect(c.x + 2, c.y - 1, 3, 5, col);
    for (let k = 1; k < c.hp; k++) arc(c.x, c.y, 6, DIM, 0, TAU, 2);
    if (th) {
      if (th.critical) {
        if (blink) {
          arc(c.x, c.y, 9, AMBER);
          arc(c.x, c.y, 12, AMBER);
        } else arc(c.x, c.y, 10, AMBER, 0, TAU, 2);
      } else arc(c.x, c.y, 9, AMBER, 0, TAU, 3);
    }
    const label = th && th.critical ? c.name + ' ' + Math.ceil(th.eta) + 'S' : c.name;
    drawTextC(label, c.x, c.y + (th ? 14 : 7), col);
  });
}

function drawRimAlerts(g, m, threats, now) {
  const fast = (Math.floor(now * 8) & 1) === 0;
  const seen = new Set();
  for (const th of threats) {
    if (!th.critical || seen.has(th.track.id)) continue;
    seen.add(th.track.id);
    const p = shownPos(th.track);
    const c = g.cities[th.city];
    const a = Math.atan2(p.y - cy, p.x - cx);
    line(p.x + (c.x - p.x) * 0.15, p.y + (c.y - p.y) * 0.15, c.x, c.y, AMBER, 2);
    if (fast) {
      for (let r = R - 2; r <= R + 3; r++) arc(cx, cy, r, AMBER, a - 0.17, a + 0.17);
      // chevron pointing in along the threat's bearing
      const tip = R - 11;
      const tx = cx + Math.cos(a) * tip;
      const ty = cy + Math.sin(a) * tip;
      line(tx, ty, cx + Math.cos(a - 0.05) * (R - 4), cy + Math.sin(a - 0.05) * (R - 4), AMBER);
      line(tx, ty, cx + Math.cos(a + 0.05) * (R - 4), cy + Math.sin(a + 0.05) * (R - 4), AMBER);
    }
  }
  if (m.faults.some((f) => f.phase === 'warn') && (Math.floor(now * 5) & 1)) {
    arc(cx, cy, R + 2, AMBER, 0, TAU, 5);
    arc(cx, cy, R + 3, AMBER, 0, TAU, 5);
  }
}

// ---------------------------------------------------------------- tracks

function drawBracket(x, y, h, c) {
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      rect(x + sx * h - (sx > 0 ? 2 : 0), y + sy * h, 3, 1, c);
      rect(x + sx * h, y + sy * h - (sy > 0 ? 2 : 0), 1, 3, c);
    }
  }
}

function drawTrack(g, t, now) {
  const p = t.paints[0];
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const age = (g.time - p.t) / g.sweepPeriod;
  const long = g.ups.has('phosphor');

  // Fading trail: earlier paint positions, smaller and thinner as they age.
  const trail = long ? 5 : 3;
  for (let i = Math.min(trail, t.paints.length - 1); i >= 1; i--) {
    const q = t.paints[i];
    if (dist(q.x, q.y, p.x, p.y) < 3) continue;
    if (i === 1) diamond(q.x, q.y, 2, DIM);
    else if (i === 2) diamond(q.x, q.y, 2, DIM, 0.6);
    else diamond(q.x, q.y, 1, DIM, i === 3 ? 0.8 : 0.5);
  }
  if (long) {
    const v = Math.hypot(t.vx, t.vy) || 1;
    line(x + (t.vx / v) * 5, y + (t.vy / v) * 5, x + (t.vx / v) * 18, y + (t.vy / v) * 18, DIM, 2);
  }

  // Fresh paint blooms. The core stays solid and bright until the next pass.
  if (age < 0.18) disc(x, y, 5, DIM, 0.6);
  diamond(x, y, 3, BRIGHT);
  if (age > 0.7) {
    // outer ring cools toward dim, never to nothing
    for (let dy = -3; dy <= 3; dy++) {
      const w = 3 - Math.abs(dy);
      for (const dx of w ? [-w, w] : [0]) {
        if (bayer(x + dx, y + dy) < Math.min(0.75, (age - 0.7) * 1.4)) pset(x + dx, y + dy, DIM);
      }
    }
  }

  // What the player has learned about this track.
  if (t.vis === 'BOMBER') {
    frame(x + 4, y - 9, 7, 7, AMBER);
    drawText('H', x + 6, y - 8, AMBER);
  } else if (t.vis === 'AIRLINER') drawText('OK', x + 5, y - 8, DIM);
  else if (t.iff === 'NO REPLY') drawText('!', x + 5, y - 8, AMBER);
  else if (t.iff === 'GARBLED') drawText('?', x + 5, y - 8, AMBER);
  else if (t.iff === 'FRIEND') drawText('F', x + 5, y - 8, DIM);

  // Brackets show that a weapon is already on it.
  const m = missileOn(g, t.id);
  if (m && (Math.floor(now * 8) & 1)) drawBracket(x, y, 7, AMBER);
  else if (m || fighterOn(g, t.id)) drawBracket(x, y, 6, AMBER);
}

function drawOwnUnits(g) {
  for (const own of g.fighters) {
    if (!isAirborne(own)) continue;
    const f = { ...own, ...clampToScope(own.x, own.y) };
    if (f.targetId) {
      const t = trackById(g, f.targetId);
      if (t && isVisible(g, t)) {
        const p = shownPos(t);
        line(f.x, f.y, p.x, p.y, DIM, 2);
      }
    }
    let a = f.heading || 0;
    if (f.state === 'id') a = 0;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const nx = f.x + ux * 5;
    const ny = f.y + uy * 5;
    const lx = f.x - ux * 3 - uy * 4;
    const ly = f.y - uy * 3 + ux * 4;
    const rx = f.x - ux * 3 + uy * 4;
    const ry = f.y - uy * 3 - ux * 4;
    line(nx, ny, lx, ly, AMBER);
    line(nx, ny, rx, ry, AMBER);
    line(lx, ly, f.x - ux, f.y - uy, AMBER);
    line(rx, ry, f.x - ux, f.y - uy, AMBER);
    if (f.state === 'id') arc(f.x + 4, f.y - 4, 9, AMBER, 0, TAU, 2);
  }
  for (const m of g.missiles) {
    for (let i = 0; i < m.trail.length; i++) {
      const q = m.trail[i];
      dset(q.x, q.y, i > m.trail.length - 6 ? AMBER : DIM, 0.35 + (i / m.trail.length) * 0.65);
    }
    rect(m.x - 1, m.y - 1, 3, 3, AMBER);
    if (m.herc) arc(m.x, m.y, 3, AMBER, 0, TAU, 1);
  }
}

// ---------------------------------------------------------------- pop-up

const POP_W = 84;

function trackHeader(g, t, now) {
  const lines = [];
  const id = t.vis ? 'SEEN: ' + (t.vis === 'NOTHING' ? 'NOTHING' : t.vis) : t.iff ? t.iff : 'IFF...';
  lines.push({ text: t.num + ' ' + id, color: BRIGHT });
  lines.push({ text: t.knots + 'KT  ' + t.alt + 'K FT', color: BRIGHT });
  const suspect = g.effects.iffCorrupt && !g.ups.has('markx') && !t.vis;
  let verdict = '';
  if (t.vis === 'BOMBER') verdict = 'CONFIRMED HOSTILE';
  else if (t.vis === 'AIRLINER') verdict = 'CIVILIAN. HOLD.';
  else if (suspect) verdict = 'IFF SUSPECT! LOOK';
  else if (t.iff === 'NO REPLY') verdict = 'LIKELY HOSTILE';
  else if (t.iff === 'GARBLED') verdict = 'DOUBTFUL: LOOK';
  else if (t.iff === 'FRIEND') verdict = 'SQUAWKS FRIEND';
  if (verdict) lines.push({ text: verdict, color: AMBER });
  if (beyondRim(t)) lines.push({ text: 'DEW: FAR OUT', color: AMBER });
  if (t.kind === 'fast') {
    lines.push({ text: 'FAST + HIGH', color: (Math.floor(now * 5) & 1) ? AMBER : BRIGHT });
  }
  return lines;
}

function trackRows(g, t) {
  const rows = [];
  const f = fighterOption(g, t);
  const fn = fighterName(g);
  const fWhy = { SENT: 'SENT', NONE: 'NONE UP' };
  rows.push({
    action: 'fighter', key: '1', label: fn,
    info: f.ok ? (f.retask ? 'TURN' : 'X' + readyFighters(g)) : fWhy[f.reason],
    enabled: f.ok,
  });
  const m = missileOption(g, t);
  const mWhy = { SENT: 'SENT', EMPTY: 'EMPTY', RANGE: 'RANGE' };
  rows.push({
    action: 'missile', key: '2', label: missileName(g),
    info: m.ok ? 'X' + g.missileStock : mWhy[m.reason],
    enabled: m.ok,
  });
  if (fighterOn(g, t.id)) rows.push({ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true });
  return rows;
}

// Friends the player knows about that a nuclear warhead on this track would take too.
export function knownFriendsInBlast(g, t) {
  const p = shownPos(t);
  const r = TUNE.herculesRadius;
  let n = g.fighters.filter((f) => isAirborne(f) && dist(f.x, f.y, p.x, p.y) <= r).length;
  for (const o of g.tracks) {
    if (!isVisible(g, o)) continue;
    if (!(o.vis === 'AIRLINER' || (!o.vis && o.iff === 'FRIEND'))) continue;
    const q = shownPos(o);
    if (dist(q.x, q.y, p.x, p.y) <= r) n++;
  }
  return n;
}

// Place a box beside the blip: never over it, always inside the scope area.
function placeBox(g, px, py, w, h) {
  const GAP = 11;
  const options = [
    [px + GAP, py - 14], [px - GAP - w, py - 14],
    [px - w / 2, py + GAP], [px - w / 2, py - GAP - h],
  ];
  let best = null;
  options.forEach(([ox, oy], pref) => {
    const x = Math.round(Math.max(AREA.x + 2, Math.min(AREA.w - w - 2, ox)));
    const y = Math.round(Math.max(AREA.y + 2, Math.min(AREA.h - h - 2, oy)));
    let cost = pref;
    if (px > x - 8 && px < x + w + 8 && py > y - 8 && py < y + h + 8) cost += 10000;
    for (const t of g.tracks) {
      if (!isVisible(g, t)) continue;
      const q = shownPos(t);
      if ((q.x !== px || q.y !== py) && q.x > x - 4 && q.x < x + w + 4 && q.y > y - 4 && q.y < y + h + 4) cost += 12;
    }
    // Hiding a city is worse than hiding open sky: it may be the one under attack.
    for (const c of g.cities) {
      if (c.alive && c.x > x - 6 && c.x < x + w + 6 && c.y > y - 6 && c.y < y + h + 6) cost += 16;
    }
    if (!best || cost < best.cost) best = { x, y, w, h, cost };
  });
  return best;
}

// The tag and menu for the current selection, or null. Used for drawing and clicks.
export function layoutPopup(g, now = 0) {
  let head;
  let rows;
  let foot = [];
  let anchor;
  const t = selectedTrack(g);
  const f = selectedFighter(g);
  if (t) {
    if (!t.paints.length) return null;
    anchor = shownPos(t);
    head = trackHeader(g, t, now);
    if (!isVisible(g, t)) head.push({ text: 'SIGNAL LOST', color: AMBER });
    rows = trackRows(g, t);
    if (g.ups.has('hercules')) {
      const n = knownFriendsInBlast(g, t);
      if (n) foot.push({ text: '! ' + n + (n > 1 ? ' FRIENDS' : ' FRIEND') + ' IN BLAST', color: AMBER });
    }
  } else if (f) {
    anchor = clampToScope(f.x, f.y);
    const target = f.targetId ? trackById(g, f.targetId) : null;
    head = [
      { text: f.callsign + ' ' + fighterName(g), color: BRIGHT },
      { text: target ? 'CHASING ' + target.num : 'HEADING HOME', color: BRIGHT },
    ];
    rows = target ? [{ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true }] : [];
    foot = [{ text: 'CLICK A TRACK', color: AMBER }, { text: 'TO RETARGET', color: AMBER }];
  } else return null;

  const w = POP_W;
  const h = 3 + head.length * 7 + rows.length * 10 + foot.length * 7 + 1;
  const px = Math.round(anchor.x);
  const py = Math.round(anchor.y);
  const box = placeBox(g, px, py, w, h);
  let y = box.y + 3 + head.length * 7;
  for (const row of rows) {
    row.x = box.x + 2;
    row.y = y;
    row.w = w - 4;
    row.h = 9;
    y += 10;
  }
  return {
    ...box, head, rows, foot, footY: y, anchor: { x: px, y: py },
    close: { x: box.x + w - 9, y: box.y + 1, w: 8, h: 8 },
  };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

function drawPopup(pop, mouse) {
  rect(pop.x, pop.y, pop.w, pop.h, BG);
  frame(pop.x, pop.y, pop.w, pop.h, AMBER);
  pop.head.forEach((l, i) => drawText(l.text, pop.x + 3, pop.y + 3 + i * 7, l.color));
  rect(pop.close.x, pop.close.y, pop.close.w, pop.close.h, BG);
  drawText('X', pop.close.x + 3, pop.close.y + 2, inside(pop.close, mouse.x, mouse.y) ? BRIGHT : DIM);
  for (const row of pop.rows) {
    const hot = row.enabled && inside(row, mouse.x, mouse.y);
    if (hot) rect(row.x, row.y, row.w, row.h, AMBER);
    else frame(row.x, row.y, row.w, row.h, row.enabled ? AMBER : DIM);
    const ink = hot ? BG : row.enabled ? BRIGHT : DIM;
    drawText(row.key, row.x + 3, row.y + 2, hot ? BG : row.enabled ? AMBER : DIM);
    drawText(row.label, row.x + 10, row.y + 2, ink);
    if (row.info) drawTextR(row.info, row.x + row.w - 3, row.y + 2, ink);
  }
  pop.foot.forEach((l, i) => drawText(l.text, pop.x + 3, pop.footY + i * 7, l.color));
}

// ---------------------------------------------------------------- corners

export function chipRects(m) {
  return m.faults.map((fault, i) => ({ fault, x: 2, y: 286 - i * 14, w: 64, h: 12 }));
}

function drawChips(g, m, now) {
  for (const c of chipRects(m)) {
    const f = c.fault;
    const sys = SYSTEMS[f.type];
    const blink = Math.floor(now * 4) & 1;
    rect(c.x, c.y, c.w, c.h, BG);
    frame(c.x, c.y, c.w, c.h, !f.crew && blink ? AMBER : DIM);
    let state;
    if (f.crew) state = 'CREW';
    else if (f.phase === 'warn') state = 'WARN';
    else state = crewFree(m) ? 'FIX?' : 'WAIT';
    drawText(sys.key, c.x + 3, c.y + 3, AMBER);
    drawText(sys.name, c.x + 11, c.y + 3, AMBER);
    drawTextR(state, c.x + c.w - 3, c.y + 3, f.crew ? DIM : AMBER);
    if (f.crew) {
      const u = 1 - Math.max(0, f.crew.timer) / f.crew.total;
      rect(c.x + 2, c.y + c.h - 3, (c.w - 4) * u, 2, AMBER);
    } else if (f.phase === 'active') {
      // how long until it burns out on its own
      rect(c.x + 2, c.y + c.h - 2, (c.w - 4) * Math.max(0, f.t / f.life), 1, DIM);
    }
  }
}

function drawCorners(g, m, now) {
  drawText('LEVEL ' + g.level, 3, 3, AMBER);
  drawText(clock(g.time), 3, 11, DIM);
  drawTextR(String(Math.floor(g.score)), 309, 3, AMBER);
  drawTextR('CITIES LOST', 309, 11, DIM);
  for (let i = 0; i < TUNE.maxCitiesLost; i++) {
    const x = 309 - (TUNE.maxCitiesLost - i) * 7;
    if (i < g.stats.citiesLost) rect(x, 19, 5, 5, AMBER);
    else frame(x, 19, 5, 5, DIM);
  }
  const fr = readyFighters(g);
  drawText('1 ' + fighterName(g), 255, 276, fr ? AMBER : DIM);
  drawTextR(String(fr), 309, 276, fr ? AMBER : DIM);
  const short = g.ups.has('hercules') ? '2 HERC' : '2 BOMARC';
  drawText(short, 255, 284, g.missileStock ? AMBER : DIM);
  drawTextR(String(g.missileStock), 309, 284, g.missileStock ? AMBER : DIM);
  const free = m.crews.filter((c) => !c.job && c.rest <= 0).length;
  drawText('CREWS', 255, 292, DIM);
  drawTextR(free + '/' + m.crews.length, 309, 292, free ? AMBER : DIM);
  drawChips(g, m, now);
}

function drawBanner(ui, m, g, threats, now) {
  const blink = (Math.floor(now * 4) & 1) === 0;
  let text = '';
  let urgent = false;
  const crit = threats.find((t) => t.critical);
  const warn = m.faults.find((f) => f.phase === 'warn');
  if (warn && !(crit && Math.floor(now / 1.2) & 1)) {
    const effect = warn.modes.includes('blind') ? 'SECTOR GOING BLIND'
      : warn.modes.includes('slow') ? 'SWEEP WILL SLOW'
        : warn.modes.includes('iff') ? 'IFF WILL LIE' : 'GHOSTS COMING';
    text = SYSTEMS[warn.type].alarm + ': ' + effect + ' - ' + SYSTEMS[warn.type].key;
    urgent = true;
  } else if (crit) {
    text = '!! ' + g.cities[crit.city].name + ' UNDER ATTACK ' + Math.ceil(crit.eta) + 'S !!';
    urgent = true;
  } else if (g.effects.iffCorrupt && !g.ups.has('markx')) {
    text = 'PARITY FAULT: IFF MAY BE LYING';
  }
  if (text) {
    const w = textWidth(text);
    rect(cx - w / 2 - 3, 1, w + 6, 9, urgent && blink ? AMBER : BG);
    drawTextC(text, cx, 3, urgent && blink ? BG : AMBER);
  }
  // The coaching hint gives way when a threat is arriving along the bottom edge.
  const fromBelow = threats.some((t) => t.critical
    && Math.abs(bearing(shownPos(t.track).x, shownPos(t.track).y) - Math.PI / 2) < 0.75);
  if (ui.hint && !fromBelow) {
    const w = textWidth(ui.hint);
    rect(cx - w / 2 - 3, 289, w + 6, 9, BG);
    frame(cx - w / 2 - 3, 289, w + 6, 9, DIM);
    drawTextC(ui.hint, cx, 291, AMBER);
  }
}

// ---------------------------------------------------------------- frame

export function drawScope(g, m, ui) {
  const now = ui.now;
  rect(AREA.x, AREA.y, AREA.w, AREA.h, BG);
  drawGraticule();
  drawSweep(g);
  drawNoise(g, m);
  drawSectors(g, m, now);

  // Show missile coverage when it matters.
  const sel = selectedTrack(g);
  if (sel && missileOption(g, sel).reason === 'RANGE') {
    for (const s of g.sites) arc(s.x, s.y, TUNE.missileRange, DIM, 0, TAU, 4);
  }

  drawSites(g);
  drawCities(g, ui.threats, now);
  drawOwnUnits(g);

  for (const t of g.tracks) if (isVisible(g, t)) drawTrack(g, t, now);

  drawBooms(ui.fx);

  if (ui.hover && ui.hover.type === 'track') {
    const t = trackById(g, ui.hover.id);
    if (t) {
      const p = shownPos(t);
      arc(p.x, p.y, 8, DIM);
    }
  }
  if (sel && sel.paints.length) {
    const p = shownPos(sel);
    drawBracket(Math.round(p.x), Math.round(p.y), 9, AMBER);
    if (g.ups.has('hercules')) arc(p.x, p.y, TUNE.herculesRadius, AMBER, now % TAU, (now % TAU) + TAU, 2);
  }
  const sf = selectedFighter(g);
  if (sf) {
    const p = clampToScope(sf.x, sf.y);
    drawBracket(Math.round(p.x), Math.round(p.y), 9, AMBER);
  }

  drawCorners(g, m, now);
  drawBanner(ui, m, g, ui.threats, now);
  // Edge alerts go over the banner and hint: nothing may hide them.
  drawRimAlerts(g, m, ui.threats, now);
  drawCallouts(ui.fx);
  const pop = layoutPopup(g, now);
  if (pop) drawPopup(pop, ui.mouse);
  drawFlash(ui.fx);
}

// The light gun's crosshair.
export function drawCursor(x, y) {
  x = Math.round(x);
  y = Math.round(y);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    for (let k = 3; k <= 6; k++) pset(x + dx * k, y + dy * k, AMBER);
  }
  pset(x, y, AMBER);
}

// ---------------------------------------------------------------- light gun

export function hitTest(g, m, x, y) {
  const pop = layoutPopup(g);
  if (pop) {
    if (inside(pop.close, x, y)) return { type: 'close' };
    for (const row of pop.rows) if (inside(row, x, y)) return { type: 'menu', action: row.action };
    if (inside(pop, x, y)) return { type: 'popup' };
  }
  for (const c of chipRects(m)) if (inside(c, x, y)) return { type: 'chip', system: c.fault.type };
  let best = null;
  let bd = 10;
  for (const t of g.tracks) {
    if (!isVisible(g, t)) continue;
    const p = shownPos(t);
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = { type: 'track', id: t.id }; }
  }
  for (const f of g.fighters) {
    if (!isAirborne(f)) continue;
    const p = clampToScope(f.x, f.y);
    const d = dist(p.x, p.y, x, y);
    if (d < bd - 1.5) { bd = d; best = { type: 'fighter', id: f.id }; }
  }
  return best;
}

// Tab: start with the most urgent track, then walk clockwise around the scope.
export function nextTrack(g, threats, dir = 1) {
  const list = g.tracks.filter((t) => isVisible(g, t));
  if (!list.length) return null;
  const cur = selectedTrack(g);
  if (!cur) {
    const urgent = threats.find((th) => !fighterOn(g, th.track.id) && !missileOn(g, th.track.id));
    if (urgent) return urgent.track;
    if (threats.length) return threats[0].track;
  }
  const byBearing = [...list].sort((a, b) => bearing(a.x, a.y) - bearing(b.x, b.y));
  if (!cur) return byBearing[0];
  let i = byBearing.findIndex((t) => t.id === cur.id);
  if (i < 0) return byBearing[0];
  i = (i + dir + byBearing.length) % byBearing.length;
  return byBearing[i];
}
