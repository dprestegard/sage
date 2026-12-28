// The kill cam for something big: a slow ordnance report. The machine seen
// through, what is inside it, and what each part now thinks about that.

import { fb, rect, frame, pset, line } from '../render.js';
import {
  R, col, add, sub, mul, lerp, norm, clamp01, ease, rot, createTarget, makeCam, screenOf, line3, puff, hash,
} from './raster.js';
import { drawMesh, drawEdges, placePoint } from './mesh.js';
import { getModel, drawMissile, explosion, spread, drawText, drawTextC, drawTextR, textWidth } from './stage.js';

const HIT = 1.35;
const EACH = 0.34;                 // one finding after another
const BREAK = HIT + 2.25;
const STAMP = BREAK + 0.75;
export const DURATION = 7.4;

const EXTRA = {
  saucer: [['dome', 'CANOPY', 'NOW A SKYLIGHT'], ['disc', 'HULL', 'VENTILATED'], ['orb', 'POWER ORB', 'NOT FROM HERE'],
    ['cup', 'CUPHOLDER', 'EMPTY'], ['pilot', 'PILOT', 'ANNOYED'], ['legs', 'LANDING GEAR', 'OPTIONAL']],
  geese: [['nose', 'NAVIGATOR', 'FOLLOWED A GOOSE'], ['wingR', 'RIGHT WING', 'GOOSE-SHAPED DENT'], ['eng3', 'ENGINE 3', 'FULL OF DOWN'],
    ['bombs', 'BOMBS', 'CONFISCATED'], ['samovar', 'GALLEY', 'CLOSED'], ['fin', 'TAIL', 'MOLTING']],
};

export function createDossier(spec) {
  const { side, seed = 0 } = spec;
  const m = getModel(spec.model);
  const weapon = getModel(spec.weapon);
  const report = EXTRA[spec.report] || m.report || EXTRA.saucer;
  const screen = createTarget(640, 400, fb);
  const all = [...m.parts, ...m.inner];
  const radius = Math.max(m.radius, Math.hypot(m.size[0], m.size[2]) * 0.4, m.size[1] * 0.63);
  const hits = report.map(([name, title, sub_], i) => ({ part: all.find((p) => p.name === name), name, title, sub: sub_, at: HIT + 0.08 + i * EACH }))
    .filter((h) => h.part);
  const C = m.centre;
  const det = add(C, [-m.size[0] * 0.12, -m.size[1] * 0.04, m.size[2] * 0.22]);
  const start = add(det, mul(norm([-1, -0.22, 0.75]), radius * 2.5));
  const weaponAt = (t) => lerp(start, det, Math.pow(clamp01(t / HIT), 0.9));

  // Where each part is: hit ones ease outward, then everything lets go.
  const xfOf = (part, t) => {
    const hit = hits.find((h) => h.part === part);
    let away = sub(part.mesh.c, C);
    away = Math.hypot(...away) < radius * 0.08 ? spread(part.mesh.v.length) : norm(away);
    const k = (part.mesh.v.length * 13 + all.indexOf(part) * 7) % 97;
    const early = hit && t > hit.at ? ease((t - hit.at) / 1.1) * radius * 0.09 : 0;
    const late = ease((t - BREAK) / 2.6) * radius * (0.3 + hash(k) * 0.16);
    const d = mul(away, early + late);
    if (hit && t > hit.at && t < hit.at + 0.25) d[1] += Math.sin((t - hit.at) * 40) * radius * 0.012;
    const turn = ease((t - BREAK) / 3);
    return {
      rot: rot(0, 0, 0), pos: [0, 0, 0], pivot: part.mesh.c, d,
      drot: rot((hash(k + 1) - 0.5) * turn, (hash(k + 2) - 0.5) * turn * 0.7, (hash(k + 3) - 0.5) * turn * 0.7),
    };
  };

  function paper() {
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < 640; x++) {
        const major = x % 80 === 0 || y % 80 === 0;
        screen.c[y * 640 + x] = major ? col(R.NIGHT, 4) : x % 16 === 0 || y % 16 === 0 ? col(R.NIGHT, 2) : col(R.NIGHT, 0);
      }
    }
  }

  function render(t) {
    const th = 1.9 - t * 0.13 - ease((t - BREAK) / 3) * 0.12;
    const el = 0.34 - ease((t - HIT) / 4) * 0.08 + (m.down ? -0.04 : 0.08);
    const dist = radius * (5.0 + ease((t - BREAK) / 2.8) * 1.1);
    const cam = makeCam(add(C, [Math.cos(th) * Math.cos(el) * dist, Math.sin(el) * dist, Math.sin(th) * Math.cos(el) * dist]), add(C, [0, -radius * 0.04, 0]), 40, screen);

    paper();
    screen.z.fill(0);
    const struck = (p) => hits.some((h) => h.part === p && t >= h.at);
    // The shell, seen through: a ghost of its surfaces, and its lines.
    for (const p of m.parts) {
      drawMesh(screen, cam, p.mesh, xfOf(p, t), { alpha: struck(p) ? 0.34 : 0.22, noDepthWrite: true, noDepth: true, ramp: struck(p) ? R.RED : R.NIGHT, ambient: 0.3, diffuse: 0.45 });
    }
    for (const p of m.parts) drawEdges(screen, cam, p.mesh, xfOf(p, t), col(struck(p) ? R.RED : R.NIGHT, 11), { test: false, crease: 0.8 });
    // What is inside, solid.
    screen.z.fill(0);
    const pulse = Math.floor(t * 8) & 1;
    for (const p of m.inner) {
      drawMesh(screen, cam, p.mesh, xfOf(p, t), struck(p) ? { ramp: R.RED, ambient: pulse ? 0.58 : 0.42, diffuse: 0.5 } : { ambient: 0.4, diffuse: 0.55, spec: 0.3 });
    }

    screen.z.fill(0);
    if (t < HIT) {
      const at = weaponAt(t);
      line3(screen, cam, start, at, col(R.AMBER, 10), { test: false, dash: 5 });
      line3(screen, cam, at, det, col(R.AMBER, 7), { test: false, dash: 2 });
      drawMissile(screen, cam, weapon, at, norm(sub(det, start)), { ambient: 0.45, diffuse: 0.5 }, { sep: 1, roll: t * 3, seed: Math.floor(t * 30) });
    } else {
      const tau = (t - HIT) * 0.35;
      const q = screenOf(cam, det);
      if (q && t < HIT + 1.6) {
        const r = 4 + Math.min(1, (t - HIT) / 0.7) * 34;
        for (let a = 0; a < 6.283; a += 0.02) pset(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, col(R.FIRE, 11));
        for (let a = 0; a < 6.283; a += 0.785) line(q.x, q.y, q.x + Math.cos(a) * 9, q.y + Math.sin(a) * 9, col(R.FIRE, 15));
      }
      if (tau < 1.1) explosion(screen, cam, det, tau, { s: radius / 46, seed, count: 22, fragments: 110 });
      for (const h of hits) if (t >= h.at && t < BREAK) line3(screen, cam, det, placePoint(h.part.mesh, xfOf(h.part, t), h.part.mesh.c), col(R.FIRE, 8), { test: false, dash: 3 });
    }
    return cam;
  }

  function paperwork(cam, t) {
    const ussr = side === 'ussr';
    const ink = col(R.WHITE, 15), dim = col(R.NIGHT, 9), red = col(R.RED, 11), amber = col(R.AMBER, 12);
    rect(0, 0, 640, 31, col(R.NIGHT, 0));
    line(0, 30, 639, 30, dim);
    drawText(ussr ? 'DAMAGE ACT NO. 27' : 'ORDNANCE REPORT 27-B', 12, 8, ink, 2);
    drawTextR(weapon.name + ' VS. ' + spec.title, 628, 6, ink);
    drawTextR(ussr ? 'FOR THE COMRADE ONLY' : 'EYES ONLY (BOTH OF THEM)', 628, 18, red);

    // Findings in two margins, each with a leader to its part.
    const marks = hits.filter((h) => t >= h.at).map((h) => ({ h, q: screenOf(cam, placePoint(h.part.mesh, xfOf(h.part, t), h.part.mesh.c)) })).filter((k) => k.q);
    hits.forEach((h) => { if (h.left === undefined) h.left = null; });
    // Sides and rows are settled when a finding first appears, so nothing jumps.
    for (const { h, q } of marks) {
      if (h.left !== null) continue;
      const lefts = hits.filter((o) => o.left === true).length, rights = hits.filter((o) => o.left === false).length;
      h.left = lefts === 3 ? false : rights === 3 ? true : q.x < 320;
      h.row = h.left ? lefts : rights;
    }
    for (const { h, q } of marks) {
      // A part that has flown off the page is pointed at from the edge of it.
      q.x = Math.max(8, Math.min(632, q.x));
      q.y = Math.max(38, Math.min(362, q.y));
      const width = Math.max(textWidth(h.title), textWidth(h.sub)) + 12;
      const x = h.left ? 10 : 630 - width;
      const y = 58 + h.row * 100 + (h.left ? 0 : 34);
      const ex = h.left ? x + width : x, bend = ex + (h.left ? 14 : -14);
      line(ex, y + 12, bend, y + 12, ink);
      line(bend, y + 12, q.x, q.y, ink);
      for (let a = 0; a < 6.283; a += 0.3) pset(q.x + Math.cos(a) * 5, q.y + Math.sin(a) * 5, ink);
      rect(x, y, width, 25, col(R.NIGHT, 2));
      frame(x, y, width, 25, t - h.at < 0.2 ? ink : red);
      drawText(h.title, x + 6, y + 4, ink);
      drawText(h.sub, x + 6, y + 15, red);
    }

    rect(0, 369, 640, 31, col(R.NIGHT, 0));
    line(0, 369, 639, 369, dim);
    line(150, 384, 490, 384, dim);
    const at = (s) => 150 + 340 * clamp01(s / (BREAK + 0.6));
    line(at(HIT), 378, at(HIT), 390, col(R.FIRE, 12));
    for (const h of hits) line(at(h.at), 381, at(h.at), 387, t >= h.at ? red : dim);
    rect(at(t) - 1, 379, 3, 11, amber);
    const clock = (t - HIT) * 0.1;
    drawText('T' + (clock < 0 ? '-' : '+') + Math.abs(clock).toFixed(3) + ' SEC', 12, 381, ink);
    const hull = Math.round(100 - 100 * ease((t - HIT) / (BREAK - HIT)));
    drawTextR(t < HIT ? 'CLOSING' : 'HULL ' + hull + '%', 628, 381, t < HIT ? amber : red);
    drawTextC('CLICK OR SPACE TO SKIP', 320, 392, dim);

    if (t >= STAMP) {
      const stamp = ussr ? 'VERY HIT, COMRADE' : 'CONCLUSION: VERY HIT';
      const width = textWidth(stamp, 3) + 22;
      const drop = Math.max(0, 1 - (t - STAMP) / 0.16);
      const y = 320 - drop * 30;
      rect(320 - width / 2, y, width, 35, col(R.NIGHT, 0));
      frame(320 - width / 2, y, width, 35, red);
      frame(322 - width / 2, y + 2, width - 4, 31, red);
      drawTextC(stamp, 320, y + 7, red, 3);
      if (spec.pts) drawTextC('+' + spec.pts, 320, y - 14, amber, 1);
    }
  }

  const cues = [
    { at: 0.05, name: 'filmWhistle' }, { at: HIT, name: 'filmHit' },
    ...hits.map((h) => ({ at: h.at, name: 'filmTick' })), { at: BREAK, name: 'filmBreak' }, { at: STAMP, name: 'filmStamp' },
  ];

  return {
    kind: 'dossier', duration: DURATION, pal: 'dossier', spec, cues,
    show(t) {
      const cam = render(t);
      paperwork(cam, t);
    },
  };
}
