// The interceptors, to scale, in metres, nose toward +x. `stores` is where the
// missiles hang (the first on the camera's side is the one that fires); `bay`
// parts are doors that only show while the weapon is out.

import {
  R, lathe, slab, box, decal, paint, merge, both, mirrorZ, dihedral, spin, part, model, tone,
} from '../mesh.js';
import { usaf, redstar } from './parts.js';

// A polygon on a wing or flank, used for seams and panels.
const line = (a, b, width, ramp, axis = 'x') => {
  const off = axis === 'x' ? [width, 0, 0] : [0, 0, width];
  const plus = (p) => [p[0] + off[0], p[1], p[2] + off[2]];
  return paint([a, b, plus(b), plus(a)], ramp);
};
// Insignia on both flanks and both wings.
const flanks = (mark, x, y, z, r) => merge(mark(x, y, z, r, 'xy', 1), mark(x, y, -z, r, 'xy', -1));
const wings = (mark, x, y, z, r) => merge(mark(x, y, z, r), mark(x, y, -z, r));

// Convair F-102A Delta Dagger. Pinched waist, big delta fin, Falcons inside.
function f102() {
  const wing = merge(
    slab([[3.0, 0.6], [-5.7, 5.7], [-6.6, 5.81], [-6.9, 0.6]], 0.16, R.ALU, { at: -0.42 }),
    slab([[-0.9, -0.34], [-4.0, -0.34], [-3.9, -0.08], [-1.4, -0.14]], 0.05, R.ALU, { plane: 'xy', at: 2.3 }),
    slab([[-2.9, -0.34], [-5.1, -0.34], [-5.0, -0.12], [-3.3, -0.18]], 0.05, R.ALU, { plane: 'xy', at: 3.9 }),
    line([-5.95, -0.33, 0.9], [-5.95, -0.33, 5.4], 0.07, R.DARK),
  );
  const intake = merge(
    lathe([[4.1, 0.34, R.DARK], [4.05, 0.5], [2.0, 0.52], [-1.0, 0.44], [-3.2, 0.18]], 10, R.ALU, { at: [0, -0.15, 0.8] }),
    decal([4.06, -0.15, 0.82], 0.4, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
  );
  const fairing = lathe([[-6.4, 0], [-7.6, 0.32], [-9.6, 0.27, R.DARK], [-10.3, 0]], 9, R.ALU, { at: [0, -0.1, 0.74] });
  return model([
    part('body',
      lathe([[10.3, 0, R.DARK], [9.2, 0.27, R.DARK], [7.9, 0.5], [6.2, 0.66], [4.2, 0.83], [1.8, 0.79], [-0.6, 0.66], [-2.8, 0.74], [-5.0, 0.93], [-7.4, 0.9], [-8.9, 0.69, R.DARK], [-9.6, 0.62, R.DARK], [-9.6, 0.43], [-8.4, 0]], 14, R.ALU, { squash: 1.06 }),
      box([10.75, 0, 0], [1.0, 0.07, 0.07], R.DARK),
      lathe([[7.3, 0], [6.3, 0.34], [4.7, 0.45], [3.3, 0.3], [2.4, 0]], 6, R.GLASS, { at: [0, 0.62, 0], smooth: false }),
      box([4.9, 1.07, 0], [2.6, 0.06, 0.07], R.DARK),
      both(intake), both(wing), both(fairing),
      slab([[-1.8, 0.7], [-7.6, 4.72], [-9.2, 4.88], [-9.4, 0.7]], 0.18, R.ALU, { plane: 'xy' }),
      slab([[-6.55, 4.0], [-7.6, 4.74], [-9.2, 4.9], [-9.27, 4.0]], 0.21, R.AMBER, { plane: 'xy' }),
      both(paint([[-7.9, 1.0, 0.11], [-8.6, 4.1, 0.11], [-8.68, 4.1, 0.11], [-7.98, 1.0, 0.11]], R.DARK)),
      usaf(-4.3, -0.33, 3.1, 0.6), usaf(-4.3, -0.33, -3.1, 0.6),
      flanks(usaf, -3.9, 0.0, 0.93, 0.36),
    ),
    part('bay', both(slab([[1.6, -0.72], [-1.2, -0.72], [-1.2, -1.28], [1.6, -1.28]], 0.05, R.DARK, { plane: 'xy', at: 0.62 }))),
  ], {
    name: 'F-102 DELTA DAGGER', aam: 'aim4', stores: [[0, -1.25, 0.34], [0, -1.25, -0.34]],
    bay: ['bay'], exhaust: [[-9.7, 0, 0]], skin: 'metal',
  });
}

// Lockheed F-104 Starfighter. A rocket with a T-tail and very little wing.
function f104() {
  const wing = dihedral(merge(
    slab([[-0.3, 0.7], [-1.6, 3.34], [-3.0, 3.34], [-3.25, 0.7]], 0.1, R.ALU),
    box([-2.3, 0, 3.42], [2.1, 0.11, 0.13], R.DARK),
    line([-2.75, 0.06, 0.9], [-2.75, 0.06, 3.2], 0.06, R.DARK),
  ), -10, 0.7);
  const intake = merge(
    lathe([[2.6, 0.33, R.DARK], [2.55, 0.47], [0.6, 0.51], [-2.8, 0.36], [-3.7, 0]], 10, R.ALU, { at: [0, -0.05, 0.76] }),
    decal([2.56, -0.05, 0.78], 0.4, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
    lathe([[3.2, 0], [2.65, 0.25], [2.4, 0.25]], 8, R.DARK, { at: [0, -0.05, 0.88] }),
  );
  return model([
    part('body',
      lathe([[8.35, 0, R.DARK], [7.3, 0.2, R.DARK], [6.0, 0.43], [3.6, 0.66], [0.8, 0.76], [-4.2, 0.81], [-6.8, 0.75, R.DARK], [-8.1, 0.61, R.DARK], [-8.35, 0.55], [-8.35, 0.32], [-7.3, 0]], 14, R.ALU),
      box([8.85, 0, 0], [1.0, 0.06, 0.06], R.DARK),
      lathe([[5.2, 0], [4.45, 0.3], [3.3, 0.43], [2.2, 0.36], [1.6, 0]], 8, R.GLASS, { at: [0, 0.62, 0], smooth: false }),
      lathe([[1.9, 0], [1.2, 0.3], [-3.5, 0.22], [-4.8, 0]], 8, R.WHITE, { at: [0, 0.66, 0] }),
      paint([[7.0, 0.36, -0.1], [5.4, 0.56, -0.2], [5.4, 0.56, 0.2], [7.0, 0.36, 0.1]], R.DARK),
      both(intake), both(wing),
      slab([[-4.5, 0.7], [-7.25, 3.2], [-8.6, 3.2], [-8.0, 0.7]], 0.14, R.ALU, { plane: 'xy' }),
      both(slab([[-7.0, 0.04], [-8.35, 1.82], [-9.0, 1.82], [-8.85, 0.04]], 0.09, R.ALU, { at: 3.24 })),
      slab([[-5.1, -0.7], [-6.4, -1.38], [-7.2, -1.38], [-7.35, -0.68]], 0.07, R.ALU, { plane: 'xy' }),
      usaf(-2.1, -0.14, 2.0, 0.34), usaf(-2.1, -0.14, -2.0, 0.34),
      flanks(usaf, -3.6, 0.05, 0.83, 0.34),
      both(paint([[1.6, 0.18, 1.3], [1.2, 0.18, 1.3], [1.2, -0.3, 1.3], [1.6, -0.3, 1.3]], R.RED)),
    ),
  ], {
    name: 'F-104 STARFIGHTER', aam: 'aim9', stores: [[-2.25, -0.5, 3.54], [-2.25, -0.5, -3.54]],
    exhaust: [[-8.45, 0, 0]], skin: 'metal',
  });
}

// Convair F-106A Delta Dart. The clipped tail and the intakes set well back.
function f106() {
  const wing = merge(
    slab([[2.4, 0.8], [-6.2, 5.75], [-7.6, 5.83], [-8.2, 0.8]], 0.16, R.WHITE, { at: -0.48 }),
    line([-7.2, -0.39, 1.0], [-7.2, -0.39, 5.5], 0.07, R.DARK),
  );
  const intake = merge(
    lathe([[2.4, 0.35, R.DARK], [2.32, 0.51], [0.0, 0.55], [-2.5, 0.4], [-4.2, 0.14]], 10, R.WHITE, { at: [0, -0.12, 0.84] }),
    decal([2.34, -0.12, 0.87], 0.42, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
    slab([[3.0, -0.52], [3.0, 0.28], [2.3, 0.28], [2.3, -0.52]], 0.05, R.ALU, { plane: 'xy', at: 0.62 }),
  );
  return model([
    part('body',
      lathe([[10.9, 0, R.DARK], [9.6, 0.25, R.DARK], [8.3, 0.47], [6.4, 0.66], [4.0, 0.81], [2.0, 0.74], [0.0, 0.66], [-2.4, 0.74], [-5.2, 0.94], [-7.6, 0.95], [-9.2, 0.81, R.DARK], [-10.2, 0.74, R.DARK], [-10.2, 0.52], [-9.0, 0]], 14, R.WHITE, { squash: 1.08 }),
      box([11.4, 0, 0], [1.1, 0.07, 0.07], R.DARK),
      paint([[8.4, 0.5, -0.12], [6.6, 0.71, -0.22], [6.6, 0.71, 0.22], [8.4, 0.5, 0.12]], R.DARK),
      lathe([[6.9, 0], [6.1, 0.36], [5.0, 0.43], [3.9, 0.32], [3.2, 0]], 7, R.GLASS, { at: [0, 0.65, 0], smooth: false }),
      box([5.2, 1.08, 0], [2.0, 0.06, 0.07], R.DARK),
      lathe([[3.6, 0], [2.6, 0.36], [-2.0, 0.2], [-3.2, 0]], 8, R.WHITE, { at: [0, 0.62, 0] }),
      both(intake), both(wing),
      slab([[-2.5, 0.8], [-7.1, 4.9], [-9.75, 4.9], [-9.95, 0.8]], 0.2, R.WHITE, { plane: 'xy' }),
      slab([[-5.55, 3.52], [-6.6, 4.46], [-9.78, 4.46], [-9.83, 3.52]], 0.23, R.RED, { plane: 'xy' }),
      both(paint([[-8.6, 1.1, 0.12], [-8.9, 3.3, 0.12], [-8.99, 3.3, 0.12], [-8.69, 1.1, 0.12]], R.DARK)),
      lathe([[-8.6, 0], [-9.4, 0.29], [-10.6, 0.23, R.DARK], [-11.1, 0]], 9, R.WHITE, { at: [0, 0.72, 0] }),
      usaf(-4.7, -0.39, 3.2, 0.62), usaf(-4.7, -0.39, -3.2, 0.62),
      flanks(usaf, -4.6, 0.05, 0.99, 0.38),
    ),
    part('bay', both(slab([[1.8, -0.74], [-1.4, -0.74], [-1.4, -1.28], [1.8, -1.28]], 0.05, R.DARK, { plane: 'xy', at: 0.6 }))),
  ], {
    name: 'F-106 DELTA DART', aam: 'aim4', stores: [[0.2, -1.25, 0.32], [0.2, -1.25, -0.32]],
    bay: ['bay'], exhaust: [[-10.3, 0, 0]], skin: 'metal',
  });
}

// Mikoyan MiG-21. A tube with a nose intake, a green cone and a sharp delta.
function mig21() {
  const wing = merge(
    slab([[1.7, 0.6], [-2.8, 3.55], [-3.45, 3.58], [-3.1, 0.6]], 0.14, R.ALU, { at: -0.1 }),
    slab([[-2.2, -0.04], [-3.35, -0.04], [-3.25, 0.22], [-2.6, 0.16]], 0.05, R.ALU, { plane: 'xy', at: 3.15 }),
    line([-2.75, -0.02, 0.8], [-2.75, -0.02, 3.2], 0.07, R.DARK),
    box([-0.95, -0.32, 2.1], [1.3, 0.3, 0.09], R.DARK),
  );
  const tailplane = slab([[-4.4, 0.5], [-6.2, 2.15], [-6.85, 2.15], [-6.3, 0.5]], 0.1, R.ALU, { at: -0.2 });
  return model([
    part('body',
      lathe([[6.72, 0.43, R.DARK], [6.62, 0.56], [5.2, 0.63], [2.0, 0.69], [-1.0, 0.73], [-4.0, 0.69], [-6.2, 0.56, R.DARK], [-7.0, 0.47, R.DARK], [-7.0, 0.31], [-6.0, 0]], 16, R.ALU),
      decal([6.66, 0, 0], 0.46, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
      lathe([[7.8, 0, R.OLIVE], [7.05, 0.24], [6.6, 0.31], [6.55, 0]], 10, R.OLIVE),
      box([7.7, 0.52, 0.28], [2.3, 0.06, 0.06], R.DARK),
      lathe([[4.2, 0], [3.45, 0.28], [2.4, 0.41], [1.5, 0.34], [1.0, 0]], 8, R.GLASS, { at: [0, 0.6, 0], smooth: false }),
      lathe([[1.5, 0], [0.6, 0.37], [-2.5, 0.31], [-4.6, 0.16], [-5.2, 0]], 9, R.ALU, { at: [0, 0.57, 0] }),
      both(wing), both(tailplane),
      slab([[-1.8, 0.65], [-5.9, 3.56], [-7.05, 3.56], [-6.6, 0.6]], 0.13, R.ALU, { plane: 'xy' }),
      slab([[-6.2, 3.1], [-6.95, 3.57], [-7.07, 3.57], [-6.99, 3.1]], 0.15, R.OLIVE, { plane: 'xy' }),
      lathe([[-6.0, 0], [-6.4, 0.2], [-7.4, 0.18], [-7.6, 0]], 8, R.DARK, { at: [0, 0.76, 0] }),
      slab([[-3.4, -0.62], [-5.4, -1.46], [-6.2, -1.46], [-6.1, -0.55]], 0.07, R.ALU, { plane: 'xy' }),
      wings(redstar, -1.95, -0.02, 2.2, 0.4),
      redstar(-5.6, 2.2, 0.075, 0.38, 'xy', 1), redstar(-5.6, 2.2, -0.075, 0.38, 'xy', -1),
      flanks(redstar, -3.1, 0.05, 0.73, 0.28),
    ),
  ], {
    name: 'MIG-21', aam: 'k13', stores: [[-0.9, -0.55, 2.1], [-0.9, -0.55, -2.1]],
    exhaust: [[-7.1, 0, 0]], skin: 'metal',
  });
}

// Mikoyan MiG-23. Swing wings (here at 45 degrees), box intakes, folding keel.
function mig23() {
  const intake = merge(
    box([-0.4, -0.05, 0.98], [5.4, 1.15, 0.62], R.ALU),
    paint([[3.0, -0.6, 0.7], [3.0, 0.5, 0.7], [2.32, 0.5, 1.29], [2.32, -0.6, 1.29]], R.DARK, { lift: false }),
    slab([[3.3, -0.55], [3.3, 0.5], [2.0, 0.5], [2.0, -0.55]], 0.05, R.ALU, { plane: 'xy', at: 0.66 }),
  );
  const wing = merge(
    slab([[2.6, 0.8], [-0.9, 2.27], [-2.4, 2.27], [-2.6, 0.8]], 0.2, R.ALU, { at: 0.45 }),
    slab([[-0.75, 2.15], [-4.4, 5.9], [-5.2, 5.9], [-2.85, 2.15]], 0.14, R.ALU, { at: 0.47 }),
    line([-2.55, 0.56, 2.5], [-4.75, 0.56, 5.5], 0.09, R.DARK),
    box([-0.2, 0.16, 1.9], [1.9, 0.34, 0.1], R.DARK),
  );
  return model([
    part('body',
      lathe([[8.5, 0, R.DARK], [7.2, 0.28, R.DARK], [5.6, 0.55], [3.5, 0.72], [0, 0.8], [-4.5, 0.83], [-7.0, 0.75, R.DARK], [-8.3, 0.67, R.DARK], [-8.3, 0.47], [-7.2, 0]], 14, R.ALU),
      box([9.05, 0, 0], [1.1, 0.06, 0.06], R.DARK),
      lathe([[4.9, 0], [4.2, 0.3], [3.2, 0.43], [2.2, 0.26], [1.8, 0]], 8, R.GLASS, { at: [0, 0.62, 0], smooth: false }),
      lathe([[2.2, 0], [1.4, 0.35], [-2.2, 0.2], [-3.0, 0]], 8, R.ALU, { at: [0, 0.66, 0] }),
      both(intake), both(wing),
      both(slab([[-5.0, 0.8], [-7.6, 2.9], [-8.4, 2.9], [-7.9, 0.8]], 0.1, R.ALU, { at: -0.05 })),
      slab([[0.2, 0.75], [-2.6, 1.25], [-6.2, 4.36], [-7.6, 4.36], [-7.25, 0.75]], 0.15, R.ALU, { plane: 'xy' }),
      slab([[-6.5, 3.85], [-7.1, 4.37], [-7.62, 4.37], [-7.55, 3.85]], 0.17, R.DARK, { plane: 'xy' }),
      slab([[-3.6, -0.75], [-5.4, -1.78], [-6.6, -1.78], [-6.6, -0.7]], 0.08, R.ALU, { plane: 'xy' }),
      wings(redstar, -3.2, 0.56, 3.9, 0.4),
      redstar(-5.9, 2.6, 0.085, 0.42, 'xy', 1), redstar(-5.9, 2.6, -0.085, 0.42, 'xy', -1),
    ),
  ], {
    name: 'MIG-23', aam: 'r23', stores: [[-0.1, -0.12, 1.9], [-0.1, -0.12, -1.9]],
    exhaust: [[-8.4, 0, 0]], skin: 'camo',
  });
}

// Mikoyan MiG-25. Two enormous engines with a cockpit balanced on the front.
function mig25() {
  const intake = merge(
    slab([[3.9, 0.75], [2.5, -0.95], [-6.5, -0.95], [-8.6, -0.55], [-8.6, 0.7]], 1.14, R.ALU, { plane: 'xy', at: 1.35 }),
    paint([[3.9, 0.72, 0.82], [2.55, -0.92, 0.82], [2.55, -0.92, 1.88], [3.9, 0.72, 1.88]], R.DARK, { lift: false }),
    lathe([[-7.4, 0.62, R.DARK], [-10.2, 0.75, R.DARK], [-10.2, 0.54], [-8.8, 0]], 11, R.DARK, { at: [0, -0.1, 0.84] }),
  );
  const wing = merge(
    dihedral(merge(
      slab([[1.0, 1.85], [-3.5, 7.0], [-4.75, 7.0], [-4.7, 1.85]], 0.18, R.ALU, { at: 0.62 }),
      line([-4.05, 0.72, 2.3], [-4.05, 0.72, 6.6], 0.08, R.DARK),
    ), -5, 1.9),
    lathe([[-2.3, 0], [-3.0, 0.13], [-5.4, 0.12], [-6.1, 0]], 7, R.DARK, { at: [0, 0.17, 7.05] }),
    box([-2.3, 0.3, 3.2], [1.8, 0.4, 0.1], R.DARK),
    box([-2.9, 0.12, 5.0], [1.7, 0.4, 0.1], R.DARK),
  );
  const fin = spin(merge(
    slab([[-3.9, 0.75], [-8.1, 4.45], [-9.9, 4.45], [-9.6, 0.75]], 0.16, R.ALU, { plane: 'xy', at: 1.55 }),
    slab([[-7.6, 4.0], [-8.12, 4.46], [-9.92, 4.46], [-9.88, 4.0]], 0.18, R.DARK, { plane: 'xy', at: 1.55 }),
    redstar(-7.5, 2.5, 1.64, 0.46, 'xy', 1),
  ), 0.19, 0.75, 1.55);
  return model([
    part('body',
      lathe([[11.6, 0, R.DARK], [10.0, 0.3, R.DARK], [8.2, 0.63, R.DARK], [7.0, 0.75], [5.0, 0.82], [3.0, 0.82], [-4.0, 0.75], [-7.0, 0.6], [-8.0, 0]], 14, R.ALU, { squash: 0.94 }),
      box([12.35, 0, 0], [1.6, 0.07, 0.07], R.DARK),
      lathe([[7.0, 0], [6.2, 0.27], [5.2, 0.37], [4.2, 0.2], [3.8, 0]], 8, R.GLASS, { at: [0, 0.7, 0], smooth: false }),
      box([-2.8, 0.3, 0], [9.4, 0.85, 1.7], R.ALU),
      both(intake), both(wing), both(fin),
      both(slab([[-7.0, 1.85], [-10.0, 4.4], [-10.9, 4.4], [-10.3, 1.85]], 0.12, R.ALU, { at: -0.1 })),
      both(slab([[-6.2, -0.9], [-7.6, -1.65], [-8.8, -1.65], [-8.8, -0.9]], 0.09, R.DARK, { plane: 'xy', at: 1.4 })),
      wings(redstar, -2.7, 0.52, 4.3, 0.5),
    ),
  ], {
    name: 'MIG-25', aam: 'r40', stores: [[-2.4, -0.2, 3.2], [-3.0, -0.38, 5.0], [-2.4, -0.2, -3.2], [-3.0, -0.38, -5.0]],
    exhaust: [[-10.3, -0.1, 0.84], [-10.3, -0.1, -0.84]], skin: 'metal', shade: 0.86,
  });
}

export const JETS = { f102, f104, f106, mig21, mig23, mig25 };
