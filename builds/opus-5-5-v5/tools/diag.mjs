// Quick diagnostics: what takes the cities, per operator.  node tools/diag.mjs casual 40
import { createSim, stepSim, levelDue } from '../src/sim.js';
import { mulberry32 } from '../src/units.js';
import { createOperator, operatorStep, pickUpgrade } from './operator.mjs';

const op = process.argv[2] || 'casual';
const N = Number(process.argv[3] || 40);
const byKind = {};
const byLevel = {};
let slipped = 0;
const stats = { missesF: 0, missesM: 0, wrongDiag: 0, sitesHit: 0, offline: 0, faultsOpen: 0 };
const times = [];
for (let s = 1; s <= N; s++) {
  const { g, m } = createSim(10000 + s);
  const o = createOperator(op, mulberry32(s * 7919 + 13));
  while (!g.over && g.time < 1800) {
    stepSim(g, m, 1 / 30);
    operatorStep(o, g, m, 1 / 30);
    g.events.length = 0;
    if (levelDue(g)) { pickUpgrade(g, m); g.level++; }
  }
  times.push(g.time / 60);
  for (const e of g.log) {
    if (e.type !== 'cityHit') continue;
    const lvl = Math.floor(e.t / 60) + 1;
    byKind[e.kind] = (byKind[e.kind] || 0) + 1;
    byLevel[lvl] = (byLevel[lvl] || 0) + 1;
    if (e.slipped) slipped++;
  }
  stats.missesF += g.stats.missesF; stats.missesM += g.stats.missesM; stats.wrongDiag += g.stats.wrongDiag;
  stats.sitesHit += g.stats.sitesHit; stats.offline += g.stats.offline.tubes + g.stats.offline.core + g.stats.offline.modem;
  stats.faultsOpen += m.faults.length;
}
times.sort((a, b) => a - b);
console.log(op, 'median', times[Math.floor(N / 2)].toFixed(1), 'p10', times[Math.floor(N / 10)].toFixed(1), 'p90', times[Math.floor(N * 0.9)].toFixed(1));
console.log('city hits by kind', byKind, 'slipped', slipped);
console.log('city hits by level', byLevel);
console.log('per run', Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, (v / N).toFixed(1)])));
