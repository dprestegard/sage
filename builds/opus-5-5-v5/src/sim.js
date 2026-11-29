// One step of the whole simulation, shared by the browser and the headless tests.
// No DOM, audio or drawing.

import { createGame, updateUnits, updateSweep, updateAlarms } from './units.js';
import { createDirector, updateDirector, LEVEL_SECONDS } from './director.js';
import { createMachine, updateMachine } from './machine.js';
import { updateThreats } from './threats.js';

export function createSim(seed) {
  const g = createGame(seed);
  g.director = createDirector(g);
  const m = createMachine(g);
  return { g, m };
}

export function stepSim(g, m, dt) {
  if (g.over) return;
  updateDirector(g, g.director, dt);
  updateMachine(g, m, dt);
  updateUnits(g, dt);
  updateThreats(g, dt);
  updateSweep(g, dt);
  updateAlarms(g);
}

export const levelDue = (g) => !g.over && g.time >= g.level * LEVEL_SECONDS;

export { LEVEL_SECONDS };
