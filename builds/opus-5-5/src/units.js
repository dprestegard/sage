// Bombers, airliners, ghost tracks, interceptors, BOMARCs, cities.
import { CX, CY, R } from './scope.js';
import { sfx } from './audio.js';
import { LINES, pick } from './text.js';

const TAU = Math.PI * 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const AIRLINES = ['ACME AIR', 'AIR DULUTH', 'NORTHSTAR', 'SKYWAY', 'TRANS-PRAIRIE', 'BLUEBIRD'];

export const makeCities = () => [
  { name: 'CHI', full: 'CHICAGO', x: 75, y: 204, alive: true },
  { name: 'DET', full: 'DETROIT', x: 126, y: 186, alive: true },
  { name: 'NYC', full: 'NEW YORK', x: 201, y: 228, alive: true },
  { name: 'BOS', full: 'BOSTON', x: 231, y: 192, alive: true },
];
export const makeBases = () => [
  { name: 'SELFRIDGE', short: 'SEL', x: 105, y: 159, planes: 2 },
  { name: 'OTIS', short: 'OTS', x: 249, y: 156, planes: 2 },
];
export const makeSams = () => [
  { name: 'KINCHELOE', short: 'KIN', x: 90, y: 120, ammo: 3, range: 105, reloadT: 0 },
  { name: 'MCGUIRE', short: 'MCG', x: 177, y: 252, ammo: 3, range: 105, reloadT: 0 },
];

function newTrack(game, kind, x, y) {
  return {
    id: game.nextId++, kind, x, y, vx: 0, vy: 0, speed: 0, alive: true,
    seen: false, sx: x, sy: y, seenAt: -99, iff: null, iffTimer: 0,
    alt: 0, callsign: '', life: 0, target: null,
  };
}

export function spawnBomber(game, angle) {
  const targets = game.cities.filter(c => c.alive);
  if (!targets.length) return;
  const a = angle ?? rand(TAU * 0.6, TAU * 0.9);
  const t = newTrack(game, 'bomber', CX + Math.cos(a) * (R - 1), CY + Math.sin(a) * (R - 1));
  t.target = pick(targets);
  t.speed = Math.min(18, 6 + game.level * 0.9) * rand(0.9, 1.1);
  t.alt = Math.round(rand(30, 45)) * 1000;
  game.tracks.push(t);
}

export function spawnAirliner(game) {
  const a = rand(0, TAU), b = a + Math.PI + rand(-0.7, 0.7);
  const t = newTrack(game, 'airliner', CX + Math.cos(a) * (R - 1), CY + Math.sin(a) * (R - 1));
  const tx = CX + Math.cos(b) * R, ty = CY + Math.sin(b) * R;
  const d = Math.hypot(tx - t.x, ty - t.y);
  t.speed = rand(9, 13.5);
  t.vx = ((tx - t.x) / d) * t.speed;
  t.vy = ((ty - t.y) / d) * t.speed;
  t.alt = Math.round(rand(15, 33)) * 1000;
  t.callsign = pick(AIRLINES) + ' ' + (rand(100, 999) | 0);
  game.tracks.push(t);
}

export function spawnGhost(game) {
  const a = rand(0, TAU), r = rand(22, R * 0.8);
  const t = newTrack(game, 'ghost', CX + Math.cos(a) * r, CY + Math.sin(a) * r);
  const h = rand(0, TAU);
  t.speed = rand(3, 7.5);
  t.vx = Math.cos(h) * t.speed;
  t.vy = Math.sin(h) * t.speed;
  t.life = rand(14, 24);
  game.tracks.push(t);
}

function cityHit(game, t) {
  const c = t.target;
  t.alive = false;
  c.alive = false;
  game.citiesLost++;
  game.explosions.push({ x: c.x, y: c.y, t: 0, dur: 2.2, r: 18 });
  sfx.cityHit();
  game.msg(LINES.city(c.full));
}

export function updateTracks(game, dt) {
  for (const t of game.tracks) {
    if (!t.alive) continue;
    if (t.kind === 'bomber') {
      if (!t.target.alive) {
        const alive = game.cities.filter(c => c.alive);
        if (!alive.length) { t.alive = false; continue; }
        t.target = alive.reduce((a, b) => (dist(t, a) < dist(t, b) ? a : b));
      }
      const dx = t.target.x - t.x, dy = t.target.y - t.y, d = Math.hypot(dx, dy);
      if (d < 3) { cityHit(game, t); continue; }
      t.vx = (dx / d) * t.speed;
      t.vy = (dy / d) * t.speed;
    } else if (t.kind === 'ghost') {
      t.vx += rand(-7.5, 7.5) * dt;
      t.vy += rand(-7.5, 7.5) * dt;
      if (Math.hypot(t.x - CX, t.y - CY) > R * 0.85) { t.vx += (CX - t.x) * 0.05 * dt; t.vy += (CY - t.y) * 0.05 * dt; }
      const sp = Math.hypot(t.vx, t.vy);
      if (sp > 7.5) { t.vx *= 7.5 / sp; t.vy *= 7.5 / sp; }
      t.life -= dt;
      if (t.life <= 0) t.alive = false;
    }
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    if (t.kind !== 'bomber' && Math.hypot(t.x - CX, t.y - CY) > R + 4) t.alive = false;
  }
  game.tracks = game.tracks.filter(t => t.alive);
}

export function nearestBase(game, t) {
  let best = null;
  for (const b of game.bases) if (b.planes > 0 && (!best || dist(b, t) < dist(best, t))) best = b;
  return best;
}

export function samFor(game, t) {
  let best = null;
  for (const s of game.sams)
    if (s.ammo > 0 && dist(s, t) <= s.range && (!best || dist(s, t) < dist(best, t))) best = s;
  return best;
}

export function dispatchF102(game, t) {
  const b = nearestBase(game, t);
  if (!b || !t.alive) return;
  b.planes--;
  game.weapons.push({ kind: 'f102', x: b.x, y: b.y, base: b, target: t, state: 'out', speed: 45, trail: [] });
  sfx.launch();
  game.msg(`${b.short}: F-102 SCRAMBLED ON T${t.id}.`);
}

export function fireBomarc(game, t) {
  const s = samFor(game, t);
  if (!s || !t.alive) return;
  s.ammo--;
  game.weapons.push({ kind: 'bomarc', x: s.x, y: s.y, target: t, state: 'out', speed: 82, fuel: 3.5, trail: [] });
  sfx.launch();
  game.msg(`${s.short}: BOMARC AWAY AT T${t.id}.`);
}

function resolve(game, w, t) {
  if (t.kind === 'ghost') {
    t.alive = false;
    game.ghostsShot++;
    game.msg(pick(LINES.ghost));
    sfx.miss();
    return;
  }
  const p = w.kind === 'f102' ? 0.8 : 0.7;
  if (Math.random() < p) {
    t.alive = false;
    game.explosions.push({ x: t.x, y: t.y, t: 0, dur: 1, r: 9 });
    sfx.boom();
    if (t.kind === 'bomber') {
      game.kills++;
      game.msg(pick(LINES.kill));
    } else {
      game.friendlyKills++;
      game.msg(LINES.friendly(t.callsign));
      sfx.friendlyDown();
    }
  } else {
    game.msg(pick(LINES.miss));
    sfx.miss();
  }
}

function moveToward(w, tx, ty, dt) {
  const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
  const step = w.speed * dt;
  if (d <= step + 2) { w.x = tx; w.y = ty; return true; }
  w.x += (dx / d) * step;
  w.y += (dy / d) * step;
  return false;
}

export function updateWeapons(game, dt) {
  for (const w of game.weapons) {
    w.trail.push({ x: Math.round(w.x), y: Math.round(w.y) });
    if (w.trail.length > 8) w.trail.shift();
    if (w.state === 'out') {
      if (!w.target.alive) {
        if (w.kind === 'f102') w.state = 'home'; else w.dead = true;
        continue;
      }
      if (moveToward(w, w.target.x, w.target.y, dt)) {
        resolve(game, w, w.target);
        if (w.kind === 'f102') w.state = 'home'; else w.dead = true;
      }
      if (w.kind === 'bomarc' && !w.dead) {
        w.fuel -= dt;
        if (w.fuel <= 0) { w.dead = true; game.msg('BOMARC RAN OUT OF FUEL AND ENTHUSIASM.'); }
      }
    } else if (w.state === 'home') {
      if (moveToward(w, w.base.x, w.base.y, dt)) { w.base.planes++; w.dead = true; }
    }
  }
  game.weapons = game.weapons.filter(w => !w.dead);

  for (const s of game.sams) {
    if (s.ammo >= 3) continue;
    s.reloadT += dt;
    if (s.reloadT >= 25) { s.ammo++; s.reloadT = 0; }
  }
}

export function updateExplosions(game, dt) {
  for (const e of game.explosions) e.t += dt;
  game.explosions = game.explosions.filter(e => e.t < e.dur);
}

export const score = game =>
  Math.max(0, Math.floor(game.time) * 2 + game.kills * 100 - game.friendlyKills * 300);
