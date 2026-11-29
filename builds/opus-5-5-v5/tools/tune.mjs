// Sweep ramp settings against the scripted operators.  node tools/tune.mjs 1.10:1.18 1.11:1.16 ...
import { createSim, stepSim, levelDue } from '../src/sim.js';
import { mulberry32 } from '../src/units.js';
import { RAMP } from '../src/director.js';
import { createOperator, operatorStep, pickUpgrade } from './operator.mjs';

const N = Number(process.env.N || 40);
function median(op) {
  const t = [];
  for (let s = 1; s <= N; s++) {
    const { g, m } = createSim(10000 + s);
    const o = createOperator(op, mulberry32(s * 7919 + 13));
    while (!g.over && g.time < 1800) {
      stepSim(g, m, 1 / 30);
      operatorStep(o, g, m, 1 / 30);
      g.events.length = 0;
      if (levelDue(g)) { pickUpgrade(g, m); g.level++; }
    }
    t.push(g.time / 60);
  }
  t.sort((a, b) => a - b);
  return t[Math.floor(N / 2)];
}
for (const arg of process.argv.slice(2)) {
  const [a, b, from] = arg.split(':').map(Number);
  RAMP.rate = a;
  RAMP.lateRate = b;
  if (from) RAMP.lateFrom = from;
  console.log(`rate ${a} late ${b} from ${RAMP.lateFrom}: casual ${median('casual').toFixed(1)}  sharp ${median('sharp').toFixed(1)}`);
}
