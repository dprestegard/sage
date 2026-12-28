// Bits shared by the airframes: fins set around a body, and national markings.

import { R, slab, decal, paint, merge, around, tone } from '../mesh.js';

// A fin drawn as [x, distance from the axis], repeated around the x axis.
export const fins = (pts, thick, ramp, n = 4, first = Math.PI / 4) => around(slab(pts, thick, ramp, { plane: 'xy' }), n, first);

// Star and bar. `plane` 'xz' lies on a wing, 'xy' on a flank; `side` is the
// direction the marking faces along the plane's normal (+1 or -1).
export function usaf(x, y, z, r, plane = 'xz', side = 1) {
  const flank = plane === 'xy';
  const up = side * 0.012;
  const at = (u, v, k) => (flank ? [x + u, y + v, z + up * k] : [x + v, y + up * k, z + u]);
  const bar = (from, to, half, ramp, k) => paint([at(from, -half, k), at(to, -half, k), at(to, half, k), at(from, half, k)], ramp);
  return merge(
    tone(decal(at(0, 0, 1), r, R.SKY, { plane, points: 0 }), 0.3),
    tone(merge(bar(r * 0.8, r * 2.1, r * 0.42, R.WHITE, 1), bar(-r * 2.1, -r * 0.8, r * 0.42, R.WHITE, 1)), 1.25),
    bar(r * 0.9, r * 2.0, r * 0.13, R.RED, 2), bar(-r * 2.0, -r * 0.9, r * 0.13, R.RED, 2),
    tone(decal(at(0, 0, 2), r * 0.95, R.WHITE, { plane }), 1.3),
  );
}

// The red star, with its white edge.
export function redstar(x, y, z, r, plane = 'xz', side = 1) {
  const up = side * 0.012;
  const at = (k) => (plane === 'xy' ? [x, y, z + up * k] : [x, y + up * k, z]);
  return merge(
    tone(decal(at(1), r * 1.3, R.WHITE, { plane, inner: 0.45 }), 1.3),
    tone(decal(at(2), r, R.RED, { plane, extra: { lift: 0.992 } }), 1.15),
  );
}
