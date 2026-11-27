// Right-hand console: track readout, weapons, tube rack, core, modem net, cities, teletype.
import { drawText, centerText, wrap } from './text.js';
import { SECTOR_NAMES, SITE_NAMES } from './machine.js';
import { nearestBase, samFor, dispatchF102, fireBomarc, score } from './units.js';
import { SCOPE_W } from './scope.js';

const X0 = SCOPE_W, PW = 180, TX = X0 + 5;
const inside = (m, x, y, w, h) => m.inside && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;

function button(s, game, x, y, w, h, label, enabled, onClick) {
  const hover = enabled && inside(game.mouse, x, y, w, h);
  s.rect(x, y, w, h, 0);
  if (hover) s.dither(x + 1, y + 1, w - 2, h - 2, 1, 0.5);
  s.frame(x, y, w, h, enabled ? (hover ? 3 : 2) : 1);
  centerText(s, x + w / 2, y + Math.floor((h - 5) / 2), label, enabled ? (hover ? 3 : 2) : 1);
  if (enabled) game.ui.push({ x, y, w, h, onClick });
}

const hline = (s, y) => { for (let x = X0 + 3; x < X0 + PW - 3; x += 2) s.pset(x, y, 1); };

function tube(s, x, y, state, fill) {
  // glass envelope 9x13, base below
  s.rect(x + 2, y, 5, 1, 1); s.pset(x + 1, y + 1, 1); s.pset(x + 7, y + 1, 1);
  s.rect(x, y + 2, 1, 8, 1); s.rect(x + 8, y + 2, 1, 8, 1);
  s.rect(x, y + 10, 9, 3, 1);
  s.pset(x + 2, y + 13, 1); s.pset(x + 4, y + 13, 1); s.pset(x + 6, y + 13, 1);
  if (state === 'lit') {
    s.dither(x + 1, y + 1, 7, 9, 3, 0.3);
    s.rect(x + 3, y + 3, 3, 1, 3); s.rect(x + 4, y + 3, 1, 6, 3);
  } else if (state === 'fixing') {
    s.dither(x + 1, y + 1, 7, 9, 2, fill);
  } else {
    s.rect(x + 3, y + 3, 3, 1, 1); s.pset(x + 4, y + 6, 1);
  }
}

export function drawPanel(s, game) {
  const m = game.machine;
  const blink = ((game.clock * 4) | 0) % 2 === 0;
  const busy = !!m.busy;
  game.ui = [];

  s.rect(X0, 0, PW, 300, 0);
  s.frame(X0, 0, PW, 300, 1);
  drawText(s, TX, 5, 'AN/FSQ-7  DIRECTION CENTER 12', 2);
  drawText(s, TX, 13, 'SCORE ' + String(score(game)).padStart(6, '0'), 2);
  drawText(s, X0 + PW - 36, 13, 'LEVEL ' + game.level, 3);
  hline(s, 21);

  // --- Track readout
  const t = game.selected;
  if (!t) {
    drawText(s, TX, 26, 'NO TRACK SELECTED', 1);
    drawText(s, TX, 34, 'CLICK A BLIP WITH THE LIGHT GUN.', 1);
  } else {
    drawText(s, TX, 26, 'TRACK T' + t.id, 3);
    let iff, c = 2;
    if (t.iffTimer > 0) iff = 'IFF: INTERROGATING' + '.'.repeat(((game.clock * 6) | 0) % 4);
    else if (t.iff === 'FRIENDLY') iff = 'IFF: FRIENDLY';
    else { iff = 'IFF: NO REPLY'; c = 3; }
    if (!m.core && t.iff && blink) { iff = 'IFF: ?? PARITY ERROR ??'; c = 3; }
    drawText(s, TX, 34, iff, c);
    const ghost = t.kind === 'ghost';
    const alt = ghost ? String((Math.random() * 99999) | 0) : String(t.alt);
    const spd = ghost ? '???' : String(Math.round(Math.hypot(t.vx, t.vy) * 30));
    const hdg = String(Math.round(((Math.atan2(t.vx, -t.vy) * 180) / Math.PI + 360) % 360)).padStart(3, '0');
    drawText(s, TX, 42, `ALT ${alt}  SPD ${spd}KT  HDG ${hdg}`, 1);
    if (t.iff === 'FRIENDLY' && m.core && t.callsign) drawText(s, TX, 50, t.callsign, 2);
  }

  const planes = game.bases.reduce((n, b) => n + b.planes, 0);
  const ammo = game.sams.reduce((n, x) => n + x.ammo, 0);
  const base = t && nearestBase(game, t);
  const sam = t && samFor(game, t);
  button(s, game, X0 + 3, 59, 85, 13, 'F-102 INTERCEPT X' + planes, !!(t && base && !busy), () => dispatchF102(game, t));
  button(s, game, X0 + 92, 59, 85, 13, t && !sam && ammo > 0 ? 'OUT OF RANGE' : 'BOMARC SAM X' + ammo,
    !!(t && sam && !busy), () => fireBomarc(game, t));
  hline(s, 77);

  // --- Tube rack
  const dead = m.deadTubes();
  drawText(s, TX, 81, 'VACUUM TUBES', 2);
  drawText(s, X0 + PW - 44, 81, `${12 - dead}/12 LIT`, dead >= 6 ? 3 : 2);
  for (let i = 0; i < 12; i++) {
    const x = X0 + 6 + i * 14, y = 90;
    if (m.tubes[i]) tube(s, x, y, 'lit');
    else if (m.fixing('tube', i)) tube(s, x, y, 'fixing', m.busy.t / m.busy.dur);
    else {
      tube(s, x, y, 'dead');
      if (blink) s.frame(x - 2, y - 2, 13, 18, 3);
      if (!busy) game.ui.push({ x: x - 2, y: y - 2, w: 13, h: 18, onClick: () => m.start('tube', i, game) });
    }
  }
  hline(s, 109);

  // --- Core memory
  if (m.busy && m.busy.kind === 'core') drawText(s, TX, 116, 'CORE MEMORY: LOADING', 2);
  else if (m.core) drawText(s, TX, 116, 'CORE MEMORY: OK', 2);
  else if (blink) drawText(s, TX, 116, 'CORE MEMORY: PARITY ERR', 3);
  button(s, game, X0 + PW - 60, 112, 57, 13, 'RELOAD CORE', !busy, () => m.start('core', 0, game));
  hline(s, 129);

  // --- Modem network: 8 sectors x 3 sites
  let hoverSite = -1;
  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < 3; j++) {
      const i = k * 3 + j, x = X0 + 8 + k * 21, y = 143 + j * 8;
      if (inside(game.mouse, x - 2, y - 2, 20, 9)) hoverSite = i;
      if (m.sites[i]) s.rect(x, y, 16, 5, 2);
      else if (m.fixing('site', i)) s.dither(x, y, 16, 5, 2, ((game.clock * 8) | 0) % 2 ? 0.7 : 0.3);
      else {
        s.frame(x, y, 16, 5, blink ? 3 : 1);
        if (!busy) game.ui.push({ x: x - 2, y: y - 2, w: 20, h: 9, onClick: () => m.start('site', i, game) });
      }
    }
    centerText(s, X0 + 16 + k * 21, 169, SECTOR_NAMES[k], m.sectorDown(k) >= 3 ? 3 : 1);
  }
  if (hoverSite >= 0) drawText(s, TX, 133, `${SITE_NAMES[hoverSite]} ${m.sites[hoverSite] ? 'ONLINE' : 'DOWN - CLICK TO REDIAL'}`, 3);
  else drawText(s, TX, 133, `MODEM LINKS ${m.sitesUp()}/24  1300 BAUD`, 2);
  hline(s, 177);

  // --- Cities
  game.cities.forEach((c, i) => {
    const x = i % 2 ? X0 + 92 : TX, y = 182 + ((i / 2) | 0) * 8;
    drawText(s, x, y, `${c.full} ${c.alive ? 'OK' : 'GONE'}`, c.alive ? 2 : 3);
  });
  hline(s, 199);

  // --- Teletype
  const lines = [];
  const recent = game.messages.slice(-12);
  recent.forEach((msg, n) => {
    const age = recent.length - 1 - n;
    for (const l of wrap(msg.text, 43)) lines.push({ l, c: age === 0 ? 3 : age < 4 ? 2 : 1 });
  });
  lines.slice(-12).forEach((x, n) => drawText(s, TX, 203 + n * 8, x.l, x.c));
}
