// Wave spawning and the difficulty ramp. No DOM.
//
// Bombers arrive in "slots". The slot interval shrinks by TUNE.rateStep per level and
// bomber speed grows by TUNE.speedStep, both inside the plan's 5-8% budget. A raid of
// n bombers uses n slots, so raids add drama without raising the average rate.

import { TUNE } from './config.js';
import { spawnBomber, spawnRaid, spawnAirliner, spawnGeese, levelSpeed } from './units.js';

export function createDirector(w) {
  return {
    slotT: 6, // the first bomber shows up 6 s in
    airT: 9,
    geeseT: 24,
    levelClock: 0,
    log: [],
    firstFastDone: false,
    firstRaidDone: false,
  };
}

export function slotInterval(level) {
  const l = Math.min(level, TUNE.rampCapLevel) - 1;
  return TUNE.spawnInterval / Math.pow(TUNE.rateStep, l);
}

// Returns true when a level break is due (main pauses for the upgrade pick).
export function updateDirector(d, w, dt) {
  d.levelClock += dt;
  const L = w.level;

  d.slotT -= dt;
  if (d.slotT <= 0) {
    const iv = slotInterval(L);
    let used = 1;
    const fastNow = w.tracks.filter((t) => t.alive && t.kind === 'fast').length;
    const fastCap = L < 6 ? 1 : L < 10 ? 2 : 3;
    const raidChance = L >= TUNE.raidFrom ? Math.min(0.4, 0.2 + 0.03 * (L - TUNE.raidFrom)) : 0;
    const fastChance = L >= TUNE.fastFrom ? Math.min(0.34, 0.22 + 0.02 * (L - TUNE.fastFrom)) : 0;
    const r = w.rng.next();
    if (L >= TUNE.raidFrom && (!d.firstRaidDone || r < raidChance)) {
      const n = L >= 12 && w.rng.chance(0.35) ? 5 : L >= 8 && w.rng.chance(0.4) ? 4 : 3;
      const got = spawnRaid(w, n);
      used = Math.max(1, got.length);
      d.firstRaidDone = true;
      for (const t of got) d.log.push({ t: w.time, level: L, kind: 'raid', speed: t.speed });
    } else if (L >= TUNE.fastFrom && fastNow < fastCap && (!d.firstFastDone || r < raidChance + fastChance)) {
      const t = spawnBomber(w, { fast: true });
      d.firstFastDone = true;
      if (t) d.log.push({ t: w.time, level: L, kind: 'fast', speed: t.speed });
    } else {
      const t = spawnBomber(w);
      if (t) d.log.push({ t: w.time, level: L, kind: 'bomber', speed: t.speed });
    }
    d.slotT = iv * used * w.rng.range(0.8, 1.2);
  }

  d.airT -= dt;
  if (d.airT <= 0) {
    spawnAirliner(w);
    d.log.push({ t: w.time, level: L, kind: 'airliner' });
    d.airT = TUNE.airlinerEvery * w.rng.range(0.7, 1.3);
  }

  d.geeseT -= dt;
  if (d.geeseT <= 0) {
    spawnGeese(w);
    d.log.push({ t: w.time, level: L, kind: 'geese' });
    d.geeseT = TUNE.geeseEvery * w.rng.range(0.75, 1.3);
  }

  if (d.levelClock >= TUNE.levelLength) {
    d.levelClock = 0;
    return true;
  }
  return false;
}

export function describeLevel(level) {
  return {
    interval: slotInterval(level),
    speed: levelSpeed({ level }, level),
  };
}
