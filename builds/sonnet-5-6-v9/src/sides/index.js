// The two sides. Importing this and calling chooseSide() is all it takes to
// change which country the engine is defending.

import { setSide } from '../side.js';
import usa from './usa.js';
import ussr from './ussr.js';

export const SIDES = { usa, ussr };

export function chooseSide(id) {
  setSide(SIDES[id] || SIDES.usa);
}
