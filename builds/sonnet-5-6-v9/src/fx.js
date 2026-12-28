// Short-lived juice: explosions, the big bloom, shrapnel rings, callouts, the
// combo counter, shake and flashes. Drawing only; nothing here affects play.

import { fb, W, BG, DIM, MID, BRIGHT, AMBER, RED, PINK, WHITE, rect, arc, disc, pset, ditherRect } from './render.js';
import { drawText, textWidth } from './font.js';
import { SIDE } from './side.js';
import { AREA, SCOPE } from './units.js';

export function createFx() {
  return {
    booms: [], callouts: [], sparks: [], rings: [], ghosts: [], scars: [],
    shake: 0, shakeAmp: 0, flash: 0, flashLevel: 0, flashColor: AMBER,
    combo: null, tear: 0,
    // What a warhead leaves behind: the shock running out across the glass,
    // ash coming down, and the second half of the double flash.
    shocks: [], fallout: [], again: 0,
  };
}

function spray(fx, x, y, n, speed, color, life = 0.5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: life * (0.6 + Math.random()), color });
  }
}

export function boom(fx, x, y, size = 16, color = AMBER) {
  fx.booms.push({ x, y, size, age: 0, nuke: false, color });
  spray(fx, x, y, 14, 46, color);
}

// `big` is the size of the burst. `nuclear` adds what only a warhead leaves: the
// violet air and the taller cloud, and on a big one the second flash, the shock
// across the glass, the fallout and the trefoil.
export function nukeBloom(fx, x, y, radius, big = true, nuclear = false) {
  const warhead = big && nuclear;
  fx.booms.push({ x, y, size: radius, age: 0, nuke: true, nuclear });
  fx.scars.push({ x, y, r: radius, age: 0, hot: warhead });
  flash(fx, warhead ? 0.14 : 0.22, warhead ? 0.95 : big ? 0.6 : 0.3, warhead ? WHITE : AMBER);
  shake(fx, warhead ? 0.9 : big ? 0.6 : 0.3, warhead ? 7 : big ? 5 : 3);
  spray(fx, x, y, warhead ? 70 : big ? 60 : 24, 90, AMBER, 0.7);
  spray(fx, x, y, warhead ? 26 : big ? 20 : 8, 130, WHITE, 0.35);
  if (!warhead) return;
  // It flashes twice.
  fx.again = 0.24;
  fx.tear = Math.max(fx.tear, 0.3);
  fx.shocks.push({ x, y, age: 0 });
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * radius * 1.7;
    fx.fallout.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d - 10, age: -Math.random() * 1.2, life: 1.8 + Math.random() * 2.4, sway: Math.random() * 7 });
  }
}

export function ring(fx, x, y, r, color) {
  fx.rings.push({ x, y, r, age: 0, color });
}

export function afterimage(fx, x, y) {
  fx.ghosts.push({ x, y, age: 0 });
}

export function flash(fx, seconds, level, color = AMBER) {
  fx.flash = Math.max(fx.flash, seconds);
  fx.flashLevel = level;
  fx.flashColor = color;
}

export function shake(fx, seconds, amp) {
  fx.shake = Math.max(fx.shake, seconds);
  fx.shakeAmp = Math.max(fx.shakeAmp, amp);
}

export function combo(fx, n, chain, x, y) {
  fx.combo = { n, chain, x, y, age: 0 };
}

export function callout(fx, x, y, text, color = AMBER, scale = 1, life = 1.8) {
  // Stack callouts that land on the same spot instead of overprinting them.
  let yy = y - 16;
  const half = textWidth(text, scale) / 2;
  const tall = (s) => 7 * s + 5;  // y is the top of the text
  const clash = (c) => {
    const dy = yy - (c.y - c.age * 8);
    return Math.abs(c.x - x) < half + textWidth(c.text, c.scale) / 2 + 6
      && (dy <= 0 ? -dy < tall(scale) : dy < tall(c.scale));
  };
  for (let tries = 0; tries < 8; tries++) {
    const hit = fx.callouts.find(clash);
    if (!hit) break;
    yy = hit.y - hit.age * 8 - tall(scale);
  }
  fx.callouts.push({ x, y: yy, text, color, scale, age: 0, life });
}

export function updateFx(fx, dt) {
  const age = (list, max) => {
    for (const o of list) o.age += dt;
    return list.filter((o) => o.age < (typeof max === 'function' ? max(o) : max));
  };
  fx.booms = age(fx.booms, (b) => (b.nuclear ? 2.4 : b.nuke ? 1.6 : 0.8));
  fx.shocks = age(fx.shocks, SHOCK_LIFE);
  fx.fallout = age(fx.fallout, (p) => p.life);
  for (const p of fx.fallout) {
    if (p.age < 0) continue;
    p.x += (Math.sin(p.age * 3 + p.sway) * 6 + 3) * dt;
    p.y += 9 * dt;
  }
  if (fx.again > 0) {
    fx.again -= dt;
    if (fx.again <= 0) { flash(fx, 0.3, 0.7, AMBER); shake(fx, 0.5, 5); }
  }
  fx.rings = age(fx.rings, 0.35);
  fx.ghosts = age(fx.ghosts, 0.9);
  fx.scars = age(fx.scars, 5);
  fx.sparks = age(fx.sparks, (s) => s.life);
  for (const s of fx.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.94;
    s.vy *= 0.94;
  }
  fx.callouts = age(fx.callouts, (c) => c.life);
  if (fx.combo) {
    fx.combo.age += dt;
    if (fx.combo.age > 1.6) fx.combo = null;
  }
  if (fx.flash > 0) fx.flash -= dt;
  if (fx.tear > 0) fx.tear = Math.max(0, fx.tear - dt);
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

// The slow-fading mark a big blast leaves on the phosphor. Drawn under the blips.
export function drawScars(fx) {
  for (const s of fx.scars) {
    const fade = 1 - s.age / 5;
    disc(s.x, s.y, s.r * 0.9, DIM, 0.75 * fade);
    if (s.age < 2) arc(s.x, s.y, s.r * (1 + s.age * 0.2), MID, 0, Math.PI * 2, 2);
  }
}

// The trefoil, so nobody mistakes what that was.
function trefoil(x, y, r, color) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= r * 0.2) pset(x + dx, y + dy, color);
      else if (d <= r && d >= r * 0.34 && Math.floor((Math.atan2(dy, dx) / (Math.PI / 3) + 9.5) % 2) === 0) pset(x + dx, y + dy, color);
    }
  }
}

export function drawBooms(fx) {
  for (const s of fx.scars) {
    if (s.hot && s.age > 1.6 && s.age < 4.6 && (Math.floor(s.age * 4) & 1)) trefoil(Math.round(s.x), Math.round(s.y), 9, AMBER);
  }
  for (const b of fx.booms) {
    if (b.nuke) {
      const u = b.age / (b.nuclear ? 2.4 : 1.6);
      // the air round a warhead glows violet for a moment
      if (b.nuclear && b.age < 0.55) disc(b.x, b.y, b.size * (1.2 + b.age), PINK, 0.55 * (1 - b.age / 0.55));
      const grow = Math.min(1, b.age / 0.22);
      const r = b.size * grow;
      const fade = Math.max(0, 1 - u);
      disc(b.x, b.y, r, AMBER, 0.85 * fade);
      if (b.age < 0.5) disc(b.x, b.y, r * (0.75 - b.age), BRIGHT);
      if (b.age < 0.12) disc(b.x, b.y, r * 0.8, WHITE);
      arc(b.x, b.y, r, AMBER);
      arc(b.x, b.y, r - 1, AMBER);
      const out = b.size * (1 + u * 1.6);
      arc(b.x, b.y, out, AMBER, 0, Math.PI * 2, u > 0.5 ? 3 : 0);
      arc(b.x, b.y, out - 1, RED, 0, Math.PI * 2, u > 0.35 ? 3 : 0);
      // a little mushroom rising from ground zero
      const k = b.size / (b.nuclear ? 19 : 24);
      const rise = Math.min(1, b.age / (b.nuclear ? 1.3 : 0.9)) * (b.nuclear ? 26 : 18) * k;
      if (b.age > 0.2 && b.age < (b.nuclear ? 2.1 : 1.4)) {
        const cx = b.x;
        const cy = b.y - rise;
        rect(cx - 3 * k, cy + 6 * k, 6 * k, rise, AMBER);
        disc(cx, b.y, 8 * k, RED, 0.6 * fade);
        disc(cx, cy, 10 * k, AMBER, 0.95);
        disc(cx - 8 * k, cy + 3 * k, 6 * k, AMBER, 0.85);
        disc(cx + 8 * k, cy + 3 * k, 6 * k, AMBER, 0.85);
        disc(cx, cy - 2 * k, 5 * k, BRIGHT, fade);
      }
    } else {
      const u = b.age / 0.8;
      if (b.age < 0.1) disc(b.x, b.y, b.size * 0.8, WHITE);
      else disc(b.x, b.y, b.size * (0.4 + u * 0.6), b.color, Math.max(0, 0.8 - u));
      arc(b.x, b.y, b.size * (0.5 + u), u < 0.5 ? b.color : DIM, 0, Math.PI * 2, u > 0.4 ? 2 : 0);
    }
  }
  for (const p of fx.fallout) {
    if (p.age < 0) continue;
    pset(p.x, p.y, p.age < p.life * 0.4 ? AMBER : p.age < p.life * 0.7 ? RED : DIM);
  }
  for (const s of fx.rings) {
    const u = s.age / 0.35;
    arc(s.x, s.y, s.r * u, u < 0.6 ? s.color : DIM, 0, Math.PI * 2, u > 0.5 ? 2 : 0);
  }
  for (const s of fx.ghosts) {
    if (s.age > 0.45 && (Math.floor(s.age * 20) & 1)) continue;
    arc(s.x, s.y, 4 + s.age * 8, PINK, 0, Math.PI * 2, 2);
  }
  for (const s of fx.sparks) {
    const c = s.age < s.life * 0.6 ? s.color : DIM;
    pset(s.x, s.y, c);
    if (s.age < s.life * 0.35) pset(s.x + 1, s.y, c);
  }
}

export function drawCallouts(fx, mapY = (y) => y) {
  for (const c of fx.callouts) {
    if (c.age > c.life - 0.3 && (Math.floor(c.age * 16) & 1)) continue;
    const w = textWidth(c.text, c.scale);
    const x = Math.round(Math.max(AREA.x + 3, Math.min(AREA.w - w - 3, c.x - w / 2)));
    const y = Math.round(Math.max(30, Math.min(AREA.h - 40, mapY(c.y) - c.age * 8)));
    rect(x - 2, y - 2, w + 4, 7 * c.scale + 4, BG);
    drawText(c.text, x, y, c.color, c.scale);
  }
}

export function drawCombo(fx, mapY = (y) => y) {
  const c = fx.combo;
  if (!c || c.n < 2) return;
  if (c.age > 1.3 && (Math.floor(c.age * 16) & 1)) return;
  const scale = Math.min(4, 2 + Math.floor(c.n / 3));
  const text = 'X' + Math.min(5, c.n);
  const label = SIDE.comboWords[c.chain > 0 ? 0 : 1];
  const w = textWidth(text, scale);
  const x = Math.max(6, Math.min(AREA.w - 74, c.x + 14));
  const y = Math.max(34, Math.min(AREA.h - 60, mapY(c.y) + 10 - Math.min(6, c.age * 24)));
  rect(x - 2, y - 2, Math.max(w, textWidth(label)) + 4, 7 * scale + 14, BG);
  drawText(text, x, y, c.age < 0.12 ? WHITE : AMBER, scale);
  drawText(label, x, y + 7 * scale + 3, c.chain > 0 ? RED : MID);
}

const SHOCK_LIFE = 0.95;
let still = null;

// The shock front bends the picture as it passes: blips, map and all.
export function drawShocks(fx) {
  for (const s of fx.shocks) {
    const front = s.age * 270;
    const force = 9 * (1 - s.age / SHOCK_LIFE);
    still = still || new Uint8Array(fb.length);
    still.set(fb);
    const top = Math.max(SCOPE.cy - SCOPE.r, Math.floor(s.y - front - 2));
    const bottom = Math.min(SCOPE.cy + SCOPE.r, Math.ceil(s.y + front + 2));
    for (let y = top; y < bottom; y++) {
      const half = Math.sqrt(Math.max(0, SCOPE.r * SCOPE.r - (y - SCOPE.cy) ** 2));
      for (let x = Math.ceil(SCOPE.cx - half); x < SCOPE.cx + half; x++) {
        const dx = x - s.x, dy = y - s.y;
        const d = Math.hypot(dx, dy);
        const off = d - front;
        if (off < -16 || off > 2 || d < 1) continue;
        if (off > -2) { fb[y * W + x] = s.age < 0.4 ? WHITE : AMBER; continue; }
        const pull = Math.sin(((off + 16) / 14) * Math.PI) * force;
        const sx = Math.round(x - (dx / d) * pull), sy = Math.round(y - (dy / d) * pull);
        fb[y * W + x] = still[sy * W + sx] ?? BG;
      }
    }
  }
}

// Whole-scope flash. Brief and dithered.
export function drawFlash(fx) {
  if (fx.flash <= 0) return;
  const level = fx.flashLevel * Math.min(1, fx.flash / 0.2);
  for (let y = SCOPE.cy - SCOPE.r; y < SCOPE.cy + SCOPE.r; y++) {
    const half = Math.sqrt(Math.max(0, SCOPE.r * SCOPE.r - (y - SCOPE.cy) ** 2));
    ditherRect(SCOPE.cx - half, y, half * 2, 1, fx.flashColor, level);
  }
}
