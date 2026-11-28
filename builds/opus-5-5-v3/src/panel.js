// Side console (x 302..479): status, weapons, machine, and the teletype.
// Everything here is also shown on the scope; the panel only repeats it.
import { BLACK, DIM, BRIGHT, AMBER, pad, clamp } from './config.js';
import { rect, frame, line } from './render.js';
import { drawText, textW, wrap, WHO } from './text.js';
import { fighterName, missileName } from './units.js';
import { trackLines } from './scope.js';

const X = 304, PW = 174;
export const TELE_COLS = 43, TELE_Y = 131, TELE_ROWS = 27;

export function say(G, who, text) {
  const W = WHO[who] || WHO.SAGE;
  const lines = wrap(`${W.tag}: ${text}`, TELE_COLS);
  lines.forEach((l, i) => G.tele.push({ s: i ? ' ' + l : l, c: W.c, n: 0 }));
  while (G.tele.length > 60) G.tele.shift();
}
// Teletype prints character by character.
export function updateTele(G, dt, sfx) {
  let budget = dt * 110 + (G.teleCarry || 0);
  for (const l of G.tele) {
    if (l.n >= l.s.length) continue;
    const k = Math.min(l.s.length - l.n, Math.floor(budget));
    l.n += k; budget -= k;
    if (k > 0 && Math.random() < 0.4) sfx('tick');
    if (budget < 1) break;
  }
  G.teleCarry = budget < 1 ? budget : 0;
}

function hline(y) { line(X - 2, y, 479, y, DIM); }

export function drawPanel(G) {
  line(301, 0, 301, 299, DIM);
  const t = G.t | 0;
  drawText('AN/FSQ-7  DIRECTION CENTER', X, 2, AMBER);
  drawText(`LEVEL ${G.level}`, X, 9, BRIGHT);
  drawText(`T+${pad((t / 60) | 0, 2)}:${pad(t % 60, 2)}`, X + 40, 9, BRIGHT);
  drawText(`SCORE ${pad(G.score(), 6)}`, X + 92, 9, BRIGHT);
  const lv = clamp(G.levelT / 60, 0, 1);
  frame(X, 16, PW - 2, 3, DIM); rect(X + 1, 17, Math.round((PW - 4) * lv), 1, BRIGHT);
  hline(21);
  // cities
  const blink = (G.t * 4 | 0) % 2 === 0;
  let cx = X;
  for (const c of G.cities) {
    const col = !c.alive ? DIM : c.threat < 15 ? (blink ? AMBER : BRIGHT) : BRIGHT;
    drawText(c.alive ? c.ab : 'XXX', cx, 24, col);
    if (c.alive && c.hp > 1) drawText('+', cx + 12, 24, DIM);
    cx += 34;
  }
  hline(31);
  // interceptors
  drawText(`${fighterName(G)} INTERCEPTORS`, X, 34, DIM);
  let y = 41;
  for (const b of G.bases) {
    drawText(b.name, X, y, BRIGHT);
    let fx = X + 44;
    for (const f of G.fighters.filter((q) => q.base === b)) {
      const ch = f.state === 'ready' ? '#' : f.state === 'rearm' ? '.' : f.state === 'out' ? '>' : '<';
      drawText(ch, fx, y, f.state === 'ready' ? AMBER : DIM); fx += 5;
    }
    y += 6;
  }
  drawText('# READY  > OUT  < RTB  . REARM', X, y, DIM);
  hline(y + 7);
  y += 10;
  drawText(`${missileName(G)} SITES`, X, y, DIM); y += 7;
  for (const s of G.sites) {
    drawText(s.name, X, y, BRIGHT);
    let mx = X + 44;
    for (let i = 0; i < s.max; i++) { drawText(i < s.stock ? 'I' : '-', mx, y, i < s.stock ? AMBER : DIM); mx += 5; }
    if (s.stock < s.max) { frame(X + 64, y, 40, 5, DIM); rect(X + 65, y + 1, Math.round(38 * s.rt / s.every), 3, DIM); }
    y += 6;
  }
  hline(y + 1); y += 4;
  // machine
  G.ui.panelBtns = [];
  const busy = G.mach.events.filter((e) => e.repairing).length;
  drawText(`MACHINE   CREWS ${G.mach.crews - busy}/${G.mach.crews}`, X, y, DIM); y += 7;
  for (const type of ['tube', 'core', 'link']) {
    const ev = G.mach.events.find((e) => e.type === type);
    const name = { tube: 'TUBES', core: 'CORE', link: 'LINKS' }[type];
    drawText(name, X, y, BRIGHT);
    if (!ev) drawText('OK', X + 30, y, DIM);
    else {
      const st = ev.repairing ? 'REPAIRING' : ev.phase === 'warn' ? 'FAILING' : 'DOWN';
      drawText(st, X + 30, y, ev.repairing ? DIM : blink ? AMBER : BRIGHT);
      if (!ev.repairing) {
        const bx = X + 120, w = textW('[FIX]') + 2;
        drawText('[FIX]', bx + 1, y, AMBER);
        G.ui.panelBtns.push({ x: bx, y: y - 1, w, h: 7, ev });
      }
    }
    y += 6;
  }
  hline(y + 1); y += 4;
  // selected track repeated (never required)
  if (G.sel && G.selKind === 'track') drawText('SEL ' + trackLines(G, G.sel).slice(0, 2).map((l) => l.s).join(' '), X, y, DIM);
  else drawText('SEL --', X, y, DIM);
  hline(TELE_Y - 4);
  // teletype
  const shown = G.tele.filter((l) => l.n > 0).slice(-TELE_ROWS);
  shown.forEach((l, i) => drawText(l.s.slice(0, l.n), X, TELE_Y + i * 6, l.c));
}
