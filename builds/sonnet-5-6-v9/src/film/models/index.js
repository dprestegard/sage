// Every model, built the first time somebody asks for it.

import { JETS } from './jets.js';
import { MISSILES } from './missiles.js';
import { TARGETS } from './targets.js';
import { BOSS_MODELS } from './bosses.js';

export const BUILDERS = { ...JETS, ...MISSILES, ...TARGETS, ...BOSS_MODELS };
export const GROUPS = { JETS, MISSILES, TARGETS, BOSSES: BOSS_MODELS };

const built = new Map();
export function getModel(key) {
  if (!built.has(key)) {
    const make = BUILDERS[key];
    if (!make) throw new Error('no model called ' + key);
    built.set(key, make());
  }
  return built.get(key);
}
