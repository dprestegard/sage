// The radar scope: sweep, phosphor persistence, blips and trails, the track tag and
// pop-up weapon menu at the blip, light-gun picking, scope-edge alerts and city markers.

import {
  SCOPE, SWEEP_PERIOD, TAU, TUNE, dist, bearingOf, fromBearing, clamp,
} from './config.js';
import {
  fb, W, BG, DIM, BRIGHT, AMBER, pset, rect, frame, line, arc, disc, diamond, diamondOutline,
  dith, dset, clipCircle, clipOff, ditherRect,
} from './render.js';
import { drawText, drawTextC, textWidth, drawLabel } from './text.js';
import {
  trackById, fighterById, knots, isFastHigh, canFire, fighterSpec, missileSpec, nearestReadyBase,
} from './units.js';

const S = SCOPE;
const BOX = S.r + 2; // half-size of the persistence square
const PW = BOX * 2;

export function createScope() {
  return {
    angle: 0,
    // Dim-channel phosphor (sweep afterglow). Never reaches BRIGHT.
    phos: new Float32Array(PW * PW),
    snow: 0,
    alerts: [], // {bearing, label, t, kind}
    flashes: [], // light-gun flash rings {x, y, t}
    menu: null, // last laid-out menu {x, y, w, h, rows:[{y, action, enabled}]}
    placement: 0,
  };
}

// ---------------------------------------------------------------- update

export function updateScope(sc, w, dt) {
  const period = SWEEP_PERIOD * w.fx.sweepMul;
  const prev = sc.angle;
  sc.angle = (sc.angle + (dt * TAU) / period) % TAU;
  const wrapped = sc.angle < prev;

  // Decay the dim phosphor and burn in the beam.
  const k = Math.exp(-dt / 0.22);
  const p = sc.phos;
  for (let i = 0; i < p.length; i++) p[i] *= k;
  const steps = Math.ceil(S.r);
  for (let a = 0; a < 3; a++) {
    const b = prev + ((sc.angle - prev + (wrapped ? TAU : 0)) * (a + 1)) / 3;
    const sx = Math.sin(b);
    const sy = -Math.cos(b);
    for (let r = 0; r < steps; r++) {
      const x = Math.round(BOX + sx * r);
      const y = Math.round(BOX + sy * r);
      if (x >= 0 && y >= 0 && x < PW && y < PW) p[y * PW + x] = 1;
    }
  }

  // Paint tracks the beam just crossed.
  for (const t of w.tracks) {
    if (!t.alive) continue;
    const b = bearingOf(t.x, t.y);
    const crossed = wrapped ? b > prev || b <= sc.angle : b > prev && b <= sc.angle;
    if (!crossed) continue;
    if (w.fx.blind && inWedge(b, w.fx.blind.b0, w.fx.blind.b1)) continue;
    const j = w.fx.jitter;
    const px = t.x + (j ? (w.rng.next() * 2 - 1) * j : 0);
    const py = t.y + (j ? (w.rng.next() * 2 - 1) * j : 0);
    if (t.painted) {
      t.trail.push({ x: t.painted.x, y: t.painted.y });
      if (t.trail.length > 3) t.trail.shift();
    }
    t.painted = { x: px, y: py, t: w.time };
    if (!t.seen) {
      t.seen = true;
      t.iffPending = TUNE.iffDelay; // automatic interrogation on first paint
      w.events.push({ type: 'firstSeen', id: t.id, kind: t.kind, x: px, y: py });
    }
  }

  for (const a of sc.alerts) a.t += dt;
  sc.alerts = sc.alerts.filter((a) => a.t < a.life);
  for (const f of sc.flashes) f.t += dt;
  sc.flashes = sc.flashes.filter((f) => f.t < 0.25);
}

export function inWedge(b, b0, b1) {
  const span = (b1 - b0 + TAU) % TAU;
  const d = (b - b0 + TAU) % TAU;
  return d <= span;
}

export function addAlert(sc, bearing, label, kind = 'city', life = 3) {
  // Refresh an existing alert with the same label instead of stacking.
  const old = sc.alerts.find((a) => a.label === label);
  if (old) { old.t = 0; old.bearing = bearing; old.life = life; return; }
  sc.alerts.push({ bearing, label, kind, t: 0, life });
}

// Is a track visible on the scope right now (painted recently enough)?
export function blipAge(w, t) {
  if (!t.painted) return Infinity;
  return (w.time - t.painted.t) / (SWEEP_PERIOD * w.fx.sweepMul);
}
export const blipVisible = (w, t) => t.alive && blipAge(w, t) < 0.94;

// ---------------------------------------------------------------- picking

export function pickAt(w, x, y) {
  let best = null;
  let bd = 12;
  for (const t of w.tracks) {
    if (!blipVisible(w, t)) continue;
    const d = dist(x, y, t.painted.x, t.painted.y);
    if (d < bd) { bd = d; best = { type: 'track', id: t.id }; }
  }
  for (const f of w.fighters) {
    if (f.state !== 'out' && f.state !== 'rtb' && f.state !== 'trail') continue;
    const d = dist(x, y, f.x, f.y);
    if (d < bd - 2) { bd = d; best = { type: 'fighter', id: f.id }; }
  }
  return best;
}

// Visible tracks in clockwise order from north, for Tab.
export function cycleTargets(w) {
  return w.tracks
    .filter((t) => blipVisible(w, t))
    .sort((a, b) => bearingOf(a.painted.x, a.painted.y) - bearingOf(b.painted.x, b.painted.y));
}

// ---------------------------------------------------------------- menu model

export function menuRows(w, sel) {
  const rows = [];
  if (!sel) return rows;
  if (sel.type === 'track') {
    const t = trackById(w, sel.id);
    if (!t) return rows;
    const fs = fighterSpec(w);
    const ms = missileSpec(w);
    const ready = nearestReadyBase(w, t.x, t.y);
    const airborne = w.fighters.some((f) => (f.state === 'out' || f.state === 'rtb') && f.target !== t.id);
    const chasing = w.fighters.find((f) => (f.state === 'out' || f.state === 'trail') && f.target === t.id);
    rows.push({
      key: '1', label: fs.name, action: 'fighter',
      enabled: !!(ready || airborne),
      note: ready ? '' : airborne ? 'DIVERT' : 'NONE',
    });
    const why = canFire(w, t);
    rows.push({
      key: '2', label: ms.name, action: 'missile', enabled: why === 'ok',
      note: why === 'ok' ? 'x' + w.stock : why === 'empty' ? 'EMPTY' : 'RANGE',
    });
    if (chasing) rows.push({ key: 'R', label: 'RECALL', action: 'recall', enabled: true, note: '' });
  } else if (sel.type === 'fighter') {
    const f = fighterById(w, sel.id);
    if (!f) return rows;
    rows.push({ key: 'R', label: 'RECALL', action: 'recall', enabled: f.state === 'out' || f.state === 'trail', note: '' });
  }
  rows.push({ key: 'ESC', label: 'CLOSE', action: 'close', enabled: true, note: '' });
  return rows;
}

function tagLines(w, sel) {
  if (sel.type === 'track') {
    const t = trackById(w, sel.id);
    if (!t) return null;
    const iff = t.iffPending > 0 ? 'IFF...' : t.iff || 'IFF...';
    const kt = knots(t);
    const alt = Math.round(t.alt / 1000) + 'K FT';
    const hi = isFastHigh(t);
    let vis = 'VIS: --';
    if (t.visual) vis = 'VIS: ' + visName(t);
    const chasing = w.fighters.find((f) => (f.state === 'out' || f.state === 'trail') && f.target === t.id);
    if (!t.visual && chasing) vis = fighterSpec(w).name + ' ' + (chasing.state === 'trail' ? 'CLIMBING' : 'EN ROUTE');
    return [
      { text: 'TK ' + t.num + ' ' + iff, color: iff === 'FRIEND' ? BRIGHT : iff === 'GARBLED' ? AMBER : BRIGHT },
      { text: kt + 'KT ' + alt + (hi ? ' !' : ''), color: hi ? AMBER : BRIGHT },
      { text: vis, color: t.visual ? AMBER : DIM },
    ];
  }
  const f = fighterById(w, sel.id);
  if (!f) return null;
  const t = f.target != null ? trackById(w, f.target) : null;
  return [
    { text: fighterSpec(w).name + ' #' + f.num, color: AMBER },
    { text: f.state === 'rtb' ? 'RETURNING' : t ? 'ON TK ' + t.num : 'NO TARGET', color: BRIGHT },
    { text: 'CLICK TRACK: DIVERT', color: DIM },
  ];
}

export function visName(t) {
  return t.visual === 'bomber' ? 'BOMBER' : t.visual === 'fast' ? 'B-HI FAST'
    : t.visual === 'airliner' ? 'AIRLINER' : t.visual === 'geese' ? 'GEESE' : 'NOTHING';
}

// Anchor point of the selection on the scope.
function selAnchor(w, sel) {
  if (!sel) return null;
  if (sel.type === 'track') {
    const t = trackById(w, sel.id);
    if (!t || !t.painted) return null;
    return [Math.round(t.painted.x), Math.round(t.painted.y)];
  }
  const f = fighterById(w, sel.id);
  if (!f || f.state === 'ready' || f.state === 'rearm' || f.state === 'dead') return null;
  return [Math.round(f.x), Math.round(f.y)];
}

// Place the box beside the blip: inside the scope circle and not covering the blip.
export function placeBox(ax, ay, bw, bh, prefer = 0) {
  const cands = [
    [ax + 9, ay - 8],
    [ax - 9 - bw, ay - 8],
    [ax + 9, ay - bh + 8],
    [ax - 9 - bw, ay - bh + 8],
    [ax - bw / 2, ay + 9],
    [ax - bw / 2, ay - 9 - bh],
    [ax + 9, ay - bh / 2],
    [ax - 9 - bw, ay - bh / 2],
  ];
  const ok = (x, y) => {
    const R = S.r - 3;
    for (const [cx, cy] of [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]]) {
      if (dist(cx, cy, S.cx, S.cy) > R) return false;
    }
    // Never cover the blip (its 7x7 box plus a pixel).
    if (ax + 5 > x && ax - 5 < x + bw && ay + 5 > y && ay - 5 < y + bh) return false;
    return true;
  };
  const order = [prefer, ...cands.keys()].filter((v, i, a) => a.indexOf(v) === i);
  for (const i of order) {
    const [x, y] = cands[i];
    if (ok(Math.round(x), Math.round(y))) return { x: Math.round(x), y: Math.round(y), idx: i };
  }
  // Squeeze toward the centre along the line from the blip, keeping clear of it.
  const toC = Math.atan2(S.cy - ay, S.cx - ax);
  for (let d = 10; d < 200; d += 3) {
    const x = Math.round(ax + Math.cos(toC) * d - bw / 2);
    const y = Math.round(ay + Math.sin(toC) * d - bh / 2);
    if (ok(x, y)) return { x, y, idx: prefer };
  }
  return { x: Math.round(S.cx - bw / 2), y: Math.round(S.cy - bh / 2), idx: prefer };
}

// ---------------------------------------------------------------- draw

export function drawScope(sc, w, ui) {
  const now = w.time;
  // Glass background: a dark, faintly dithered disc.
  clipCircle(S.cx, S.cy, S.r);

  // Dim phosphor: graticule, rings, beam afterglow.
  const p = sc.phos;
  const x0 = S.cx - BOX;
  const y0 = S.cy - BOX;
  for (let j = 0; j < PW; j++) {
    const row = j * PW;
    for (let i = 0; i < PW; i++) {
      const v = p[row + i];
      if (v > 0.08 && dith(x0 + i, y0 + j, v * 0.6)) pset(x0 + i, y0 + j, DIM);
    }
  }
  // Range rings and bearing ticks (always dim, sparse).
  for (const r of [35, 70, 105]) arc(S.cx, S.cy, r, DIM, 0, TAU, 3);
  for (let k = 0; k < 12; k++) {
    const b = (k / 12) * TAU;
    const [ax, ay] = fromBearing(b, S.r - 8);
    const [bx, by] = fromBearing(b, S.r - 2);
    line(ax, ay, bx, by, DIM);
  }
  pset(S.cx, S.cy, DIM);

  // Tube fault: snow (dim only).
  if (w.fx.sweepMul > 1) {
    for (let n = 0; n < 220; n++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * S.r;
      pset(S.cx + Math.cos(a) * r, S.cy + Math.sin(a) * r, DIM);
    }
  }

  // Blind wedge: hatched, with a label.
  if (w.fx.blind) {
    const { b0, b1 } = w.fx.blind;
    for (let j = -S.r; j <= S.r; j++) {
      for (let i = -S.r; i <= S.r; i++) {
        if (((i + j + Math.floor(now * 8)) & 7) !== 0) continue;
        const x = S.cx + i;
        const y = S.cy + j;
        if (i * i + j * j > S.r * S.r || i * i + j * j < 100) continue;
        if (inWedge(bearingOf(x, y), b0, b1)) pset(x, y, DIM);
      }
    }
    const mid = b0 + (((b1 - b0 + TAU) % TAU) / 2);
    const [lx, ly] = fromBearing(mid, S.r * 0.62);
    drawLabel('NO DATA', Math.round(lx - 13), Math.round(ly - 2), DIM);
  }

  // Sweep beam (dim, solid line).
  const [ex, ey] = fromBearing(sc.angle, S.r);
  line(S.cx, S.cy, ex, ey, DIM);

  drawGeography(w, now);
  drawThreatMarkers(sc, w, now);
  drawTexasTowerLines(w);
  drawOwnForces(w, now);
  drawBlips(w, ui, now);
  clipOff();

  drawRim(sc, w, now, ui.bannerRows || 0);
}

// Drawn after explosions and callouts so the menu and reticle are always on top.
export function drawScopeOverlay(sc, w, ui) {
  drawSelection(sc, w, ui, w.time);
  for (const f of sc.flashes) arc(f.x, f.y, 3 + f.t * 30, AMBER, 0, TAU, 0);
  drawHover(w, ui);
}

function drawGeography(w, now) {
  for (const c of w.cities) {
    if (c.alive) {
      frame(c.x - 2, c.y - 2, 5, 5, DIM);
      pset(c.x, c.y, DIM);
      if (c.hp > 1) frame(c.x - 3, c.y - 3, 7, 7, DIM);
      drawText(c.name, c.x - textWidth(c.name) / 2, c.y + 5, DIM);
    } else {
      line(c.x - 3, c.y - 3, c.x + 3, c.y + 3, DIM);
      line(c.x - 3, c.y + 3, c.x + 3, c.y - 3, DIM);
    }
  }
  // Fighter bases: small amber "hangar" chevrons. Missile sites: amber triangles.
  for (const b of w.bases) {
    line(b.x - 3, b.y + 1, b.x, b.y - 2, AMBER);
    line(b.x, b.y - 2, b.x + 3, b.y + 1, AMBER);
    const ready = w.fighters.filter((f) => f.base === b.id && f.state === 'ready').length;
    for (let k = 0; k < ready; k++) pset(b.x - 1 + k * 2, b.y + 3, AMBER);
  }
  const ms = missileSpec(w);
  for (const s of w.sites) {
    pset(s.x, s.y - 2, AMBER);
    line(s.x - 1, s.y - 1, s.x + 1, s.y - 1, AMBER);
    line(s.x - 2, s.y, s.x + 2, s.y, AMBER);
  }
  // Selected-track missile coverage: dotted rings around sites in reach.
  return ms;
}

function drawThreatMarkers(sc, w, now) {
  const blink = Math.floor(now * 4) & 1;
  for (const c of w.cities) {
    if (!c.alive || !c.threat) continue;
    const eta = Math.ceil(c.threat.eta);
    const r = 7 + (blink ? 1 : 0);
    arc(c.x, c.y, r, AMBER, 0, TAU, eta < 10 ? 0 : 2);
    if (eta < 10 || blink) drawLabel(String(eta), c.x + 9, c.y - 9, AMBER);
  }
}

function drawTexasTowerLines(w) {
  if (!w.mods.texas) return;
  for (const t of w.tracks) {
    if (!blipVisible(w, t) || t.kind === 'geese') continue;
    if (t.iff === 'FRIEND' && !t.visual) continue;
    if (t.visual === 'airliner') continue;
    const tx = t.painted.x + t.vx * 14;
    const ty = t.painted.y + t.vy * 14;
    line(t.painted.x, t.painted.y, tx, ty, DIM, 2);
  }
}

function drawOwnForces(w, now) {
  for (const f of w.fighters) {
    if (f.state !== 'out' && f.state !== 'rtb' && f.state !== 'trail') continue;
    const t = f.target != null ? trackById(w, f.target) : null;
    if (t && t.painted && f.state !== 'rtb') line(f.x, f.y, t.painted.x, t.painted.y, AMBER, 1, 0.35);
    // Small amber arrowhead pointing along the heading.
    const h = f.heading;
    const tip = [f.x + Math.cos(h) * 3, f.y + Math.sin(h) * 3];
    const l = [f.x + Math.cos(h + 2.5) * 3, f.y + Math.sin(h + 2.5) * 3];
    const r = [f.x + Math.cos(h - 2.5) * 3, f.y + Math.sin(h - 2.5) * 3];
    line(tip[0], tip[1], l[0], l[1], AMBER);
    line(tip[0], tip[1], r[0], r[1], AMBER);
    line(l[0], l[1], r[0], r[1], AMBER);
    if (f.state === 'trail' && (Math.floor(now * 6) & 1)) drawLabel('?', Math.round(f.x) + 4, Math.round(f.y) - 8, AMBER);
  }
  for (const m of w.missiles) {
    for (let i = 0; i < m.trail.length; i += 2) pset(m.trail[i][0], m.trail[i][1], DIM);
    rect(m.x - 1, m.y - 1, 2, 2, AMBER);
  }
}

function drawBlips(w, ui, now) {
  for (const t of w.tracks) {
    if (!t.alive || !t.painted) continue;
    const u = blipAge(w, t);
    if (u >= 0.94) continue;
    // Trail: older paints, fading.
    for (let i = 0; i < t.trail.length; i++) {
      const p = t.trail[i];
      const age = t.trail.length - i; // 1 = newest
      if (age === 1) { rect(p.x - 1, p.y - 1, 2, 2, BRIGHT); }
      else if (age === 2) { rect(p.x - 1, p.y - 1, 2, 2, DIM); }
      else pset(p.x, p.y, DIM);
    }
    const level = u < 0.6 ? 1 : 1 - ((u - 0.6) / 0.34) * 0.75;
    drawBlipShape(t, t.painted.x, t.painted.y, level);
    if (u < 0.6 && isFastHigh(t) && t.iff) {
      // Caret above fast high flyers once interrogated.
      const x = Math.round(t.painted.x);
      const y = Math.round(t.painted.y) - 6;
      pset(x, y, BRIGHT); pset(x - 1, y + 1, BRIGHT); pset(x + 1, y + 1, BRIGHT);
    }
  }
}

export function drawBlipShape(t, x, y, level) {
  x = Math.round(x); y = Math.round(y);
  const shown = t.visual || (t.iff === 'FRIEND' ? 'friend' : 'unknown');
  if (shown === 'friend' || shown === 'airliner') {
    // Rounded 5x5 square (21 px), solid.
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (Math.abs(i) === 2 && Math.abs(j) === 2) continue;
      if (level >= 1 || dith(x + i, y + j, level)) pset(x + i, y + j, BRIGHT);
    }
  } else if (shown === 'geese') {
    // A little V of geese.
    const pts = [[-3, -2], [-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1], [3, -2], [-3, -1], [3, -1], [0, 0]];
    for (const [i, j] of pts) if (level >= 1 || dith(x + i, y + j, level)) { pset(x + i, y + j, BRIGHT); pset(x + i, y + j + 1, BRIGHT); }
  } else {
    diamond(x, y, 3, BRIGHT, level);
  }
}

function drawRim(sc, w, now, bannerRows) {
  // The glass edge.
  arc(S.cx, S.cy, S.r + 1, DIM);
  // 24 radar sites on modem links, as ticks just outside the rim.
  const blind = w.fx.blind;
  for (let i = 0; i < 24; i++) {
    const b = ((i + 0.5) / 24) * TAU;
    const [x, y] = fromBearing(b, S.r + 4);
    const down = blind && blind.sites.includes(i);
    if (down) { if (Math.floor(now * 3) & 1) rect(x - 1, y - 1, 2, 2, AMBER); }
    else pset(x, y, DIM);
  }
  // Edge alerts: flashing amber arcs at the bearing of the trouble.
  const blink = Math.floor(now * 5) & 1;
  for (const a of sc.alerts) {
    if (!blink && a.t > 0.3) continue;
    const sa = a.bearing - Math.PI / 2; // screen angle
    for (const r of [S.r + 1, S.r + 2]) arc(S.cx, S.cy, r, AMBER, sa - 0.16, sa + 0.16);
    if (a.label) {
      // Near north, step inside the machine banners at the top of the glass.
      const north = Math.abs(((a.bearing + Math.PI) % TAU) - Math.PI) < 0.7;
      const [lx, ly] = fromBearing(a.bearing, S.r - 14 - (north ? bannerRows * 12 : 0));
      const tw = textWidth(a.label);
      drawLabel(a.label, Math.round(clamp(lx - tw / 2, S.cx - S.r + 20, S.cx + S.r - 20 - tw)), Math.round(ly - 2), AMBER);
    }
  }
}

function drawSelection(sc, w, ui, now) {
  sc.menu = null;
  const sel = ui.sel;
  const anchor = selAnchor(w, sel);
  if (!anchor) return;
  const [ax, ay] = anchor;
  // Corner brackets around the selected blip.
  const k = 6;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = ax + sx * k;
    const cy = ay + sy * k;
    line(cx, cy, cx - sx * 2, cy, AMBER);
    line(cx, cy, cx, cy - sy * 2, AMBER);
  }
  const tag = tagLines(w, sel);
  if (!tag) return;
  const rows = menuRows(w, sel);
  const rowTexts = rows.map((r) => (r.key.length === 1 ? r.key + ' ' : '') + r.label + (r.note ? ' ' + r.note : ''));
  const wChars = Math.max(...tag.map((l) => l.text.length), ...rowTexts.map((s) => s.length + (s.startsWith('CLOSE') ? 0 : 0)));
  const bw = wChars * 4 + 5;
  const bh = 4 + tag.length * 7 + 2 + rows.length * 8 + 1;
  const pos = placeBox(ax, ay, bw, bh, sc.placement);
  sc.placement = pos.idx;
  const { x, y } = pos;
  rect(x, y, bw, bh, BG);
  frame(x, y, bw, bh, DIM);
  // Leader line from the box to the blip.
  const lx = clamp(ax, x, x + bw - 1);
  const ly = clamp(ay, y, y + bh - 1);
  const dx = ax - lx;
  const dy = ay - ly;
  const d = Math.hypot(dx, dy) || 1;
  line(lx, ly, ax - (dx / d) * 5, ay - (dy / d) * 5, DIM);

  let ty = y + 3;
  for (const l of tag) { drawText(l.text, x + 3, ty, l.color); ty += 7; }
  line(x + 2, ty - 1, x + bw - 3, ty - 1, DIM);
  ty += 1;
  const menu = { x, y, w: bw, h: bh, rows: [] };
  rows.forEach((r, i) => {
    const ry = ty + 1 + i * 8;
    const hover = ui.mouse && ui.mouse[0] >= x && ui.mouse[0] < x + bw && ui.mouse[1] >= ry - 2 && ui.mouse[1] < ry + 6;
    if (hover && r.enabled) rect(x + 1, ry - 2, bw - 2, 8, DIM);
    const keyC = r.enabled ? AMBER : DIM;
    let cx = x + 3;
    if (r.key.length === 1) { drawText(r.key, cx, ry, keyC); cx += 8; }
    drawText(r.label, cx, ry, r.enabled ? BRIGHT : DIM);
    if (r.note) drawText(r.note, cx + textWidth(r.label) + 4, ry, r.enabled ? DIM : AMBER);
    if (r.key === 'ESC') drawText('X', x + bw - 6, ry, DIM);
    menu.rows.push({ y: ry - 2, h: 8, action: r.action, enabled: r.enabled });
  });
  sc.menu = menu;
}

function drawHover(w, ui) {
  if (!ui.mouse) return;
  const [mx, my] = ui.mouse;
  const inside = dist(mx, my, S.cx, S.cy) <= S.r + 2;
  const x = Math.round(mx);
  const y = Math.round(my);
  if (inside) {
    // Light-gun reticle.
    pset(x - 4, y, AMBER); pset(x - 3, y, AMBER); pset(x + 3, y, AMBER); pset(x + 4, y, AMBER);
    pset(x, y - 4, AMBER); pset(x, y - 3, AMBER); pset(x, y + 3, AMBER); pset(x, y + 4, AMBER);
    pset(x, y, AMBER);
  } else {
    // Plain pointer.
    for (let i = 0; i < 6; i++) { pset(x, y + i, AMBER); if (i < 4) pset(x + i, y + i, AMBER); }
    pset(x + 1, y + 4, AMBER); pset(x + 2, y + 5, AMBER);
  }
}

// Hit test for the pop-up menu. Returns an action name, 'box' for a click inside, or null.
export function menuHit(sc, x, y) {
  const m = sc.menu;
  if (!m) return null;
  if (x < m.x || x >= m.x + m.w || y < m.y || y >= m.y + m.h) return null;
  for (const r of m.rows) {
    if (y >= r.y && y < r.y + r.h) return r.enabled ? r.action : 'box';
  }
  return 'box';
}

export { ditherRect, disc, diamondOutline, dset, fb, W };
