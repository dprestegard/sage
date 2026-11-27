// SAGE: entry point, game state, fixed-timestep loop, input, title and game-over screens.
import { Screen, W, H } from './render.js';
import { Scope, drawOverlays, CX, CY, R } from './scope.js';
import { Machine } from './machine.js';
import { Director } from './director.js';
import * as U from './units.js';
import { drawPanel } from './panel.js';
import { initAudio, sfx, setHum, toggleMute } from './audio.js';
import { drawText, centerText, LINES, pick } from './text.js';

const canvas = document.getElementById('screen');
const screen = new Screen(canvas);
const scope = new Scope();
const mouse = { x: 0, y: 0, inside: false };
let clock = 0;
let muted = false;

function newGame(state) {
  return {
    state, stateT: 0, clock, time: 0, level: 1,
    kills: 0, friendlyKills: 0, ghostsShot: 0, citiesLost: 0, endT: -1,
    tracks: [], weapons: [], explosions: [],
    cities: U.makeCities(), bases: U.makeBases(), sams: U.makeSams(),
    selected: null, messages: [], nextId: 100 + ((Math.random() * 200) | 0),
    machine: new Machine(), director: new Director(), ui: [], mouse,
    msg(text) { this.messages.push({ text }); if (this.messages.length > 30) this.messages.shift(); },
  };
}

let game = newGame('title');
let titleSpawnT = 0;

function startGame() {
  game = newGame('play');
  scope.reset();
  game.msg(LINES.start[0]);
  game.msg(LINES.start[1]);
  sfx.jingle();
}

function select(t) {
  game.selected = t;
  sfx.select();
  if (!t.iff && t.iffTimer <= 0) { t.iffTimer = 0.9; sfx.iff(); }
}

function pickTrack(x, y) {
  let best = null, bd = 11;
  for (const t of game.tracks) {
    if (!t.alive || !t.seen || clock - t.seenAt > 4.5) continue;
    const d = Math.hypot(t.sx - x, t.sy - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

function onClick(x, y) {
  if (game.state === 'title') { startGame(); return; }
  if (game.state === 'over') { if (game.stateT > 1.5) startGame(); return; }
  if (game.endT >= 0) return;

  for (let i = game.ui.length - 1; i >= 0; i--) {
    const r = game.ui[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) { r.onClick(); return; }
  }
  if (Math.hypot(x - CX, y - CY) <= R) {
    if (game.machine.busy) { game.msg(LINES.busy); sfx.miss(); return; }
    const t = pickTrack(x, y);
    if (t) select(t);
    else game.selected = null;
  }
}

function update(dt) {
  clock += dt;
  game.clock = clock;
  game.stateT += dt;

  if (scope.update(dt, game) && game.state === 'play') sfx.ping();

  if (game.state === 'title') {
    // Attract mode: a few airliners drifting across the scope.
    titleSpawnT -= dt;
    if (titleSpawnT <= 0 && game.tracks.length < 5) { U.spawnAirliner(game); titleSpawnT = 2.5; }
    U.updateTracks(game, dt);
    return;
  }
  if (game.state !== 'play') return;

  game.time += dt;
  game.director.update(game, dt);
  game.machine.update(game, dt);
  U.updateTracks(game, dt);
  U.updateWeapons(game, dt);
  U.updateExplosions(game, dt);

  const t = game.selected;
  if (t && !t.alive) game.selected = null;
  else if (t && t.iffTimer > 0) {
    t.iffTimer -= dt;
    if (t.iffTimer <= 0) {
      let friendly = t.kind === 'airliner';
      if (!game.machine.core && Math.random() < 0.5) friendly = !friendly;
      t.iff = friendly ? 'FRIENDLY' : 'NO REPLY';
      sfx.iffDone(friendly);
    }
  }

  setHum(0.012 + game.machine.deadTubes() * 0.004);

  if (game.citiesLost >= 3) {
    if (game.endT < 0) game.endT = 2.5;
    game.endT -= dt;
    if (game.endT <= 0) {
      game.state = 'over';
      game.stateT = 0;
      sfx.gameOver();
    }
  }
}

function box(x, y, w, h) {
  screen.rect(x, y, w, h, 0);
  screen.frame(x, y, w, h, 2);
  screen.frame(x + 2, y + 2, w - 4, h - 4, 1);
}

function drawTitle() {
  const cx = W / 2;
  box(70, 55, 340, 190);
  centerText(screen, cx, 70, 'SAGE', 2, 6);
  centerText(screen, cx, 106, 'SEMI-AUTOMATIC GROUND ENVIRONMENT', 1);
  centerText(screen, cx, 122, 'THE RUSSIANS ARE COMING. PROBABLY.', 3, 2);
  centerText(screen, cx, 146, 'CLICK BLIPS WITH THE LIGHT GUN. INTERROGATE. INTERCEPT.', 2);
  centerText(screen, cx, 156, 'BOMBERS GIVE NO IFF REPLY. NEITHER DO GHOSTS FROM DEAD TUBES.', 2);
  centerText(screen, cx, 166, 'BOMBERS FLY STRAIGHT AT CITIES. GHOSTS WANDER AND FLICKER.', 2);
  centerText(screen, cx, 176, 'CLICK DEAD TUBES, MODEM LINKS AND RELOAD CORE TO REPAIR.', 2);
  centerText(screen, cx, 186, 'DO NOT SHOOT THE AIRLINERS.   M = MUTE', 2);
  if (((clock * 2) | 0) % 2 === 0) centerText(screen, cx, 218, 'CLICK TO REPORT FOR DUTY', 3, 2);
}

function drawGameOver() {
  const sc = U.score(game);
  const mm = String(Math.floor(game.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.time % 60)).padStart(2, '0');
  const cx = W / 2;
  box(70, 65, 340, 170);
  centerText(screen, cx, 80, 'THE HOMELAND HAS BEEN', 3, 2);
  centerText(screen, cx, 94, 'MILDLY INCONVENIENCED', 3, 2);
  centerText(screen, cx, 120, `SURVIVED ${mm}:${ss}    BOMBERS DOWN ${game.kills}`, 2);
  centerText(screen, cx, 130, `AIRLINERS LOST ${game.friendlyKills}    GHOSTS SHOT ${game.ghostsShot}`, 2);
  centerText(screen, cx, 148, 'SCORE ' + sc, 2, 3);
  centerText(screen, cx, 180, LINES.verdict(sc), 1);
  if (game.stateT > 1.5 && ((clock * 2) | 0) % 2 === 0) centerText(screen, cx, 210, 'CLICK TO TRY AGAIN', 3, 2);
}

function drawCursor() {
  if (!mouse.inside) return;
  const x = Math.round(mouse.x), y = Math.round(mouse.y);
  if (game.state === 'play' && game.machine.busy) {
    drawText(screen, x + 6, y + 6, 'BUSY', 3);
  }
  for (let d = 3; d <= 6; d++) {
    screen.pset(x + d, y, 3); screen.pset(x - d, y, 3);
    screen.pset(x, y + d, 3); screen.pset(x, y - d, 3);
  }
  screen.pset(x, y, 3);
}

function render() {
  screen.clear(0);
  scope.render(screen, game);
  drawOverlays(screen, game);
  drawPanel(screen, game);
  if (game.state === 'title') drawTitle();
  else if (game.state === 'over') drawGameOver();
  if (muted) drawText(screen, 4, 292, 'MUTED', 1);
  drawCursor();
  screen.present();
}

function resize() {
  // Whole-number scaling when the window allows at least 2x; otherwise fit the window.
  const fit = Math.min(innerWidth / W, innerHeight / H);
  const s = fit >= 2 ? Math.floor(fit) : fit;
  canvas.style.width = W * s + 'px';
  canvas.style.height = H * s + 'px';
}
addEventListener('resize', resize);
resize();

canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) / r.width) * W;
  mouse.y = ((e.clientY - r.top) / r.height) * H;
  mouse.inside = true;
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
canvas.addEventListener('mousedown', e => {
  e.preventDefault();
  initAudio();
  const r = canvas.getBoundingClientRect();
  onClick(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') muted = toggleMute();
});

const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Debug hook for testing; harmless in play.
window.__sage = { get game() { return game; } };
