// The analog scope layer, drawn smoothly at the screen's real resolution: a P7 tube
// (blue-white flash, yellow-green afterglow), the sweep, grain, the map overlay,
// static, explosions and the computer's symbols. No pixel grid, no dithering.
//
// Every function draws into a 2D context whose transform maps the 768x480 logical
// grid to device pixels; `s` is device pixels per logical pixel (for caches).
// Brightness rule: only blips and explosions get the bright P7 flash. The sweep,
// rings, map, static and grain stay clearly dimmer.

import { SCOPE, COAST, radarWedge } from './map.js';
import {
  TUNE, isVisible, isAirborne, trackById, shownPos, clampToScope, fighterOn, missileOn,
  darkRadar, selectedTrack, selectedFighter, selectedGround, goalObj, missileOption, dist,
} from './units.js';
import { staticLines } from './threats.js';

const { cx, cy, r: R } = SCOPE;
const TAU = Math.PI * 2;

export const RGB = {
  flash: [223, 233, 255],
  glow: [184, 208, 64],
  mid: [90, 106, 28],
  amber: [255, 170, 40],
  red: [255, 60, 40],
};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

// ---------------------------------------------------------------- caches

const mk = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

function glowSprite(s, color, radius, core) {
  const px = Math.ceil(radius * 2 * s);
  const c = mk(px, px);
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(core / radius, rgba(color, 0.92));
  gr.addColorStop(Math.min(0.95, (core / radius) * 2.1), rgba(color, 0.34));
  gr.addColorStop(1, rgba(color, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, px, px);
  return { c, radius };
}

function noiseTexture(size, density, color, maxA) {
  const c = mk(size, size);
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    if (Math.random() < density) {
      const a = Math.pow(Math.random(), 1.6) * maxA;
      img.data[i * 4] = color[0];
      img.data[i * 4 + 1] = color[1];
      img.data[i * 4 + 2] = color[2];
      img.data[i * 4 + 3] = Math.round(a * 255);
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

function makeOverlay(s) {
  const c = mk(480 * s, 480 * s);
  const x = c.getContext('2d');
  x.scale(s, s);
  x.save();
  x.beginPath();
  x.arc(cx, cy, R, 0, TAU);
  x.clip();
  // map overlay: a faint, steady outline (not painted by the sweep)
  x.strokeStyle = 'rgba(150,180,80,0.17)';
  x.lineWidth = 0.75;
  x.lineJoin = 'round';
  for (const poly of COAST) {
    x.beginPath();
    poly.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
    x.stroke();
  }
  // range rings
  x.strokeStyle = 'rgba(150,180,80,0.10)';
  x.lineWidth = 0.6;
  for (const f of [0.25, 0.5, 0.75]) {
    x.beginPath();
    x.arc(cx, cy, R * f, 0, TAU);
    x.stroke();
  }
  x.restore();
  // bearing marks on the rim
  for (let k = 0; k < 72; k++) {
    const a = (k * TAU) / 72;
    const long = k % 6 === 0;
    x.strokeStyle = long ? 'rgba(150,180,80,0.22)' : 'rgba(150,180,80,0.12)';
    x.lineWidth = long ? 0.8 : 0.5;
    const r0 = R - (long ? 6 : 3);
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    x.stroke();
  }
  x.fillStyle = 'rgba(150,180,80,0.25)';
  x.beginPath();
  x.arc(cx, cy, 1.1, 0, TAU);
  x.fill();
  return c;
}

function makeBezel(s) {
  const c = mk(480 * s, 480 * s);
  const x = c.getContext('2d');
  x.scale(s, s);
  // inner vignette: slight, so blips at the rim stay readable
  const v = x.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.26)');
  x.fillStyle = v;
  x.beginPath();
  x.arc(cx, cy, R, 0, TAU);
  x.fill();
  // the metal bezel ring
  const b = x.createRadialGradient(cx, cy, R, cx, cy, R + 10);
  b.addColorStop(0, '#050607');
  b.addColorStop(0.18, '#2c3138');
  b.addColorStop(0.45, '#4a515a');
  b.addColorStop(0.75, '#22262b');
  b.addColorStop(1, '#0c0d0f');
  x.fillStyle = b;
  x.beginPath();
  x.arc(cx, cy, R + 10, 0, TAU);
  x.arc(cx, cy, R + 0.4, 0, TAU, true);
  x.fill('evenodd');
  // glass glint
  const glint = x.createLinearGradient(cx - R, cy - R, cx, cy);
  glint.addColorStop(0, 'rgba(255,255,255,0.035)');
  glint.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = glint;
  x.beginPath();
  x.arc(cx, cy, R, Math.PI * 1.0, Math.PI * 1.5);
  x.arc(cx, cy, R * 0.82, Math.PI * 1.5, Math.PI * 1.0, true);
  x.fill();
  return c;
}

export function createAnalog() {
  return { s: 0 };
}

function ensure(A, s) {
  if (A.s === s) return;
  A.s = s;
  A.overlay = makeOverlay(s);
  A.bezel = makeBezel(s);
  A.flash = glowSprite(s, RGB.flash, 10, 2.4);
  A.glow = glowSprite(s, RGB.glow, 10, 2.6);
  A.amber = glowSprite(s, RGB.amber, 8, 1.6);
  A.soft = glowSprite(s, RGB.glow, 30, 4);
  A.orange = glowSprite(s, [255, 120, 30], 30, 5);
  if (!A.grain) {
    A.grain = [0, 1, 2].map(() => noiseTexture(256, 0.07, RGB.glow, 0.5));
    A.hash = [0, 1].map(() => noiseTexture(128, 0.5, RGB.glow, 0.55));
  }
}

function sprite(ctx, spr, x, y, a, k = 1) {
  if (a <= 0.004) return;
  ctx.globalAlpha = Math.min(1, a);
  const r = spr.radius * k;
  ctx.drawImage(spr.c, x - r, y - r, r * 2, r * 2);
}

// Fill the current path with a noise texture at device resolution and a random offset.
function noiseFill(ctx, s, tex, alpha) {
  const pat = ctx.createPattern(tex, 'repeat');
  if (pat.setTransform) {
    pat.setTransform(new DOMMatrix().scale(1 / s).translate(Math.random() * 256, Math.random() * 256));
  }
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pat;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function wedgePath(ctx, a0, a1, r = R) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, a0, a1);
  ctx.closePath();
}

function circlePath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

// ---------------------------------------------------------------- phosphor curves

// Afterglow of the newest paint: bright, then a long yellow-green tail, gone by the
// time the sim stops counting the paint as visible.
function afterglow(age, hold) {
  const base = 0.36 + 0.64 * Math.exp(-age / 1.1);
  const fade = Math.min(1, Math.max(0, (hold - age) / 0.5));
  return base * fade;
}

const flashOf = (age) => (age < 0.32 ? Math.exp(-age / 0.075) : 0);

// ---------------------------------------------------------------- pieces

function drawTubeFace(ctx) {
  const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  gr.addColorStop(0, '#0b1209');
  gr.addColorStop(1, '#030503');
  ctx.fillStyle = gr;
  circlePath(ctx, cx, cy, R);
  ctx.fill();
}

function drawSweep(ctx, g, flick) {
  if (g.effects.sweepStop) return;
  const head = g.sweep;
  const tail = 0.42;
  ctx.globalCompositeOperation = 'lighter';
  if (ctx.createConicGradient) {
    const gr = ctx.createConicGradient(head - tail, cx, cy);
    gr.addColorStop(0, rgba(RGB.glow, 0));
    gr.addColorStop((tail / TAU) * 0.999, rgba(RGB.glow, 0.075 * flick));
    gr.addColorStop(tail / TAU, rgba(RGB.glow, 0));
    gr.addColorStop(1, rgba(RGB.glow, 0));
    ctx.fillStyle = gr;
    circlePath(ctx, cx, cy, R);
    ctx.fill();
  } else {
    for (let i = 0; i < 16; i++) {
      const a0 = head - tail + (tail * i) / 16;
      ctx.fillStyle = rgba(RGB.glow, (0.075 * flick * i) / 16);
      wedgePath(ctx, a0, a0 + tail / 16 + 0.002);
      ctx.fill();
    }
  }
  ctx.strokeStyle = rgba(RGB.glow, 0.42 * flick);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(head) * R, cy + Math.sin(head) * R);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}

function drawRadarWedges(ctx, A, s, g, now) {
  for (let i = 0; i < g.radars.length; i++) {
    const w = radarWedge(i);
    if (darkRadar(g, i)) {
      ctx.fillStyle = 'rgba(0,0,0,0.86)';
      wedgePath(ctx, w.a0, w.a0 + w.width);
      ctx.fill();
      const blink = Math.floor(now * 3) & 1;
      ctx.strokeStyle = rgba(RGB.amber, blink ? 0.45 : 0.25);
      ctx.lineWidth = 0.8;
      ctx.setLineDash([4, 4]);
      for (const a of [w.a0, w.a0 + w.width]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if (g.effects.stale === i) {
      // A garbled link shimmers a little. That's the only hint on the scope.
      ctx.save();
      wedgePath(ctx, w.a0, w.a0 + w.width);
      ctx.globalCompositeOperation = 'lighter';
      noiseFill(ctx, s, A.grain[Math.floor(Math.random() * 3)], 0.5);
      ctx.restore();
    }
  }
}

// Where a line from (x0,y0) through (x1,y1) leaves the scope.
function exitPoint(x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const b = fx * ux + fy * uy;
  const c = fx * fx + fy * fy - R * R;
  const t = -b + Math.sqrt(Math.max(0, b * b - c));
  return { x: x0 + ux * t, y: y0 + uy * t };
}

function drawStatic(ctx, A, s, g, flick) {
  for (const t of g.tracks) {
    if (t.kind !== 'static' || Math.hypot(t.x - cx, t.y - cy) > R + 30) continue;
    const a = Math.atan2(t.y - cy, t.x - cx);
    const h = TUNE.staticHalf;
    // the main radar's wedge: noise from the centre out, no clue about range
    ctx.save();
    wedgePath(ctx, a - h, a + h);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    wedgePath(ctx, a - h, a + h);
    noiseFill(ctx, s, A.hash[Math.floor(Math.random() * 2)], 0.42 * flick);
    for (let k = 0; k < 7; k++) {
      const b = a + (Math.random() * 2 - 1) * h;
      ctx.strokeStyle = rgba(RGB.glow, 0.05 + Math.random() * 0.1);
      ctx.lineWidth = 0.5 + Math.random();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R);
      ctx.stroke();
    }
    ctx.restore();
    // each outlying radar's fainter line, running through the bomber
    ctx.globalCompositeOperation = 'lighter';
    for (const i of staticLines(g, t)) {
      const rd = g.radars[i];
      const end = exitPoint(rd.x, rd.y, t.x, t.y);
      const len = Math.hypot(end.x - rd.x, end.y - rd.y);
      const ux = (end.x - rd.x) / len;
      const uy = (end.y - rd.y) / len;
      ctx.strokeStyle = rgba(RGB.glow, 0.2 * flick);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let d = 0; d <= len; d += 5) {
        const j = (Math.random() * 2 - 1) * 1.3;
        const px = rd.x + ux * d - uy * j;
        const py = rd.y + uy * d + ux * j;
        if (d === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = rgba(RGB.glow, 0.05 * flick);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rd.x, rd.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

// ---------------------------------------------------------------- marks

function markPath(ctx, shape, x, y, r) {
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x, y, r, 0, TAU);
  else if (shape === 'diamond') {
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  } else if (shape === 'square') ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
}

const IFF_SHAPE = { FRIEND: 'circle', 'NO REPLY': 'diamond', GARBLED: 'square' };

function drawIffMark(ctx, g, t, p) {
  if (!t.iff || t.iffMarkAt < 0) return;
  const life = TUNE.iffMarkSweeps * TUNE.sweepPeriod * (g.ups.has('phosphor') ? 2 : 1);
  const age = g.time - t.iffMarkAt;
  if (age > life) return;
  const a = 0.62 * Math.pow(1 - age / life, 0.7);
  ctx.strokeStyle = rgba(RGB.glow, a);
  ctx.lineWidth = 0.9;
  markPath(ctx, IFF_SHAPE[t.iff], p.x + 9, p.y - 9, 2.8);
  ctx.stroke();
}

function drawVisualMark(ctx, t, p) {
  if (!t.vis) return;
  const x = p.x + 9;
  const y = p.y + 9;
  ctx.fillStyle = rgba(RGB.glow, 0.78);
  ctx.strokeStyle = rgba(RGB.glow, 0.78);
  ctx.lineWidth = 1;
  if (t.vis === 'BOMBER' || t.vis === 'CARRIER') {
    markPath(ctx, 'diamond', x, y, 3.4);
    ctx.fill();
    if (t.vis === 'CARRIER') {
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 5.5);
      ctx.lineTo(x + 4, y + 5.5);
      ctx.stroke();
    }
  } else if (t.vis === 'AIRLINER') {
    ctx.beginPath();
    ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
    ctx.moveTo(x + 1, y - 3); ctx.lineTo(x + 1, y + 3);
    ctx.moveTo(x - 3.5, y - 1.5); ctx.lineTo(x - 3.5, y + 1.5);
    ctx.stroke();
  } else if (t.vis === 'SLEIGH') {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? 1.5 : 3.6;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(x - 2.5, y - 2.5); ctx.lineTo(x + 2.5, y + 2.5);
    ctx.moveTo(x + 2.5, y - 2.5); ctx.lineTo(x - 2.5, y + 2.5);
    ctx.stroke();
  }
}

function bracket(ctx, x, y, h, color, a, w = 1) {
  ctx.strokeStyle = rgba(color, a);
  ctx.lineWidth = w;
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.moveTo(x + sx * h, y + sy * (h - 3));
      ctx.lineTo(x + sx * h, y + sy * h);
      ctx.lineTo(x + sx * (h - 3), y + sy * h);
    }
  }
  ctx.stroke();
}

// ---------------------------------------------------------------- tracks

function drawTracks(ctx, A, g, now, flick) {
  const long = g.ups.has('phosphor');
  const trailN = long ? 5 : 3;
  ctx.globalCompositeOperation = 'lighter';
  for (const t of g.tracks) {
    if (!t.paints.length || !isVisible(g, t)) continue;
    const p = t.paints[0];
    const age = g.time - p.t;
    const hold = Math.max(p.hold || 0, g.sweepPeriod * 1.35 + 0.15);
    const I = afterglow(age, hold) * flick;
    const small = t.kind === 'fastmissile';
    // fading trail: earlier paints, smaller and dimmer
    for (let i = Math.min(trailN, t.paints.length - 1); i >= 1; i--) {
      const q = t.paints[i];
      if (dist(q.x, q.y, p.x, p.y) < 2.5) continue;
      sprite(ctx, A.glow, q.x, q.y, I * 0.5 * Math.pow(0.62, i - 1), 0.62 - i * 0.05);
    }
    sprite(ctx, A.glow, p.x, p.y, I * 0.95, small ? 0.72 : 1);
    const fl = flashOf(age) * flick;
    if (fl > 0) sprite(ctx, A.flash, p.x, p.y, fl, small ? 0.8 : 1.08);
    if (small) {
      // a fast missile draws a short streak along its course
      const v = Math.hypot(t.vx, t.vy) || 1;
      ctx.strokeStyle = rgba(RGB.glow, 0.55 * I);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (t.vx / v) * 9, p.y - (t.vy / v) * 9);
      ctx.stroke();
    }
    if (t.kind === 'static' && t.located) {
      // the computer's fix: static ticks around a solid centre
      ctx.strokeStyle = rgba(RGB.glow, 0.5 * I + 0.15);
      ctx.lineWidth = 0.9;
      for (let k = 0; k < 4; k++) {
        const a = k * (TAU / 4) + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, a - 0.35, a + 0.35);
        ctx.stroke();
      }
    }
    if (long) {
      const v = Math.hypot(t.vx, t.vy) || 1;
      ctx.strokeStyle = rgba(RGB.glow, 0.22 * flick);
      ctx.lineWidth = 0.7;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(p.x + (t.vx / v) * 7, p.y + (t.vy / v) * 7);
      ctx.lineTo(p.x + (t.vx / v) * 26, p.y + (t.vy / v) * 26);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const t of g.tracks) {
    if (!t.paints.length || !isVisible(g, t)) continue;
    const p = t.paints[0];
    drawIffMark(ctx, g, t, p);
    drawVisualMark(ctx, t, p);
    const m = missileOn(g, t.id);
    if (m) bracket(ctx, p.x, p.y, 10, RGB.amber, Math.floor(now * 8) & 1 ? 0.9 : 0.45);
    else if (fighterOn(g, t.id)) bracket(ctx, p.x, p.y, 9, RGB.amber, 0.7);
  }
}

function drawOwnUnits(ctx, A, g) {
  ctx.lineJoin = 'round';
  for (const own of g.fighters) {
    if (!isAirborne(own)) continue;
    const f = { ...own, ...clampToScope(own.x, own.y) };
    if (f.targetId) {
      const t = trackById(g, f.targetId);
      if (t && isVisible(g, t)) {
        const p = shownPos(t);
        ctx.strokeStyle = rgba(RGB.amber, 0.3);
        ctx.lineWidth = 0.7;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    let a = f.heading || 0;
    if (f.state === 'id' || f.state === 'attack') a = 0;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    ctx.strokeStyle = rgba(f.damaged ? RGB.red : RGB.amber, 0.95);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(f.x + ux * 6, f.y + uy * 6);
    ctx.lineTo(f.x - ux * 4 - uy * 5, f.y - uy * 4 + ux * 5);
    ctx.lineTo(f.x - ux * 1.5, f.y - uy * 1.5);
    ctx.lineTo(f.x - ux * 4 + uy * 5, f.y - uy * 4 - ux * 5);
    ctx.closePath();
    ctx.stroke();
    if (f.state === 'id' || f.state === 'attack') {
      ctx.strokeStyle = rgba(RGB.amber, 0.4);
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(f.x + 6, f.y - 6, 13, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const m of g.missiles) {
    const n = m.trail.length;
    if (n > 1) {
      for (let i = 1; i < n; i++) {
        ctx.strokeStyle = rgba(RGB.amber, (i / n) * 0.55);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(m.trail[i - 1].x, m.trail[i - 1].y);
        ctx.lineTo(m.trail[i].x, m.trail[i].y);
        ctx.stroke();
      }
    }
    sprite(ctx, A.amber, m.x, m.y, 0.95, m.herc ? 0.75 : 0.55);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- ground

function xMark(ctx, x, y, r, color, a) {
  ctx.strokeStyle = rgba(color, a);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
  ctx.stroke();
}

function drawGround(ctx, A, g, threats, now) {
  const hot = new Map();
  for (const th of threats) {
    const k = th.goal.type + th.goal.i;
    const prev = hot.get(k);
    if (!prev || (th.tier === 'hostile' && prev.tier !== 'hostile') || (th.tier === prev.tier && th.eta < prev.eta)) hot.set(k, th);
  }
  const blink = (Math.floor(now * 6) & 1) === 0;
  const ring = (x, y, th) => {
    if (!th || th.eta > 45) return;
    if (th.tier === 'hostile') {
      ctx.strokeStyle = rgba(RGB.amber, th.critical ? (blink ? 1 : 0.5) : 0.7);
      ctx.lineWidth = th.critical ? 1.6 : 1;
      if (!th.critical) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TAU);
      ctx.stroke();
      if (th.critical) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if (th.critical) {
      ctx.strokeStyle = rgba(RGB.glow, 0.6);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };

  g.cities.forEach((c, i) => {
    if (!c.alive) {
      ctx.globalCompositeOperation = 'lighter';
      sprite(ctx, A.orange, c.x, c.y, 0.08 + 0.03 * Math.sin(now * 2 + i), 0.4);
      ctx.globalCompositeOperation = 'source-over';
      xMark(ctx, c.x, c.y, 5, RGB.mid, 0.9);
      return;
    }
    const th = hot.get('city' + i);
    const col = th && th.tier === 'hostile' ? RGB.amber : RGB.glow;
    ctx.fillStyle = rgba(col, th ? 0.85 : 0.5);
    ctx.fillRect(c.x - 5, c.y - 1, 3, 5);
    ctx.fillRect(c.x - 1.5, c.y - 5, 3, 9);
    ctx.fillRect(c.x + 2, c.y - 2, 3, 6);
    for (let k = 1; k < c.hp; k++) {
      ctx.strokeStyle = rgba(RGB.glow, 0.35);
      ctx.lineWidth = 0.7;
      ctx.setLineDash([1.5, 2]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 7 + k * 2, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ring(c.x, c.y, th);
  });

  const ground = [
    ...g.sites.map((o, i) => ({ o, type: 'site', i })),
    ...g.bases.map((o, i) => ({ o, type: 'base', i })),
    ...g.radars.map((o, i) => ({ o, type: 'radar', i })),
  ];
  for (const { o, type, i } of ground) {
    const a = type === 'radar' ? 0.38 : 0.55;
    ctx.strokeStyle = rgba(RGB.glow, a);
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    if (type === 'site') {
      ctx.moveTo(o.x, o.y - 4.5); ctx.lineTo(o.x + 4.5, o.y + 3.5); ctx.lineTo(o.x - 4.5, o.y + 3.5); ctx.closePath();
    } else if (type === 'base') {
      ctx.moveTo(o.x - 5, o.y); ctx.lineTo(o.x + 5, o.y);
      ctx.moveTo(o.x, o.y - 5); ctx.lineTo(o.x, o.y + 5);
      ctx.moveTo(o.x - 2, o.y + 4); ctx.lineTo(o.x + 2, o.y + 4);
    } else {
      ctx.arc(o.x, o.y, 3, 0, TAU);
      ctx.moveTo(o.x + 0.8, o.y);
      ctx.arc(o.x, o.y, 0.8, 0, TAU);
    }
    ctx.stroke();
    if (o.armor > 0) {
      ctx.strokeStyle = rgba(RGB.glow, 0.25);
      ctx.beginPath();
      ctx.rect(o.x - 7, o.y - 7, 14, 14);
      ctx.stroke();
    }
    if (o.out) xMark(ctx, o.x, o.y, 5.5, RGB.amber, blink ? 0.95 : 0.6);
    ring(o.x, o.y, hot.get(type + i));
  }
}

function drawRimAlerts(ctx, g, m, threats, now) {
  const fast = (Math.floor(now * 8) & 1) === 0;
  const seen = new Set();
  for (const th of threats) {
    if (!th.critical || th.tier !== 'hostile' || seen.has(th.track.id)) continue;
    seen.add(th.track.id);
    const p = shownPos(th.track);
    const tgt = goalObj(g, th.goal);
    const a = Math.atan2(p.y - cy, p.x - cx);
    ctx.strokeStyle = rgba(RGB.amber, 0.55);
    ctx.lineWidth = 0.9;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(p.x + (tgt.x - p.x) * 0.12, p.y + (tgt.y - p.y) * 0.12);
    ctx.lineTo(tgt.x, tgt.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (fast) {
      ctx.strokeStyle = rgba(RGB.amber, 0.95);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R - 1.5, a - 0.13, a + 0.13);
      ctx.stroke();
      const tip = R - 14;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.045) * (R - 5), cy + Math.sin(a - 0.045) * (R - 5));
      ctx.lineTo(cx + Math.cos(a) * tip, cy + Math.sin(a) * tip);
      ctx.lineTo(cx + Math.cos(a + 0.045) * (R - 5), cy + Math.sin(a + 0.045) * (R - 5));
      ctx.stroke();
    }
  }
  if (m.faults.some((f) => f.phase === 'warn') && (Math.floor(now * 5) & 1)) {
    ctx.strokeStyle = rgba(RGB.amber, 0.85);
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, R + 4, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawSelection(ctx, g, ui, now) {
  const sel = selectedTrack(g);
  if (sel && missileOption(g, sel).reason === 'RANGE') {
    ctx.strokeStyle = rgba(RGB.glow, 0.22);
    ctx.lineWidth = 0.7;
    ctx.setLineDash([3, 5]);
    for (const site of g.sites) {
      ctx.beginPath();
      ctx.arc(site.x, site.y, TUNE.missileRange, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  if (ui.hover && ui.hover.type === 'track') {
    const t = trackById(g, ui.hover.id);
    if (t && t.paints.length) {
      const p = shownPos(t);
      ctx.strokeStyle = rgba(RGB.amber, 0.4);
      ctx.lineWidth = 0.8;
      circlePath(ctx, p.x, p.y, 11);
      ctx.stroke();
    }
  }
  if (sel && sel.paints.length) {
    const p = shownPos(sel);
    bracket(ctx, p.x, p.y, 13, RGB.amber, 1, 1.3);
    if (g.ups.has('hercules')) {
      ctx.strokeStyle = rgba(RGB.amber, 0.7);
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -now * 12;
      circlePath(ctx, p.x, p.y, TUNE.herculesRadius);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }
  }
  const sf = selectedFighter(g);
  if (sf) {
    const p = clampToScope(sf.x, sf.y);
    bracket(ctx, p.x, p.y, 12, RGB.amber, 1, 1.3);
  }
  const sg = selectedGround(g);
  if (sg) {
    const o = goalObj(g, sg);
    if (o) bracket(ctx, o.x, o.y, 11, RGB.amber, 1, 1.3);
  }
}

// ---------------------------------------------------------------- explosions

function drawFx(ctx, A, fx) {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of fx.booms) {
    const t = b.age;
    if (b.kind === 'nuke') {
      const r = b.size;
      // afterglow scar, fading over several seconds
      sprite(ctx, A.soft, b.x, b.y, 0.5 * Math.max(0, 1 - t / 6), (r / 30) * 1.25);
      if (t < 1.25) {
        const u = t / 1.25;
        const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r * (0.5 + u * 0.6));
        gr.addColorStop(0, rgba(RGB.flash, (1 - u) * 0.9));
        gr.addColorStop(0.5, rgba(RGB.glow, (1 - u) * 0.6));
        gr.addColorStop(1, rgba(RGB.glow, 0));
        ctx.fillStyle = gr;
        circlePath(ctx, b.x, b.y, r * (0.5 + u * 0.6));
        ctx.fill();
      }
      if (t < 0.35) sprite(ctx, A.flash, b.x, b.y, 1 - t / 0.35, (r / 10) * 1.3);
      if (t < 1.6) {
        ctx.strokeStyle = rgba(RGB.flash, (1 - t / 1.6) * 0.8);
        ctx.lineWidth = 1.6;
        circlePath(ctx, b.x, b.y, r * (0.7 + t * 1.1));
        ctx.stroke();
        ctx.strokeStyle = rgba(RGB.glow, (1 - t / 1.6) * 0.4);
        ctx.lineWidth = 1;
        circlePath(ctx, b.x, b.y, r * (0.4 + t * 2.0));
        ctx.stroke();
      }
      // a little mushroom rising from ground zero, for the General
      if (t > 0.18 && t < 1.45) {
        const u = (t - 0.18) / 1.27;
        const rise = Math.min(1, u * 1.6) * 20;
        const a = (1 - u) * 0.75;
        ctx.strokeStyle = rgba(RGB.flash, a);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(b.x - 2.5, b.y);
        ctx.quadraticCurveTo(b.x - 1.5, b.y - rise * 0.5, b.x - 3, b.y - rise);
        ctx.moveTo(b.x + 2.5, b.y);
        ctx.quadraticCurveTo(b.x + 1.5, b.y - rise * 0.5, b.x + 3, b.y - rise);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(b.x, b.y - rise - 3, 9 + u * 3, 5 + u, 0, 0, TAU);
        ctx.stroke();
        sprite(ctx, A.glow, b.x, b.y - rise - 3, a * 0.8, 0.9);
      }
    } else {
      const size = b.size;
      const life = b.kind === 'city' ? 3.5 : 2.5;
      sprite(ctx, b.kind === 'city' ? A.orange : A.soft, b.x, b.y, 0.32 * Math.max(0, 1 - t / life), size / 22);
      if (t < 0.26) sprite(ctx, A.flash, b.x, b.y, 1 - t / 0.26, (size / 10) * (1 + t * 2));
      if (t < 0.9) {
        ctx.strokeStyle = rgba(b.kind === 'miss' ? RGB.mid : RGB.glow, (1 - t / 0.9) * 0.75);
        ctx.lineWidth = 1.1;
        circlePath(ctx, b.x, b.y, size * (0.4 + t * 1.6));
        ctx.stroke();
      }
    }
  }
  for (const s of fx.sparks) {
    const a = 1 - s.age / s.life;
    sprite(ctx, s.hot ? A.flash : A.glow, s.x, s.y, a * 0.8, 0.22);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- frame

export function drawScope(ctx, A, s, g, m, ui) {
  ensure(A, s);
  const now = ui.now;
  const e = g.effects;
  // A sick tube bank: the trace dims and flickers.
  const flick = e.flicker ? 0.62 + Math.random() * 0.3 : 1;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();
  drawTubeFace(ctx);

  // grain, always fine and dim
  ctx.globalCompositeOperation = 'lighter';
  circlePath(ctx, cx, cy, R);
  noiseFill(ctx, s, A.grain[Math.floor(Math.random() * 3)], e.flicker ? 0.9 : 0.55);
  ctx.globalCompositeOperation = 'source-over';

  drawRadarWedges(ctx, A, s, g, now);
  ctx.globalAlpha = 1;
  ctx.drawImage(A.overlay, 0, 0, 480, 480);
  drawStatic(ctx, A, s, g, flick);
  drawSweep(ctx, g, flick);
  drawGround(ctx, A, g, ui.threats, now);
  drawSelection(ctx, g, ui, now);
  drawTracks(ctx, A, g, now, flick);
  drawOwnUnits(ctx, A, g);
  drawFx(ctx, A, ui.fx);
  if (ui.fx.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(RGB.flash, Math.min(0.5, ui.fx.flash * 2.2));
    circlePath(ctx, cx, cy, R);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  ctx.globalAlpha = 1;

  drawRimAlerts(ctx, g, m, ui.threats, now);
  ctx.drawImage(A.bezel, 0, 0, 480, 480);
  if (ui.dim) {
    ctx.fillStyle = `rgba(0,0,0,${ui.dim})`;
    ctx.fillRect(0, 0, 480, 480);
  }
}

// A lazy decorative scope for the title screen.
export function drawTitleScope(ctx, A, s, now, x, y, r) {
  ensure(A, s);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, '#0b1209');
  gr.addColorStop(1, '#030503');
  ctx.fillStyle = gr;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'lighter';
  circlePath(ctx, x, y, r);
  noiseFill(ctx, s, A.grain[Math.floor(Math.random() * 3)], 0.6);
  ctx.strokeStyle = 'rgba(150,180,80,0.12)';
  ctx.lineWidth = 0.6;
  for (const f of [0.33, 0.66]) {
    circlePath(ctx, x, y, r * f);
    ctx.stroke();
  }
  const head = (now * 1.6) % TAU;
  if (ctx.createConicGradient) {
    const cg = ctx.createConicGradient(head - 0.6, x, y);
    cg.addColorStop(0, rgba(RGB.glow, 0));
    cg.addColorStop(0.6 / TAU - 0.001, rgba(RGB.glow, 0.14));
    cg.addColorStop(0.6 / TAU, rgba(RGB.glow, 0));
    ctx.fillStyle = cg;
    circlePath(ctx, x, y, r);
    ctx.fill();
  }
  ctx.strokeStyle = rgba(RGB.glow, 0.45);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(head) * r, y + Math.sin(head) * r);
  ctx.stroke();
  // three blips, painted as the beam passes
  for (const [bx, by] of [[-0.42, -0.3], [0.5, 0.25], [0.05, 0.62]]) {
    const px = x + bx * r;
    const py = y + by * r;
    let ang = Math.atan2(py - y, px - x);
    if (ang < 0) ang += TAU;
    const since = ((head - ang + TAU) % TAU) / 1.6;
    sprite(ctx, A.glow, px, py, afterglow(since, 4.2), 1);
    sprite(ctx, A.flash, px, py, flashOf(since), 1.05);
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // bezel
  ctx.strokeStyle = '#2c3138';
  ctx.lineWidth = 5;
  circlePath(ctx, x, y, r + 2.5);
  ctx.stroke();
}

// ---------------------------------------------------------------- vectorscope art

// Trace stroke lists like a vectorscope: the beam head is blue-white, fresh lines are
// hot, older ones settle to a steady P7 afterglow.
export function traceArt(ctx, A, s, strokes, ox, oy, k, age, seconds = 1.6) {
  ensure(A, s);
  const segs = [];
  let total = 0;
  for (const st of strokes) {
    for (let i = 1; i < st.length; i++) {
      const len = Math.max(0.5, Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]));
      segs.push({ a: st[i - 1], b: st[i], start: total, len });
      total += len;
    }
  }
  const head = Math.min(1, age / seconds) * total;
  const perSec = total / seconds;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  let beam = null;
  for (const sg of segs) {
    if (sg.start >= head) break;
    const frac = Math.min(1, (head - sg.start) / sg.len);
    const since = (age * perSec - (sg.start + sg.len * frac * 0.5)) / perSec;
    const hot = Math.max(0, 1 - since / 0.5);
    const x0 = ox + sg.a[0] * k;
    const y0 = oy + sg.a[1] * k;
    const x1 = ox + (sg.a[0] + (sg.b[0] - sg.a[0]) * frac) * k;
    const y1 = oy + (sg.a[1] + (sg.b[1] - sg.a[1]) * frac) * k;
    ctx.strokeStyle = rgba(RGB.glow, 0.16 + hot * 0.2);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = hot > 0.3 ? rgba(RGB.flash, 0.5 + hot * 0.5) : rgba(RGB.glow, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (frac < 1) beam = [x1, y1];
  }
  if (beam && age < seconds) {
    sprite(ctx, A.flash, beam[0], beam[1], 1, 0.6);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}
