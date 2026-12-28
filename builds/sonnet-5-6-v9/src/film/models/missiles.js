// The missiles, to scale, in metres, nose toward +x. Surface-to-air missiles
// carry their boosters as separate parts, so they can be dropped on camera.

import { R, lathe, slab, box, merge, mirrorZ, spin, part, model } from '../mesh.js';
import { fins, usaf } from './parts.js';

const tail = (len, extra = {}) => ({ exhaust: [[-len / 2 - 0.05, 0, 0]], ...extra });

// ---------------------------------------------------------------- air to air

// Hughes AIM-4 Falcon: stubby, long-chord deltas, control flaps behind them.
function aim4() {
  return model([part('body',
    lathe([[1.0, 0], [0.95, 0.045, R.RED], [0.8, 0.08], [0.42, 0.082, R.AMBER], [0.32, 0.082], [-0.98, 0.082, R.DARK], [-1.0, 0.06], [-1.0, 0]], 10, R.WHITE),
    fins([[0.2, 0.07], [-0.7, 0.27], [-0.92, 0.27], [-0.92, 0.07]], 0.015, R.WHITE),
    fins([[-0.94, 0.07], [-0.95, 0.25], [-1.03, 0.25], [-1.03, 0.07]], 0.015, R.DARK),
  )], tail(2.0, { name: 'AIM-4 FALCON' }));
}

// Sidewinder and its Soviet copy: glass eye, four little canards, rollerons.
function sidewinder(name, body, eye) {
  return model([part('body',
    lathe([[1.42, 0], [1.38, 0.045, R.GLASS], [1.29, 0.066, eye], [1.12, 0.066], [-1.36, 0.066, R.DARK], [-1.42, 0.05], [-1.42, 0]], 9, body),
    fins([[1.14, 0.06], [0.9, 0.2], [0.8, 0.2], [0.8, 0.06]], 0.015, R.DARK),
    fins([[-0.96, 0.06], [-1.2, 0.32], [-1.38, 0.32], [-1.38, 0.06]], 0.018, body),
    spin(merge(box([-1.32, 0.33, 0], [0.12, 0.05, 0.035], R.AMBER), box([-1.32, -0.33, 0], [0.12, 0.05, 0.035], R.AMBER)), Math.PI / 4),
    spin(merge(box([-1.32, 0.33, 0], [0.12, 0.05, 0.035], R.AMBER), box([-1.32, -0.33, 0], [0.12, 0.05, 0.035], R.AMBER)), -Math.PI / 4),
  )], tail(2.84, { name }));
}

// R-23 (Apex): canards, big mid wings, long body.
function r23() {
  return model([part('body',
    lathe([[2.25, 0], [2.05, 0.07, R.DARK], [1.65, 0.11], [-2.2, 0.11, R.DARK], [-2.25, 0.08], [-2.25, 0]], 10, R.WHITE),
    fins([[1.34, 0.1], [1.0, 0.27], [0.86, 0.27], [0.86, 0.1]], 0.02, R.DARK),
    fins([[0.55, 0.1], [-0.5, 0.56], [-0.85, 0.56], [-0.72, 0.1]], 0.025, R.WHITE),
    fins([[-1.66, 0.1], [-1.98, 0.45], [-2.2, 0.45], [-2.2, 0.1]], 0.025, R.WHITE),
  )], tail(4.5, { name: 'R-23 APEX' }));
}

// R-40 (Acrid): six metres of missile with very large triangular wings.
function r40() {
  return model([part('body',
    lathe([[3.0, 0], [2.6, 0.1, R.RED], [2.05, 0.16], [0.9, 0.165, R.RED], [0.72, 0.165], [-2.9, 0.165, R.DARK], [-3.0, 0.12], [-3.0, 0]], 12, R.WHITE),
    fins([[1.95, 0.15], [1.4, 0.42], [1.18, 0.42], [1.18, 0.15]], 0.03, R.DARK),
    fins([[0.15, 0.15], [-1.95, 0.74], [-2.4, 0.74], [-2.35, 0.15]], 0.035, R.WHITE),
    fins([[-2.5, 0.15], [-2.72, 0.36], [-2.95, 0.36], [-2.95, 0.15]], 0.03, R.WHITE),
  )], tail(6.0, { name: 'R-40 ACRID' }));
}

// ---------------------------------------------------------------- surface to air

// CIM-10 Bomarc: a small aeroplane with no pilot and a ramjet under each side.
function bomarc() {
  const wing = slab([[0.9, 0.4], [-1.7, 2.77], [-2.55, 2.77], [-2.25, 0.4]], 0.09, R.WHITE);
  const tip = slab([[-1.3, 2.4], [-1.7, 2.8], [-2.55, 2.8], [-2.5, 2.4]], 0.11, R.RED);
  const tailplane = slab([[-4.7, 0.3], [-6.2, 1.55], [-6.8, 1.55], [-6.5, 0.3]], 0.08, R.WHITE);
  const ramjet = merge(
    lathe([[-1.9, 0.2, R.DARK], [-1.9, 0.27, R.ALU], [-2.7, 0.39], [-5.7, 0.37], [-6.3, 0.31, R.DARK], [-6.3, 0.2], [-5.9, 0]], 10, R.ALU, { at: [0, -0.98, 0.62] }),
    lathe([[-1.6, 0, R.DARK], [-1.95, 0.13, R.DARK], [-2.05, 0.18]], 8, R.DARK, { at: [0, -0.98, 0.62] }),
    box([-3.9, -0.52, 0.45], [2.2, 0.55, 0.12], R.WHITE),
  );
  return model([part('body',
    lathe([[6.85, 0, R.DARK], [5.9, 0.22, R.DARK], [4.7, 0.39], [3.0, 0.45], [2.6, 0.45, R.RED], [2.25, 0.45], [-5.2, 0.45], [-6.6, 0.3, R.DARK], [-6.85, 0.22], [-6.85, 0]], 14, R.WHITE),
    wing, mirrorZ(wing), tip, mirrorZ(tip), tailplane, mirrorZ(tailplane),
    slab([[-4.7, 0.35], [-6.35, 1.95], [-7.0, 1.95], [-6.65, 0.35]], 0.09, R.WHITE, { plane: 'xy' }),
    slab([[-5.8, 1.45], [-6.35, 1.97], [-7.0, 1.97], [-6.9, 1.45]], 0.11, R.RED, { plane: 'xy' }),
    ramjet, mirrorZ(ramjet),
    usaf(-1.45, 0.06, 1.55, 0.24), usaf(-1.45, 0.06, -1.55, 0.24),
  )], {
    name: 'CIM-10 BOMARC',
    exhaust: [[-6.95, 0, 0], [-6.4, -0.98, 0.62], [-6.4, -0.98, -0.62]],
  });
}

// MIM-14 Nike Hercules: a needle on four motors lashed together.
function hercules() {
  const motor = (y, z) => lathe([[-2.35, 0.1], [-2.6, 0.22, R.WHITE], [-5.9, 0.22, R.DARK], [-6.25, 0.25, R.DARK], [-6.25, 0.14], [-6.0, 0]], 9, R.WHITE, { at: [0, y, z] });
  const sustainer = part('body',
    lathe([[6.25, 0, R.DARK], [5.5, 0.09], [3.9, 0.25], [2.4, 0.37], [1.0, 0.41], [0.55, 0.41, R.DARK], [0.3, 0.41], [-2.0, 0.41], [-2.3, 0.3, R.DARK], [-2.3, 0]], 14, R.WHITE),
    fins([[3.5, 0.24], [2.75, 0.66], [2.4, 0.66], [2.4, 0.34]], 0.05, R.WHITE),
    fins([[0.7, 0.4], [-1.65, 1.17], [-2.05, 1.17], [-2.05, 0.4]], 0.07, R.WHITE),
    fins([[-1.2, 1.0], [-1.65, 1.19], [-2.05, 1.19], [-2.03, 1.0]], 0.09, R.RED),
  );
  const booster = part('booster',
    motor(0.27, 0.27), motor(0.27, -0.27), motor(-0.27, 0.27), motor(-0.27, -0.27),
    lathe([[-2.5, 0.52, R.DARK], [-2.85, 0.53, R.DARK]], 12, R.DARK),
    lathe([[-5.1, 0.52, R.DARK], [-5.4, 0.52, R.DARK]], 12, R.DARK),
    fins([[-4.1, 0.45], [-5.55, 1.75], [-6.3, 1.75], [-6.25, 0.45]], 0.09, R.WHITE),
    fins([[-5.0, 1.27], [-5.55, 1.77], [-6.3, 1.77], [-6.29, 1.27]], 0.11, R.RED),
  );
  return model([sustainer, booster], { name: 'NIKE HERCULES', exhaust: [[-6.35, 0, 0]], sustain: [[-2.4, 0, 0]], boosters: ['booster'] });
}

// S-75 (Guideline): the telephone pole, with its first stage behind it.
function s75() {
  const sustainer = part('body',
    lathe([[5.35, 0, R.DARK], [4.6, 0.11], [3.6, 0.25], [1.9, 0.25, R.RED], [1.65, 0.25], [-2.2, 0.25], [-2.6, 0.2, R.DARK], [-2.6, 0]], 12, R.OLIVE),
    fins([[4.0, 0.2], [3.62, 0.48], [3.45, 0.48], [3.45, 0.24]], 0.03, R.OLIVE),
    fins([[1.0, 0.24], [0.1, 0.86], [-0.42, 0.86], [-0.3, 0.24]], 0.045, R.OLIVE),
    fins([[-1.65, 0.24], [-2.1, 0.58], [-2.45, 0.58], [-2.4, 0.24]], 0.04, R.OLIVE),
  );
  const booster = part('booster',
    lathe([[-2.62, 0.24], [-2.9, 0.33, R.DARK], [-3.05, 0.33], [-5.0, 0.33, R.DARK], [-5.35, 0.36, R.DARK], [-5.35, 0.22], [-5.0, 0]], 12, R.OLIVE),
    fins([[-3.6, 0.3], [-4.6, 1.3], [-5.25, 1.3], [-5.15, 0.3]], 0.07, R.OLIVE),
    fins([[-4.2, 0.9], [-4.6, 1.32], [-5.25, 1.32], [-5.23, 0.9]], 0.09, R.RED),
  );
  return model([sustainer, booster], { name: 'S-75 DVINA', exhaust: [[-5.45, 0, 0]], sustain: [[-2.7, 0, 0]], boosters: ['booster'] });
}

// S-200 (Gammon): a fat sustainer with four boosters strapped round it.
function s200() {
  const sustainer = part('body',
    lathe([[5.4, 0, R.DARK], [4.5, 0.2], [2.8, 0.41], [1.6, 0.43, R.RED], [1.3, 0.43], [-4.8, 0.43], [-5.4, 0.33, R.DARK], [-5.4, 0]], 14, R.WHITE),
    fins([[0.9, 0.4], [-3.55, 1.45], [-4.15, 1.45], [-4.2, 0.4]], 0.06, R.WHITE),
    fins([[-4.45, 0.4], [-4.75, 0.85], [-5.2, 0.85], [-5.2, 0.4]], 0.05, R.RED),
  );
  const strap = (k) => {
    const one = merge(
      lathe([[-0.1, 0, R.RED], [-0.75, 0.17, R.RED], [-1.3, 0.24], [-5.0, 0.24, R.DARK], [-5.6, 0.29, R.DARK], [-5.6, 0.17], [-5.3, 0]], 10, R.WHITE, { at: [0, 0.72, 0] }),
      slab([[-4.0, 0.9], [-5.0, 1.55], [-5.6, 1.55], [-5.6, 0.95]], 0.06, R.WHITE, { plane: 'xy' }),
    );
    return part('boost' + k, spin(one, (k * Math.PI) / 2));
  };
  const straps = [0, 1, 2, 3].map(strap);
  return model([sustainer, ...straps], {
    name: 'S-200 VEGA',
    exhaust: [[-5.7, 0.72, 0], [-5.7, 0, 0.72], [-5.7, -0.72, 0], [-5.7, 0, -0.72]],
    sustain: [[-5.5, 0, 0]],
    boosters: straps.map((s) => s.name),
  });
}

export const MISSILES = { aim4, aim9: () => sidewinder('AIM-9 SIDEWINDER', R.WHITE, R.WHITE), k13: () => sidewinder('K-13 ATOLL', R.ALU, R.DARK), r23, r40, bomarc, hercules, s75, s200 };
