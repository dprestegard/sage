// Palette, indexed framebuffer, primitives, ordered dithering and presentation.
// Everything draws palette indices into `fb`, so only the four colors can reach the screen.
// Safe to import without a DOM; only createPresenter() touches the canvas.

export const W = 480;
export const H = 300;

export const BG = 0;     // tube black-green
export const DIM = 1;    // dim phosphor: sweep, graticule, noise, secondary text
export const BRIGHT = 2; // bright phosphor: blips, plus the small tag and menu text
export const AMBER = 3;  // alerts, own weapons, interface

export const PALETTE = ['#06110b', '#2c7c4c', '#b4ffc4', '#ffb030'];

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

// Filled diamond (|dx| + |dy| <= r). Radius 3 covers 25 pixels.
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

// Draw a small bitmap given as rows of '.', '0', '1', '2', '3'.
export function sprite(rows, x, y, scale = 1) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch !== '.') rect(x + i * scale, y + j * scale, scale, scale, ch.charCodeAt(0) - 48);
    }
  }
}

export function createPresenter(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const image = ctx.createImageData(W, H);
  const out = new Uint32Array(image.data.buffer);
  const lut = new Uint32Array(PALETTE.map((hex) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // little-endian RGBA
  }));

  // shake offsets move the whole picture; uncovered pixels are background.
  return function present(sx = 0, sy = 0) {
    sx = Math.round(sx);
    sy = Math.round(sy);
    if (!sx && !sy) {
      for (let i = 0; i < out.length; i++) out[i] = lut[fb[i]];
    } else {
      for (let y = 0; y < H; y++) {
        const yy = y - sy;
        for (let x = 0; x < W; x++) {
          const xx = x - sx;
          const v = xx >= 0 && yy >= 0 && xx < W && yy < H ? fb[yy * W + xx] : BG;
          out[y * W + x] = lut[v];
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  };
}
