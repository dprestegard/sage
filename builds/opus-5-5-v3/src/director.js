// Wave spawning and the difficulty ramp. Every step up is ~6.5% (RAMP) in bomber rate and speed.
import { RAMP, rand, pick } from './config.js';
import { spawnTrack } from './units.js';

export const levelMult = (L) => Math.pow(RAMP, L - 1);

export function initDirector(G) {
  G.dir = { nb: 9, na: 3, nu: 24, log: [] };
}

function log(G, kind, n, sp, gap) {
  G.dir.log.push({ t: +G.t.toFixed(1), L: G.level, kind, n, speed: +sp.toFixed(2), gap: +gap.toFixed(1) });
}

function spawnHostile(G) {
  const L = G.level, m = levelMult(L);
  let gap = (13 / m) * rand(0.8, 1.2);
  const fastAlive = G.tracks.filter((t) => t.alive && t.kind === 'fast').length;
  const maxFast = L < 3 ? 0 : L < 5 ? 1 : 2;
  const pFast = L < 3 ? 0 : Math.min(0.45, 0.22 + 0.05 * (L - 3));
  const pRaid = L < 4 ? 0 : Math.min(0.5, 0.15 * (L - 3));
  if (fastAlive < maxFast && Math.random() < pFast) {
    const tr = spawnTrack(G, 'fast', { mult: m });
    if (!G.seenFastMsg) { G.seenFastMsg = true; G.pendingFastMsg = tr; }
    log(G, 'fast', 1, tr.speed, gap);
  } else if (Math.random() < pRaid) {
    const n = L >= 7 ? 4 : 3;
    const ang = rand(-1.3, 1.3) + (Math.random() < 0.3 ? Math.PI : 0);
    const alive = G.cities.filter((c) => c.alive);
    const city = pick(alive);
    for (let i = 0; i < n; i++) {
      spawnTrack(G, 'bomber', { mult: m, ang: ang + (i - (n - 1) / 2) * 0.05, city, dx: rand(-2, 2), dy: rand(-2, 2) });
    }
    gap *= 1.5;
    G.say('SAGE', `RAID: ${n} TRACKS IN FORMATION.`);
    G.sfx('phone');
    log(G, 'raid', n, 1.8 * m, gap);
  } else {
    const tr = spawnTrack(G, 'bomber', { mult: m });
    log(G, 'bomber', 1, tr.speed, gap);
  }
  G.dir.nb = G.t + gap;
}

export function updateDirector(G) {
  const L = G.level;
  if (G.t >= G.dir.nb) spawnHostile(G);
  if (G.t >= G.dir.na) { spawnTrack(G, 'airliner'); G.dir.na = G.t + rand(8, 14) / (1 + 0.03 * (L - 1)); }
  if (G.t >= G.dir.nu) { spawnTrack(G, 'usaf'); G.dir.nu = G.t + rand(20, 32); }
}
