// Entry point: fixed-timestep loop, input, screen flow, and the glue that turns
// simulation events into sound, callouts, teletype chatter and cards.
// Plan: plans/plan-v9-gun-camera.md (see ../BUILD_NOTES.md).

import { W, H, AMBER, RED, CYAN, PINK, WHITE, MID, createPresenter } from './render.js';
import {
  SCOPE, computeThreats, select, selectedTrack, selectedFighter, trackById, fighterOn, jetsOn,
  missilesOn, launchFighter, launchMissile, recallFighter, sendFighter, canRedirect, fighterOption,
  missileOption, shownPos, isVisible, belief, isAlien, jetName, missileName,
  inShortRange, spawnTrack, nuclearBlast, loadBig, tubesDead,
} from './units.js';
import { SIDE } from './side.js';
import { chooseSide, SIDES } from './sides/index.js';
import { spawnUfo, ufoTrack } from './ufo.js';
import { newGame, stepGame, startNight } from './sim.js';
import { useCoffee, usePing, fireBig, BIG } from './arsenal.js';
import { fixGag, startGag } from './gags.js';
import { answerCall, applyFx, startCall } from './phone.js';
import { spawnBoss } from './bosses.js';
import { spawnAttackers, spawnSpy, spawnAirliner } from './campaign.js';
import { BOSSES, CALLS, DECISIONS, MISSED, CITY_PUNCHLINES, PAMPHLET_LINES, LINES, pickLine } from './story.js';
import { offerUpgrades, applyUpgrade, drawPickScreen, cardRects } from './upgrades.js';
import { drawScope, drawCursor, hitTest, nextTrack } from './scope.js';
import { drawPanel, panelHit, createTeletype } from './panel.js';
import {
  drawTitle, titleButtons, drawNight, drawCard, drawDecision, decisionButtons, drawPause,
  pauseButtons, drawReport, buildReport, rectAt, drawSides, sideButtons, defectButton,
} from './screens.js';
import {
  createFx, boom, nukeBloom, ring, afterimage, flash, shake, combo, callout, updateFx, shakeOffset,
} from './fx.js';
import * as audio from './audio.js';
import { createDirector } from './film/director.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('screen');
const present = createPresenter(canvas);

const ARM_SECONDS = 4;

// The gun cameras: what gets replayed on the console, and what takes the screen.
// The player's choice outlasts a reload. Storage can be refused; films stay on.
const FILMS_KEY = 'sage.guncamera';
const filmsSaved = () => {
  try { return localStorage.getItem(FILMS_KEY) !== 'off'; } catch { return true; }
};
const films = createDirector({
  on: filmsSaved(),
  side: () => SIDE.id,
  bossName: (id) => BOSSES[id].name,
  sound: (name) => audio.play(name),
});
// The console screen is where the teletype and the telephone are. They win.
const filmsBlocked = () => {
  const g = app.g;
  return !g || !!g.call || tubesDead(g) || !!(g.gag && g.gag.type === 'abduct' && g.gag.item === 'news');
};

function toggleFilms() {
  const on = films.toggle();
  try { localStorage.setItem(FILMS_KEY, on ? 'on' : 'off'); } catch { /* this visit only */ }
  note(on ? 'GUN CAMERA FILMS: ON' : 'GUN CAMERA FILMS: OFF');
  audio.play('click');
}

// ---------------------------------------------------------------- state

const app = {
  screen: 'sides',      // sides | title | night | play | decision | pick | end
  age: 0,               // seconds on the current screen
  g: null,
  fx: createFx(),
  tele: createTeletype(),
  now: 0,
  mouse: { x: -99, y: -99 },
  hover: null,
};

// Everything that belongs to one week and nothing else.
function freshRun() {
  return {
    paused: false,
    confirmQuit: false,
    card: null,
    pending: [],          // cards waiting for their moment: {card, delay}
    pick: null,
    report: null,
    threats: [],
    critical: new Set(),
    klaxonAt: 0,
    ringAt: 0,
    chatterAt: 0,
    sloganAt: 0,          // the Party speaks at regular intervals
    sloganN: Math.floor(Math.random() * 100),
    seen: new Set(),
    note: null,           // short hint line: {text, until}
    banner: null,         // big line at the top of the scope: {text, color, until}
    armedUntil: 0,
    pingAt: 0,
    smackAge: 9,
    scoreBump: 0,
    choices: [],
    nightNotes: [],
    clearT: 0,
    overT: 0,
    mimicAt: 0,
    mimicUntil: 0,
    humAt: 0,             // the visitor's theremin
    tubesSaid: false,
  };
}
Object.assign(app, freshRun());

const once = (key) => (app.seen.has(key) ? false : (app.seen.add(key), true));
const note = (text, seconds = 3.5) => { app.note = { text, until: app.now + seconds }; };
const banner = (text, color = AMBER, seconds = 3) => { app.banner = { text, color, until: app.now + seconds }; };

function say(key, vars) {
  const l = pickLine(key, Math.random, vars);
  if (l) app.tele.say(l.who, l.text);
}

// Idle chatter is rationed so important lines stay readable.
function chatter(key, chance = 0.6, vars) {
  if (app.now < app.chatterAt || Math.random() > chance) return;
  app.chatterAt = app.now + 6;
  say(key, vars);
}

const queueCard = (card, delay = 0) => app.pending.push({ card, delay });

function goto(screen) {
  app.screen = screen;
  app.age = 0;
  app.hover = null;
  if (screen !== 'play') films.clear();
}

// ---------------------------------------------------------------- flow

// Pick a country. Everything it needs to know follows from SIDE.
function pickSide(id) {
  chooseSide(id);
  document.title = SIDE.page;
  Object.assign(app, freshRun());
  app.tele.reset();
  goto('title');
  if (audio.audioState() === 'running') audio.play(SIDE.sounds.title, 5);
}

function toSides() {
  app.g = null;
  Object.assign(app, freshRun());
  app.fx = createFx();
  document.title = 'One Bad Week: Both Sides';
  goto('sides');
}

function newRun(diffIndex) {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() % 2147483647);
  Object.assign(app, freshRun());
  app.g = newGame(seed, diffIndex);
  app.g.events.length = 0;
  app.fx = createFx();
  app.tele.reset();
  for (const [who, text] of SIDE.text.intro) app.tele.say(who, text);
  goto('night');
  audio.play('card');
}

function beginShift() {
  goto('play');
  app.clearT = 0;
  app.mimicAt = app.now + 30;
  app.sloganAt = app.now + 18;
  if (app.g.night >= 4 && app.g.provoked) {
    app.fx.tear = 1.8;
    audio.play('glitch');
  }
  drainEvents();
}

function startDecision() {
  app.g.selected = null;
  app.card = null;
  app.pending = [];
  goto('decision');
  audio.play('phone');
}

function decide(i) {
  if (app.screen !== 'decision' || app.age < 0.6) return;
  const g = app.g;
  const option = DECISIONS[g.night - 1].options[i];
  if (!option) return;
  applyFx(g, option.fx);
  g.events.length = 0;
  app.choices.push(option.label);
  audio.play('answer');
  const cards = offerUpgrades(g, g.night);
  if (cards.length) {
    app.pick = { cards, age: 0 };
    goto('pick');
  } else nextNight();
}

function choose(i) {
  const u = app.pick && app.pick.cards[i];
  if (!u || app.age < 0.6) return;
  applyUpgrade(app.g, u.id);
  app.tele.say(u.who, u.memo);
  audio.play('upgrade');
  app.pick = null;
  nextNight();
}

function nextNight() {
  const g = app.g;
  startNight(g, g.night + 1);
  app.nightNotes = [];
  for (const ev of g.events) {
    if (ev.type === 'rebuilt') {
      app.nightNotes.push(SIDE.text.rebuilt.replace('{CITY}', ev.city.name));
      say('rebuilt', { CITY: ev.city.name });
    }
  }
  g.events.length = 0;
  app.fx = createFx();
  app.threats = [];
  app.critical = new Set();
  app.armedUntil = 0;
  app.banner = null;
  app.note = null;
  goto('night');
}

function endRun() {
  app.report = buildReport(app.g, app.choices);
  goto('end');
  audio.play(app.g.won ? 'winTune' : 'overTune');
}

function toTitle() {
  app.g = null;
  Object.assign(app, freshRun());
  app.fx = createFx();
  goto('title');
}

// ---------------------------------------------------------------- events

const denyText = (ev) => SIDE.text.deny[ev.reason] || SIDE.text.deny.NO;

const gagSound = (type) => ({ tube: 'crackle', moth: 'buzz', roll: 'rollWarn', abduct: 'yoink' }[type] || SIDE.sounds.sitter);

// One pop-up the first time something new turns up.
function lesson(key, who, banner, headline, body, delay = 1.2) {
  if (!once(key)) return;
  queueCard({ style: 'memo', who, banner, headline, body, auto: 11 }, delay);
}

function handle(ev) {
  films.event(ev, filmsBlocked());
  const g = app.g;
  const fx = app.fx;
  const text = SIDE.text;
  switch (ev.type) {
    case 'spawn':
      if (!['ghost', 'drone', 'ufo'].includes(ev.track.kind)) audio.play('tick', 0.2);
      break;

    case 'iff': {
      const sel = selectedTrack(g);
      if (sel && sel.id === ev.track.id) {
        const r = ev.track.iff;
        audio.play(r === 'FRIEND' ? 'iffFriend' : r === 'NO REPLY' ? 'iffNo' : 'iffGarble');
      }
      break;
    }

    case 'launchFighter': {
      const long = ev.fighter.type === 'longjet';
      audio.play(long ? 'launch25' : 'launchF');
      const b = ev.retask ? ev.fighter : g.bases[ev.fighter.base];
      callout(fx, b.x, b.y, ev.fighter.callsign + (ev.retask ? ' TURNING' : ' SCRAMBLE'), AMBER, 1, 1.2);
      chatter(long ? 'long' : 'fighter', 0.4);
      break;
    }

    case 'retarget':
      audio.play('launchF');
      callout(fx, ev.fighter.x, ev.fighter.y, 'NEW TARGET ' + ev.track.num);
      break;

    case 'launchMissile':
      audio.play(ev.herc ? 'launchHerc' : 'launchM');
      boom(fx, ev.site.x, ev.site.y, 7);
      if (ev.herc) callout(fx, ev.site.x, ev.site.y, text.away, AMBER, 2, 1.4);
      chatter('rocket', 0.3);
      break;

    case 'deny': {
      audio.play('deny');
      const why = denyText(ev);
      if (ev.track) {
        const p = shownPos(ev.track);
        callout(fx, p.x, p.y + 28, why);
      } else banner(why, AMBER, 2);
      if (ev.reason === 'EMPTY') chatter('noMissiles', 1);
      break;
    }

    case 'recall':
      audio.play('recall');
      callout(fx, ev.fighter.x, ev.fighter.y, 'RECALLED');
      break;

    case 'targetGone':
      callout(fx, ev.fighter.x, ev.fighter.y, 'HOME', MID, 1, 1);
      break;

    case 'bingo':
      audio.play('recall');
      callout(fx, ev.fighter.x, ev.fighter.y, 'TOO FAR! TURNING BACK', AMBER, 1, 2.4);
      note(text.bingo, 4);
      break;

    case 'recovered':
      callout(fx, ev.x, ev.y, text.recovered, MID, 1, 1.2);
      break;

    case 'visual': {
      audio.play('visual');
      const v = ev.track.vis;
      const p = ev.fighter;
      if (ev.track.kind === 'ufo') {
        callout(fx, p.x, p.y, text.pilot.ufo, PINK, 1, 2.6);
        say('ufoJet');
      } else if (v === 'BOMBER') callout(fx, p.x, p.y, text.pilot.bomber, RED, 1, 1.3);
      else if (v === 'SPY') callout(fx, p.x, p.y, text.pilot.spy, RED, 1, 1.5);
      else if (v === 'SAUCER') callout(fx, p.x, p.y, text.pilot.saucer, PINK, 1, 1.5);
      else if (v === 'AIRLINER') {
        callout(fx, p.x, p.y, text.pilot.airliner, CYAN, 1, 2.6);
        say('visualFriend');
      } else if (v === 'GOOSE') callout(fx, p.x, p.y, text.pilot.goose, CYAN, 1, 2.4);
      else {
        callout(fx, p.x, p.y, 'PILOT: NOTHING THERE', AMBER, 1, 2.4);
        say('visualGhost');
      }
      break;
    }

    case 'observed':
      audio.play('tick', 0.3);
      break;

    case 'straining':
      callout(fx, ev.fighter.x, ev.fighter.y, 'CLIMBING... CLIMBING...', AMBER, 1, 2);
      break;

    case 'cantClimb':
      audio.play('cantClimb');
      callout(fx, ev.fighter.x, ev.fighter.y, 'HE IS WAY UP THERE!', AMBER, 2, 1.5);
      callout(fx, ev.fighter.x, ev.fighter.y + 30, text.sendLong, AMBER, 1, 3);
      say('cantClimb');
      break;

    case 'kill': {
      const t = ev.track;
      app.scoreBump = 0.1;
      if (ev.chain > 0) {
        audio.play('chain', 0.04, ev.chain);
        boom(fx, ev.x, ev.y, 18, AMBER);
        shake(fx, 0.15, 1 + Math.min(3, ev.chain * 0.7));
      } else {
        boom(fx, ev.x, ev.y, t.kind === 'boss' ? 34 : 14, isAlien(t) ? PINK : AMBER);
        if (ev.by !== 'nuke' && ev.by !== 'doom') audio.play('boom', 0.08);
      }
      if (ev.combo >= 2) {
        combo(fx, ev.combo, ev.chain, ev.x, ev.y);
        audio.play('combo', 0.08, ev.combo);
      }
      if (t.kind !== 'drone') callout(fx, ev.x, ev.y, '+' + ev.pts, ev.combo >= 3 ? WHITE : AMBER, 1, 1.1);
      if (t.kind === 'spy') say('spyDown');
      else if (ev.chain >= 2) chatter('chain', 1);
      else if (ev.by !== 'chain') chatter(ev.by === 'fighter' ? 'fighterKill' : 'kill', 0.35);
      break;
    }

    case 'saved':
      audio.play('rebuilt');
      callout(fx, ev.x, ev.y, ev.city.name + ' PUT BACK!', CYAN, 2, 2.4);
      say('saved', { CITY: ev.city.name });
      break;

    case 'shrapnel':
      ring(fx, ev.x, ev.y, ev.r, AMBER);
      break;

    case 'scandal':
      boom(fx, ev.x, ev.y, 18);
      audio.play('boom');
      audio.play('scandal');
      shake(fx, 0.4, 3);
      callout(fx, ev.x, ev.y, text.scandal.callout, RED, 2, 1.8);
      say('scandal');
      queueCard({
        style: 'scandal', who: text.scandal.who, banner: text.scandal.banner,
        headline: text.scandal.headline,
        body: pickLine('scandal', Math.random).text + ' SCORE: -1000.',
        auto: 7,
      }, 1.2);
      break;

    case 'goose':
      boom(fx, ev.x, ev.y, 12, WHITE);
      audio.play('honk');
      callout(fx, ev.x, ev.y, text.gooseKill, CYAN, 1, 2.4);
      say('goose');
      break;

    case 'ghostGone':
      if (ev.by !== 'fighter') {
        boom(fx, ev.x, ev.y, 7);
        callout(fx, ev.x, ev.y, 'JUST CHAFF', MID, 1, 1.6);
      }
      break;

    case 'friendlyFire':
      boom(fx, ev.x, ev.y, 14);
      callout(fx, ev.x, ev.y, text.friendlyFire, RED, 1, 3);
      say('friendlyFire');
      break;

    case 'nuke': {
      nukeBloom(fx, ev.x, ev.y, ev.r, !ev.small, true);
      audio.play('nuke', ev.small ? 0.3 : 0);
      if (ev.small) break;
      const word = text.nukeWords[ev.enemies >= 3 ? 0 : ev.enemies === 2 ? 1 : ev.enemies === 1 ? 2 : 3];
      callout(fx, ev.x, ev.y - ev.r, word, AMBER, ev.enemies ? 3 : 1, 1.5);
      callout(fx, ev.x, ev.y + ev.r + 26, text.geiger, CYAN, 1, 3);
      audio.play('geiger', 4);
      if (ev.enemies) chatter('kill', 1);
      if (g.ups.has('nuke') && once('nuke')) queueCard({ style: 'memo', ...text.nukeLesson, auto: 9 }, 2.2);
      break;
    }

    case 'hop':
      afterimage(fx, ev.from.x, ev.from.y);
      audio.play('hop', 0.2);
      if (once('hop')) say('jumped');
      break;

    case 'saucer':
      audio.play('saucer', 2.5);
      lesson('saucer', text.saucerLesson.who, text.saucerLesson.banner, text.saucerLesson.headline, text.saucerLesson.body, 1.4);
      break;

    case 'fast':
      audio.play('raid');
      note(text.raidNote, 4.5);
      break;

    case 'spy':
      audio.play('spy');
      say('spy');
      note(text.spyNote, 6);
      lesson('spy', text.spyLesson.who, text.spyLesson.banner, text.spyLesson.headline, text.spyLesson.body);
      break;

    case 'photographed':
      audio.play('shutter');
      flash(fx, 0.25, 0.6, WHITE);
      callout(fx, ev.x, ev.y, 'CLICK! PHOTOGRAPHED', RED, 1, 2.6);
      say('photographed');
      break;

    case 'carrier':
      audio.play('raid');
      say('carrier');
      lesson('carrier', text.carrierLesson.who, text.carrierLesson.banner, text.carrierLesson.headline, text.carrierLesson.body);
      break;

    case 'carrierHold':
      audio.play('klaxon', 1.5);
      note(text.carrierNote, 5);
      break;

    case 'cruise':
      audio.play('launchM');
      ring(fx, ev.x, ev.y, 16, RED);
      callout(fx, ev.x, ev.y, text.cruise, RED, 1, 2);
      note(text.cruiseNote, 4.5);
      break;

    case 'abductor':
      audio.play('saucer', 1.5);
      say('abductor');
      break;

    case 'beamStart':
      audio.play('beam');
      note(text.abductNote, 5);
      lesson('abduct', text.abductLesson.who, text.abductLesson.banner, text.abductLesson.verb + ev.city.name,
        text.abductLesson.body, 0.6);
      break;

    case 'impostor':
      say('impostor');
      break;

    case 'unmask': {
      audio.play('unmask');
      callout(fx, ev.x, ev.y, text.unmask, PINK, 1, 2.6);
      afterimage(fx, ev.x, ev.y);
      say('unmask');
      break;
    }

    case 'raid':
      audio.play('raid');
      note('FORMATION! HIT THE MIDDLE ONE BEFORE IT SPLITS', 4.5);
      break;

    case 'tight':
      note('TWO CLOSE TOGETHER: SHOOT ONE, GET BOTH', 6);
      break;

    case 'cityHit':
      shake(fx, 0.8, 7);
      flash(fx, 0.25, 0.4, RED);
      if (ev.abducted) {
        audio.play('yoink');
        afterimage(fx, ev.x, ev.y);
      } else {
        nukeBloom(fx, ev.x, ev.y, 20, false);
        audio.play('cityHit');
      }
      if (ev.lost) {
        app.tele.say('operator', 'THE LINE TO ' + ev.city.name + ' HAS GONE VERY QUIET.');
        const down = g.cities.filter((c) => !c.alive).length;
        const card = text.cityCard;
        queueCard({
          style: 'newsreel', who: card.who, banner: card.banner,
          headline: (ev.abducted ? card.taken : card.fell).replace('{CITY}', ev.city.name),
          body: (ev.abducted ? card.takenBody : (CITY_PUNCHLINES[ev.city.name] || '') + ' ')
            + card.lost + down + '/' + g.diff.limit + '.',
          auto: 6.5,
        }, 1);
      } else {
        queueCard({
          style: 'newsreel', who: text.cityCard.standsWho, banner: text.cityCard.banner,
          headline: text.cityCard.stands.replace('{CITY}', ev.city.name),
          body: PAMPHLET_LINES[Math.floor(Math.random() * PAMPHLET_LINES.length)],
          auto: 5,
        }, 1);
      }
      break;

    case 'hqHit':
      shake(fx, 1.4, 9);
      nukeBloom(fx, ev.x, ev.y, 80, true);
      flash(fx, 0.9, 0.8, WHITE);
      audio.play(SIDE.sounds.doom);
      break;

    case 'gameOver':
      banner(text.gameOver, RED, 8);
      break;

    case 'landed':
      if (ev.city && ev.city.alive) chatter('landed', 0.2, { CITY: ev.city.name });
      break;

    case 'restock':
      audio.play('restock');
      break;

    case 'replaced':
      app.tele.say(text.replaced[0], text.replaced[1]);
      break;

    case 'bigReady':
      audio.play('bigReady');
      app.armedUntil = 0;
      if (ev.id === 'doom') {
        banner(text.doomReady, RED, 6);
        queueCard({ style: 'memo', ...text.doomCard }, 0.6);
      } else {
        say('bigReady');
        banner(BIG[ev.id].name + ' IS LOADED', AMBER, 3);
        if (once('big')) queueCard({ style: 'memo', ...text.bigCard }, 0.5);
      }
      break;

    case 'bigFire':
      banner(BIG[ev.id].name + '!', ev.id === 'doom' ? RED : AMBER, 2.6);
      shake(fx, 0.4, 3);
      flash(fx, 0.2, 0.45, ev.id === 'shout' ? RED : AMBER);
      if (ev.id === 'doom') {
        flash(fx, 1.4, 0.95, WHITE);
        shake(fx, 2.2, 10);
        nukeBloom(fx, SCOPE.cx, SCOPE.cy, 170, true, true);
      }
      audio.play(SIDE.sounds[ev.id]);
      break;

    case 'coffee':
      audio.play('coffee');
      banner(text.teaBanner, AMBER, 2);
      break;

    case 'ping':
      audio.play('ping');
      app.pingAt = app.now;
      banner(text.pingBanner, AMBER, 2);
      break;

    case 'gagStart':
      audio.play(gagSound(ev.gag.type));
      say(ev.gag.type, { N: ev.gag.tube + 1 });
      break;

    case 'gagFix': {
      const type = ev.gag.type;
      app.smackAge = 0;
      audio.play(type === 'moth' ? 'splat' : type === 'tube' ? 'tubePop' : 'thwack');
      shake(fx, 0.2, type === 'roll' ? 5 : 2);
      const perfect = ev.gag.perfect;
      const word = perfect ? 'PERFECT SMACK! +500' : type === 'moth' ? 'SPLAT! +100'
        : type === 'sitter' ? text.sitterGone : 'FIXED +100';
      callout(fx, SCOPE.cx, SCOPE.cy - 40, word, perfect ? WHITE : AMBER, perfect ? 2 : 1, 1.6);
      say(type === 'moth' ? 'bugDown' : type === 'sitter' ? 'sober' : 'thwack');
      break;
    }

    case 'gagGone':
      if (ev.gag && ev.gag.type === 'sitter') say('sober');
      else say('gagGone');
      break;

    case 'callRing':
      audio.play('phone');
      app.ringAt = app.now + 3.6;
      break;

    case 'callAnswer':
      audio.play('answer');
      app.tele.say(ev.def.who, ev.opt.reply);
      break;

    case 'callMissed':
      audio.play('hangup');
      app.tele.say('operator', MISSED[ev.def.who] || 'THEY HUNG UP.');
      break;

    case 'turnback':
      afterimage(fx, ev.x, ev.y);
      callout(fx, ev.x, ev.y, text.turnback, PINK, 1, 2.4);
      audio.play('yoink');
      break;

    case 'waveEnd':
      banner('SMALL ONES DONE. SOMETHING BIG IS COMING.', RED, 6);
      say('waveEnd');
      break;

    case 'bossSpawn': {
      const b = BOSSES[ev.id];
      audio.play('bossAlarm');
      queueCard({ style: 'memo', boss: ev.id, who: b.who, banner: b.banner, headline: b.name, body: b.body, sound: 'bossAlarm' }, 0.5);
      break;
    }

    case 'bossHit':
      audio.play('bossHit', 0.08);
      boom(fx, ev.x, ev.y, 12, WHITE);
      shake(fx, 0.2, 2);
      callout(fx, ev.x, ev.y - 14, 'HIT! ' + ev.track.hp + ' TO GO', AMBER, 1, 1.2);
      break;

    case 'shielded':
      audio.play('shielded', 0.1);
      callout(fx, ev.x, ev.y - 20, 'SHIELDED!', CYAN, 1, 1);
      break;

    case 'bossPhase':
      banner(ev.text, RED, 3.5);
      shake(fx, 0.3, 3);
      audio.play('bossAlarm');
      break;

    case 'shieldDown':
      audio.play('shieldDown');
      flash(fx, 0.2, 0.4, CYAN);
      ring(fx, ev.x, ev.y, 60, CYAN);
      banner('SHIELD DOWN! HIT IT!', CYAN, 3.5);
      break;

    case 'egg':
      audio.play('egg');
      break;

    case 'disgorge':
      audio.play('saucer', 1.5);
      ring(fx, ev.x, ev.y, 34, PINK);
      break;

    case 'westHelp':
      audio.play(SIDE.sounds.help);
      banner(text.helpBanner, CYAN, 4.5);
      say('help');
      break;

    // ------------------------------------------------------ the visitor

    case 'ufo':
      audio.play('ufoIn');
      say('ufo');
      app.tubesSaid = false;
      lesson('ufo', text.ufoLesson.who, text.ufoLesson.banner, text.ufoLesson.headline, text.ufoLesson.body, 1.8);
      break;

    case 'tubeOut':
      audio.play('tubeOut', 0.06);
      if (!app.tubesSaid) {
        app.tubesSaid = true;
        say('tubesGoing');
      }
      break;

    case 'tubeBack':
      audio.play('tubeBack', 0.06);
      break;

    case 'blackout':
      audio.play('blackout');
      say('blackout');
      break;

    case 'tubesBack':
      audio.play('tubesBack');
      say('tubesBack');
      break;

    case 'ufoGone':
      say('ufoGone');
      break;

    case 'ufoDown':
      audio.play('nuke');
      nukeBloom(fx, ev.x, ev.y, 34, true);
      flash(fx, 0.6, 0.7, WHITE);
      shake(fx, 0.8, 6);
      callout(fx, ev.x, ev.y - 20, 'YOU HIT IT. +' + 1000, WHITE, 2, 2.6);
      say('ufoDown');
      break;

    case 'invasion':
      audio.play('glitch');
      banner(text.invasion, PINK, 5);
      fx.tear = 1.8;
      say('invasion');
      break;

    case 'swat':
      boom(fx, ev.x, ev.y, 9, PINK);
      audio.play('swat', 0.12);
      if (ev.track) {
        callout(fx, ev.x, ev.y, 'SWATTED', PINK, 1, 1.3);
        chatter('swat', 0.7);
      }
      break;

    case 'swatJet':
      boom(fx, ev.x, ev.y, 12, PINK);
      audio.play('swat', 0.12);
      callout(fx, ev.x, ev.y, ev.fighter.callsign + ' SWATTED', PINK, 1, 2);
      say('swatJet');
      break;

    case 'bossDown':
      if (ev.escaped) break;   // it reached its city: the news card says so
      audio.play('bossDown');
      nukeBloom(fx, ev.x, ev.y, 44, true);
      for (let i = 0; i < 6; i++) boom(fx, ev.x + (Math.random() - 0.5) * 70, ev.y + (Math.random() - 0.5) * 70, 12 + Math.random() * 14);
      flash(fx, 0.5, 0.6, WHITE);
      shake(fx, 0.9, 7);
      if (ev.swatted) callout(fx, ev.x, ev.y - 30, BOSSES[ev.id].name + ' SWATTED!', PINK, 2, 2.6);
      else {
        callout(fx, ev.x, ev.y - 30, BOSSES[ev.id].name + ' DOWN! +1500', WHITE, 2, 2.6);
        say('bossDown');
      }
      break;

    case 'nightClear':
      audio.play('winTune');
      banner(text.nightClear, AMBER, 6);
      break;

    case 'win':
      audio.play('winTune');
      flash(fx, 0.8, 0.5, WHITE);
      banner(text.win, AMBER, 8);
      break;

    default:
      break;
  }
}

function drainEvents() {
  const g = app.g;
  const list = g.events;
  g.events = [];
  for (const ev of list) handle(ev);
}

// ---------------------------------------------------------------- update

function updateAlarms() {
  const g = app.g;
  const now = new Set(app.threats.filter((t) => t.critical).map((t) => t.city));
  let fresh = null;
  for (const c of now) if (!app.critical.has(c)) fresh = c;
  app.critical = now;
  if (g.tubeFail >= 0.95) return;   // the klaxon runs on tubes too
  if (fresh !== null) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 5;
    chatter('attack', 0.6, { CITY: fresh === -2 ? SIDE.hq : g.cities[fresh].name });
  } else if (now.size && app.now > app.klaxonAt) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 5;
  }
}

// The line along the bottom of the scope: what to do right now.
function coach() {
  const g = app.g;
  if (g.phase === 'lost' || g.phase === 'won') return '';
  if (tubesDead(g)) return 'TUBES OUT. NOTHING TO DO BUT WAIT';
  if (g.gag && g.gag.age > 1) return SIDE.text.gagHint[g.gag.type];
  if (app.note && app.now < app.note.until) return app.note.text;
  if (ufoTrack(g)) return 'UFO: NOTHING TO IDENTIFY. SHOOT IT, OR DO NOT';
  const boss = g.phase === 'boss' && g.boss && !g.boss.done ? g.boss.id : null;
  if (boss === 'geese' && !g.tracks.some((t) => t.vis === 'GOOSE') && g.charges.ping) return SIDE.text.geeseHint;
  if (boss === 'bird') return 'ONLY ' + missileName(g) + ' STOPS EGGS. HIT THE BIRD';
  if (['spinner', 'command', 'mother', 'crawler'].includes(boss) && g.tracks.some((t) => t.shield)) return 'SHOOT THE GUARDS TO DROP THE SHIELD';
  if (g.night > 1) return '';
  if (g.call) return 'THE PHONE! CLICK AN ANSWER, OR PRESS Y / N';
  const t = selectedTrack(g);
  if (t) {
    const b = belief(t);
    if (!t.iff && !t.vis) return '';
    if (fighterOn(g, t.id) || missilesOn(g, t.id).length) return 'COVERED. ON TO THE NEXT ONE';
    if (b === 'friend') return SIDE.text.friendHint;
    if (t.iff === 'GARBLED' && !t.vis) return 'DOUBTFUL: SEND A JET TO LOOK';
    if (!inShortRange(g, t)) return SIDE.text.longHint;
    return 'HOSTILE: PICK A WEAPON, OR RIGHT-CLICK IT';
  }
  if (g.tracks.some((o) => isVisible(g, o) && !o.iff && !o.vis && !fighterOn(g, o.id) && !missilesOn(g, o.id).length)) {
    return 'CLICK A BLIP TO ASK WHO IT IS';
  }
  return '';
}

function musicFor() {
  if (app.screen === 'night' || app.screen === 'decision' || app.screen === 'pick') return SIDE.sounds.lounge;
  if (app.screen !== 'play' || app.paused || films.full) return null;
  const g = app.g;
  if (g.tubeFail > 0.4) return null;                       // the band is on tubes
  if (g.stats.ufoShot && g.tracks.some((t) => t.invader)) return 'weird';
  if (g.phase !== 'boss' || !g.boss || g.boss.done) return null;
  return g.boss.id === 'spinner' || g.boss.id === 'mother' ? 'weird' : 'march';
}

function step(dt) {
  app.now += dt;
  app.age += dt;
  app.smackAge += dt;
  if (app.scoreBump > 0) app.scoreBump -= dt;
  if (app.screen === 'pick') app.pick.age += dt;
  if (app.screen === 'night') app.tele.update(dt);
  if (app.screen !== 'play' || app.paused) return;

  // A full-screen film stops the war. A console film does not.
  films.update(dt, filmsBlocked());
  if (films.full) {
    // Nor can anyone see the scope, so what is timed on it waits too.
    if (app.banner) app.banner.until += dt;
    app.mimicUntil += dt;
    return;
  }

  const g = app.g;
  if (app.tele.update(dt)) audio.play('tick', 0.09);

  if (app.card) {
    // The game is paused while a card is up.
    app.card.age += dt;
    if (app.card.auto && app.card.age > app.card.auto) app.card = null;
    return;
  }

  for (const p of app.pending) p.delay -= dt;
  const due = app.pending.findIndex((p) => p.delay <= 0);
  if (due >= 0) {
    const [{ card }] = app.pending.splice(due, 1);
    app.card = { ...card, age: 0 };
    audio.play(card.sound || 'card');
    return;
  }

  updateFx(app.fx, dt);
  stepGame(g, dt);
  drainEvents();

  app.threats = computeThreats(g);
  updateAlarms();

  if (g.call && app.now > app.ringAt) {
    audio.play('phone');
    app.ringAt = app.now + 3.6;
  }

  // Let go of a track that has been dark for a long while.
  const sel = selectedTrack(g);
  if (sel && !sel.live && sel.paints.length && g.time - sel.paints[0].t > g.sweepPeriod * 2.5) g.selected = null;

  // Morale is mandatory.
  if (app.now > app.sloganAt && !g.call && app.tele.queue.length === 0) {
    app.sloganAt = app.now + 32;
    // in rotation, so the Party never repeats itself back to back
    const [who, text] = LINES.slogan[app.sloganN++ % LINES.slogan.length];
    app.tele.say(who, text);
  }

  // The visitor's theremin, louder the nearer it is.
  const visitor = ufoTrack(g);
  if (visitor && app.now > app.humAt) {
    app.humAt = app.now + 0.38;
    audio.play('hum', 0, Math.max(0, 1 - Math.hypot(visitor.x - SCOPE.cx, visitor.y - SCOPE.cy) / SCOPE.r));
  }

  if (g.provoked && g.night >= 4 && app.now > app.mimicAt) {
    app.mimicAt = app.now + 45;
    app.mimicUntil = app.now + 9;
    say('mimic');
    audio.play('mimic');
  }

  if (g.phase === 'clear') {
    app.clearT += dt;
    if (app.clearT > 3.2 && !app.pending.length) startDecision();
  } else if (g.phase === 'lost' || g.phase === 'won') {
    app.overT += dt;
    if (app.overT > (g.won ? 4 : 2.6) && !app.pending.length) endRun();
  }
}

// ---------------------------------------------------------------- draw

function draw() {
  let ox = 0;
  let oy = 0;
  let tear = 0;
  let film = null;              // the palette of a full-screen film, if one is up
  const g = app.g;
  if (app.screen === 'sides') drawSides(app.now, app.mouse, SIDES);
  else if (app.screen === 'title') drawTitle(app.now, app.mouse);
  else if (app.screen === 'night') drawNight(g.night, app.nightNotes, app.age);
  else if (app.screen === 'decision') drawDecision(g.night, app.mouse, app.age);
  else if (app.screen === 'pick') drawPickScreen(app.pick, rectAt(cardRects(app.pick.cards.length), app.mouse.x, app.mouse.y));
  else if (app.screen === 'end') drawReport(app.report, app.now, app.age);
  else if (films.full) {
    film = films.drawFull();
    if (app.paused) drawPause(audio.isMuted(), app.mouse, app.confirmQuit, films.on);
  } else {
    const mimic = app.now < app.mimicUntil && app.mouse.x >= 0 && app.mouse.x < 400
      ? { x: 400 - app.mouse.x, y: 400 - app.mouse.y } : null;
    drawScope(g, {
      now: app.now, mouse: app.mouse, hover: app.hover, fx: app.fx, threats: app.threats,
      hint: coach(), banner: app.banner, pingAt: app.pingAt, mimic,
    });
    drawPanel(g, {
      now: app.now, mouse: app.mouse, tele: app.tele, threats: app.threats,
      armed: app.now < app.armedUntil, smackAge: app.smackAge, scoreBump: app.scoreBump,
    });
    if (!filmsBlocked()) films.drawMonitor();
    if (app.card) drawCard(app.card, app.now);
    if (app.paused) drawPause(audio.isMuted(), app.mouse, app.confirmQuit, films.on);
    if (!app.card && !app.paused) [ox, oy] = shakeOffset(app.fx);
    tear = app.fx.tear;
  }
  if (app.mouse.x >= 0 && !(film && !app.paused)) drawCursor(app.mouse.x, app.mouse.y);
  // The tube only goes strange when something that is not ours is about.
  const violet = g && (g.provoked || !!ufoTrack(g)) && app.screen !== 'end' && app.screen !== 'title';
  // The launch screen keeps neutral colours, whichever side was played last.
  present(ox, oy, app.screen === 'sides' ? 'desk' : film === 'dossier' ? 'dossier' : violet ? 'violet' : 'tube', tear);
}

// ---------------------------------------------------------------- input

function doAction(action) {
  const g = app.g;
  const t = selectedTrack(g);
  if (tubesDead(g)) {
    handle({ type: 'deny', reason: 'TUBES' });
    return;
  }
  if (action === 'recall') {
    const f = selectedFighter(g);
    const mine = f ? [f] : t ? jetsOn(g, t.id) : [];
    if (mine.filter((j) => recallFighter(g, j)).length) g.selected = null;
    else {
      audio.play('deny');
      note('TO RECALL: SELECT THE JET OR ITS TARGET');
    }
  } else if (!t) {
    audio.play('deny');
    note('SELECT A BLIP FIRST: CLICK ONE OR PRESS TAB', 2.5);
  } else {
    const launched = action === 'missile' ? launchMissile(g, t) : launchFighter(g, t, action);
    // Close the menu after a launch so the scope is clear again, unless the
    // thing is tough enough to be worth another.
    if (launched && t.hp <= 1) g.selected = null;
  }
  drainEvents();
}

function toy(which) {
  const g = app.g;
  if (g.gag && g.gag.type === 'abduct' && g.gag.item === 'toys') {
    audio.play('deny');
    banner(SIDE.text.toysStolen, RED, 2.5);
    return;
  }
  if (which === 'coffee') useCoffee(g);
  else usePing(g);
  drainEvents();
}

// First press lifts the cover, the second fires.
function bigButton() {
  const g = app.g;
  if (!g.big) {
    audio.play('deny');
    banner(SIDE.text.noBig, AMBER, 2);
    return;
  }
  if (app.now < app.armedUntil) {
    app.armedUntil = 0;
    fireBig(g);
    drainEvents();
  } else {
    app.armedUntil = app.now + ARM_SECONDS;
    audio.play('cover');
  }
}

function answer(which) {
  if (!app.g.call) return;
  answerCall(app.g, which);
  drainEvents();
}

function togglePause() {
  app.paused = !app.paused;
  app.confirmQuit = false;
  audio.play('click');
}

function panelClick(hit) {
  const g = app.g;
  switch (hit.type) {
    case 'pause': togglePause(); break;
    case 'answer': answer(hit.which); break;
    case 'coffee': toy('coffee'); break;
    case 'ping': toy('ping'); break;
    case 'big': bigButton(); break;
    case 'fighter':
      select(g, 'fighter', hit.id);
      audio.play('select');
      break;
    case 'tube':
      if (g.gag && g.gag.type === 'tube' && g.gag.tube === hit.tube) fixGag(g);
      else {
        audio.play('click');
        if (g.gag && g.gag.type === 'tube') banner(SIDE.text.wrongTube, AMBER, 1.8);
      }
      break;
    case 'smack':
    case 'chassis':
      if (g.gag && g.gag.type === 'roll') fixGag(g);
      else if (hit.type === 'smack') {
        app.smackAge = 0;
        audio.play('thwack');
      }
      break;
    default:
      break;
  }
  drainEvents();
}

function scopeClick(x, y) {
  const g = app.g;
  const hit = hitTest(g, x, y);
  if (tubesDead(g) && hit && hit.type !== 'gag') {
    handle({ type: 'deny', reason: 'TUBES' });
    return;
  }
  if (!hit || hit.type === 'close') {
    g.selected = null;
  } else if (hit.type === 'menu') {
    doAction(hit.action);
  } else if (hit.type === 'gag') {
    fixGag(g);
  } else if (hit.type === 'track') {
    const f = selectedFighter(g);
    const t = trackById(g, hit.id);
    const turn = f && t && canRedirect(g, f, t);
    if (turn && turn.ok) {
      sendFighter(g, f, t);
      handle({ type: 'retarget', fighter: f, track: t });
      g.selected = null;
    } else {
      if (turn && turn.reason !== 'SENT') handle({ type: 'deny', weapon: f.type, reason: turn.reason, track: t });
      select(g, 'track', hit.id);
      audio.play('select');
    }
  } else if (hit.type === 'fighter') {
    select(g, 'fighter', hit.id);
    audio.play('select');
  }
  drainEvents();
}

function click(x, y) {
  if (app.screen === 'play' && !app.paused && films.skip()) return;
  if (app.screen === 'sides') {
    const i = rectAt(sideButtons, x, y);
    if (i >= 0) pickSide(i === 0 ? 'usa' : 'ussr');
  } else if (app.screen === 'title') {
    const i = rectAt(titleButtons, x, y);
    if (i >= 0) newRun(i);
    else if (rectAt([defectButton], x, y) === 0) toSides();
  } else if (app.screen === 'night') {
    if (app.age > 0.9) beginShift();
  } else if (app.screen === 'decision') {
    const i = rectAt(decisionButtons(app.g.night), x, y);
    if (i >= 0) decide(i);
  } else if (app.screen === 'pick') {
    const i = rectAt(cardRects(app.pick.cards.length), x, y);
    if (i >= 0) choose(i);
  } else if (app.screen === 'end') {
    if (app.age > 2.2) toTitle();
  } else if (app.card) {
    if (app.card.age > 0.6) app.card = null;
  } else if (app.paused) {
    const i = rectAt(pauseButtons, x, y);
    if (i === 0) togglePause();
    else if (i === 1) audio.toggleMute();
    else if (i === 2) toggleFilms();
    else if (i === 3) {
      if (app.confirmQuit) toTitle();
      else app.confirmQuit = true;
    }
  } else if (!filmsBlocked() && films.clickMonitor(x, y)) {
    audio.play('click');
  } else if (app.g.phase !== 'lost' && app.g.phase !== 'won') {
    const hit = panelHit(app.g, x, y);
    if (hit) panelClick(hit);
    else scopeClick(x, y);
  }
}

// Right button: a missile at whatever is under the crosshair, no questions.
function rightClick(x, y) {
  if (app.screen === 'play' && !app.paused && films.skip()) return;
  if (app.screen !== 'play' || app.paused || app.card || x >= 400) return;
  const g = app.g;
  if (g.phase === 'lost' || g.phase === 'won') return;
  const hit = hitTest(g, x, y);
  if (hit && hit.type === 'gag') fixGag(g);
  else if (hit && hit.type === 'track') {
    const t = trackById(g, hit.id);
    select(g, 'track', t.id);
    if (launchMissile(g, t)) g.selected = null;
  } else g.selected = null;
  drainEvents();
}

function pointer(e) {
  const r = canvas.getBoundingClientRect();
  app.mouse.x = ((e.clientX - r.left) / r.width) * W;
  app.mouse.y = ((e.clientY - r.top) / r.height) * H;
  const inside = app.mouse.x >= 0 && app.mouse.y >= 0 && app.mouse.x < W && app.mouse.y < H;
  if (!inside) app.mouse.x = app.mouse.y = -99;
}

window.addEventListener('mousemove', (e) => {
  pointer(e);
  if (app.screen === 'play' && !app.paused && !app.card) app.hover = hitTest(app.g, app.mouse.x, app.mouse.y);
});
document.addEventListener('mouseleave', () => { app.mouse.x = app.mouse.y = -99; });
// The context needs a moment before the first tune will sound. By then the same
// click or key may have picked a side.
function unlockAudio() {
  const waking = audio.audioState() !== 'running';
  audio.unlock();
  if (waking) setTimeout(() => { if (app.screen === 'title') audio.play(SIDE.sounds.title, 5); }, 120);
}

window.addEventListener('mousedown', (e) => {
  unlockAudio();
  if (e.button !== 0) return;
  pointer(e);
  click(app.mouse.x, app.mouse.y);
});
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  pointer(e);
  rightClick(app.mouse.x, app.mouse.y);
});

function key(k, shift = false) {
  if (k === 'm') {
    audio.toggleMute();
    return true;
  }
  const go = k === 'enter' || k === ' ';
  const digit = Number(k) - 1;
  if (app.screen === 'sides') {
    if (digit !== 0 && digit !== 1) return false;
    pickSide(digit ? 'ussr' : 'usa');
    return true;
  }
  if (app.screen === 'title') {
    if (k === 'd' || k === 'escape') toSides();
    else if (digit >= 0 && digit < 3) newRun(digit);
    else if (go) newRun(1);
    else return false;
    return true;
  }
  if (app.screen === 'night') {
    if (go && app.age > 0.9) beginShift();
    return go;
  }
  if (app.screen === 'decision') {
    if (digit >= 0 && digit < 3) decide(digit);
    return true;
  }
  if (app.screen === 'pick') {
    if (digit >= 0 && digit < 3) choose(digit);
    return true;
  }
  if (app.screen === 'end') {
    if (go && app.age > 2.2) toTitle();
    return go;
  }
  if (k === 'f') {
    toggleFilms();
    return true;
  }
  if (films.full && !app.paused && k !== 'p') {
    if (go || k === 'escape') films.skip();
    return true;
  }
  if (app.card) {
    if ((go || k === 'escape') && app.card.age > 0.6) app.card = null;
    return true;
  }
  if (k === 'p') {
    togglePause();
    return true;
  }
  if (app.paused) {
    if (k === 'escape') togglePause();
    return true;
  }
  const g = app.g;
  if (g.phase === 'lost' || g.phase === 'won') return false;

  switch (k) {
    case 'tab': {
      const t = nextTrack(g, app.threats, shift ? -1 : 1);
      if (t) {
        select(g, 'track', t.id);
        audio.play('select');
      }
      break;
    }
    case 'escape': g.selected = null; break;
    case '1': doAction('shortjet'); break;
    case '2': doAction('longjet'); break;
    case '3': case 'b': doAction('missile'); break;
    case 'r': doAction('recall'); break;
    case 'c': case 't': toy('coffee'); break;
    case 'v': toy('ping'); break;
    case 'x': bigButton(); break;
    case 'y': answer('a'); break;
    case 'n': answer('b'); break;
    default: return false;
  }
  drainEvents();
  return true;
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  unlockAudio();
  const k = e.key.toLowerCase();
  if (k === 'tab' || k === ' ') e.preventDefault();
  if (e.repeat) return;
  if (key(k, e.shiftKey)) e.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (app.screen === 'play' && app.g && app.g.phase !== 'lost' && app.g.phase !== 'won') app.paused = true;
    audio.suspend();
  } else audio.resume();
});

// ---------------------------------------------------------------- loop

// ?side=usa or ?side=ussr skips the picker.
if (SIDES[params.get('side')]) pickSide(params.get('side'));
else toSides();

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
let held = false;   // ?debug only: a test drives the clock by hand

function frame(t) {
  acc += Math.min(0.25, (t - last) / 1000);
  last = t;
  while (acc >= STEP) {
    if (!held) step(STEP);
    acc -= STEP;
  }
  audio.music(musicFor());
  audio.pumpMusic();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks, only with ?debug in the address.
if (params.has('debug')) {
  window.__sage = {
    app,
    hold(on = true) { held = on; },
    step(seconds) {
      for (let i = 0; i < Math.round(seconds / STEP); i++) step(STEP);
      draw();
    },
    draw,
    key,
    click,
    rightClick,
    newRun,
    beginShift,
    startDecision,
    endRun,
    toTitle,
    toSides,
    pickSide,
    side: () => SIDE,
    audio,
    films,
    drain: drainEvents,
    api: {
      spawnTrack, startNight, startGag, startCall, spawnBoss, loadBig, fireBig, nuclearBlast,
      applyUpgrade, shownPos, computeThreats, select, fixGag, CALLS, spawnAttackers, spawnSpy,
      spawnAirliner, fighterOption, missileOption, jetName, missileName, spawnUfo, ufoTrack,
    },
  };
}
