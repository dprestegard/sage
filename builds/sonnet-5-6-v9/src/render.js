// Palette, indexed framebuffer, primitives, ordered dithering and presentation.
// Everything draws palette indices into `fb`: one pixel grid for the whole game.
// Safe to import without a DOM; only createPresenter() touches the canvas.

import { onSide } from './side.js';
import { FILM_BASE, GUNCAM, DOSSIER } from './film/palette.js';

export const W = 640;
export const H = 400;

export const BG = 0;       // tube black (green or orange, by side)
export const DIM = 1;      // sweep, graticule, noise
export const MID = 2;      // secondary text: dim, but readable
export const BRIGHT = 3;   // blips and primary text
export const AMBER = 4;    // your weapons, interface
export const RED = 5;      // real danger
export const CYAN = 6;     // known friendly
export const PINK = 7;     // not from around here
export const WHITE = 8;    // flashes and hot cores
export const DKRED = 9;
export const DKAMBER = 10;
export const DKCYAN = 11;
// The console, the posters and the newspaper: the Party's reds, or more tube.
export const CRIMSON = 12;  // console background
export const FLAG = 13;     // banners and flags
export const TAN = 14;      // secondary text on red; skin
export const CREAM = 15;    // primary text on red; newsprint
export const BRICK = 16;    // furniture on red
export const OCHRE = 17;    // the MIG-21 limit ring
// The Soviet console: cockpit paint.
export const TURQ = 18;
export const TURQ_DEEP = 19;  // panel seams, things switched off
export const TURQ_LIGHT = 20; // the lit edge of a seam
export const INK = 21;        // stencilled lettering
export const INK_RED = 22;    // warnings on the paint
export const TURQ_DARK = 23;  // the paint with the light off it

const BASE = [
  '#06100b', '#1f5c38', '#55b77a', '#c6ffd4', '#ffb030', '#ff4d3d',
  '#4fdcf0', '#ff6ad5', '#ffffff', '#5a1712', '#6e4208', '#14505a',
  '#260807', '#b01b12', '#dc9a68', '#fff0d0', '#7a2a1c', '#b07c1c',
  '#45a39c', '#1f6660', '#86d3c9', '#04201e', '#6e070d', '#10393a',
];

// The console's colours sit below FILM_BASE; the films' 224 sit above it.
const whole = (console24, film) => {
  const low = console24.slice();
  while (low.length < FILM_BASE) low.push('#000000');
  return [...low, ...film];
};

// `tube` is the side playing; `violet` is the same tube gone strange, when
// something that is not ours is about; `desk` belongs to neither side.
// `dossier` is for the full-screen ordnance report.
export const PALETTES = {
  desk: whole(BASE, GUNCAM.usa.colors), tube: whole(BASE, GUNCAM.usa.colors),
  violet: whole(BASE, GUNCAM.usa.colors), dossier: whole(BASE, DOSSIER),
};
let paletteVersion = 0;

// The tube's own colours (0 to 5) and 12 to 17 belong to whichever side is playing.
onSide((side) => {
  const shared = BASE.slice(6, 12);
  const paint = BASE.slice(18);
  const film = GUNCAM[side.id].colors;
  PALETTES.tube = whole([...side.tube, ...shared, ...side.palette, ...paint], film);
  PALETTES.violet = whole(['#0c0716', '#40307a', '#968add', '#e9e4ff', ...side.tube.slice(4), ...shared, ...side.violet, ...paint], film);
  PALETTES.dossier = whole([...side.tube, ...shared, ...side.palette, ...paint], DOSSIER);
  paletteVersion++;
});

export const fb = new Uint8Array(W * H);

const BAYER = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => (v + 0.5) / 16);

export function bayer(x, y) {
  return BAYER[((y & 3) << 2) | (x & 3)];
}

export function clear(c = BG) {
  fb.fill(c);
}

export function pset(x, y, c) {
  x = Math.round(x);
  y = Math.round(y);
  if (x >= 0 && y >= 0 && x < W && y < H) fb[y * W + x] = c;
}

// Plot only where the ordered-dither threshold allows; level is 0..1.
export function dset(x, y, c, level) {
  x = Math.round(x);
  y = Math.round(y);
  if (x >= 0 && y >= 0 && x < W && y < H && level > bayer(x, y)) fb[y * W + x] = c;
}

export function rect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) fb.fill(c, yy * W + x0, yy * W + Math.max(x0, x1));
}

export function ditherRect(x, y, w, h, c, level) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      if (level > bayer(xx, yy)) fb[yy * W + xx] = c;
    }
  }
}

// Each colour's recessed twin. Behind a card the game goes dark and stays clean:
// dropping pixels instead would leave half-letters that read as noise.
const SHADE = new Uint8Array(256);
SHADE.set([BG, BG, DIM, DIM, DKAMBER, DKRED, DKCYAN, DKRED, MID, BG, BG, BG,
  BG, DKRED, BRICK, TAN, CRIMSON, DKAMBER,
  TURQ_DARK, TURQ_DARK, TURQ_DEEP, BG, INK, BG]);
// A film colour goes further down its own ramp.
for (let i = FILM_BASE; i < 256; i++) SHADE[i] = i - ((i - FILM_BASE) % 16) + Math.floor(((i - FILM_BASE) % 16) * 0.4);

export function shade() {
  for (let i = 0; i < fb.length; i++) fb[i] = SHADE[fb[i]];
}

// Failing tubes: recess a share of the pixels, then put a share out altogether.
export function shadeArea(x, y, w, h, dim, out) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const k = bayer(xx, yy);
      const i = yy * W + xx;
      if (out > k) fb[i] = BG;
      else if (dim > k) fb[i] = SHADE[fb[i]];
    }
  }
}

export function frame(x, y, w, h, c) {
  rect(x, y, w, 1, c);
  rect(x, y + h - 1, w, 1, c);
  rect(x, y, 1, h, c);
  rect(x + w - 1, y, 1, h, c);
}

// Bresenham line. dash > 0 draws `dash` pixels on, `dash` off.
export function line(x0, y0, x1, y1, c, dash = 0) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let n = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!dash || (n % (dash * 2)) < dash) pset(x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    n++;
  }
}

// Circle or arc outline. a0/a1 are radians, clockwise from the +x axis.
export function arc(cx, cy, r, c, a0 = 0, a1 = Math.PI * 2, dash = 0) {
  if (r <= 0) return;
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * r * 1.3));
  for (let i = 0; i <= steps; i++) {
    if (dash && (Math.floor(i / dash) & 1)) continue;
    const a = a0 + ((a1 - a0) * i) / steps;
    pset(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c);
  }
}

export function disc(cx, cy, r, c, level = 1) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  const ri = Math.ceil(r);
  const r2 = r * r + r * 0.6;
  for (let y = -ri; y <= ri; y++) {
    for (let x = -ri; x <= ri; x++) {
      if (x * x + y * y <= r2) {
        if (level >= 1) pset(cx + x, cy + y, c);
        else dset(cx + x, cy + y, c, level);
      }
    }
  }
}

export function ellipse(cx, cy, rx, ry, c, fill = false, level = 1) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  if (fill) {
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
      const u = 1 - (y * y) / ((ry + 0.3) * (ry + 0.3));
      if (u <= 0) continue;
      const hw = Math.round(rx * Math.sqrt(u));
      for (let x = -hw; x <= hw; x++) {
        if (level >= 1) pset(cx + x, cy + y, c);
        else dset(cx + x, cy + y, c, level);
      }
    }
    return;
  }
  const steps = Math.max(12, Math.ceil((rx + ry) * 3.5));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pset(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c);
  }
}

// Filled diamond (|dx| + |dy| <= r).
export function diamond(cx, cy, r, c, level = 1) {
  cx = Math.round(cx);
  cy = Math.round(cy);
  for (let y = -r; y <= r; y++) {
    const w = r - Math.abs(y);
    for (let x = -w; x <= w; x++) {
      if (level >= 1) pset(cx + x, cy + y, c);
      else dset(cx + x, cy + y, c, level);
    }
  }
}

// Filled five-point star, point up.
export function star(cx, cy, r, c) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i & 1 ? r * 0.42 : r;
    pts.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
  }
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) pset(x, y, c);
    }
  }
  pset(cx, cy - r, c);
}

// Draw a small bitmap given as rows. '.' is clear, a hex digit is a palette index.
export function sprite(rows, x, y, scale = 1, map = null) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.') continue;
      const c = map && map[ch] !== undefined ? map[ch] : parseInt(ch, 16);
      rect(x + i * scale, y + j * scale, scale, scale, c);
    }
  }
}

const lutFor = (colors) => new Uint32Array(colors.map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // little-endian RGBA
}));

// The frame is drawn 1:1, blown up by a whole number with hard edges, then fitted
// to the window smoothly: chunky pixels that stay the same size at any scale.
export function createPresenter(canvas) {
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const bctx = base.getContext('2d', { alpha: false });
  const image = bctx.createImageData(W, H);
  const out = new Uint32Array(image.data.buffer);
  const big = document.createElement('canvas');
  const gctx = big.getContext('2d', { alpha: false });
  const ctx = canvas.getContext('2d', { alpha: false });
  let luts = null;
  let built = -1;
  let scale = 1;
  let step = 1;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const devW = window.innerWidth * dpr;
    const devH = window.innerHeight * dpr;
    scale = Math.max(0.5, Math.min(devW / W, devH / H));
    // Snap when a whole multiple is nearly as large anyway.
    if (scale - Math.floor(scale) < 0.08 && scale >= 1) scale = Math.floor(scale);
    step = Math.max(1, Math.ceil(scale - 0.001));
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    canvas.style.width = canvas.width / dpr + 'px';
    canvas.style.height = canvas.height / dpr + 'px';
    canvas.style.left = Math.max(0, Math.round((devW - canvas.width) / 2)) / dpr + 'px';
    canvas.style.top = Math.max(0, Math.round((devH - canvas.height) / 2)) / dpr + 'px';
    big.width = W * step;
    big.height = H * step;
  }
  window.addEventListener('resize', resize);
  resize();

  // sx, sy shake the whole picture; tear slides random rows for a glitch.
  return function present(sx = 0, sy = 0, pal = 'tube', tear = 0) {
    if (built !== paletteVersion) {
      built = paletteVersion;
      luts = Object.fromEntries(Object.entries(PALETTES).map(([name, colors]) => [name, lutFor(colors)]));
    }
    const lut = luts[pal] || luts.tube;
    sx = Math.round(sx);
    sy = Math.round(sy);
    for (let y = 0; y < H; y++) {
      let shift = sx;
      if (tear > 0 && Math.random() < tear * 0.12) shift += Math.round((Math.random() - 0.5) * 60 * tear);
      const yy = y - sy;
      const row = y * W;
      if (yy < 0 || yy >= H) {
        out.fill(lut[BG], row, row + W);
        continue;
      }
      const src = yy * W;
      if (!shift) {
        for (let x = 0; x < W; x++) out[row + x] = lut[fb[src + x]];
      } else {
        for (let x = 0; x < W; x++) {
          const xx = x - shift;
          out[row + x] = lut[xx >= 0 && xx < W ? fb[src + xx] : BG];
        }
      }
    }
    bctx.putImageData(image, 0, 0);
    gctx.imageSmoothingEnabled = false;
    gctx.drawImage(base, 0, 0, big.width, big.height);
    ctx.imageSmoothingEnabled = Math.abs(scale - step) > 0.001;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(big, 0, 0, canvas.width, canvas.height);
  };
}
