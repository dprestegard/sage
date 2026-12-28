// The last things to be shot each night. Each is named parts (so it can be
// taken apart), things inside (for the X-ray) and a `report`: which part, what
// the form calls it, and what has become of it.

import {
  R, lathe, slab, box, decal, paint, merge, both, mirrorZ, move, scale, spin, around,
  dihedral, warp, part, model, tone,
} from '../mesh.js';
import { usaf, redstar } from './parts.js';
import { TARGETS, man, samovar, percolator, jetUnder } from './targets.js';

const nozzle = (x, y, z, k = 1) => lathe([[-2.4 * k, 2.2 * k, R.DARK], [0, 1.2 * k], [2.0 * k, 1.5 * k]], 9, R.DARK, { at: [x, y, z], axis: 'y' });
const rock = (w, d, y = 0) => merge(
  lathe([[y - 10, 3], [y - 7, w * 0.3], [y - 5, w * 0.37], [y - 3, w * 0.56], [y - 0.6, w * 0.66], [y - 0.5, 0]], 11, R.SOIL, { axis: 'y', squash: d / w, jitter: 0.14 }),
  box([0, y - 0.2, 0], [w * 1.02, 0.8, d], R.SMOKE),
);
const person = (x, y, z, k = 1) => man(x, y, z, k);

// ---------------------------------------------------------------- the Kremlin

function onionDome(x, y, z, k, a, b) {
  const profile = [[0, 0.95], [0.5, 1.45], [1.3, 1.65], [2.2, 1.35], [3, 0.75], [3.7, 0.28], [4.3, 0]].map(([s, r]) => [s * k, r * k]);
  return merge(
    lathe([[-2.6 * k, 1.0 * k], [0, 0.95 * k]], 10, R.WHITE, { at: [x, y, z], axis: 'y' }),
    lathe(profile, 12, a, { at: [x, y, z], axis: 'y', stripes: b }),
    box([x, y + 5 * k, z], [0.18, 1.8 * k, 0.18], R.AMBER),
    decal([x, y + 6.3 * k, z + 0.1], 0.75 * k, R.AMBER, { plane: 'xy' }),
  );
}
const tower = (x, z) => merge(
  box([x, 4, z], [4.2, 8, 4.2], R.RED), box([x, 8.3, z], [5, 0.7, 5], R.WHITE),
  lathe([[8.6, 2.9], [11, 1.4], [15, 0]], 6, R.OLIVE, { at: [x, 0, z], axis: 'y', smooth: false }),
  box([x, 15.8, z], [0.2, 1.8, 0.2], R.AMBER), decal([x, 17.2, z + 0.1], 1, R.RED, { plane: 'xy' }),
  box([x, 5, z + 2.12], [1, 1.8, 0.05], R.DARK), box([x, 5, z - 2.12], [1, 1.8, 0.05], R.DARK),
  box([x + 2.12, 5, z], [0.05, 1.8, 1], R.DARK), box([x - 2.12, 5, z], [0.05, 1.8, 1], R.DARK),
);
function wall(x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const n = Math.round(Math.hypot(dx, dz) / 2.2);
  const thin = Math.abs(dx) > Math.abs(dz);
  const bits = [box([(x0 + x1) / 2, 1.8, (z0 + z1) / 2], [Math.abs(dx) || 1.4, 3.6, Math.abs(dz) || 1.4], R.RED)];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    bits.push(box([x0 + dx * u, 4.2, z0 + dz * u], [thin ? 1.1 : 1.4, 1.2, thin ? 1.4 : 1.1], R.RED));
  }
  return merge(bits);
}

function kremlin() {
  const spots = [[-9, -5], [9, -5], [-9, 5], [9, 5], [0, 0]];
  return model([
    part('rock', rock(31, 23)),
    part('wallN', wall(-13, -11, 13, -11)), part('wallS', wall(-13, 11, 13, 11)),
    part('wallW', wall(-15, -9, -15, 9)), part('wallE', wall(15, -9, 15, 9)),
    part('towerNW', tower(-15, -11)), part('towerNE', tower(15, -11)),
    part('towerSW', tower(-15, 11)), part('towerSE', tower(15, 11)),
    part('hall', box([0, 4.4, -2], [16, 8, 7], R.WHITE), box([0, 9, -2], [17, 1.2, 8], R.OLIVE),
      [-6, -3, 0, 3, 6].map((x) => box([x, 4.6, 1.56], [1.2, 3, 0.1], R.GLASS))),
    part('domeA', onionDome(0, 17, -2, 2.1, R.AMBER)),
    part('domeB', onionDome(-7.5, 12.6, 3.5, 1.3, R.OLIVE, R.WHITE)),
    part('domeC', onionDome(7.5, 12.6, 3.5, 1.3, R.GLASS, R.WHITE)),
    part('domeD', onionDome(0, 10.5, 5.5, 1.1, R.RED, R.WHITE)),
    part('thrusters', spots.map(([x, z]) => nozzle(x, -11, z))),
  ], {
    name: 'THE FLYING KREMLIN', skin: 'brick', groups: 'auto',
    exhaust: spots.map(([x, z]) => [x, -13.6, z]), down: true,
    inner: [
      part('committee', [-5, -2, 1, 4].map((x) => merge(
        lathe([[2, 0], [2.3, 1], [4, 0.8], [4.6, 0]], 7, R.DARK, { at: [x, 0, -2], axis: 'y' }),
        lathe([[4.6, 0], [5, 0.7], [5.7, 0.55], [6, 0]], 7, R.WHITE, { at: [x, 0, -2], axis: 'y' }))),
        box([-0.5, 2.6, 0], [13, 0.5, 2], R.RED)),
      part('fuel', [-6, 0, 6].map((x) => lathe([[-7, 0], [-6.6, 2], [-3, 2], [-2.6, 0]], 9, R.AMBER, { at: [x, 0, 0], axis: 'y' }))),
    ],
    report: [['domeC', 'ONION DOME 3', 'DEPARTED'], ['towerSE', 'EAST TOWER', 'SEEKING ASYLUM'], ['hall', 'GIFT SHOP', 'CLOSED'],
      ['committee', 'COMMITTEE', 'ADJOURNED'], ['fuel', 'FUEL SUPPLY', 'NATIONALIZED'], ['thrusters', 'THRUSTERS', 'ON STRIKE']],
  });
}

// ---------------------------------------------------------------- the Pentagon

function pentagon() {
  const corner = (r, k) => {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const wedge = (k) => {
    const o0 = corner(18, k), o1 = corner(18, k + 1), i0 = corner(9, k), i1 = corner(9, k + 1);
    const slabbed = [o0, o1, i1, i0];
    const mid = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    const windows = [0.14, 0.32, 0.5, 0.68, 0.86].flatMap((u) => {
      const [x, z] = mid(o0, o1, u);
      const out = [x * 0.012, z * 0.012];
      return [2.2, 4.6].map((y) => box([x + out[0], y, z + out[1]], [1.1, 1.3, 1.1], R.GLASS));
    });
    return merge(
      slab(slabbed, 6.4, R.WHITE, { at: 3.2 }),
      slab([o0, o1, mid(o1, i1, 0.3), mid(o0, i0, 0.3)], 0.6, R.DARK, { at: 6.8 }),
      slab([mid(o0, i0, 0.62), mid(o1, i1, 0.62), i1, i0], 0.6, R.DARK, { at: 6.8 }),
      windows,
    );
  };
  const spots = [0, 1, 2, 3, 4].map((k) => corner(13, k + 0.5));
  return model([
    part('rock', rock(33, 33)),
    [0, 1, 2, 3, 4].map((k) => part('side' + (k + 1), wedge(k))),
    part('court', lathe([[0.3, 0], [0.3, 7], [0.8, 7]], 5, R.FIELD, { axis: 'y', smooth: false }),
      box([0, 1.6, 0], [2.4, 2.2, 2.4], R.RED), lathe([[2.7, 2], [4.0, 0]], 5, R.WHITE, { axis: 'y', smooth: false })),
    part('flag', box([0, 9.5, 0], [0.3, 13, 0.3], R.ALU),
      box([3.1, 14.4, 0], [5.8, 3.2, 0.12], R.RED), [-0.9, 0, 0.9].map((y) => paint([[0.2, 14.4 + y - 0.22, 0.09], [6, 14.4 + y - 0.22, 0.09], [6, 14.4 + y + 0.22, 0.09], [0.2, 14.4 + y + 0.22, 0.09]], R.WHITE)),
      box([1.4, 15.25, 0], [2.3, 1.6, 0.2], R.SKY), decal([1.4, 15.25, 0.13], 0.6, R.WHITE, { plane: 'xy' })),
    part('thrusters', spots.map(([x, z]) => nozzle(x, -11, z))),
  ].flat(), {
    name: 'THE FLYING PENTAGON', skin: 'stone', groups: 'auto',
    exhaust: spots.map(([x, z]) => [x, -13.6, z]), down: true,
    inner: [
      part('brass', [[-10, -3], [-10, 3], [10, 2], [2, 12], [-2, -11]].map(([x, z]) => person(x, 3, z, 1.5))),
      part('forms', [[8, -8], [11, -5], [6, -11]].map(([x, z]) => box([x, 2.4, z], [2.4, 3.8, 2.4], R.ALU))),
      part('coffee', percolator(0, 2.5, 13)),
      part('fuel', [-7, 7].map((x) => lathe([[-7, 0], [-6.6, 2], [-3, 2], [-2.6, 0]], 9, R.AMBER, { at: [x, 0, 0], axis: 'y' }))),
    ],
    report: [['side1', 'SIDE ONE', 'REASSIGNED'], ['forms', 'PAPERWORK', 'IN TRIPLICATE'], ['coffee', 'COFFEE MACHINE', 'THE REAL LOSS'],
      ['brass', 'GENERALS', 'BLAMING NAVY'], ['side4', 'SIDES LEFT: 4', 'REBRAND PENDING'], ['flag', 'FLAG', 'STILL FLYING']],
  });
}

// ---------------------------------------------------------------- the apartment block

function apartment() {
  const floor = (i) => {
    const y = 1.6 + i * 3.1;
    const bits = [box([0, y, 0], [20, 3.0, 9], i % 2 ? R.SMOKE : R.WHITE)];
    for (let k = 0; k < 8; k++) {
      const x = -8.4 + k * 2.4;
      const lit = (k * 7 + i * 3) % 5 === 0;
      bits.push(box([x, y + 0.2, 4.55], [1.3, 1.5, 0.08], lit ? R.AMBER : R.GLASS), box([x, y + 0.2, -4.55], [1.3, 1.5, 0.08], R.GLASS));
      if ((k + i) % 4 === 1) bits.push(box([x, y - 0.8, 5.0], [1.7, 0.2, 0.9], R.ALU), box([x + 0.3, y - 0.4, 5.3], [0.7, 0.6, 0.08], R.RED));
    }
    bits.push(box([10.05, y, 0], [0.08, 1.4, 2], R.DARK));
    return merge(bits);
  };
  const spots = [[-7, -2], [0, 2], [7, -2]];
  return model([
    part('rock', rock(24, 13)),
    part('floors13', floor(0), floor(1), floor(2)),
    part('floors46', floor(3), floor(4), floor(5)),
    part('floors79', floor(6), floor(7), floor(8)),
    part('roof', box([0, 29.6, 0], [21, 0.9, 10], R.DARK), box([-6, 30.8, 0], [3, 1.6, 2.6], R.ALU),
      box([5, 33, 0], [0.22, 6, 0.22], R.ALU), box([6.9, 34.8, 0], [3.6, 2.2, 0.12], R.RED), redstar(6.2, 34.9, 0.09, 0.6, 'xy', 1),
      [1, 2.5].map((x) => box([x, 31.4, 0], [0.12, 2.8, 0.12], R.DARK))),
    part('tubes', box([-11, 15, 2], [0.7, 26, 0.7], R.OLIVE), box([-11, 15, -2], [0.7, 26, 0.7], R.OLIVE)),
    part('thrusters', spots.map(([x, z]) => nozzle(x, -11, z))),
  ], {
    name: "THE WORKERS' PARADISE", groups: 'auto', exhaust: spots.map(([x, z]) => [x, -13.6, z]), down: true,
    inner: [
      part('residents', [[-7, 2], [-3, 8], [2, 2], [6, 14], [-5, 20], [3, 23], [7, 26]].map(([x, y]) => person(x, y, 0, 1.3))),
      part('lift', box([9, 14, -2], [1.6, 26, 0.3], R.DARK), box([9, 2, -2], [2, 2.4, 2], R.ALU)),
      part('samovar', samovar(0, 17, 0)),
      part('bath', [8, 20].map((y) => box([-1, y, 1], [4, 1.4, 2], R.WHITE))),
    ],
    report: [['floors79', 'PENTHOUSE', 'THERE WAS NONE'], ['lift', 'ELEVATOR', 'NEVER EXISTED'], ['samovar', 'SAMOVAR', 'ALL TEA LOST'],
      ['residents', 'TENANTS', 'WAITLISTED'], ['bath', 'HOT WATER', 'STILL OFF'], ['thrusters', 'BOILER ROOM', 'EVICTED']],
  });
}

// ---------------------------------------------------------------- the suburban house

function house() {
  const gable = (x0, x1, y, h, d, ramp) => {
    const roof = [1, -1].map((s) => {
      const m = slab([[x0, 0], [x1, 0], [x1, d], [x0, d]], 0.45, ramp);
      return warp(m, ([x, yy, z]) => [x, y + h * (1 - z / d) + yy, z * s]);
    });
    const ends = [x0 + 0.4, x1 - 0.4].map((x) => paint([[x, y, -d + 0.5], [x, y + h - 0.2, 0], [x, y, d - 0.5]], R.WHITE, { lift: false }));
    return merge(roof, ends);
  };
  const window4 = (x, y, z) => merge(box([x, y, z], [2.2, 2.2, 0.12], R.GLASS), box([x, y, z], [0.16, 2.3, 0.18], R.WHITE), box([x, y, z], [2.3, 0.16, 0.18], R.WHITE));
  const fence = merge([-13, -11, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 11, 13].map((x) => box([x, 1.0, 9.6], [0.5, 2.0, 0.2], R.WHITE)), box([0, 1.2, 9.5], [27, 0.3, 0.1], R.WHITE));
  const spots = [[-8, -3], [0, 3], [8, -3]];
  return model([
    part('lawn', rock(29, 21), box([0, 0.3, 0], [28.6, 0.4, 19.6], R.FIELD)),
    part('walls', box([-4, 4.5, 0], [13, 8, 11], R.RED), [-7.5, -0.5].map((x) => window4(x, 5.4, 5.56)), [-7.5, -0.5].map((x) => window4(x, 5.4, -5.56)),
      box([-4, 2.4, 5.56], [2, 3.8, 0.15], R.WHITE), box([-3.4, 2.4, 5.66], [0.3, 0.3, 0.1], R.AMBER)),
    part('roof', gable(-11, 3, 8.5, 5, 6.6, R.DARK)),
    part('chimney', box([-8, 13, -2], [1.8, 5, 1.8], R.RED), box([-8, 15.7, -2], [2.2, 0.5, 2.2], R.WHITE)),
    part('antenna', box([0, 15.4, 0], [0.18, 4.4, 0.18], R.ALU), [16, 17, 17.6].map((y, i) => box([0, y, 0], [3.4 - i, 0.14, 0.14], R.ALU))),
    part('garage', box([8, 3, 0], [10, 5, 10], R.WHITE), gable(2.6, 13.4, 5.6, 2.4, 5.8, R.DARK),
      [5.6, 10.4].map((x) => box([x, 2.5, 5.08], [3.9, 3.8, 0.14], R.ALU)), [1.6, 2.6, 3.6].map((y) => [5.6, 10.4].map((x) => box([x, y, 5.18], [3.9, 0.12, 0.06], R.DARK))).flat()),
    part('fence', fence),
    part('thrusters', spots.map(([x, z]) => nozzle(x, -11, z))),
  ], {
    name: 'THE AMERICAN DREAM', groups: 'auto', exhaust: spots.map(([x, z]) => [x, -13.6, z]), down: true,
    inner: [
      part('dad', person(-7, 3.2, 0, 1.6), box([-7, 1.4, 0], [2.6, 1.4, 2.6], R.OLIVE)),
      part('tv', box([-2, 2.6, 0], [2, 2.4, 2.4], R.SOIL), box([-3.05, 2.8, 0], [0.1, 1.6, 1.8], R.GLASS, { glow: true })),
      part('fridge', box([0.5, 3.6, -3], [2, 5.6, 2.2], R.WHITE), box([-0.55, 4, -3], [0.1, 1.8, 0.2], R.ALU)),
      part('wagons', [5.6, 10.4].map((x) => merge(box([x, 1.8, 0], [3, 1.4, 6], R.GLASS), box([x, 3.0, -0.5], [2.8, 1.0, 4], R.GLASS)))),
    ],
    report: [['antenna', 'TV ANTENNA', 'NO SIGNAL'], ['tv', 'TELEVISION', 'MISSED THE GAME'], ['fridge', 'ICEBOX', 'LIBERATED'],
      ['wagons', 'TWO CARS', 'NOW NO CARS'], ['dad', 'DAD', 'STILL ASLEEP'], ['fence', 'PICKET FENCE', 'PROPERTY IS THEFT']],
  });
}

// ---------------------------------------------------------------- the big bombers

// An existing bomber, scaled up and fattened, with something extra aboard.
function giant(base, k, fat, name, extra, inner, report) {
  const grow = (p) => part(p.name, scale(p.mesh, k, k * fat, k * (p.name === 'nose' || p.name === 'aft' ? fat : 1)));
  const src = TARGETS[base]();
  return model([...src.parts.map(grow), ...extra], {
    name, skin: src.skin, groups: 'auto', chutes: 7,
    exhaust: src.exhaust.map((p) => [p[0] * k, p[1] * k * fat, p[2] * k]),
    inner: [...src.inner.map(grow), ...inner], report,
  });
}

function bigboris() {
  const barn = merge(
    box([-2, 5.6, 0], [15, 4.2, 6.6], R.RED),
    slab([[-9.5, 0], [5.5, 0], [5.5, 3.6], [-9.5, 3.6]], 0.3, R.DARK, { at: 8.4 }),
    slab([[-9.5, -3.6], [5.5, -3.6], [5.5, 0], [-9.5, 0]], 0.3, R.DARK, { at: 8.4 }),
    box([-2, 9.0, 0], [15, 0.8, 3.4], R.DARK),
    [-6, -2, 2].map((x) => box([x, 6, 3.34], [1.6, 2, 0.1], R.WHITE)),
    [-6, -2, 2].map((x) => box([x, 6, -3.34], [1.6, 2, 0.1], R.WHITE)),
  );
  return giant('tu95', 1.45, 1.35, 'BIG BORIS', [part('barn', barn)],
    [part('cow', box([-2, 5.2, 0], [3.4, 1.8, 1.6], R.WHITE), box([0.3, 6.2, 0], [1.4, 1.2, 1.1], R.WHITE), box([-2.4, 5.6, 0], [1.2, 1.2, 1.7], R.DARK))],
    [['barn', 'THE BARN', 'DOOR LEFT OPEN'], ['cow', 'COW', 'DEFECTED'], ['eng1', 'ENGINE 1', 'RESIGNED'],
      ['bombs', 'BOMBS', 'CONFISCATED'], ['samovar', 'SAMOVAR', 'ALL TEA LOST'], ['fin', 'TAIL', 'DETACHED, FRIENDLY']]);
}

function fatsam() {
  const pool = merge(
    box([-3, 3.9, 0], [17, 1.4, 8.4], R.WHITE),
    box([-3, 4.66, 0], [15, 0.2, 6.4], R.GLASS, { glow: true }),
    box([6.2, 5.5, 1.6], [4.6, 0.3, 1.3], R.AMBER), box([5.2, 5.0, 1.6], [0.4, 1.0, 0.4], R.ALU),
    [-10, -8.8].map((x) => box([x, 5.6, 3.6], [0.2, 2.2, 0.2], R.ALU)),
    lathe([[4.7, 0.4], [4.9, 1.7], [5.3, 1.7], [5.5, 0.4]], 14, R.RED, { at: [-4, 0, -0.6], axis: 'y', stripes: R.WHITE }),
    box([-9, 6.4, -2.6], [0.25, 3.4, 0.25], R.ALU), lathe([[8.0, 3.0], [9.1, 0]], 8, R.AMBER, { at: [-9, 0, -2.6], axis: 'y', stripes: R.WHITE, smooth: false }),
  );
  return giant('b52', 1.4, 1.5, 'FAT SAM', [part('pool', pool)],
    [part('grill', box([3, 1.4, 0], [3.6, 1.4, 2.4], R.DARK), box([3, 2.3, 0], [3.8, 0.4, 2.6], R.RED))],
    [['pool', 'THE POOL', 'DRAINED'], ['grill', 'BARBECUE', 'WELL DONE'], ['eng4', 'ENGINES 7, 8', 'ON VACATION'],
      ['bombs', 'BOMBS', 'CONFISCATED'], ['samovar', 'PERCOLATOR', 'NO MORE JOE'], ['fin', 'TAIL', 'REDISTRIBUTED']]);
}

// ---------------------------------------------------------------- the birds

function henShape(look) {
  const { body, head, tailRamp, comb, beak, wingRamp } = look;
  const egg = (x, y, z) => lathe([[-1.7, 0], [-1.2, 0.95], [0, 1.25], [1.2, 0.8], [1.8, 0]], 12, R.WHITE, { at: [x, y, z] });
  const wing = merge(
    dihedral(merge(
      slab([[4.0, 4.4], [1.0, 17], [-2.0, 18], [-5.5, 4.4]], 1.1, wingRamp, { at: 1.0 }),
      [0, 1, 2, 3, 4].map((k) => slab([[-1.4 - k * 0.9, 17 - k * 2.6], [-6.4 - k * 0.9, 18.6 - k * 2.8], [-6.0 - k * 0.9, 16.8 - k * 2.8], [-2.6 - k * 0.9, 15 - k * 2.6]], 0.3, wingRamp, { at: 0.9, tone: k % 2 ? 0.8 : 1.1 })),
    ), 7, 4.4),
    jetUnder(0, -0.6, 9).v.length ? scale(jetUnder(0, -0.3, 4.5), 2) : [],
  );
  const feathers = [-0.5, -0.25, 0, 0.25, 0.5].map((a) => spin(slab([[-8, 0.6], [-16.5, 4.5 - Math.abs(a) * 4], [-17.5, 2.5 - Math.abs(a) * 3], [-9, -0.8]], 0.3, tailRamp, { plane: 'xy' }), a * 1.6, 2, 0));
  return {
    parts: [
      part('body', lathe([[9, 0], [8, 2.6], [5, 4.6], [0, 5.4], [-5, 4.4], [-9, 2.2, null, 1.2], [-11, 0, null, 2]], 14, body, { squash: 1.05 })),
      part('neck', lathe([[0, 3.0], [3, 2.1], [5.5, 2.0]], 11, head, { at: [6.8, 1.5, 0], axis: 'y' })),
      part('head', lathe([[-2.6, 0], [-2.0, 1.9], [0, 2.5], [1.9, 1.7], [2.6, 0]], 12, head, { at: [7.6, 8.2, 0] }),
        lathe([[9.6, 1.1], [11.4, 0.45], [12.2, 0, null, -0.9]], 8, beak, { at: [0, 8.0, 0] }),
        both(decal([8.8, 9.0, 2.2], 0.55, R.DARK, { plane: 'xy', points: 0 })),
        comb ? [[6.2, 11.0, 1.0], [7.6, 11.5, 1.2], [9.0, 10.9, 0.9]].map(([x, y, r]) => lathe([[-r, 0], [0, r], [r, 0]], 7, comb, { at: [x, y, 0] })) : [],
        comb ? lathe([[-1.0, 0], [0, 0.7], [1.2, 0]], 7, comb, { at: [9.6, 5.9, 0], axis: 'y' }) : []),
      part('wingR', wing),
      part('wingL', mirrorZ(wing)),
      part('tail', feathers),
      part('thrusters', both(nozzle(1, -6.8, 2.4, 0.9)), both(nozzle(-4, -6.4, 2.2, 0.7))),
    ],
    exhaust: [[1, -9, 2.4], [1, -9, -2.4], [-4, -8, 2.2], [-4, -8, -2.2]],
    inner: [
      part('eggs', egg(0, -1.6, 0), egg(-3.6, -1.4, 1.4), egg(-3.6, -1.4, -1.4)),
      part('gizzard', lathe([[-1.6, 0], [-1.0, 1.4], [0.6, 1.5], [1.6, 0]], 11, R.AMBER, { at: [3.4, 0, 0] })),
      part('fuel', lathe([[-3, 0], [-2.6, 1.6], [2.6, 1.6], [3, 0]], 10, R.AMBER, { at: [-1, 2.4, 0] })),
      part('coop', box([4, 1.4, 0], [2.4, 2.0, 2.4], R.SOIL), person(4, 3.0, 0, 0.9)),
    ],
  };
}

function hen() {
  const s = henShape({ body: R.SOIL, head: R.SOIL, tailRamp: R.DARK, comb: R.RED, beak: R.AMBER, wingRamp: R.SOIL });
  return model(s.parts, {
    name: 'MOTHER HEN', groups: 'auto', inner: s.inner, exhaust: s.exhaust, down: true,
    report: [['eggs', 'EGGS', 'SCRAMBLED'], ['head', 'COMB', 'UNRULY'], ['gizzard', 'GIZZARD', 'FULL OF BOLTS'],
      ['coop', 'PILOT', 'CHICKEN'], ['wingR', 'DRUMSTICK', 'EXTRA CRISPY'], ['thrusters', 'LAYING', 'DISCONTINUED']],
  });
}

function eagle() {
  const s = henShape({ body: R.SOIL, head: R.WHITE, tailRamp: R.WHITE, comb: null, beak: R.AMBER, wingRamp: R.SOIL });
  return model(s.parts, {
    name: 'THE BALD EAGLE', groups: 'auto', inner: s.inner, exhaust: s.exhaust, down: true,
    report: [['eggs', 'FREEDOM EGGS', 'RETURNED'], ['head', 'DIGNITY', 'QUESTIONED'], ['gizzard', 'GIZZARD', 'FULL OF DIMES'],
      ['coop', 'PILOT', 'PLEADS FIFTH'], ['wingL', 'LEFT WING', 'DENOUNCED'], ['tail', 'PLUMAGE', 'PLUCKED']],
  });
}

// ---------------------------------------------------------------- the visitors' toys

function spinner() {
  const lights = (r, y, n) => Array.from({ length: n }, (_, k) => box([Math.cos((k / n) * 6.283) * r, y, Math.sin((k / n) * 6.283) * r], [1.1, 0.8, 1.1], k % 2 ? R.AMBER : R.GLASS, { glow: true }));
  const spikes = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * 6.283;
    return warp(lathe([[0, 0.9], [5.5, 0]], 6, R.ALU), ([x, y, z]) => [Math.cos(a) * (15 + x) - Math.sin(a) * z, y, Math.sin(a) * (15 + x) + Math.cos(a) * z]);
  });
  return model([
    part('rim', lathe([[-1.2, 11], [0, 15.4], [1.2, 11]], 20, R.PINK, { axis: 'y' }), lights(14.6, 0, 12)),
    part('spikes', spikes.map((m) => merge(m))),
    part('top', lathe([[1.2, 11], [3.4, 6], [5.0, 3.6]], 16, R.PINK, { axis: 'y', stripes: R.GLASS })),
    part('cap', lathe([[5, 3.6], [6.6, 2.6], [7.6, 0]], 12, R.GLASS, { axis: 'y' })),
    part('handle', lathe([[7.6, 0.7], [11, 0.7], [11.4, 1.8], [12.6, 1.4], [13, 0]], 10, R.AMBER, { axis: 'y' })),
    part('base', lathe([[-11, 0], [-7, 1.6], [-4.2, 4], [-1.2, 11]], 16, R.PINK, { axis: 'y', stripes: R.DARK })),
  ], {
    name: 'THE SPINNER', groups: 'auto', spins: true,
    inner: [
      part('pilot', lathe([[-1, 0], [-0.6, 1.8], [1.2, 1.2], [1.6, 0]], 9, R.OLIVE, { axis: 'y' }), tone(lathe([[1.4, 0], [2, 1.7], [3.4, 1.4], [4, 0]], 10, R.OLIVE, { axis: 'y' }), 1.5),
        box([1.3, 2.9, -0.7], [0.4, 0.7, 0.7], R.DARK), box([1.3, 2.9, 0.7], [0.4, 0.7, 0.7], R.DARK)),
      part('spring', [0, 1, 2, 3, 4, 5].map((k) => lathe([[0, 1.6], [0.45, 2.1]], 12, R.ALU, { at: [0, -7 + k * 1.1, 0], axis: 'y' }))),
      part('hamster', lathe([[-1.2, 0], [-0.8, 1.0], [0.8, 0.9], [1.4, 0]], 9, R.AMBER, { at: [-7, 0, 0] }), [0, 1].map((k) => lathe([[-0.3, 2.6], [0.3, 2.6]], 14, R.ALU, { at: [-7.6 + k * 1.6, 0, 0] }))),
      part('manual', box([6, 0.6, 3], [3.2, 0.8, 2.4], R.WHITE)),
    ],
    report: [['handle', 'WIND-UP KEY', 'OVERWOUND'], ['cap', 'CANOPY', 'NOW A SKYLIGHT'], ['pilot', 'PILOT', 'DIZZY'],
      ['spring', 'MAINSPRING', 'SPRUNG'], ['hamster', 'ENGINEER', 'ON BREAK'], ['manual', 'THE RULES', 'UNREAD']],
  });
}

function mothership() {
  const lights = Array.from({ length: 20 }, (_, k) => box([Math.cos((k / 20) * 6.283) * 23.4, -0.2, Math.sin((k / 20) * 6.283) * 23.4], [1.4, 1.0, 1.4], k % 2 ? R.AMBER : R.WHITE, { glow: true }));
  const legs = [0, 1, 2, 3].map((k) => spin(box([0, -8, 0], [0.6, 5, 0.6], R.ALU), 0));
  return model([
    part('hullR', warp(lathe([[-1.4, 22], [0, 24], [1.6, 20], [4, 10]], 24, R.PINK, { axis: 'y' }), (p) => p)),
    part('lights', lights),
    part('dome', lathe([[4, 10], [7, 8.4], [9.4, 5], [10.4, 0]], 18, R.GLASS, { axis: 'y' })),
    part('belly', lathe([[-7, 0], [-6.2, 6, R.FIRE], [-4.6, 8, R.DARK], [-1.4, 22]], 24, R.DARK, { axis: 'y' })),
    part('tower', lathe([[10.4, 0.7], [14, 0.4], [14.6, 1.3], [15.8, 0]], 8, R.ALU, { axis: 'y' })),
    part('pods', [0, 1, 2, 3, 4, 5].map((k) => {
      const a = (k / 6) * 6.283;
      return lathe([[-5.2, 0], [-4.4, 1.6], [-2.8, 2.0], [-1.6, 1.4]], 9, R.PINK, { at: [Math.cos(a) * 15, 0, Math.sin(a) * 15], axis: 'y' });
    })),
  ], {
    name: 'THE MOTHERSHIP', groups: 'auto', spins: true,
    inner: [
      part('bridge', [-4, 0, 4].map((x) => merge(lathe([[0, 0], [0.3, 1.2], [2.2, 0.7], [2.6, 0]], 8, R.OLIVE, { at: [x, 3.6, 0], axis: 'y' }), tone(lathe([[2.4, 0], [3, 1.3], [4.4, 1.0], [4.9, 0]], 9, R.OLIVE, { at: [x, 3.6, 0], axis: 'y' }), 1.5)))),
      part('core', lathe([[-4.6, 0], [-3.4, 3.4], [0, 4.6], [2.6, 3], [3.4, 0]], 14, R.FIRE, { axis: 'y' })),
      part('cows', [[-13, 0], [12, 7]].map(([x, z]) => merge(box([x, 0.2, z], [3.4, 1.8, 1.6], R.WHITE), box([x + 2.2, 1.2, z], [1.4, 1.2, 1.1], R.WHITE)))),
      part('lost', box([8, 0.4, -11], [4, 2.4, 4], R.SOIL), box([8, 2.2, -11], [1.4, 1.2, 1.4], R.RED)),
    ],
    report: [['tower', 'PHONE HOME', 'LINE BUSY'], ['dome', 'OBSERVATION DECK', 'CLOSED'], ['bridge', 'ADMIRALTY', 'IN A MEETING'],
      ['core', 'ENGINE CORE', 'VERY WARM'], ['cows', 'SPECIMENS', 'REPATRIATED'], ['lost', 'LOST PROPERTY', 'ONE SOCK']],
  });
}

function megamart() {
  const awning = Array.from({ length: 14 }, (_, k) => box([-12.1 + k * 1.86, 6.6, 8.2], [1.86, 0.5, 2.8], k % 2 ? R.RED : R.WHITE));
  const letters = (x, rows) => rows.flatMap((r, j) => [...r].map((c, i) => (c === '#' ? box([x + i * 0.62, 13.4 - j * 0.62, 7.62], [0.62, 0.62, 0.2], R.AMBER, { glow: true }) : null)).filter(Boolean));
  const sale = [
    ...letters(-9.6, ['###', '#..', '###', '..#', '###']), ...letters(-6.9, ['.#.', '#.#', '###', '#.#', '#.#']),
    ...letters(-4.2, ['#..', '#..', '#..', '#..', '###']), ...letters(-1.5, ['###', '#..', '###', '#..', '###']),
  ];
  const lights = Array.from({ length: 18 }, (_, k) => box([Math.cos((k / 18) * 6.283) * 20.4, -0.2, Math.sin((k / 18) * 6.283) * 20.4], [1.3, 1.0, 1.3], k % 2 ? R.AMBER : R.WHITE, { glow: true }));
  return model([
    part('saucer', lathe([[-1.4, 19], [0, 21], [1.4, 17], [2.0, 14]], 22, R.PINK, { axis: 'y' }), lights),
    part('belly', lathe([[-6, 0], [-5.2, 5, R.FIRE], [-3.8, 7, R.DARK], [-1.4, 19]], 22, R.DARK, { axis: 'y' })),
    part('store', box([0, 5, 0], [25, 6.6, 13], R.WHITE), [-9, -5, -1, 3, 7].map((x) => box([x, 3.8, 6.56], [3, 3.4, 0.1], R.GLASS))),
    part('awning', awning),
    part('sign', box([-3.6, 12.2, 6.6], [15, 5, 1.6], R.RED), sale, box([9, 12, 6.6], [4, 4, 1.4], R.GLASS)),
    part('roof', box([0, 8.6, 0], [26, 0.8, 14], R.DARK), box([-8, 9.8, -2], [4, 1.8, 3], R.ALU), box([6, 9.6, -3], [3, 1.4, 3], R.ALU)),
  ], {
    name: 'THE MEGAMART', groups: 'auto',
    inner: [
      part('paste', Array.from({ length: 40 }, (_, k) => box([-10 + (k % 10) * 2.2, 2.6 + Math.floor(k / 10) * 1.3, -3], [1.5, 0.6, 0.6], [R.RED, R.GLASS, R.AMBER, R.OLIVE, R.PINK][k % 5]))),
      part('carts', [-8, -3, 2].map((x) => merge(box([x, 2.6, 2.6], [2.6, 1.4, 1.6], R.ALU), box([x, 1.6, 2.6], [2, 0.3, 1.4], R.DARK)))),
      part('clerk', person(8, 3.2, 2, 1.4), box([8, 2.2, 3.8], [3.4, 1.8, 1], R.SOIL)),
      part('core', lathe([[-4.6, 0], [-3.6, 2.6], [-2.2, 3], [-1, 2], [-0.6, 0]], 14, R.FIRE, { axis: 'y' })),
    ],
    report: [['sign', 'BIG SALE', 'CANCELLED'], ['paste', 'TOOTHPASTE', '40 KINDS LOST'], ['carts', 'CARTS', 'COLLECTIVIZED'],
      ['clerk', 'CASHIER', 'ON STRIKE'], ['awning', 'AWNING', 'REQUISITIONED'], ['core', 'FREE MARKET', 'MELTDOWN']],
  });
}

export const BOSS_MODELS = { kremlin, pentagon, apartment, house, bigboris, fatsam, hen, eagle, spinner, mothership, megamart };
