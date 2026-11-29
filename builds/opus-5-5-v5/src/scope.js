// The VGA layer over the scope region: console metal around the bezel, corner
// readouts, ground labels, banners, the coaching hint, callouts, and the track tag and
// pop-up menu at the blip. Also light-gun hit testing and Tab order.
// The round scope itself is drawn by analog.js underneath; this layer leaves it clear.

import {
  C, rect, frame, line, pset, drawText, drawTextC, drawTextR, textWidth, label, labelC,
  fillOutsideCircle, bevel,
} from './vga.js';
import {
  SCOPE, AREA, TUNE, shownPos, isVisible, bearing, dist, isAirborne, isChasing,
  fighterName, missileName, fighterOption, missileOption, fighterOn, missileOn, readyFighters,
  selectedTrack, selectedFighter, selectedGround, trackById, clampToScope, beyondRim, goalObj,
  hitChance, hostileCritical,
} from './units.js';
import { radarWedge } from './map.js';
import { SYSTEMS, crewFree, siteJob } from './machine.js';
import { unlocatedStatic } from './threats.js';
import { LEVEL_SECONDS } from './director.js';

const { cx, cy, r: R } = SCOPE;
const TAU = Math.PI * 2;
const blinkAt = (now, hz) => (Math.floor(now * hz) & 1) === 0;

const clock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

// ---------------------------------------------------------------- frame

function drawMetal() {
  fillOutsideCircle(0, 0, 480, 480, cx, cy, R + 10, C.STEEL);
  // a few rivets and seams so it reads as a console, not a void
  for (const [x, y] of [[8, 8], [471, 8], [8, 471], [471, 471]]) {
    rect(x - 1, y - 1, 3, 3, C.SLATE);
    pset(x - 1, y - 1, C.GRAY);
  }
  rect(479, 0, 1, 480, C.BLACK);
}

function cornerReadouts(g, m, now) {
  // (row 1 is left for the banner)
  drawText('LEVEL ' + g.level, 6, 15, C.AMBER, true, C.BLACK);
  const left = g.level * LEVEL_SECONDS - g.time;
  drawText('NEXT ' + clock(left), 6, 34, C.GRAY);

  drawTextR('CITIES LOST', 474, 16, C.GRAY);
  for (let i = 0; i < TUNE.maxCitiesLost; i++) {
    const x = 474 - (TUNE.maxCitiesLost - i) * 12 + 2;
    if (i < g.stats.citiesLost) rect(x, 27, 9, 9, C.RED);
    else frame(x, 27, 9, 9, C.SLATE);
  }

  // crews and the repair keys, bottom left (inside the curve of the bezel)
  m.crews.forEach((crew, i) => {
    const y = 448 - i * 10;
    let word;
    let col = C.GRAY;
    if (crew.job) {
      const where = crew.job.kind === 'site' ? goalObj(g, crew.job.goal).short || 'SITE' : SYSTEMS[crew.job.system].name;
      word = where + ' ' + Math.ceil(Math.max(0, crew.timer)) + 'S';
      col = C.AMBER;
    } else if (crew.rest > 0) word = 'COFFEE';
    else {
      word = 'READY';
      col = C.P7;
    }
    drawText('C' + (i + 1), 6, y, C.GRAY);
    drawText(word, 30, y, col);
  });
  drawText('Q', 6, 458, C.AMBER);
  drawText('TUBES', 16, 458, C.GRAY);
  drawText('W', 64, 458, C.AMBER);
  drawText('CORE', 74, 458, C.GRAY);
  drawText('E', 6, 468, C.AMBER);
  drawText('MODEMS', 16, 468, C.GRAY);

  // weapons, bottom right
  const fr = readyFighters(g);
  drawTextR('1 ' + fighterName(g) + ' X' + fr, 474, 458, fr ? C.AMBER : C.SLATE);
  const ms = g.missileStock;
  drawTextR('2 ' + missileName(g) + ' X' + ms, 474, 468, ms ? C.AMBER : C.SLATE);
}

// ---------------------------------------------------------------- labels

function groundLabels(g, threats, now) {
  const hot = new Map();
  for (const th of threats) {
    const k = th.goal.type + th.goal.i;
    const prev = hot.get(k);
    if (!prev || (th.tier === 'hostile' && prev.tier !== 'hostile') || (th.tier === prev.tier && th.eta < prev.eta)) hot.set(k, th);
  }
  g.cities.forEach((c, i) => {
    const th = hot.get('city' + i);
    if (!c.alive) {
      drawTextC('ASH', c.x, c.y + 9, C.SLATE);
      return;
    }
    if (th && th.tier === 'hostile' && th.critical) {
      const text = c.name + ' ' + Math.ceil(th.eta) + 'S';
      labelC(text, c.x, c.y + 19, blinkAt(now, 3) ? C.AMBER : C.RED);
    } else if (th && th.tier === 'unknown' && th.critical) {
      drawTextC(c.name, c.x, c.y + 18, C.P7);
      labelC('UNKNOWN INBOUND', c.x, c.y + 28, C.GRAY);
    } else drawTextC(c.name, c.x, c.y + 9, th ? C.AMBER : C.OLIVE);
  });
  const others = [
    ...g.sites.map((o, i) => ({ o, type: 'site', i })),
    ...g.bases.map((o, i) => ({ o, type: 'base', i })),
    ...g.radars.map((o, i) => ({ o, type: 'radar', i })),
  ];
  for (const { o, type, i } of others) {
    const th = hot.get(type + i);
    if (th && th.tier === 'hostile' && th.critical) {
      labelC(o.name + ' ' + Math.ceil(th.eta) + 'S', o.x, o.y + 19, blinkAt(now, 3) ? C.AMBER : C.RED);
    } else if (th && th.critical) {
      labelC('UNKNOWN INBOUND', o.x, o.y + 18, C.GRAY);
    } else if (o.out) {
      labelC(o.short + ' OUT', o.x, o.y + 9, blinkAt(now, 2) ? C.AMBER : C.BROWN);
    }
  }
}

function wedgeLabels(g, now) {
  for (let i = 0; i < g.radars.length; i++) {
    const w = radarWedge(i);
    const mid = w.a0 + w.width / 2;
    const x = cx + Math.cos(mid) * R * 0.3;
    const y = cy + Math.sin(mid) * R * 0.3;
    if (g.effects.repairDark === i) labelC('REDIALING ' + g.radars[i].name, x, y, C.AMBER);
    else if (g.radars[i].out) labelC('NO RADAR: ' + g.radars[i].name, x, y, blinkAt(now, 2) ? C.AMBER : C.BROWN);
  }
  // A static wedge with no S track yet gets a STATIC note near the rim.
  for (const t of g.tracks) {
    if (t.kind !== 'static' || t.located || Math.hypot(t.x - cx, t.y - cy) > R + 30) continue;
    const a = Math.atan2(t.y - cy, t.x - cx);
    labelC('STATIC', cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86 - 4, blinkAt(now, 2) ? C.P7 : C.OLIVE);
  }
}

// ---------------------------------------------------------------- banner and hint

function banner(g, m, threats, ui, now) {
  const crit = hostileCritical(g)[0];
  const warn = m.faults.find((f) => f.phase === 'warn');
  const named = m.faults.find((f) => f.named && g.ups.has('marginal'));
  const alt = Math.floor(now / 1.3) & 1;
  let text = '';
  let style = 'plain';
  if (warn && !(crit && alt)) {
    text = 'MACHINE FAULT: DIAGNOSE (Q TUBES · W CORE · E MODEM)';
    style = 'warn';
  } else if (crit) {
    const tgt = goalObj(g, crit.goal);
    text = '!! ' + tgt.name + ' UNDER ATTACK ' + Math.ceil(crit.eta) + 'S !!';
    style = 'attack';
  } else if (g.effects.offline) {
    text = 'COMPUTER OFFLINE: NO IFF, NO ALARMS';
    style = 'warn';
  } else if (named) {
    text = 'MARGINAL CHECK: ' + SYSTEMS[named.type].long + ' (' + SYSTEMS[named.type].key + ')';
    style = 'plain';
  }
  if (text) {
    const w = textWidth(text);
    const blink = blinkAt(now, 4);
    const bg = style === 'attack' ? (blink ? C.RED : C.MAROON) : style === 'warn' ? (blink ? C.AMBER : C.BROWN) : C.BLACK;
    const fg = style === 'attack' ? C.WHITE : style === 'warn' ? (blink ? C.BLACK : C.AMBER) : C.AMBER;
    rect(cx - w / 2 - 4, 1, w + 8, 11, bg);
    drawTextC(text, cx, 3, fg);
  }
  // The coaching hint gives way when a threat is arriving along the bottom edge.
  const fromBelow = threats.some((t) => t.critical
    && Math.abs(bearing(shownPos(t.track).x, shownPos(t.track).y) - Math.PI / 2) < 0.7);
  if (ui.hint && !fromBelow) {
    const w = textWidth(ui.hint);
    rect(cx - w / 2 - 4, 467, w + 8, 11, C.BLACK);
    frame(cx - w / 2 - 4, 467, w + 8, 11, C.SLATE);
    drawTextC(ui.hint, cx, 469, C.AMBER);
  }
}

function drawCallouts(fx) {
  for (const c of fx.callouts) {
    if (c.age > c.life - 0.3 && (Math.floor(c.age * 16) & 1)) continue;
    const w = textWidth(c.text);
    const h = c.big ? 16 : 8;
    const x = Math.round(Math.max(AREA.x + 4, Math.min(AREA.w - w - 4, c.x - w / 2)));
    const y = Math.round(Math.max(30, Math.min(AREA.h - 40, c.y - c.age * 8)));
    rect(x - 3, y - 2, w + 6, h + 4, C.BLACK);
    drawText(c.text, x, y, c.color, c.big);
  }
}

// ---------------------------------------------------------------- pop-up

const POP_W = 168;
const LINE = 10;
const ROW = 12;

function trackHeader(g, t, now) {
  const lines = [];
  let id;
  if (t.kind === 'fastmissile') id = 'FAST MISSILE';
  else if (t.kind === 'static' && t.located) id = 'S TRACK';
  else if (t.vis) id = 'SEEN: ' + t.vis;
  else if (g.effects.offline) id = 'NO IFF';
  else if (t.iffAt) id = 'IFF...';
  else id = t.iff || 'IFF...';
  lines.push({ text: t.num + ' ' + id, color: C.P7 });
  lines.push({ text: t.knots + 'KT  ' + t.alt + 'K FT', color: C.P7 });
  let verdict = '';
  if (t.kind === 'fastmissile') verdict = 'MISSILES ONLY!';
  else if (t.vis === 'BOMBER') verdict = 'CONFIRMED HOSTILE';
  else if (t.vis === 'CARRIER') verdict = t.launched ? 'GOING HOME' : 'CARRIER! STOP IT';
  else if (t.vis === 'AIRLINER') verdict = 'CIVILIAN. HOLD.';
  else if (t.vis === 'SLEIGH') verdict = 'EIGHT TINY ENGINES';
  else if (t.vis === 'NOTHING') verdict = 'NOTHING THERE';
  else if (t.kind === 'static' && t.located) verdict = 'STATIC BOMBER';
  else if (g.effects.offline) verdict = 'COMPUTER OFFLINE';
  else if (t.iff === 'NO REPLY') verdict = 'LIKELY HOSTILE';
  else if (t.iff === 'GARBLED') verdict = 'DOUBTFUL: LOOK';
  else if (t.iff === 'FRIEND') verdict = 'SQUAWKS FRIEND';
  if (verdict) lines.push({ text: verdict, color: C.AMBER });
  if (beyondRim(t)) lines.push({ text: 'DEW: FAR OUT', color: C.AMBER });
  if (t.kind === 'fast') lines.push({ text: 'FAST + HIGH', color: blinkAt(now, 5) ? C.AMBER : C.P7 });
  return lines;
}

const pctText = (p) => (p >= 1 ? 'SURE' : Math.round(p * 100) + '%');

function trackRows(g, t) {
  const rows = [];
  const f = fighterOption(g, t);
  const fn = fighterName(g);
  const fWhy = { SENT: 'SENT', NONE: 'NONE UP', BASE: 'BASE OUT', FAST: 'TOO FAST' };
  const fk = g.ups.has('f106') ? 'f106' : 'f102';
  const genie = g.ups.has('genie') && g.ups.has('f106');
  let fInfo = f.ok ? (f.retask ? 'TURN' : 'X' + readyFighters(g)) : fWhy[f.reason];
  if (f.ok && (t.vis === 'BOMBER' || t.vis === 'CARRIER' || (t.kind === 'static' && t.located))) {
    const p = genie ? 1 : hitChance(g, fk, t.kind === 'carrier' ? 'bomber' : t.kind);
    fInfo += ' ' + (p ? pctText(p) : 'NO');
  }
  rows.push({ action: 'fighter', key: '1', label: fn, info: fInfo, enabled: f.ok });
  const m = missileOption(g, t);
  const mWhy = { SENT: 'SENT', EMPTY: 'EMPTY', RANGE: 'RANGE', SITE: 'SITE OUT' };
  let mInfo = m.ok ? 'X' + g.missileStock : mWhy[m.reason];
  if (m.ok && (t.kind === 'fastmissile' || t.vis || t.kind === 'fast' || (t.kind === 'static' && t.located))) {
    const kind = t.kind === 'ghost' ? 'bomber' : t.kind;
    mInfo += ' ' + (g.ups.has('hercules') ? 'BLAST' : pctText(hitChance(g, 'bomarc', kind)));
  }
  rows.push({ action: 'missile', key: '2', label: missileName(g), info: mInfo, enabled: m.ok });
  if (fighterOn(g, t.id)) rows.push({ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true });
  return rows;
}

// Friends the player knows about that a blast on this track would also take.
export function knownFriendsInBlast(g, t, radius = TUNE.herculesRadius) {
  const p = shownPos(t);
  let n = g.fighters.filter((f) => isAirborne(f) && dist(f.x, f.y, p.x, p.y) <= radius).length;
  for (const o of g.tracks) {
    if (o === t || !isVisible(g, o)) continue;
    if (!(o.vis === 'AIRLINER' || o.vis === 'SLEIGH' || (!o.vis && o.iff === 'FRIEND'))) continue;
    const q = shownPos(o);
    if (dist(q.x, q.y, p.x, p.y) <= radius) n++;
  }
  return n;
}

// Place a box beside the blip: never over it, always inside the scope area.
function placeBox(g, px, py, w, h) {
  const GAP = 16;
  const options = [
    [px + GAP, py - 18], [px - GAP - w, py - 18],
    [px - w / 2, py + GAP], [px - w / 2, py - GAP - h],
    [px + GAP, py - h + 10], [px - GAP - w, py - h + 10],
  ];
  let best = null;
  options.forEach(([ox, oy], pref) => {
    const x = Math.round(Math.max(AREA.x + 4, Math.min(AREA.w - w - 4, ox)));
    const y = Math.round(Math.max(AREA.y + 14, Math.min(AREA.h - h - 14, oy)));
    let cost = pref;
    if (px > x - 12 && px < x + w + 12 && py > y - 12 && py < y + h + 12) cost += 10000;
    for (const t of g.tracks) {
      if (!isVisible(g, t)) continue;
      const q = shownPos(t);
      if ((q.x !== px || q.y !== py) && q.x > x - 6 && q.x < x + w + 6 && q.y > y - 6 && q.y < y + h + 6) cost += 12;
    }
    // Hiding a city is worse than hiding open sky: it may be the one under attack.
    for (const c of g.cities) {
      if (c.alive && c.x > x - 8 && c.x < x + w + 8 && c.y > y - 8 && c.y < y + h + 8) cost += 16;
    }
    if (!best || cost < best.cost) best = { x, y, w, h, cost };
  });
  return best;
}

const GROUND_WORD = { site: 'MISSILE SITE', base: 'FIGHTER BASE', radar: 'RADAR SITE' };

// The tag and menu for the current selection, or null. Used for drawing and clicks.
export function layoutPopup(g, m, now = 0) {
  let head;
  let rows;
  let foot = [];
  let anchor;
  const t = selectedTrack(g);
  const f = selectedFighter(g);
  const gs = selectedGround(g);
  if (t) {
    if (!t.paints.length) return null;
    anchor = shownPos(t);
    head = trackHeader(g, t, now);
    if (!isVisible(g, t)) head.push({ text: 'SIGNAL LOST', color: C.AMBER });
    rows = trackRows(g, t);
    if (g.ups.has('hercules') && missileOption(g, t).ok) {
      const n = knownFriendsInBlast(g, t);
      if (n) foot.push({ text: '! ' + n + (n > 1 ? ' FRIENDS' : ' FRIEND') + ' IN BLAST', color: C.RED });
    }
  } else if (f) {
    anchor = clampToScope(f.x, f.y);
    const target = f.targetId ? trackById(g, f.targetId) : null;
    const doing = f.state === 'attack' ? 'ATTACKING ' : f.state === 'id' ? 'LOOKING AT ' : 'CHASING ';
    head = [
      { text: f.callsign + ' ' + fighterName(g), color: C.P7 },
      { text: target ? doing + target.num : f.damaged ? 'DAMAGED, GOING HOME' : 'HEADING HOME', color: C.P7 },
      { text: 'TRIES LEFT ' + Math.max(0, f.tries), color: C.GRAY },
    ];
    rows = target && isChasing(f) ? [{ action: 'recall', key: 'R', label: 'RECALL', info: '', enabled: true }] : [];
    if (!f.damaged) foot = [{ text: 'CLICK A TRACK TO RETARGET', color: C.AMBER }];
  } else if (gs) {
    const o = goalObj(g, gs);
    if (!o) return null;
    anchor = { x: o.x, y: o.y };
    head = [
      { text: o.name, color: C.P7 },
      { text: GROUND_WORD[gs.type], color: C.GRAY },
      { text: o.out ? 'OUT OF ACTION' : 'OPERATIONAL', color: o.out ? C.RED : C.P7 },
    ];
    const job = siteJob(m, gs);
    const free = crewFree(m);
    rows = o.out ? [{
      action: 'crew', key: 'C', label: 'SEND CREW',
      info: job ? 'ON IT' : free ? Math.round(TUNE.siteRepair * (g.ups.has('coffee') ? 0.6 : 1)) + 'S' : 'BUSY',
      enabled: !job && !!free,
    }] : [];
  } else return null;

  const w = POP_W;
  const h = 4 + head.length * LINE + rows.length * ROW + foot.length * LINE + 2;
  const px = Math.round(anchor.x);
  const py = Math.round(anchor.y);
  const box = placeBox(g, px, py, w, h);
  let y = box.y + 4 + head.length * LINE;
  for (const row of rows) {
    row.x = box.x + 3;
    row.y = y;
    row.w = w - 6;
    row.h = ROW - 1;
    y += ROW;
  }
  return {
    ...box, head, rows, foot, footY: y + 1, anchor: { x: px, y: py },
    close: { x: box.x + w - 11, y: box.y + 2, w: 9, h: 9 },
  };
}

const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

function drawPopup(pop, mouse) {
  rect(pop.x, pop.y, pop.w, pop.h, C.BLACK);
  frame(pop.x, pop.y, pop.w, pop.h, C.AMBER);
  // a leader line from the box to its blip
  const ex = Math.max(pop.x, Math.min(pop.x + pop.w - 1, pop.anchor.x));
  const ey = Math.max(pop.y, Math.min(pop.y + pop.h - 1, pop.anchor.y));
  line(ex, ey, pop.anchor.x + Math.sign(ex - pop.anchor.x) * 9, pop.anchor.y + Math.sign(ey - pop.anchor.y) * 9, C.BROWN);
  pop.head.forEach((l, i) => drawText(l.text, pop.x + 4, pop.y + 4 + i * LINE, l.color));
  drawText('X', pop.close.x + 1, pop.close.y + 1, inside(pop.close, mouse.x, mouse.y) ? C.WHITE : C.GRAY);
  for (const row of pop.rows) {
    const hot = row.enabled && inside(row, mouse.x, mouse.y);
    if (hot) rect(row.x, row.y, row.w, row.h, C.AMBER);
    else frame(row.x, row.y, row.w, row.h, row.enabled ? C.AMBER : C.SLATE);
    const ink = hot ? C.BLACK : row.enabled ? C.WHITE : C.SLATE;
    drawText(row.key, row.x + 3, row.y + 2, hot ? C.BLACK : row.enabled ? C.AMBER : C.SLATE);
    drawText(row.label, row.x + 14, row.y + 2, ink);
    if (row.info) drawTextR(row.info, row.x + row.w - 3, row.y + 2, ink);
  }
  pop.foot.forEach((l, i) => drawText(l.text, pop.x + 4, pop.footY + i * LINE, l.color));
}

// ---------------------------------------------------------------- frame

export function drawScopeVga(g, m, ui) {
  const now = ui.now;
  drawMetal();
  groundLabels(g, ui.threats, now);
  wedgeLabels(g, now);
  cornerReadouts(g, m, now);
  banner(g, m, ui.threats, ui, now);
  drawCallouts(ui.fx);
  const pop = layoutPopup(g, m, now);
  if (pop) drawPopup(pop, ui.mouse);
}

// The light gun's crosshair.
export function drawCursor(x, y, col = C.AMBER) {
  x = Math.round(x);
  y = Math.round(y);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    for (let k = 3; k <= 7; k++) pset(x + dx * k, y + dy * k, col);
  }
  pset(x, y, col);
}

// ---------------------------------------------------------------- light gun

export function hitTest(g, m, x, y) {
  const pop = layoutPopup(g, m);
  if (pop) {
    if (inside(pop.close, x, y)) return { type: 'close' };
    for (const row of pop.rows) if (inside(row, x, y)) return { type: 'menu', action: row.action };
    if (inside(pop, x, y)) return { type: 'popup' };
  }
  let best = null;
  let bd = TUNE.hitRadius;
  for (const t of g.tracks) {
    if (!isVisible(g, t)) continue;
    const p = shownPos(t);
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = { type: 'track', id: t.id }; }
  }
  for (const f of g.fighters) {
    if (!isAirborne(f)) continue;
    const p = clampToScope(f.x, f.y);
    const d = dist(p.x, p.y, x, y);
    if (d < bd - 2) { bd = d; best = { type: 'fighter', id: f.id }; }
  }
  if (!best) {
    const ground = [
      ...g.sites.map((o, i) => ({ o, type: 'site', i })),
      ...g.bases.map((o, i) => ({ o, type: 'base', i })),
      ...g.radars.map((o, i) => ({ o, type: 'radar', i })),
    ];
    for (const { o, type, i } of ground) {
      if (o.out && dist(o.x, o.y, x, y) < 11) return { type: 'ground', goal: { type, i } };
    }
  }
  return best;
}

// Tab: start with the most urgent track, then walk clockwise around the scope.
export function nextTrack(g, threats, dir = 1) {
  const list = g.tracks.filter((t) => isVisible(g, t));
  if (!list.length) return null;
  const cur = selectedTrack(g);
  if (!cur) {
    const urgent = threats.find((th) => !fighterOn(g, th.track.id) && !missileOn(g, th.track.id));
    if (urgent) return urgent.track;
    if (threats.length) return threats[0].track;
  }
  const byBearing = [...list].sort((a, b) => bearing(a.x, a.y) - bearing(b.x, b.y));
  if (!cur) return byBearing[0];
  let i = byBearing.findIndex((t) => t.id === cur.id);
  if (i < 0) return byBearing[0];
  i = (i + dir + byBearing.length) % byBearing.length;
  return byBearing[i];
}

export { unlocatedStatic, bevel };
