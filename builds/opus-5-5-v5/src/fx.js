// Short-lived juice: explosions, sparks, scope callouts, shake and the nuclear flash.
// This module only keeps the state. analog.js draws booms and sparks on the scope;
// scope.js draws callouts on the VGA layer.

import { C } from './vga.js';

export function createFx() {
  return { booms: [], callouts: [], sparks: [], shake: 0, shakeAmp: 0, flash: 0 };
}

const LIFE = { nuke: 6, city: 3.5, kill: 2.5, miss: 1.2, site: 3, genie: 2.5 };

export function boom(fx, x, y, size = 12, kind = 'kill') {
  fx.booms.push({ x, y, size, age: 0, kind });
  const n = kind === 'miss' ? 4 : 10;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 20 + Math.random() * 45;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.4 + Math.random() * 0.5, hot: i < 3 });
  }
}

export function nukeBloom(fx, x, y, radius) {
  fx.booms.push({ x, y, size: radius, age: 0, kind: 'nuke' });
  fx.flash = 0.22;
  shake(fx, 0.5, 3);
  for (let i = 0; i < 36; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * 90;
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.5 + Math.random() * 0.8, hot: i < 12 });
  }
}

export function shake(fx, seconds, amp) {
  fx.shake = Math.max(fx.shake, seconds);
  fx.shakeAmp = Math.max(fx.shakeAmp, amp);
}

export function callout(fx, x, y, text, color = C.AMBER, big = false, life = 1.8) {
  // Stack callouts that land on the same spot instead of overprinting them.
  const step = big ? 18 : 11;
  let yy = y - 16;
  for (const c of fx.callouts) {
    if (Math.abs(c.x - x) < 80 && Math.abs(c.y - c.age * 8 - yy) < step) yy -= step;
  }
  fx.callouts.push({ x, y: yy, text, color, big, age: 0, life });
}

export function updateFx(fx, dt) {
  for (const b of fx.booms) b.age += dt;
  fx.booms = fx.booms.filter((b) => b.age < (LIFE[b.kind] || 2.5));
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
  return [Math.round((Math.random() * 2 - 1) * a), Math.round((Math.random() * 2 - 1) * a)];
}
