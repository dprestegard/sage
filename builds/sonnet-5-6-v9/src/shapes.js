// Drawings that both sides share: filled polygons, the bombers, the visitors.

import { pset, disc, arc, line, ellipse, dset, BG, BRIGHT, CYAN, PINK, WHITE, DKCYAN } from './render.js';
import { drawText, textWidth } from './font.js';

const TAU = Math.PI * 2;

// Big letters with a hard black drop shadow.
export function headline(text, x, y, c, scale) {
  const d = Math.max(1, Math.round(scale / 3));
  drawText(text, x + d, y + d, BG, scale);
  drawText(text, x, y, c, scale);
}

export const headlineC = (text, cx, y, c, scale) =>
  headline(text, cx - textWidth(text, scale) / 2, y, c, scale);

// Fill a polygon given in screen coordinates.
export function fillPoly(pts, c, level = 1) {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) {
        if (level >= 1) pset(x, y, c);
        else dset(x, y, c, level);
      }
    }
  }
}

// Local coordinates (x forward, y to the side) turned to a heading.
export const turn = (x, y, a, pts) => {
  const u = Math.cos(a);
  const v = Math.sin(a);
  return pts.map(([px, py]) => [x + px * u - py * v, y + px * v + py * u]);
};

export function drawBomber(x, y, a, c, k = 1) {
  const shapes = [
    [[18, 0], [13, 3], [-13, 3], [-17, 0], [-13, -3], [13, -3]],
    [[5, 2], [-5, 20], [-11, 20], [-4, 2]],
    [[5, -2], [-5, -20], [-11, -20], [-4, -2]],
    [[-10, 2], [-16, 9], [-20, 9], [-15, 0]],
    [[-10, -2], [-16, -9], [-20, -9], [-15, 0]],
  ];
  for (const s of shapes) fillPoly(turn(x, y, a, s.map(([px, py]) => [px * k, py * k])), c);
  for (const side of [-1, 1]) {
    for (const d of [8, 14]) {
      const [p] = turn(x, y, a, [[(1 - d * 0.35) * k, side * d * k]]);
      disc(p[0], p[1], 1, BRIGHT);
    }
  }
  const [nose] = turn(x, y, a, [[13 * k, 0]]);
  disc(nose[0], nose[1], 1, WHITE);
}

export function drawSpinner(x, y, now, shield) {
  const a = now * 3;
  for (let k = 0; k < 3; k++) {
    const b = a + (k * TAU) / 3;
    fillPoly([
      [x + Math.cos(b - 0.35) * 6, y + Math.sin(b - 0.35) * 6],
      [x + Math.cos(b + 0.25) * 15, y + Math.sin(b + 0.25) * 15],
      [x + Math.cos(b + 0.6) * 6, y + Math.sin(b + 0.6) * 6],
    ], PINK);
    disc(x + Math.cos(b + 0.25) * 14, y + Math.sin(b + 0.25) * 14, 1.5, WHITE);
  }
  disc(x, y, 8, PINK);
  disc(x, y, 4, BG);
  disc(x, y, 2, Math.floor(now * 8) & 1 ? WHITE : PINK);
  if (shield) drawShield(x, y, 19, now);
}

export function drawShield(x, y, r, now) {
  arc(x, y, r, CYAN, now * 1.5, now * 1.5 + TAU, 4);
  arc(x, y, r + 1, DKCYAN, -now * 1.2, -now * 1.2 + TAU, 3);
}

export function drawSaucer(x, y, now, seed, legs, c = PINK) {
  ellipse(x, y + 1, 8, 3, c, true);
  ellipse(x, y - 2, 4, 3, c);
  pset(x - 1, y - 3, WHITE);
  const k = Math.floor(now * 7 + seed) % 3;
  pset(x - 4 + k * 4, y + 1, WHITE);
  if (legs) {
    line(x - 4, y + 4, x - 6, y + 7, c);
    line(x + 4, y + 4, x + 6, y + 7, c);
  }
}
