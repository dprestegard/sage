// Side console: city roster, weapons, machine room and the teletype.
// Everything here repeats what the scope already shows; nobody has to look.

import { BG, DIM, AMBER, rect, frame, pset } from './render.js';
import { drawText, drawTextC, drawTextR } from './text.js';
import { TUNE, fighterName, missileName } from './units.js';

const X = 316;
const RIGHT = 477;

function heading(text, y) {
  drawText(text, X + 2, y, AMBER);
  rect(X + 4 + text.length * 4, y + 2, RIGHT - X - 4 - text.length * 4, 1, DIM);
}

export function drawPanel(g, m, tele, now) {
  rect(312, 0, 168, 300, BG);
  rect(313, 0, 1, 300, DIM);
  drawTextC('SAGE  AN/FSQ-7', 397, 3, AMBER, 2);
  drawTextC('SEMI-AUTOMATIC. THE OTHER HALF IS YOU.', 397, 15, DIM);

  heading('CITIES', 24);
  g.cities.forEach((c, i) => {
    const x = X + 2 + (i % 2) * 82;
    const y = 32 + Math.floor(i / 2) * 8;
    drawText(c.name, x, y, c.alive ? AMBER : DIM);
    drawTextR(c.alive ? (c.hp > 1 ? 'OK+' : 'OK') : 'ASH', x + 70, y, DIM);
  });

  heading(fighterName(g) + ' FLIGHT', 60);
  g.fighters.forEach((f, i) => {
    const x = X + 2 + (i % 2) * 82;
    const y = 68 + Math.floor(i / 2) * 8;
    const word = {
      ready: 'READY', out: 'OUTBOUND', strain: 'CLIMBING', id: 'LOOKING', rtb: 'RETURN',
      rearm: 'REARM ' + Math.ceil(f.timer), lost: 'GONE ' + Math.ceil(f.timer),
    }[f.state];
    drawText(f.callsign, x, y, DIM);
    drawTextR(word, x + 76, y, f.state === 'ready' ? AMBER : DIM);
  });

  heading(missileName(g), 87);
  for (let i = 0; i < g.missileMax; i++) {
    const x = X + 4 + i * 9;
    const full = i < g.missileStock;
    const c = full ? AMBER : DIM;
    rect(x + 2, 95, 1, 2, c);
    rect(x + 1, 97, 3, 7, full ? AMBER : BG);
    if (!full) frame(x + 1, 97, 3, 7, DIM);
    rect(x, 102, 5, 2, c);
  }
  if (g.missileStock < g.missileMax) {
    const need = TUNE.restock * (g.ups.has('contract') ? 0.7 : 1);
    drawText('NEXT', 404, 98, DIM);
    frame(422, 97, 54, 7, DIM);
    rect(423, 98, 52 * (g.restockT / need), 5, DIM);
  }

  heading('MACHINE ROOM', 110);
  const down = (type) => m.faults.find((f) => f.type === type);
  const status = (type, y) => {
    const f = down(type);
    const word = !f ? 'OK' : f.crew ? 'REPAIR' : f.phase === 'warn' ? 'WARNING' : 'FAULT';
    drawTextR(word, RIGHT - 1, y, f && (Math.floor(now * 3) & 1) ? AMBER : DIM);
    return f;
  };
  // vacuum tubes: a sick one flickers
  drawText('TUBES', X + 2, 121, AMBER);
  const tubeFault = status('tubes', 121);
  for (let i = 0; i < 11; i++) {
    const x = X + 28 + i * 8;
    const sick = tubeFault && i === (tubeFault.id * 5) % 11;
    frame(x, 118, 5, 10, DIM);
    pset(x + 2, 117, DIM);
    if (!sick) rect(x + 2, 121, 1, 5, AMBER);
    else if (Math.random() < 0.5) rect(x + 1, 120, 3, 6, AMBER);
  }
  // core memory: a plane of ferrite donuts
  drawText('CORE', X + 2, 135, AMBER);
  const coreFault = status('core', 135);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 28; i++) {
      const bad = coreFault && Math.random() < 0.18;
      rect(X + 28 + i * 3, 132 + j * 3, 2, 2, bad ? AMBER : DIM);
    }
  }
  // 24 remote sites on telephone modems
  drawText('MODEMS', X + 2, 149, AMBER);
  const modemFault = status('modem', 149);
  for (let i = 0; i < 24; i++) {
    const x = X + 28 + (i % 12) * 7;
    const y = 147 + Math.floor(i / 12) * 6;
    const bad = modemFault && modemFault.site === i + 1;
    if (bad) {
      if (Math.floor(now * 6) & 1) rect(x, y, 4, 4, AMBER);
    } else rect(x + 1, y + 1, 2, 2, DIM);
  }

  heading('TELETYPE', 163);
  const lines = tele.visible(21);
  lines.forEach((l, i) => drawText(l.text, X + 2, 171 + i * 6, l.color));
}
