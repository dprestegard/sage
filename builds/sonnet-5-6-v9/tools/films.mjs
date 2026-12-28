// Stills of the models and films, rendered without a browser through the game's
// own framebuffer and palettes.
//
//   node tools/films.mjs chart [outDir]     recognition charts of every model
//   node tools/films.mjs shots [outDir]     strips of frames from every kind of film
//   node tools/films.mjs time               milliseconds a frame for each

import { pathToFileURL } from 'node:url';
import { fb, W, H, PALETTES, WHITE, AMBER, MID } from '../src/render.js';
import { drawText, drawTextC } from '../src/font.js';
import { chooseSide } from '../src/sides/index.js';
import { createTarget, makeCam, col, R, add, mul, norm } from '../src/film/raster.js';
import { drawMesh } from '../src/film/mesh.js';
import { rot } from '../src/film/raster.js';
import { getModel, GROUPS } from '../src/film/models/index.js';
import { skinFor } from '../src/film/skins.js';
import { writePng, image, paste } from './png.mjs';
import { createIntercept } from '../src/film/intercept.js';
import { createNukeFilm } from '../src/film/nuke.js';
import { createDossier } from '../src/film/dossier.js';

export const rgbOf = (name) => {
  const out = new Uint8Array(256 * 3);
  PALETTES[name].forEach((hex, i) => {
    const n = parseInt(hex.slice(1), 16);
    out.set([(n >> 16) & 255, (n >> 8) & 255, n & 255], i * 3);
  });
  return out;
};
export function save(path, pal = 'tube') {
  const img = image(W, H);
  paste(img, { w: W, h: H, c: fb }, rgbOf(pal), 0, 0);
  writePng(path, W, H, img.rgb);
}

// One model in a cell: seen from `from`, `ppm` pixels to the metre.
function draw(target, key, x, y, ppm, from, yaw = 0) {
  const m = getModel(key);
  const dist = 900;
  const dir = norm(from);
  const cam = makeCam(add(m.centre, mul(dir, dist)), m.centre, 40, target);
  cam.focal = ppm * dist;
  // Move the picture so that the model's middle lands on (x, y).
  cam.w = x * 2;
  cam.h = y * 2;
  const xf = { rot: rot(yaw, 0, 0), pos: [0, 0, 0] };
  for (const p of m.parts) drawMesh(target, cam, p.mesh, xf, { ambient: 0.22, diffuse: 0.66, spec: 0.35, tex: skinFor(m, p), tone: m.shade });
  return m;
}

function sheet(title, keys, cols, ppm, from, path) {
  fb.fill(col(R.SKY, 1));
  const target = createTarget(W, H, fb);
  const rows = Math.ceil(keys.length / cols);
  const cw = W / cols, ch = (H - 18) / rows;
  keys.forEach((key, i) => {
    const cx = (i % cols) * cw, cy = 18 + Math.floor(i / cols) * ch;
    const m = getModel(key);
    const scale = ppm || Math.min(cw * 0.82 / (Math.max(m.size[0], m.size[2]) * 1.1), ch * 0.9 / (m.size[1] + Math.max(m.size[0], m.size[2]) * 0.45));
    draw(target, key, cx + cw / 2, cy + ch / 2 - 3, scale, from);
    drawTextC((m.name || key.toUpperCase()), cx + cw / 2, cy + ch - 16, WHITE);
    drawTextC(m.size[0].toFixed(1) + ' M  SPAN ' + m.size[2].toFixed(1) + ' M', cx + cw / 2, cy + ch - 8, MID);
  });
  drawText(title, 8, 5, AMBER);
  save(path);
  console.log('wrote', path);
}

function chart(out) {
  chooseSide('usa');
  const jets = ['f102', 'mig21', 'f104', 'mig23', 'f106', 'mig25'];
  sheet('INTERCEPTORS, ONE SCALE. AMERICA LEFT, SOVIET UNION RIGHT.', jets, 2, 9.6, [0.45, 0.75, 0.62], out + '/chart-jets.png');
  sheet('SURFACE TO AIR, ONE SCALE', ['bomarc', 's75', 'hercules', 's200'], 2, 19, [0.35, 0.45, 0.82], out + '/chart-sams.png');
  sheet('AIR TO AIR, ONE SCALE', ['aim4', 'aim9', 'k13', 'r23', 'r40'], 2, 45, [0.35, 0.45, 0.82], out + '/chart-aams.png');
  const targets = Object.keys(GROUPS.TARGETS);
  for (let i = 0; i * 9 < targets.length; i++) sheet('TARGETS ' + (i + 1), targets.slice(i * 9, i * 9 + 9), 3, 0, [0.6, 0.45, 0.66], out + `/chart-targets${i + 1}.png`);
  const bosses = Object.keys(GROUPS.BOSSES);
  for (let i = 0; i * 6 < bosses.length; i++) sheet('BOSSES ' + (i + 1), bosses.slice(i * 6, i * 6 + 6), 3, 0, [0.6, 0.38, 0.7], out + `/chart-bosses${i + 1}.png`);
}

// Frames of one film, side by side. Monitor films are shown at twice size.
function strip(path, film, times, side, scale = 2) {
  chooseSide(side);
  const big = film.kind === 'finisher' || film.kind === 'dossier';
  const cw = big ? 640 : 231 * scale, ch = big ? 400 : 109 * scale;
  const cols = 2, rows = Math.ceil(times.length / cols);
  const img = image(cw * cols + 4 * (cols - 1), ch * rows + 4 * (rows - 1), [60, 60, 60]);
  const pal = rgbOf(film.pal || 'tube');
  times.forEach((t, i) => {
    fb.fill(0);
    film.show(t, 0, 0);
    const X = (i % cols) * (cw + 4), Y = Math.floor(i / cols) * (ch + 4);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const c = fb[(big ? y : (y / scale) | 0) * W + (big ? x : (x / scale) | 0)] * 3;
        img.rgb.set([pal[c], pal[c + 1], pal[c + 2]], ((Y + y) * img.w + X + x) * 3);
      }
    }
  });
  writePng(path, img.w, img.h, img.rgb);
  console.log('wrote', path);
}

const SHOTS = [
  ['aam-usa', 'usa', () => createIntercept({ side: 'usa', jet: 'f106', target: 'tu95', pts: 100 }), [0.2, 0.62, 1.2, 1.55, 2.1, 3.4]],
  ['aam-ussr', 'ussr', () => createIntercept({ side: 'ussr', jet: 'mig23', target: 'b52', pts: 200, chain: 2 }), [0.2, 0.62, 1.2, 1.55, 2.1, 3.4]],
  ['sam-usa', 'usa', () => createIntercept({ side: 'usa', weapon: 'bomarc', target: 'tu22', pts: 250 }), [0.25, 0.7, 1.2, 1.55, 2.2, 3.4]],
  ['sam-ussr', 'ussr', () => createIntercept({ side: 'ussr', weapon: 's75', target: 'b58', pts: 250 }), [0.25, 0.7, 1.2, 1.55, 2.2, 3.4]],
  ['odd', 'usa', () => createIntercept({ side: 'usa', jet: 'f104', target: 'egg', pts: 100 }), [0.62, 1.2, 1.6, 3.2]],
  ['saucer', 'ussr', () => createIntercept({ side: 'ussr', weapon: 's200', target: 'saucer', pts: 150, hit: 'damage' }), [1.2, 1.6, 2.4, 3.4]],
  ['nuke-usa', 'usa', () => createNukeFilm({ side: 'usa', targets: ['tu95', 'tu95', 'tu22'], count: 3 }), [0.4, 1.0, 1.35, 1.9, 2.7, 3.6, 4.6, 6.0]],
  ['nuke-ussr', 'ussr', () => createNukeFilm({ side: 'ussr', targets: ['b52', 'b58'], count: 2 }), [0.4, 1.35, 2.7, 5.2]],
  ['doom-ussr', 'ussr', () => createNukeFilm({ side: 'ussr' }, true), [1.0, 2.5, 3.6, 4.8, 6.2, 8.2]],
  ['dossier-kremlin', 'usa', () => createDossier({ side: 'usa', model: 'kremlin', weapon: 'aim4', title: 'THE FLYING KREMLIN', pts: 1500 }), [0.8, 2.4, 3.5, 5.6]],
  ['dossier-megamart', 'ussr', () => createDossier({ side: 'ussr', model: 'megamart', weapon: 's75', title: 'THE MEGAMART', pts: 1500 }), [0.8, 2.4, 3.5, 5.6]],
];

function shots(out, only) {
  for (const [name, side, make, times] of SHOTS) {
    if (only && !name.startsWith(only)) continue;
    chooseSide(side);
    strip(`${out}/${name}.png`, make(), times, side);
  }
}

function time() {
  for (const [name, side, make, times] of SHOTS) {
    chooseSide(side);
    const film = make();
    const n = 40;
    let worst = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      film.show((film.duration * i) / n, 0, 0);
      const ms = performance.now() - t0;
      sum += ms;
      worst = Math.max(worst, ms);
    }
    console.log(name.padEnd(18), 'mean', (sum / n).toFixed(1), 'ms  worst', worst.toFixed(1), 'ms');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd = 'chart', out = 'stills'] = process.argv.slice(2);
  if (cmd === 'chart') chart(out);
  if (cmd === 'shots') shots(out, process.argv[4]);
  if (cmd === 'time') time();
}
