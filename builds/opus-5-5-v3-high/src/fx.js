// Short-lived juice: explosion blooms, the nuclear flash, scope callouts and screen shake.
// Everything stays in the four palette colors.

import { SCOPE, TAU, clamp } from './config.js';
import { BG, DIM, BRIGHT, AMBER, pset, rect, arc, disc, dith, clipCircle, clipOff } from './render.js';
import { drawText, textWidth } from './text.js';

export function createFx() {
  return { booms: [], bits: [], callouts: [], shakeT: 0, shakeAmp: 0, flashT: 0, rings: [] };
}

export function boom(fx, x, y, big = false) {
  fx.booms.push({ x, y, t: 0, life: big ? 0.9 : 0.7, r: big ? 9 : 6, nuke: false });
  const n = big ? 16 : 10;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const v = 10 + Math.random() * (big ? 34 : 24);
    fx.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.35 + Math.random() * 0.45 });
  }
}

export function nuke(fx, x, y, r) {
  fx.booms.push({ x, y, t: 0, life: 1.4, r, nuke: true });
  fx.flashT = 0.28;
  shake(fx, 0.55, 3);
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * TAU;
    const v = 25 + Math.random() * 70;
    fx.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.7 });
  }
}

// A thin expanding ring, e.g. when a fighter gets visual or a ghost evaporates.
export function ring(fx, x, y, color = AMBER, maxR = 10) {
  fx.rings.push({ x, y, t: 0, life: 0.45, color, maxR });
}

export function shake(fx, t, amp) {
  fx.shakeT = Math.max(fx.shakeT, t);
  fx.shakeAmp = Math.max(fx.shakeAmp, amp);
}

export function callout(fx, x, y, text, color = AMBER, life = 1.9) {
  // Stack callouts that would overprint each other.
  let yy = y - 11;
  for (let pass = 0; pass < 6; pass++) {
    const hit = fx.callouts.find((c) => Math.abs(c.x - x) < textWidth(text) / 2 + textWidth(c.text) / 2 + 2 && Math.abs(c.y - c.t * 5 - yy) < 8);
    if (!hit) break;
    yy -= 8;
  }
  fx.callouts.push({ x, y: yy, text, color, t: 0, life });
}

export function updateFx(fx, dt) {
  for (const b of fx.booms) b.t += dt;
  fx.booms = fx.booms.filter((b) => b.t < b.life);
  for (const p of fx.bits) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy *= 0.93;
  }
  fx.bits = fx.bits.filter((p) => p.t < p.life);
  for (const r of fx.rings) r.t += dt;
  fx.rings = fx.rings.filter((r) => r.t < r.life);
  for (const c of fx.callouts) c.t += dt;
  fx.callouts = fx.callouts.filter((c) => c.t < c.life);
  if (fx.flashT > 0) fx.flashT -= dt;
  if (fx.shakeT > 0) {
    fx.shakeT -= dt;
    if (fx.shakeT <= 0) fx.shakeAmp = 0;
  }
}

export function shakeOffset(fx) {
  if (fx.shakeT <= 0) return [0, 0];
  const a = fx.shakeAmp * Math.min(1, fx.shakeT * 3);
  return [Math.round((Math.random() * 2 - 1) * a), Math.round((Math.random() * 2 - 1) * a)];
}

export function drawFx(fx) {
  clipCircle(SCOPE.cx, SCOPE.cy, SCOPE.r);
  // Whole-scope nuclear flash, dithered amber, a quarter second.
  if (fx.flashT > 0) {
    const lvl = 0.75 * (fx.flashT / 0.28);
    for (let y = SCOPE.cy - SCOPE.r; y <= SCOPE.cy + SCOPE.r; y++) {
      for (let x = SCOPE.cx - SCOPE.r; x <= SCOPE.cx + SCOPE.r; x++) {
        if (dith(x, y, lvl)) pset(x, y, AMBER);
      }
    }
  }
  for (const b of fx.booms) {
    const u = b.t / b.life;
    if (b.nuke) {
      const grow = Math.min(1, b.t / 0.2);
      const r = b.r * grow;
      disc(b.x, b.y, r, AMBER, Math.max(0, 0.9 - u * 0.9));
      if (b.t < 0.5) disc(b.x, b.y, r * (0.6 - b.t), BRIGHT);
      arc(b.x, b.y, r, AMBER);
      // Shock ring racing outward, then smoke.
      arc(b.x, b.y, b.r * (1 + u * 1.6), u < 0.5 ? AMBER : DIM, 0, TAU, u > 0.5 ? 2 : 0);
      if (u > 0.35) disc(b.x, b.y, b.r * 0.8, DIM, (1 - u) * 0.6);
    } else {
      if (b.t < 0.08) disc(b.x, b.y, b.r, BRIGHT); // the flash
      else {
        disc(b.x, b.y, b.r * (0.5 + u * 0.7), AMBER, Math.max(0, 0.85 - u));
        arc(b.x, b.y, b.r * (0.6 + u * 1.2), u < 0.5 ? AMBER : DIM, 0, TAU, u > 0.45 ? 2 : 0);
      }
    }
  }
  for (const p of fx.bits) pset(p.x, p.y, p.t < p.life * 0.5 ? AMBER : DIM);
  for (const r of fx.rings) arc(r.x, r.y, 2 + (r.t / r.life) * r.maxR, r.color, 0, TAU, r.t > r.life * 0.6 ? 1 : 0);
  clipOff();
}

export function drawCallouts(fx) {
  for (const c of fx.callouts) {
    if (c.t > c.life - 0.35 && (Math.floor(c.t * 14) & 1)) continue;
    const w = textWidth(c.text);
    const x = Math.round(clamp(c.x - w / 2, SCOPE.cx - SCOPE.r + 14, SCOPE.cx + SCOPE.r - 14 - w));
    const y = Math.round(clamp(c.y - c.t * 5, 14, SCOPE.cy + SCOPE.r - 16));
    rect(x - 1, y - 1, w + 2, 7, BG);
    drawText(c.text, x, y, c.color);
  }
}
