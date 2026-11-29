// Scripted operators for headless runs. They see only what the player sees (blips,
// tags, alarms, the panel's symptoms) and act at a fixed pace. They never misread a
// tag, so real people should do somewhat worse.

import {
  select, launchFighter, launchMissile, fighterOption, missileOption, fighterOn, missileOn,
  isVisible, shownPos, beliefOf, hostileCritical, dist, TUNE, trackById,
} from '../src/units.js';
import { SYSTEMS, sendCrew, sendCrewToSite, jobOn, crewFree, siteJob } from '../src/machine.js';
import { offerUpgrades, applyUpgrade } from '../src/upgrades.js';

export const PROFILES = {
  none: { gap: Infinity, react: Infinity, acc: 0, repairs: false },
  slow: { gap: 7, react: 12, acc: 0.6, repairs: false },
  casual: { gap: 4.5, react: 7, acc: 0.7, repairs: true },
  sharp: { gap: 2, react: 3.5, acc: 0.9, repairs: true },
};

const PREFS = [
  'hercules', 'f106', 'crew2', 'contract', 'markx', 'marginal', 'pamphlets', 'coffee', 'hangars',
  'genie', 'hardened', 'sorter', 'dew', 'relay', 'spares', 'sniffers', 'observers', 'phosphor',
];

export function pickUpgrade(g, m) {
  const cards = offerUpgrades(g, g.level);
  if (!cards.length) return null;
  cards.sort((a, b) => PREFS.indexOf(a.id) - PREFS.indexOf(b.id));
  applyUpgrade(g, m, cards[0].id);
  return cards[0].id;
}

// Seconds until a track reaches whichever ground target it points at (rough).
function urgency(g, t) {
  const p = shownPos(t);
  let best = 999;
  for (const c of g.cities) {
    if (!c.alive) continue;
    const rx = c.x - p.x;
    const ry = c.y - p.y;
    const along = (rx * t.vx + ry * t.vy) / t.speed;
    const cross = Math.abs(rx * t.vy - ry * t.vx) / t.speed;
    if (along > 0 && cross < 30) best = Math.min(best, along / t.speed);
  }
  return best;
}

export function createOperator(kind, rng) {
  const P = PROFILES[kind];
  return {
    kind, P, rng, t: 1, ignore: new Map(), seenFault: new Map(), coreSuspect: false,
    actions: 0,
  };
}

const knownFriendly = (op, t) => t.vis === 'AIRLINER' || t.vis === 'NOTHING' || t.vis === 'SLEIGH'
  || (!t.vis && t.iff === 'FRIEND' && !op.coreSuspect);

function tryRepair(op, g, m) {
  if (!op.P.repairs) return false;
  // Bomb damage first if it's a missile site or base, since those matter most.
  for (const [list, type] of [[g.sites, 'site'], [g.bases, 'base'], [g.radars, 'radar']]) {
    for (let i = 0; i < list.length; i++) {
      if (list[i].out && !siteJob(m, { type, i }) && crewFree(m)) {
        return sendCrewToSite(g, m, { type, i });
      }
    }
  }
  if (!crewFree(m)) return false;
  for (const f of m.faults) {
    const since = op.seenFault.get(f.id) ?? g.time;
    op.seenFault.set(f.id, since);
    if (g.time - since < op.P.react || jobOn(m, f.type)) continue;
    // A sharp operator waits for a quiet moment before taking the hit.
    if (op.kind === 'sharp' && hostileCritical(g).length) continue;
    let guess = f.type;
    if (f.named !== true && op.rng() > op.P.acc) {
      const others = Object.keys(SYSTEMS).filter((s) => s !== f.type && !jobOn(m, s));
      if (others.length) guess = others[Math.floor(op.rng() * others.length)];
    }
    return sendCrew(g, m, guess);
  }
  return false;
}

function engage(op, g) {
  const cands = g.tracks.filter((t) => isVisible(g, t) && !fighterOn(g, t.id) && !missileOn(g, t.id)
    && !(op.ignore.get(t.id) > g.time) && !knownFriendly(op, t));
  if (!cands.length) return false;
  cands.sort((a, b) => urgency(g, a) - urgency(g, b));
  const t = cands[0];
  const belief = beliefOf(t);
  if (!t.iff && !t.vis && belief !== 'hostile' && !g.effects.offline && !t.iffAt) {
    select(g, 'track', t.id);
    return true;
  }
  if (t.iffAt) return false;
  const hostile = belief === 'hostile' && !(op.coreSuspect && !t.vis && t.iff === 'NO REPLY' && t.kind !== 'fastmissile');
  const mo = missileOption(g, t);
  const fo = fighterOption(g, t);
  const fighterCan = fo.ok && t.kind !== 'fastmissile' && !(t.kind === 'fast' && !g.ups.has('f106'));
  if (hostile) {
    const mustMissile = t.kind === 'fast' || t.kind === 'fastmissile';
    if (mo.ok && (mustMissile || g.missileStock >= 2 || !fighterCan || urgency(g, t) < 18)) return launchMissile(g, t);
    if (fighterCan) return launchFighter(g, t);
    if (mo.ok) return launchMissile(g, t);
    op.ignore.set(t.id, g.time + 2);
    return false;
  }
  // Doubtful: let a pilot look.
  if (fighterCan) return launchFighter(g, t);
  op.ignore.set(t.id, g.time + 3);
  return false;
}

export function operatorStep(op, g, m, dt) {
  if (op.P.gap === Infinity) return;
  // The panel's symptoms tell a watchful operator the core is sick after a while.
  const core = m.faults.find((f) => f.type === 'core' && f.phase === 'active');
  op.coreSuspect = !!core && g.time - (op.seenFault.get(core.id) ?? g.time) > op.P.react && !g.ups.has('markx');
  for (const f of m.faults) if (!op.seenFault.has(f.id)) op.seenFault.set(f.id, g.time);
  op.t -= dt;
  if (op.t > 0) return;
  let acted = false;
  // Repairs are worth it when the sky is quiet or the fault has sat for a while.
  if (!hostileCritical(g).length || op.kind !== 'sharp') acted = tryRepair(op, g, m);
  if (!acted) acted = engage(op, g);
  if (!acted && op.kind === 'sharp') acted = tryRepair(op, g, m);
  if (acted) {
    op.actions++;
    op.t = op.P.gap;
  } else op.t = 0.25;
}

export { trackById, dist, TUNE };
