// Short-lived juice: explosions, nuclear bloom, scope callouts, shake and flashes.

import { BG, DIM, BRIGHT, AMBER, rect, arc, disc, dset, pset, ditherRect } from './render.js';
import { drawText, textWidth } from './text.js';
import { AREA, SCOPE } from './units.js';

export function createFx() {
  return { booms: [], callouts: [], sparks: [], shake: 0, shakeAmp: 0, flash: 0, flashLevel: 0 };
}

export function boom(fx, x, y, size = 12) {
  fx.booms.push({ x, y, size, age: 0, nuke: false });
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 12 + Math.random() * 28;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.4 + Math.random() * 0.5 });
  }
}

export function nukeBloom(fx, x, y, radius) {
  fx.booms.push({ x, y, size: radius, age: 0, nuke: true });
  fx.flash = 0.22;
  fx.flashLevel = 0.55;
  shake(fx, 0.5, 3);
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 20 + Math.random() * 60;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.5 + Math.random() * 0.8 });
  }
}

export function shake(fx, seconds, amp) {
  fx.shake = Math.max(fx.shake, seconds);
  fx.shakeAmp = Math.max(fx.shakeAmp, amp);
}

export function callout(fx, x, y, text, color = AMBER, scale = 1, life = 1.8) {
  // Stack callouts that land on the same spot instead of overprinting them.
  let yy = y - 12;
  for (const c of fx.callouts) {
    if (Math.abs(c.x - x) < 50 && Math.abs(c.y - c.age * 6 - yy) < 7 * scale + 2) yy -= 7 * scale + 2;
  }
  fx.callouts.push({ x, y: yy, text, color, scale, age: 0, life });
}

export function updateFx(fx, dt) {
  for (const b of fx.booms) b.age += dt;
  fx.booms = fx.booms.filter((b) => b.age < (b.nuke ? 1.5 : 0.8));
  for (const s of fx.sparks) {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.94;
    s.vy *= 0.94;
  }
  fx.sparks = fx.sparks.filter((s) => s.age < s.life);
  for (const c of fx.callouts) c.age += dt;
  fx.callouts = fx.callouts.filter((c) => c.age < c.life);
  if (fx.flash > 0) fx.flash -= dt;
  if (fx.shake > 0) {
    fx.shake -= dt;
    if (fx.shake <= 0) fx.shakeAmp = 0;
  }
}

export function shakeOffset(fx) {
  if (fx.shake <= 0) return [0, 0];
  const a = fx.shakeAmp * Math.min(1, fx.shake * 2.5);
  return [(Math.random() * 2 - 1) * a, (Math.random() * 2 - 1) * a];
}

export function drawBooms(fx) {
  for (const b of fx.booms) {
    if (b.nuke) {
      const u = b.age / 1.5;
      const grow = Math.min(1, b.age / 0.25);
      const r = b.size * grow;
      const fade = Math.max(0, 1 - u);
      disc(b.x, b.y, r, AMBER, 0.85 * fade);
      if (b.age < 0.45) disc(b.x, b.y, r * (0.7 - b.age), BRIGHT);
      arc(b.x, b.y, r, AMBER);
      arc(b.x, b.y, b.size * (1 + u * 1.4), AMBER, 0, Math.PI * 2, u > 0.5 ? 3 : 0);
      // a little mushroom rising from ground zero
      const rise = Math.min(1, b.age / 0.9) * 14;
      if (b.age > 0.2 && b.age < 1.3) {
        disc(b.x, b.y - rise, 7, AMBER, 0.9);
        disc(b.x - 5, b.y - rise + 2, 4, AMBER, 0.8);
        disc(b.x + 5, b.y - rise + 2, 4, AMBER, 0.8);
        rect(b.x - 2, b.y - rise + 5, 4, rise, AMBER);
        disc(b.x, b.y - rise, 3, BRIGHT, fade);
      }
    } else {
      const u = b.age / 0.8;
      if (b.age < 0.1) disc(b.x, b.y, b.size * 0.8, BRIGHT);
      else disc(b.x, b.y, b.size * (0.4 + u * 0.6), AMBER, Math.max(0, 0.8 - u));
      arc(b.x, b.y, b.size * (0.5 + u), u < 0.5 ? AMBER : DIM, 0, Math.PI * 2, u > 0.4 ? 2 : 0);
    }
  }
  for (const s of fx.sparks) pset(s.x, s.y, s.age < s.life * 0.5 ? AMBER : DIM);
}

export function drawCallouts(fx) {
  for (const c of fx.callouts) {
    if (c.age > c.life - 0.3 && (Math.floor(c.age * 16) & 1)) continue;
    const w = textWidth(c.text, c.scale);
    const x = Math.round(Math.max(AREA.x + 2, Math.min(AREA.w - w - 3, c.x - w / 2)));
    const y = Math.round(Math.max(24, Math.min(AREA.h - 36, c.y - c.age * 6)));
    rect(x - 2, y - 2, w + 4, 5 * c.scale + 4, BG);
    drawText(c.text, x, y, c.color, c.scale);
  }
}

// Whole-scope flash, for the nuclear detonation only. Brief and dithered.
export function drawFlash(fx) {
  if (fx.flash <= 0) return;
  const level = fx.flashLevel * Math.min(1, fx.flash / 0.2);
  for (let y = SCOPE.cy - SCOPE.r; y < SCOPE.cy + SCOPE.r; y++) {
    const half = Math.sqrt(Math.max(0, SCOPE.r * SCOPE.r - (y - SCOPE.cy) ** 2));
    ditherRect(SCOPE.cx - half, y, half * 2, 1, AMBER, level);
  }
}
