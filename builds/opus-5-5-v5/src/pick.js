// The level-break pick screen (VGA) and the vectorscope card art. The art is traced by
// analog.js's beam in a black window that this screen leaves on each card.

import { W, H, C, rect, frame, pset, line, drawText, drawTextC, wrap, textWidth, bevel, well, clear } from './vga.js';
import { money } from './text.js';

const poly = (...pts) => {
  const out = [];
  for (let i = 0; i < pts.length; i += 2) out.push([pts[i], pts[i + 1]]);
  return out;
};

const ring = (cx, cy, rx, ry = rx, a0 = 0, a1 = Math.PI * 2, n = 20) => {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
};

// Big diagrams are drawn in a 144 x 108 box; icons in a 56 x 56 box.
export const ART = {
  hercules: {
    w: 144, h: 108,
    strokes: [
      poly(143, 46, 131, 43, 118, 40, 104, 40, 104, 52, 118, 52, 131, 49, 143, 46),
      poly(118, 40, 118, 52),
      ring(111, 46, 4.5, 3.5, 0, Math.PI * 2, 12),
      poly(120, 40, 112, 35, 108, 40),
      poly(120, 52, 112, 57, 108, 52),
      poly(104, 40, 60, 40, 60, 52, 104, 52),
      poly(98, 40, 66, 22, 62, 22, 62, 40),
      poly(98, 52, 66, 70, 62, 70, 62, 52),
      poly(76, 28, 76, 40),
      poly(76, 52, 76, 64),
      poly(60, 40, 54, 34),
      poly(60, 52, 54, 58),
      poly(55, 29, 14, 29, 14, 39, 55, 39, 61, 34, 55, 29),
      poly(55, 53, 14, 53, 14, 63, 55, 63, 61, 58, 55, 53),
      poly(55, 41, 14, 41, 14, 51, 55, 51, 61, 46, 55, 41),
      poly(44, 29, 44, 63),
      poly(24, 29, 24, 63),
      poly(14, 31, 9, 29, 9, 39, 14, 37),
      poly(14, 43, 9, 41, 9, 51, 14, 49),
      poly(14, 55, 9, 53, 9, 63, 14, 61),
      poly(34, 29, 18, 15, 12, 15, 16, 29),
      poly(34, 63, 18, 77, 12, 77, 16, 63),
    ],
    labels: [
      { text: 'W31 WARHEAD', x: 143, y: 4, anchor: 'right', to: [111, 42] },
      { text: 'SUSTAINER', x: 92, y: 80, anchor: 'center', to: [84, 54] },
      { text: '4X BOOSTERS', x: 0, y: 4, anchor: 'left', to: [36, 29] },
      { text: 'MACH 3.65', x: 72, y: 96, anchor: 'center', big: true },
    ],
  },
  f106: {
    w: 144, h: 108,
    strokes: [
      poly(143, 48, 128, 45, 108, 42, 100, 37, 90, 35, 82, 40, 66, 43, 52, 42, 24, 40, 14, 42),
      poly(100, 37, 94, 42, 82, 40),
      poly(94, 42, 90, 35),
      poly(143, 48, 124, 53, 100, 55, 84, 54, 70, 50, 58, 50, 44, 55, 24, 56, 14, 54),
      poly(98, 45, 92, 45, 90, 52, 97, 53, 98, 45),
      poly(14, 42, 8, 44, 8, 52, 14, 54, 14, 42),
      poly(54, 42, 28, 12, 14, 12, 22, 40),
      poly(36, 22, 20, 22),
      poly(100, 52, 20, 76, 18, 71, 34, 55),
      poly(20, 76, 46, 62, 100, 52),
      poly(30, 73, 40, 57),
      poly(136, 47, 144, 46),
    ],
    labels: [
      { text: 'AREA-RULED WAIST', x: 143, y: 4, anchor: 'right', to: [66, 46] },
      { text: 'DELTA WING', x: 96, y: 80, anchor: 'center', to: [56, 66] },
      { text: 'MACH 2.3', x: 72, y: 96, anchor: 'center', big: true },
    ],
  },
  dew: {
    w: 56, h: 56,
    strokes: [
      ring(24, 22, 17, 17, Math.PI * 0.25, Math.PI * 1.25),
      poly(36, 34, 12, 10), poly(24, 22, 36, 10), ring(37, 9, 2),
      poly(20, 34, 12, 52, 36, 52, 28, 37), poly(16, 44, 32, 44),
      ring(36, 10, 9, 9, -1.4, 0.2, 8), ring(36, 10, 15, 15, -1.4, 0.2, 10),
    ],
  },
  markx: {
    w: 56, h: 56,
    strokes: [
      poly(4, 12, 40, 12, 40, 44, 4, 44, 4, 12), ring(15, 24, 6), poly(15, 24, 19, 20),
      poly(9, 36, 14, 36, 14, 32, 20, 32, 20, 36, 24, 36, 24, 32, 30, 32, 30, 36, 35, 36),
      poly(26, 20, 30, 25, 36, 17), poly(44, 18, 52, 38), poly(52, 18, 44, 38),
    ],
  },
  crew2: {
    w: 56, h: 56,
    strokes: [
      ring(16, 14, 6), poly(16, 20, 16, 38, 9, 52), poly(16, 38, 23, 52), poly(7, 30, 16, 24, 25, 30),
      ring(40, 14, 6), poly(40, 20, 40, 38, 33, 52), poly(40, 38, 47, 52), poly(31, 30, 40, 24, 49, 30),
      poly(11, 9, 21, 9), poly(35, 9, 45, 9),
    ],
  },
  pamphlets: {
    w: 56, h: 56,
    strokes: [
      poly(8, 6, 34, 6, 46, 18, 46, 50, 8, 50, 8, 6), poly(34, 6, 34, 18, 46, 18),
      poly(14, 30, 40, 30), poly(17, 30, 17, 44), poly(37, 30, 37, 44),
      ring(25, 38, 4), poly(28, 40, 34, 42, 30, 44), poly(14, 14, 28, 14), poly(14, 20, 28, 20),
    ],
  },
  relay: {
    w: 56, h: 56,
    strokes: [
      poly(14, 54, 24, 10, 34, 54), poly(17, 42, 31, 42), poly(19, 32, 29, 32), poly(21, 22, 27, 22),
      poly(17, 42, 29, 32, 21, 22), ring(24, 8, 3),
      ring(24, 8, 9, 9, -0.8, 0.8, 8), ring(24, 8, 15, 15, -0.7, 0.7, 10),
      ring(24, 8, 9, 9, 2.35, 3.95, 8), ring(24, 8, 15, 15, 2.45, 3.85, 10),
    ],
  },
  coffee: {
    w: 56, h: 56,
    strokes: [
      poly(14, 18, 36, 18, 38, 52, 12, 52, 14, 18), poly(18, 18, 22, 11, 28, 11, 32, 18), ring(25, 8, 3),
      poly(36, 24, 47, 26, 46, 40, 37, 42), poly(13, 30, 4, 20, 3, 24, 13, 38), poly(18, 44, 32, 44),
      poly(46, 14, 43, 9, 48, 4), poly(52, 16, 50, 11, 54, 6),
    ],
  },
  contract: {
    w: 56, h: 56,
    strokes: [
      poly(12, 52, 12, 18, 16, 6, 20, 18, 20, 52, 12, 52), poly(12, 40, 6, 52), poly(20, 40, 26, 52),
      poly(32, 52, 32, 18, 36, 6, 40, 18, 40, 52, 32, 52), poly(32, 40, 26, 52), poly(40, 40, 46, 52),
      poly(52, 12, 46, 14, 52, 18, 46, 22), poly(49, 9, 49, 25),
    ],
  },
  hangars: {
    w: 56, h: 56,
    strokes: [
      ring(28, 46, 24, 28, Math.PI, Math.PI * 2), poly(2, 46, 54, 46),
      poly(28, 24, 28, 44), poly(28, 30, 12, 44, 44, 44, 28, 30), poly(24, 44, 22, 46), poly(32, 44, 34, 46),
      poly(8, 8, 14, 8, 8, 14, 14, 14), poly(18, 2, 22, 2, 18, 6, 22, 6),
    ],
  },
  phosphor: {
    w: 56, h: 56,
    strokes: [
      ring(28, 28, 26), ring(28, 28, 15), poly(28, 28, 46, 10),
      poly(12, 40, 14, 38, 16, 40, 14, 42, 12, 40), poly(20, 34, 23, 31, 26, 34, 23, 37, 20, 34),
      poly(31, 27, 35, 23, 39, 27, 35, 31, 31, 27), poly(39, 23, 48, 14),
    ],
  },
  observers: {
    w: 56, h: 56,
    strokes: [
      ring(16, 34, 12), ring(40, 34, 12), ring(16, 34, 6), ring(40, 34, 6),
      poly(8, 25, 14, 10, 22, 10, 24, 23), poly(48, 25, 42, 10, 34, 10, 32, 23),
      poly(23, 18, 33, 18), poly(26, 31, 30, 31),
    ],
  },
  spares: {
    w: 56, h: 56,
    strokes: [
      poly(18, 40, 18, 16, 22, 8, 28, 5, 34, 8, 38, 16, 38, 40, 18, 40),
      poly(16, 40, 40, 40, 40, 46, 16, 46, 16, 40),
      poly(21, 46, 21, 54), poly(28, 46, 28, 54), poly(35, 46, 35, 54),
      poly(23, 36, 23, 20, 33, 20, 33, 36), poly(23, 24, 26, 28, 30, 24, 33, 28),
      poly(44, 12, 52, 8), poly(45, 22, 54, 22), poly(12, 12, 4, 8),
    ],
  },
  // new in v5
  marginal: {
    w: 56, h: 56,
    strokes: [
      ring(28, 36, 24, 24, Math.PI, Math.PI * 2, 24), poly(2, 36, 54, 36),
      poly(8, 24, 11, 26), poly(14, 17, 16, 20), poly(28, 12, 28, 16), poly(42, 17, 40, 20), poly(48, 24, 45, 26),
      poly(28, 36, 46, 20), ring(28, 36, 2.5),
      poly(4, 48, 10, 44, 14, 52, 20, 42, 26, 54, 32, 44, 38, 50, 44, 46, 52, 48),
    ],
  },
  sorter: {
    w: 56, h: 56,
    strokes: [
      poly(4, 52, 42, 10), poly(52, 52, 14, 10), ring(28, 25.5, 5),
      ring(4, 52, 3), ring(52, 52, 3),
      poly(26, 22, 30, 22, 26, 26, 30, 26, 26, 30, 30, 30),
      poly(10, 40, 13, 37), poly(17, 33, 20, 30), poly(46, 40, 43, 37), poly(39, 33, 36, 30),
    ],
  },
  sniffers: {
    w: 56, h: 56,
    strokes: [
      poly(4, 32, 30, 32, 38, 28, 30, 24, 4, 24, 4, 32), poly(4, 24, 0, 18, 10, 24), poly(4, 32, 0, 38, 10, 32),
      poly(16, 24, 20, 18, 24, 24), poly(16, 32, 20, 38, 24, 32), ring(33, 28, 1.5),
      poly(42, 14, 45, 19, 42, 24, 45, 29, 42, 34, 45, 39),
      poly(49, 10, 52, 17, 49, 24, 52, 31, 49, 38, 52, 45),
    ],
  },
  hardened: {
    w: 56, h: 56,
    strokes: [
      ring(28, 48, 24, 20, Math.PI, Math.PI * 2, 24), poly(2, 48, 54, 48),
      poly(22, 48, 22, 38, 34, 38, 34, 48), poly(10, 40, 46, 40),
      ring(28, 8, 4), poly(24, 13, 18, 18), poly(32, 13, 38, 18), poly(28, 13, 28, 20),
    ],
  },
  genie: {
    w: 56, h: 56,
    strokes: [
      poly(4, 36, 30, 36, 38, 32, 30, 28, 4, 28, 4, 36), poly(4, 28, 0, 22, 12, 28), poly(4, 36, 0, 42, 12, 36),
      poly(44, 32, 54, 32), poly(46, 24, 52, 18), poly(46, 40, 52, 46), poly(49, 26, 55, 24), poly(49, 38, 55, 40),
      ring(47, 32, 5),
    ],
  },
};

export const TRACE_SECONDS = 1.6;

// ---------------------------------------------------------------- layout

export const cardRects = (n) => {
  const w = 236;
  const gap = 10;
  const x0 = Math.round((W - (n * w + (n - 1) * gap)) / 2);
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + gap), y: 52, w, h: 404 }));
};

// Where each card's art goes, for analog.traceArt.
export function artSpots(pick) {
  const rects = cardRects(pick.cards.length);
  return pick.cards.map((u, i) => {
    const r = rects[i];
    const art = ART[u.id];
    if (!art) return null;
    const win = { x: r.x + 8, y: r.y + 44, w: r.w - 16, h: 170 };
    const k = art.w > 100 ? 1.52 : 2.1;
    return {
      strokes: art.strokes, k, age: pick.age, win,
      x: win.x + (win.w - art.w * k) / 2,
      y: win.y + (win.h - art.h * k) / 2 + (art.w > 100 ? 0 : 0),
    };
  });
}

// ---------------------------------------------------------------- pick screen

export function drawPickScreen(pick, hover) {
  clear(C.NAVY);
  drawTextC('LEVEL ' + pick.level + ' SURVIVED: EMERGENCY APPROPRIATIONS', W / 2, 10, C.AMBER, true, C.BLACK);
  drawTextC('CHOOSE ONE. THE OTHER TWO GO TO A GOLF COURSE.', W / 2, 32, C.GRAY);
  const rects = cardRects(pick.cards.length);
  const spots = artSpots(pick);
  pick.cards.forEach((u, i) => {
    const r = rects[i];
    const hot = hover === i;
    bevel(r.x, r.y, r.w, r.h, hot ? C.SLATE : C.STEEL, hot ? C.AMBER : C.SLATE, C.BLACK);
    rect(r.x + 6, r.y + 6, 16, 16, C.AMBER);
    drawTextC(String(i + 1), r.x + 14, r.y + 10, C.BLACK);
    const title = wrap(u.name, 24);
    title.forEach((t, k) => drawText(t, r.x + 30, r.y + (title.length > 1 ? 4 : 8) + k * 16, C.AMBER, true));

    const sp = spots[i];
    if (sp) {
      const { win } = sp;
      well(win.x, win.y, win.w, win.h, C.BLACK);
      // faint graticule
      for (let gx = win.x + 10; gx < win.x + win.w; gx += 24) for (let gy = win.y + 2; gy < win.y + win.h - 1; gy += 4) pset(gx, gy, C.NAVY);
      for (let gy = win.y + 12; gy < win.y + win.h; gy += 24) for (let gx = win.x + 2; gx < win.x + win.w - 1; gx += 4) pset(gx, gy, C.NAVY);
      // labels pop in once the trace is done
      const art = ART[u.id];
      if (art.labels && pick.age > TRACE_SECONDS) {
        const shown = Math.floor((pick.age - TRACE_SECONDS) / 0.14) + 1;
        art.labels.slice(0, shown).forEach((l) => {
          const w = textWidth(l.text);
          const ax = sp.x + l.x * sp.k;
          const ay = Math.max(win.y + 3, Math.min(win.y + win.h - 11, sp.y + l.y * sp.k));
          let lx = l.anchor === 'right' ? ax - w : l.anchor === 'center' ? ax - w / 2 : ax;
          lx = Math.max(win.x + 3, Math.min(win.x + win.w - w - 3, lx));
          if (l.to) {
            const tx = sp.x + l.to[0] * sp.k;
            const ty = sp.y + l.to[1] * sp.k;
            const fx = Math.max(lx, Math.min(lx + w, tx));
            const fy = ty > ay ? ay + 9 : ay - 2;
            line(fx, fy, tx, ty, C.AMBER, 1);
          }
          rect(lx - 2, ay - 1, w + 4, 10, C.BLACK);
          drawText(l.text, lx, ay, C.AMBER);
        });
      }
    }

    let y = r.y + 222;
    for (const l of wrap(u.effect, 27)) { drawTextC(l, r.x + r.w / 2, y, C.WHITE); y += 11; }
    y = Math.max(y + 8, r.y + 290);
    drawText('MEMO:', r.x + 10, y, C.AMBER);
    y += 12;
    for (const l of wrap('"' + u.memo + '"', 26)) { drawText(l, r.x + 10, y, C.GRAY); y += 10; }
    y += 4;
    drawText('- ' + u.from, r.x + 10, y, C.AMBER);
    drawTextC('CONTRACT: ' + money(u.cost), r.x + r.w / 2, r.y + r.h - 16, C.SLATE);
  });
  drawTextC('CLICK A CARD OR PRESS 1  2  3', W / 2, 464, C.AMBER);
}

export { frame, H };
