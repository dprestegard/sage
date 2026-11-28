// Radar scope: sweep, phosphor persistence, blips, track tag + pop-up menu at the blip,
// scope-edge alerts, threatened-city markers, and light-gun hit testing.
import { SC, TAU, BLACK, DIM, BRIGHT, AMBER, SCOPE_W, bearing, angAhead, inSector, rand, dist, clamp } from './config.js';
import { fb, bayer, pset, dpset, rect, frame, line, circle, fillCircle, diamond } from './render.js';
import { drawText, textW, centerText } from './text.js';
import { interrogate, fightersOn, fighterName, missileName, siteFor, pad2 } from './units.js';

// ---- precomputed scope pixels ----
const pix = [], gratIdx = [];
for (let y = 0; y < SCOPE_W; y++) for (let x = 0; x < SCOPE_W; x++) {
  const dx = x + 0.5 - SC.x, dy = y + 0.5 - SC.y, r = Math.hypot(dx, dy);
  const idx = y * 480 + x;
  if (r < SC.r - 1) {
    const a = bearing(x + 0.5, y + 0.5);
    pix.push(idx, x, y, a);
    for (const R of [36, 72, 108]) if (Math.abs(r - R) < 0.5 && Math.round(a * R) % 3 === 0) gratIdx.push(idx);
    if ((Math.abs(dx) < 0.5 || Math.abs(dy) < 0.5) && (r | 0) % 4 === 0 && r > 6) gratIdx.push(idx);
    const deg = a * 180 / Math.PI;
    if (r > SC.r - 6 && Math.abs(deg / 30 - Math.round(deg / 30)) * 30 < 0.6) gratIdx.push(idx);
  } else if (r < SC.r + 0.2) gratIdx.push(idx);
}
const NPIX = pix.length / 4;
const PIX = new Float32Array(pix);

export function updateSweep(G, dt) {
  const sw = G.sweep, prev = sw.a;
  sw.a = (sw.a + (TAU * dt) / sw.period) % TAU;
  const step = angAhead(sw.a, prev);
  for (const tr of G.tracks) {
    if (!tr.alive) continue;
    if (dist(tr.x, tr.y, SC.x, SC.y) > G.detectR) continue;
    const ba = bearing(tr.x, tr.y);
    if (angAhead(ba, prev) <= step) sweepHit(G, tr, ba);
  }
}
function sweepHit(G, tr, ba) {
  const M = G.mach;
  if (M.blank > 0) return;
  if (inSector(ba, M.fx.blind)) return;
  const j = M.fx.jitter;
  if (tr.disp) { tr.trail.unshift(tr.disp); if (tr.trail.length > 3) tr.trail.pop(); }
  tr.disp = { x: tr.x + (j ? rand(-j, j) : 0), y: tr.y + (j ? rand(-j, j) : 0) };
  tr.sweptAt = G.t;
  if (!tr.seen) {
    tr.seen = true; tr.num = G.nextNum; G.nextNum = G.nextNum % 99 + 1;
    interrogate(G, tr);
    G.sfx('ping');
  }
}
export const persistOf = (G) => G.sweep.period * 0.92;
export function isVisible(G, tr) { return tr.alive && tr.disp && G.t - tr.sweptAt <= persistOf(G); }
export function visibleTracks(G) { return G.tracks.filter((t) => isVisible(G, t)); }

// ---- drawing ----
export function drawScopeBase(G, decorOnly = false) {
  const sw = G.sweep, k = sw.period / TAU / 0.35; // afterglow ~0.35 s behind the beam
  const flick = decorOnly ? 1 : G.mach.flicker;
  const blind = decorOnly ? null : G.mach.fx.blind;
  const blank = !decorOnly && G.mach.blank > 0;
  for (let i = 0; i < NPIX; i++) {
    const o = i * 4, idx = PIX[o], x = PIX[o + 1], y = PIX[o + 2], a = PIX[o + 3];
    if (blank) { if (Math.random() < 0.03) fb[idx] = DIM; continue; }
    if (blind && inSector(a, blind)) { if (Math.random() < 0.07) fb[idx] = DIM; continue; }
    const d = angAhead(sw.a, a);
    const v = Math.exp(-d * k) * 0.85 * flick;  // dim only: sweep never reaches bright
    if (v > 0.07 && bayer(x, y) < v * 16) fb[idx] = DIM;
  }
  for (const idx of gratIdx) fb[idx] = DIM;
}

function blipShape(x, y, friend, fade) {
  x = Math.round(x); y = Math.round(y);
  const put = (px, py) => pset(px, py, bayer(px, py) < fade * 16 ? BRIGHT : DIM);
  if (friend) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx || dy) put(x + dx, y + dy);
    pset(x, y, BLACK);
    pset(x - 1, y, BRIGHT); pset(x + 1, y, BRIGHT);
  } else {
    for (let dy = -3; dy <= 3; dy++) { const w = 3 - Math.abs(dy); for (let dx = -w; dx <= w; dx++) put(x + dx, y + dy); }
    pset(x, y, BRIGHT); pset(x - 1, y, BRIGHT); pset(x + 1, y, BRIGHT); pset(x, y - 1, BRIGHT); pset(x, y + 1, BRIGHT);
  }
}
function corners(x, y, r, c) {
  x = Math.round(x); y = Math.round(y);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    pset(x + sx * r, y + sy * r, c); pset(x + sx * (r - 1), y + sy * r, c); pset(x + sx * r, y + sy * (r - 1), c);
  }
}

export function drawMap(G) {
  for (const b of G.bases) {
    const x = b.x, y = b.y;
    pset(x, y - 1, DIM); pset(x - 1, y, DIM); pset(x + 1, y, DIM); pset(x - 2, y + 1, DIM); pset(x + 2, y + 1, DIM);
    drawText(b.ab, x - 5, y + 3, DIM);
  }
  for (const s of G.sites) {
    line(s.x - 2, s.y + 1, s.x + 2, s.y + 1, DIM); pset(s.x - 1, s.y, DIM); pset(s.x + 1, s.y, DIM); pset(s.x, s.y - 1, DIM);
    drawText(s.ab, s.x + 4, s.y - 2, DIM);
  }
  const blink = (G.t * 4 | 0) % 2 === 0;
  for (const c of G.cities) {
    if (c.alive) {
      rect(c.x - 1, c.y - 1, 3, 3, DIM);
      if (c.hp > 1) frame(c.x - 2, c.y - 2, 5, 5, DIM);
      drawText(c.ab, c.x + 4, c.y - 2, DIM);
      if (c.threat < 40) {
        const urgent = c.threat < 15;
        circle(c.x, c.y, 7, urgent && blink ? BRIGHT : DIM, 1, urgent ? 0 : 2);
        if (urgent) circle(c.x, c.y, 9, blink ? DIM : BLACK, 1, 2);
      }
    } else {
      line(c.x - 2, c.y - 2, c.x + 2, c.y + 2, DIM); line(c.x - 2, c.y + 2, c.x + 2, c.y - 2, DIM);
      drawText(c.ab, c.x + 4, c.y - 2, DIM);
    }
  }
}

export function drawBlips(G) {
  const P = persistOf(G);
  for (const tr of G.tracks) {
    if (!tr.alive || !tr.disp) continue;
    const age = G.t - tr.sweptAt;
    if (age > P) continue;
    const life = 1 - age / P;
    tr.trail.forEach((p, i) => {
      const lvl = [0.9, 0.6, 0.35][i] * Math.min(1, life + 0.3);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) dpset(p.x + dx - 0.5, p.y + dy - 0.5, lvl, DIM);
    });
    const fade = age < P * 0.55 ? 1 : 1 - (age - P * 0.55) / (P * 0.45);
    const friend = tr.vid ? !(tr.kind === 'bomber' || tr.kind === 'fast') && tr.kind !== 'ghost' : tr.iff === 'FRND';
    blipShape(tr.disp.x, tr.disp.y, friend, fade);
  }
}

export function drawOwn(G) {
  for (const f of G.fighters) {
    if (f.state !== 'out' && f.state !== 'return') continue;
    const x = Math.round(f.x), y = Math.round(f.y);
    if (f.state === 'out' && f.target && f.target.disp) line(x, y, f.target.disp.x, f.target.disp.y, DIM, 1, 2);
    if (f.state === 'out') rect(x - 1, y - 1, 3, 3, AMBER);
    else { frame(x - 1, y - 1, 3, 3, AMBER); }
    pset(x + Math.round(Math.cos(f.hd) * 2.6), y + Math.round(Math.sin(f.hd) * 2.6), AMBER);
    if (G.sel === f) corners(x, y, 5, AMBER);
  }
  for (const m of G.missiles) {
    m.trail.forEach((p, i) => dpset(p[0], p[1], 1 - i * 0.22, DIM));
    rect(Math.round(m.x) - 1, Math.round(m.y) - 1, 2, 2, AMBER);
  }
}

export function drawFx(G) {
  for (const e of G.fx) {
    const u = e.t / e.dur;
    if (e.kind === 'boom') {
      if (e.t < 0.08) fillCircle(e.x, e.y, 3, AMBER);
      const r = 2 + u * 9;
      fillCircle(e.x, e.y, r * 0.7, AMBER, (1 - u) * 0.6);
      circle(e.x, e.y, r, u < 0.35 ? AMBER : u < 0.65 ? BRIGHT : DIM, 1 - u * 0.5);
    } else if (e.kind === 'nuke') {
      const R = e.r || 15, r = R * Math.min(1, e.t / 0.25);
      fillCircle(e.x, e.y, r, AMBER, Math.max(0, 1 - u * 1.1));
      circle(e.x, e.y, r + 1, u < 0.5 ? BRIGHT : DIM);
      circle(e.x, e.y, R + 4 + u * 10, DIM, 1 - u, 2);
    } else if (e.kind === 'city') {
      fillCircle(e.x, e.y, 3 + u * 6, AMBER, 1 - u);
      circle(e.x, e.y, 4 + u * 14, u < 0.5 ? AMBER : DIM, 1 - u * 0.6);
    } else if (e.kind === 'puff') {
      circle(e.x, e.y, 2 + u * 5, DIM, 1 - u);
    } else if (e.kind === 'gun') {
      circle(e.x, e.y, 3 + u * 3, DIM);
    } else if (e.kind === 'text') {
      const y = e.y - u * 8;
      if (u < 0.8 || ((e.t * 10) | 0) % 2) {
        const w = textW(e.s);
        const x = clamp(e.x - w / 2, 3, SCOPE_W - w - 3);
        rect(x - 1, y - 1, w + 2, 7, BLACK);
        drawText(e.s, x, y, e.c);
      }
    }
  }
}

// Rim arcs + headline text inside the scope square. Critical alerts live here, not only in the panel.
export function drawAlerts(G) {
  const blink = (G.t * 5 | 0) % 2 === 0;
  let topY = 1, botY = 293;
  for (const al of G.alerts) {
    if (al.bearing != null && blink) {
      for (let k = -14; k <= 14; k++) {
        const a = al.bearing + (k * Math.PI) / 180;
        for (const rr of [SC.r + 1, SC.r + 2, SC.r + 3]) pset(SC.x + Math.sin(a) * rr, SC.y - Math.cos(a) * rr, al.kind === 'city' ? AMBER : BRIGHT);
      }
    }
    if (al.kind === 'city') {
      if (blink || al.t < 0.3) centerText(al.text, SC.x, topY, AMBER);
      topY += 7;
    } else {
      if (blink) centerText(al.text, SC.x, botY, AMBER);
      botY -= 7;
    }
  }
  // Whole-rim flicker while any machine event is in its warning phase.
  if (G.mach.events.some((e) => e.phase === 'warn') && blink) circle(SC.x, SC.y, SC.r + 2, BRIGHT, 1, 3);
}

// Fault badges in the scope's bottom corners: click to send a crew.
export function drawBadges(G) {
  G.ui.badges = [];
  const blink = (G.t * 3 | 0) % 2 === 0;
  let y = 262;
  for (const ev of G.mach.events) {
    const txt = ev.repairing ? `${ev.short} FIXING` : ev.phase === 'warn' ? `${ev.short}!` : `${ev.short}! X=FIX`;
    const w = textW(txt) + 4;
    rect(2, y, w, 8, BLACK);
    frame(2, y, w, 8, ev.repairing ? DIM : AMBER);
    if (ev.repairing) {
      const p = clamp(ev.rt / (ev.rdur || 1), 0, 1);
      rect(3, y + 6, Math.round((w - 2) * p), 1, DIM);
    }
    drawText(txt, 4, y + 2, ev.repairing ? DIM : blink ? AMBER : BRIGHT);
    G.ui.badges.push({ x: 2, y, w, h: 8, ev });
    y -= 10;
  }
  const busy = G.mach.events.filter((e) => e.repairing).length;
  drawText(`CREWS ${G.mach.crews - busy}/${G.mach.crews}`, 250, 288, DIM);
}

// ---- track tag + pop-up menu ----
export function trackLines(G, tr) {
  const iff = tr.iffT > 0 ? 'IFF..' : tr.iff;
  const L = [];
  L.push({ s: `T${pad2(tr.num)} ${iff}`, c: BRIGHT });
  L.push({ s: `${tr.kt}KT ${tr.alt}K${tr.alt >= 50 ? '!' : ''}`, c: tr.alt >= 50 ? AMBER : BRIGHT });
  if (tr.vid) L.push({ s: `VID ${tr.vid}`, c: AMBER });
  const fs = fightersOn(G, tr);
  if (fs.length) L.push({ s: `${fs[0].type} INBOUND`, c: DIM });
  else if (tr.note) L.push({ s: tr.note, c: DIM });
  return L;
}
export function menuItems(G, tr) {
  const fname = fighterName(G), mname = missileName(G);
  const anyF = G.fighters.some((f) => f.state === 'ready' || f.state === 'return');
  const { site, why } = siteFor(G, tr);
  const items = [
    { s: `1 ${fname}`, act: 'fighter', en: anyF },
    { s: site ? `2 ${mname}` : `2 ${mname} ${why === 'RELOADING' ? 'RLD' : 'RNG'}`, act: 'missile', en: !!site },
  ];
  if (fightersOn(G, tr).length) items.push({ s: 'R RECALL', act: 'recall', en: true });
  items.push({ s: 'ESC CLOSE', act: 'close', en: true });
  return items;
}

function placeBox(bx, by, w, h) {
  const cands = [[bx + 9, by - 6], [bx - 9 - w, by - 6], [bx + 9, by - h + 4], [bx - 9 - w, by - h + 4], [bx - w / 2, by + 9], [bx - w / 2, by - 9 - h]];
  for (const [cx, cy] of cands) {
    const x = clamp(Math.round(cx), 2, SCOPE_W - 2 - w), y = clamp(Math.round(cy), 9, 290 - h);
    const overlap = !(x > bx + 5 || x + w < bx - 5 || y > by + 5 || y + h < by - 5);
    if (!overlap) return [x, y];
  }
  return [clamp(Math.round(bx + 9), 2, SCOPE_W - 2 - w), clamp(Math.round(by + 9), 9, 290 - h)];
}

export function drawSelection(G) {
  G.ui.menu = null;
  const sel = G.sel;
  if (!sel) return;
  let bx, by, lines, items;
  if (G.selKind === 'track') {
    if (!sel.alive || !sel.disp) { G.sel = null; return; }
    bx = sel.disp.x; by = sel.disp.y;
    corners(bx, by, 6, AMBER);
    lines = trackLines(G, sel); items = menuItems(G, sel);
  } else {
    if (sel.state !== 'out' && sel.state !== 'return') { G.sel = null; return; }
    bx = sel.x; by = sel.y;
    lines = [{ s: `${sel.type} #${sel.num}`, c: AMBER }, { s: `${sel.state === 'out' ? 'OUTBOUND' : 'RTB'} FUEL ${Math.max(0, sel.fuel | 0)}`, c: BRIGHT }, { s: 'CLICK TRACK=RETARGET', c: DIM }];
    items = [];
    if (sel.state === 'out') items.push({ s: 'R RECALL', act: 'frecall', en: true });
    items.push({ s: 'ESC CLOSE', act: 'close', en: true });
  }
  const all = [...lines, ...items];
  const w = Math.max(...all.map((l) => textW(l.s))) + 5;
  const h = lines.length * 6 + 3 + items.length * 6 + 3;
  const [x, y] = placeBox(bx, by, w, h);
  // leader line from blip to box
  const lx = x > bx ? x : x + w - 1, ly = clamp(by, y, y + h - 1);
  line(bx + (x > bx ? 5 : -5), by, lx, ly, DIM);
  rect(x, y, w, h, BLACK); frame(x, y, w, h, DIM);
  let yy = y + 2;
  for (const l of lines) { drawText(l.s, x + 3, yy, l.c); yy += 6; }
  line(x + 1, yy, x + w - 2, yy, DIM); yy += 2;
  const menu = { x, y, w, h, items: [] };
  const m = G.ui.mouse;
  for (const it of items) {
    const hov = m.x >= x && m.x < x + w && m.y >= yy - 1 && m.y < yy + 5;
    if (hov && it.en) rect(x + 1, yy - 1, w - 2, 7, DIM);
    drawText(it.s, x + 3, yy, !it.en ? DIM : hov ? AMBER : BRIGHT);
    menu.items.push({ y0: yy - 1, y1: yy + 5, act: it.act, en: it.en });
    yy += 6;
  }
  G.ui.menu = menu;
}

export function drawHover(G) {
  const h = G.ui.hover;
  if (h && h !== G.sel && h.disp) corners(h.disp.x, h.disp.y, 6, DIM);
}

// ---- light-gun hit tests ----
export function hitTrack(G, x, y) {
  let best = null, bd = 9;
  for (const tr of visibleTracks(G)) { const d = dist(x, y, tr.disp.x, tr.disp.y); if (d < bd) { bd = d; best = tr; } }
  return best;
}
export function hitFighter(G, x, y) {
  let best = null, bd = 6;
  for (const f of G.fighters) {
    if (f.state !== 'out' && f.state !== 'return') continue;
    const d = dist(x, y, f.x, f.y); if (d < bd) { bd = d; best = f; }
  }
  return best;
}
