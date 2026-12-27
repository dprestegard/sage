// Headless campaign runs with a scripted operator, to check the whole week plays
// through and to tune it. It only acts on what a player could see.
//
//   node tools/sim.mjs [runs]             summary for each side, difficulty and operator
//   node tools/sim.mjs [runs] usa shoot   one side only; "shoot" also fires at the UFO
//   node tools/sim.mjs trace 7 1 sharp ussr   one run with a night-by-night trace (seed 7)

import { pathToFileURL } from 'node:url';
import { chooseSide } from '../src/sides/index.js';
import { newGame, stepGame, isOver, startNight } from '../src/sim.js';
import {
  select, launchMissile, launchFighter, missileOption, fighterOption, computeThreats, belief,
  isVisible, isHostile, fighterOn, jetsOn, missilesOn, citiesDown, needsRocket,
} from '../src/units.js';
import { fixGag } from '../src/gags.js';
import { answerCall, applyFx, RING_SECONDS } from '../src/phone.js';
import { fireBig, useCoffee, usePing } from '../src/arsenal.js';
import { offerUpgrades, applyUpgrade } from '../src/upgrades.js';
import { DECISIONS, endingFor } from '../src/story.js';

const DT = 1 / 30;
const SHOOT = process.argv.includes('shoot');

export const OPERATORS = {
  idle: null,
  novice: { every: 5.5, toys: 0.25 },
  casual: { every: 3.8, toys: 0.5 },
  sharp: { every: 2.0, toys: 1 },
};

export function act(g, op, rnd) {
  // Told to, it sends a missile after the visitor as soon as one will reach.
  const visitor = g.tracks.find((t) => t.kind === 'ufo');
  if (SHOOT && visitor && !missilesOn(g, visitor.id).length && missileOption(g, visitor).ok) {
    launchMissile(g, visitor);
    return;
  }
  if (g.gag && g.gag.age > 3) { fixGag(g); return; }
  if (g.call && g.call.t < RING_SECONDS - 3 && rnd() < op.toys) { answerCall(g, rnd() < 0.7 ? 'a' : 'b'); return; }
  if (g.big && g.tracks.filter(isHostile).length >= 2 && rnd() < op.toys) { fireBig(g); return; }
  const threats = computeThreats(g);
  if (threats.filter((t) => t.critical).length >= 3) useCoffee(g);
  if (g.tracks.some((t) => t.boss === 'geese') && !g.tracks.some((t) => t.vis === 'GOOSE')) usePing(g);
  if (g.tracks.filter((t) => isVisible(g, t) && belief(t) === 'unknown' && t.kind !== 'ufo').length >= 3) usePing(g);

  // What is worth another weapon: not a friend, and not already covered.
  // An impostor gives itself away by its wobble, so a sharp eye sends a jet.
  const fishy = (t) => t.kind === 'impostor' && !t.vis && t.asked;
  const open = (t) => isVisible(g, t) && !t.shield && !t.leaving && t.kind !== 'ufo'
    && (belief(t) !== 'friend' || (fishy(t) && op.toys >= 0.5))
    && jetsOn(g, t.id).length + missilesOn(g, t.id).length < t.hp;
  const order = [
    ...threats.map((th) => th.track),
    ...g.tracks.filter((t) => t.kind === 'egg' || t.kind === 'cruise'),
    ...g.tracks.filter((t) => t.kind === 'spy'),
    ...g.tracks.filter((t) => t.boss),
    ...g.tracks.filter((t) => fishy(t)),
    ...[...g.tracks].sort((a, b) => a.remaining - b.remaining),
  ];
  const jet = (t, type) => {
    if (!fighterOption(g, t, type).ok) return false;
    launchFighter(g, t, type);
    return true;
  };
  const rocket = (t) => {
    if (!missileOption(g, t).ok) return false;
    launchMissile(g, t);
    return true;
  };
  for (const t of order) {
    if (!t.alive || !open(t)) continue;
    const b = belief(t);
    if (fishy(t)) {
      if (jet(t, 'shortjet') || jet(t, 'longjet')) return;
      continue;
    }
    if (b === 'unknown' && !t.asked && !needsRocket(t)) { select(g, 'track', t.id); return; }
    if (b === 'unknown' && !t.iff && !needsRocket(t)) continue;
    if (needsRocket(t)) {
      if (rocket(t)) return;
      continue;
    }
    if (b === 'unknown') {
      if (jetsOn(g, t.id).length === 0 && (jet(t, 'shortjet') || jet(t, 'longjet'))) return;
      continue;
    }
    const critical = threats.some((th) => th.track === t && th.critical);
    if (t.kind === 'spy' || t.kind === 'carrier' || t.kind === 'fast') {
      if (jet(t, 'longjet') || rocket(t)) return;
      continue;
    }
    if (t.boss) {
      // A player who has the menu open over a boss presses two keys, not one.
      let sent = 0;
      for (const weapon of [() => jet(t, 'shortjet'), () => jet(t, 'longjet'), () => rocket(t)]) {
        if (sent < 2 && jetsOn(g, t.id).length + missilesOn(g, t.id).length < t.hp && weapon()) sent++;
      }
      if (sent) return;
      continue;
    }
    if (critical) {
      if (rocket(t) || jet(t, 'shortjet') || jet(t, 'longjet')) return;
      continue;
    }
    if (jet(t, 'shortjet')) return;
    if (g.missileStock > 2 && rocket(t)) return;
    if (jet(t, 'longjet')) return;
  }
}

export function play(seed, diffIndex, opName, trace = false, side = 'ussr', onStep = null) {
  chooseSide(side);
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
    if (onStep) onStep(g);
    for (const e of g.events) {
      counts[e.type] = (counts[e.type] || 0) + 1;
      if (trace && ['waveEnd', 'bossSpawn', 'bossDown', 'bigReady', 'bigFire', 'cityHit', 'gameOver', 'win', 'gagStart', 'callRing', 'scandal', 'goose', 'shieldDown', 'westHelp', 'spy', 'photographed', 'carrier', 'cruise', 'abductor', 'beamStart', 'saved', 'impostor', 'unmask',
        'ufo', 'ufoGone', 'ufoDown', 'invasion', 'swat', 'swatJet', 'blackout', 'tubesBack'].includes(e.type)) {
        const info = e.city ? e.city.name + (e.track ? ' by ' + e.track.kind : '') : e.id || (e.def && e.def.id) || (e.gag && e.gag.type) || '';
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

// Run from the command line; quiet when imported.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === 'trace') {
    const r = play(Number(process.argv[3] || 1), Number(process.argv[4] || 1), process.argv[5] || 'sharp', true, process.argv[6] || 'ussr');
    console.log(r.won ? 'WON' : `LOST on night ${r.night}${r.boss ? ' at ' + r.boss : ''}`, r.minutes.toFixed(1), 'min', r.ending);
    console.table(r.nights);
    console.log(r.stats);
  } else {
    const runs = Number(process.argv[2] || 30);
    const sides = ['usa', 'ussr'].filter((id) => process.argv.includes(id));
    for (const side of sides.length ? sides : ['usa', 'ussr']) {
      const rows = [];
      const endings = {};
      for (const [di, dn] of [[0, 'easy'], [1, 'normal'], [2, 'hard']]) {
        for (const op of ['idle', 'novice', 'casual', 'sharp']) {
          const res = [];
          for (let seed = 1; seed <= runs; seed++) res.push(play(seed, di, op, false, side));
          const lostAt = {};
          for (const r of res) {
            endings[r.ending] = (endings[r.ending] || 0) + 1;
            if (!r.won) lostAt[r.night + (r.boss ? ':' + r.boss : '')] = (lostAt[r.night + (r.boss ? ':' + r.boss : '')] || 0) + 1;
          }
          const won = res.filter((r) => r.won);
          const mean = (key) => (res.reduce((a, r) => a + r.stats[key], 0) / res.length).toFixed(1);
          rows.push({
            diff: dn, op, won: `${won.length}/${runs}`,
            medianMin: median(res.map((r) => r.minutes)).toFixed(1),
            winMin: won.length ? median(won.map((r) => r.minutes)).toFixed(1) : '-',
            cityHits: mean('cityHits'), ufo: mean('ufoSeen'), shot: mean('ufoShot'), wake: mean('wake'),
            stuck: res.filter((r) => r.stuck).length,
            lostAt: Object.entries(lostAt).map(([k, v]) => `${k}=${v}`).join(' '),
          });
        }
      }
      console.log(side.toUpperCase() + (SHOOT ? ' (shooting at the UFO)' : ''), endings);
      console.table(rows);
    }
  }
}
