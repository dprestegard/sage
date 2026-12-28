// One simulation step, shared by the browser and the headless tools.

import { createGame, updateUnits, updateSweep } from './units.js';
import { updateCampaign, startNight } from './campaign.js';
import { updateBoss } from './bosses.js';
import { updateArsenal } from './arsenal.js';
import { updateGags } from './gags.js';
import { updatePhone } from './phone.js';
import { updateUfo } from './ufo.js';

export const COFFEE_RATE = 0.34;

export function newGame(seed, diffIndex) {
  const g = createGame(seed, diffIndex);
  startNight(g, 1);
  return g;
}

export const isOver = (g) => g.phase === 'lost' || g.phase === 'won';

export function stepGame(g, dt) {
  if (isOver(g) || g.phase === 'clear') return;
  // Coffee slows the world, never the player.
  const wdt = g.coffee > 0 ? dt * COFFEE_RATE : dt;
  g.nightTime += wdt;
  updateCampaign(g, wdt);
  updateBoss(g, wdt);
  updateUnits(g, wdt);
  updateUfo(g, wdt);
  updateArsenal(g, wdt, dt);
  updateGags(g, dt);
  updatePhone(g, dt);
  updateSweep(g, wdt);
}

export { startNight };
