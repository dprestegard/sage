// Faces on the console and on the cards. Which cast depends on the side.

import { rect, sprite, AMBER, DIM, BG } from './render.js';
import { onSide } from './side.js';

export let CAST = {};
let faces = {};
let fallback = null;

onSide((side) => {
  CAST = side.cast;
  faces = side.faces;
  fallback = side.faces[side.boss];
});

export function drawPortrait(who, x, y, scale = 4) {
  const w = 16 * scale;
  const h = 18 * scale;
  rect(x - 3, y - 3, w + 6, h + 6, AMBER);
  rect(x - 2, y - 2, w + 4, h + 4, BG);
  for (let j = 0; j < h; j += 5) rect(x, y + j, w, 1, DIM);
  sprite(faces[who] || fallback, x, y, scale);
}
