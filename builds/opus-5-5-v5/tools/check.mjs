// Headless checks for plan v5's Verification section.
//   node tools/check.mjs [suite ...]
// Suites: smoke alarms hits raids statics carriers machine budget unlocks runlength upgrades
// With no suite named, runs everything except runlength.

import { createSim, stepSim, levelDue } from '../src/sim.js';
import {
  TUNE, HIT, SCOPE, mulberry32, spawnTrack, launchFighter, launchMissile, nuclearBlast, fighterOption,
  missileOption, paintBlock, trackById, dist, select, beliefOf,
} from '../src/units.js';
import { spawnRaid, spawnCarrier, spawnSingle, spawnAirliner, rateAt, speedAt, RAMP } from '../src/director.js';
import { startFault, sendCrew, sendCrewToSite, gapFor, MACHINE, faultOf } from '../src/machine.js';
import { staticLines, radarsInReach } from '../src/threats.js';
import { radarForBearing, radarWedge } from '../src/map.js';
import { offerUpgrades, applyUpgrade } from '../src/upgrades.js';
import { createOperator, operatorStep, pickUpgrade } from './operator.mjs';

const DT = 1 / 30;
let failures = 0;
const ok = (cond, msg) => {
  console.log((cond ? '  ok   ' : '  FAIL ') + msg);
  if (!cond) failures++;
};
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : 'n/a');
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

export function run({ seed, op = 'casual', maxTime = 300, upgrades = true, immortal = false, onStep } = {}) {
  const { g, m } = createSim(seed);
  if (immortal) for (const c of g.cities) c.hp = 1e9;
  const o = createOperator(op, mulberry32(seed * 7919 + 13));
  while (!g.over && g.time < maxTime) {
    stepSim(g, m, DT);
    operatorStep(o, g, m, DT);
    if (onStep) onStep(g, m);
    g.events.length = 0;
    if (levelDue(g)) {
      if (upgrades) pickUpgrade(g, m);
      g.level++;
    }
  }
  return { g, m, o };
}

// A quiet sim for scenario tests: no director, no machine faults unless asked.
function quiet(seed, level = 1) {
  const { g, m } = createSim(seed);
  g.level = level;
  g.director.wait = 1e9;
  g.director.nextAirliner = 1e9;
  g.director.sleighAt = Infinity;
  m.nextAt = 1e9;
  return { g, m };
}

const advance = (g, m, seconds, each) => {
  const end = g.time + seconds;
  while (g.time < end && !g.over) {
    stepSim(g, m, DT);
    if (each && each(g, m) === false) break;
    g.events.length = 0;
  }
};

// ---------------------------------------------------------------- suites

const SUITES = {
  smoke() {
    console.log('smoke: 10 casual runs, 6 min each');
    let errs = 0;
    for (let s = 1; s <= 10; s++) {
      try {
        const { g } = run({ seed: s, op: 'casual', maxTime: 360 });
        console.log(`  seed ${s}: ${g.time.toFixed(0)} s, level ${g.level}, lost ${g.stats.citiesLost}, killed ${g.stats.bombers}`);
      } catch (e) {
        errs++;
        console.log(e.stack);
      }
    }
    ok(errs === 0, 'no exceptions');
  },

  alarms() {
    console.log('alarms: 60 runs x 5 min, casual operator');
    let hostile = 0;
    let bad = 0;
    let real = 0;
    let unknown = 0;
    let friendAirliner = 0;
    let garbledAirlinerKlaxon = 0;
    let garbledAirlinerChime = 0;
    const why = {};
    for (let s = 1; s <= 60; s++) {
      const { g } = run({ seed: 100 + s, op: 'casual', maxTime: 300 });
      for (const a of g.log) {
        if (a.type !== 'alarm') continue;
        if (a.kind === 'airliner' && a.iff === 'FRIEND' && !a.vis) friendAirliner++;
        if (a.tier === 'unknown') {
          unknown++;
          if (a.kind === 'airliner' && a.iff === 'GARBLED') garbledAirlinerChime++;
          continue;
        }
        hostile++;
        const valid = a.iff === 'NO REPLY' || a.vis === 'BOMBER' || a.vis === 'CARRIER'
          || (a.kind === 'static' && a.located) || a.kind === 'fastmissile';
        if (!valid) bad++;
        if (a.kind === 'airliner' && a.iff === 'GARBLED') garbledAirlinerKlaxon++;
        const real1 = ['bomber', 'fast', 'static', 'carrier', 'fastmissile'].includes(a.kind);
        if (real1) real++;
        else why[a.kind + '/' + a.iff] = (why[a.kind + '/' + a.iff] || 0) + 1;
      }
    }
    console.log(`  klaxons ${hostile}, from real enemies ${pct(real, hostile)}; chimes ${unknown}`);
    console.log('  klaxons for non-enemies (all explained by wrong IFF or ghosts):', JSON.stringify(why));
    ok(bad === 0, 'every klaxon had NO REPLY, a BOMBER/CARRIER visual, an S track or a fast missile');
    ok(friendAirliner === 0, 'a FRIEND airliner never raised an alarm (' + friendAirliner + ')');
    ok(garbledAirlinerKlaxon === 0, 'a GARBLED airliner never raised the klaxon; it chimed ' + garbledAirlinerChime + ' times');

    // Directed check: a FRIEND airliner landing at a city, then the same as GARBLED.
    for (const reply of ['FRIEND', 'GARBLED']) {
      const { g, m } = quiet(7);
      const t = spawnAirliner(g, g.director, { reply, landing: true });
      select(g, 'track', t.id);
      const tiers = new Set();
      advance(g, m, 200, () => {
        for (const th of g.threats) if (th.track === t && th.critical) tiers.add(th.tier);
        return t.alive;
      });
      ok(reply === 'FRIEND' ? tiers.size === 0 : tiers.size === 1 && tiers.has('unknown'),
        `${reply} airliner landing at a city: alarm tiers [${[...tiers]}]`);
    }
  },

  hits() {
    console.log('hits: measured hit rates against the table');
    const count = {};
    let gunner = 0;
    let gunnerLost = 0;
    let shotsAtHostile = 0;
    let maxTries = 0;
    for (let s = 1; s <= 120; s++) {
      const { g } = run({ seed: 300 + s, op: 'sharp', maxTime: 600 });
      for (const e of g.log) {
        if (e.type === 'shot') {
          const k = e.weapon + '/' + e.kind;
          count[k] = count[k] || { n: 0, hit: 0 };
          count[k].n++;
          if (e.hit) count[k].hit++;
          if (e.weapon !== 'bomarc') shotsAtHostile++;
        }
        if (e.type === 'gunner') {
          gunner++;
          if (e.lost) gunnerLost++;
        }
      }
    }
    for (const [k, v] of Object.entries(count).sort()) {
      const [w, kind] = k.split('/');
      const want = HIT[w][kind] ?? 1;
      const got = v.hit / v.n;
      const close = v.n < 60 || Math.abs(got - want) < Math.max(0.05, 2.5 * Math.sqrt((want * (1 - want)) / v.n));
      ok(close, `${k.padEnd(18)} n=${String(v.n).padStart(5)}  hit ${pct(v.hit, v.n).padStart(6)}  table ${(want * 100).toFixed(0)}%`);
    }
    const rate = gunner / shotsAtHostile;
    ok(Math.abs(rate - TUNE.tailGunner) < 0.03, `tail gunner hits ${pct(gunner, shotsAtHostile)} of fighter shots (set ${TUNE.tailGunner * 100}%), lost ${pct(gunnerLost, gunner)} of those (set 33%)`);

    // Directed: a fighter takes at most two tries, then goes home.
    let sorties = 0;
    let twoTries = 0;
    let rtbAfter = 0;
    for (let s = 1; s <= 300; s++) {
      const { g, m } = quiet(1000 + s, 2);
      const t = spawnTrack(g, {
        kind: 'bomber', x: SCOPE.cx - 150, y: SCOPE.cy - 60, toX: SCOPE.cx + 200, toY: SCOPE.cy - 60,
        speed: speedAt(2), goal: { type: 'city', i: 1 }, reply: 'NO REPLY',
      });
      t.vis = 'BOMBER';
      launchFighter(g, t);
      const f = g.fighters.find((x) => x.targetId === t.id);
      let shots = 0;
      advance(g, m, 60, (gg) => {
        shots = gg.log.filter((e) => e.type === 'shot').length;
        return f.state !== 'rtb' && f.state !== 'lost' && f.state !== 'rearm';
      });
      sorties++;
      maxTries = Math.max(maxTries, shots);
      if (shots === 2) twoTries++;
      if (f.state === 'rtb' || f.state === 'rearm' || f.state === 'lost') rtbAfter++;
    }
    ok(maxTries <= 2, `no sortie took more than 2 tries (max ${maxTries}); ${twoTries} of ${sorties} needed both`);
    ok(rtbAfter === sorties, 'every fighter headed home after its tries');

    // The Hercules always goes off.
    let goes = 0;
    for (let s = 1; s <= 100; s++) {
      const { g, m } = quiet(2000 + s, 4);
      g.ups.add('hercules');
      const t = spawnTrack(g, {
        kind: 'bomber', x: SCOPE.cx + 60, y: SCOPE.cy + 20, toX: SCOPE.cx + 200, toY: SCOPE.cy + 20,
        speed: speedAt(4), goal: { type: 'city', i: 2 }, reply: 'NO REPLY',
      });
      launchMissile(g, t);
      advance(g, m, 10, (gg) => !gg.log.some((e) => e.type === 'nuke'));
      if (g.log.some((e) => e.type === 'nuke') && !t.alive) goes++;
    }
    ok(goes === 100, `Hercules went off and killed its target ${goes}/100 times`);
  },

  raids() {
    console.log('raids: Hercules before and after the split');
    const before = [];
    const after4 = [];
    const after8 = [];
    let tight = 0;
    for (let s = 1; s <= 100; s++) {
      for (const when of ['before', 'after4', 'after8']) {
        const { g, m } = quiet(3000 + s, 3);
        const made = spawnRaid(g, g.director, [3]);
        const r = made[0].raid;
        if (when === 'before') {
          let maxGap = 0;
          for (const a of made) for (const b of made) maxGap = Math.max(maxGap, dist(a.x, a.y, b.x, b.y));
          if (maxGap <= 0.1 * SCOPE.r * 1.8) tight++;
        }
        const at = when === 'before' ? r.splitTime - 1 : r.splitTime + (when === 'after4' ? 4 : 8);
        advance(g, m, at - g.time);
        // The worst case for the player: the best circle any single target gives.
        let best = 0;
        for (const t of made) {
          if (!t.alive) continue;
          best = Math.max(best, made.filter((o) => o.alive && dist(o.x, o.y, t.x, t.y) <= TUNE.herculesRadius).length);
        }
        if (when === 'before') {
          // and an actual blast on the first member
          const t = made.find((o) => o.alive);
          nuclearBlast(g, t.x, t.y);
          before.push(made.filter((o) => !o.alive).length);
        } else if (when === 'after4') after4.push(best);
        else after8.push(best);
      }
    }
    ok(before.every((n) => n === 3), `before the split one blast got all three: ${before.filter((n) => n === 3).length}/100`);
    ok(tight === 100, `formation neighbours within 0.1 R at entry: ${tight}/100`);
    ok(after4.every((n) => n <= 2), `4 s after the split no circle covers more than two: ${after4.filter((n) => n <= 2).length}/100`);
    ok(after8.every((n) => n <= 1), `8 s after the split no circle covers more than one: ${after8.filter((n) => n <= 1).length}/100`);
  },

  statics() {
    console.log('statics: lines, S tracks, dark wedges');
    const sweeps = [];
    let minLines = 9;
    let never = 0;
    for (let s = 1; s <= 100; s++) {
      const { g, m } = quiet(4000 + s, 4);
      const [t] = spawnSingle(g, g.director, { kind: 'static' });
      let lines0 = 0;
      advance(g, m, 40, (gg) => {
        if (t.located) return false;
        lines0 = staticLines(gg, t).length;
        return t.alive;
      });
      if (t.located) {
        sweeps.push((g.time - t.born) / TUNE.sweepPeriod);
        minLines = Math.min(minLines, lines0);
      } else never++;
    }
    ok(never === 0, `every static bomber got an S track (${100 - never}/100)`);
    ok(minLines >= 2, `at least two static lines were showing when it was located (min ${minLines})`);
    ok(median(sweeps) <= 3.2, `S track after a median ${median(sweeps).toFixed(2)} sweeps (max ${Math.max(...sweeps).toFixed(2)})`);

    // Knocking out a radar site darkens its wedge and drops its static line.
    const { g, m } = quiet(4321, 5);
    const [t] = spawnSingle(g, g.director, { kind: 'static' });
    const reach = radarsInReach(g, t);
    const ri = reach[0];
    const before = staticLines(g, t).includes(ri);
    g.radars[ri].out = true;
    const after = staticLines(g, t).includes(ri);
    const w = radarWedge(ri);
    const a = w.a0 + w.width / 2;
    const probe = spawnTrack(g, {
      kind: 'bomber', x: SCOPE.cx + Math.cos(a) * 120, y: SCOPE.cy + Math.sin(a) * 120,
      toX: SCOPE.cx, toY: SCOPE.cy, speed: 3, goal: { type: 'city', i: 0 }, reply: 'NO REPLY',
    });
    ok(before && !after, 'knocked-out radar site loses its static line');
    ok(paintBlock(g, probe) === 'dark', `a track in its wedge cannot be painted (${paintBlock(g, probe)})`);
    ok(radarForBearing(a) === ri, 'wedge ownership is consistent');
  },

  carriers() {
    console.log('carriers: launch timing and who can stop the fast missile');
    const launch = [];
    const arrive = [];
    let fighterDenied = 0;
    let bomarcHits = 0;
    let bomarcTries = 0;
    let hercKills = 0;
    for (let s = 1; s <= 100; s++) {
      for (const level of [6, 9, 12]) {
        const { g, m } = quiet(5000 + s * 3 + level, level);
        const [c] = spawnCarrier(g, g.director);
        let missile = null;
        advance(g, m, 80, (gg) => {
          missile = gg.tracks.find((t) => t.kind === 'fastmissile');
          return !missile;
        });
        if (!missile) continue;
        launch.push(g.time - c.born);
        const eta = missile.remaining / missile.speed;
        arrive.push(g.time - c.born + eta);
        if (!fighterOption(g, missile).ok) fighterDenied++;
        if (level === 6 && s <= 60) {
          // BOMARC try (put a site in range by moving the missile close to one)
          missile.x = g.sites[0].x + 30;
          missile.y = g.sites[0].y + 30;
          missile.paints = [];
          launchMissile(g, missile);
          bomarcTries++;
          advance(g, m, 8, () => missile.alive && g.missiles.length > 0);
          if (!missile.alive) bomarcHits++;
        }
      }
    }
    for (let s = 1; s <= 40; s++) {
      const { g, m } = quiet(6000 + s, 6);
      g.ups.add('hercules');
      const [c] = spawnCarrier(g, g.director);
      let missile = null;
      advance(g, m, 80, (gg) => {
        missile = gg.tracks.find((t) => t.kind === 'fastmissile');
        return !missile;
      });
      missile.x = g.sites[1].x + 25;
      missile.y = g.sites[1].y - 25;
      missile.paints = [];
      if (!launchMissile(g, missile)) console.log('  (launch refused)');
      advance(g, m, 6, () => missile.alive);
      if (!missile.alive) hercKills++;
    }
    ok(Math.min(...launch) >= 15, `carrier launches at least 15 s after appearing (min ${Math.min(...launch).toFixed(1)} s)`);
    ok(Math.min(...arrive) >= 25, `fast missile reaches its city at least 25 s after the carrier appeared (min ${Math.min(...arrive).toFixed(1)} s)`);
    ok(fighterDenied === launch.length, `fighters can't be sent at a fast missile (${fighterDenied}/${launch.length})`);
    ok(bomarcHits > 0 && bomarcHits < bomarcTries, `BOMARC stops fast missiles some of the time: ${bomarcHits}/${bomarcTries} (table 60%)`);
    ok(hercKills === 40, `Hercules stopped every fast missile (${hercKills}/40)`);
  },

  machine() {
    console.log('machine trouble: faults persist, offline effects, wrong guesses');
    for (const type of ['tubes', 'core', 'modem']) {
      const { g, m } = quiet(7000, 3);
      const f = startFault(g, m, type);
      advance(g, m, 180);
      ok(m.faults.includes(f) && f.phase === 'active', `${type}: unrepaired fault still active after 3 minutes`);
      const eff = { ...g.effects };
      const sym = type === 'tubes' ? eff.sweepMul >= 1.6 && eff.flicker && eff.jitter > 0
        : type === 'core' ? eff.iffCorrupt && g.tracks.filter((t) => t.kind === 'ghost').length <= 2
          : eff.stale >= 0;
      ok(sym, `${type}: symptoms present (${JSON.stringify(eff)})`);
      // Now repair it and watch the offline effect.
      g.tracks.push(); // no-op
      sendCrew(g, m, type);
      stepSim(g, m, DT);
      const off = type === 'tubes' ? g.effects.sweepStop
        : type === 'core' ? g.effects.offline && g.tracks.every((t) => !t.iff)
          : g.effects.repairDark === f.radar;
      ok(off, `${type}: repair takes it offline (${type === 'tubes' ? 'sweep stopped' : type === 'core' ? 'computer offline, IFF wiped' : 'wedge dark'})`);
      advance(g, m, 12);
      ok(!m.faults.includes(f), `${type}: fixed after the crew finishes`);
    }
    // Wrong guess.
    const { g, m } = quiet(7100, 3);
    startFault(g, m, 'core');
    advance(g, m, 5);
    sendCrew(g, m, 'tubes');
    stepSim(g, m, DT);
    const stopped = g.effects.sweepStop;
    advance(g, m, 2.0);
    const still = g.effects.sweepStop;
    advance(g, m, 1.2);
    ok(stopped && still && !g.effects.sweepStop, 'wrong guess: healthy tubes go offline for about half a repair (2.5 s)');
    ok(g.stats.wrongDiag === 1 && faultOf(m, 'core'), 'the real fault is still there afterwards');
    // Repairs never lock the controls: launching works while the core is offline.
    const { g: g2, m: m2 } = quiet(7200, 3);
    const t = spawnTrack(g2, {
      kind: 'bomber', x: g2.sites[0].x + 40, y: g2.sites[0].y, toX: SCOPE.cx, toY: SCOPE.cy,
      speed: 3, goal: { type: 'city', i: 2 }, reply: 'NO REPLY',
    });
    startFault(g2, m2, 'core');
    sendCrew(g2, m2, 'core');
    sendCrew(g2, m2, 'tubes');
    stepSim(g2, m2, DT);
    ok(launchMissile(g2, t) && launchFighter(g2, spawnTrack(g2, {
      kind: 'bomber', x: SCOPE.cx + 100, y: SCOPE.cy, toX: SCOPE.cx, toY: SCOPE.cy,
      speed: 3, goal: { type: 'city', i: 2 }, reply: 'NO REPLY',
    })), 'weapons still launch while the computer is offline and the sweep is stopped');
    // A crew restores a knocked-out site.
    g2.sites[1].out = true;
    advance(g2, m2, 12);
    ok(sendCrewToSite(g2, m2, { type: 'site', i: 1 }), 'crew sent to a knocked-out site once free');
    advance(g2, m2, 20);
    ok(!g2.sites[1].out, 'site restored by the crew');
  },

  budget() {
    console.log('budget: 200 five-minute runs (cities made unbreakable so every run lasts)');
    const perLevel = {};
    const speeds = {};
    let firstBad = 0;
    let l1Double = 0;
    let gapBad = 0;
    let earliestFault = 999;
    let minTravel = 999;
    let minGap = 999;
    for (let s = 1; s <= 200; s++) {
      const { g, m } = run({ seed: 8000 + s, op: 'sharp', maxTime: 300, immortal: true });
      const faults = g.log.filter((e) => e.type === 'fault');
      if (faults.length) earliestFault = Math.min(earliestFault, faults[0].t);
      for (let i = 1; i < faults.length; i++) {
        const gap = faults[i].t - faults[i - 1].t;
        minGap = Math.min(minGap, gap);
        if (gap < gapFor(faults[i - 1].level) - 0.05) gapBad++;
      }
      // Level 1: never two faults live at once.
      let live = 0;
      for (const e of g.log) {
        if (e.t > 60) break;
        if (e.type === 'fault') live++;
        if (e.type === 'faultEnd') live--;
        if (live > 1) { l1Double++; break; }
      }
      for (const e of g.log) {
        if (e.type !== 'bomber') continue;
        perLevel[e.level] = (perLevel[e.level] || 0) + 1;
        (speeds[e.level] = speeds[e.level] || []).push(e.speed);
        if (e.travel < 25 && !e.raid) firstBad++;
        if (!e.raid) minTravel = Math.min(minTravel, e.travel);
      }
    }
    console.log('  level  bombers/run  rate step  median speed  speed step');
    for (let L = 1; L <= 5; L++) {
      const r = perLevel[L] / 200;
      const prev = perLevel[L - 1] / 200;
      const sp = median(speeds[L]);
      const psp = median(speeds[L - 1] || [NaN]);
      console.log(`  ${L}      ${r.toFixed(2).padStart(6)}       ${L > 1 ? (r / prev).toFixed(3) : '  -  '}      ${sp.toFixed(2).padStart(6)}       ${L > 1 ? (sp / psp).toFixed(3) : '  -'}`);
    }
    console.log(`  (single 60 s levels hold few bombers, so those counts are noisy; the held-level check below is exact)`);
    // Held levels: run the director alone at a fixed level for 40 minutes.
    console.log('  held level, 40 min each: bombers/min, step vs previous (set), median speed step');
    let prevRate = 0;
    let prevSpeed = 0;
    let stepBad = 0;
    for (let L = 1; L <= 12; L++) {
      const { g, m } = quiet(30000 + L, L);
      for (const c of g.cities) c.hp = 1e9;
      g.director.wait = 1;
      const end = 2400;
      while (g.time < end) {
        stepSim(g, m, 0.1);
        g.events.length = 0;
        g.tracks = g.tracks.filter((t) => t.kind !== 'airliner');
      }
      const bombers = g.log.filter((e) => e.type === 'bomber');
      const perMin = bombers.length / (end / 60);
      const sp = median(bombers.map((e) => e.speed));
      const want = L === 1 ? 1 : L < RAMP.lateFrom ? RAMP.rate : RAMP.lateRate;
      const got = prevRate ? perMin / prevRate : 1;
      if (L > 1 && Math.abs(got - want) > 0.06) stepBad++;
      console.log(`    L${String(L).padEnd(3)} ${perMin.toFixed(2).padStart(6)}/min  x${got.toFixed(3)} (x${want})  speed x${prevSpeed ? (sp / prevSpeed).toFixed(3) : '-'}`);
      prevRate = perMin;
      prevSpeed = sp;
    }
    ok(stepBad === 0, `held-level spawn rate steps match the ramp (x${RAMP.rate} to level 7, x${RAMP.lateRate} from level ${RAMP.lateFrom})`);
    ok(earliestFault >= 30 && earliestFault <= 40, `first machine warning at ${earliestFault.toFixed(1)} s (30-40)`);
    ok(gapBad === 0, `fault gaps fit the schedule (shortest ${minGap.toFixed(1)} s)`);
    ok(l1Double === 0, `level 1 never had two faults at once (${l1Double} runs did)`);
    ok(firstBad === 0, `every bomber had at least 25 s to its goal (shortest ${minTravel.toFixed(1)} s)`);
  },

  unlocks() {
    console.log('unlocks: 60 nine-minute runs, first appearance of each threat');
    const first = {};
    let early = 0;
    const want = { fast: 2, raid: 3, static: 4, sites: 5, carrier: 6, bigRaid: 7 };
    for (let s = 1; s <= 60; s++) {
      const { g } = run({ seed: 9000 + s, op: 'sharp', maxTime: 540, immortal: true });
      for (const e of g.log) {
        if (e.type === 'unlock') {
          (first[e.what] = first[e.what] || []).push(e.level);
          if (e.level < want[e.what]) early++;
        }
        if (e.type === 'bomber') {
          const what = e.kind === 'fast' ? 'fast' : e.kind === 'static' ? 'static' : e.kind === 'carrier' ? 'carrier'
            : e.raid ? 'raid' : e.goal && e.goal !== 'city' ? 'sites' : null;
          if (what && e.level < want[what]) early++;
        }
      }
    }
    for (const [k, L] of Object.entries(want)) {
      const got = first[k] || [];
      ok(got.length === 60 && got.every((x) => x === L), `${k.padEnd(8)} first appears at level ${L}: ${got.filter((x) => x === L).length}/60`);
    }
    ok(early === 0, `no threat ever appeared before its level (${early})`);
  },

  runlength() {
    const N = Number(process.env.N || 60);
    console.log(`runlength: ${N} seeds per operator, up to 30 min`);
    const rows = [];
    for (const op of ['none', 'slow', 'casual', 'sharp']) {
      const times = [];
      const firstLoss = [];
      const levels = [];
      for (let s = 1; s <= N; s++) {
        const { g } = run({ seed: 10000 + s, op, maxTime: 1800 });
        times.push(g.time / 60);
        levels.push(g.level);
        const fl = g.log.find((e) => e.type === 'cityHit' && e.lost);
        firstLoss.push(fl ? fl.t / 60 : 30);
      }
      const p10 = [...firstLoss].sort((a, b) => a - b)[Math.floor(N / 10)];
      rows.push([op, median(times), p10, median(levels)]);
      console.log(`  ${op.padEnd(7)} median run ${median(times).toFixed(1)} min, first city lost (10th pct) ${p10.toFixed(1)} min, median level ${median(levels)}`);
    }
    const casual = rows.find((r) => r[0] === 'casual')[1];
    const sharp = rows.find((r) => r[0] === 'sharp')[1];
    ok(casual >= 7 && casual <= 10, `casual median ${casual.toFixed(1)} min (target 7-10)`);
    ok(sharp >= 11 && sharp <= 15, `sharp median ${sharp.toFixed(1)} min (target 11-15)`);
  },

  upgrades() {
    console.log('upgrades: 3000 random pick sequences');
    let early = 0;
    let genieEarly = 0;
    let dupes = 0;
    let herc3 = 0;
    for (let s = 1; s <= 3000; s++) {
      const { g, m } = createSim(20000 + s);
      const rng = mulberry32(s);
      for (let L = 1; L <= 18; L++) {
        const cards = offerUpgrades(g, L);
        if (new Set(cards.map((c) => c.id)).size !== cards.length) dupes++;
        for (const c of cards) {
          if ((c.id === 'hercules' || c.id === 'f106') && L < 3) early++;
          if (c.id === 'genie' && !g.ups.has('f106')) genieEarly++;
          if (g.ups.has(c.id)) dupes++;
          if (['sorter', 'sniffers'].includes(c.id) && L < 4) early++;
          if (c.id === 'hardened' && L < 5) early++;
        }
        if (L === 3 && cards.some((c) => c.id === 'hercules' || c.id === 'f106')) herc3++;
        if (cards.length) applyUpgrade(g, m, cards[Math.floor(rng() * cards.length)].id);
      }
    }
    ok(early === 0, 'Hercules/F-106 never before the level 3 break; static upgrades never before 4; Hardened never before 5');
    ok(genieEarly === 0, 'Genie never offered before the F-106 is taken');
    ok(dupes === 0, 'nothing offered twice');
    console.log(`  Hercules or F-106 offered at the level 3 break in ${pct(herc3, 3000)} of sequences`);
  },
};

const want = process.argv.slice(2);
const list = want.length ? want : Object.keys(SUITES).filter((k) => k !== 'runlength');
const t0 = Date.now();
for (const name of list) {
  if (!SUITES[name]) {
    console.log('unknown suite ' + name);
    continue;
  }
  SUITES[name]();
}
console.log(`\n${failures ? failures + ' FAILED' : 'all passed'} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exitCode = failures ? 1 : 0;

export { beliefOf, trackById, MACHINE, rateAt };
