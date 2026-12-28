// How it could sit in the game: four mock-ups drawn over the real v8 screen.
//   node tools/mockups.mjs [outdir]
// Reads builds/sonnet-5-6-v8 and changes nothing there.

import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chooseSide } from '../../../builds/sonnet-5-6-v8/src/sides/index.js';
import { newGame, stepGame } from '../../../builds/sonnet-5-6-v8/src/sim.js';
import { fb, PALETTES, AMBER, WHITE, BG, MID } from '../../../builds/sonnet-5-6-v8/src/render.js';
import * as game from '../../../builds/sonnet-5-6-v8/src/render.js';
import { drawScope } from '../../../builds/sonnet-5-6-v8/src/scope.js';
import { drawPanel, createTeletype } from '../../../builds/sonnet-5-6-v8/src/panel.js';
import { drawText as gameText, drawTextC as gameTextC } from '../../../builds/sonnet-5-6-v8/src/font.js';
import { computeThreats, isHostile, isVisible } from '../../../builds/sonnet-5-6-v8/src/units.js';
import { createFx, boom, updateFx } from '../../../builds/sonnet-5-6-v8/src/fx.js';

import { STYLES, PICTURES, createStage, createTarget, sceneAt, makeCam, drawText, drawTextC, frame, rect, col, R, strikePal, hangarPal } from '../src/styles.js';
import { MODELS } from '../src/models.js';
import { rot, add } from '../src/raster.js';
import { writePng, image, paste } from './png.mjs';

const dir = process.argv[2] || join(fileURLToPath(new URL('..', import.meta.url)), 'stills');

// ------------------------------------------------------------ the real screen

chooseSide('usa');
const g = newGame(11, 1);
for (let i = 0; i < 30 * 46; i++) stepGame(g, 1 / 30);
g.events.length = 0;
g.call = null;
g.gag = null;
const hostiles = g.tracks.filter((t) => isHostile(t) && isVisible(g, t));
const victim = hostiles[0] || g.tracks[0];
const tele = createTeletype();
tele.say('operator', 'BOMARC 2 REPORTS A HIT ON ' + victim.num + '.');
for (let i = 0; i < 90; i++) tele.update(1 / 30);
const fx = createFx();
boom(fx, victim.x, victim.y, 15);
updateFx(fx, 0.12);
const mouse = { x: -99, y: -99 };
const threats = computeThreats(g);
drawScope(g, { now: 46, mouse, hover: null, fx, threats, hint: '', banner: null, pingAt: -99, mimic: null });
drawPanel(g, { now: 46, mouse, tele, threats, armed: false, smackAge: 9, scoreBump: 0 });

const gamePal = new Uint8Array(256 * 3);
PALETTES.tube.forEach((h, i) => {
  const n = parseInt(h.slice(1), 16);
  gamePal.set([n >> 16, (n >> 8) & 255, n & 255], i * 3);
});
const screen = { w: 640, h: 400, c: fb.slice() };

// The brightest pixel of each block, so blips survive being shrunk.
function scopeThumb(img, x0, y0, size) {
  const k = 400 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let best = 0, bv = -1;
      for (let yy = Math.floor(y * k); yy < (y + 1) * k; yy++) {
        for (let xx = Math.floor(x * k); xx < (x + 1) * k; xx++) {
          const c = screen.c[yy * 640 + xx] * 3;
          const v = gamePal[c] + gamePal[c + 1] * 2 + gamePal[c + 2];
          if (v > bv) { bv = v; best = c; }
        }
      }
      img.rgb.set([gamePal[best], gamePal[best + 1], gamePal[best + 2]], ((y0 + y) * img.w + x0 + x) * 3);
    }
  }
}

// ------------------------------------------------------------ 1. the monitor

function monitor() {
  const img = image(640, 400);
  fb.set(screen.c);
  // On the scope: a bracket round what is being filmed.
  const x = Math.round(victim.paints[0]?.x ?? victim.x), y = Math.round(victim.paints[0]?.y ?? victim.y);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    game.rect(x + sx * 17, y + sy * 17, -sx * 7 || 1, 1, AMBER);
    game.rect(x + sx * 17, y + sy * 17, 1, -sy * 7 || 1, AMBER);
  }
  gameTextC('ON FILM', x, y - 28, AMBER);
  // Where the teletype was: a little screen with the lid off.
  game.rect(403, 287, 234, 112, BG);
  game.frame(403, 287, 234, 112, AMBER);
  const paged = { w: 640, h: 400, c: fb.slice() };
  paste(img, paged, gamePal, 0, 0);

  const view = createTarget(228, 92);
  const sc = sceneAt('bomber', 5.0);
  PICTURES.hangar(view, makeCam(sc.cam.pos, sc.cam.target, 38, view.w, view.h), sc);
  paste(img, view, hangarPal, 406, 290);
  const strip = createTarget(228, 14);
  drawText(strip, 'GUN CAMERA  ' + victim.num, 4, 4, 1);
  drawText(strip, 'CLICK: WATCH', 152, 4, 2);
  paste(img, strip, new Uint8Array([0, 0, 0, 255, 176, 48, 85, 183, 122]), 406, 383);
  return img;
}

// ------------------------------------------------------------ 2. the kill cam

function killCam() {
  const img = image(640, 400);
  const stage = createStage();
  const dossier = STYLES[3];
  stage.jump(dossier, 'kremlin', 5.9);
  paste(img, stage.out, dossier.palette, 0, 0);
  const box = createTarget(84, 84);
  frame(box, 0, 0, 84, 84, 1);
  paste(img, box, new Uint8Array([8, 24, 46, 255, 176, 48]), 8, 283);
  scopeThumb(img, 10, 285, 80);
  const cap = createTarget(130, 9);
  drawText(cap, 'SCOPE HELD', 0, 1, 1);
  paste(img, cap, new Uint8Array([8, 24, 46, 255, 176, 48]), 96, 357);
  return img;
}

// ------------------------------------------------------------ shared by 3 and 4

const still = (name, parts, pos, yaw, extra = {}) => ({
  id: name, mine: [], chutes: [], puffs: [], streaks: [],
  solids: parts.map((p) => ({ name: p.name, mesh: p.mesh, xf: { rot: rot(yaw, 0, extra.roll || 0), pos }, haze: extra.haze })),
});

function shot(into, x, y, w, h, sc, camPos, target, fov) {
  const view = createTarget(w, h);
  PICTURES.strike(view, makeCam(camPos, target, fov, w, h), sc);
  for (let j = 0; j < h; j++) into.c.set(view.c.subarray(j * w, (j + 1) * w), (y + j) * into.w + x);
}

const airliner = (haze) => still('airliner', MODELS.airliner.parts, [0, 0, 0], 0, { haze });
const ink = col(R.WHITE, 14), amber = col(R.AMBER, 12), dim = col(R.SMOKE, 8), red = col(R.RED, 12), black = col(R.NIGHT, 0);

// ------------------------------------------------------------ 3. the reel

// An airliner with your own jet alongside, having had a good look.
function escorted() {
  const sc = airliner(0);
  sc.solids.push(...MODELS.jet.parts.map((p) => ({ name: p.name, mesh: p.mesh, xf: { rot: rot(0, 0, -0.22), pos: [9, -4, 17] } })));
  return sc;
}

function reel() {
  const t = createTarget(640, 400);
  t.c.fill(black);
  drawTextC(t, 'GUN CAMERA REEL', 320, 26, amber, 3);
  drawTextC(t, 'MONDAY NIGHT. THE BOYS IN THE LAB SAVED THE GOOD ONES.', 320, 56, dim);
  rect(t, 0, 92, 640, 190, col(R.DARK, 3));
  for (let x = 6; x < 640; x += 22) {
    rect(t, x, 100, 10, 8, black);
    rect(t, x, 266, 10, 8, black);
  }
  const frames = [
    { x: 14, sc: sceneAt('bomber', 1.5), cam: null, cap: '0:42  T07 BOMBER', sub: 'BOMARC. NO COMPLAINTS.' },
    { x: 220, sc: sceneAt('bomber', 8.3), cam: null, cap: '1:55  FIVE CHUTES', sub: 'ALL ACCOUNTED FOR.' },
    { x: 426, sc: escorted(), cam: [[34, 13, 46], [2, -2, 5], 40], cap: '2:31  T12 AIRLINER', sub: 'YOU HELD FIRE. NICE.' },
  ];
  for (const f of frames) {
    const [pos, target, fov] = f.cam || [f.sc.cam.pos, f.sc.cam.target, f.sc.cam.fov];
    shot(t, f.x, 122, 200, 132, f.sc, pos, target, fov);
    frame(t, f.x - 1, 121, 202, 134, ink);
    drawText(t, f.cap, f.x, 292, ink);
    drawText(t, f.sub, f.x, 304, amber);
  }
  frame(t, 250, 348, 140, 26, amber);
  drawTextC(t, 'NEXT >', 320, 358, amber);
  const img = image(640, 400);
  paste(img, t, strikePal, 0, 0);
  return img;
}

// ------------------------------------------------------------ 4. pilot's eyes

function pilotEyes() {
  const t = createTarget(640, 400);
  t.c.fill(black);
  drawTextC(t, 'WHAT BLUE 2 CAN SEE', 320, 24, amber, 3);
  drawTextC(t, 'THE PICTURE SHARPENS AS THE JET CLOSES. CALL IT WHEN YOU DARE.', 320, 54, dim);
  const views = [
    { x: 14, pos: [-150, 30, 190], fov: 34, haze: 7, cap: '6 MILES', sub: 'A SMUDGE. FOUR ENGINES?' },
    { x: 220, pos: [-74, 16, 82], fov: 34, haze: 4, cap: '3 MILES', sub: 'LONG, SILVER, WINGS.' },
    { x: 426, pos: [-36, 9, 34], fov: 46, haze: 0, cap: '1 MILE', sub: 'THREE TAILS. WINDOWS.' },
  ];
  for (const v of views) {
    shot(t, v.x, 82, 200, 190, airliner(v.haze), v.pos, [0, 0, 0], v.fov);
    frame(t, v.x - 1, 81, 202, 192, ink);
    drawText(t, v.cap, v.x, 280, amber, 2);
    drawText(t, v.sub, v.x, 300, ink);
  }
  for (const [x, label, c] of [[170, 'HOLD FIRE', col(R.FIELD, 12)], [350, 'SHOOT HIM', red]]) {
    frame(t, x, 334, 120, 34, c);
    frame(t, x + 2, 336, 116, 30, c);
    drawTextC(t, label, x + 60, 344, c, 2);
  }
  drawTextC(t, 'EARLY CALL: MORE POINTS. WRONG CALL: CONGRESS.', 320, 382, dim);
  const img = image(640, 400);
  paste(img, t, strikePal, 0, 0);
  return img;
}

// ------------------------------------------------------------ the sheet

const mocks = [['1  CONSOLE MONITOR', monitor()], ['2  BOSS KILL CAM', killCam()], ['3  END-OF-NIGHT REEL', reel()], ['4  PILOT ID CAMERA', pilotEyes()]];
const sheet = image(1284, 856, [60, 60, 60]);
mocks.forEach(([name, img], i) => {
  const x = (i % 2) * 644, y = ((i / 2) | 0) * 430;
  const bar = createTarget(640, 26);
  drawText(bar, name, 8, 6, 1, 2);
  paste(sheet, bar, new Uint8Array([20, 20, 20, 255, 255, 255]), x, y);
  for (let row = 0; row < 400; row++) sheet.rgb.set(img.rgb.subarray(row * 640 * 3, (row + 1) * 640 * 3), ((y + 26 + row) * sheet.w + x) * 3);
  writePng(join(dir, `fit-${i + 1}.png`), 640, 400, img.rgb);
});
writePng(join(dir, 'fit-sheet.png'), sheet.w, sheet.h, sheet.rgb);
console.log('wrote', dir);
