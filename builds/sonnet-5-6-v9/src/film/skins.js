// Paint and panel work. A skin is given a point on the airframe (model space,
// metres) and answers with a brightness multiplier, changing TX.ramp if the
// paint there is a different colour.

import { R, TX, hash2, noise } from './raster.js';

const frac = (v) => v - Math.floor(v);

// Panels: odd shades, seams, and grime.
function panels(x, y, z) {
  const u = x / 1.9, v = (z + y) / 1.6;
  let k = 0.86 + hash2(Math.floor(u), Math.floor(v)) * 0.26;
  if (frac(u) < 0.07 || frac(v) < 0.075) k *= 0.72;
  return k * (0.91 + noise(x * 1.3 + z, y * 1.3 + z * 0.4) * 0.18);
}

const plain = (ramp) => ramp === R.GLASS || ramp === R.FIRE || ramp === R.AMBER;

export const SKINS = {
  // Bare aluminium and service grey.
  metal: (x, y, z, ramp) => (plain(ramp) ? 1 : panels(x, y, z)),

  // Green and brown on top, pale underneath.
  camo: (x, y, z, ramp) => {
    if (ramp !== R.ALU) return plain(ramp) ? 1 : panels(x, y, z);
    if (y < -0.32) { TX.ramp = R.WHITE; return panels(x, y, z) * 0.95; }
    const n = noise(x * 0.42 + 3, z * 0.55 + y * 0.3);
    TX.ramp = n > 0.52 ? R.SOIL : R.OLIVE;
    return panels(x, y, z) * (n > 0.52 ? 0.95 : 1.12);
  },

  // Strategic Air Command: two greens and a tan, white for the flash.
  siop: (x, y, z, ramp) => {
    if (ramp !== R.ALU) return plain(ramp) ? 1 : panels(x, y, z);
    if (y < -0.9) { TX.ramp = R.WHITE; return panels(x, y, z); }
    const n = noise(x * 0.16 + 7, z * 0.2 + y * 0.18);
    TX.ramp = n > 0.55 ? R.SOIL : R.OLIVE;
    return panels(x, y, z) * (n > 0.55 ? 1 : n < 0.34 ? 0.85 : 1.2);
  },

  // Red brick with mortar, and the rock it was torn out of.
  brick: (x, y, z, ramp) => {
    if (ramp === R.RED) {
      const row = Math.floor(y / 0.8), along = (x + z) / 1.7 + (row & 1) * 0.5;
      if (y / 0.8 - row < 0.15 || frac(along) < 0.09) { TX.ramp = R.SOIL; return 0.95; }
      return 0.82 + hash2(row, Math.floor(along)) * 0.34;
    }
    if (ramp === R.SOIL) return 0.55 + noise(x * 0.5, y * 0.5 + z * 0.4) * 0.7 + noise(x * 2, z * 2) * 0.2;
    return 0.9 + noise(x * 0.9, y * 0.9 + z) * 0.2;
  },

  // Cut limestone.
  stone: (x, y, z, ramp) => {
    if (ramp === R.SOIL) return 0.55 + noise(x * 0.5, y * 0.5 + z * 0.4) * 0.7;
    if (ramp !== R.WHITE) return 1;
    return (frac(y / 1.6) < 0.08 || frac((x + z) / 2.6) < 0.05 ? 0.74 : 0.95) + noise(x * 0.7, y + z * 0.7) * 0.12;
  },
};

// For everything without a livery: just enough dirt not to look like plastic.
SKINS.plain = (x, y, z, ramp) => (plain(ramp) ? 1 : 0.91 + noise(x * 1.1 + z * 0.7, y * 1.1 + z) * 0.18);

export const skinFor = (model, part) => SKINS[part.skin || model.skin] || SKINS.plain;
