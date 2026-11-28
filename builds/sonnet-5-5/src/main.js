// Entry point: fixed-timestep loop, scaling, input, state machine, and the glue that
// turns simulation events into sound, callouts, teletype chatter and cards.
// Plan: plans/plan-v3-focus-weapons.md (see ../BUILD_NOTES.md).

import { W, H, AMBER, createPresenter } from './render.js';
import { createTeletype, pickLine, CITY_PUNCHLINES, PAMPHLET_LINES } from './text.js';
import {
  SCOPE, createGame, updateUnits, computeThreats, select, selectedTrack, selectedFighter,
  trackById, fighterOn, missileOn, launchFighter, launchMissile, recallFighter, sendFighter,
  missileOption, shownPos, isVisible, fighterName, missileName, spawnTrack, nuclearBlast,
} from './units.js';
import { createDirector, updateDirector, spawnBomberGroup, spawnAirliner, LEVEL_SECONDS } from './director.js';
import { SYSTEMS, createMachine, updateMachine, sendCrew, startFault } from './machine.js';
import { updateSweep, drawScope, drawCursor, hitTest, nextTrack } from './scope.js';
import {
  createFx, boom, nukeBloom, shake, callout, updateFx, shakeOffset,
} from './fx.js';
import { drawPanel } from './panel.js';
import { offerUpgrades, applyUpgrade, drawPickScreen, cardRects } from './upgrades.js';
import { drawTitle, drawCard, drawPause, drawReport, buildReport } from './screens.js';
import * as audio from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('screen');
const present = createPresenter(canvas);

// ---------------------------------------------------------------- scaling

// Whole-number scaling in device pixels when 2x or more fits; otherwise fill the window.
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const devW = window.innerWidth * dpr;
  const devH = window.innerHeight * dpr;
  let s = Math.min(devW / W, devH / H);
  if (Math.floor(s) >= 2) s = Math.floor(s);
  canvas.style.width = (W * s) / dpr + 'px';
  canvas.style.height = (H * s) / dpr + 'px';
  canvas.style.left = Math.max(0, Math.round((devW - W * s) / 2)) / dpr + 'px';
  canvas.style.top = Math.max(0, Math.round((devH - H * s) / 2)) / dpr + 'px';
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- state

const app = {
  screen: 'title',      // title | play | upgrade | over
  powered: false,
  g: null,
  m: null,
  paused: false,
  card: null,
  pending: [],          // cards waiting for their moment: {card, delay}
  pick: null,
  report: null,
  reportAge: 0,
  overT: 0,
  now: 0,
  mouse: { x: -99, y: -99 },
  hover: null,
  fx: createFx(),
  tele: createTeletype(),
  threats: [],
  critical: new Set(),
  klaxonAt: 0,
  chatterAt: 0,
  seen: new Set(),      // one-time briefings already shown this run
  note: null,           // short hint line: {text, until}
};

const rng = () => Math.random();
const once = (key) => (app.seen.has(key) ? false : (app.seen.add(key), true));

function say(key, vars) {
  const l = pickLine(key, rng, vars);
  if (l) app.tele.say(l.who, l.text);
}

// Idle chatter is rationed so important lines stay readable.
function chatter(key, chance = 0.6, vars) {
  if (app.now < app.chatterAt || Math.random() > chance) return;
  app.chatterAt = app.now + 5;
  say(key, vars);
}

const note = (text, seconds = 3.5) => { app.note = { text, until: app.now + seconds }; };

function queueCard(card, delay = 0) {
  app.pending.push({ card, delay });
}

function closeCard() {
  app.card = null;
}

function newRun() {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() % 2147483647);
  app.g = createGame(seed);
  app.m = createMachine(app.g);
  app.g.director = createDirector();
  app.fx = createFx();
  app.tele.reset();
  app.pending = [];
  app.card = null;
  app.pick = null;
  app.report = null;
  app.paused = false;
  app.threats = [];
  app.critical = new Set();
  app.seen = new Set();
  app.note = null;
  app.overT = 0;
  app.screen = 'play';
  for (const [who, text] of [
    ['general', 'SON, THE FREE WORLD IS A CIRCLE AND YOU ARE LOOKING AT IT.'],
    ['tech', 'S-SIR, ALL 49,000 TUBES ARE WARM. MOST OF THEM.'],
  ]) app.tele.say(who, text);
  queueCard({
    style: 'memo', who: 'general', banner: 'INCOMING CALL', headline: 'KEEP YOUR EYES ON THAT SCOPE',
    body: 'CLICK A BLIP AND IT TELLS YOU WHO IT IS. NO REPLY? SHOOT IT. GARBLED? SEND A FLYBOY TO LOOK. LOSE THREE CITIES AND YOU ARE FIRED, ALSO VAPORIZED.',
    sound: 'phone',
  });
}

function startBreak() {
  const g = app.g;
  const cards = offerUpgrades(g, g.level);
  if (!cards.length) {
    g.level++;
    callout(app.fx, SCOPE.cx, 90, 'LEVEL ' + g.level, AMBER, 2, 1.5);
    return;
  }
  g.selected = null;
  app.pick = { level: g.level, cards, age: 0 };
  app.screen = 'upgrade';
  audio.play('phone');
}

function choose(i) {
  const u = app.pick && app.pick.cards[i];
  if (!u || app.pick.age < 0.4) return;
  const g = app.g;
  applyUpgrade(g, app.m, u.id);
  g.level++;
  app.screen = 'play';
  app.pick = null;
  app.tele.say(u.from, u.memo);
  audio.play('upgrade');
  callout(app.fx, SCOPE.cx, 80, 'LEVEL ' + g.level, AMBER, 2, 1.5);
  callout(app.fx, SCOPE.cx, 104, u.name + ' IN SERVICE', AMBER, 1, 2.6);
}

function endRun() {
  app.report = buildReport(app.g);
  app.reportAge = 0;
  app.screen = 'over';
  audio.play('overTune');
}

// ---------------------------------------------------------------- events

const DENY = {
  RANGE: 'OUT OF MISSILE RANGE',
  EMPTY: 'NO MISSILES LEFT',
  SENT: 'ALREADY ON ITS WAY',
  NONE: 'NO FIGHTER FREE',
};

const FAULT_BRIEF = {
  tubes: {
    who: 'tech', headline: 'THE VACUUM TUBES ARE FAILING', sound: 'crackle', line: 'faultTubes',
    body: 'S-SIR, THE SWEEP IS GOING TO SLOW DOWN, SO THE BLIPS GET STALE. PRESS Q OR SPACE TO SEND A CREW, OR WAIT FOR IT TO BURN OUT. YOUR WEAPONS STILL WORK.',
  },
  core: {
    who: 'tech', headline: 'CORE MEMORY PARITY ALARM', sound: 'parity', line: 'faultCore',
    body: 'THE C-COMPUTER IS ABOUT TO LIE. IFF MAY SWAP FRIEND AND FOE, OR YOU WILL SEE GHOSTS. A PILOT\'S EYES ARE ALWAYS RIGHT. PRESS W OR SPACE TO SEND A CREW.',
  },
  modem: {
    who: 'operator', headline: 'A MODEM LINK IS DROPPING', sound: 'modem', line: 'faultModem',
    body: 'HONEY, WE ARE LOSING A RADAR SITE. THAT SLICE OF YOUR SCOPE WILL GO DARK. THE DOTTED WEDGE SHOWS WHERE. PRESS E OR SPACE AND I WILL SEND A MAN TO REDIAL.',
  },
};

function handle(ev) {
  const g = app.g;
  const fx = app.fx;
  switch (ev.type) {
    case 'spawn':
      if (ev.track.kind !== 'ghost') audio.play('tick', 0.2);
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
      callout(fx, b.x, b.y, ev.fighter.callsign + (ev.retask ? ' TURNING' : ' SCRAMBLE'));
      chatter('fighter', 0.5);
      break;
    }

    case 'retarget':
      audio.play('launchF');
      callout(fx, ev.fighter.x, ev.fighter.y, 'RETARGET ' + ev.track.num);
      break;

    case 'launchMissile':
      audio.play(ev.herc ? 'launchHerc' : 'launchM');
      boom(fx, ev.site.x, ev.site.y, 5);
      callout(fx, ev.site.x, ev.site.y, ev.herc ? 'HERCULES AWAY!' : 'BOMARC AWAY', AMBER, ev.herc ? 2 : 1);
      chatter('bomarc', 0.5);
      break;

    case 'deny': {
      audio.play('deny');
      const p = shownPos(ev.track);
      callout(fx, p.x, p.y + 24, DENY[ev.reason] || 'NO');
      if (ev.reason === 'EMPTY') chatter('noMissiles', 1);
      break;
    }

    case 'recall':
      audio.play('recall');
      callout(fx, ev.fighter.x, ev.fighter.y, 'RECALLED');
      break;

    case 'targetGone':
      callout(fx, ev.fighter.x, ev.fighter.y, 'TARGET GONE. RTB');
      break;

    case 'wasted':
      callout(fx, ev.x, ev.y, 'MISSILE WASTED');
      break;

    case 'visual': {
      audio.play('visual');
      const v = ev.track.vis;
      const p = ev.fighter;
      if (v === 'BOMBER') {
        callout(fx, p.x, p.y, 'PILOT: ENEMY BOMBER!', AMBER, 1, 1.4);
      } else if (v === 'AIRLINER') {
        const lied = ev.track.iff && ev.track.iff !== 'FRIEND';
        callout(fx, p.x, p.y, lied ? 'AIRLINER! GOOD THING YOU LOOKED' : 'AIRLINER. HOLD FIRE.', AMBER, 1, 3);
        say('visualFriend');
      } else {
        callout(fx, p.x, p.y, 'PILOT: NOTHING THERE', AMBER, 1, 3);
        say('visualGhost');
      }
      break;
    }

    case 'observed':
      audio.play('tick', 0.3);
      break;

    case 'straining':
      callout(fx, ev.fighter.x, ev.fighter.y, 'CLIMBING... CLIMBING...', AMBER, 1, 2.2);
      break;

    case 'cantClimb':
      audio.play('cantClimb');
      callout(fx, ev.fighter.x, ev.fighter.y, 'HE IS WAY UP THERE!', AMBER, 2, 1.5);
      callout(fx, ev.fighter.x, ev.fighter.y + 26, 'FAST BOMBERS NEED A MISSILE', AMBER, 1, 3);
      say('cantClimb');
      break;

    case 'kill': {
      boom(fx, ev.x, ev.y, 12);
      if (ev.by !== 'hercules') {
        audio.play('boom', 0.08);
        const word = ev.track.kind === 'fast' ? 'FAST MOVER DOWN!' : 'SPLASH!';
        callout(fx, ev.x, ev.y, word + ' +' + ev.pts);
        chatter(ev.by === 'fighter' ? 'fighterKill' : 'kill', 0.7);
      }
      break;
    }

    case 'scandal':
      boom(fx, ev.x, ev.y, 14);
      audio.play('boom');
      audio.play('scandal');
      shake(fx, 0.35, 2);
      callout(fx, ev.x, ev.y, 'THAT WAS AN AIRLINER! ' + ev.pts, AMBER, 2, 1.5);
      say('scandal');
      queueCard({
        style: 'scandal', who: 'congress', banner: 'SCANDAL!  SCANDAL!  SCANDAL!',
        headline: 'YOU SHOT DOWN AN AIRLINER',
        body: pickLine('scandal', rng).text + ' SETTLEMENT: $19,000,000. SCORE: -1000.',
        auto: 6,
      }, 1.2);
      break;

    case 'ghostGone':
      if (ev.by !== 'fighter') {
        boom(fx, ev.x, ev.y, 7);
        callout(fx, ev.x, ev.y, 'HIT NOTHING. A GHOST.', AMBER, 1, 2.5);
        say('visualGhost');
      }
      break;

    case 'friendlyFire':
      boom(fx, ev.x, ev.y, 10);
      callout(fx, ev.x, ev.y, 'THAT WAS YOUR OWN JET! -300', AMBER, 1, 3);
      say('friendlyFire');
      break;

    case 'nuke': {
      nukeBloom(fx, ev.x, ev.y, 24);
      audio.play('nuke');
      const word = ev.bombers >= 3 ? 'TRIPLE!!!' : ev.bombers === 2 ? 'TWO FOR ONE!'
        : ev.bombers === 1 ? 'VAPORIZED!' : 'BEAUTIFUL. AND POINTLESS.';
      callout(fx, ev.x, ev.y - 22, word, AMBER, ev.bombers ? 3 : 1, 1.5);
      if (ev.bombers) chatter('kill', 1);
      if (once('nuke')) {
        queueCard({
          style: 'memo', who: 'general', banner: 'THE W31 PERFORMS', headline: 'I HAVE NEVER FELT SO ALIVE',
          body: 'DID YOU SEE THAT BLOOM? REMEMBER, SHE DOES NOT CARE WHOSE PLANE IT IS. CHECK THE DASHED CIRCLE BEFORE YOU PULL THE TRIGGER, SON.',
          auto: 7, sound: 'phone',
        }, 2.2);
      }
      break;
    }

    case 'raid':
      audio.play('raid');
      note('RAID! THREE BOMBERS IN FORMATION');
      app.tele.say('general', 'A WHOLE FORMATION! THEY BROUGHT FRIENDS!');
      if (once('raid')) {
        queueCard({
          style: 'memo', who: 'general', banner: 'FLASH TRAFFIC', headline: 'HERE COMES A RAID',
          body: 'THREE OF THEM FLYING WINGTIP TO WINGTIP. EACH ONE NEEDS ITS OWN SHOT, UNLESS SOMEBODY BOUGHT YOU A NUCLEAR MISSILE.',
          auto: 8, sound: 'phone',
        }, 0.4);
      }
      break;

    case 'fastBomber':
      audio.play('raid');
      note('FAST MOVER! CHECK ITS TAG');
      if (once('fast')) {
        queueCard({
          style: 'memo', who: 'general', banner: 'FLASH TRAFFIC', headline: 'FAST MOVER AT 60,000 FEET',
          body: g.ups.has('f106')
            ? 'HE IS QUICK AND HE IS HIGH. YOUR NEW F-106 CAN CATCH HIM. A MISSILE CAN TOO.'
            : 'READ THE TAG: BIG SPEED, BIG ALTITUDE. THE F-102 CANNOT CLIMB TO HIM. PUT A MISSILE ON HIM THE MOMENT HE IS IN RANGE.',
          sound: 'phone',
        }, 0.6);
      }
      break;

    case 'cityHit':
      shake(fx, 0.7, 5);
      boom(fx, ev.x, ev.y, 18);
      audio.play('cityHit');
      if (ev.lost) {
        app.tele.say('operator', 'THE LINE TO ' + ev.city.name + ' HAS GONE VERY QUIET.');
        queueCard({
          style: 'newsreel', who: 'congress', banner: 'MOVIETONE-ISH NEWSREEL',
          headline: ev.city.name + ' IS GONE',
          body: (CITY_PUNCHLINES[ev.city.name] || '') + ' CITIES LOST: ' + g.stats.citiesLost + ' OF 3.',
          auto: 5.5,
        }, 0.9);
      } else {
        queueCard({
          style: 'newsreel', who: 'general', banner: 'MOVIETONE-ISH NEWSREEL',
          headline: ev.city.name + ' SURVIVES!?',
          body: PAMPHLET_LINES[Math.floor(Math.random() * PAMPHLET_LINES.length)],
          auto: 4.5,
        }, 0.9);
      }
      break;

    case 'landed':
      if (ev.city && ev.city.alive) chatter('landed', 0.25, { CITY: ev.city.name });
      break;

    case 'restock':
      audio.play('tick');
      break;

    case 'replaced':
      app.tele.say('congress', 'A REPLACEMENT JET HAS ARRIVED. TRY TO KEEP THIS ONE.');
      break;

    case 'faultWarn': {
      const f = ev.fault;
      const b = FAULT_BRIEF[f.type];
      audio.play(b.sound);
      say(b.line, { SITE: f.site });
      if (once('fault-' + f.type)) {
        queueCard({
          style: 'memo', who: b.who, banner: 'MACHINE TROUBLE - 4 SECOND WARNING',
          headline: b.headline, body: b.body, sound: b.sound,
        }, 0.4);
      }
      break;
    }

    case 'faultActive': {
      const f = ev.fault;
      const words = [];
      if (f.modes.includes('slow')) words.push('SWEEP SLOWED');
      if (f.modes.includes('jitter')) words.push('PICTURE JITTERS');
      if (f.modes.includes('iff')) words.push('IFF IS LYING');
      if (f.modes.includes('ghost')) words.push('GHOSTS ON SCOPE');
      if (f.modes.includes('blind')) words.push('SECTOR BLIND');
      callout(fx, SCOPE.cx, 46, words.join(' + '), AMBER, 2, 1.5);
      audio.play(f.type === 'tubes' ? 'crackle' : f.type === 'core' ? 'parity' : 'modem');
      break;
    }

    case 'faultFixed':
      audio.play('fixed');
      callout(fx, 50, 262, SYSTEMS[ev.fault.type].name + ' REPAIRED');
      say('fixed');
      break;

    case 'faultExpired':
      callout(fx, 50, 262, SYSTEMS[ev.fault.type].name + ' RECOVERED');
      chatter('expired', 0.8);
      break;

    case 'crewSent':
      audio.play('crew');
      callout(fx, 50, 262, 'CREW TO ' + SYSTEMS[ev.fault.type].name);
      break;

    case 'crewDeny':
      audio.play('deny');
      callout(fx, 50, 262, ev.reason);
      break;

    case 'busySignal':
      audio.play('busy');
      callout(fx, 50, 262, 'BUSY SIGNAL! REDIALING');
      say('busy');
      break;

    case 'relayHeld':
      say('relayHeld');
      break;

    case 'gameOver':
      note('THE FREE WORLD HAS BEEN CANCELLED', 6);
      break;

    default:
      break;
  }
}

function drainEvents() {
  const g = app.g;
  // Handlers never emit, but the list is swapped out first to be safe.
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
    app.klaxonAt = app.now + 4.5;
    chatter('attack', 0.7, { CITY: g.cities[fresh].name });
  } else if (now.size && app.now > app.klaxonAt) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 4.5;
  }
}

// Coaching along the bottom of the scope during the first, calm minute or two.
function coach() {
  const g = app.g;
  if (app.note && app.now < app.note.until) return app.note.text;
  if (g.level > 1 && !(g.level === 2 && g.time < 90)) return '';
  const t = selectedTrack(g);
  if (t) {
    if (!t.iff && !t.vis) return '';
    if (fighterOn(g, t.id) || missileOn(g, t.id)) return 'COVERED. TAB FOR THE NEXT TRACK';
    if (t.vis === 'AIRLINER' || (t.iff === 'FRIEND' && !g.effects.iffCorrupt)) return 'FRIEND. LEAVE IT ALONE (ESC)';
    if (t.iff === 'GARBLED' || g.effects.iffCorrupt) return 'DOUBTFUL: PRESS 1 AND LET A PILOT LOOK';
    if (missileOption(g, t).reason === 'RANGE') return 'MISSILE OUT OF RANGE: WAIT, OR PRESS 1';
    return 'HOSTILE: PRESS 2 (MISSILE) OR 1 (FIGHTER)';
  }
  if (g.tracks.some((o) => isVisible(g, o) && !o.iff && !o.vis && !fighterOn(g, o.id) && !missileOn(g, o.id))) {
    return 'CLICK A BLIP, OR PRESS TAB';
  }
  return '';
}

function step(dt) {
  app.now += dt;
  if (app.screen === 'upgrade') {
    app.pick.age += dt;
    return;
  }
  if (app.screen === 'over') {
    app.reportAge += dt;
    return;
  }
  if (app.screen !== 'play' || app.paused) return;

  const g = app.g;
  if (app.tele.update(dt)) audio.play('tick', 0.09);

  if (app.card) {
    // The game is paused while a card is up.
    app.card.age += dt;
    if (app.card.auto && app.card.age > app.card.auto) closeCard();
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

  if (g.over) {
    drainEvents();
    app.overT += dt;
    if (!app.pending.length && app.overT > 1.2) endRun();
    return;
  }

  updateDirector(g, g.director, dt);
  updateMachine(g, app.m, dt);
  updateUnits(g, dt);
  updateSweep(g, dt);
  drainEvents();

  app.threats = computeThreats(g);
  updateAlarms();

  // Let go of a track that has been dark for a long while.
  const sel = selectedTrack(g);
  if (sel && sel.paints.length && g.time - sel.paints[0].t > g.sweepPeriod * 2.5) g.selected = null;

  if (!g.over && g.time >= g.level * LEVEL_SECONDS && !app.pending.length) startBreak();
}

// ---------------------------------------------------------------- draw

function draw() {
  let ox = 0;
  let oy = 0;
  if (app.screen === 'title') {
    drawTitle(app.now, app.powered);
  } else if (app.screen === 'play') {
    const g = app.g;
    drawScope(g, app.m, {
      now: app.now, mouse: app.mouse, hover: app.hover, fx: app.fx,
      threats: app.threats, hint: coach(),
    });
    drawPanel(g, app.m, app.tele, app.now);
    if (app.card) drawCard(app.card, app.now);
    if (app.paused) drawPause(audio.isMuted());
    if (!app.card && !app.paused) [ox, oy] = shakeOffset(app.fx);
  } else if (app.screen === 'upgrade') {
    drawPickScreen(app.pick, cardAt(app.mouse.x, app.mouse.y));
  } else {
    drawReport(app.report, app.now, app.reportAge);
  }
  if (app.mouse.x >= 0) drawCursor(app.mouse.x, app.mouse.y);
  present(ox, oy);
}

function cardAt(x, y) {
  if (!app.pick) return -1;
  return cardRects(app.pick.cards.length).findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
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

function crew(type) {
  sendCrew(app.g, app.m, type);
  drainEvents();
}

function startOrPower() {
  if (!app.powered) {
    app.powered = true;
    audio.play('titleTune');
    // the context may need a moment to start running
    setTimeout(() => audio.play('titleTune', 5), 120);
  } else newRun();
}

function pointer(e) {
  const r = canvas.getBoundingClientRect();
  app.mouse.x = ((e.clientX - r.left) / r.width) * W;
  app.mouse.y = ((e.clientY - r.top) / r.height) * H;
  const inside = app.mouse.x >= 0 && app.mouse.y >= 0 && app.mouse.x < W && app.mouse.y < H;
  if (!inside) app.mouse.x = app.mouse.y = -99;
}

function click(x, y) {
  if (app.screen === 'title') {
    startOrPower();
  } else if (app.screen === 'upgrade') {
    const i = cardAt(x, y);
    if (i >= 0) choose(i);
  } else if (app.screen === 'over') {
    if (app.reportAge > 2) newRun();
  } else if (app.card) {
    if (app.card.age > 0.5) closeCard();
  } else if (!app.paused && !app.g.over) {
    const g = app.g;
    const hit = hitTest(g, app.m, x, y);
    if (!hit || hit.type === 'close') {
      g.selected = null;
    } else if (hit.type === 'menu') {
      doAction(hit.action);
    } else if (hit.type === 'chip') {
      crew(hit.system);
    } else if (hit.type === 'track') {
      const f = selectedFighter(g);
      const t = trackById(g, hit.id);
      if (f && t && !fighterOn(g, t.id)) {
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
}

canvas.addEventListener('mousemove', (e) => {
  pointer(e);
  if (app.screen === 'play' && !app.paused && !app.card) {
    app.hover = hitTest(app.g, app.m, app.mouse.x, app.mouse.y);
  }
});
canvas.addEventListener('mouseleave', () => { app.mouse.x = app.mouse.y = -99; });
window.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (e.button !== 0) return;
  pointer(e);
  click(app.mouse.x, app.mouse.y);
});
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (app.screen === 'play' && app.g) app.g.selected = null;
});

function key(k, shift = false) {
  if (k === 'm') {
    audio.toggleMute();
    return true;
  }
  const go = k === 'enter' || k === ' ';
  if (app.screen === 'title') {
    if (go) startOrPower();
    return go;
  }
  if (app.screen === 'upgrade') {
    if (k === '1' || k === '2' || k === '3') choose(Number(k) - 1);
    return true;
  }
  if (app.screen === 'over') {
    if (go && app.reportAge > 2) newRun();
    return go;
  }
  if (app.card) {
    if ((go || k === 'escape') && app.card.age > 0.5) closeCard();
    return true;
  }
  if (k === 'p') {
    app.paused = !app.paused;
    return true;
  }
  if (app.paused || app.g.over) return false;

  const g = app.g;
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
    case 'q': crew('tubes'); break;
    case 'w': crew('core'); break;
    case 'e': crew('modem'); break;
    case ' ': crew(null); break;
    default: return false;
  }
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
    if (app.screen === 'play' && !app.g.over) app.paused = true;
    audio.suspend();
  } else audio.resume();
});

// ---------------------------------------------------------------- loop

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function frame(t) {
  acc += Math.min(0.25, (t - last) / 1000);
  last = t;
  while (acc >= STEP) {
    step(STEP);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks, only with ?debug in the address.
if (params.has('debug')) {
  window.__sage = {
    app,
    step(seconds) {
      for (let i = 0; i < Math.round(seconds / STEP); i++) step(STEP);
      draw();
    },
    draw,
    key,
    click,
    newRun,
    startBreak,
    endRun,
    audio,
    drain: drainEvents,
    api: {
      spawnTrack, spawnBomberGroup, spawnAirliner, startFault, sendCrew, select, nuclearBlast,
      applyUpgrade, shownPos, computeThreats, launchFighter, launchMissile, fighterName, missileName,
    },
  };
}
