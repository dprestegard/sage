// Indexed 480x300 framebuffer, 4-color palette, ordered dithering.
export const W = 480, H = 300;

// 0 near-black, 1 dim phosphor, 2 bright phosphor, 3 amber (alerts, own forces, UI highlight)
export const PALETTE = [0x0b140e, 0x2f6e48, 0x93f2a0, 0xffc04a];

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export function bayer(x, y) { return BAYER4[((y & 3) << 2) | (x & 3)]; }

export class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.img = this.ctx.createImageData(W, H);
    this.out = new Uint32Array(this.img.data.buffer);
    this.px = new Uint8Array(W * H);
    // little-endian RGBA packed as ABGR
    this.lut = PALETTE.map(c => ((255 << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0);
  }

  clear(c = 0) { this.px.fill(c); }

  pset(x, y, c) {
    x |= 0; y |= 0;
    if (x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c;
  }

  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.pset(i, j, c);
  }

  frame(x, y, w, h, c) {
    for (let i = x; i < x + w; i++) { this.pset(i, y, c); this.pset(i, y + h - 1, c); }
    for (let j = y; j < y + h; j++) { this.pset(x, j, c); this.pset(x + w - 1, j, c); }
  }

  // Fill a fraction `level` (0..1) of the rect's pixels using the Bayer matrix.
  dither(x, y, w, h, c, level) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (bayer(i, j) < level) this.pset(i, j, c);
  }

  line(x0, y0, x1, y1, c, dotted = 0) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    for (;;) {
      if (!dotted || n % dotted === 0) this.pset(x0, y0, c);
      n++;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  circle(cx, cy, r, c, dotted = 0) {
    const steps = Math.max(8, Math.ceil(Math.PI * 2 * r));
    for (let i = 0; i < steps; i++) {
      if (dotted && i % dotted) continue;
      const a = (i / steps) * Math.PI * 2;
      this.pset(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
    }
  }

  disc(cx, cy, r, c, level = 1) {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= r2 && bayer(x, y) < level) this.pset(x, y, c);
      }
  }

  present() {
    const { px, out, lut } = this;
    for (let i = 0; i < px.length; i++) out[i] = lut[px[i]];
    this.ctx.putImageData(this.img, 0, 0);
  }
}
