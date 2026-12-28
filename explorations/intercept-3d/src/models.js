// The cast, low poly. x is forward, y is up, z is to the right. A model is a
// list of named parts, so it can be X-rayed and then come to pieces.

import { R, lathe, slab, box, decal, merge, mirrorZ, finalize, mesh } from './mesh.js';

const part = (name, m, extra = {}) => ({ name, mesh: finalize(m), ...extra });

// ---------------------------------------------------------------- bomber

function bomber() {
  const wingR = slab([[5, 2], [-7.5, 21], [-11.5, 21], [-4.5, 2]], 0.55, R.ALU, { at: -0.1 });
  const tailR = slab([[-12.5, 0.8], [-18, 8.2], [-20.4, 8.2], [-17.5, 0.8]], 0.3, R.ALU, { at: 0.7 });
  const pod = (x, y, z) => merge(
    lathe([[-3.4, 0], [-3.3, 0.6, R.DARK], [-2.4, 0.9], [2.4, 1.0], [3.4, 0.95, R.DARK], [3.5, 0.75], [3.1, 0]], 9, R.ALU, { at: [x, y, z] }),
    slab([[x - 1.6, y + 0.8], [x + 1.2, y + 0.8], [x - 0.2, -0.2], [x - 2.4, -0.2]], 0.25, R.ALU, { plane: 'xy', at: z }),
  );
  const star = (x, y, z, r, plane) => decal([x, y, z], r, R.RED, { plane });
  const parts = [
    part('nose', merge(
      lathe([[0, 2.25], [8, 2.3], [13, 2.1], [15, 1.75, R.GLASS], [17, 1.1, R.GLASS], [18.4, 0]], 12, R.ALU),
      lathe([[7, 0], [8, 0.8, R.GLASS], [10, 0.95, R.GLASS], [12, 0]], 8, R.GLASS, { at: [0, 2.1, 0] }),
    )),
    part('aft', merge(lathe([[-18.6, 0], [-17.5, 0.6, R.DARK], [-12, 1.55], [-5, 2.2], [0, 2.25]], 12, R.ALU),
      box([-19.2, 0.1, 0], [1.6, 0.3, 0.3], R.DARK), box([-19.2, -0.4, 0], [1.6, 0.3, 0.3], R.DARK))),
    part('wingR', merge(wingR, star(-6.2, 0.22, 13.5, 1.8, 'xz'))),
    part('wingL', merge(mirrorZ(wingR), star(-6.2, 0.22, -13.5, 1.8, 'xz'))),
    part('eng1', pod(-2.4, -1.7, -13), { engine: 1 }),
    part('eng2', pod(0.9, -1.9, -7.4), { engine: 2 }),
    part('eng3', pod(0.9, -1.9, 7.4), { engine: 3 }),
    part('eng4', pod(-2.4, -1.7, 13), { engine: 4 }),
    part('fin', merge(
      slab([[-9, 1.6], [-17.5, 11.5], [-21, 11.5], [-18, 1.0]], 0.35, R.ALU, { plane: 'xy' }),
      star(-18, 7.6, 0.24, 1.7, 'xy'), star(-18, 7.6, -0.24, 1.7, 'xy'),
    )),
    part('tail', merge(tailR, mirrorZ(tailR))),
  ];

  // What is inside, for the ordnance report.
  const man = (x, z) => merge(
    lathe([[-0.9, 0], [-0.7, 0.55], [0.6, 0.45], [0.9, 0]], 7, R.OLIVE, { at: [x, 0.1, z], axis: 'y' }),
    lathe([[0.9, 0], [1.2, 0.42], [1.7, 0.36], [1.9, 0]], 7, R.WHITE, { at: [x, 0.1, z], axis: 'y' }),
  );
  const bomb = (x, z) => merge(
    lathe([[-1.6, 0], [-1.2, 0.45], [0.8, 0.6], [1.7, 0]], 8, R.OLIVE, { at: [x, -0.9, z] }),
    box([x - 1.6, -0.9, z], [0.5, 1.1, 0.1], R.OLIVE),
  );
  const tank = (z) => lathe([[-2.6, 0], [-2.3, 0.5], [2.3, 0.5], [2.6, 0]], 7, R.AMBER, { at: [-3.4, -0.1, z] });
  const inner = [
    part('crew', merge(man(12.4, -0.7), man(12.4, 0.7), man(8.6, 0))),
    part('bombs', merge(bomb(1.5, -0.7), bomb(1.5, 0.7), bomb(-2.6, 0))),
    part('tankR', tank(4.6)),
    part('tankL', tank(-4.6)),
    part('samovar', merge(
      lathe([[-1.2, 0], [-1.1, 0.7], [-0.7, 0.35], [-0.4, 0.85], [0.6, 1.0], [0.9, 0.4], [1.3, 0.55], [1.5, 0]], 9, R.AMBER, { at: [-7.4, 0, 0], axis: 'y' }),
      box([-7.4, 0.1, 1.1], [0.25, 0.25, 0.8], R.AMBER),
    )),
  ];
  return { parts, inner, radius: 21 };
}

// ---------------------------------------------------------------- your side

const shrink = (m, k) => ({ v: m.v.map((p) => p.map((c) => c * k)), f: m.f.map((f) => (f.axisAt ? { ...f, axisAt: f.axisAt.map((c) => c * k) } : f)) });

function missile() {
  const wingR = slab([[1.2, 0.7], [-2, 4.2], [-3.2, 4.2], [-3, 0.7]], 0.18, R.RED);
  const finR = slab([[-5, 0.6], [-6.6, 2.5], [-7.4, 2.5], [-7, 0.6]], 0.15, R.WHITE);
  const ram = (z) => merge(
    lathe([[-6.4, 0.4, R.DARK], [-5.6, 0.55], [-2.6, 0.55], [-2, 0.4, R.DARK], [-1.9, 0]], 8, R.WHITE, { at: [0, -1.35, z] }),
    box([-4, -0.8, z * 0.8], [1.4, 0.8, 0.12], R.WHITE),
  );
  return {
    parts: [part('body', shrink(merge(
      lathe([[-7, 0], [-6.9, 0.5, R.DARK], [-6, 0.78], [3.5, 0.8], [4.6, 0.78, R.RED], [5.2, 0.7], [7, 0.35, R.DARK], [9.2, 0]], 10, R.WHITE),
      wingR, mirrorZ(wingR), finR, mirrorZ(finR),
      slab([[-4.6, 0.6], [-6.8, 2.9], [-7.6, 2.9], [-7, 0.6]], 0.15, R.RED, { plane: 'xy' }),
      ram(1.25), ram(-1.25),
    ), 0.62))],
    radius: 6,
  };
}

function jet() {
  const wingR = slab([[5, 0.9], [-7.2, 8.6], [-8.6, 8.6], [-7.8, 0.9]], 0.25, R.ALU);
  return {
    parts: [part('body', merge(
      lathe([[-9, 0], [-8.8, 0.85, R.DARK], [-7, 1.2], [-3, 1.3], [1, 0.95], [6, 1.15], [9.6, 0.65, R.DARK], [10.4, 0.35, R.DARK], [13, 0]], 10, R.ALU),
      lathe([[2.5, 0], [4, 0.65, R.GLASS], [6.2, 0.6, R.GLASS], [8, 0]], 7, R.GLASS, { at: [0, 0.95, 0] }),
      wingR, mirrorZ(wingR),
      slab([[-0.6, 1], [-7.6, 6.8], [-9.8, 6.8], [-8.4, 1]], 0.22, R.ALU, { plane: 'xy' }),
      decal([-5.2, 0.16, 4.4], 1.3, R.WHITE), decal([-5.2, 0.16, -4.4], 1.3, R.WHITE),
      box([-8.4, 5.6, 0], [2.2, 0.9, 0.3], R.AMBER),
    ))],
    radius: 12,
  };
}

// ---------------------------------------------------------------- airliner

function airliner() {
  const wingR = slab([[2.4, 1.5], [-0.2, 19], [-2.8, 19], [-3.6, 1.5]], 0.4, R.ALU);
  const prop = (z) => merge(
    lathe([[-2.4, 0], [-1.8, 0.7], [2, 0.8], [2.6, 0.5, R.RED], [3.4, 0]], 8, R.ALU, { at: [1.4, -0.4, z] }),
    box([4.9, -0.4, z], [0.12, 4.4, 0.35], R.DARK),
  );
  const windows = mesh();
  for (let k = 0; k < 11; k++) {
    for (const z of [-1.93, 1.93]) {
      const b = box([8 - k * 1.5, 0.5, z], [0.7, 0.55, 0.06], R.GLASS);
      windows.f.push(...b.f.map((f) => ({ ...f, decal: true, v: f.v.map((i) => i + windows.v.length) })));
      windows.v.push(...b.v);
    }
  }
  const tail = slab([[-12, 0.6], [-14.4, 7], [-16.4, 7], [-15.6, 0.6]], 0.25, R.ALU, { at: 0.6 });
  const fin = (z) => slab([[-13.6, 0.2], [-15, 4.4], [-16.8, 4.4], [-16.4, 0.2]], 0.2, R.RED, { plane: 'xy', at: z });
  return {
    parts: [part('body', merge(
      lathe([[-16.4, 0], [-15, 0.6], [-8, 1.9], [8, 1.9], [12.5, 1.5, R.WHITE], [14.4, 0.8, R.GLASS], [15.4, 0]], 12, R.WHITE),
      wingR, mirrorZ(wingR), prop(5.4), prop(-5.4), prop(10.6), prop(-10.6), windows,
      tail, mirrorZ(tail), fin(0), fin(6.6), fin(-6.6),
      box([-1, -0.55, 1.95], [19, 0.35, 0.05], R.RED), box([-1, -0.55, -1.95], [19, 0.35, 0.05], R.RED),
    ))],
    radius: 19,
  };
}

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

function tower(x, z) {
  return merge(
    box([x, 4, z], [4.2, 8, 4.2], R.RED),
    box([x, 8.3, z], [5, 0.7, 5], R.WHITE),
    lathe([[8.6, 2.9], [11, 1.4], [15, 0]], 6, R.OLIVE, { at: [x, 0, z], axis: 'y' }),
    box([x, 15.8, z], [0.2, 1.8, 0.2], R.AMBER),
    decal([x, 17.2, z + 0.1], 1, R.RED, { plane: 'xy' }),
    box([x, 5, z + 2.12], [1, 1.8, 0.05], R.DARK), box([x, 5, z - 2.12], [1, 1.8, 0.05], R.DARK),
    box([x + 2.12, 5, z], [0.05, 1.8, 1], R.DARK), box([x - 2.12, 5, z], [0.05, 1.8, 1], R.DARK),
  );
}

function wall(x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const n = Math.round(Math.hypot(dx, dz) / 2.2);
  const thin = Math.abs(dx) > Math.abs(dz);
  const bits = [box([(x0 + x1) / 2, 1.8, (z0 + z1) / 2], [Math.abs(dx) || 1.4, 3.6, Math.abs(dz) || 1.4], R.RED)];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    bits.push(box([x0 + dx * u, 4.2, z0 + dz * u], [thin ? 1.1 : 1.4, 1.2, thin ? 1.4 : 1.1], R.RED));
  }
  return merge(...bits);
}

function kremlin() {
  const nozzle = (x, z) => lathe([[-13.4, 2.2, R.DARK], [-11, 1.2], [-9, 1.5]], 8, R.DARK, { at: [x, 0, z], axis: 'y' });
  const parts = [
    part('rock', merge(
      lathe([[-10, 3], [-7, 9], [-5, 11], [-3, 17], [-0.6, 20], [-0.5, 0]], 11, R.SOIL, { axis: 'y', squash: 0.82, jitter: 0.14 }),
      box([0, -0.2, 0], [31, 0.8, 23], R.SMOKE),
    )),
    part('wallN', wall(-13, -11, 13, -11)),
    part('wallS', wall(-13, 11, 13, 11)),
    part('wallW', wall(-15, -9, -15, 9)),
    part('wallE', wall(15, -9, 15, 9)),
    part('towerNW', tower(-15, -11)),
    part('towerNE', tower(15, -11)),
    part('towerSW', tower(-15, 11)),
    part('towerSE', tower(15, 11)),
    part('hall', merge(box([0, 4.4, -2], [16, 8, 7], R.WHITE), box([0, 9, -2], [17, 1.2, 8], R.OLIVE),
      ...[-6, -3, 0, 3, 6].map((x) => box([x, 4.6, 1.56], [1.2, 3, 0.1], R.GLASS)))),
    part('domeA', onionDome(0, 17, -2, 2.1, R.AMBER)),
    part('domeB', onionDome(-7.5, 12.6, 3.5, 1.3, R.OLIVE, R.WHITE)),
    part('domeC', onionDome(7.5, 12.6, 3.5, 1.3, R.GLASS, R.WHITE)),
    part('domeD', onionDome(0, 10.5, 5.5, 1.1, R.RED, R.WHITE)),
    part('thrusters', merge(nozzle(-9, -5), nozzle(9, -5), nozzle(-9, 5), nozzle(9, 5), nozzle(0, 0))),
  ];
  const inner = [
    part('committee', merge(...[-5, -2, 1, 4].map((x) => merge(
      lathe([[2, 0], [2.3, 1], [4, 0.8], [4.6, 0]], 7, R.DARK, { at: [x, 0, -2], axis: 'y' }),
      lathe([[4.6, 0], [5, 0.7], [5.7, 0.55], [6, 0]], 7, R.WHITE, { at: [x, 0, -2], axis: 'y' }),
    )), box([-0.5, 2.6, 0], [13, 0.5, 2], R.RED))),
    part('fuel', merge(...[-6, 0, 6].map((x) => lathe([[-7, 0], [-6.6, 2], [-3, 2], [-2.6, 0]], 9, R.AMBER, { at: [x, 0, 0], axis: 'y' })))),
  ];
  return { parts, inner, radius: 29, thrusters: [[-9, -13.4, -5], [9, -13.4, -5], [-9, -13.4, 5], [9, -13.4, 5], [0, -13.4, 0]] };
}

// ---------------------------------------------------------------- the saucer

function saucer() {
  const rim = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    rim.push(box([Math.cos(a) * 9.6, 0.05, Math.sin(a) * 9.6], [0.9, 0.7, 0.9], k % 2 ? R.AMBER : R.WHITE, { glow: true }));
  }
  const leg = (x, z) => merge(box([x, -2.6, z], [0.4, 2.6, 0.4], R.ALU), box([x, -4, z], [1.6, 0.4, 1.6], R.DARK));
  return {
    parts: [
      part('disc', merge(lathe([[-1.9, 2.6], [-1.2, 6], [-0.35, 9.6], [0.35, 9.6], [1.1, 6.4], [1.6, 3.4]], 16, R.PINK, { axis: 'y' }), ...rim)),
      part('belly', lathe([[-3.4, 0], [-2.9, 1.8, R.FIRE], [-1.9, 2.6, R.DARK]], 16, R.DARK, { axis: 'y' })),
      part('dome', lathe([[1.6, 3.4], [3, 3], [4.2, 1.9], [4.8, 0]], 12, R.GLASS, { axis: 'y' }), { glassy: true }),
      part('legs', merge(leg(-4.5, -4.5), leg(4.5, -4.5), leg(0, 6))),
    ],
    inner: [
      part('pilot', merge(
        lathe([[1.4, 0], [1.6, 1.2], [2.4, 0.7], [2.7, 0]], 8, R.FIELD, { axis: 'y' }),
        lathe([[2.5, 0], [3, 1.2], [3.9, 1.0], [4.3, 0]], 9, R.FIELD, { axis: 'y' }),
        box([0.95, 3.3, -0.5], [0.3, 0.5, 0.55], R.DARK), box([0.95, 3.3, 0.5], [0.3, 0.5, 0.55], R.DARK),
      )),
      part('orb', lathe([[-2.2, 0], [-1.6, 1.3], [-0.2, 1.6], [0.8, 0.9], [1.1, 0]], 10, R.FIRE, { axis: 'y' })),
      part('cup', merge(lathe([[0.2, 0.55], [1.6, 0.7]], 8, R.WHITE, { at: [-3.4, 0, 2.4], axis: 'y' }), box([-3.4, 1, 3.3], [0.2, 0.8, 0.6], R.WHITE))),
    ],
    radius: 11,
  };
}

// A parachute and whoever is under it.
function chute() {
  const canopy = lathe([[0, 3], [1.1, 2.6], [1.9, 1.5], [2.2, 0]], 10, R.WHITE, { axis: 'y', stripes: R.RED });
  const lines = [[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]].map(([x, z]) => box([x * 0.5, -1.7, z * 0.5], [0.08 + Math.abs(x) * 0.02, 3.5, 0.08], R.SMOKE));
  return {
    parts: [part('body', merge(canopy, ...lines, box([0, -4, 0], [0.8, 1.3, 0.6], R.OLIVE), box([0, -3, 0], [0.7, 0.7, 0.7], R.WHITE)))],
    radius: 4,
  };
}

export const MODELS = {
  bomber: bomber(), missile: missile(), jet: jet(), airliner: airliner(),
  kremlin: kremlin(), saucer: saucer(), chute: chute(),
};
