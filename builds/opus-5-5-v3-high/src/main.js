// Entry point: fixed-timestep loop, scaling, input, and the state machine
// (title -> play <-> upgrade pick -> game over), plus the glue that turns world
// events into sound, juice, teletype lines and cards.

import { SCOPE, TUNE, TAU, bearingOf, dist, clamp } from './config.js';
import {
  W, H, BG, DIM, BRIGHT, AMBER, clear, rect, frame, arc, initDisplay, present, toInternal,
} from './render.js';
import { drawText, drawTextC, textWidth, drawLabel, pickLine, NEWSREEL, CAST } from './text.js';
import {
  createWorld, updateWorld, trackById, fighterById, orderFighter, orderMissile, recall, recallOn,
  retarget, interrogate, useHotline, emit, fighterSpec,
} from './units.js';
import { createDirector, updateDirector } from './director.js';
import { createMachine, updateMachine, sendCrew, kick, SYSTEMS, WARN_TIME } from './machine.js';
import {
  createScope, updateScope, drawScope, drawScopeOverlay, pickAt, cycleTargets, menuHit, addAlert,
  blipVisible, blipAge,
} from './scope.js';
import {
  createFx, updateFx, drawFx, drawCallouts, boom, nuke, ring, shake, callout, shakeOffset,
} from './fx.js';
import { createTeletype, say, updateTeletype, drawPanel } from './panel.js';
import { createPick, drawPick, cardAt, applyUpgrade, byId } from './upgrades.js';
import { drawTitle, drawCard, drawPause, buildReport, drawReport } from './screens.js';
import { unlockAudio, audioReady, sfx, setMuted, isMuted, titleTune, gameOverTune, levelTune } from './audio.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

const canvas = document.getElementById('screen');
initDisplay(canvas);

const app = {
  state: 'title',
  t: 0,
  g: null, // the running game
  pick: null,
  report: null,
  reportT: 0,
  mouse: null,
  titleWarm: false,
};

// ---------------------------------------------------------------- new game

function newGame() {
  const seed = params.has('seed') ? +params.get('seed') : (Date.now() & 0x7fffffff);
  const w = createWorld(seed);
  const g = {
    w,
    dir: createDirector(w),
    mach: createMachine(w),
    sc: createScope(),
    fx: createFx(),
    tt: createTeletype(),
    ui: { sel: null, mouse: null, levelClock: 0 },
    cards: [],
    paused: false,
    pendingCards: [], // [{delay, card}]
    seen: {}, // first-time flags for teaching cards
    klaxonFor: new Set(),
    phoneT: 70,
    banners: [], // clickable machine banners [{x,y,w,h,fault}]
    hintT: 0,
  };
  app.g = g;
  const [who, text] = pickLine('intro');
  g.cards.push({
    style: 'brief', who, t: 0,
    banner: 'ORDERS FROM AIR DEFENSE COMMAND',
    headline: 'WELCOME TO DIRECTION CENTER 9',
    body: text + ' CLICK A BLIP TO READ ITS TAG, THEN PICK A WEAPON RIGHT THERE. 2 FIRES A MISSILE, 1 SENDS A FIGHTER.',
    sub: 'FIGHTERS LOOK BEFORE THEY SHOOT. MISSILES DO NOT.',
  });
  say(g.tt, 'general', 'DIRECTION CENTER 9 IS ON THE AIR. GOOD LUCK, SON.');
  if (params.has('level')) {
    w.level = Math.max(1, +params.get('level'));
  }
  return g;
}

// ---------------------------------------------------------------- loop

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frameLoop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frameLoop);
}

function update(dt) {
  app.t += dt;
  if (app.state === 'play') updatePlay(app.g, dt);
  else if (app.state === 'pick') {
    app.pick.t += dt;
    if (app.pick.chosen >= 0) {
      app.pick.chosenT += dt;
      if (app.pick.chosenT > 0.45) finishPick();
    }
  } else if (app.state === 'over') app.reportT += dt;
}

function updatePlay(g, dt) {
  const w = g.w;
  // Cards and pause freeze the world.
  if (g.cards.length) { g.cards[0].t += dt; updateFx(g.fx, dt * 0.25); return; }
  if (g.paused) return;

  // Delayed cards (e.g. the newsreel waits for the shake to finish).
  for (const p of g.pendingCards) p.delay -= dt;
  const due = g.pendingCards.filter((p) => p.delay <= 0);
  if (due.length) {
    g.pendingCards = g.pendingCards.filter((p) => p.delay > 0);
    for (const p of due) g.cards.push(p.card);
    if (g.cards.length) return;
  }
  if (w.over) {
    updateFx(g.fx, dt); // let the last city's shake and bloom play out
    if (!g.pendingCards.length) gameOver();
    return;
  }

  g.ui.levelClock = g.dir.levelClock;
  if (updateDirector(g.dir, w, dt)) { levelBreak(); return; }
  updateMachine(g.mach, w, dt);
  updateWorld(w, dt);
  w.score += dt * 2; // survival
  updateScope(g.sc, w, dt);
  if (w.mods.observer) groundObservers(w);
  updateFx(g.fx, dt);
  if (updateTeletype(g.tt, dt) && Math.random() < 0.5) sfx.tick();

  handleEvents(g);
  cityAlerts(g);
  validateSelection(g);

  g.phoneT -= dt;
  if (g.phoneT <= 0) {
    g.phoneT = 55 + w.rng.range(0, 40);
    sfx.phone();
    const [who, text] = pickLine('phone');
    say(g.tt, who, text);
  }
}

// Ground Observer Corps: anything near a living city gets eyeballed for free.
function groundObservers(w) {
  for (const t of w.tracks) {
    if (!t.alive || t.visual || !t.painted) continue;
    for (const c of w.cities) {
      if (c.alive && dist(t.x, t.y, c.x, c.y) < 30) {
        if (t.kind === 'ghost') { t.alive = false; t.vanished = true; emit(w, 'ghostGone', { x: t.x, y: t.y, observer: true }); }
        else { t.visual = t.kind; w.stats.visualIds++; emit(w, 'visual', { id: t.id, kind: t.kind, x: t.x, y: t.y, observer: true }); }
        break;
      }
    }
  }
}

// Edge alerts and klaxons for threatened cities. The alert sits on the rim at the
// bearing the threat is coming from, so a raid from the south is as loud as one from the north.
function cityAlerts(g) {
  const w = g.w;
  for (const c of w.cities) {
    if (!c.alive || !c.threat) continue;
    const t = trackById(w, c.threat.track);
    if (!t || !t.painted) continue;
    const eta = Math.ceil(c.threat.eta);
    addAlert(g.sc, bearingOf(t.painted.x, t.painted.y), c.name + ' ' + eta, 'city', 0.6);
    if (eta <= 13 && !g.klaxonFor.has(t.id)) {
      g.klaxonFor.add(t.id);
      sfx.klaxon();
      if (!g.seen.klaxon) {
        g.seen.klaxon = true;
        const [who, text] = pickLine('cityThreat');
        say(g.tt, who, text, true);
      }
    }
  }
}

function validateSelection(g) {
  const sel = g.ui.sel;
  if (!sel) return;
  if (sel.type === 'track') {
    const t = trackById(g.w, sel.id);
    // Keep the selection through the moment before a repaint; drop it if the track
    // is gone or has not been painted for a while (blind sector).
    if (!t || blipAge(g.w, t) > 1.6) g.ui.sel = null;
  } else {
    const f = fighterById(g.w, sel.id);
    if (!f || f.state === 'ready' || f.state === 'rearm' || f.state === 'dead') g.ui.sel = null;
  }
}

// ---------------------------------------------------------------- events -> juice

function handleEvents(g) {
  const w = g.w;
  const evs = w.events;
  w.events = [];
  for (const e of evs) {
    switch (e.type) {
      case 'firstSeen': {
        if (e.kind === 'fast') {
          callout(g.fx, e.x, e.y, 'FAST/HIGH!', AMBER);
          if (!g.seen.fast) {
            g.seen.fast = true;
            g.cards.push({
              style: 'brief', who: 'general', t: 0, banner: 'FLASH TRAFFIC',
              headline: 'FAST HIGH-ALTITUDE BOMBER INBOUND',
              body: 'SEE THAT LITTLE CARET OVER THE BLIP, SON? OVER 55,000 FEET. THE F-102 CANNOT GET UP THERE AND I DO NOT WANT TO HEAR ABOUT IT. THAT IS A MISSILE JOB.',
              sub: 'READ THE TAG: KNOTS AND ALTITUDE. "!" MEANS TOO HIGH FOR A FIGHTER.',
            });
          } else {
            const [who, text] = pickLine('fastSpotted');
            say(g.tt, who, text);
          }
        } else if (e.kind === 'bomber' && !g.seen.bomber) {
          g.seen.bomber = true;
          const [who, text] = pickLine('bomberSpotted');
          say(g.tt, who, text);
        } else if (e.kind === 'geese' && !g.seen.geese) {
          g.seen.geese = true;
          say(g.tt, 'tech', 'UH, SLOW TRACK, LOW AND WOBBLY. COULD BE GEESE. COULD BE A VERY SLOW COMMUNIST. A PILOT COULD CHECK.');
        }
        break;
      }
      case 'raid':
        if (!g.seen.raid) {
          g.seen.raid = true;
          g.pendingCards.push({
            delay: 1.2,
            card: {
              style: 'brief', who: 'general', t: 0, banner: 'FLASH TRAFFIC', headline: 'A RAID! SEVERAL BOMBERS, ONE CITY!',
              body: 'THEY ARE FLYING TOGETHER FOR COMPANY. SPREAD YOUR FIRE: MISSILES FOR THE LEADERS, FIGHTERS FOR THE STRAGGLERS. A BIGGER WARHEAD WOULD HELP. I AM JUST SAYING.',
            },
          });
        } else {
          const [who, text] = pickLine('raidSpotted');
          say(g.tt, who, text);
        }
        break;
      case 'iff':
        if (g.ui.sel && g.ui.sel.type === 'track' && g.ui.sel.id === e.id) sfx.iff();
        break;
      case 'launchF':
        sfx.launchF();
        callout(g.fx, e.x, e.y, 'SCRAMBLE', AMBER, 1.2);
        if (Math.random() < 0.35) { const [who, text] = pickLine('fighterLaunch'); say(g.tt, who, text); }
        break;
      case 'launchM':
        if (e.type === 'launchM' && w.missileType === 'nike') sfx.launchNike(); else sfx.launchM();
        if (Math.random() < 0.3) { const [who, text] = pickLine('missileLaunch'); say(g.tt, who, text); }
        break;
      case 'kill':
        boom(g.fx, e.x, e.y, e.kind === 'fast');
        sfx.boom();
        callout(g.fx, e.x, e.y, (e.by === 'fighter' ? 'SPLASH ' : 'KILL ') + (e.kind === 'fast' ? '+300' : '+100'), AMBER);
        if (Math.random() < 0.3) { const [who, text] = pickLine('kill'); say(g.tt, who, text); }
        break;
      case 'airlinerDown': {
        boom(g.fx, e.x, e.y);
        sfx.boom();
        sfx.scandal();
        shake(g.fx, 0.3, 2);
        callout(g.fx, e.x, e.y, 'AIRLINER! -1500', AMBER, 2.4);
        const [who, text] = pickLine('airlinerDown');
        g.cards.push({
          style: 'scandal', who, t: 0, banner: 'SCANDAL  *  SCANDAL  *  SCANDAL',
          headline: (e.carrier || 'AIRLINER') + ' FLIGHT ' + (100 + (e.num % 800)) + ' DOWNED BY OWN ' + (e.by === 'nuke' ? 'NUCLEAR MISSILE' : 'MISSILE'),
          body: text,
          sub: '-1500 POINTS.  SETTLEMENT: $25,000,000.',
        });
        break;
      }
      case 'geeseDown': {
        boom(g.fx, e.x, e.y);
        sfx.boom();
        callout(g.fx, e.x, e.y, 'THAT WAS GEESE', AMBER, 2.2);
        const [who, text] = pickLine('geeseDown');
        say(g.tt, who, text);
        break;
      }
      case 'ghostShot': {
        ring(g.fx, e.x, e.y, DIM, 12);
        sfx.ghostGone();
        callout(g.fx, e.x, e.y, 'IT WAS A GHOST', AMBER, 2.2);
        const [who, text] = pickLine('ghostShot');
        say(g.tt, who, text);
        break;
      }
      case 'visual': {
        sfx.visual();
        ring(g.fx, e.x, e.y, AMBER, 9);
        const label = { bomber: 'VIS: BOMBER', fast: 'VIS: B-HI FAST', airliner: 'VIS: AIRLINER', geese: 'VIS: GEESE' }[e.kind];
        if (label) callout(g.fx, e.x, e.y, (e.observer ? 'GOC ' : '') + label, AMBER);
        const key = { bomber: 'visualBomber', airliner: 'visualAirliner', geese: 'visualGeese' }[e.kind];
        if (key && !e.observer) { const [who, text] = pickLine(key); say(g.tt, who, text); }
        break;
      }
      case 'ghostGone': {
        ring(g.fx, e.x, e.y, DIM, 12);
        sfx.ghostGone();
        callout(g.fx, e.x, e.y, 'NO CONTACT: GHOST', AMBER);
        if (!e.observer) { const [who, text] = pickLine('visualGhost'); say(g.tt, who, text); }
        break;
      }
      case 'cantClimb': {
        sfx.cantClimb();
        callout(g.fx, e.x, e.y, 'CAN\'T CLIMB!', AMBER, 2.4);
        const [who, text] = pickLine('cantClimb');
        say(g.tt, who, text);
        break;
      }
      case 'recall':
        sfx.recall();
        callout(g.fx, e.x, e.y, 'RTB', AMBER, 1.2);
        if (Math.random() < 0.4) { const [who, text] = pickLine('recall'); say(g.tt, who, text); }
        break;
      case 'retarget':
        sfx.recall();
        callout(g.fx, e.x, e.y, 'DIVERTED', AMBER, 1.2);
        if (Math.random() < 0.4) { const [who, text] = pickLine('retarget'); say(g.tt, who, text); }
        break;
      case 'noFighters':
        sfx.denied();
        selCallout(g, 'NO FIGHTERS');
        break;
      case 'missileEmpty': {
        sfx.denied();
        selCallout(g, 'NO MISSILES');
        if (!g.seen.empty) { g.seen.empty = true; const [who, text] = pickLine('missileEmpty'); say(g.tt, who, text); }
        break;
      }
      case 'outOfRange':
        sfx.denied();
        selCallout(g, 'OUT OF RANGE');
        break;
      case 'miss':
        sfx.miss();
        callout(g.fx, e.x, e.y, 'MISSED', DIM);
        break;
      case 'nuke': {
        nuke(g.fx, e.x, e.y, e.r);
        sfx.nuke();
        if (e.bombers >= 2) callout(g.fx, e.x, e.y - 10, 'RAID BUSTED x' + e.bombers, AMBER, 2.4);
        const [who, text] = pickLine('nuke');
        say(g.tt, who, text);
        break;
      }
      case 'fighterLost':
        callout(g.fx, e.x, e.y, 'OWN FIGHTER LOST', AMBER, 2.4);
        say(g.tt, 'general', 'WE JUST VAPORIZED OUR OWN PILOT. I WILL NAME A HANGAR AFTER HIM. A SMALL ONE.');
        break;
      case 'cityLost': {
        shake(g.fx, 0.7, 4);
        boom(g.fx, e.x, e.y, true);
        sfx.cityLost();
        const [who, text] = NEWSREEL[(w.citiesLost - 1 + w.rng.int(0, 4)) % NEWSREEL.length];
        g.pendingCards.push({
          delay: 0.8,
          card: {
            style: 'newsreel', who, t: 0, banner: 'SAGE NEWSREEL  *  EXTRA EDITION',
            headline: e.name + ' LOST!', body: text,
            sub: 'CITIES LOST: ' + w.citiesLost + ' OF ' + TUNE.citiesToLose + (w.over ? '.  YOUR SHIFT IS OVER.' : '.'),
          },
        });
        const [who2, text2] = pickLine('cityHit');
        say(g.tt, who2, text2, true);
        break;
      }
      case 'citySaved':
        shake(g.fx, 0.35, 2);
        boom(g.fx, e.x, e.y);
        sfx.hit();
        callout(g.fx, e.x, e.y, 'DUCKED AND COVERED!', AMBER, 2.4);
        say(g.tt, 'senator', e.name + ' TOOK A HIT BUT EVERYONE WAS UNDER A DESK. THE DESKS ARE A TOTAL LOSS.', true);
        break;
      case 'machineWarn': {
        const s = e.sys;
        if (s === 'tube') sfx.tubeWarn(); else if (s === 'core') sfx.coreWarn(); else sfx.modemWarn();
        const [who, text] = pickLine(s + 'Warn');
        say(g.tt, who, text, true);
        break;
      }
      case 'machineHit': {
        sfx.hit();
        const [who, text] = pickLine(e.sys + 'Hit');
        say(g.tt, who, text);
        if (e.first) g.cards.push(faultCard(e.sys, w));
        break;
      }
      case 'machineFixed': {
        sfx.fixed();
        const [who, text] = pickLine('fixed');
        say(g.tt, who, text);
        break;
      }
      case 'machineEnd':
        say(g.tt, 'tech', SYSTEMS[e.sys].long + ' CAME BACK BY ITSELF. I WOULD LIKE TO TAKE CREDIT ANYWAY.');
        break;
      case 'busy':
        sfx.busy();
        say(g.tt, 'tech', 'BUSY SIGNAL. SOMEBODY IS ON THE LINE TALKING ABOUT A CASSEROLE. REDIALING.');
        break;
      case 'crewSent':
        sfx.crew();
        break;
      case 'kick': {
        shake(g.fx, 0.2, 1);
        if (e.good) sfx.kickGood(); else sfx.kickBad();
        const [who, text] = pickLine(e.good ? 'kickGood' : 'kickBad');
        say(g.tt, who, text);
        break;
      }
      case 'restock': sfx.restock(); break;
      case 'rearmed': sfx.rearmed(); break;
      case 'hotline':
        sfx.hotline();
        callout(g.fx, SCOPE.cx, SCOPE.cy - 40, 'HOTLINE: BOMBERS TURNING BACK', AMBER, 3);
        say(g.tt, 'general', 'THE PREMIER SAYS IT IS ALL A MISUNDERSTANDING. HE SAYS THAT EVERY TIME. YOU HAVE ABOUT SIX SECONDS.', true);
        break;
      default: break;
    }
  }
}

function selCallout(g, text) {
  const sel = g.ui.sel;
  let x = SCOPE.cx;
  let y = SCOPE.cy;
  if (sel && sel.type === 'track') {
    const t = trackById(g.w, sel.id);
    if (t && t.painted) { x = t.painted.x; y = t.painted.y; }
  }
  callout(g.fx, x, y, text, AMBER, 1.4);
}

function faultCard(sys, w) {
  const body = {
    tube: 'A VACUUM TUBE IS GOING. THE SWEEP SLOWS DOWN AND THE SCOPE GETS SNOWY' + (w.level >= 3 ? ', AND BLIPS JUMP AROUND' : '') + '. PRESS X AND I WILL GO SWAP IT. IT TAKES A FEW SECONDS. OR PRESS K AND KICK THE CABINET. PLEASE DO NOT KICK THE CABINET.',
    core: 'THE CORE MEMORY HAS PARITY ERRORS. EITHER IFF STARTS LYING, OR THE SCOPE SHOWS GHOST TRACKS THAT ARE NOT THERE. A PILOT\'S EYES DO NOT LIE: SEND A FIGHTER TO LOOK. PRESS X TO SEND ME.',
    modem: 'WE LOST THE MODEM LINK TO FOUR RADAR SITES. THE HATCHED WEDGE IS BLIND. ANYTHING IN THERE IS STILL REAL, WE JUST CANNOT SEE IT. PRESS X AND I WILL REDIAL.',
  }[sys];
  return {
    style: 'brief', who: 'tech', t: 0, banner: 'MAINTENANCE BULLETIN',
    headline: SYSTEMS[sys].long + ' FAULT',
    body,
    sub: 'X: SEND A CREW.  K: KICK THE CABINET (40% IT WORKS).',
  };
}

// ---------------------------------------------------------------- level breaks and game over

function levelBreak() {
  const g = app.g;
  g.ui.sel = null;
  app.pick = createPick(g.w.rng, g.w, g.w.level);
  if (!app.pick.offer.length) { finishPickWith(null); return; }
  app.state = 'pick';
  sfx.cardTrace();
  sfx.phone();
}

function choose(i) {
  const p = app.pick;
  if (!p || p.chosen >= 0 || i < 0 || i >= p.offer.length) return;
  p.chosen = i;
  p.chosenT = 0;
  sfx.pick();
}

function finishPick() {
  const p = app.pick;
  finishPickWith(p.offer[p.chosen]);
}

function finishPickWith(u) {
  const g = app.g;
  const w = g.w;
  if (u) {
    applyUpgrade(w, u.id);
    const [who, text] = u.memo;
    say(g.tt, who, u.name + ' APPROVED. ' + text);
  }
  w.level++;
  if (w.mods.hotlineOwned) w.mods.hotline = 1;
  const [who, text] = pickLine('levelUp');
  say(g.tt, who, text);
  levelTune();
  app.state = 'play';
  app.pick = null;
}

function gameOver() {
  const g = app.g;
  app.report = buildReport(g.w, g.w.level);
  app.reportT = 0;
  app.state = 'over';
  gameOverTune();
}

// ---------------------------------------------------------------- actions

function selectedTrack(g) {
  const s = g.ui.sel;
  return s && s.type === 'track' ? trackById(g.w, s.id) : null;
}

function doAction(g, action) {
  const w = g.w;
  const t = selectedTrack(g);
  switch (action) {
    case 'fighter':
      if (t) orderFighter(w, t); else sfx.denied();
      break;
    case 'missile':
      if (t) orderMissile(w, t); else sfx.denied();
      break;
    case 'recall':
      if (g.ui.sel && g.ui.sel.type === 'fighter') {
        if (!recall(w, fighterById(w, g.ui.sel.id))) sfx.denied();
      } else if (t) {
        if (!recallOn(w, t)) sfx.denied();
      } else sfx.denied();
      break;
    case 'close':
      g.ui.sel = null;
      sfx.menu();
      break;
    default: break;
  }
}

function selectTrack(g, id) {
  const t = trackById(g.w, id);
  if (!t) return;
  g.ui.sel = { type: 'track', id };
  interrogate(g.w, t); // ask again: answers within 0.22 s
  sfx.select();
}

function cycle(g, dir) {
  const list = cycleTargets(g.w);
  if (!list.length) { g.ui.sel = null; return; }
  const cur = g.ui.sel && g.ui.sel.type === 'track' ? list.findIndex((t) => t.id === g.ui.sel.id) : -1;
  const next = cur < 0 ? (dir > 0 ? 0 : list.length - 1) : (cur + dir + list.length) % list.length;
  selectTrack(g, list[next].id);
}

function crew(g, fault = null) {
  const r = sendCrew(g.mach, g.w, fault);
  if (r === 'ok') say(g.tt, 'tech', 'ON MY WAY. WITH A FLASHLIGHT AND A PRAYER.');
  else if (r === 'busy') { sfx.denied(); say(g.tt, 'tech', 'EVERYBODY IS ALREADY ELBOW-DEEP IN SOMETHING.'); }
  else sfx.denied();
}

// ---------------------------------------------------------------- input

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousemove', (e) => {
  app.mouse = toInternal(e.clientX, e.clientY);
  if (app.g) app.g.ui.mouse = app.mouse;
  if (app.state === 'pick' && app.pick) app.pick.hover = cardAt(app.mouse[0], app.mouse[1]);
});
canvas.addEventListener('mouseleave', () => { app.mouse = null; if (app.g) app.g.ui.mouse = null; });

canvas.addEventListener('mousedown', (e) => {
  const [x, y] = toInternal(e.clientX, e.clientY);
  app.mouse = [x, y];
  const wasReady = audioReady();
  unlockAudio();
  if (app.state === 'title') {
    if (!wasReady || !app.titleWarm) { app.titleWarm = true; titleTune(); if (!wasReady) return; }
    startGame();
    return;
  }
  if (app.state === 'pick') { choose(cardAt(x, y)); return; }
  if (app.state === 'over') { if (app.reportT > 2.5) startGame(); return; }
  const g = app.g;
  if (!g) return;
  g.ui.mouse = [x, y];
  if (g.cards.length) { dismissCard(g); return; }
  if (g.paused) return;
  if (e.button === 2) { g.ui.sel = null; return; }

  // Pop-up menu first: it sits on top of everything.
  const hit = menuHit(g.sc, x, y);
  if (hit && hit !== 'box') { sfx.menu(); doAction(g, hit); return; }
  if (hit === 'box') return;

  // Machine banners on the scope are clickable: send a crew to that fault.
  for (const b of g.banners) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) { crew(g, b.fault); return; }
  }

  g.sc.flashes.push({ x, y, t: 0 });
  const p = pickAt(g.w, x, y);
  if (p && p.type === 'track' && g.ui.sel && g.ui.sel.type === 'fighter') {
    // Fighter selected, then a track clicked: divert it.
    const f = fighterById(g.w, g.ui.sel.id);
    const t = trackById(g.w, p.id);
    if (f && t) { retarget(g.w, f, t); selectTrack(g, t.id); }
    return;
  }
  if (p && p.type === 'track') { selectTrack(g, p.id); return; }
  if (p && p.type === 'fighter') { g.ui.sel = p; sfx.select(); return; }
  g.ui.sel = null;
});

function dismissCard(g) {
  if (g.cards.length && g.cards[0].t > 0.6) { g.cards.shift(); sfx.menu(); }
}

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'tab' || k === ' ') e.preventDefault();
  if (k === 'm') { unlockAudio(); setMuted(!isMuted()); return; }
  if (app.state === 'title') {
    if (k === 'enter' || k === ' ') {
      const wasReady = audioReady();
      unlockAudio();
      if (!wasReady) { app.titleWarm = true; titleTune(); return; }
      startGame();
    }
    return;
  }
  if (app.state === 'pick') {
    if (k === '1' || k === '2' || k === '3') choose(+k - 1);
    return;
  }
  if (app.state === 'over') {
    if ((k === 'enter' || k === ' ') && app.reportT > 2.5) startGame();
    return;
  }
  const g = app.g;
  if (!g) return;
  unlockAudio();
  if (g.cards.length) {
    if (k === 'enter' || k === ' ' || k === 'escape') dismissCard(g);
    return;
  }
  if (k === 'p') { g.paused = !g.paused; sfx.pause(); return; }
  if (g.paused) return;
  switch (k) {
    case '1': case 'f': doAction(g, 'fighter'); break;
    case '2': case 'b': doAction(g, 'missile'); break;
    case 'r': doAction(g, 'recall'); break;
    case 'tab': cycle(g, e.shiftKey ? -1 : 1); break;
    case 'escape': g.ui.sel = null; break;
    case 'x': crew(g); break;
    case 'k': {
      const r = kick(g.mach, g.w);
      if (r === 'none') sfx.denied();
      break;
    }
    case 'h':
      if (!useHotline(g.w)) sfx.denied();
      break;
    default: break;
  }
});

function startGame() {
  newGame();
  app.state = 'play';
}

// ---------------------------------------------------------------- draw

function draw() {
  let shakeX = 0;
  let shakeY = 0;
  if (app.state === 'title') drawTitle(app.t, audioReady());
  else if (app.state === 'pick') drawPick(app.pick, app.g.w, app.t);
  else if (app.state === 'over') drawReport(app.report, app.t, app.reportT);
  else if (app.state === 'play') {
    const g = app.g;
    drawPlay(g);
    [shakeX, shakeY] = shakeOffset(g.fx);
  }
  present(shakeX, shakeY);
}

function drawPlay(g) {
  const w = g.w;
  const now = w.time;
  clear(BG);
  g.ui.bannerRows = g.mach.faults.length;
  drawScope(g.sc, w, g.ui);
  drawFx(g.fx);
  drawCallouts(g.fx);
  drawMachineOverlay(g, now);
  drawHint(g);
  drawScopeOverlay(g.sc, w, g.ui);
  drawPanel(w, g.mach, g.tt, g.ui, app.t);
  if (g.cards.length) drawCard(g.cards[0], app.t);
  else if (g.paused) drawPause(isMuted());
}

// Machine warnings live on the scope: a dashed amber ring chasing round the rim while a
// fault is warning, and a banner per fault at the top of the glass (click it to send a crew).
function drawMachineOverlay(g, now) {
  const m = g.mach;
  g.banners = [];
  const warn = m.faults.some((f) => f.phase === 'warn');
  if (warn) {
    const off = now * 2.5;
    arc(SCOPE.cx, SCOPE.cy, SCOPE.r - 1, AMBER, off, off + TAU, 4);
  }
  let y = 14;
  for (const f of m.faults) {
    const sys = SYSTEMS[f.sys];
    let text;
    if (f.phase === 'warn') {
      text = '! ' + { tube: 'TUBE FLICKERING', core: 'PARITY ALARM', modem: 'MODEM SQUEAL' }[f.sys] + ' ' + Math.ceil(WARN_TIME - f.t);
    } else {
      const eff = { tube: 'SLOW SWEEP', core: 'CORE CORRUPT', modem: 'SECTOR BLIND' }[f.sys];
      text = sys.name + ': ' + eff + ' ' + Math.max(0, Math.ceil(f.dur - f.t)) + 'S';
    }
    const action = f.crew != null ? ' CREW ' + Math.round((100 * f.crew) / f.repairTime) + '%' : '  X: FIX';
    const full = text + action;
    const tw = textWidth(full);
    const x = Math.round(SCOPE.cx - tw / 2);
    const blinkOff = f.phase === 'warn' && (Math.floor(now * 4) & 1);
    rect(x - 2, y - 2, tw + 4, 9, BG);
    frame(x - 3, y - 3, tw + 6, 11, f.phase === 'warn' ? AMBER : DIM);
    drawText(full, x, y, blinkOff ? DIM : AMBER);
    g.banners.push({ x: x - 3, y: y - 3, w: tw + 6, h: 11, fault: f });
    y += 12;
  }
}

// A gentle coaching line in level 1, inside the bottom of the scope.
function drawHint(g) {
  const w = g.w;
  if (w.level > 1 && w.stats.launchesF + w.stats.launchesM > 3) return;
  if (w.stats.launchesF + w.stats.launchesM > 4) return;
  let text = null;
  if (!g.ui.sel && w.tracks.some((t) => blipVisible(w, t))) text = 'CLICK A BLIP OR PRESS TAB';
  else if (g.ui.sel) text = '1: FIGHTER (LOOKS FIRST)   2: MISSILE';
  if (text) drawTextC(text, SCOPE.cx, SCOPE.cy + SCOPE.r - 26, DIM);
}

// ---------------------------------------------------------------- debug hooks

if (DEBUG) {
  window.__sage = {
    app,
    start: () => { unlockAudio(); startGame(); app.g.cards = []; return app.g; },
    step: (sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) update(STEP); },
    select: (id) => selectTrack(app.g, id),
    action: (a) => doAction(app.g, a),
    levelBreak,
    choose,
    gameOver,
  };
}

requestAnimationFrame(frameLoop);
