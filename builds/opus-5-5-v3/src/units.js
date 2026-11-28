// Tracks (bombers, fast high-altitude bombers, airliners, USAF traffic, ghosts), interceptors,
// missiles, missile sites, cities, and how they all collide. No DOM access.
import { SC, TAU, rand, pick, dist, clamp } from './config.js';
import { line } from './text.js';

export const KINDS = {
  bomber: { speed: 1.8, kt: 470, alt: [36, 41], hostile: true, vid: ['TU-16 BADGER', 'TU-95 BEAR', 'M-4 BISON'] },
  fast: { speed: 3.3, kt: 1150, alt: [55, 59], hostile: true, vid: ['M-50 BOUNDER'] },
  airliner: { speed: 1.3, kt: 300, alt: [18, 24], hostile: false, vid: ['DC-6 AIRLINER', 'CONSTELLATION', 'STRATOCRUISER'] },
  usaf: { speed: 2.0, kt: 420, alt: [28, 33], hostile: false, vid: ['B-47 (OURS)', 'KC-97 (OURS)'] },
  ghost: { speed: 1.8, kt: 470, alt: [30, 44], hostile: false, vid: ['NOTHING THERE'] },
};

export const COST = { f102: 38500, f106: 61000, bomarc: 1200000, nike: 2600000, tube: 4400, core: 12000, link: 2000, call: 0.35, airliner: 9000000 };

export const fighterName = (G) => (G.upg.f106 ? 'F-106' : 'F-102');
export const missileName = (G) => (G.upg.nike ? 'NIKE-H' : 'BOMARC');
const FIGHTER = { 'F-102': { speed: 5.0, fuel: 70, pk: 0.8 }, 'F-106': { speed: 7.5, fuel: 75, pk: 0.95 } };
const MISSILE = { BOMARC: { speed: 16, range: 100, pk: 0.92 }, 'NIKE-H': { speed: 22, range: 110, blast: 15 } };

export function makeWorld(G) {
  G.cities = [
    { name: 'BOSTON', ab: 'BOS', x: 200, y: 115 },
    { name: 'NEW YORK', ab: 'NYC', x: 176, y: 172 },
    { name: 'WASHINGTON', ab: 'WAS', x: 126, y: 207 },
    { name: 'PITTSBURGH', ab: 'PIT', x: 108, y: 168 },
    { name: 'DETROIT', ab: 'DET', x: 94, y: 128 },
  ].map((c) => ({ ...c, hp: 1, maxHp: 1, alive: true, threat: Infinity, threatSrc: null }));
  G.bases = [
    { name: 'OTIS', ab: 'OTS', x: 222, y: 150 },
    { name: 'SELFRIDGE', ab: 'SLF', x: 80, y: 100 },
    { name: 'ANDREWS', ab: 'ADW', x: 162, y: 232 },
  ];
  G.sites = [
    { name: 'MCGUIRE', ab: 'MCG', x: 160, y: 148, stock: 2, max: 2, rt: 0, every: 22 },
    { name: 'NIAGARA', ab: 'NIA', x: 124, y: 112, stock: 2, max: 2, rt: 0, every: 22 },
  ];
  G.fighters = [];
  G.bases.forEach((b) => { for (let i = 0; i < 2; i++) addFighter(G, b); });
  G.tracks = []; G.missiles = []; G.fx = [];
}
export function addFighter(G, b) {
  G.fighters.push({ id: G.fighters.length + 1 + Math.random(), base: b, type: fighterName(G), x: b.x, y: b.y,
    state: 'ready', target: null, fuel: 0, cool: 0, hd: 0, timer: 0, num: ++G.fighterNum });
}

function spawnAngle() {
  // Mostly over the pole (north), but every direction is possible, including the south.
  const r = Math.random();
  if (r < 0.55) return rand(-1.1, 1.1);                 // north arc
  if (r < 0.85) return rand(1.1, 2.3) * (Math.random() < 0.5 ? 1 : -1); // east / west
  return Math.PI + rand(-0.8, 0.8);                      // south
}
function cityEta(c, x, y, sp) { return dist(x, y, c.x, c.y) / sp; }

export function spawnTrack(G, kind, o = {}) {
  const K = KINDS[kind];
  const mult = o.mult ?? 1;
  const sp = K.speed * mult;
  const ang = o.ang ?? spawnAngle();
  const R = G.detectR + 3;
  let x = SC.x + Math.sin(ang) * R, y = SC.y - Math.cos(ang) * R;
  if (o.dx) { x += o.dx; y += o.dy; }
  const alive = G.cities.filter((c) => c.alive);
  let city = null, tx, ty, land = false;
  if (kind === 'bomber' || kind === 'ghost' || kind === 'fast') {
    if (o.city) city = o.city;
    else if (kind === 'fast') {
      // Keep at least ~25 s from first sight to the target, as the plan's first-threat rule asks.
      const ok = alive.filter((c) => cityEta(c, x, y, sp) >= 25);
      city = ok.length ? pick(ok) : alive.reduce((a, c) => (cityEta(c, x, y, sp) > cityEta(a, x, y, sp) ? c : a), alive[0]);
    } else city = pick(alive.length ? alive : G.cities);
    tx = city.x; ty = city.y;
  } else if (kind === 'airliner' && Math.random() < 0.5 && alive.length) {
    city = pick(alive); tx = city.x; ty = city.y; land = true;
  } else {
    const ea = ang + Math.PI + rand(-0.8, 0.8);
    tx = SC.x + Math.sin(ea) * 160; ty = SC.y - Math.cos(ea) * 160;
  }
  const d = dist(x, y, tx, ty) || 1;
  const tr = {
    id: ++G.trackId, kind, x, y, tx, ty, city, land,
    vx: ((tx - x) / d) * sp, vy: ((ty - y) / d) * sp, speed: sp,
    kt: Math.round((K.kt * mult + rand(-15, 15)) / 10) * 10,
    alt: Math.round(rand(K.alt[0], K.alt[1])),
    alive: true, disp: null, trail: [], sweptAt: -99, seen: false, num: 0,
    iff: '----', iffT: 0, vid: null, vidName: pick(K.vid), note: '',
    transponder: kind === 'airliner' ? Math.random() > 0.15 : true, born: G.t,
  };
  if (kind === 'ghost') { tr.kt = Math.round(rand(380, 560) / 10) * 10; }
  G.tracks.push(tr);
  return tr;
}

export function computeIff(G, tr) {
  if (G.mach.coreReload) return '----';
  let friend = (tr.kind === 'airliner' && tr.transponder) || tr.kind === 'usaf';
  if (tr.kind === 'ghost') friend = Math.random() < 0.25;
  if (G.mach.fx.wrongIff && !G.upg.iffx && Math.random() < 0.4) friend = !friend;
  return friend ? 'FRND' : 'UNKN';
}
export function interrogate(G, tr) { tr.iffT = 0.25; }
export function reinterrogateAll(G) { for (const t of G.tracks) if (t.seen && t.alive) t.iffT = rand(0.05, 0.3); }

export const isHostileTrue = (tr) => KINDS[tr.kind].hostile;
// What the operator's picture says: visual ID beats IFF.
export function looksHostile(tr) {
  if (tr.vid) return isHostileTrue(tr);
  return tr.iff === 'UNKN' || tr.iff === '----';
}

function retargetCity(G, tr) {
  const alive = G.cities.filter((c) => c.alive);
  if (!alive.length) return;
  tr.city = alive.reduce((a, c) => (dist(tr.x, tr.y, c.x, c.y) < dist(tr.x, tr.y, a.x, a.y) ? c : a), alive[0]);
  tr.tx = tr.city.x; tr.ty = tr.city.y;
}

export function updateTracks(G, dt) {
  for (const tr of G.tracks) {
    if (!tr.alive) continue;
    if (tr.iffT > 0) { tr.iffT -= dt; if (tr.iffT <= 0) { tr.iffT = 0; tr.iff = computeIff(G, tr); } }
    if (tr.city && !tr.city.alive && tr.kind !== 'airliner') retargetCity(G, tr);
    if (tr.city) {
      const d = dist(tr.x, tr.y, tr.tx, tr.ty) || 1;
      tr.vx = ((tr.tx - tr.x) / d) * tr.speed; tr.vy = ((tr.ty - tr.y) / d) * tr.speed;
      if (d < 2) {
        if (isHostileTrue(tr)) hitCity(G, tr, tr.city);
        else tr.alive = false; // ghost dissolves, airliner lands
        continue;
      }
    }
    tr.x += tr.vx * dt; tr.y += tr.vy * dt;
    if (dist(tr.x, tr.y, SC.x, SC.y) > SC.r + 12) tr.alive = false;
  }
  G.tracks = G.tracks.filter((t) => t.alive);
  if (G.sel && G.selKind === 'track' && !G.sel.alive) G.sel = null;
}

function boom(G, x, y, kind = 'boom') { G.fx.push({ kind, x, y, t: 0, dur: kind === 'nuke' ? 1.4 : kind === 'city' ? 1.3 : 0.9 }); }
export function floatText(G, x, y, s, c = 3) { G.fx.push({ kind: 'text', x, y, s, c, t: 0, dur: 1.6 }); }

export function killTrack(G, tr, by) {
  if (!tr.alive) return;
  tr.alive = false;
  const S = G.stats;
  if (tr.kind === 'ghost') { boom(G, tr.x, tr.y, 'puff'); return; }
  boom(G, tr.x, tr.y);
  G.sfx('boom');
  if (tr.kind === 'bomber' || tr.kind === 'fast') {
    S.kills++; if (tr.kind === 'fast') S.fastKills++;
    if (tr.kind === 'fast') G.sayL('killFast');
    else if (Math.random() < 0.45) G.sayL('kill');
    else G.say('SAGE', `T${pad2(tr.num)} SPLASHED (${tr.vidName}).`);
  } else if (tr.kind === 'airliner') {
    S.airliners++; S.money += COST.airliner;
    G.scandal(tr);
  } else if (tr.kind === 'usaf') {
    S.usaf++; G.sayL('friendlyFire'); G.sfx('scandal');
    floatText(G, tr.x, tr.y - 6, 'OURS!');
  }
}
export const pad2 = (n) => String(n).padStart(2, '0');

function hitCity(G, tr, c) {
  tr.alive = false;
  c.hp--; G.shake = Math.max(G.shake, 0.5);
  boom(G, c.x, c.y, 'city');
  G.sfx('cityHit');
  if (c.hp <= 0) {
    c.alive = false; G.stats.citiesLost++;
    G.cityLost(c);
  } else {
    G.sayL('cityHitSaved'); floatText(G, c.x, c.y - 8, 'DUCKED!');
  }
}

// ---------- interceptors ----------
export function fightersOn(G, tr) { return G.fighters.filter((f) => f.target === tr && f.state === 'out'); }

export function launchFighter(G, tr) {
  const name = fighterName(G), spec = FIGHTER[name];
  const tx = tr.x, ty = tr.y;
  // Retarget an airborne fighter heading home with fuel to spare, if any.
  let best = null, bd = Infinity;
  for (const f of G.fighters) {
    if (f.state !== 'return') continue;
    const d = dist(f.x, f.y, tx, ty);
    if (f.fuel > d / spec.speed + 12 && d < bd) { best = f; bd = d; }
  }
  if (!best) {
    for (const f of G.fighters) {
      if (f.state !== 'ready') continue;
      const d = dist(f.base.x, f.base.y, tx, ty);
      if (d < bd) { best = f; bd = d; }
    }
    if (!best) return `NO ${name}S READY`;
    best.x = best.base.x; best.y = best.base.y; best.fuel = spec.fuel;
    G.stats.sorties++; G.stats.money += name === 'F-106' ? COST.f106 : COST.f102;
    G.sfx(name === 'F-106' ? 'f106' : 'f102');
    G.say('SAGE', `${name} #${best.num} SCRAMBLED FROM ${best.base.name} ON T${pad2(tr.num)}.`);
  } else {
    G.sfx('radio'); G.sayL('retarget');
  }
  best.state = 'out'; best.target = tr; best.cool = 0;
  return null;
}
export function retargetFighter(G, f, tr) {
  if (f.state !== 'out' && f.state !== 'return') return;
  f.state = 'out'; f.target = tr; f.cool = 0; G.sfx('radio'); G.sayL('retarget');
}
export function recallFighter(G, f) {
  if (f.state !== 'out') return false;
  f.state = 'return'; f.target = null; return true;
}
export function recallOnTrack(G, tr) {
  let n = 0; for (const f of fightersOn(G, tr)) if (recallFighter(G, f)) n++;
  if (n) { G.sfx('radio'); G.sayL('recall'); }
  return n;
}

function engage(G, f, tr) {
  if (tr.kind === 'fast' && f.type === 'F-102') {
    tr.note = 'F-102: TOO HIGH';
    G.sayL('tooHigh'); G.sfx('fail');
    floatText(G, f.x, f.y - 7, 'TOO HIGH!');
    f.state = 'return'; f.target = null; G.stats.tooHigh++;
    return;
  }
  if (!tr.vid) {
    tr.vid = tr.vidName; G.sfx('vid'); G.stats.vids++;
    floatText(G, tr.x, tr.y - 7, 'VID', 2);
    if (tr.kind === 'airliner') G.sayL('vidFriend');
    else if (tr.kind === 'usaf') G.sayL('vidOurs');
    else if (tr.kind === 'ghost') G.sayL('ghost');
    else G.sayL('vidHostile');
  }
  if (tr.kind === 'ghost') { killTrack(G, tr, 'fighter'); f.state = 'return'; f.target = null; return; }
  if (!isHostileTrue(tr)) { tr.note = 'VID FRIENDLY'; f.state = 'return'; f.target = null; return; }
  if (f.cool > 0) return;
  if (Math.random() < FIGHTER[f.type].pk) { killTrack(G, tr, 'fighter'); f.state = 'return'; f.target = null; }
  else { f.cool = 2.5; G.sayL('miss'); G.sfx('miss'); }
}

function steer(f, tx, ty, sp, dt) {
  const d = dist(f.x, f.y, tx, ty) || 1;
  const step = Math.min(d, sp * dt);
  f.x += ((tx - f.x) / d) * step; f.y += ((ty - f.y) / d) * step;
  f.hd = Math.atan2(ty - f.y, tx - f.x);
  return d;
}
// Lead pursuit: aim at the predicted intercept point.
function leadPoint(px, py, sp, tr) {
  const rx = tr.x - px, ry = tr.y - py;
  const a = tr.vx * tr.vx + tr.vy * tr.vy - sp * sp;
  const b = 2 * (rx * tr.vx + ry * tr.vy), c = rx * rx + ry * ry;
  let t = 0;
  if (Math.abs(a) < 1e-6) t = -c / b;
  else { const disc = b * b - 4 * a * c; if (disc >= 0) { const s = Math.sqrt(disc); const t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a); t = Math.min(t1 > 0 ? t1 : 1e9, t2 > 0 ? t2 : 1e9); } }
  if (!(t > 0 && t < 60)) t = 0;
  return [tr.x + tr.vx * t, tr.y + tr.vy * t];
}

export function updateFighters(G, dt) {
  for (const f of G.fighters) {
    f.type = fighterName(G);
    const spec = FIGHTER[f.type];
    if (f.state === 'ready') { f.x = f.base.x; f.y = f.base.y; continue; }
    if (f.state === 'rearm') { f.timer -= dt; if (f.timer <= 0) f.state = 'ready'; continue; }
    f.fuel -= dt; f.cool = Math.max(0, f.cool - dt);
    if (f.state === 'out') {
      const tr = f.target;
      if (!tr || !tr.alive) { f.state = 'return'; f.target = null; continue; }
      const home = dist(f.x, f.y, f.base.x, f.base.y) / spec.speed;
      if (f.fuel < home + 2) { f.state = 'return'; f.target = null; G.sayL('bingo'); continue; }
      const dNow = dist(f.x, f.y, tr.x, tr.y);
      if (dNow < 3.5) { f.x = tr.x; f.y = tr.y; engage(G, f, tr); continue; }
      const [lx, ly] = dNow < 8 ? [tr.x, tr.y] : leadPoint(f.x, f.y, spec.speed, tr);
      steer(f, lx, ly, spec.speed, dt);
    } else if (f.state === 'return') {
      const d = steer(f, f.base.x, f.base.y, spec.speed, dt);
      if (d < 1.5) { f.state = 'rearm'; f.timer = G.upg.hangar ? 5 : 10; }
    }
  }
}

// ---------- missiles ----------
export function siteFor(G, tr) {
  const spec = MISSILE[missileName(G)];
  let best = null, why = 'OUT OF RANGE', bd = Infinity;
  for (const s of G.sites) {
    const d = dist(s.x, s.y, tr.x, tr.y);
    if (d > spec.range) continue;
    if (s.stock <= 0) { why = 'RELOADING'; continue; }
    if (d < bd) { bd = d; best = s; }
  }
  return { site: best, why };
}
export function launchMissile(G, tr) {
  const name = missileName(G), spec = MISSILE[name];
  const { site, why } = siteFor(G, tr);
  if (!site) return `${name}: ${why}`;
  site.stock--;
  G.missiles.push({ type: name, x: site.x, y: site.y, target: tr, ax: tr.x, ay: tr.y, speed: spec.speed,
    life: (spec.range / spec.speed) * 1.6, trail: [] });
  G.stats.missiles++; G.stats.money += name === 'NIKE-H' ? COST.nike : COST.bomarc;
  G.sfx(name === 'NIKE-H' ? 'nike' : 'bomarc');
  G.say('SAGE', `${name} AWAY FROM ${site.name} ON T${pad2(tr.num)}.`);
  if (G.stats.missiles % 4 === 0 && Math.random() < 0.7) G.sayL('spend');
  return null;
}

function blast(G, x, y, R) {
  boom(G, x, y, 'nuke'); G.fx[G.fx.length - 1].r = R;
  G.flash = 0.12; G.shake = Math.max(G.shake, 0.35); G.stats.nukes++;
  G.sfx('nuke');
  let n = 0;
  for (const tr of G.tracks) if (tr.alive && dist(tr.x, tr.y, x, y) <= R) { killTrack(G, tr, 'nike'); n++; }
  for (const f of G.fighters) {
    if ((f.state === 'out' || f.state === 'return') && dist(f.x, f.y, x, y) <= R) {
      f.state = 'lost'; G.stats.fighterLost++;
      floatText(G, f.x, f.y - 6, 'OUR PILOT!');
      G.say('GEN', `WE JUST VAPORIZED ${f.type} #${f.num}. I AM SURE HE WOULD HAVE WANTED IT THAT WAY.`);
    }
  }
  G.fighters = G.fighters.filter((f) => f.state !== 'lost');
  if (n >= 2 || Math.random() < 0.5) G.sayL('nuke');
}

export function updateMissiles(G, dt) {
  for (const m of G.missiles) {
    const tr = m.target;
    if (tr && tr.alive) { m.ax = tr.x; m.ay = tr.y; }
    m.trail.unshift([m.x, m.y]); if (m.trail.length > 4) m.trail.pop();
    const d = dist(m.x, m.y, m.ax, m.ay) || 1;
    const step = Math.min(d, m.speed * dt);
    m.x += ((m.ax - m.x) / d) * step; m.y += ((m.ay - m.y) / d) * step;
    m.life -= dt;
    if (d < 2.5 || m.life <= 0) detonate(G, m);
  }
  G.missiles = G.missiles.filter((m) => !m.done);
}
function detonate(G, m) {
  m.done = true;
  if (m.type === 'NIKE-H') { blast(G, m.x, m.y, MISSILE['NIKE-H'].blast); return; }
  const tr = m.target;
  if (tr && tr.alive && dist(m.x, m.y, tr.x, tr.y) < 4) {
    if (tr.kind === 'ghost') { killTrack(G, tr, 'missile'); G.sayL('missileGhost'); G.stats.wasted++; boom(G, m.x, m.y, 'puff'); return; }
    if (Math.random() < MISSILE.BOMARC.pk) { killTrack(G, tr, 'missile'); return; }
  }
  boom(G, m.x, m.y, 'puff'); G.sfx('miss'); G.sayL('missileMiss');
}

export function updateSites(G, dt) {
  for (const s of G.sites) {
    if (s.stock >= s.max) { s.rt = 0; continue; }
    s.rt += dt;
    if (s.rt >= s.every) { s.rt = 0; s.stock++; }
  }
}

// Which cities are threatened by tracks the picture calls hostile, and how soon.
export function updateThreats(G) {
  for (const c of G.cities) { c.threat = Infinity; c.threatSrc = null; }
  for (const tr of G.tracks) {
    if (!tr.alive || !tr.disp || !looksHostile(tr)) continue;
    const sp = Math.hypot(tr.vx, tr.vy) || 1, ux = tr.vx / sp, uy = tr.vy / sp;
    for (const c of G.cities) {
      if (!c.alive) continue;
      const cx = c.x - tr.disp.x, cy = c.y - tr.disp.y;
      const along = cx * ux + cy * uy;
      if (along <= 0) continue;
      const perp = Math.abs(cx * uy - cy * ux);
      if (perp > 9) continue;
      const eta = along / sp;
      if (eta < c.threat) { c.threat = eta; c.threatSrc = tr; }
    }
  }
}
export { MISSILE, FIGHTER, clamp, TAU };
