// One boss per night. Each has a single trick the card tells you about. The
// last two nights depend on whether anybody shot the visitor: if not, the
// other side sends its own monsters; if so, somebody else does.

import {
  SCOPE, TAU, HQ, emit, spawnTrack, removeTrack, trackById, killTrack, plotCourse, rimPoint,
  baseSpeed, dist, aimAt, pushMissile, clampToScope, isHostile, hoverPoint,
} from './units.js';

export const bossIdFor = (g, night) => [
  'big', 'geese', 'bird', g.provoked ? 'spinner' : 'command', g.provoked ? 'mother' : 'crawler',
][night - 1];

// The two shielded cores with guards, and the two that walk to the radar site.
const ringed = (id) => id === 'spinner' || id === 'command';
const last = (id) => id === 'mother' || id === 'crawler';

const BIRD_ORBIT = 0.74;

const aliveCities = (g) => g.cities.map((c, i) => ({ c, i })).filter((o) => o.c.alive);

// Spawn a single big contact heading for a city, coming from far away.
function bigContact(g, id, { hp, speed, travel, size, shield }) {
  const course = plotCourse(g, speed, travel);
  const p = rimPoint(course.a);
  const c = g.cities[course.city];
  return spawnTrack(g, {
    kind: 'boss', boss: id, x: p.x, y: p.y, toX: c.x, toY: c.y, city: course.city,
    speed, hp: Math.round(hp * g.diff.boss), size, live: true, shield,
    reply: id === 'spinner' ? 'BEEP' : 'NO REPLY',
  });
}

function addDrones(g, core, n, radius, spin) {
  const drones = [];
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    const x = core.x + Math.cos(a) * radius;
    const y = core.y + Math.sin(a) * radius;
    const t = spawnTrack(g, {
      kind: 'drone', boss: core.boss, x, y, toX: x + 1, toY: y, speed: 1, live: true,
      move: 'orbit', size: 3, noHistory: true,
      earthly: core.boss === 'command' || core.boss === 'crawler',
      reply: core.boss === 'spinner' || core.boss === 'mother' ? 'BEEP' : 'NO REPLY',
    });
    drones.push({ id: t.id, a });
  }
  g.boss.drones = drones;
  g.boss.radius = radius;
  g.boss.spin = spin;
}

export function spawnBoss(g) {
  const id = bossIdFor(g, g.night);
  const b = { id, t: 0, core: null, drones: [], radius: 0, spin: 0, phase: 1, timer: 4, done: false, x: SCOPE.cx, y: SCOPE.cy };
  g.boss = b;
  const speed = baseSpeed(g);

  if (id === 'big') {
    b.core = bigContact(g, id, { hp: 9, speed: speed * 0.52, travel: 86, size: 12 }).id;
  } else if (id === 'geese') {
    const s = speed * 0.62;
    const course = plotCourse(g, s, 68, SCOPE.r - 56);
    const c = g.cities[course.city];
    const apex = rimPoint(course.a, SCOPE.r - 56);
    const d = dist(apex.x, apex.y, c.x, c.y);
    const ux = (c.x - apex.x) / d;
    const uy = (c.y - apex.y) / d;
    const mirror = g.rng() < 0.5 ? 1 : -1;
    const bombers = new Set([-4, -3, 0, 2, 3].map((i) => i * mirror));
    for (let i = -5; i <= 5; i++) {
      const x = apex.x - ux * Math.abs(i) * 9 - uy * i * 13;
      const y = apex.y - uy * Math.abs(i) * 9 + ux * i * 13;
      const bomber = bombers.has(i);
      spawnTrack(g, {
        kind: bomber ? 'bomber' : 'goose', boss: id, x, y, toX: c.x, toY: c.y, city: course.city,
        speed: s, live: true, move: bomber ? 'straight' : 'goose', reply: 'NO REPLY',
      });
    }
  } else if (id === 'bird') {
    const a = g.rng() * TAU;
    const p = rimPoint(a, SCOPE.r * BIRD_ORBIT);
    const t = spawnTrack(g, {
      kind: 'boss', boss: id, x: p.x, y: p.y, toX: p.x + 1, toY: p.y, speed: speed * 2, live: true,
      move: 'orbit', hp: Math.round(8 * g.diff.boss), size: 12, noHistory: true,
    });
    b.core = t.id;
    b.a = a;
    b.dir = g.rng() < 0.5 ? 1 : -1;
  } else if (ringed(id)) {
    const core = bigContact(g, id, { hp: 8, speed: speed * 0.45, travel: 90, size: 12, shield: true });
    b.core = core.id;
    addDrones(g, core, 4, 23, 0.8);
  } else {
    const a = g.rng() * TAU;
    const p = rimPoint(a, SCOPE.r - 12);
    const travel = g.flags.plan === 'slow' ? 165 : 122;
    const core = spawnTrack(g, {
      kind: 'boss', boss: id, x: p.x, y: p.y, toX: HQ.x, toY: HQ.y, city: -2,
      speed: (SCOPE.r - 12) / travel, hp: Math.round(22 * g.diff.boss), size: 26, live: true, shield: true,
    });
    b.core = core.id;
    addDrones(g, core, 6, 36, 0.45);
  }
  emit(g, 'bossSpawn', { id });
}

export const bossCore = (g) => (g.boss && g.boss.core ? trackById(g, g.boss.core) : null);

function layEgg(g, core) {
  const far = aliveCities(g).filter((o) => dist(o.c.x, o.c.y, core.x, core.y) > 130);
  if (!far.length) return false;
  const o = far[Math.floor(g.rng() * far.length)];
  spawnTrack(g, {
    kind: 'egg', x: core.x, y: core.y, toX: o.c.x, toY: o.c.y, city: o.i,
    speed: baseSpeed(g) * 2.1, live: true, noHistory: true,
  });
  emit(g, 'egg', { x: core.x, y: core.y });
  return true;
}

// What comes out of the last one: saucers and the odd abductor, or bombers.
function disgorge(g, core) {
  const list = aliveCities(g);
  if (!list.length) return;
  const o = list[Math.floor(g.rng() * list.length)];
  const roll = g.rng();
  const alien = core.boss === 'mother';
  const kind = !alien ? (roll < 0.25 ? 'fast' : 'bomber')
    : roll < 0.25 && !g.tracks.some((t) => t.kind === 'abductor') ? 'abductor' : 'saucer';
  const goal = kind === 'abductor' ? hoverPoint(o.c) : o.c;
  spawnTrack(g, {
    kind, x: core.x, y: core.y, toX: goal.x, toY: goal.y, city: o.i,
    speed: baseSpeed(g) * 0.9, reply: alien ? 'BEEP' : 'NO REPLY',
    move: kind === 'saucer' ? 'weave' : 'straight', noHistory: true,
  });
  emit(g, 'disgorge', { x: core.x, y: core.y });
}

function finish(g) {
  const b = g.boss;
  b.done = true;
  // A boss swatted by the visitor's wake is nobody's trophy, nor is one that got through.
  if (!b.swatted && !b.escaped) {
    g.stats.bosses++;
    g.score += 1500;
  }
  for (const d of b.drones) {
    const t = trackById(g, d.id);
    if (t && b.escaped) removeTrack(g, t);
    else if (t) killTrack(g, t, 'boss');
  }
  if (b.id === 'geese') {
    for (const t of g.tracks) {
      if (t.boss !== 'geese') continue;
      // Geese that survived fly off, offended.
      const away = Math.atan2(t.y - SCOPE.cy, t.x - SCOPE.cx);
      const p = rimPoint(away, SCOPE.r + 30);
      t.city = -1;
      t.speed = 14;
      t.live = false;
      aimAt(t, p.x, p.y);
    }
  }
  emit(g, 'bossDown', { id: b.id, x: b.x, y: b.y, swatted: !!b.swatted, escaped: !!b.escaped });
}

export function updateBoss(g, dt) {
  const b = g.boss;
  if (!b || b.done || g.phase === 'lost') return;
  b.t += dt;

  if (b.id === 'geese') {
    const parts = g.tracks.filter((t) => t.boss === 'geese' && t.kind === 'bomber');
    if (parts.length) {
      b.x = parts[0].x;
      b.y = parts[0].y;
    } else finish(g);
    return;
  }

  const core = bossCore(g);
  if (!core) {
    finish(g);
    return;
  }

  if (b.id === 'bird') {
    b.a += b.dir * 0.055 * dt;
    const p = rimPoint(b.a, SCOPE.r * BIRD_ORBIT);
    core.vx = (p.x - core.x) / Math.max(dt, 0.001);
    core.vy = (p.y - core.y) / Math.max(dt, 0.001);
    core.x = core.bx = p.x;
    core.y = core.by = p.y;
    b.timer -= dt;
    const eggs = g.tracks.filter((t) => t.kind === 'egg').length;
    if (b.timer <= 0) {
      if (eggs < 2 && layEgg(g, core)) b.timer = 14;
      else b.timer = 2;
    }
  }
  b.x = core.x;
  b.y = core.y;

  // Orbiting guards follow the core.
  let guards = 0;
  for (const d of b.drones) {
    const t = trackById(g, d.id);
    if (!t) continue;
    guards++;
    d.a += b.spin * dt;
    t.x = t.bx = core.x + Math.cos(d.a) * b.radius;
    t.y = t.by = core.y + Math.sin(d.a) * b.radius;
  }
  if (core.shield && b.drones.length && !guards) {
    core.shield = false;
    b.phase = 2;
    b.timer = 4;
    emit(g, 'shieldDown', { id: b.id, x: core.x, y: core.y });
    // The signature from Wednesday arrives once its belly is showing.
    if (last(b.id) && g.flags.doomsday) {
      g.big = 'doom';
      emit(g, 'bigReady', { id: 'doom' });
    }
  }

  if (b.id === 'big' && b.phase === 1 && core.hp <= Math.ceil(core.maxHp / 2)) {
    b.phase = 2;
    const c = g.cities[core.city];
    const ux = core.vx / core.speed;
    const uy = core.vy / core.speed;
    for (const side of [-1, 1]) {
      const p = clampToScope(core.x - uy * side * 30, core.y + ux * side * 30);
      spawnTrack(g, {
        kind: 'bomber', x: p.x, y: p.y, toX: c.x, toY: c.y, city: core.city,
        speed: baseSpeed(g) * 0.9, noHistory: true,
      });
    }
    for (let k = 0; k < 3; k++) {
      const p = clampToScope(core.x + (g.rng() - 0.5) * 70, core.y + (g.rng() - 0.5) * 70);
      spawnTrack(g, {
        kind: 'ghost', x: p.x, y: p.y, toX: c.x, toY: c.y, city: core.city,
        speed: baseSpeed(g) * (0.7 + g.rng() * 0.5), noHistory: true,
      });
    }
    emit(g, 'bossPhase', { id: b.id, text: 'CHAFF! AND FRIENDS!', x: core.x, y: core.y });
  }

  if (last(b.id) && b.phase >= 2) {
    b.timer -= dt;
    if (b.timer <= 0) {
      const gap = g.flags.plan === 'war' ? 7 : g.flags.plan === 'self' ? 13 : 9.5;
      if (g.tracks.filter(isHostile).length < 6) disgorge(g, core);
      b.timer = gap * g.diff.interval;
    }
    if (b.phase === 2 && core.hp <= Math.ceil(core.maxHp / 2)) {
      b.phase = 3;
      if (g.flags.trust >= 2 && !g.flags.reported) {
        // Help from the far side of the world.
        const a = Math.atan2(core.y - SCOPE.cy, core.x - SCOPE.cx) + Math.PI;
        for (let k = 0; k < 3; k++) {
          const p = rimPoint(a + (k - 1) * 0.3, SCOPE.r - 3);
          pushMissile(g, p, core, false, { free: true, west: true, speed: 48 + k * 9 });
        }
        emit(g, 'westHelp', { id: b.id });
      } else {
        const text = { mother: 'IT IS ANGRY NOW', crawler: 'MOVING DAY!' }[b.id];
        emit(g, 'bossPhase', { id: b.id, text, x: core.x, y: core.y });
      }
    }
  }
}
