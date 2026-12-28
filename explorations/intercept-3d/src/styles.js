// Four looks for the same intercept. Each draws a scene from scene.js into a
// 640x400 indexed target and owns its palette.

import {
  R, col, makePalette, fogMaps, createTarget, clearTarget, makeCam, screenOf, puff, line3, line, rect,
  frame, pset, bayer, shadeAt, add, sub, mul, norm, len, headingOf, rot,
} from './raster.js';
import { drawMesh, drawEdges, placePoint } from './mesh.js';
import { drawText, drawTextC, drawTextR, textWidth } from './text.js';
import { sceneAt } from './scene.js';

// An integer hash: this is called millions of times a second, always on whole numbers.
const hash2 = (x, y) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const pad = (n, w = 2) => String(n).padStart(w, '0');

const camFor = (sc, t, over) => {
  const c = over || sc.cam;
  return makeCam(c.pos, c.target, c.fov, t.w, t.h, c.roll || 0);
};

const everything = (sc) => [...sc.mine, ...sc.solids, ...sc.chutes];

function drawPuffs(t, cam, sc, { fire = R.FIRE, smoke = R.SMOKE, fog = null } = {}) {
  const order = sc.puffs.filter((p) => p.alpha > 0.02)
    .map((p) => ({ p, d: len(sub(p.pos, cam.pos)) }))
    .sort((a, b) => b.d - a.d);
  for (const { p } of order) {
    if (p.heat !== undefined) puff(t, cam, p.pos, p.r, fire, 0.35 + 0.65 * p.heat, p.alpha, fog);
    else puff(t, cam, p.pos, p.r, smoke, p.smoke, p.alpha, fog);
  }
}

// Every pixel's ray, for skies and ground.
function eachRay(t, cam, fn) {
  for (let y = 0; y < t.h; y++) {
    const sy = (t.h / 2 - y - 0.5) / cam.focal;
    for (let x = 0; x < t.w; x++) {
      const sx = (x + 0.5 - t.w / 2) / cam.focal;
      const dx = cam.f[0] + cam.r[0] * sx + cam.u[0] * sy;
      const dy = cam.f[1] + cam.r[1] * sx + cam.u[1] * sy;
      const dz = cam.f[2] + cam.r[2] * sx + cam.u[2] * sy;
      const l = Math.hypot(dx, dy, dz);
      t.c[y * t.w + x] = fn(dx / l, dy / l, dz / l, x, y);
    }
  }
}

// =================================================================== PHOSPHOR
// The SAGE computer drawing what it thinks happened: hidden-line vectors on the
// same tube as the scope, with afterglow.

const phosPal = makePalette({
  NIGHT: ['#06100b', '#06100b'], ALU: ['#06100b', '#c6ffd4'], DARK: ['#06100b', '#55b77a'], RED: ['#06100b', '#7a1f16', '#ff4d3d', '#ffd0c4'],
  WHITE: ['#06100b', '#ffffff'], GLASS: ['#06100b', '#14505a', '#4fdcf0', '#e0fcff'], FIRE: ['#06100b', '#6e4208', '#ffb030', '#fff0c8'],
  SMOKE: ['#06100b', '#1f5c38', '#3c8a5c'], SKY: ['#06100b', '#0a1a12'], FIELD: ['#06100b', '#c6ffd4'], SOIL: ['#06100b', '#55b77a'],
  OLIVE: ['#06100b', '#55b77a'], PINK: ['#06100b', '#6a2458', '#ff6ad5', '#ffd8f4'], TUBE: ['#06100b', '#1f5c38', '#55b77a', '#c6ffd4'],
  AMBER: ['#06100b', '#6e4208', '#ffb030', '#ffe7b0'], BLUE: ['#06100b', '#55b77a'],
});

const phosphor = {
  id: 'phosphor', name: 'RECONSTRUCTION', ref: 'SAGE VECTOR TUBE', palette: phosPal,
  state: null,
  render(out, sc, mem) {
    const t = mem.work || (mem.work = createTarget(640, 400));
    clearTarget(t, 0);
    const cam = camFor(sc, t);
    const alien = sc.id === 'saucer';
    const all = everything(sc);
    // Depth first, in black, so hidden lines stay hidden.
    for (const o of all) drawMesh(t, cam, o.mesh, o.xf, { depthOnly: true, depthColor: 0 });
    // The ground the computer believes in.
    const gy = -60 * Math.max(1, sc.s);
    const step = 40;
    const gx = Math.floor(sc.centre[0] / step) * step;
    for (let i = -10; i <= 12; i++) {
      line3(t, cam, [gx + i * step, gy, -400], [gx + i * step, gy, 400], col(R.TUBE, 4), { dash: 2 });
      line3(t, cam, [gx - 400, gy, i * step], [gx + 480, gy, i * step], col(R.TUBE, 4), { dash: 2 });
    }
    // Drop line: where it is over the map.
    line3(t, cam, sc.centre, [sc.centre[0], gy, sc.centre[2]], col(R.TUBE, 6), { dash: 3 });
    for (const o of all) {
      let c = col(alien ? R.PINK : R.TUBE, 13);
      if (sc.mine.includes(o)) c = col(R.AMBER, 14);
      else if (sc.chutes.includes(o)) c = col(R.GLASS, 11);
      else if (o.damaged) c = col(R.RED, o.hit > 0.4 ? 15 : 10);
      drawEdges(t, cam, o.mesh, o.xf, c, { crease: alien ? 0.965 : 0.86 });
    }
    for (const o of sc.inner) if (o.damaged) drawEdges(t, cam, o.mesh, o.xf, col(R.AMBER, 12), { test: false, crease: 0.6 });
    for (const s of sc.streaks) line3(t, cam, s.a, s.b, col(R.AMBER, 6 + s.heat * 9));
    for (const p of sc.puffs) {
      if (p.heat === undefined) continue;
      const q = screenOf(cam, p.pos);
      if (!q) continue;
      const r = Math.max(1, p.r * cam.focal * q.iz * 0.7);
      for (let a = 0; a < 6.3; a += 1.05) line(t, q.x, q.y, q.x + Math.cos(a + p.r) * r, q.y + Math.sin(a + p.r) * r, col(R.FIRE, 5 + p.heat * 7), 1);
    }
    // The flight path it would like you to admire.
    if (sc.missile.live) line3(t, cam, sc.missile.pos, sc.det, col(R.AMBER, 8), { dash: 4, test: false });

    // Afterglow: what was lit a moment ago still glows.
    const glow = mem.glow || (mem.glow = new Float32Array(640 * 400));
    const hue = mem.hue || (mem.hue = new Uint8Array(640 * 400));
    for (let k = 0; k < glow.length; k++) {
      glow[k] *= 0.5;
      const c = t.c[k];
      const v = (c & 15) / 15;
      if (c && v >= glow[k] * 0.6) { glow[k] = v; hue[k] = c >> 4; }
      out.c[k] = glow[k] > 0.05 ? shadeAt(hue[k], glow[k], k % 640, (k / 640) | 0) : 0;
    }

    // Annotations.
    const ink = col(R.TUBE, 15), dim = col(R.TUBE, 9), amb = col(R.AMBER, 12);
    rect(out, 8, 8, 228, 48, 0);
    drawText(out, 'SAGE RECONSTRUCTION', 16, 14, amb, 2);
    drawText(out, sc.subject.track + '  ' + sc.subject.name + '  ' + sc.subject.alt + ',000 FT', 16, 34, ink);
    drawText(out, 'COMPUTED FROM RADAR RETURNS', 16, 46, dim);
    drawTextR(out, 'PLAYBACK X' + sc.slow.toFixed(2), 624, 14, sc.slow < 0.5 ? amb : dim);
    drawTextR(out, 'T' + (sc.tau < 0 ? '-' : '+') + Math.abs(sc.tau).toFixed(3) + ' SEC', 624, 26, ink);
    sc.labels.forEach((l, i) => {
      const q = screenOf(camFor(sc, out), l.anchor);
      if (!q) return;
      const y = 68 + i * 30, x = 624;
      const w = Math.max(textWidth(l.title), textWidth(l.sub));
      line(out, q.x, q.y, x - w - 14, y + 7, col(R.AMBER, 7));
      line(out, x - w - 14, y + 7, x - w - 4, y + 7, col(R.AMBER, 7));
      rect(out, q.x - 1, q.y - 1, 3, 3, amb);
      rect(out, x - w - 2, y - 2, w + 4, 20, 0);
      drawTextR(out, l.title, x, y, ink);
      drawTextR(out, l.sub, x, y + 10, col(R.RED, 11));
    });
    if (sc.shot === 'breakup') drawTextC(out, 'TRACK ' + sc.subject.track + ' DROPPED  +' + sc.subject.score, 320, 372, amb, 2);
  },
};

// =================================================================== HANGAR
// Mid-nineties space-sim: gouraud shading, painted panels, a hard key light, a
// thin blue sky and a target display.

const hangarPal = makePalette({
  NIGHT: ['#000000', '#05070f', '#0b1024', '#121a38'],
  SKY: ['#01020c', '#05102e', '#0d2660', '#24528f', '#6f9fd0', '#d6e8f8'],
  ALU: ['#0a0e17', '#2b3447', '#56627a', '#8a95aa', '#c4ccda', '#ffffff'],
  DARK: ['#030408', '#11151f', '#252c3b', '#414a5d', '#6b758b', '#98a2b8'],
  RED: ['#10030a', '#4a0a12', '#8e1a18', '#d03524', '#ff7a55', '#ffd4b8'],
  WHITE: ['#141822', '#475066', '#8c96ac', '#cbd2e0', '#f2f5fb', '#ffffff'],
  GLASS: ['#020914', '#0a2a4c', '#12587e', '#2ca4c4', '#9ceeff', '#ffffff'],
  FIRE: ['#100000', '#5a0800', '#c02a00', '#ff7a00', '#ffd23a', '#ffffe0'],
  SMOKE: ['#10131b', '#383d4a', '#69707e', '#a2a8b5', '#d8dce6', '#ffffff'],
  FIELD: ['#021006', '#0e3a14', '#2a7a28', '#66c24a', '#c8f59a'],
  SOIL: ['#0c0704', '#2c1b0e', '#59391e', '#8b6034', '#c09560', '#ead0a0'],
  OLIVE: ['#040a06', '#152c1c', '#2c5633', '#4c8548', '#88bc76', '#d0f0c0'],
  PINK: ['#140418', '#480f50', '#942689', '#e052c0', '#ff98e2', '#ffe4fa'],
  TUBE: ['#000000', '#0a3a14', '#1c8a30', '#40e060', '#c8ffd0'],
  AMBER: ['#100800', '#4e2f00', '#a66800', '#efa718', '#ffdc70', '#fff7cc'],
  BLUE: ['#02040c', '#102050', '#2040a0', '#5080e0', '#b0d0ff'],
});

function hangarSky(t, cam, sunDir) {
  eachRay(t, cam, (dx, dy, dz, x, y) => {
    const sun = Math.max(0, dx * sunDir[0] + dy * sunDir[1] + dz * sunDir[2]);
    if (dy > -0.06) {
      const up = Math.max(0, dy + 0.06);
      let i = 0.82 - Math.pow(up, 0.45) * 0.86 + sun ** 40 * 0.5;
      if (dy > 0.14 && hash2(Math.round(Math.atan2(dz, dx) * 260), Math.round(dy * 260)) > 0.9975) return col(R.WHITE, 8 + ((x + y) & 7));
      return shadeAt(R.SKY, Math.max(0, i), x, y);
    }
    // A cloud deck far below, curving away.
    const dist = 1 / -dy;
    const wx = cam.pos[0] * 0.004 + dx * dist, wz = cam.pos[2] * 0.004 + dz * dist;
    const n = noise(wx * 1.3, wz * 1.3) * 0.65 + noise(wx * 4, wz * 4) * 0.35;
    const haze = Math.min(1, Math.max(0, (dist - 1) / 9));
    const i = 0.24 + Math.max(0, n - 0.42) * 1.05 * (1 - haze) + haze * 0.55;
    return shadeAt(R.SKY, i, x, y);
  });
}

function hangarSolids(t, cam, sc) {
  for (const o of everything(sc)) {
    drawMesh(t, cam, o.mesh, o.xf, { ambient: 0.16, diffuse: 0.66, spec: 0.45 });
    if (o.hit > 0.55) drawMesh(t, cam, o.mesh, o.xf, { ambient: 0.3, diffuse: 0.5, ramp: R.FIRE, alpha: (o.hit - 0.55) * 1.2 });
  }
}

function hangarPicture(t, cam, sc) {
  t.z.fill(0);
  hangarSky(t, cam, norm([0.35, 0.5, 0.45]));
  hangarSolids(t, cam, sc);
  drawPuffs(t, cam, sc);
  for (const s of sc.streaks) line3(t, cam, s.a, s.b, col(R.FIRE, 8 + s.heat * 7));
}

const hangar = {
  id: 'hangar', name: 'HANGAR DECK', ref: 'TIE FIGHTER, 1994', palette: hangarPal,
  render(out, sc) {
    const cam = camFor(sc, out);
    hangarPicture(out, cam, sc);

    const amber = col(R.AMBER, 11), ink = col(R.WHITE, 13), green = col(R.TUBE, 12);
    rect(out, 0, 0, 640, 26, 0);
    rect(out, 0, 374, 640, 26, 0);
    drawText(out, sc.mine.length ? 'BOMARC 2  TERMINAL RUN' : 'BOMARC 2  IMPACT', 14, 9, amber);
    drawTextR(out, sc.mine.length ? 'RANGE ' + pad(Math.round(sc.range * 4), 4) + ' FT' : 'TRACK ' + sc.subject.track + ' BREAKING UP', 626, 9, ink);
    drawTextC(out, sc.slow < 0.5 ? '< SLOW MOTION >' : '', 320, 9, green);

    // The target display: the same machine, as wireframe, with what is left of it.
    const bx = 424, by = 286, bw = 204, bh = 82;
    rect(out, bx, by, bw, bh, 0);
    frame(out, bx, by, bw, bh, amber);
    drawText(out, sc.subject.name.slice(0, 22), bx + 6, by + 5, amber);
    const cmd = createTarget(110, 56);
    const c0 = sc.centre, k = sc.s;
    const mcam = makeCam(add(c0, mul([28, 30, 36], k)), c0, 44, cmd.w, cmd.h);
    const a = sc.real * 0.7;
    for (const o of sc.solids) {
      const still = { rot: rot(a, 0, 0), pos: c0 };
      drawEdges(cmd, mcam, o.mesh, still, col(o.damaged ? R.RED : R.TUBE, o.damaged ? 11 : 12), { test: false });
    }
    for (let y = 0; y < cmd.h; y++) for (let x = 0; x < cmd.w; x++) if (cmd.c[y * cmd.w + x]) pset(out, bx + 4 + x, by + 18 + y, cmd.c[y * cmd.w + x]);
    const hurt = col(sc.hull < 60 ? R.RED : R.TUBE, 12);
    drawText(out, 'HULL', bx + 120, by + 24, ink);
    drawText(out, sc.hull + '%', bx + 120, by + 36, hurt, 2);
    rect(out, bx + 120, by + 56, 74, 4, col(R.DARK, 6));
    rect(out, bx + 120, by + 56, (74 * sc.hull) / 100, 4, hurt);
    const last = sc.labels.at(-1);
    if (last) {
      drawText(out, last.title, 14, 344, ink, 2);
      drawText(out, last.sub, 14, 362, col(R.RED, 12));
    }
    if (sc.shot === 'breakup') drawTextC(out, '+' + sc.subject.score, 320, 383, amber, 2);
  },
};

// =================================================================== STRIKE
// Early-nineties flight sim: textured panels, farmland, sunset haze, half the
// resolution, seen through a gun camera.

const strikePal = makePalette({
  NIGHT: ['#000000', '#0a0806'],
  SKY: ['#24355c', '#46608e', '#7d8aa6', '#bda29c', '#e9c096', '#fce6ba'],
  ALU: ['#15120f', '#3b3833', '#696760', '#99988c', '#cdc6b1', '#fff3d6'],
  DARK: ['#0a0908', '#1c1a18', '#34312c', '#524d45', '#787064', '#a0968a'],
  RED: ['#1a0604', '#4e100a', '#852012', '#b83a20', '#e06c40', '#ffb488'],
  WHITE: ['#2a2620', '#676155', '#a49c8c', '#d8ceb8', '#f6ecd6', '#ffffff'],
  GLASS: ['#0a1018', '#223646', '#426276', '#7496aa', '#b8d4de', '#fff8e0'],
  FIRE: ['#1c0400', '#6a1600', '#c24008', '#f88410', '#ffd048', '#fff8d0'],
  SMOKE: ['#1a1614', '#453e3a', '#736a64', '#a89c92', '#dccfc0', '#fff0dc'],
  FIELD: ['#10160a', '#263416', '#435624', '#657832', '#8c9446', '#bab668'],
  SOIL: ['#1e1208', '#452e18', '#6d4e2e', '#977448', '#c29d66', '#e4ca90'],
  OLIVE: ['#0d0f09', '#222917', '#3b4527', '#59653b', '#808a57', '#b0b880'],
  PINK: ['#1c0818', '#4e1844', '#8c307a', '#c85ca6', '#f49cc8', '#ffe0e4'],
  TUBE: ['#001004', '#2a9048', '#a0ffb0'],
  AMBER: ['#140a00', '#523200', '#9e6a08', '#e0a020', '#ffd460', '#fff0bc'],
  BLUE: ['#02040c', '#305078', '#a0c0e0'],
});
const HAZE = '#dbb99a';
const strikeFog = fogMaps(strikePal, HAZE);

const metalTex = (u, v, ramp) => {
  if (ramp === R.GLASS) return [ramp, Math.abs((u % 1.6) + (u < 0 ? 1.6 : 0) - 0.1) < 0.18 ? 0.45 : 1];
  const pu = u / 2.6, pv = v / 2.2;
  let k = 0.83 + hash2(Math.floor(pu), Math.floor(pv)) * 0.3;                       // odd panels
  if (pu - Math.floor(pu) < 0.07 || pv - Math.floor(pv) < 0.08) k *= 0.68;         // seams
  k *= 0.9 + noise(u * 1.7, v * 1.7) * 0.2;                                         // grime
  if (ramp === R.ALU && noise(u * 0.16 + 9, v * 0.16) > 0.6) return [R.OLIVE, k * 1.05];
  return [ramp, k];
};
const brickTex = (u, v, ramp) => {
  if (ramp === R.RED) {
    const row = Math.floor(v / 0.8), bu = u / 1.7 + (row & 1) * 0.5;
    const mortar = v / 0.8 - row < 0.16 || bu - Math.floor(bu) < 0.09;
    return mortar ? [R.SOIL, 0.95] : [ramp, 0.82 + hash2(row, Math.floor(bu)) * 0.34];
  }
  if (ramp === R.SOIL) return [ramp, 0.55 + noise(u * 0.5, v * 0.5) * 0.7 + noise(u * 2, v * 2) * 0.2];
  return [ramp, 0.88 + noise(u * 0.9, v * 0.9) * 0.24];
};

const SUN = norm([0.55, 0.34, 0.5]);

function landscape(t, cam, fog) {
  const ground = -420;
  eachRay(t, cam, (dx, dy, dz, x, y) => {
    const az = Math.atan2(dz, dx);
    const ridge = -0.012 + Math.max(0, noise(az * 7, 2) - 0.3) * 0.075 + noise(az * 31, 9) * 0.012;
    if (dy > -0.012 && dy < ridge) return fog[5 + (bayer(x, y) > 0.6 ? 1 : 0)][shadeAt(R.OLIVE, 0.3 + noise(az * 90, dy * 240) * 0.3, x, y)];
    if (dy > -0.012) {
      const sun = Math.max(0, dx * SUN[0] + dy * SUN[1] + dz * SUN[2]);
      let i = 0.93 - Math.pow(Math.max(0, dy), 0.55) * 1.02 + sun ** 24 * 0.35 + (sun > 0.9992 ? 0.5 : 0);
      const c = noise(Math.atan2(dz, dx) * 3, dy * 26);
      if (dy < 0.22 && c > 0.62) i += (c - 0.62) * 0.7;
      return shadeAt(R.SKY, i, x, y);
    }
    const d = (ground - cam.pos[1]) / dy;
    const X = cam.pos[0] + dx * d, Z = cam.pos[2] + dz * d;
    const level = Math.min(9, (Math.min(1, d / 4200) * 9 + bayer(x, y)) | 0);
    let ramp = R.FIELD, i = 0.5;
    const wob = noise(X / 300, Z / 300) * 60;
    const fx = (X + wob) / 150, fz = (Z - wob) / 120;
    const h = hash2(Math.floor(fx), Math.floor(fz));
    if (h > 0.6) ramp = R.SOIL;
    i = 0.3 + hash2(Math.floor(fz), Math.floor(fx)) * 0.38;
    if (h > 0.25 && h < 0.42) i += ((Math.floor(fx * 14) & 1) * 0.12) - 0.06;       // furrows
    if (fx - Math.floor(fx) < 0.035 || fz - Math.floor(fz) < 0.045) { ramp = R.OLIVE; i = 0.25; }
    if (noise(X / 420 + 5, Z / 420) > 0.66) { ramp = R.OLIVE; i = 0.2 + noise(X / 22, Z / 22) * 0.35; }   // woods
    const river = Math.abs(Z + 260 - Math.sin(X / 330) * 170 - noise(X / 90, 3) * 50);
    if (river < 34) { ramp = R.GLASS; i = 0.55 + (river < 10 ? 0.25 : 0); }
    if (Math.abs(X - Z * 0.35 - 400) % 1400 < 7) { ramp = R.SOIL; i = 0.66; }        // a road
    let out = shadeAt(ramp, i, x, y);
    // Thin cloud between here and there.
    const cd = (-150 - cam.pos[1]) / dy;
    if (cd > 0 && cd < d) {
      const n = noise((cam.pos[0] + dx * cd) / 130, (cam.pos[2] + dz * cd) / 130) * 0.7 + noise((cam.pos[0] + dx * cd) / 37, (cam.pos[2] + dz * cd) / 37) * 0.3;
      if (n - 0.6 > bayer(x + 2, y + 1) * 0.3) out = shadeAt(R.WHITE, 0.42 + (n - 0.6) * 1.2, x, y);
    }
    return fog[level][out];
  });
}

function strikePicture(t, cam, sc) {
  t.z.fill(0);
  landscape(t, cam, strikeFog);
  const tex = sc.id === 'kremlin' ? brickTex : metalTex;
  for (const o of everything(sc)) {
    const look = { light: SUN, ambient: 0.3, diffuse: 0.6, spec: 0.3, tex: sc.solids.includes(o) ? tex : null, fog: o.haze ? strikeFog[o.haze] : null };
    drawMesh(t, cam, o.mesh, o.xf, look);
    if (o.hit > 0.55) drawMesh(t, cam, o.mesh, o.xf, { ambient: 0.35, diffuse: 0.5, ramp: R.FIRE, alpha: (o.hit - 0.55) * 1.2 });
  }
  drawPuffs(t, cam, sc);
  for (const s of sc.streaks) line3(t, cam, s.a, s.b, col(R.FIRE, 9 + s.heat * 6));
}

const strike = {
  id: 'strike', name: 'GUN CAMERA', ref: 'STRIKE COMMANDER, 1993', palette: strikePal,
  render(out, sc, mem) {
    const t = mem.low || (mem.low = createTarget(320, 200));
    const cam = camFor(sc, t);
    strikePicture(t, cam, sc);

    const g = col(R.AMBER, 12), w = col(R.WHITE, 14);
    for (const [x, y, n] of [[10, 10, 66], [250, 10, 60], [10, 180, 34], [260, 180, 50]]) rect(t, x, y, n, 11, col(R.NIGHT, 0));
    for (const [x, y, sx, sy] of [[6, 6, 1, 1], [313, 6, -1, 1], [6, 193, 1, -1], [313, 193, -1, -1]]) {
      line(t, x, y, x + sx * 14, y, g);
      line(t, x, y, x, y + sy * 10, g);
    }
    if (sc.shot === 'chase') {
      line(t, 150, 100, 156, 100, g); line(t, 164, 100, 170, 100, g); line(t, 160, 90, 160, 96, g); line(t, 160, 104, 160, 110, g);
    }
    drawText(t, 'GUN CAM 2', 12, 12, w);
    if (Math.floor(sc.real * 3) & 1) rect(t, 68, 13, 5, 5, col(R.RED, 13));
    drawTextR(t, 'SELFRIDGE', 308, 12, w);
    drawText(t, 'FL' + sc.subject.alt + '0', 12, 182, w);
    drawTextR(t, 'T' + (sc.tau < 0 ? '-' : '+') + Math.abs(sc.tau).toFixed(2), 308, 182, w);
    if (sc.shot === 'breakup') drawTextC(t, 'SPLASH ONE.  +' + sc.subject.score, 160, 170, col(R.AMBER, 14));
    for (let y = 0; y < 400; y++) for (let x = 0; x < 640; x++) out.c[y * 640 + x] = t.c[(y >> 1) * 320 + (x >> 1)];
  },
};

// =================================================================== DOSSIER
// The slow-motion ballistic diagram: the machine seen through, what is inside
// it, and what each part now thinks about that.

const dossierPal = makePalette({
  NIGHT: ['#08182e', '#08182e'],
  BLUE: ['#08182e', '#0e2a50', '#1c4a84', '#3f7cbc', '#8cc2ec', '#eaf7ff'],
  ALU: ['#08182e', '#1c4a84', '#3f7cbc', '#8cc2ec', '#eaf7ff'],
  DARK: ['#08182e', '#14365f', '#2a5a90', '#5a8cc0', '#a8ccec'],
  RED: ['#08182e', '#5a1020', '#b82430', '#ff5a44', '#ffd4c4'],
  WHITE: ['#08182e', '#34587e', '#7898ba', '#c2d8ee', '#ffffff'],
  GLASS: ['#08182e', '#12506a', '#2a9ab0', '#90f0f8', '#ffffff'],
  FIRE: ['#08182e', '#6a1800', '#d05008', '#ffa020', '#ffe870', '#ffffff'],
  SMOKE: ['#08182e', '#22406a', '#46668e', '#7a96b8', '#b0c6dc'],
  FIELD: ['#08182e', '#125a40', '#28a060', '#70e090', '#e0ffe0'],
  SOIL: ['#08182e', '#3a3a30', '#70684c', '#b0a070', '#f0e0b0'],
  OLIVE: ['#08182e', '#155058', '#2c8a88', '#64c8b8', '#d0fff0'],
  PINK: ['#08182e', '#4a1c60', '#9a3a98', '#f070c8', '#ffd8f4'],
  TUBE: ['#08182e', '#c6ffd4'],
  AMBER: ['#08182e', '#5a3a08', '#b07810', '#ffb830', '#ffeca8'],
});

const dossier = {
  id: 'dossier', name: 'ORDNANCE REPORT', ref: 'SNIPER ELITE X-RAY', palette: dossierPal,
  render(out, sc, mem) {
    // A steadier camera than the others: this one is for reading.
    const open = smooth(Math.max(0, Math.min(1, (sc.real - 7) / 2.8)));
    const C = add(sc.centre, [-3 - 2 * open, -1 - 9 * open * sc.s, 1]);
    const u = smooth(Math.min(1, sc.real / 7));
    const th = 1.55 - 0.65 * u - 0.25 * open;
    const dist = (72 - 4 * u + 34 * open) * sc.s;
    const over = { pos: add(C, [Math.cos(th) * dist, (30 + 6 * u) * sc.s, Math.sin(th) * dist]), target: C, fov: 40 };
    const cam = camFor(sc, out, over);
    out.z.fill(0);
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < 640; x++) {
        const major = x % 80 === 0 || y % 80 === 0;
        out.c[y * 640 + x] = major ? col(R.BLUE, 4) : (x % 16 === 0 || y % 16 === 0) ? col(R.BLUE, 2) : 0;
      }
    }
    // The shell, seen through: a ghost of the surfaces and its lines.
    for (const o of sc.solids) drawMesh(out, cam, o.mesh, o.xf, { alpha: o.damaged ? 0.3 : 0.2, noDepthWrite: true, noDepth: true, ramp: o.damaged ? R.RED : R.BLUE, ambient: 0.35, diffuse: 0.45 });
    for (const o of sc.solids) drawEdges(out, cam, o.mesh, o.xf, col(o.damaged ? R.RED : R.BLUE, o.damaged ? 10 : 10), { test: false });
    // What is inside, solid.
    out.z.fill(0);
    const pulse = Math.floor(sc.real * 8) & 1;
    for (const o of sc.inner) {
      drawMesh(out, cam, o.mesh, o.xf, { ambient: 0.4, diffuse: 0.55, spec: 0.3, ...(o.damaged ? { ramp: R.RED, ambient: pulse ? 0.55 : 0.4 } : {}) });
    }
    for (const o of sc.solids) if (o.engine) drawMesh(out, cam, o.mesh, o.xf, { alpha: 0.75, ambient: 0.35, ramp: o.damaged ? R.RED : R.WHITE });
    for (const o of [...sc.mine, ...sc.chutes]) {
      drawMesh(out, cam, o.mesh, o.xf, { ambient: 0.45, ramp: sc.mine.includes(o) ? R.AMBER : undefined });
    }
    out.z.fill(0);
    // The path, the burst and the fragments.
    if (sc.missile.live) {
      line3(out, cam, sc.missile.from, sc.missile.pos, col(R.AMBER, 10), { test: false, dash: 5 });
      line3(out, cam, sc.missile.pos, sc.det, col(R.AMBER, 7), { test: false, dash: 2 });
    }
    for (const s of sc.streaks) line3(out, cam, s.a, s.b, col(R.AMBER, 7 + s.heat * 8), { test: false });
    if (sc.burst) {
      for (const l of sc.labels) line3(out, cam, sc.burst, l.anchor, col(R.FIRE, 8), { test: false, dash: 3 });
      const q = screenOf(cam, sc.burst);
      if (q) {
        const r = 4 + Math.min(1, sc.tau / 0.3) * 30;
        for (let a = 0; a < 6.283; a += 0.02) pset(out, q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, col(R.FIRE, 11));
        for (let a = 0; a < 6.283; a += 0.785) line(out, q.x, q.y, q.x + Math.cos(a) * 7, q.y + Math.sin(a) * 7, col(R.FIRE, 15));
      }
    }
    drawPuffs(out, cam, { puffs: sc.puffs.filter((p) => p.heat !== undefined).map((p) => ({ ...p, alpha: p.alpha * 0.5 })) });

    // ---- the paperwork
    const ink = col(R.WHITE, 15), dim = col(R.BLUE, 11), red = col(R.RED, 11), amber = col(R.AMBER, 12);
    rect(out, 0, 0, 640, 30, 0);
    line(out, 0, 30, 639, 30, dim);
    drawText(out, 'ORDNANCE REPORT 27-B', 12, 8, ink, 2);
    drawTextR(out, 'BOMARC VS. ' + sc.subject.name, 628, 6, ink);
    drawTextR(out, 'EYES ONLY (BOTH OF THEM)', 628, 18, red);
    rect(out, 0, 370, 640, 30, 0);
    line(out, 0, 370, 639, 370, dim);
    // timeline with the moment of each hit
    line(out, 150, 385, 490, 385, dim);
    const at = (tau) => 150 + 340 * Math.max(0, Math.min(1, (tau + 0.1) / 0.45));
    line(out, at(0), 379, at(0), 391, col(R.FIRE, 12));
    for (const h of sc.subject.hits) line(out, at(h.at), 382, at(h.at), 388, sc.tau >= h.at ? red : dim);
    rect(out, at(sc.tau) - 1, 380, 3, 11, amber);
    drawText(out, 'T' + (sc.tau < 0 ? '-' : '+') + Math.abs(sc.tau).toFixed(3) + ' SEC', 12, 382, ink);
    drawTextR(out, sc.tau < 0 ? 'CLOSING' : 'HULL ' + sc.hull + '%', 628, 382, sc.tau < 0 ? amber : red);

    // Labels in two margins, each with a leader to its part.
    const marks = sc.labels.map((l) => ({ l, q: screenOf(cam, l.anchor) })).filter((m) => m.q && m.q.x > 0 && m.q.x < 640 && m.q.y > 32 && m.q.y < 368);
    marks.sort((a, b) => a.q.x - b.q.x);
    const left = marks.slice(0, Math.ceil(marks.length / 2)), right = marks.slice(left.length);
    for (const [list, isLeft] of [[left, true], [right, false]]) {
      list.sort((a, b) => a.q.y - b.q.y);
      list.forEach(({ l, q }, i) => {
        const w = Math.max(textWidth(l.title), textWidth(l.sub)) + 12;
        const x = isLeft ? 10 : 630 - w;
        const y = 56 + i * 98 + (isLeft ? 0 : 30);
        const ex = isLeft ? x + w : x;
        line(out, ex, y + 12, ex + (isLeft ? 14 : -14), y + 12, ink);
        line(out, ex + (isLeft ? 14 : -14), y + 12, q.x, q.y, ink);
        for (let a = 0; a < 6.283; a += 0.3) pset(out, q.x + Math.cos(a) * 5, q.y + Math.sin(a) * 5, ink);
        rect(out, x, y, w, 25, col(R.BLUE, 2));
        frame(out, x, y, w, 25, l.age < 0.25 ? ink : red);
        drawText(out, l.title, x + 6, y + 4, ink);
        drawText(out, l.sub, x + 6, y + 15, red);
      });
    }
    if (sc.shot === 'breakup') {
      const stamp = 'CONCLUSION: VERY HIT';
      const w = textWidth(stamp, 3) + 20;
      rect(out, 320 - w / 2, 40, w, 33, 0);
      frame(out, 320 - w / 2, 40, w, 33, red);
      frame(out, 322 - w / 2, 42, w - 4, 29, red);
      drawTextC(out, stamp, 320, 46, red, 3);
    }
  },
};

export const STYLES = [phosphor, hangar, strike, dossier];

// A renderer keeps its own buffers; `jump` re-runs the afterglow for stills.
export function createStage() {
  const out = createTarget(640, 400);
  let mem = {};
  return {
    out,
    draw(style, subject, real) {
      style.render(out, sceneAt(subject, real), mem[style.id] || (mem[style.id] = {}));
      return out;
    },
    jump(style, subject, real) {
      mem = {};
      for (let k = 5; k > 0; k--) this.draw(style, subject, Math.max(0, real - k / 30));
      return this.draw(style, subject, real);
    },
  };
}

export { R, col, drawText, drawTextC, frame, rect, createTarget, sceneAt };

// The picture alone, no furniture, for insets and mock-ups.
export const PICTURES = { hangar: hangarPicture, strike: strikePicture };
export { makeCam, hangarPal, strikePal, dossierPal };
