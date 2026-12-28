// The phone rings mid-shift. Two buttons, the sky keeps moving, ignoring it is
// allowed. Also home of applyFx, shared with the decisions between nights.

import { emit, addMeter, loadBig, removeTrack } from './units.js';
import { usePing } from './arsenal.js';
import { CALLS } from './story.js';

export const RING_SECONDS = 11;

export function applyFx(g, list) {
  for (const fx of list) {
    const [key, arg] = fx.split(':');
    const n = Number(arg);
    if (key === 'coffee') g.charges.coffee++;
    else if (key === 'ping') g.charges.ping++;
    else if (key === 'nextping') g.nextPing += n;
    else if (key === 'freeping') usePing(g, true);
    else if (key === 'score') g.score += n;
    else if (key === 'meter') addMeter(g, n);
    else if (key === 'trust') g.flags.trust += n;
    else if (key === 'pork') g.flags.pork += n;
    else if (key === 'missile') {
      g.missileMax += n;
      g.missileStock += n;
    } else if (key === 'triple') g.triple = n;
    else if (key === 'charges') g.chargeBonus++;
    else if (key === 'doomsday') g.flags.doomsday = true;
    else if (key === 'report') {
      g.flags.reported = true;
      g.flags.trust -= 5;
    } else if (key === 'loadbig') loadBig(g);
    else if (key === 'plan') g.flags.plan = arg;
    else if (key === 'turnback') {
      // Sends one saucer home, or talks the visitor out of its next call.
      const t = g.tracks.find((o) => o.kind === 'saucer' || o.kind === 'hopper' || o.kind === 'impostor');
      if (t) {
        emit(g, 'turnback', { x: t.x, y: t.y });
        removeTrack(g, t);
      } else g.ufoAt.shift();
    }
  }
}

export function resetPhone(g) {
  g.call = null;
  g.callAt = g.night === 1 ? 26 : 12 + g.rng() * 6;
}

function eligible(g) {
  return CALLS.filter((c) => c.night === g.night && !c.on && !g.usedCalls.has(c.id)
    && (c.provoked === undefined || c.provoked === g.provoked)
    && (c.minTrust === undefined || g.flags.trust >= c.minTrust)
    && (c.maxTrust === undefined || g.flags.trust <= c.maxTrust));
}

export function startCall(g, def) {
  g.usedCalls.add(def.id);
  g.call = { def, t: RING_SECONDS };
  emit(g, 'callRing', { def });
}

export function answerCall(g, which) {
  if (!g.call) return false;
  const { def } = g.call;
  const opt = which === 'a' ? def.a : def.b;
  g.call = null;
  g.callAt = g.nightTime + 26 + g.rng() * 8;
  g.stats.calls++;
  applyFx(g, opt.fx);
  emit(g, 'callAnswer', { def, opt });
  return true;
}

export function updatePhone(g, dt) {
  if (g.call) {
    g.call.t -= dt;
    if (g.call.t <= 0) {
      const { def } = g.call;
      g.call = null;
      g.callAt = g.nightTime + 22 + g.rng() * 8;
      g.stats.missed++;
      emit(g, 'callMissed', { def });
    }
    return;
  }
  if (g.phase !== 'wave' || g.nightTime < g.callAt) return;   // one at a time
  const list = eligible(g);
  if (!list.length) return;
  // Story calls go first so a short night never skips them.
  const story = list.find((c) => c.story);
  startCall(g, story || list[Math.floor(g.rng() * list.length)]);
}
