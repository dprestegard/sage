// Headless campaign runs with a scripted operator, to check the whole week plays
// through and to tune it. It only acts on what a player could see.
//
//   node tools/sim.mjs            summary for each difficulty and operator
//   node tools/sim.mjs trace 7    one run with a night-by-night trace (seed 7)

import { newGame, stepGame, isOver, startNight } from '../src/sim.js';
import {
  select, launchMissile, launchFighter, missileOption, fighterOption, computeThreats, belief,
  isVisible, isHostile, fighterOn, missilesOn, citiesDown, dist,
} from '../src/units.js';
import { fixGag } from '../src/gags.js';
import { answerCall, applyFx, RING_SECONDS } from '../src/phone.js';
import { fireBig, useCoffee, usePing } from '../src/arsenal.js';
import { offerUpgrades, applyUpgrade } from '../src/upgrades.js';
import { DECISIONS, endingFor } from '../src/story.js';

const DT = 1 / 30;

export const OPERATORS = {
  idle: null,
  novice: { every: 5.5, toys: 0.25 },
  casual: { every: 3.8, toys: 0.5 },
  sharp: { every: 2.0, toys: 1 },
};

function act(g, op, rnd) {
  if (g.gag && g.gag.age > 3) { fixGag(g); return; }
  if (g.call && g.call.t < RING_SECONDS - 3 && rnd() < op.toys) { answerCall(g, rnd() < 0.7 ? 'a' : 'b'); return; }
  if (g.big && g.tracks.filter(isHostile).length >= 2 && rnd() < op.toys) { fireBig(g); return; }
  const threats = computeThreats(g);
  if (threats.filter((t) => t.critical).length >= 3) useCoffee(g);
  if (g.tracks.some((t) => t.boss === 'geese') && !g.tracks.some((t) => t.vis === 'GOOSE')) usePing(g);
  if (g.tracks.filter((t) => isVisible(g, t) && belief(t) === 'unknown').length >= 3) usePing(g);

  const open = (t) => isVisible(g, t) && !t.shield && belief(t) !== 'friend'
    && !(fighterOn(g, t.id) && t.hp <= 1) && missilesOn(g, t.id).length < t.hp;
  const order = [
    ...threats.map((th) => th.track),
    ...g.tracks.filter((t) => t.kind === 'egg'),
    ...g.tracks.filter((t) => t.boss),
    ...[...g.tracks].sort((a, b) => a.remaining - b.remaining),
  ];
  for (const t of order) {
    if (!t.alive || !open(t)) continue;
    const b = belief(t);
    if (b === 'unknown' && !t.asked) { select(g, 'track', t.id); return; }
    if (b === 'unknown' && !t.iff) continue;
    if (b === 'hostile' && missileOption(g, t).ok) { launchMissile(g, t); return; }
    if (!fighterOn(g, t.id) && fighterOption(g, t).ok && (b !== 'hostile' || t.kind !== 'fast')) {
      launchFighter(g, t);
      return;
    }
  }
}

export function play(seed, diffIndex, opName, trace = false) {
  const op = OPERATORS[opName];
  let s = seed * 2654435761 % 4294967296;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const g = newGame(seed, diffIndex);
  const nights = [];
  let t = 0;
  let nightStart = 0;
  let wait = 2;
  const counts = {};
  while (!isOver(g) && t < 3600) {
    stepGame(g, DT);
    t += DT;
    for (const e of g.events) {
      counts[e.type] = (counts[e.type] || 0) + 1;
      if (trace && ['waveEnd', 'bossSpawn', 'bossDown', 'bigReady', 'bigFire', 'cityHit', 'gameOver', 'win', 'gagStart', 'callRing', 'scandal', 'goose', 'shieldDown', 'soviet'].includes(e.type)) {
        const info = e.city ? e.city.name : e.id || (e.def && e.def.id) || (e.gag && e.gag.type) || '';
        console.log(`  n${g.night} ${g.nightTime.toFixed(0).padStart(3)}s ${e.type} ${info}`);
      }
    }
    g.events.length = 0;
    if (op) {
      wait -= DT;
      if (wait <= 0) {
        act(g, op, rnd);
        wait = op.every * (0.7 + rnd() * 0.6);
      }
    }
    if (g.phase === 'clear') {
      nights.push({ night: g.night, secs: Math.round(t - nightStart), down: citiesDown(g), score: Math.round(g.score) });
      nightStart = t;
      const d = DECISIONS[g.night - 1];
      applyFx(g, d.options[Math.floor(rnd() * d.options.length)].fx);
      const cards = offerUpgrades(g, g.night);
      if (cards.length) applyUpgrade(g, cards[0].id);
      startNight(g, g.night + 1);
      if (trace) console.log(`--- night ${g.night} (ups: ${[...g.ups].join(' ')})`);
    }
  }
  nights.push({ night: g.night, secs: Math.round(t - nightStart), down: citiesDown(g), score: Math.round(g.score) });
  return {
    won: g.won, night: g.night, minutes: t / 60, score: Math.round(g.score), stats: g.stats,
    ending: endingFor(g), nights, counts, stuck: t >= 3600, boss: g.boss && !g.boss.done ? g.boss.id : null,
  };
}

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

if (process.argv[2] === 'trace') {
  const r = play(Number(process.argv[3] || 1), Number(process.argv[4] || 1), process.argv[5] || 'sharp', true);
  console.log(r.won ? 'WON' : `LOST on night ${r.night}${r.boss ? ' at ' + r.boss : ''}`, r.minutes.toFixed(1), 'min', r.ending);
  console.table(r.nights);
  console.log(r.stats);
} else {
  const runs = Number(process.argv[2] || 30);
  const rows = [];
  for (const [di, dn] of [[0, 'easy'], [1, 'normal'], [2, 'hard']]) {
    for (const op of ['novice', 'casual', 'sharp']) {
      const res = [];
      for (let seed = 1; seed <= runs; seed++) res.push(play(seed, di, op));
      const lostAt = {};
      for (const r of res) if (!r.won) lostAt[r.night + (r.boss ? ':' + r.boss : '')] = (lostAt[r.night + (r.boss ? ':' + r.boss : '')] || 0) + 1;
      const won = res.filter((r) => r.won);
      rows.push({
        diff: dn, op, won: `${won.length}/${runs}`,
        medianMin: median(res.map((r) => r.minutes)).toFixed(1),
        winMin: won.length ? median(won.map((r) => r.minutes)).toFixed(1) : '-',
        cityHits: (res.reduce((a, r) => a + r.stats.cityHits, 0) / res.length).toFixed(1),
        stuck: res.filter((r) => r.stuck).length,
        lostAt: Object.entries(lostAt).map(([k, v]) => `${k}=${v}`).join(' '),
      });
    }
  }
  console.table(rows);
}
