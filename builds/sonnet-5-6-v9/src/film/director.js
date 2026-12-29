// Decides what gets filmed. The console screen replays ordinary kills, with a
// rest between so it never becomes wallpaper; nuclear warheads jump the queue;
// bosses, the visitor and the argument-ender take the whole screen and stop
// the war while they do it.

import { rect, frame, AMBER } from '../render.js';
import { createIntercept } from './intercept.js';
import { createNukeFilm } from './nuke.js';
import { createDossier } from './dossier.js';

export const MONITOR = { x: 404, y: 288, w: 231, h: 109 };
const REST = 4.5;                  // seconds between console films
const NUKE_REST = 14;              // and between mushroom clouds, or they stop being news
const LEAD = 0.7;                  // the scope gets its bang before a full-screen film

const JETS = { 'F-102': 'f102', 'F-104': 'f104', 'F-106': 'f106', 'MIG-21': 'mig21', 'MIG-23': 'mig23', 'MIG-25': 'mig25' };

const AAM = { f102: 'aim4', f104: 'aim9', f106: 'aim4', mig21: 'k13', mig23: 'r23', mig25: 'r40' };

// What a contact looks like, as seen by the side that is shooting at it.
const TARGET = {
  usa: { bomber: 'tu95', fast: 'tu22', spy: 'yak', carrier: 'tu95k', cruise: 'as3' },
  ussr: { bomber: 'b52', fast: 'b58', spy: 'u2', carrier: 'b52h', cruise: 'hounddog' },
};
const DRONE = {
  usa: { command: 'escortSu', crawler: 'tractor', mother: 'orb', spinner: 'spinlet' },
  ussr: { command: 'escortUs', crawler: 'wagon', mother: 'cart', spinner: 'spinlet' },
};
export const BOSS = {
  usa: { command: 'kremlin', crawler: 'apartment', big: 'bigboris', bird: 'hen', spinner: 'spinner', mother: 'mothership' },
  ussr: { command: 'pentagon', crawler: 'house', big: 'fatsam', bird: 'eagle', spinner: 'spinner', mother: 'megamart' },
};
const ALIEN = new Set(['egg', 'saucer', 'hopper', 'abductor', 'impostor']);

export function targetKey(side, track) {
  if (track.kind === 'boss') return BOSS[side][track.boss] || null;
  if (track.kind === 'drone') return DRONE[side][track.boss] || null;
  if (track.kind === 'ufo') return 'saucer';
  if (track.kind === 'goose') return 'goose';
  if (ALIEN.has(track.kind)) return track.kind;
  return TARGET[side][track.kind] || null;
}
const samKey = (side, by, herc) => {
  if (by === 'west') return side === 'usa' ? 's75' : 'bomarc';
  if (herc) return side === 'usa' ? 'hercules' : 's200';
  return side === 'usa' ? 'bomarc' : 's75';
};
export function weaponSpec(side, by, how = {}) {
  if (by === 'fighter') return { jet: JETS[how.jet] || (side === 'usa' ? 'f106' : 'mig25') };
  return { weapon: samKey(side, by, how.herc) };
}

export function createDirector({ side, bossName, sound = () => {}, on = true }) {
  let seed = 1;
  const d = {
    on,
    monitor: null,               // {film, t}
    full: null,                  // {film, t}
    waiting: [],                 // full-screen films not yet started
    rest: 0,
    nukeRest: 0,
    last: null,                  // how the latest big contact was hit
  };

  const startMonitor = (film) => { d.monitor = { film, t: 0 }; };

  // An ordinary kill or hit on the console screen, if it is free.
  function offer(ev, hit, blocked) {
    if (blocked || d.monitor || d.rest > 0) return;
    const s = side();
    const target = targetKey(s, ev.track);
    if (!target || ev.track.kind === 'goose') return;
    const who = weaponSpec(s, ev.by, ev.how);
    startMonitor(createIntercept({ side: s, target, ...who, pts: ev.pts, chain: ev.chain, hit, seed: seed++ }, MONITOR.w, MONITOR.h));
  }

  function queueFull(spec, make) {
    d.waiting.push({ film: make(spec), wait: LEAD });
    d.monitor = null;
  }

  // Called for every event the simulation emits. `blocked`: the console screen
  // is wanted for something else.
  d.event = (ev, blocked) => {
    if (!d.on) return;
    const s = side();
    switch (ev.type) {
      case 'kill': {
        const t = ev.track;
        if (t.kind === 'boss' || t.boss === 'geese') {
          // The escorts that die with their boss do not count as the killer.
          if (ev.by !== 'boss') d.last = { by: ev.by, how: ev.how, pts: ev.pts };
          if (t.kind === 'boss') return;
        }
        if (ev.by === 'fighter' || ev.by === 'missile' || ev.by === 'west') offer(ev, 'kill', blocked);
        else if (ev.by === 'chain' && d.monitor && d.monitor.film.kind === 'intercept') d.monitor.film.spec.chain = Math.max(d.monitor.film.spec.chain || 0, ev.chain);
        break;
      }
      case 'bossHit':
        if (ev.by === 'fighter' || ev.by === 'missile' || ev.by === 'west') offer(ev, 'damage', blocked);
        break;
      case 'nuke': {
        // A warhead may barge in on an ordinary replay, not on another warhead.
        if (ev.small || blocked || d.nukeRest > 0 || (d.monitor && d.monitor.film.kind === 'nuke')) return;
        const targets = (ev.kinds || []).map((t) => targetKey(s, t)).filter(Boolean);
        startMonitor(createNukeFilm({ side: s, targets, count: ev.enemies, seed: seed++ }));
        break;
      }
      case 'bossDown': {
        if (ev.escaped || ev.swatted) return;
        const geese = ev.id === 'geese';
        const model = geese ? TARGET[s].bomber : BOSS[s][ev.id];
        if (!model) return;
        const how = d.last || { by: 'missile' };
        const who = how.by === 'fighter' || how.by === 'missile' || how.by === 'west' || how.by === 'nuke' ? how.by : 'missile';
        const spec = weaponSpec(s, who === 'nuke' ? 'missile' : who, who === 'nuke' ? { herc: true } : how.how);
        const weapon = spec.jet ? AAM[spec.jet] : spec.weapon;
        queueFull({ side: s, model, weapon, title: bossName(ev.id), report: geese ? 'geese' : null, pts: 1500, seed: seed++ }, createDossier);
        d.last = null;
        break;
      }
      case 'ufoDown': {
        const spec = weaponSpec(s, ev.by === 'fighter' ? 'fighter' : 'missile', ev.how);
        const weapon = spec.jet ? AAM[spec.jet] : ev.by === 'nuke' ? samKey(s, 'missile', true) : spec.weapon;
        queueFull({ side: s, model: 'saucer', weapon, title: 'THE VISITOR', report: 'saucer', pts: 1000, seed: seed++ }, createDossier);
        break;
      }
      case 'bigFire':
        if (ev.id === 'doom') queueFull({ side: s, seed: seed++ }, (spec) => createNukeFilm(spec, true));
        break;
      default:
    }
  };

  const run = (slot, dt) => {
    const before = slot.t;
    slot.t += dt;
    for (const c of slot.film.cues || []) if (c.at >= before && c.at < slot.t) sound(c.name);
  };

  d.update = (dt, blocked) => {
    if (d.nukeRest > 0) d.nukeRest -= dt;
    if (d.full) {
      run(d.full, dt);
      if (d.full.t >= d.full.film.duration) d.full = null;
      return;
    }
    if (d.waiting.length) {
      d.waiting[0].wait -= dt;
      if (d.waiting[0].wait <= 0) { d.full = { film: d.waiting.shift().film, t: 0 }; d.monitor = null; return; }
    }
    if (d.monitor) {
      if (blocked) d.monitor = null;
      else run(d.monitor, dt);
      if (d.monitor && d.monitor.t >= d.monitor.film.duration) {
        if (d.monitor.film.kind === 'nuke') d.nukeRest = NUKE_REST;
        d.monitor = null;
        d.rest = REST;
      }
    } else if (d.rest > 0) d.rest -= dt;
  };

  d.drawMonitor = () => {
    if (!d.monitor) return false;
    const { x, y, w, h } = MONITOR;
    rect(x, y, w, h + 1, 0);
    d.monitor.film.show(d.monitor.t, x, y);
    frame(x - 1, y - 1, w + 2, h + 2, AMBER);
    return true;
  };

  // Returns the palette the frame should be shown through.
  d.drawFull = () => {
    d.full.film.show(d.full.t, 0, 0);
    return d.full.film.pal || 'tube';
  };

  // A click or a key during a full-screen film. The first half second is
  // ignored, so a finger already on its way down does not eat the picture.
  d.skip = () => {
    if (!d.full) return false;
    if (d.full.t > 0.6) d.full = null;
    return true;
  };
  d.clickMonitor = (x, y) => {
    const m = MONITOR;
    if (!d.monitor || x < m.x || y < m.y || x >= m.x + m.w || y >= m.y + m.h) return false;
    if (d.monitor.film.kind === 'nuke') d.nukeRest = NUKE_REST;
    d.monitor = null;
    d.rest = REST;
    return true;
  };
  d.toggle = () => {
    d.on = !d.on;
    if (!d.on) d.clear();
    return d.on;
  };
  d.clear = () => {
    d.monitor = null;
    d.full = null;
    d.waiting.length = 0;
    d.rest = 0;
    d.nukeRest = 0;
    d.last = null;
  };
  return d;
}
