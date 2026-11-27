// Radar scope: phosphor persistence buffer, rotating sweep, blips painted only when the sweep passes.
// Brightness budget: bright phosphor (color 2) is reserved for blips. The sweep, graticule and
// tube snow stay in the dim range so blips always stand out.
import { W, H, bayer } from './render.js';
import { drawText, centerText } from './text.js';

export const SCOPE_W = 300;
export const CX = 150, CY = 150, R = 141;
export const SWEEP_PERIOD = 3.6;
const TAU = Math.PI * 2;
const NORTH = Math.PI * 1.5;

export const angleOf = (x, y) => (Math.atan2(y - CY, x - CX) + TAU) % TAU;
export const sectorOf = (x, y) => Math.floor(angleOf(x, y) / (TAU / 8)) % 8;

// A chunky radius-3 diamond blip: solid core, dithered falloff.
const BLIP = [];
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
  const d = Math.abs(dx) + Math.abs(dy);
  if (d <= 3) BLIP.push([dx, dy, d <= 1 ? 1 : d === 2 ? 0.85 : 0.55]);
}

export class Scope {
  constructor() {
    this.phos = new Float32Array(W * H);   // blips and snow: slow phosphor
    this.sweep = new Float32Array(W * H);  // the sweep beam: fast fade
    this.base = new Float32Array(W * H);
    this.mask = new Int8Array(W * H).fill(-1); // -1 outside the scope, else sector 0..7
    this.angle = NORTH;
    for (let y = 0; y < H; y++) for (let x = 0; x < SCOPE_W; x++) {
      const d = Math.hypot(x - CX, y - CY), i = y * W + x;
      if (d > R) continue;
      this.mask[i] = sectorOf(x, y);
      let b = 0;
      if (Math.abs(d - R / 3) < 0.5 || Math.abs(d - (2 * R) / 3) < 0.5) b = 0.25;
      if ((x === CX || y === CY) && ((x + y) & 1) === 0) b = 0.25;
      if (d > R - 1.2) b = 0.45;
      this.base[i] = b;
    }
  }

  reset() { this.phos.fill(0); this.sweep.fill(0); }

  stamp(x, y, v) {
    x = Math.round(x); y = Math.round(y);
    for (const [dx, dy, k] of BLIP) {
      const px = x + dx, py = y + dy;
      if (px < 0 || py < 0 || px >= SCOPE_W || py >= H) continue;
      const i = py * W + px;
      if (this.mask[i] >= 0) this.phos[i] = Math.max(this.phos[i], v * k);
    }
  }

  paint(t, game) {
    const m = game.machine;
    if (m.deadTubes() === 12) return;
    const down = m.sectorDown(sectorOf(t.x, t.y));
    if (down >= 3) return; // sector blind: no radar data reaches us
    if (t.kind === 'ghost' && Math.random() < 0.35) return; // ghosts flicker
    const jitter = down * 3.5 + (t.kind === 'ghost' ? 2 : 0);
    t.sx = t.x + (Math.random() - 0.5) * 2 * jitter;
    t.sy = t.y + (Math.random() - 0.5) * 2 * jitter;
    t.seen = true;
    t.seenAt = game.clock;
    this.stamp(t.sx, t.sy, 1);
  }

  // Returns true when the sweep crossed north this step (for the ping).
  update(dt, game) {
    const { phos, sweep, mask } = this;
    const k = Math.exp(-dt / 4.0), ks = Math.exp(-dt / 0.3);
    for (let i = 0; i < phos.length; i++) { phos[i] *= k; sweep[i] *= ks; }

    const m = game.machine;
    const dead = m.deadTubes();
    const mul = dead >= 6 ? 0.6 : 1; // a sick computer sweeps slowly
    const prev = this.angle;
    const dA = (TAU / SWEEP_PERIOD) * dt * mul;
    this.angle = (prev + dA) % TAU;

    const steps = Math.max(1, Math.ceil(dA * R));
    for (let s = 1; s <= steps; s++) {
      const a = prev + (dA * s) / steps;
      const c = Math.cos(a), sn = Math.sin(a);
      for (let r = 1; r <= R; r++) {
        const i = Math.round(CY + sn * r) * W + Math.round(CX + c * r);
        if (mask[i] >= 0) sweep[i] = 0.5;
      }
    }

    for (const t of game.tracks) {
      if (!t.alive) continue;
      const d = (angleOf(t.x, t.y) - prev + TAU) % TAU;
      if (d <= dA) this.paint(t, game);
    }

    // Failing tubes put dim snow on the scope.
    for (let n = 0; n < dead * 6; n++) {
      const a = Math.random() * TAU, r = Math.random() * R;
      const i = Math.round(CY + Math.sin(a) * r) * W + Math.round(CX + Math.cos(a) * r);
      if (mask[i] >= 0) phos[i] = Math.max(phos[i], 0.3 + Math.random() * 0.25);
    }

    return (NORTH - prev + TAU) % TAU <= dA;
  }

  render(s, game) {
    const m = game.machine;
    const allDead = m.deadTubes() === 12;
    const dark = [];
    for (let k = 0; k < 8; k++) dark[k] = allDead || m.sectorDown(k) >= 3;
    const blank = m.busy && m.busy.kind === 'core';
    const { px } = s;
    const { phos, sweep, base, mask } = this;
    for (let y = 0; y < H; y++) for (let x = 0; x < SCOPE_W; x++) {
      const i = y * W + x, k = mask[i];
      if (k < 0) { px[i] = bayer(x, y) < 0.07 ? 1 : 0; continue; }
      if (blank) { px[i] = Math.random() < 0.12 ? (Math.random() < 0.3 ? 2 : 1) : 0; continue; }
      if (dark[k]) { px[i] = ((x + y) & 3) === 0 ? 1 : 0; continue; }
      const v = Math.max(phos[i], sweep[i], base[i]) * 2;
      const lo = v | 0;
      const c = lo + ((v - lo) > bayer(x, y) ? 1 : 0);
      px[i] = c > 2 ? 2 : c;
    }
  }
}

const recent = (t, game) => t.seen && game.clock - t.seenAt < SWEEP_PERIOD * 1.2;

export function drawOverlays(s, game) {
  s.circle(CX, CY, R + 1, 1);
  s.circle(CX, CY, R + 3, 1, 3);
  const m = game.machine;
  const blink = ((game.clock * 4) | 0) % 2 === 0;

  if (m.busy && m.busy.kind === 'core') {
    s.rect(CX - 60, CY - 9, 120, 18, 0);
    s.frame(CX - 60, CY - 9, 120, 18, 3);
    centerText(s, CX, CY - 2, 'LOADING CORE FROM DRUM', 3);
  }

  // Ground installations
  if (game.selected) for (const sam of game.sams) s.circle(sam.x, sam.y, sam.range, 1, 5);
  for (const c of game.cities) {
    if (c.alive) {
      s.rect(c.x - 4, c.y - 1, 2, 4, 2); s.rect(c.x - 1, c.y - 4, 3, 7, 2); s.rect(c.x + 3, c.y - 2, 2, 5, 2);
    } else {
      s.disc(c.x, c.y, 4, 3, 0.45);
    }
    centerText(s, c.x, c.y + 6, c.name, c.alive ? 1 : 3);
  }
  for (const b of game.bases) {
    s.frame(b.x - 2, b.y - 2, 5, 5, 2);
    centerText(s, b.x, b.y + 5, b.short, 1);
  }
  for (const sam of game.sams) {
    for (let r = 0; r < 4; r++) s.rect(sam.x - r, sam.y - 2 + r, r * 2 + 1, 1, 2);
    centerText(s, sam.x, sam.y + 5, sam.short, 1);
  }

  // Own forces are datalinked, so always shown.
  for (const w of game.weapons) {
    if (w.state === 'out' && w.target.alive && w.target.seen) s.line(w.x, w.y, w.target.sx, w.target.sy, 1, 4);
    for (const p of w.trail) s.pset(p.x, p.y, 1);
    s.rect(Math.round(w.x), Math.round(w.y), 2, w.kind === 'f102' ? 2 : 1, 3);
  }

  for (const e of game.explosions) {
    const f = e.t / e.dur;
    s.disc(e.x, e.y, 1 + f * e.r, 3, 0.8 * (1 - f));
  }

  // Track labels
  for (const t of game.tracks) {
    if (!t.alive || !t.iff || !recent(t, game)) continue;
    const scrambled = !m.core;
    const ch = scrambled ? '?' : t.iff === 'FRIENDLY' ? 'F' : 'X';
    drawText(s, t.sx + 4, t.sy + 3, ch, t.iff === 'FRIENDLY' && !scrambled ? 1 : 3);
  }

  const sel = game.selected;
  if (sel && sel.alive && sel.seen) {
    const x = Math.round(sel.sx), y = Math.round(sel.sy);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      s.pset(x + dx * 7, y + dy * 7, 3);
      s.pset(x + dx * 6, y + dy * 7, 3); s.pset(x + dx * 5, y + dy * 7, 3);
      s.pset(x + dx * 7, y + dy * 6, 3); s.pset(x + dx * 7, y + dy * 5, 3);
    }
    if (blink || recent(sel, game)) drawText(s, x + 9, y - 10, 'T' + sel.id, 3);
  }

  // "Operator at the rack" banner
  if (m.busy) {
    const b = m.busy;
    s.rect(CX - 105, 277, 210, 18, 0);
    s.frame(CX - 105, 277, 210, 18, 3);
    centerText(s, CX, 280, b.label, 3);
    s.rect(CX - 102, 289, Math.round(204 * Math.min(1, b.t / b.dur)), 3, 2);
  }
}
