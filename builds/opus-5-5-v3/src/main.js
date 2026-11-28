// Entry point: fixed-timestep loop, scaling, state machine (title, play, card, pick, over), input.
// Plan: v3 (plans/plan-v3-focus-weapons.md). See ../BUILD_NOTES.md.
import { W, H, SC, BLACK, DIM, BRIGHT, AMBER, LEVEL_LEN, TAU, pick, pad, bearing, clamp } from './config.js';
import { clear, rect, frame, pset, initPresent, present, diamond } from './render.js';
import { drawText, centerText, textW, wrap, line as lineOf, WHO, NEWSREEL, SCANDAL_HEAD, CLOSERS } from './text.js';
import { initAudio, play, toggleMute } from './audio.js';
import * as U from './units.js';
import { initDirector, updateDirector } from './director.js';
import { initMachine, updateMachine, repair, startEvent } from './machine.js';
import * as S from './scope.js';
import { offerCards, apply, drawPick, pickHit, POOL } from './upgrades.js';
import { say, updateTele, drawPanel } from './panel.js';

const canvas = document.getElementById('screen');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
initPresent(ctx);

function resize() {
  const fit = Math.min(window.innerWidth / W, window.innerHeight / H);
  const s = fit >= 2 ? Math.floor(fit) : fit;   // whole-number scale from 2x up, fractional below
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
}
window.addEventListener('resize', resize); resize();

let G;
const best = () => +(localStorage.getItem('sage-v3-best') || 0);

function newGame(state = 'play') {
  G = {
    state, t: 0, level: 1, levelT: 0, paused: false, titleT: 0, overT: 0,
    sweep: { a: 0, period: 4, base: 4 }, detectR: 120,
    trackId: 0, fighterNum: 0, nextNum: 1,
    sel: null, selKind: null,
    ui: { mouse: { x: -99, y: -99 }, hover: null, menu: null, badges: [], panelBtns: [] },
    upg: {}, alerts: [], tele: [], cardQueue: [], card: null, pick: null,
    shake: 0, flash: 0, klaxonT: 0,
    stats: { kills: 0, fastKills: 0, airliners: 0, usaf: 0, fighterLost: 0, sorties: 0, missiles: 0, nukes: 0,
      repairs: 0, money: 0, citiesLost: 0, vids: 0, wasted: 0, tooHigh: 0 },
  };
  G.say = (who, text) => say(G, who, text);
  G.sayL = (key) => { const [w, t] = lineOf(key); say(G, w, t); };
  G.sfx = (n) => play(n);
  G.alert = (kind, text, brg, dur) => G.alerts.push({ kind, text, bearing: brg, t: 0, dur, key: null });
  G.score = () => Math.max(0, Math.floor(G.t * 10) + G.stats.kills * 150 + G.stats.fastKills * 250
    - G.stats.airliners * 2000 - G.stats.usaf * 1000 - G.stats.fighterLost * 500);
  G.scandal = (tr) => {
    const [w, t] = lineOf('scandal');
    openCard({ kicker: 'EXTRA! SCANDAL IN THE SECTOR', head: pick(SCANDAL_HEAD), who: w, text: t, sound: 'scandal' });
    say(G, w, t);
  };
  G.cityLost = (c) => {
    const [w, t] = pick(NEWSREEL);
    openCard({ kicker: 'THE NATIONAL NEWSREEL', head: `${c.name} LOST`, who: w, text: t, sound: 'newsreel' });
    say(G, 'SAGE', `${c.name} HAS BEEN LOST. CITIES REMAINING: ${G.cities.filter((q) => q.alive).length}.`);
  };
  U.makeWorld(G); initDirector(G); initMachine(G);
  for (const [w, t] of [lineOf('start'), ['SAGE', 'CLICK A BLIP. PICK A WEAPON AT THE BLIP. 1/F FIGHTER, 2/B MISSILE.']]) say(G, w, t);
}
newGame('title');

function openCard(c) {
  c.t = 0; c.dur = 3.6;
  if (G.state === 'card') G.cardQueue.push(c);
  else { G.card = c; G.prevState = G.state; G.state = 'card'; play(c.sound); }
}
function closeCard() {
  if (G.cardQueue.length) { G.card = G.cardQueue.shift(); G.card.t = 0; play(G.card.sound); return; }
  G.card = null;
  if (G.stats.citiesLost >= 3) toOver();
  else G.state = 'play';
}
function toOver() {
  G.state = 'over'; G.overT = 0; G.sel = null;
  if (G.score() > best()) localStorage.setItem('sage-v3-best', G.score());
  G.closer = pick(CLOSERS);
  play('over');
}

// ---------- update ----------
function updateAlerts(dt) {
  for (const a of G.alerts) a.t += dt;
  G.alerts = G.alerts.filter((a) => a.t < a.dur);
  let any = false;
  for (const c of G.cities) {
    if (!c.alive || c.threat >= 14) continue;
    any = true;
    const key = 'city:' + c.ab, src = c.threatSrc;
    const brg = src && src.disp ? bearing(src.disp.x, src.disp.y) : bearing(c.x, c.y);
    let a = G.alerts.find((q) => q.key === key);
    if (!a) {
      a = { kind: 'city', key, text: `!! ${c.name} UNDER ATTACK !!`, bearing: brg, t: 0, dur: 1 };
      G.alerts.push(a); play('klaxon'); G.klaxonT = 4;
    }
    a.bearing = brg; a.dur = a.t + 0.6;
  }
  if (any) { G.klaxonT -= dt; if (G.klaxonT <= 0) { play('klaxon'); G.klaxonT = 4; } }
}

function stepPlay(dt) {
  G.t += dt; G.levelT += dt;
  S.updateSweep(G, dt);
  U.updateTracks(G, dt);
  U.updateFighters(G, dt);
  U.updateMissiles(G, dt);
  U.updateSites(G, dt);
  updateDirector(G);
  updateMachine(G, dt);
  U.updateThreats(G);
  updateAlerts(dt);
  if (G.pendingFastMsg && G.pendingFastMsg.seen) { G.sayL('fastSeen'); G.pendingFastMsg = null; }
  if (G.state === 'play' && G.levelT >= LEVEL_LEN) {
    const cards = offerCards(G, G.level);
    if (cards.length) { G.pick = { cards, t: 0, breakNo: G.level }; G.state = 'pick'; play('phone'); G.sayL('level'); }
    else { G.level++; G.levelT = 0; }
  }
}

function step(dt) {
  if (G.state === 'title') { G.titleT += dt; G.sweep.a = (G.sweep.a + TAU * dt / 4) % TAU; }
  else if (G.state === 'play' && !G.paused) stepPlay(dt);
  else if (G.state === 'card') { G.card.t += dt; if (G.card.t >= G.card.dur) closeCard(); }
  else if (G.state === 'pick') G.pick.t += dt;
  else if (G.state === 'over') G.overT += dt;
  for (const e of G.fx) e.t += dt;
  if (G.state === 'play' && !G.paused || G.state === 'title') G.fx = G.fx.filter((e) => e.t < e.dur);
  updateTele(G, dt, play);
  G.shake = Math.max(0, G.shake - dt); G.flash = Math.max(0, G.flash - dt);
}

// ---------- render ----------
function drawCursor() {
  const { x, y } = G.ui.mouse;
  if (x < 0) return;
  for (let i = 2; i <= 4; i++) { pset(x - i, y, AMBER); pset(x + i, y, AMBER); pset(x, y - i, AMBER); pset(x, y + i, AMBER); }
}
function drawPlay() {
  S.drawScopeBase(G);
  S.drawMap(G);
  S.drawBlips(G);
  S.drawOwn(G);
  S.drawFx(G);
  S.drawHover(G);
  S.drawSelection(G);
  S.drawAlerts(G);
  S.drawBadges(G);
  drawPanel(G);
  if (G.paused) {
    rect(90, 140, 120, 20, BLACK); frame(90, 140, 120, 20, AMBER);
    centerText('PAUSED', 150, 144, AMBER); centerText('P TO RESUME', 150, 151, DIM);
  }
}
function drawCard() {
  const c = G.card, x = 12, y = 92, w = 276, h = 112;
  rect(x, y, w, h, BLACK); frame(x, y, w, h, DIM); frame(x + 2, y + 2, w - 4, h - 4, DIM);
  for (let i = x + 6; i < x + w - 6; i += 8) { rect(i, y + 5, 4, 3, DIM); rect(i, y + h - 8, 4, 3, DIM); }
  centerText(c.kicker, x + w / 2, y + 13, DIM);
  const hs = textW(c.head, 2) <= w - 16 ? 2 : 1;
  centerText(c.head, x + w / 2, y + 23, AMBER, hs);
  let yy = y + 44;
  wrap(`"${c.text}"`, 64).forEach((l) => { centerText(l, x + w / 2, yy, BRIGHT); yy += 7; });
  centerText(`- ${WHO[c.who].full}`, x + w / 2, yy + 3, DIM);
  if (c.t > 0.6 && ((c.t * 3) | 0) % 2 === 0) centerText('CLICK OR ANY KEY', x + w / 2, y + h - 17, DIM);
}
function drawTitle() {
  S.drawScopeBase(G, true);
  // a few decorative blips
  const demo = [[110, 80, 0], [200, 120, 1], [90, 200, 0], [170, 60, 1]];
  for (const [x, y, f] of demo) { if (f) { rect(x - 2, y - 2, 5, 5, BRIGHT); pset(x, y, BLACK); } else diamond(x, y, 3, BRIGHT); }
  const X = 306;
  drawText('SAGE', X, 6, AMBER, 5);
  drawText('SEMI-AUTOMATIC', X + 84, 8, DIM); drawText('GROUND', X + 84, 15, DIM); drawText('ENVIRONMENT', X + 84, 22, DIM);
  drawText('NORTHEAST SECTOR, 1958', X, 36, BRIGHT);
  const L = [
    ['THE MOUSE IS YOUR LIGHT GUN.', BRIGHT],
    ['CLICK A BLIP: ITS TAG AND A WEAPON MENU', DIM],
    ['POP UP RIGHT NEXT TO IT.', DIM],
    ['', 0],
    ['1 / F  SEND F-102: SLOW, LOOKS FIRST', BRIGHT],
    ['       (VISUAL ID), RECALLABLE', DIM],
    ['2 / B  FIRE BOMARC: FAST, FINAL, FEW', BRIGHT],
    ['R      RECALL FIGHTERS ON TRACK', BRIGHT],
    ['TAB    NEXT TRACK   ESC  DESELECT', BRIGHT],
    ['X      SEND REPAIR CREW (OR CLICK', BRIGHT],
    ['       THE FAULT BADGE)', DIM],
    ['P      PAUSE        M    MUTE', BRIGHT],
    ['', 0],
    ['    UNKN: NO IFF REPLY. SUSPECT.', DIM],
    ['    FRND: SQUAWKING FRIENDLY.', DIM],
    ['FAST HIGH BOMBERS (1100KT 55K!) OUTRUN', AMBER],
    ['F-102S. ONLY MISSILES STOP THEM.', AMBER],
    ['LOSE 3 CITIES AND YOU ARE RELIEVED.', DIM],
  ];
  let y = 48;
  for (const [s, c] of L) { if (s) drawText(s, X, y, c); y += 7; }
  diamond(X + 6, 48 + 13 * 7 + 2, 3, BRIGHT);
  rect(X + 4, 48 + 14 * 7, 5, 5, BRIGHT); pset(X + 6, 48 + 14 * 7 + 2, BLACK);
  if (best()) drawText(`BEST SCORE ${best()}`, X, 276, DIM);
  if (((G.titleT * 2) | 0) % 2 === 0) drawText('CLICK OR ENTER: TAKE YOUR STATION', X, 286, AMBER);
  centerText('A LO-FI COLD WAR AIR DEFENSE DRILL', 150, 292, DIM);
}
function moneyStr(n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function medals() {
  const s = G.stats, m = [];
  if (s.kills >= 10) m.push('AIR DEFENSE MEDAL WITH BRONZE OAK LEAF');
  else if (s.kills >= 1) m.push('AIR DEFENSE MEDAL (STICKER VERSION)');
  if (s.fastKills) m.push('SUPERSONIC SLAYER CITATION');
  if (s.nukes) m.push('PEACEFUL ATOM PRIZE (DO NOT TOUCH, STILL WARM)');
  if (s.airliners) m.push('CIVIL AVIATION RIBBON (REVOKED, THEN REINSTATED)');
  if (s.repairs >= 3) m.push('GOOD CONDUCT MEDAL, VACUUM TUBE LOCAL 55');
  if (s.missiles >= 8) m.push("CONTRACTOR'S FRIEND AWARD, GOLD-PLATED");
  if (s.vids >= 5) m.push('EAGLE EYE LAPEL PIN (FOR YOUR PILOTS)');
  m.push('PURPLE HEART, FOR PAPERCUTS FROM THIS REPORT');
  return m.slice(0, 5);
}
function drawOver() {
  const s = G.stats, t = G.t | 0;
  frame(4, 4, 472, 292, DIM);
  drawText('AFTER-ACTION REPORT', 14, 12, AMBER, 2);
  drawText('CLASSIFIED - FOR CONGRESSIONAL EYES ONLY', 250, 12, DIM);
  drawText('DIRECTION CENTER DC-03, NORTHEAST SECTOR', 250, 19, DIM);
  rect(14, 28, 452, 1, DIM);
  const rows = [
    ['TIME SURVIVED', `${pad((t / 60) | 0, 2)}:${pad(t % 60, 2)}  (LEVEL ${G.level})`],
    ['BOMBERS STOPPED', `${s.kills}  (FAST HIGH: ${s.fastKills})`],
    ['AIRLINERS SHOT DOWN', `${s.airliners}${s.airliners ? '  (SEE ATTACHED LAWSUITS)' : ''}`],
    ['OWN AIRCRAFT LOST', `${s.usaf + s.fighterLost}`],
    ['CITIES LOST', `${s.citiesLost}`],
    ['SORTIES / VISUAL IDS', `${s.sorties} / ${s.vids}`],
    ['MISSILES FIRED', `${s.missiles}${s.nukes ? `  (NUCLEAR: ${s.nukes})` : ''}`],
    ['REPAIRS ORDERED', `${s.repairs}`],
    ['MONEY SPENT', moneyStr(s.money)],
    ['FINAL SCORE', `${G.score()}   (BEST ${Math.max(best(), G.score())})`],
  ];
  let y = 36;
  rows.forEach(([k, v], i) => {
    if (G.overT < i * 0.12) return;
    drawText(k, 18, y, DIM); drawText('.'.repeat(Math.max(2, 24 - k.length)), 18 + textW(k) + 3, y, DIM);
    drawText(v, 122, y, i === 9 ? AMBER : BRIGHT);
    y += 9;
  });
  y = 36;
  drawText('MEDALS AWARDED, HOWEVER UNDESERVED:', 262, y, DIM); y += 9;
  if (G.overT > 1.3) medals().forEach((m) => { wrap('* ' + m, 50).forEach((l, k) => { drawText((k ? '  ' : '') + l, 262, y, AMBER); y += 7; }); y += 2; });
  rect(14, 136, 452, 1, DIM);
  drawText('RECEIPTS (SELECTED):', 18, 142, DIM);
  const rc = [['F-102 SORTIE', '$38,500.00'], ['BOMARC, EACH', '$1,200,000.00 + GOLD WRENCH'], ['NIKE HERCULES, EACH', '$2,600,000.00'], ['TUBE BANK SWAP', '$4,400.00'], ['CORE RELOAD', '$12,000.00'], ['MODEM REDIAL', '$0.35 PER CALL, PLUS TOLL'], ['AIRLINER SETTLEMENT', '$9,000,000.00']];
  rc.forEach(([k, v], i) => { drawText(k, 18, 150 + i * 7, DIM); drawText(v, 122, 150 + i * 7, BRIGHT); });
  rect(14, 202, 452, 1, DIM);
  if (G.overT > 1.8) {
    const [w, q] = G.closer;
    drawText(`CLOSING REMARKS, ${WHO[w].full}:`, 18, 208, DIM);
    wrap(`"${q}"`, 110).forEach((l, i) => drawText(l, 18, 216 + i * 7, BRIGHT));
  }
  if (G.overT > 1.5 && ((G.overT * 2) | 0) % 2 === 0) centerText('CLICK OR PRESS ENTER TO SERVE AGAIN', 240, 280, AMBER);
}

function render() {
  clear(BLACK);
  if (G.state === 'title') drawTitle();
  else if (G.state === 'play') drawPlay();
  else if (G.state === 'card') { drawPlay(); drawCard(); }
  else if (G.state === 'pick') drawPick(G);
  else if (G.state === 'over') drawOver();
  drawCursor();
  const sh = G.shake > 0 ? 2 : 0;
  present(ctx, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0, sh ? Math.round((Math.random() * 2 - 1) * sh) : 0, G.flash > 0);
}

// ---------- input ----------
function toInternal(e) {
  const r = canvas.getBoundingClientRect();
  return { x: Math.floor((e.clientX - r.left) * W / r.width), y: Math.floor((e.clientY - r.top) * H / r.height) };
}
const inBox = (x, y, b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

function fail(msg) {
  G.say('SAGE', msg); play('bad');
  const sel = G.sel;
  if (sel && sel.disp) U.floatText(G, sel.disp.x, sel.disp.y - 9, msg.length > 18 ? msg.split(':').pop().trim() : msg, AMBER);
}
function act(a) {
  const tr = G.selKind === 'track' ? G.sel : null;
  if (a === 'close') { G.sel = null; play('click'); return; }
  if (a === 'frecall') { if (G.selKind === 'fighter' && U.recallFighter(G, G.sel)) { play('radio'); G.sayL('recall'); } return; }
  if (!tr) { fail('SELECT A TRACK FIRST'); return; }
  if (a === 'fighter') { const r = U.launchFighter(G, tr); if (r) fail(r); }
  else if (a === 'missile') { const r = U.launchMissile(G, tr); if (r) fail(r); }
  else if (a === 'recall') { if (!U.recallOnTrack(G, tr)) fail('NO FIGHTER ON THAT TRACK'); }
}
function selectTrack(tr) { G.sel = tr; G.selKind = 'track'; U.interrogate(G, tr); play('select'); }

function clickPlay(x, y) {
  const m = G.ui.menu;
  if (m && inBox(x, y, m)) {
    for (const it of m.items) if (y >= it.y0 && y < it.y1) { if (it.en) act(it.act); else act(it.act); return; }
    return;
  }
  for (const b of G.ui.badges) if (inBox(x, y, b)) { repair(G, b.ev); return; }
  for (const b of G.ui.panelBtns) if (inBox(x, y, b)) { repair(G, b.ev); return; }
  if (x >= 300) return;
  G.fx.push({ kind: 'gun', x, y, t: 0, dur: 0.12 });
  const tr = S.hitTrack(G, x, y);
  const f = S.hitFighter(G, x, y);
  if (f && (!tr || Math.hypot(f.x - x, f.y - y) < Math.hypot(tr.disp.x - x, tr.disp.y - y))) {
    G.sel = f; G.selKind = 'fighter'; play('select'); return;
  }
  if (tr) {
    if (G.selKind === 'fighter' && G.sel) U.retargetFighter(G, G.sel, tr);
    selectTrack(tr); return;
  }
  G.sel = null;
}
function cycle(dir) {
  const vis = S.visibleTracks(G).sort((a, b) => a.num - b.num);
  if (!vis.length) return;
  const i = G.selKind === 'track' ? vis.indexOf(G.sel) : -1;
  selectTrack(vis[(i + dir + vis.length) % vis.length]);
}

canvas.addEventListener('mousemove', (e) => {
  const p = toInternal(e); G.ui.mouse = p;
  G.ui.hover = G.state === 'play' && p.x < 300 ? S.hitTrack(G, p.x, p.y) : null;
});
canvas.addEventListener('mouseleave', () => { G.ui.mouse = { x: -99, y: -99 }; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  const { x, y } = toInternal(e);
  if (e.button === 2) { if (G.state === 'play') G.sel = null; return; }
  if (G.state === 'title') { startRun(); return; }
  if (G.state === 'play') { if (!G.paused) clickPlay(x, y); return; }
  if (G.state === 'card') { if (G.card.t > 0.6) closeCard(); return; }
  if (G.state === 'pick') { const i = pickHit(G, x, y); if (i >= 0 && G.pick.t > 0.3) choose(i); return; }
  if (G.state === 'over' && G.overT > 1.5) startRun();
});
function startRun() { newGame('play'); play('title'); }
function choose(i) {
  const u = G.pick.cards[i];
  if (!u) return;
  apply(G, u.id); play('card');
  G.say('SAGE', `REQUISITION APPROVED: ${u.name}.`);
  G.say(u.memo[0], u.memo[1]);
  G.level++; G.levelT = 0; G.pick = null; G.state = 'play';
  G.say('SAGE', `LEVEL ${G.level}. THEY ARE SENDING MORE.`);
}

window.addEventListener('keydown', (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  if (k === 'tab') e.preventDefault();
  if (k === 'm') { const mu = toggleMute(); if (G.state === 'play') G.say('SAGE', mu ? 'SOUND OFF.' : 'SOUND ON.'); return; }
  if (G.state === 'title') { if (k === 'enter' || k === ' ') startRun(); return; }
  if (G.state === 'over') { if ((k === 'enter' || k === ' ') && G.overT > 1.5) startRun(); return; }
  if (G.state === 'card') { if (G.card.t > 0.6) closeCard(); return; }
  if (G.state === 'pick') { if (G.pick.t > 0.3 && ['1', '2', '3'].includes(k)) choose(+k - 1); return; }
  if (G.state !== 'play') return;
  if (k === 'p') { G.paused = !G.paused; play('click'); return; }
  if (G.paused) return;
  if (k === '1' || k === 'f') act('fighter');
  else if (k === '2' || k === 'b') act('missile');
  else if (k === 'r') act(G.selKind === 'fighter' ? 'frecall' : 'recall');
  else if (k === 'tab') cycle(e.shiftKey ? -1 : 1);
  else if (k === 'escape') { G.sel = null; }
  else if (k === 'x') repair(G);
});

// ---------- loop ----------
const DT = 1 / 60;
let last = performance.now(), acc = 0;
function frameLoop(now) {
  acc += Math.min(0.25, (now - last) / 1000); last = now;
  while (acc >= DT) { step(DT); acc -= DT; }
  render();
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

// Debug / verification hooks (console): SAGE.g(), SAGE.skip(), SAGE.event('core'), SAGE.spawn('fast'), SAGE.upg('nike')
window.SAGE = {
  g: () => G,
  skip: () => { G.levelT = LEVEL_LEN; },
  event: (type) => startEvent(G, type),
  spawn: (kind, o) => U.spawnTrack(G, kind, o),
  upg: (id) => apply(G, id),
  level: (n) => { G.level = n; },
  pool: POOL,
};
