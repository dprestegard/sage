// Entry point: fixed-timestep loop, input, screen flow, and the glue that turns
// simulation events into sound, callouts, teletype chatter and cards.
// Plan: plans/plan-v6-one-bad-week.md (see ../BUILD_NOTES.md).

import { W, H, AMBER, RED, CYAN, PINK, WHITE, MID, createPresenter } from './render.js';
import {
  SCOPE, computeThreats, select, selectedTrack, selectedFighter, trackById, fighterOn,
  missilesOn, launchFighter, launchMissile, recallFighter, sendFighter, missileOption, shownPos,
  isVisible, belief, isAlien, spawnTrack, nuclearBlast, loadBig,
} from './units.js';
import { newGame, stepGame, startNight } from './sim.js';
import { useCoffee, usePing, fireBig, BIG } from './arsenal.js';
import { fixGag, startGag } from './gags.js';
import { answerCall, applyFx, startCall } from './phone.js';
import { spawnBoss } from './bosses.js';
import { BOSSES, CALLS, DECISIONS, MISSED, CITY_PUNCHLINES, PAMPHLET_LINES, pickLine } from './story.js';
import { offerUpgrades, applyUpgrade, drawPickScreen, cardRects } from './upgrades.js';
import { drawScope, drawCursor, hitTest, nextTrack } from './scope.js';
import { drawPanel, panelHit, createTeletype } from './panel.js';
import {
  drawTitle, titleButtons, drawNight, drawCard, drawDecision, decisionButtons, drawPause,
  pauseButtons, drawReport, buildReport, rectAt,
} from './screens.js';
import {
  createFx, boom, nukeBloom, ring, afterimage, flash, shake, combo, callout, updateFx, shakeOffset,
} from './fx.js';
import * as audio from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('screen');
const present = createPresenter(canvas);

const ARM_SECONDS = 4;

// ---------------------------------------------------------------- state

const app = {
  screen: 'title',      // title | night | play | decision | pick | end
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
}

// ---------------------------------------------------------------- flow

function newRun(diffIndex) {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() % 2147483647);
  Object.assign(app, freshRun());
  app.g = newGame(seed, diffIndex);
  app.g.events.length = 0;
  app.fx = createFx();
  app.tele.reset();
  app.tele.say('general', 'SON, THE FREE WORLD IS A CIRCLE AND YOU ARE LOOKING AT IT.');
  app.tele.say('tech', 'S-SIR, ALL 49,000 TUBES ARE WARM. MOST OF THEM.');
  goto('night');
  audio.play('card');
}

function beginShift() {
  goto('play');
  app.clearT = 0;
  app.mimicAt = app.now + 30;
  if (app.g.night === 4) {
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
  app.tele.say(u.from === 'REP. PORKWELL' ? 'congress' : u.from === 'GEN. HARDWICK' ? 'general' : 'tech', u.memo);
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
      app.nightNotes.push(ev.city.name + ' HAS BEEN REBUILT, MOSTLY.');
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

const DENY = {
  RANGE: 'OUT OF MISSILE RANGE',
  EMPTY: 'NO MISSILES LEFT',
  SENT: 'ALREADY ON ITS WAY',
  NONE: 'NO FIGHTER FREE',
  SHIELD: 'SHIELDED! GUARDS FIRST',
  FAST: 'JETS CANNOT CATCH AN EGG',
  NOCOFFEE: 'THE POT IS EMPTY',
  NOPING: 'NO PINGS LEFT TONIGHT',
};

const GAG_HINT = {
  tube: 'CLICK THE HOT TUBE IN THE MACHINE ROOM',
  roll: 'SMACK THE CABINET AS IT COMES ROUND',
  moth: 'SQUASH THE MOTH',
  abduct: 'CLICK THE SAUCER. TAKE IT BACK',
};

const GAG_SOUND = { tube: 'crackle', moth: 'buzz', roll: 'rollWarn', abduct: 'yoink' };

function handle(ev) {
  const g = app.g;
  const fx = app.fx;
  switch (ev.type) {
    case 'spawn':
      if (ev.track.kind !== 'ghost' && ev.track.kind !== 'drone') audio.play('tick', 0.2);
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
      audio.play('launchF');
      const b = ev.retask ? ev.fighter : g.bases[ev.fighter.base];
      callout(fx, b.x, b.y, ev.fighter.callsign + (ev.retask ? ' TURNING' : ' SCRAMBLE'), AMBER, 1, 1.2);
      chatter('fighter', 0.4);
      break;
    }

    case 'retarget':
      audio.play('launchF');
      callout(fx, ev.fighter.x, ev.fighter.y, 'NEW TARGET ' + ev.track.num);
      break;

    case 'launchMissile':
      audio.play(ev.herc ? 'launchHerc' : 'launchM');
      boom(fx, ev.site.x, ev.site.y, 7);
      if (ev.herc) callout(fx, ev.site.x, ev.site.y, 'HERCULES AWAY!', AMBER, 2, 1.4);
      chatter('bomarc', 0.3);
      break;

    case 'deny': {
      audio.play('deny');
      const text = DENY[ev.reason] || 'NO';
      if (ev.track) {
        const p = shownPos(ev.track);
        callout(fx, p.x, p.y + 28, text);
      } else banner(text, AMBER, 2);
      if (ev.reason === 'EMPTY') chatter('noMissiles', 1);
      break;
    }

    case 'recall':
      audio.play('recall');
      callout(fx, ev.fighter.x, ev.fighter.y, 'RECALLED');
      break;

    case 'targetGone':
      callout(fx, ev.fighter.x, ev.fighter.y, 'RTB', MID, 1, 1);
      break;

    case 'recovered':
      callout(fx, ev.x, ev.y, 'MISSILE RETURNED', MID, 1, 1.2);
      break;

    case 'visual': {
      audio.play('visual');
      const v = ev.track.vis;
      const p = ev.fighter;
      if (v === 'BOMBER') callout(fx, p.x, p.y, 'PILOT: BOMBER!', RED, 1, 1.3);
      else if (v === 'AIRLINER') {
        callout(fx, p.x, p.y, 'AIRLINER. HOLD FIRE.', CYAN, 1, 2.6);
        say('visualFriend');
      } else if (v === 'GOOSE') callout(fx, p.x, p.y, 'PILOT: IT IS A GOOSE', CYAN, 1, 2.4);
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
      callout(fx, ev.fighter.x, ev.fighter.y + 30, 'USE A MISSILE (2)', AMBER, 1, 3);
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
        if (ev.by !== 'hercules' && ev.by !== 'doomsday') audio.play('boom', 0.08);
      }
      if (ev.combo >= 2) {
        combo(fx, ev.combo, ev.chain, ev.x, ev.y);
        audio.play('combo', 0.08, ev.combo);
      }
      if (t.kind !== 'drone') callout(fx, ev.x, ev.y, '+' + ev.pts, ev.combo >= 3 ? WHITE : AMBER, 1, 1.1);
      if (ev.chain >= 2) chatter('chain', 1);
      else if (ev.by !== 'chain') chatter(ev.by === 'fighter' ? 'fighterKill' : 'kill', 0.35);
      break;
    }

    case 'shrapnel':
      ring(fx, ev.x, ev.y, ev.r, AMBER);
      break;

    case 'scandal':
      boom(fx, ev.x, ev.y, 18);
      audio.play('boom');
      audio.play('scandal');
      shake(fx, 0.4, 3);
      callout(fx, ev.x, ev.y, 'THAT WAS AN AIRLINER!', RED, 2, 1.8);
      say('scandal');
      queueCard({
        style: 'scandal', who: 'congress', banner: 'SCANDAL!  SCANDAL!  SCANDAL!',
        headline: 'YOU SHOT DOWN AN AIRLINER',
        body: pickLine('scandal', Math.random).text + ' SCORE: -1000.',
        auto: 7,
      }, 1.2);
      break;

    case 'goose':
      boom(fx, ev.x, ev.y, 12, WHITE);
      audio.play('honk');
      callout(fx, ev.x, ev.y, 'THAT WAS A GOOSE! -300', CYAN, 1, 2.4);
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
      callout(fx, ev.x, ev.y, 'THAT WAS YOUR OWN JET!', RED, 1, 3);
      say('friendlyFire');
      break;

    case 'nuke': {
      nukeBloom(fx, ev.x, ev.y, ev.r, !ev.small);
      audio.play('nuke', ev.small ? 0.3 : 0);
      if (ev.small) break;
      const word = ev.enemies >= 3 ? 'TRIPLE!!!' : ev.enemies === 2 ? 'TWO FOR ONE!'
        : ev.enemies === 1 ? 'VAPORIZED!' : 'BEAUTIFUL. POINTLESS.';
      callout(fx, ev.x, ev.y - ev.r, word, AMBER, ev.enemies ? 3 : 1, 1.5);
      if (ev.enemies) chatter('kill', 1);
      if (g.ups.has('hercules') && once('nuke')) {
        queueCard({
          style: 'memo', who: 'general', banner: 'THE W31 PERFORMS', headline: 'I HAVE NEVER FELT SO ALIVE',
          body: 'SHE DOES NOT CARE WHOSE PLANE IT IS. CHECK THE DASHED CIRCLE BEFORE YOU PULL THE TRIGGER, SON.',
          auto: 9,
        }, 2.2);
      }
      break;
    }

    case 'hop':
      afterimage(fx, ev.from.x, ev.from.y);
      audio.play('hop', 0.2);
      if (once('hop')) say('jumped');
      break;

    case 'saucer':
      audio.play('saucer', 2.5);
      if (once('saucer')) {
        queueCard({
          style: 'memo', who: 'tech', banner: 'S-SIR. SIR.', headline: 'THAT IS NOT A BOMBER',
          body: 'IT WEAVES. SOME OF THEM HOP. SHOOT IT LIKE ANYTHING ELSE, JUST A LITTLE FASTER.',
          auto: 9,
        }, 1.4);
      }
      break;

    case 'fast':
      audio.play('raid');
      note('FAST AND HIGH: ONLY A MISSILE WILL REACH IT', 4);
      break;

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
      nukeBloom(fx, ev.x, ev.y, 20, false);
      audio.play('cityHit');
      if (ev.lost) {
        app.tele.say('operator', 'THE LINE TO ' + ev.city.name + ' HAS GONE VERY QUIET.');
        const down = g.cities.filter((c) => !c.alive).length;
        queueCard({
          style: 'newsreel', who: 'congress', banner: 'MOVIETONE-ISH NEWSREEL',
          headline: ev.city.name + ' IS GONE',
          body: (CITY_PUNCHLINES[ev.city.name] || '') + ' CITIES LOST: ' + down + ' OF ' + g.diff.limit + '.',
          auto: 6,
        }, 1);
      } else {
        queueCard({
          style: 'newsreel', who: 'general', banner: 'MOVIETONE-ISH NEWSREEL',
          headline: ev.city.name + ' SURVIVES!?',
          body: PAMPHLET_LINES[Math.floor(Math.random() * PAMPHLET_LINES.length)],
          auto: 5,
        }, 1);
      }
      break;

    case 'hqHit':
      shake(fx, 1.4, 9);
      nukeBloom(fx, ev.x, ev.y, 80, true);
      flash(fx, 0.9, 0.8, WHITE);
      audio.play('doomsday');
      break;

    case 'gameOver':
      banner('THE FREE WORLD HAS BEEN CANCELLED', RED, 8);
      break;

    case 'landed':
      if (ev.city && ev.city.alive) chatter('landed', 0.2, { CITY: ev.city.name });
      break;

    case 'restock':
      audio.play('restock');
      break;

    case 'replaced':
      app.tele.say('congress', 'A REPLACEMENT JET HAS ARRIVED. TRY TO KEEP THIS ONE.');
      break;

    case 'bigReady':
      audio.play('bigReady');
      app.armedUntil = 0;
      if (ev.id === 'doomsday') {
        banner('THE DOOMSDAY CHARGE IS WARM', RED, 6);
        queueCard({
          style: 'memo', who: 'general', banner: 'THE FORM YOU SIGNED', headline: 'THE DOOMSDAY CHARGE IS WARM',
          body: 'SHIELDS ARE DOWN, SON. ONE BUTTON AND IT IS ALL OVER. ALL OF IT. OR BE A HERO THE SLOW WAY.',
        }, 0.6);
      } else {
        say('bigReady');
        banner(BIG[ev.id].name + ' IS LOADED', AMBER, 3);
        if (once('big')) {
          queueCard({
            style: 'memo', who: 'general', banner: 'CONGRESS PAID UP', headline: 'THE BIG RED BUTTON',
            body: 'IT IS LOADED! CLICK IT TO LIFT THE COVER, CLICK AGAIN TO FIRE. OR PRESS X TWICE. SAVE IT OR SPEND IT.',
          }, 0.5);
        }
      }
      break;

    case 'bigFire':
      banner(BIG[ev.id].name + '!', ev.id === 'doomsday' ? RED : AMBER, 2.6);
      shake(fx, 0.4, 3);
      flash(fx, 0.2, 0.45, ev.id === 'degauss' ? CYAN : AMBER);
      if (ev.id === 'doomsday') {
        flash(fx, 1.4, 0.95, WHITE);
        shake(fx, 2.2, 10);
        nukeBloom(fx, SCOPE.cx, SCOPE.cy, 170, true);
        audio.play('doomsday');
      } else audio.play(ev.id);
      break;

    case 'coffee':
      audio.play('coffee');
      banner('COFFEE. THE WORLD SLOWS DOWN.', AMBER, 2);
      break;

    case 'ping':
      audio.play('ping');
      app.pingAt = app.now;
      break;

    case 'gagStart':
      audio.play(GAG_SOUND[ev.gag.type]);
      say(ev.gag.type, { N: ev.gag.tube + 1 });
      break;

    case 'gagFix': {
      const type = ev.gag.type;
      app.smackAge = 0;
      audio.play(type === 'moth' ? 'splat' : type === 'tube' ? 'tubePop' : 'thwack');
      shake(fx, 0.2, type === 'roll' ? 5 : 2);
      const perfect = ev.gag.perfect;
      callout(fx, SCOPE.cx, SCOPE.cy - 40, perfect ? 'PERFECT SMACK! +500' : type === 'moth' ? 'SPLAT! +100' : 'FIXED +100',
        perfect ? WHITE : AMBER, perfect ? 2 : 1, 1.6);
      say(type === 'moth' ? 'bugDown' : 'thwack');
      break;
    }

    case 'gagGone':
      say('gagGone');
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
      callout(fx, ev.x, ev.y, 'IT LEFT. EMBARRASSED.', PINK, 1, 2.4);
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

    case 'soviet':
      audio.play('soviet');
      banner('MISSILES FROM THE EAST... HELPING?!', CYAN, 4.5);
      say('soviet');
      break;

    case 'bossDown':
      audio.play('bossDown');
      nukeBloom(fx, ev.x, ev.y, 44, true);
      for (let i = 0; i < 6; i++) boom(fx, ev.x + (Math.random() - 0.5) * 70, ev.y + (Math.random() - 0.5) * 70, 12 + Math.random() * 14);
      flash(fx, 0.5, 0.6, WHITE);
      shake(fx, 0.9, 7);
      callout(fx, ev.x, ev.y - 30, BOSSES[ev.id].name + ' DOWN! +1500', WHITE, 2, 2.6);
      say('bossDown');
      break;

    case 'nightClear':
      audio.play('winTune');
      banner('SHIFT OVER. THE CITIES ARE STILL THERE-ISH.', AMBER, 6);
      break;

    case 'win':
      audio.play('winTune');
      flash(fx, 0.8, 0.5, WHITE);
      banner('THAT WAS THE WHOLE WEEK. YOU DID IT.', AMBER, 8);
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
  if (fresh !== null) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 5;
    chatter('attack', 0.6, { CITY: fresh === -2 ? 'DETROIT' : g.cities[fresh].name });
  } else if (now.size && app.now > app.klaxonAt) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 5;
  }
}

// The line along the bottom of the scope: what to do right now.
function coach() {
  const g = app.g;
  if (g.phase === 'lost' || g.phase === 'won') return '';
  if (g.gag && g.gag.age > 1) return GAG_HINT[g.gag.type];
  if (app.note && app.now < app.note.until) return app.note.text;
  const boss = g.phase === 'boss' && g.boss && !g.boss.done ? g.boss.id : null;
  if (boss === 'geese' && !g.tracks.some((t) => t.vis === 'GOOSE') && g.charges.ping) return 'GEESE WOBBLE. PING (V) SHOWS WHICH IS WHICH';
  if (boss === 'hen') return 'MISSILES STOP EGGS. THE HEN STOPS LAYING';
  if ((boss === 'spinner' || boss === 'mothership') && g.tracks.some((t) => t.shield)) return 'SHOOT THE GUARDS TO DROP THE SHIELD';
  if (g.night > 1) return '';
  if (g.call) return 'THE PHONE! CLICK AN ANSWER, OR PRESS Y / N';
  const t = selectedTrack(g);
  if (t) {
    const b = belief(t);
    if (!t.iff && !t.vis) return '';
    if (fighterOn(g, t.id) || missilesOn(g, t.id).length) return 'COVERED. ON TO THE NEXT ONE';
    if (b === 'friend') return 'FRIEND. LEAVE IT ALONE';
    if (t.iff === 'GARBLED' && !t.vis) return 'DOUBTFUL: SEND A FIGHTER TO LOOK';
    if (missileOption(g, t).reason === 'RANGE') return 'MISSILE OUT OF RANGE: WAIT, OR SEND A JET';
    return 'HOSTILE: PICK A WEAPON, OR RIGHT-CLICK IT';
  }
  if (g.tracks.some((o) => isVisible(g, o) && !o.iff && !o.vis && !fighterOn(g, o.id) && !missilesOn(g, o.id).length)) {
    return 'CLICK A BLIP TO ASK WHO IT IS';
  }
  return '';
}

function musicFor() {
  if (app.screen === 'night' || app.screen === 'decision' || app.screen === 'pick') return 'lounge';
  if (app.screen !== 'play' || app.paused) return null;
  const g = app.g;
  if (g.phase !== 'boss' || !g.boss || g.boss.done) return null;
  return g.boss.id === 'spinner' || g.boss.id === 'mothership' ? 'weird' : 'march';
}

function step(dt) {
  app.now += dt;
  app.age += dt;
  app.smackAge += dt;
  if (app.scoreBump > 0) app.scoreBump -= dt;
  if (app.screen === 'pick') app.pick.age += dt;
  if (app.screen === 'night') app.tele.update(dt);
  if (app.screen !== 'play' || app.paused) return;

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

  if ((g.night >= 4) && app.now > app.mimicAt) {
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
  const g = app.g;
  if (app.screen === 'title') drawTitle(app.now, app.mouse);
  else if (app.screen === 'night') drawNight(g.night, app.nightNotes, app.age);
  else if (app.screen === 'decision') drawDecision(g.night, app.mouse, app.age);
  else if (app.screen === 'pick') drawPickScreen(app.pick, rectAt(cardRects(app.pick.cards.length), app.mouse.x, app.mouse.y));
  else if (app.screen === 'end') drawReport(app.report, app.now, app.age);
  else {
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
    if (app.card) drawCard(app.card, app.now);
    if (app.paused) drawPause(audio.isMuted(), app.mouse, app.confirmQuit);
    if (!app.card && !app.paused) [ox, oy] = shakeOffset(app.fx);
    tear = app.fx.tear;
  }
  if (app.mouse.x >= 0) drawCursor(app.mouse.x, app.mouse.y);
  const violet = g && g.night >= 4 && app.screen !== 'end' && app.screen !== 'title';
  present(ox, oy, violet ? 'violet' : 'green', tear);
}

// ---------------------------------------------------------------- input

function doAction(action) {
  const g = app.g;
  const t = selectedTrack(g);
  if (action === 'recall') {
    const f = selectedFighter(g) || (t && fighterOn(g, t.id));
    if (f && recallFighter(g, f)) g.selected = null;
    else {
      audio.play('deny');
      note('TO RECALL: SELECT THE FIGHTER OR ITS TARGET');
    }
  } else if (!t) {
    audio.play('deny');
    note('SELECT A TRACK FIRST: CLICK ONE OR PRESS TAB', 2.5);
  } else {
    const launched = action === 'fighter' ? launchFighter(g, t) : launchMissile(g, t);
    // Close the menu after a launch so the scope is clear again.
    if (launched) g.selected = null;
  }
  drainEvents();
}

function toy(which) {
  const g = app.g;
  if (g.gag && g.gag.type === 'abduct' && g.gag.item === 'toys') {
    audio.play('deny');
    banner('THE SAUCER HAS YOUR TOYS. CLICK IT!', RED, 2.5);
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
    banner('THE BUTTON IS NOT FUNDED YET', AMBER, 2);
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
        if (g.gag && g.gag.type === 'tube') banner('THAT TUBE WAS FINE. THE HOT ONE!', AMBER, 1.8);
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
  if (!hit || hit.type === 'close') {
    g.selected = null;
  } else if (hit.type === 'menu') {
    doAction(hit.action);
  } else if (hit.type === 'gag') {
    fixGag(g);
  } else if (hit.type === 'track') {
    const f = selectedFighter(g);
    const t = trackById(g, hit.id);
    if (f && t && !fighterOn(g, t.id) && !t.shield && t.kind !== 'egg') {
      sendFighter(g, f, t);
      handle({ type: 'retarget', fighter: f, track: t });
      g.selected = null;
    } else {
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
  if (app.screen === 'title') {
    const i = rectAt(titleButtons, x, y);
    if (i >= 0) newRun(i);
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
    else if (i === 2) {
      if (app.confirmQuit) toTitle();
      else app.confirmQuit = true;
    }
  } else if (app.g.phase !== 'lost' && app.g.phase !== 'won') {
    const hit = panelHit(app.g, x, y);
    if (hit) panelClick(hit);
    else scopeClick(x, y);
  }
}

// Right button: a missile at whatever is under the crosshair, no questions.
function rightClick(x, y) {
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
window.addEventListener('mousedown', (e) => {
  const first = audio.audioState() === 'none';
  audio.unlock();
  // the context needs a moment before the first tune will sound
  if (first && app.screen === 'title') setTimeout(() => { if (app.screen === 'title') audio.play('titleTune', 5); }, 120);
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
  if (app.screen === 'title') {
    if (digit >= 0 && digit < 3) newRun(digit);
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
    case '1': case 'f': doAction('fighter'); break;
    case '2': case 'b': doAction('missile'); break;
    case 'r': doAction('recall'); break;
    case 'c': toy('coffee'); break;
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
  audio.unlock();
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
    audio,
    drain: drainEvents,
    api: {
      spawnTrack, startNight, startGag, startCall, spawnBoss, loadBig, fireBig, nuclearBlast,
      applyUpgrade, shownPos, computeThreats, select, fixGag, CALLS,
    },
  };
}
