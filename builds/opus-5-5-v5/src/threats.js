// The v5 enemies' special rules: static bombers and the computer's S-track fixes,
// missile carriers and their fast missiles, and raid formations that split.
// No DOM. Spawning is director.js's job; this module runs what's already in the air.

import {
  SCOPE, K, TUNE, emit, dist, bearing, angleDiff, aimTrack, spawnTrack, paintTrack,
  goalObj, goalAlive, darkRadar,
} from './units.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- static bombers

// Outlying radar sites close enough to hear a static bomber, whatever their state.
export function radarsInReach(g, t) {
  const out = [];
  g.radars.forEach((r, i) => {
    if (dist(r.x, r.y, t.x, t.y) <= TUNE.staticReach) out.push(i);
  });
  return out;
}

// The sites whose static line is showing right now. A knocked-out site, a site under
// repair and a site with a garbled modem link all lose their line.
export function staticLines(g, t) {
  return radarsInReach(g, t).filter((i) => !darkRadar(g, i) && g.effects.stale !== i);
}

export const fixNeed = (g) => TUNE.fixSweeps * TUNE.sweepPeriod * (g.ups.has('sorter') ? 0.5 : 1);

function updateStatic(g, t, dt) {
  if (t.located) return;
  if (g.effects.offline) {
    t.fixT = 0;
    return;
  }
  const reach = radarsInReach(g, t);
  const lines = staticLines(g, t);
  const sorter = g.ups.has('sorter');
  if (lines.length >= 2) {
    // A lost line pauses the fix, unless the Static Sorter is fitted.
    if (sorter || lines.length === reach.length) t.fixT += dt;
  } else if (!sorter) {
    t.fixT = 0;
  }
  if (t.fixT >= fixNeed(g)) {
    t.located = true;
    t.num = 'S' + t.num.slice(1);
    g.log.push({ type: 'sTrack', t: g.time, age: g.time - t.born, id: t.id });
    emit(g, 'sTrack', { track: t });
    paintTrack(g, t);
  }
}

// A core repair forgets every S track.
export function loseSTracks(g) {
  for (const t of g.tracks) {
    if (t.kind !== 'static') continue;
    if (t.located) {
      t.located = false;
      t.paints = [];
      t.num = 'T' + t.num.slice(1);
      if (g.selected && g.selected.kind === 'track' && g.selected.id === t.id) g.selected = null;
    }
    t.fixT = 0;
  }
}

// ---------------------------------------------------------------- carriers

function launchFromCarrier(g, t) {
  const target = goalObj(g, t.goal);
  if (!target || !goalAlive(g, t.goal)) return;
  const m = spawnTrack(g, {
    kind: 'fastmissile',
    x: t.x,
    y: t.y,
    toX: target.x,
    toY: target.y,
    speed: t.speed * TUNE.missileMul,
    goal: { ...t.goal },
    reply: 'NO REPLY',
  });
  t.launched = true;
  // Turn for home: back out the way it came.
  const ex = t.entry.x + (t.entry.x - SCOPE.cx) * 0.2;
  const ey = t.entry.y + (t.entry.y - SCOPE.cy) * 0.2;
  t.goal = { type: 'exit', x: ex, y: ey };
  aimTrack(t, ex, ey);
  g.stats.missilesLaunched++;
  g.log.push({ type: 'carrierLaunch', t: g.time, age: g.time - t.born, eta: m.remaining / m.speed, id: t.id });
  emit(g, 'carrierLaunch', { carrier: t, missile: m, x: t.x, y: t.y });
}

// ---------------------------------------------------------------- raids

// Pick somewhere new to go after a breakaway: whatever lies most nearly ahead and is
// far enough away to keep the first-threat rule.
function goalAhead(g, t, avoid) {
  const head = Math.atan2(t.vy, t.vx);
  const minD = t.speed * 9;
  let best = null;
  const consider = (type, i, o) => {
    if (avoid && avoid.type === type && avoid.i === i) return;
    const d = dist(t.x, t.y, o.x, o.y);
    const a = angleDiff(head, Math.atan2(o.y - t.y, o.x - t.x));
    const score = a * 120 + (d < minD ? 400 : 0) + d * 0.05;
    if (!best || score < best.score) best = { goal: { type, i }, o, score };
  };
  g.cities.forEach((c, i) => { if (c.alive) consider('city', i, c); });
  if (g.level >= 5) {
    g.sites.forEach((s, i) => { if (!s.out) consider('site', i, s); });
    g.bases.forEach((b, i) => { if (!b.out) consider('base', i, b); });
  }
  return best;
}

function updateRaidMember(g, t, dt) {
  const r = t.raid;
  if (t.raidState === 'formation') {
    if (g.time < r.splitTime) return;
    if (!r.split) {
      r.split = true;
      g.log.push({ type: 'raidSplit', t: g.time, raid: r.id, size: r.size });
      emit(g, 'raidSplit', { raid: r });
    }
    if (!t.turn) {
      t.raidState = 'free';
      return;
    }
    const c = Math.cos(t.turn);
    const s = Math.sin(t.turn);
    const vx = t.vx * c - t.vy * s;
    const vy = t.vx * s + t.vy * c;
    t.vx = vx;
    t.vy = vy;
    t.raidState = 'dogleg';
    t.doglegT = t.dogleg;
    t.remaining = 1e9;
    return;
  }
  if (t.raidState === 'dogleg') {
    t.doglegT -= dt;
    if (t.doglegT > 0) return;
    const pick = goalAhead(g, t, r.goal);
    t.raidState = 'free';
    if (!pick) {
      const o = goalObj(g, r.goal);
      if (o) aimTrack(t, o.x, o.y);
      t.goal = { ...r.goal };
      return;
    }
    t.goal = pick.goal;
    aimTrack(t, pick.o.x, pick.o.y);
  }
}

// ---------------------------------------------------------------- update

export function updateThreats(g, dt) {
  if (g.over) return;
  for (const t of [...g.tracks]) {
    if (!t.alive) continue;
    if (t.kind === 'static') updateStatic(g, t, dt);
    if (t.kind === 'carrier' && !t.launched && t.remaining <= t.launchDist) launchFromCarrier(g, t);
    if (t.raid) updateRaidMember(g, t, dt);
  }
}

// Is a static wedge showing with no S track yet? (for the STATIC note)
export const unlocatedStatic = (g) => g.tracks.some((t) => t.kind === 'static' && !t.located
  && Math.hypot(t.x - SCOPE.cx, t.y - SCOPE.cy) < SCOPE.r + 30);

export { TAU, bearing, K };
