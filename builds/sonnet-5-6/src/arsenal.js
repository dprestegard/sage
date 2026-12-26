// The toys: coffee (slow time), ping (see everything) and the big red button.
// DOM-free, like the rest of the simulation.

import {
  SCOPE, TAU, emit, dist, damage, isHostile, isAirborne, loseFighter, rimPoint,
  nuclearBlast, pushMissile, paintTrack, answerIff, removeTrack, bearing,
} from './units.js';

export const BIG = {
  punch: { name: 'SUNDAY PUNCH', hint: 'BIG BLASTS ON YOUR ENEMIES' },
  moose: { name: 'THE ATOMIC MOOSE', hint: 'HE DOES NOT CARE WHOSE JET' },
  degauss: { name: 'DEGAUSSER', hint: 'ZAPS THE SKY, BLINDS YOU A BIT' },
  salvo: { name: 'WHOLE APPROPRIATION', hint: 'A FREE MISSILE FOR EVERYONE' },
  doomsday: { name: 'DOOMSDAY CHARGE', hint: 'THE END OF THE ARGUMENT' },
};

export function useCoffee(g) {
  if (g.coffee > 0) return false;
  if (g.charges.coffee < 1) {
    emit(g, 'deny', { reason: 'NOCOFFEE' });
    return false;
  }
  g.charges.coffee--;
  g.coffee = g.ups.has('percolator') ? 10 : 6;
  g.stats.coffees++;
  emit(g, 'coffee');
  return true;
}

export function usePing(g, free = false) {
  if (!free) {
    if (g.charges.ping < 1) {
      emit(g, 'deny', { reason: 'NOPING' });
      return false;
    }
    g.charges.ping--;
    g.stats.pings++;
  }
  for (const t of g.tracks) {
    paintTrack(g, t);
    if (!t.iff) answerIff(g, t);
    // The deep scan sees through chaff and feathers.
    if (t.kind === 'goose') t.vis = 'GOOSE';
    else if (t.kind === 'ghost') t.vis = 'NOTHING';
    else if (t.kind === 'bomber' && t.boss === 'geese') t.vis = 'BOMBER';
  }
  emit(g, 'ping');
  return true;
}

export function fireBig(g) {
  const id = g.big;
  if (!id) return false;
  g.big = null;
  g.stats.bigFired++;
  emit(g, 'bigFire', { id });
  const foes = g.tracks.filter(isHostile);
  if (id === 'punch') {
    // Up to seven real targets, then one stray for Congress.
    const picks = foes.filter((t) => !t.shield).slice(0, 7);
    picks.forEach((t, i) => g.blasts.push({ id: t.id, x: t.x, y: t.y, t: 0.25 + i * 0.22 }));
    for (let k = picks.length; k < 4; k++) {
      const p = rimPoint(g.rng() * TAU, 40 + g.rng() * 130);
      g.blasts.push({ x: p.x, y: p.y, t: 0.25 + k * 0.22 });
    }
    const p = rimPoint(g.rng() * TAU, 30 + g.rng() * 140);
    g.blasts.push({ x: p.x, y: p.y, t: 0.25 + 7 * 0.22, stray: true });
  } else if (id === 'moose') {
    // In one side, through the thickest of them, and out the other.
    let aim = g.rng() * TAU;
    if (foes.length) {
      let best = -1;
      for (const t of foes) {
        const a = bearing(t.x, t.y);
        const n = foes.filter((o) => Math.abs(Math.atan2(Math.sin(bearing(o.x, o.y) - a), Math.cos(bearing(o.x, o.y) - a))) < 0.5).length;
        if (n > best) { best = n; aim = a; }
      }
    }
    const from = rimPoint(aim + Math.PI, SCOPE.r + 24);
    g.moose = { x: from.x, y: from.y, a: aim, t: 0, life: 6.2 };
  } else if (id === 'degauss') {
    g.degauss = { r: 0, hit: new Set() };
  } else if (id === 'salvo') {
    let n = 0;
    for (const t of foes) {
      if (t.shield || n >= 24) continue;
      const shots = Math.min(3, t.hp);
      for (let k = 0; k < shots; k++) {
        const site = g.sites[n % g.sites.length];
        pushMissile(g, site, t, false, { free: true, speed: 95 + k * 14 });
        n++;
      }
    }
  } else if (id === 'doomsday') {
    g.flags.doomsdayUsed = true;
    for (const t of [...g.tracks]) {
      if (!isHostile(t)) continue;
      t.shield = false;
      damage(g, t, 99, 'doomsday');
    }
  }
  return true;
}

export function updateArsenal(g, dt, realDt) {
  if (g.coffee > 0) g.coffee = Math.max(0, g.coffee - realDt);
  if (g.blackout > 0) g.blackout = Math.max(0, g.blackout - realDt);

  for (let i = g.blasts.length - 1; i >= 0; i--) {
    const b = g.blasts[i];
    const t = b.id !== undefined ? g.tracks.find((o) => o.id === b.id) : null;
    if (t) { b.x = t.x; b.y = t.y; }
    b.t -= dt;
    if (b.t > 0) continue;
    g.blasts.splice(i, 1);
    if (b.stray) nuclearBlast(g, b.x, b.y, 26);
    else {
      // Aimed blasts spare the innocent.
      emit(g, 'nuke', { x: b.x, y: b.y, enemies: 1, r: 24, small: true });
      for (const o of g.tracks.filter((o) => isHostile(o) && dist(o.x, o.y, b.x, b.y) <= 24 + o.size)) {
        if (o.alive) damage(g, o, o.boss && o.kind === 'boss' ? 2 : 99, 'punch');
      }
    }
  }

  const m = g.moose;
  if (m) {
    m.t += dt;
    const speed = (SCOPE.r * 2 + 48) / m.life;
    const wobble = Math.sin(m.t * 5) * 34;
    m.x += (Math.cos(m.a) * speed - Math.sin(m.a) * wobble) * dt;
    m.y += (Math.sin(m.a) * speed + Math.cos(m.a) * wobble) * dt;
    for (const t of [...g.tracks]) {
      if (!t.alive || !isHostile(t) || t.shield || dist(t.x, t.y, m.x, m.y) > 30 + t.size) continue;
      if (t.boss && t.kind === 'boss') {
        if (!m.hitBoss) { m.hitBoss = true; damage(g, t, 3, 'moose'); }
      } else damage(g, t, 99, 'moose');
    }
    for (const f of g.fighters) {
      if (isAirborne(f) && dist(f.x, f.y, m.x, m.y) < 20) loseFighter(g, f);
    }
    if (m.t >= m.life) g.moose = null;
  }

  const d = g.degauss;
  if (d) {
    d.r += 150 * dt;
    for (const t of [...g.tracks]) {
      if (!t.alive || d.hit.has(t.id) || dist(t.x, t.y, SCOPE.cx, SCOPE.cy) > d.r) continue;
      d.hit.add(t.id);
      if (t.boss && t.kind === 'boss') {
        if (!t.shield) damage(g, t, 2, 'degauss');
      } else if (t.kind === 'egg' || t.kind === 'saucer' || t.kind === 'hopper' || t.kind === 'drone') {
        damage(g, t, 99, 'degauss');
      } else if (t.kind === 'ghost') {
        removeTrack(g, t);
      } else if (t.kind === 'bomber' || t.kind === 'fast') {
        t.stun = 6;
      }
    }
    if (d.r > SCOPE.r + 40) {
      g.degauss = null;
      g.blackout = 3;
    }
  }
}
