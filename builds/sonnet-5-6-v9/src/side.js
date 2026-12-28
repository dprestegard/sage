// Which side of the curtain this run is on. The engine is shared; everything
// that differs between America and the Soviet Union is read from SIDE.
// Modules that keep their own copy of something register with onSide().

export let SIDE = null;

const listeners = [];

export function onSide(fn) {
  listeners.push(fn);
  if (SIDE) fn(SIDE);
}

export function setSide(side) {
  SIDE = side;
  for (const fn of listeners) fn(side);
}
