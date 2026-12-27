// The week: night set-up, wave spawning, the set pieces (spy planes, missile
// carriers, abductors, impostors) and the hand-over to each night's boss.

import {
  SCOPE, TAU, TUNE, NIGHT_TUNE, emit, spawnTrack, dist, plotCourse, rimPoint, baseSpeed,
  isHostile, isAlienKind, hoverPoint,
} from './units.js';
import { spawnBoss } from './bosses.js';
import { resetGags } from './gags.js';
import { resetPhone } from './phone.js';

export const MIN_TRAVEL = 27;   // seconds from appearing to reaching a city

export function startNight(g, n) {
  g.night = n;
  g.nightTime = 0;
  g.phase = 'wave';
  g.phaseT = 0;
  g.tracks = [];
  g.missiles = [];
  g.shrapnel = [];
  g.blasts = [];
  g.moose = null;
  g.degauss = null;
  g.blackout = 0;
  g.coffee = 0;
  g.selected = null;
  g.boss = null;
  g.combo = 0;
  g.comboT = 0;
  for (const f of g.fighters) {
    f.state = 'ready';
    f.targetId = null;
    f.x = g.bases[f.base].x;
    f.y = g.bases[f.base].y;
  }
  g.missileStock = g.missileMax;
  const charges = g.diff.charges + g.chargeBonus;
  g.charges = { coffee: charges + (g.ups.has('samovar') ? 1 : 0), ping: charges + g.nextPing };
  g.nextPing = 0;

  // The Party rebuilds one lost city between nights.
  if (n > 1) {
    const dead = g.cities.find((c) => !c.alive);
    if (dead) {
      dead.alive = true;
      dead.hp = g.ups.has('masks') ? 2 : 1;
      emit(g, 'rebuilt', { city: dead });
    }
  }

  const T = NIGHT_TUNE[n - 1];
  g.director = {
    wait: n === 1 ? 2 : 4,      // seconds until the next attacker
    airlinerAt: n === 1 ? 11 : 6,
    airliners: 0,
    spawned: 0,
    sinceRaid: 2,
    tight: false,
    fastShown: false,
    spyAt: [...T.spyAt],
    carrierAt: [...T.carrierAt],
    abductAt: [...T.abductAt],
    impostorAt: [...T.impostorAt],
  };
  resetGags(g);
  resetPhone(g);
  emit(g, 'nightStart', { night: n });
}

function travelFor(g, speed) {
  // At high speeds the scope is only so big; the reaction time still holds.
  const course = plotCourse(g, speed, MIN_TRAVEL);
  return { course, speed: Math.min(speed, course.d / MIN_TRAVEL) };
}

function reply(g) {
  return g.rng() < 0.18 ? 'GARBLED' : 'NO REPLY';
}

const MOVES = { saucer: 'weave', hopper: 'hop', impostor: 'jitter' };

// One attacker, or a tight V of them that later splits up.
export function spawnAttackers(g, { kind = 'bomber', size = 1, spread = 14, split = false, forceReply } = {}) {
  const fast = kind === 'fast';
  const alien = isAlienKind(kind);
  const want = baseSpeed(g) * (0.95 + g.rng() * 0.1) * (fast ? TUNE.fastMul : alien ? 1.05 : 1);
  const { course, speed } = travelFor(g, want);
  const dew = g.ups.has('dew') ? TUNE.dewExtra : 0;
  const p = rimPoint(course.a, SCOPE.r - 5 + dew);
  const c = g.cities[course.city];
  const goal = kind === 'abductor' ? hoverPoint(c) : c;
  const d = dist(p.x, p.y, goal.x, goal.y);
  const ux = (goal.x - p.x) / d;
  const uy = (goal.y - p.y) / d;
  const made = [];
  for (let k = 0; k < size; k++) {
    const side = size === 1 ? 0 : k - (size - 1) / 2;
    const back = Math.abs(side) * 7;
    const x = p.x - ux * back - uy * side * spread;
    const y = p.y - uy * back + ux * side * spread;
    made.push(spawnTrack(g, {
      kind,
      x, y,
      toX: goal.x - uy * side * spread,
      toY: goal.y + ux * side * spread,
      city: course.city,
      speed,
      move: MOVES[kind] || 'straight',
      reply: kind === 'impostor' ? 'FRIEND' : alien ? 'BEEP'
        : forceReply || (fast || kind === 'carrier' || size > 1 ? 'NO REPLY' : reply(g)),
      splitAt: split && side !== 0 ? d * (0.42 + g.rng() * 0.2) : 0,
    }));
  }
  g.director.spawned += size;
  if (fast) emit(g, 'fast', { track: made[0] });
  if (kind === 'saucer' || kind === 'hopper') emit(g, 'saucer', { track: made[0] });
  if (kind === 'carrier') emit(g, 'carrier', { track: made[0] });
  if (kind === 'abductor') emit(g, 'abductor', { track: made[0] });
  if (kind === 'impostor') emit(g, 'impostor', { track: made[0] });
  return made;
}

export function spawnSpy(g) {
  const a = g.rng() * TAU;
  const p = rimPoint(a, TUNE.spyRadius);
  const t = spawnTrack(g, {
    kind: 'spy', x: p.x, y: p.y, toX: p.x + 1, toY: p.y, speed: baseSpeed(g) * 1.5,
    move: 'arc', ang: a, dir: g.rng() < 0.5 ? 1 : -1, noHistory: true, reply: 'NO REPLY',
  });
  emit(g, 'spy', { track: t });
  return t;
}

export function spawnAirliner(g, { answer, landing } = {}) {
  const speed = baseSpeed(g) * (0.85 + g.rng() * 0.28);
  const r = answer || (g.rng() < 0.2 ? 'GARBLED' : 'FRIEND');
  const toCity = landing !== undefined ? landing : g.rng() < 0.3;
  const alive = g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);
  if (toCity && alive.length) {
    const { c, i } = alive[Math.floor(g.rng() * alive.length)];
    const away = Math.atan2(SCOPE.cy - c.y, SCOPE.cx - c.x) + (g.rng() - 0.5) * 2.2;
    const p = rimPoint(away);
    return spawnTrack(g, { kind: 'airliner', x: p.x, y: p.y, toX: c.x, toY: c.y, speed, city: i, reply: r });
  }
  const a = g.rng() * TAU;
  const p = rimPoint(a);
  const q = rimPoint(a + Math.PI + (g.rng() - 0.5) * 1.5, SCOPE.r - 3);
  return spawnTrack(g, { kind: 'airliner', x: p.x, y: p.y, toX: q.x, toY: q.y, speed, reply: r });
}

function spawnWave(g) {
  const d = g.director;
  const T = NIGHT_TUNE[g.night - 1];
  const saucerRate = g.flags.plan === 'self' && g.night === 5 ? T.saucer * 0.6
    : g.flags.plan === 'marshal' && g.night === 5 ? Math.min(0.8, T.saucer * 1.5) : T.saucer;
  const alien = g.night === 4 && d.spawned < 2 ? true : g.rng() < saucerRate;
  let size = 1;

  if (alien) {
    const hop = g.nightTime > 35 && g.rng() < 0.28;
    if (!hop && g.nightTime > 45 && g.rng() < 0.2) {
      size = 3;
      spawnAttackers(g, { kind: 'saucer', size: 3, spread: 15 });
    } else spawnAttackers(g, { kind: hop ? 'hopper' : 'saucer' });
  } else {
    const fastOut = g.tracks.filter((t) => t.kind === 'fast').length;
    const fastCap = g.night >= 5 ? 2 : 1;
    if (g.night === 3 && !d.fastShown && g.nightTime > 34) {
      d.fastShown = true;
      spawnAttackers(g, { kind: 'fast' });
    } else if (T.raid && d.sinceRaid >= 2 && g.rng() < T.raid) {
      size = 3;
      spawnAttackers(g, { size: 3, split: true });
      emit(g, 'raid');
    } else if (T.fast && fastOut < fastCap && g.rng() < T.fast) {
      spawnAttackers(g, { kind: 'fast' });
    } else {
      // The very first bomber of the week answers clearly, to teach the easy case.
      spawnAttackers(g, { forceReply: g.night === 1 && d.spawned === 0 ? 'NO REPLY' : undefined });
    }
  }
  d.sinceRaid = size > 1 ? 0 : d.sinceRaid + 1;
  return size;
}

// The scheduled visitors of the night.
function setPieces(g) {
  const d = g.director;
  const due = (list) => {
    if (!list.length || g.nightTime < list[0]) return false;
    list.shift();
    return true;
  };
  if (due(d.spyAt)) spawnSpy(g);
  if (due(d.carrierAt)) spawnAttackers(g, { kind: 'carrier' });
  if (due(d.abductAt)) spawnAttackers(g, { kind: 'abductor' });
  if (due(d.impostorAt)) spawnAttackers(g, { kind: 'impostor' });
}

export function updateCampaign(g, dt) {
  if (g.phase === 'lost' || g.phase === 'won' || g.phase === 'clear') return;
  const d = g.director;
  const T = NIGHT_TUNE[g.night - 1];
  g.phaseT += dt;

  const boss = g.boss && g.boss.id;
  const spawning = g.phase === 'wave' || (g.phase === 'boss' && (boss === 'sam' || boss === 'eagle'));
  if (spawning) {
    d.wait -= dt / g.diff.interval / (g.phase !== 'boss' ? 1 : boss === 'sam' ? 4.5 : 4);
    if (d.wait <= 0) {
      const size = spawnWave(g);
      d.wait += (size === 1 ? 1 : size * 0.8) * T.bomber * (0.85 + g.rng() * 0.3);
    }
  }
  if (g.phase === 'wave') setPieces(g);

  // Monday's lesson in chain reactions: two bombers close together.
  if (g.night === 1 && !d.tight && g.nightTime > 50 && g.phase === 'wave') {
    d.tight = true;
    spawnAttackers(g, { size: 2, spread: 13, forceReply: 'NO REPLY' });
    emit(g, 'tight');
    d.wait += T.bomber;
  }

  if (g.phase !== 'mop' && g.nightTime >= d.airlinerAt) {
    if (g.tracks.filter((t) => t.kind === 'airliner').length < 3) {
      if (g.night === 1 && d.airliners === 0) spawnAirliner(g, { answer: 'FRIEND', landing: false });
      else if (g.night === 1 && d.airliners === 1) spawnAirliner(g, { answer: 'GARBLED', landing: true });
      else spawnAirliner(g);
      d.airliners++;
    }
    d.airlinerAt = g.nightTime + T.airliner * (0.8 + g.rng() * 0.45);
  }

  if (g.phase === 'wave' && g.nightTime >= T.wave) {
    g.phase = 'calm';
    g.phaseT = 0;
    emit(g, 'waveEnd');
  } else if (g.phase === 'calm' && g.phaseT >= 6
    // The big one waits for the stragglers, within reason.
    && (g.phaseT >= 24 || g.tracks.filter((t) => isHostile(t) && !t.leaving).length <= 1)) {
    g.phase = 'boss';
    g.phaseT = 0;
    spawnBoss(g);
  } else if (g.phase === 'boss' && g.boss && g.boss.done) {
    g.phase = 'mop';
    g.phaseT = 0;
  } else if (g.phase === 'mop') {
    const busy = g.tracks.some((t) => isHostile(t) && !t.leaving) || g.shrapnel.length || g.blasts.length;
    if (g.phaseT > 3 && (!busy || g.phaseT > 18)) {
      if (g.night === 5) {
        g.phase = 'won';
        g.won = true;
        emit(g, 'win');
      } else {
        g.phase = 'clear';
        emit(g, 'nightClear', { night: g.night });
      }
    }
  }
}
