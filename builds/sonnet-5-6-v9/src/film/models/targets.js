// Everything that gets shot at, bosses apart. Metres, nose toward +x.
// `parts` come to pieces; `inner` is what only the X-ray sees; `chutes` is the
// number of people who get out.

import {
  R, lathe, slab, box, decal, paint, merge, both, mirrorZ, move, scale, spin, around,
  dihedral, warp, part, model, tone,
} from '../mesh.js';
import { usaf, redstar, fins } from './parts.js';

const mirrorPart = (name, m) => part(name, mirrorZ(m));

// ---------------------------------------------------------------- what is inside

const man = (x, y, z, k = 1) => merge(
  lathe([[-0.9 * k, 0], [-0.7 * k, 0.55 * k], [0.6 * k, 0.45 * k], [0.9 * k, 0]], 7, R.OLIVE, { at: [x, y, z], axis: 'y' }),
  lathe([[0.9 * k, 0], [1.2 * k, 0.42 * k], [1.7 * k, 0.36 * k], [1.9 * k, 0]], 7, R.WHITE, { at: [x, y, z], axis: 'y' }),
);
const bombShape = (x, y, z, k = 1) => merge(
  lathe([[-1.7 * k, 0], [-1.2 * k, 0.45 * k], [0.9 * k, 0.62 * k], [1.9 * k, 0]], 8, R.OLIVE, { at: [x, y, z] }),
  box([x - 1.7 * k, y, z], [0.5 * k, 1.1 * k, 0.1 * k], R.OLIVE),
);
const tank = (x, y, z) => lathe([[-2.8, 0], [-2.4, 0.55], [2.4, 0.55], [2.8, 0]], 8, R.AMBER, { at: [x, y, z] });
const samovar = (x, y, z) => merge(
  lathe([[-1.2, 0], [-1.1, 0.7], [-0.7, 0.35], [-0.4, 0.85], [0.6, 1.0], [0.9, 0.4], [1.3, 0.55], [1.5, 0]], 9, R.AMBER, { at: [x, y, z], axis: 'y' }),
  box([x, y + 0.1, z + 1.1], [0.25, 0.25, 0.8], R.AMBER),
);
const percolator = (x, y, z) => merge(
  lathe([[-1.0, 0], [-0.95, 0.75], [1.0, 0.55], [1.2, 0.6], [1.5, 0.15], [1.8, 0.2], [2.0, 0]], 9, R.ALU, { at: [x, y, z], axis: 'y' }),
  box([x, y + 0.2, z + 0.95], [0.2, 1.3, 0.2], R.DARK),
  box([x, y + 0.8, z + 0.75], [0.2, 0.2, 0.55], R.DARK),
  box([x, y + 0.6, z - 0.9], [0.25, 0.25, 0.7], R.ALU),
);

// ---------------------------------------------------------------- Soviet aircraft

// Tupolev Tu-95 (Bear): swept wings and four pairs of contra-rotating airscrews.
function tu95(carrier = false) {
  const wing = dihedral(merge(
    slab([[6.0, 1.5], [-11.6, 25], [-14.4, 25], [-4.2, 1.5]], 0.55, R.ALU, { at: 0.1 }),
    paint([[-5.4, 0.42, 6], [-11.4, 0.42, 17], [-11.7, 0.42, 17], [-5.7, 0.42, 6]], R.DARK),
  ), -2.2, 1.5);
  const engine = (x, y, z) => merge(
    lathe([[-5.6, 0], [-4.6, 0.55], [-1.0, 0.95], [3.2, 0.95, R.DARK], [3.5, 0.55, R.ALU], [3.9, 0.55], [4.2, 0.45, R.RED], [5.3, 0]], 11, R.ALU, { at: [x, y, z] }),
    move(around(box([0, 1.75, 0], [0.16, 2.6, 0.42], R.DARK), 4), [x + 3.45, y, z]),
    move(around(box([0, 1.75, 0], [0.16, 2.6, 0.42], R.DARK), 4, Math.PI / 4), [x + 4.05, y, z]),
  );
  const tail = slab([[-15.8, 0.9], [-21.8, 7.6], [-23.8, 7.6], [-22.4, 0.9]], 0.3, R.ALU, { at: 0.5 });
  const parts = [
    part('nose',
      lathe([[23, 0, R.GLASS], [22.2, 0.8, R.GLASS], [20.8, 1.35], [18.4, 1.72], [8, 1.75], [1, 1.75]], 14, R.ALU),
      paint([[20.9, 1.15, -0.7], [19.6, 1.55, -0.85], [19.6, 1.55, 0.85], [20.9, 1.15, 0.7]], R.GLASS),
      redstar(12, 0, 1.77, 0.7, 'xy', 1), redstar(12, 0, -1.77, 0.7, 'xy', -1)),
    part('aft',
      lathe([[1, 1.75], [-8, 1.72], [-16, 1.25], [-21.5, 0.75, R.GLASS], [-23, 0.55, R.DARK], [-23.6, 0]], 14, R.ALU),
      box([-24.1, 0.15, 0.2], [1.5, 0.14, 0.14], R.DARK), box([-24.1, 0.15, -0.2], [1.5, 0.14, 0.14], R.DARK)),
    part('wingR', wing, redstar(-8.6, 0.0, 17.5, 1.5)),
    part('wingL', mirrorZ(wing), redstar(-8.6, 0.0, -17.5, 1.5)),
    part('eng1', engine(-3.0, -0.6, -14)),
    part('eng2', engine(1.6, -0.55, -7.4)),
    part('eng3', engine(1.6, -0.55, 7.4)),
    part('eng4', engine(-3.0, -0.6, 14)),
    part('fin',
      slab([[-12.5, 1.5], [-21.0, 10.2], [-24.2, 10.2], [-22.2, 1.0]], 0.35, R.ALU, { plane: 'xy' }),
      redstar(-21.3, 7.6, 0.19, 1.2, 'xy', 1), redstar(-21.3, 7.6, -0.19, 1.2, 'xy', -1)),
    part('tail', both(tail)),
  ];
  if (carrier) parts.push(part('store', move(scale(cruiseShape(), 1, 1, 1), [0.5, -2.5, 0])));
  return model(parts, {
    name: carrier ? 'TU-95 MISSILE CARRIER' : 'TU-95 BOMBER',
    skin: 'metal', chutes: 5, groups: 'auto',
    exhaust: [[-6, -0.6, -14], [-1.4, -0.55, -7.4], [-1.4, -0.55, 7.4], [-6, -0.6, 14]],
    inner: [
      part('crew', man(17, 0, -0.6), man(17, 0, 0.6), man(12, 0, 0)),
      part('bombs', bombShape(2.5, -0.5, -0.6, 1.2), bombShape(2.5, -0.5, 0.6, 1.2), bombShape(-2.5, -0.5, 0, 1.2)),
      part('tankR', tank(-2.5, 0.2, 5)),
      part('tankL', tank(-2.5, 0.2, -5)),
      part('samovar', samovar(-9, 0, 0)),
    ],
  });
}

// Tupolev Tu-22 (Blinder): both engines on top of the tail.
function tu22() {
  const wing = merge(
    slab([[6.0, 1.2], [-7.3, 11.6], [-9.6, 11.6], [-6.2, 1.2]], 0.32, R.ALU, { at: -0.4 }),
    lathe([[-1.0, 0], [-3.0, 0.45], [-7.5, 0.4], [-10.0, 0]], 8, R.ALU, { at: [0, -0.6, 4.6] }),
    redstar(-6.4, -0.22, 7.6, 0.85),
  );
  const engine = merge(
    lathe([[-9.6, 0.62, R.DARK], [-9.6, 0.95, R.ALU], [-10.4, 1.02], [-16.5, 1.0], [-19.4, 0.78, R.DARK], [-19.4, 0.55], [-18.2, 0]], 12, R.ALU, { at: [0, 2.35, 1.2] }),
    decal([-9.7, 2.35, 1.2], 0.66, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
  );
  const tail = slab([[-13.5, 0.9], [-19.6, 5.4], [-21.4, 5.4], [-19.6, 0.9]], 0.2, R.ALU, { at: -0.2 });
  return model([
    part('nose', lathe([[21.5, 0, R.DARK], [19.6, 0.55, R.DARK], [17.2, 1.0], [13, 1.3], [2, 1.35]], 13, R.ALU),
      lathe([[17.0, 0], [15.8, 0.5], [13.6, 0.55], [12.0, 0]], 8, R.GLASS, { at: [0, 1.0, 0], smooth: false })),
    part('aft', lathe([[2, 1.35], [-10, 1.35], [-18, 1.0], [-20.5, 0.55, R.DARK], [-21.4, 0]], 13, R.ALU),
      redstar(-6, 0.1, 1.38, 0.6, 'xy', 1), redstar(-6, 0.1, -1.38, 0.6, 'xy', -1)),
    part('wingR', wing),
    part('wingL', mirrorZ(wing)),
    part('eng1', engine),
    part('eng2', mirrorZ(engine)),
    part('fin', slab([[-10.5, 1.2], [-18.4, 7.8], [-21.0, 7.8], [-19.6, 1.2]], 0.28, R.ALU, { plane: 'xy' }),
      redstar(-18.6, 6.0, 0.16, 0.8, 'xy', 1), redstar(-18.6, 6.0, -0.16, 0.8, 'xy', -1)),
    part('tail', both(tail)),
  ], {
    name: 'TU-22 FAST BOMBER', skin: 'metal', chutes: 3, groups: 'auto',
    exhaust: [[-19.6, 2.35, 1.2], [-19.6, 2.35, -1.2]],
    inner: [part('crew', man(12, 0, 0), man(8, 0, 0)), part('bombs', bombShape(0, -0.3, 0, 1.3)), part('tankR', tank(-7, 0, 0)), part('samovar', samovar(-14, 0, 0))],
  });
}

// Yakovlev high flyer: a plank of a wing and two engines hung under it.
function yak() {
  const wing = merge(
    slab([[1.6, 0.6], [0.6, 11.6], [-1.0, 11.6], [-1.6, 0.6]], 0.24, R.ALU, { at: 0.35 }),
    lathe([[2.6, 0.38, R.DARK], [2.5, 0.6], [-1.0, 0.66], [-2.8, 0.42, R.DARK], [-2.8, 0]], 10, R.ALU, { at: [0, -0.4, 2.9] }),
    decal([2.54, -0.4, 2.9], 0.4, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
    redstar(-0.1, 0.5, 8.2, 0.75),
  );
  const tail = slab([[-6.4, 0.2], [-7.8, 3.4], [-8.8, 3.4], [-8.4, 0.2]], 0.14, R.ALU, { at: 1.8 });
  return model([
    part('nose', lathe([[8.2, 0, R.DARK], [7.0, 0.55], [4.0, 0.78], [1, 0.8]], 11, R.ALU),
      lathe([[5.8, 0], [4.8, 0.4], [3.4, 0.45], [2.6, 0]], 8, R.GLASS, { at: [0, 0.65, 0], smooth: false })),
    part('aft', lathe([[1, 0.8], [-4, 0.7], [-8.2, 0.32], [-8.8, 0]], 11, R.ALU)),
    part('wingR', wing),
    part('wingL', mirrorZ(wing)),
    part('fin', slab([[-5.2, 0.5], [-7.6, 3.4], [-8.9, 3.4], [-8.4, 0.3]], 0.18, R.ALU, { plane: 'xy' }),
      redstar(-7.8, 2.4, 0.11, 0.5, 'xy', 1), redstar(-7.8, 2.4, -0.11, 0.5, 'xy', -1)),
    part('tail', both(tail)),
  ], {
    name: 'YAK SPY PLANE', skin: 'metal', chutes: 1, groups: 'auto', exhaust: [[-2.9, -0.4, 2.9], [-2.9, -0.4, -2.9]],
    inner: [part('crew', man(4.4, -0.1, 0, 0.6)), part('bombs', box([-1, -0.2, 0], [2.0, 0.9, 0.9], R.DARK), lathe([[-0.3, 0.5], [0.5, 0.45]], 8, R.GLASS, { at: [-1, -0.8, 0], axis: 'y' }))],
  });
}

// ---------------------------------------------------------------- American aircraft

// Boeing B-52 Stratofortress: eight engines in four pairs, and a very tall tail.
function b52(carrier = false) {
  const wing = dihedral(merge(
    slab([[8.0, 1.5], [-10.6, 27.8], [-14.2, 27.8], [-3.6, 1.5]], 0.6, R.ALU, { at: 1.45 }),
    paint([[-4.8, 1.8, 6], [-12, 1.8, 20], [-12.35, 1.8, 20], [-5.15, 1.8, 6]], R.DARK),
    lathe([[-6.0, 0], [-7.5, 0.7], [-13.0, 0.6], [-15.4, 0]], 9, R.ALU, { at: [0, 0.6, 20.8] }),
  ), -2.6, 1.5);
  const nacelle = (x, y, z) => merge(
    lathe([[-3.2, 0.3, R.DARK], [-2.8, 0.55], [1.6, 0.72], [2.8, 0.68, R.DARK], [2.8, 0]], 10, R.ALU, { at: [x, y, z] }),
    decal([x + 2.84, y, z], 0.5, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
  );
  const pod = (x, y, z) => merge(
    nacelle(x, y, z - 0.75), nacelle(x, y, z + 0.75),
    slab([[x - 1.6, y + 0.5], [x + 0.8, y + 0.5], [x - 1.6, 1.3], [x - 4.0, 1.3]], 0.3, R.ALU, { plane: 'xy', at: z }),
  );
  const tail = slab([[-15.8, 0.9], [-21.6, 8.4], [-23.9, 8.4], [-22.2, 0.9]], 0.3, R.ALU, { at: 0.8 });
  const parts = [
    part('nose',
      lathe([[24, 0, R.DARK], [23.2, 0.85, R.DARK], [21.6, 1.45], [19, 1.75], [8, 1.75], [1, 1.75]], 14, R.ALU, { squash: 1.14 }),
      paint([[21.8, 1.5, -0.9], [20.4, 1.88, -1.0], [20.4, 1.88, 1.0], [21.8, 1.5, 0.9]], R.DARK),
      usaf(12.5, 0.2, 1.8, 0.6, 'xy', 1), usaf(12.5, 0.2, -1.8, 0.6, 'xy', -1)),
    part('aft',
      lathe([[1, 1.75], [-9, 1.72], [-17, 1.15], [-23, 0.72, R.DARK], [-24.2, 0.4], [-24.4, 0]], 14, R.ALU, { squash: 1.14 }),
      box([-24.9, 0.1, 0], [1.3, 0.14, 0.14], R.DARK)),
    part('wingR', wing, usaf(-9.0, 1.0, 20, 1.2)),
    part('wingL', mirrorZ(wing), usaf(-9.0, 1.0, -20, 1.2)),
    part('eng1', pod(-1.4, -0.55, -17)),
    part('eng2', pod(3.6, -0.35, -9.6)),
    part('eng3', pod(3.6, -0.35, 9.6)),
    part('eng4', pod(-1.4, -0.55, 17)),
    part('fin',
      slab([[-12.0, 1.6], [-20.6, 10.8], [-23.9, 10.8], [-23.0, 1.0]], 0.4, R.ALU, { plane: 'xy' }),
      paint([[-20.6, 9.4, 0.22], [-23.6, 9.4, 0.22], [-23.6, 8.4, 0.22], [-19.7, 8.4, 0.22]], R.RED),
      paint([[-20.6, 9.4, -0.22], [-23.6, 9.4, -0.22], [-23.6, 8.4, -0.22], [-19.7, 8.4, -0.22]], R.RED)),
    part('tail', both(tail)),
  ];
  if (carrier) parts.push(part('store', move(houndShape(), [1.0, -0.9, 5.2])));
  return model(parts, {
    name: carrier ? 'B-52 MISSILE CARRIER' : 'B-52 STRATOFORTRESS',
    skin: 'siop', chutes: 5, groups: 'auto',
    exhaust: [[-4.8, -0.55, -17], [0.2, -0.35, -9.6], [0.2, -0.35, 9.6], [-4.8, -0.55, 17]],
    inner: [
      part('crew', man(18, 0.1, -0.6), man(18, 0.1, 0.6), man(13, 0.1, 0)),
      part('bombs', bombShape(2.5, -0.5, -0.6, 1.2), bombShape(2.5, -0.5, 0.6, 1.2), bombShape(-2.5, -0.5, 0, 1.2)),
      part('tankR', tank(-2.5, 1.3, 5)),
      part('tankL', tank(-2.5, 1.3, -5)),
      part('samovar', percolator(-9, 0, 0)),
    ],
  });
}

// Convair B-58 Hustler: a needle on a delta, four pods and a belly tank.
function b58() {
  const wing = merge(
    slab([[5.0, 0.7], [-8.4, 8.65], [-9.4, 8.65], [-9.6, 0.7]], 0.28, R.ALU, { at: -0.2 }),
    usaf(-6.4, -0.04, 5.6, 0.7),
  );
  const pod = (x, z) => merge(
    lathe([[x + 3.6, 0, R.DARK], [x + 2.7, 0.3, R.ALU], [x + 1.4, 0.6], [x - 3.4, 0.58, R.DARK], [x - 3.4, 0.4], [x - 2.6, 0]], 10, R.ALU, { at: [0, -1.15, z] }),
    box([x - 1.0, -0.62, z], [2.2, 0.6, 0.14], R.ALU),
  );
  return model([
    part('nose', lathe([[15.4, 0, R.DARK], [13.2, 0.45, R.DARK], [9, 0.86], [1, 0.92]], 12, R.ALU),
      lathe([[11.2, 0], [10.2, 0.36], [8.6, 0.4], [7.0, 0]], 8, R.GLASS, { at: [0, 0.72, 0], smooth: false })),
    part('aft', lathe([[1, 0.92], [-8, 0.82], [-13.8, 0.45, R.DARK], [-14.6, 0]], 12, R.ALU)),
    part('wingR', wing),
    part('wingL', mirrorZ(wing)),
    part('eng1', pod(-3.0, -5.4)),
    part('eng2', pod(-0.6, -2.8)),
    part('eng3', pod(-0.6, 2.8)),
    part('eng4', pod(-3.0, 5.4)),
    part('pod', lathe([[9, 0], [6.5, 0.6], [1, 0.85], [-6, 0.7], [-8.6, 0]], 11, R.WHITE, { at: [0, -1.55, 0] })),
    part('fin', slab([[-6.8, 0.8], [-12.6, 6.3], [-14.2, 6.3], [-13.6, 0.7]], 0.22, R.ALU, { plane: 'xy' }),
      paint([[-12.4, 5.6, 0.12], [-13.9, 5.6, 0.12], [-13.9, 4.9, 0.12], [-11.7, 4.9, 0.12]], R.RED),
      paint([[-12.4, 5.6, -0.12], [-13.9, 5.6, -0.12], [-13.9, 4.9, -0.12], [-11.7, 4.9, -0.12]], R.RED)),
  ], {
    name: 'B-58 HUSTLER', skin: 'metal', chutes: 3, groups: 'auto',
    exhaust: [[-6.5, -1.15, -5.4], [-4.1, -1.15, -2.8], [-4.1, -1.15, 2.8], [-6.5, -1.15, 5.4]],
    inner: [part('crew', man(9, -0.1, 0, 0.7), man(6, -0.1, 0, 0.7), man(3.5, -0.1, 0, 0.7)), part('bombs', bombShape(0, -1.55, 0, 2.0)), part('tankR', tank(-6, 0, 0)), part('samovar', percolator(-10, 0, 0))],
  });
}

// Lockheed U-2: a jet engine wearing a glider's wings.
function u2() {
  const wing = merge(
    slab([[1.5, 0.6], [-0.3, 12.2], [-1.5, 12.2], [-2.0, 0.6]], 0.2, R.DARK, { at: 0.15 }),
    usaf(-0.7, 0.27, 8.6, 0.55),
    lathe([[2.2, 0.32, R.DARK], [2.1, 0.42], [-1.6, 0.44], [-3.6, 0]], 9, R.DARK, { at: [0, 0, 0.78] }),
  );
  const tail = slab([[-5.6, 0.2], [-6.9, 2.9], [-7.8, 2.9], [-7.7, 0.2]], 0.12, R.DARK, { at: 0.25 });
  return model([
    part('nose', lathe([[8.0, 0], [6.6, 0.42], [3.5, 0.68], [0.5, 0.72]], 11, R.DARK),
      lathe([[5.0, 0], [4.2, 0.38], [2.9, 0.42], [2.2, 0]], 8, R.GLASS, { at: [0, 0.6, 0], smooth: false })),
    part('aft', lathe([[0.5, 0.72], [-4, 0.66], [-6.8, 0.46, R.ALU], [-7.6, 0.42], [-7.6, 0]], 11, R.DARK)),
    part('wingR', wing),
    part('wingL', mirrorZ(wing)),
    part('fin', slab([[-4.4, 0.5], [-7.0, 3.2], [-8.2, 3.2], [-7.6, 0.4]], 0.14, R.DARK, { plane: 'xy' }),
      paint([[-7.0, 2.7, 0.08], [-8.0, 2.7, 0.08], [-7.95, 2.2, 0.08], [-6.55, 2.2, 0.08]], R.RED),
      paint([[-7.0, 2.7, -0.08], [-8.0, 2.7, -0.08], [-7.95, 2.2, -0.08], [-6.55, 2.2, -0.08]], R.RED)),
    part('tail', both(tail)),
  ], {
    name: 'U-2 SPY PLANE', chutes: 1, groups: 'auto', exhaust: [[-7.7, 0, 0]],
    inner: [part('crew', man(3.9, -0.1, 0, 0.6)), part('bombs', box([-0.5, -0.2, 0], [2.0, 0.8, 0.8], R.ALU), lathe([[-0.3, 0.45], [0.5, 0.4]], 8, R.GLASS, { at: [-0.5, -0.75, 0], axis: 'y' }))],
  });
}

// ---------------------------------------------------------------- fast missiles

// AS-3 (Kangaroo): a fighter with the pilot left out.
function cruiseShape() {
  return merge(
    lathe([[7.4, 0.42, R.DARK], [7.2, 0.62], [3.0, 0.78], [-5.5, 0.72, R.DARK], [-7.2, 0.5], [-7.2, 0]], 12, R.ALU),
    decal([7.42, 0, 0], 0.46, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
    both(slab([[0.8, 0.6], [-3.4, 4.5], [-4.6, 4.5], [-2.8, 0.6]], 0.14, R.ALU)),
    both(slab([[-4.6, 0.5], [-6.6, 2.3], [-7.4, 2.3], [-6.8, 0.5]], 0.1, R.ALU, { at: -0.1 })),
    slab([[-3.8, 0.6], [-6.4, 3.0], [-7.4, 3.0], [-6.9, 0.6]], 0.12, R.ALU, { plane: 'xy' }),
    redstar(-6.0, 2.0, 0.07, 0.34, 'xy', 1), redstar(-6.0, 2.0, -0.07, 0.34, 'xy', -1),
  );
}
// AGM-28 Hound Dog: canards, a delta, and its engine hung underneath.
function houndShape() {
  return merge(
    lathe([[6.6, 0, R.DARK], [5.4, 0.2], [3.0, 0.38], [-4.8, 0.42], [-6.4, 0.2], [-6.6, 0]], 12, R.WHITE),
    both(slab([[4.0, 0.3], [3.0, 1.0], [2.5, 1.0], [2.6, 0.3]], 0.06, R.WHITE)),
    both(slab([[-0.6, 0.38], [-4.2, 1.86], [-4.9, 1.86], [-5.0, 0.38]], 0.1, R.WHITE)),
    slab([[-3.0, 0.4], [-4.8, 1.9], [-5.7, 1.9], [-5.4, 0.4]], 0.09, R.WHITE, { plane: 'xy' }),
    lathe([[-1.0, 0.27, R.DARK], [-1.1, 0.38], [-5.4, 0.36, R.DARK], [-6.6, 0.24], [-6.6, 0]], 9, R.ALU, { at: [0, -0.74, 0] }),
    box([-3.2, -0.45, 0], [1.6, 0.34, 0.12], R.WHITE),
  );
}
const cruiseModel = (name, shape, exhaust) => () => model([part('body', shape())], { name, groups: 'auto', exhaust, skin: 'metal', inner: [] });

// ---------------------------------------------------------------- oddities

// A bomb that is an egg. Or an egg that is a bomb.
function egg() {
  const half = (profile) => lathe(profile, 14, R.WHITE);
  return model([
    part('shellF', half([[1.5, 0], [1.36, 0.45], [0.95, 0.8], [0.35, 0.99], [0.1, 1.02]])),
    part('shellA', half([[0.1, 1.02], [-0.45, 0.97], [-1.0, 0.72], [-1.3, 0.4], [-1.38, 0]])),
    part('fins', fins([[-0.8, 0.7], [-1.6, 1.45], [-1.95, 1.45], [-1.55, 0.3]], 0.07, R.RED)),
  ], {
    name: 'EGG', groups: 'auto', exhaust: [[-1.6, 0, 0]],
    inner: [part('yolk', lathe([[0.6, 0], [0.4, 0.45], [0, 0.62], [-0.4, 0.45], [-0.6, 0]], 12, R.AMBER))],
  });
}

// The visitors. A lathe, lights round the rim, and someone inside with a cup.
function saucerParts(hull = R.PINK) {
  const rim = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    rim.push(box([Math.cos(a) * 9.6, 0.05, Math.sin(a) * 9.6], [0.9, 0.7, 0.9], k % 2 ? R.AMBER : R.WHITE, { glow: true }));
  }
  return [
    part('disc', lathe([[-1.9, 2.6], [-1.2, 6], [-0.35, 9.6], [0.35, 9.6], [1.1, 6.4], [1.6, 3.4]], 16, hull, { axis: 'y' }), rim),
    part('belly', lathe([[-3.4, 0], [-2.9, 1.8, R.FIRE], [-1.9, 2.6, R.DARK]], 16, R.DARK, { axis: 'y' })),
    part('dome', lathe([[1.6, 3.4], [3, 3], [4.2, 1.9], [4.8, 0]], 12, R.GLASS, { axis: 'y' })),
  ];
}
const alienInside = () => [
  part('pilot',
    lathe([[1.4, 0], [1.6, 1.2], [2.4, 0.7], [2.7, 0]], 8, R.OLIVE, { axis: 'y' }),
    tone(lathe([[2.5, 0], [3, 1.2], [3.9, 1.0], [4.3, 0]], 9, R.OLIVE, { axis: 'y' }), 1.5),
    box([0.95, 3.3, -0.5], [0.3, 0.5, 0.55], R.DARK), box([0.95, 3.3, 0.5], [0.3, 0.5, 0.55], R.DARK)),
  part('orb', lathe([[-2.2, 0], [-1.6, 1.3], [-0.2, 1.6], [0.8, 0.9], [1.1, 0]], 10, R.FIRE, { axis: 'y' })),
  part('cup', lathe([[0.2, 0.55], [1.6, 0.7]], 8, R.WHITE, { at: [-3.4, 0, 2.4], axis: 'y' }), box([-3.4, 1, 3.3], [0.2, 0.8, 0.6], R.WHITE)),
];
const saucerModel = (name, parts) => model(parts, { name, groups: 'auto', inner: alienInside(), chutes: 1, spins: true });
const leg = (x, z) => merge(box([x, -2.9, z], [0.4, 2.8, 0.4], R.ALU), box([x, -4.4, z], [1.6, 0.4, 1.6], R.DARK));
const saucer = () => saucerModel('VISITOR', [...saucerParts(), part('legs', leg(-4.5, -4.5), leg(4.5, -4.5), leg(0, 6))]);
function hopper() {
  const spring = (x, z) => merge([0, 1, 2, 3].map((k) => box([x + (k % 2 ? 0.7 : -0.7), -2.8 - k * 0.8, z], [1.8, 0.28, 0.4], k % 2 ? R.ALU : R.AMBER)), box([x, -6.2, z], [1.8, 0.4, 1.8], R.DARK));
  return saucerModel('HOPPER', [...saucerParts(R.OLIVE), part('legs', spring(-4, -4), spring(4, -4), spring(0, 5))]);
}
function abductor() {
  const claw = (a) => spin(merge(box([0, -5, 0], [0.5, 4, 0.5], R.ALU), box([1.0, -7.2, 0], [2.4, 0.5, 0.5], R.ALU)), a);
  return saucerModel('ABDUCTOR', [...saucerParts(), part('legs', warp(merge(claw(0.5), claw(-0.5)), ([x, y, z]) => [x, y, z]))]);
}
// A saucer dressed as an airliner. The disguise comes off first.
function impostor() {
  const windows = merge([0, 1, 2, 3, 4, 5].map((k) => both(box([5 - k * 2, 6.1, 1.86], [0.9, 0.8, 0.08], R.GLASS))));
  return saucerModel('IMPOSTOR', [
    ...saucerParts(),
    part('disguise',
      lathe([[11, 0], [9.5, 1.3], [6, 1.9], [-7, 1.8], [-11, 0.6], [-11.4, 0]], 12, R.WHITE, { at: [0, 6, 0] }),
      windows,
      both(slab([[2.5, 1.6], [-1.0, 12], [-3.2, 12], [-2.5, 1.6]], 0.3, R.WHITE, { at: 5.4 })),
      slab([[-7, 7.2], [-10.4, 11], [-12, 11], [-11, 6.4]], 0.3, R.RED, { plane: 'xy' }),
      box([-1, 5.2, 0], [1.0, 3.0, 1.0], R.ALU)),
  ]);
}

// A goose. State geese run large.
function goose() {
  const lean = (m, k) => warp(m, ([x, y, z]) => [x + y * k, y, z]);
  const wing = dihedral(slab([[0.5, 0.35], [-0.2, 1.8], [-0.9, 1.9], [-0.7, 0.35]], 0.07, R.SOIL, { at: 0.15 }), 24, 0.35);
  return model([
    part('body', lathe([[1.0, 0], [0.75, 0.32], [0.1, 0.48], [-0.6, 0.36], [-1.0, 0.16], [-1.3, 0]], 10, R.SOIL),
      lathe([[-0.7, 0.3], [-1.25, 0.16]], 8, R.WHITE)),
    part('neck', move(lean(lathe([[0.1, 0.16], [1.0, 0.13]], 7, R.DARK, { axis: 'y' }), 0.7), [0.7, 0, 0])),
    part('head', lathe([[1.25, 0], [1.4, 0.2], [1.7, 0.2], [2.0, 0]], 8, R.DARK, { at: [0, 1.15, 0] }),
      box([1.62, 1.08, 0.17], [0.36, 0.14, 0.04], R.WHITE), box([1.62, 1.08, -0.17], [0.36, 0.14, 0.04], R.WHITE),
      lathe([[1.95, 0.1], [2.35, 0]], 6, R.AMBER, { at: [0, 1.12, 0] })),
    part('wingR', wing),
    part('wingL', mirrorZ(wing)),
  ].map((p) => ({ ...p })), { name: 'GOOSE', groups: 'auto' });
}

// ---------------------------------------------------------------- boss escorts

// A small swept fighter, painted red so that nobody misses it.
function escort(mark, name) {
  const wing = slab([[1.4, 0.6], [-2.6, 4.8], [-3.6, 4.8], [-2.0, 0.6]], 0.14, R.RED, { at: -0.1 });
  return () => model([
    part('body',
      lathe([[5.4, 0.45, R.DARK], [5.2, 0.68], [1.0, 0.82], [-4.0, 0.66, R.DARK], [-5.2, 0.45], [-5.2, 0]], 12, R.RED),
      decal([5.42, 0, 0], 0.5, R.DARK, { plane: 'yz', points: 0, extra: { lift: false, plain: true } }),
      lathe([[3.4, 0], [2.4, 0.42], [1.2, 0.42], [0.2, 0]], 8, R.GLASS, { at: [0, 0.75, 0], smooth: false })),
    part('wingR', wing, mark(-2.2, 0.0, 3.0, 0.45)),
    part('wingL', mirrorZ(wing), mark(-2.2, 0.0, -3.0, 0.45)),
    part('fin', slab([[-2.0, 0.6], [-4.8, 3.4], [-6.0, 3.4], [-5.0, 0.5]], 0.15, R.RED, { plane: 'xy' }),
      both(slab([[-3.8, 0.1], [-5.4, 1.9], [-6.2, 1.9], [-5.4, 0.1]], 0.08, R.RED, { at: 2.6 }))),
  ], { name, groups: 'auto', chutes: 1, exhaust: [[-5.3, 0, 0]] });
}

const wheel = (x, y, z, r, w) => merge(
  lathe([[-w / 2, 0], [-w / 2, r], [w / 2, r], [w / 2, 0]], 14, R.DARK, { at: [x, y, z], axis: 'z', smooth: false }),
  lathe([[-w / 2 - 0.04, 0], [-w / 2 - 0.04, r * 0.45], [w / 2 + 0.04, r * 0.45], [w / 2 + 0.04, 0]], 10, R.AMBER, { at: [x, y, z], axis: 'z', smooth: false }),
);
const jetUnder = (x, y, z) => lathe([[1.2, 0.3, R.DARK], [1.1, 0.5], [-1.0, 0.55, R.DARK], [-1.4, 0]], 8, R.ALU, { at: [x, y, z], axis: 'x' });

// A collective-farm tractor, somehow keeping up.
function tractor() {
  return model([
    part('engine', box([1.4, 0.5, 0], [2.4, 1.2, 1.3], R.RED), box([2.65, 0.5, 0], [0.1, 1.0, 1.1], R.DARK),
      box([1.9, 1.7, 0.3], [0.25, 1.4, 0.25], R.DARK)),
    part('cab', box([-0.9, 0.9, 0], [2.2, 2.0, 1.7], R.RED), box([-0.9, 1.35, 0], [2.3, 0.8, 1.5], R.GLASS), box([-0.9, 2.05, 0], [2.6, 0.25, 2.0], R.DARK),
      redstar(-0.9, 0.3, 0.87, 0.5, 'xy', 1), redstar(-0.9, 0.3, -0.87, 0.5, 'xy', -1)),
    part('wheelR', wheel(-1.1, -0.1, 1.15, 1.45, 0.5), wheel(2.2, -0.65, 0.95, 0.8, 0.35)),
    part('wheelL', wheel(-1.1, -0.1, -1.15, 1.45, 0.5), wheel(2.2, -0.65, -0.95, 0.8, 0.35)),
    part('thrusters', jetUnder(0.6, -1.4, 0)),
  ], { name: 'TRACTOR', groups: 'auto', exhaust: [[-0.9, -1.4, 0]], chutes: 1, skin: 'metal' });
}

// A station wagon with wood on the sides.
function wagon() {
  return model([
    part('hood', box([2.3, 0.1, 0], [1.8, 0.7, 2.0], R.GLASS), box([3.25, 0.05, 0], [0.15, 0.5, 1.9], R.ALU),
      box([3.3, 0.1, 0.7], [0.1, 0.3, 0.3], R.AMBER, { glow: true }), box([3.3, 0.1, -0.7], [0.1, 0.3, 0.3], R.AMBER, { glow: true })),
    part('cabin', box([-0.9, 0.1, 0], [4.6, 0.75, 2.0], R.GLASS), box([-0.9, 0.85, 0], [4.0, 0.75, 1.9], R.GLASS), box([-1.0, 1.32, 0], [4.3, 0.22, 2.0], R.WHITE),
      both(box([-0.9, 0.12, 1.02], [3.8, 0.5, 0.05], R.SOIL)), box([-2.95, 0.15, 0], [0.1, 0.5, 1.7], R.SOIL)),
    part('wheelR', wheel(2.2, -0.45, 1.0, 0.55, 0.3), wheel(-2.2, -0.45, 1.0, 0.55, 0.3)),
    part('wheelL', wheel(2.2, -0.45, -1.0, 0.55, 0.3), wheel(-2.2, -0.45, -1.0, 0.55, 0.3)),
    part('thrusters', jetUnder(-0.4, -0.95, 0)),
  ], { name: 'WAGON', groups: 'auto', exhaust: [[-1.9, -0.95, 0]], chutes: 2 });
}

// One of the mother ship's little guards.
function orbGuard() {
  return model([
    part('core', lathe([[-1.8, 0], [-1.4, 1.2], [0, 1.8], [1.4, 1.2], [1.8, 0]], 12, R.PINK, { axis: 'y' })),
    part('ring', lathe([[-0.15, 2.7], [0.15, 3.1], [0.4, 2.7]], 18, R.WHITE, { axis: 'y' })),
  ], { name: 'GUARD', groups: 'auto', spins: true });
}

// A shopping cart with intentions.
function cart() {
  const bar = (x, y, z, sx, sy, sz) => box([x, y, z], [sx, sy, sz], R.ALU);
  const side = (z) => merge(
    bar(0, 1.5, z, 3.2, 0.12, 0.12), bar(0.1, 0.0, z, 2.6, 0.12, 0.12),
    [-1.4, -0.7, 0, 0.7, 1.35].map((x) => bar(x, 0.75, z, 0.1, 1.5, 0.1)),
  );
  return model([
    part('basket', side(1.0), side(-1.0), [0, 0.75, 1.5].map((y) => bar(1.55, y, 0, 0.1, 0.1, 2.1)), bar(-1.55, 1.5, 0, 0.1, 0.1, 2.1),
      box([0.1, 0, 0], [2.6, 0.08, 1.9], R.DARK)),
    part('handle', bar(-2.0, 1.75, 0, 0.18, 0.18, 2.3), bar(-1.8, 1.62, 1.0, 0.5, 0.1, 0.1), bar(-1.8, 1.62, -1.0, 0.5, 0.1, 0.1), box([-2.0, 1.75, 0], [0.24, 0.24, 1.2], R.RED)),
    part('goods', box([0.4, 0.55, 0.2], [0.9, 1.1, 0.7], R.RED), box([-0.6, 0.4, -0.3], [0.8, 0.8, 0.8], R.AMBER), box([0.2, 0.35, -0.55], [0.6, 0.7, 0.4], R.OLIVE)),
    part('wheelR', wheel(1.1, -0.55, 0.9, 0.35, 0.2), wheel(-1.2, -0.55, 0.9, 0.35, 0.2)),
    part('wheelL', wheel(1.1, -0.55, -0.9, 0.35, 0.2), wheel(-1.2, -0.55, -0.9, 0.35, 0.2)),
  ], { name: 'CART', groups: 'auto' });
}

// One of the Spinner's four friends.
function spinlet() {
  return model([
    part('disc', lathe([[-0.8, 0.6], [-0.3, 3.0], [0.3, 3.0], [0.8, 1.2]], 14, R.PINK, { axis: 'y' })),
    part('spike', lathe([[-2.6, 0], [-0.8, 0.6]], 8, R.AMBER, { axis: 'y' })),
    part('knob', lathe([[0.8, 0.5], [1.8, 0.35], [2.0, 0.6], [2.5, 0]], 9, R.GLASS, { axis: 'y' })),
  ], { name: 'GUARD', groups: 'auto', spins: true });
}

// ---------------------------------------------------------------- extras

// A parachute and whoever is under it.
function chute() {
  const canopy = lathe([[0, 3], [1.1, 2.6], [1.9, 1.5], [2.2, 0]], 10, R.WHITE, { axis: 'y', stripes: R.RED });
  const lines = [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]].map(([x, z]) => box([x * 0.5, -1.7, z * 0.5], [0.1, 3.5, 0.1], R.SMOKE));
  return model([part('body', canopy, lines, box([0, -4, 0], [0.8, 1.3, 0.6], R.OLIVE), box([0, -3, 0], [0.7, 0.7, 0.7], R.WHITE))], { name: 'PARACHUTE' });
}

// The argument-ender. Very fat, with a parachute so the bomber can leave.
function bigBomb(name, body, mark) {
  return () => model([
    part('body',
      lathe([[4.0, 0], [3.7, 0.55], [2.9, 0.95], [1.4, 1.1], [-1.8, 1.05], [-3.0, 0.7], [-4.0, 0.45]], 16, body),
      lathe([[0.9, 1.13], [0.3, 1.13]], 16, R.RED),
      fins([[-2.6, 0.7], [-3.6, 1.55], [-4.4, 1.55], [-4.3, 0.4]], 0.1, body),
      mark(-0.8, 0, 1.12, 0.55, 'xy', 1), mark(-0.8, 0, -1.12, 0.55, 'xy', -1)),
    part('drogue', move(spin(lathe([[-10.5, 0], [-9.6, 2.2], [-8.0, 3.2]], 14, R.WHITE, { stripes: R.AMBER }), 0), [0, 0, 0]),
      [0, 1, 2, 3].map((k) => spin(box([-6.1, 1.5, 0], [4.4, 0.06, 0.06], R.SMOKE), (k * Math.PI) / 2))),
  ], { name, groups: 'auto' });
}

export const TARGETS = {
  tu95: () => tu95(), tu95k: () => tu95(true), tu22, yak,
  b52: () => b52(), b52h: () => b52(true), b58, u2,
  as3: cruiseModel('FAST MISSILE', cruiseShape, [[-7.3, 0, 0]]),
  hounddog: cruiseModel('FAST MISSILE', houndShape, [[-6.7, -0.74, 0]]),
  egg, saucer, hopper, abductor, impostor, goose,
  escortSu: escort((x, y, z, r) => redstar(x, y, z, r), 'ESCORT'),
  escortUs: escort((x, y, z, r) => usaf(x, y, z, r), 'ESCORT'),
  tractor, wagon, orb: orbGuard, cart, spinlet, chute,
  tsar: bigBomb('THE TSAR BOMBA', R.WHITE, (x, y, z, r, p, s) => redstar(x, y, z, r, p, s)),
  doomsday: bigBomb('THE DOOMSDAY CHARGE', R.OLIVE, (x, y, z, r, p, s) => usaf(x, y, z, r, p, s)),
};
export { man, bombShape, tank, samovar, percolator, wheel, jetUnder };
