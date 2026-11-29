// Entry point: fixed-timestep loop, scaling, input, state machine, and the glue that
// turns simulation events into sound, callouts, teletype chatter and cards.
// Plan: plans/plan-v5-plain-terms.md (see ../BUILD_NOTES.md).
//
// Each frame is drawn in three passes onto one canvas at device resolution:
//   1. the analog scope (smooth, full resolution, P7 phosphor)
//   2. the VGA layer (768x480, 16 colors, scaled with smoothing off)
//   3. analog details that sit on the console: nixie tubes and card-art traces

import { W, H, C, CLEAR, clear as vgaClear, createPresenter } from './vga.js';
import { createTeletype, pickLine, CITY_PUNCHLINES, PAMPHLET_LINES } from './text.js';
import {
  SCOPE, TUNE, select, selectedTrack, selectedFighter, selectedGround, trackById, fighterOn, missileOn,
  launchFighter, launchMissile, recallFighter, sendFighter, missileOption, shownPos, isVisible,
  fighterName, missileName, spawnTrack, nuclearBlast, hostileCritical, goalObj, beliefOf, computeThreats,
} from './units.js';
import { createSim, stepSim, levelDue } from './sim.js';
import { spawnSingle, spawnRaid, spawnCarrier, spawnAirliner, spawnSleigh, LEVEL_SECONDS } from './director.js';
import { SYSTEMS, sendCrew, sendCrewToSite, startFault, faultOf, crewFree } from './machine.js';
import { unlocatedStatic } from './threats.js';
import { createAnalog, drawScope, drawTitleScope, traceArt } from './analog.js';
import { drawScopeVga, drawCursor, hitTest, nextTrack } from './scope.js';
import { createFx, boom, nukeBloom, shake, callout, updateFx, shakeOffset } from './fx.js';
import { drawPanel, nixieSpots } from './panel.js';
import { nixieRow } from './nixie.js';
import { offerUpgrades, applyUpgrade } from './upgrades.js';
import { drawPickScreen, cardRects, artSpots, TRACE_SECONDS } from './pick.js';
import {
  drawTitle, drawCard, drawPause, drawReport, buildReport, TITLE_SCOPE, REPORT_SCORE,
} from './screens.js';
import * as audio from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d', { alpha: false });
const vga = createPresenter(document);
const A = createAnalog();
const view = { s: 1 };

// ---------------------------------------------------------------- scaling

// Whole-number scaling in device pixels when 2x or more fits; otherwise fit the window.
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const devW = window.innerWidth * dpr;
  const devH = window.innerHeight * dpr;
  let s = Math.min(devW / W, devH / H);
  if (Math.floor(s) >= 2) s = Math.floor(s);
  view.s = s;
  canvas.width = Math.round(W * s);
  canvas.height = Math.round(H * s);
  canvas.style.width = canvas.width / dpr + 'px';
  canvas.style.height = canvas.height / dpr + 'px';
  canvas.style.left = Math.max(0, Math.round((devW - canvas.width) / 2)) / dpr + 'px';
  canvas.style.top = Math.max(0, Math.round((devH - canvas.height) / 2)) / dpr + 'px';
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
  klaxonAt: 0,
  hissAt: 0,
  idleAt: 0,
  chatterAt: 0,
  seen: new Set(),      // one-time briefings already shown this run
  note: null,           // short hint line: {text, until}
  offlineSaid: 0,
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

function newRun() {
  const seed = params.has('seed') ? Number(params.get('seed')) : (Date.now() % 2147483647);
  const { g, m } = createSim(seed);
  app.g = g;
  app.m = m;
  app.fx = createFx();
  app.tele.reset();
  app.pending = [];
  app.card = null;
  app.pick = null;
  app.report = null;
  app.paused = false;
  app.seen = new Set();
  app.note = null;
  app.overT = 0;
  app.idleAt = app.now + 40;
  app.screen = 'play';
  for (const [who, text] of [
    ['general', 'SON, THE FREE WORLD IS A CIRCLE AND YOU ARE LOOKING AT IT.'],
    ['tech', 'S-SIR, ALL 49,000 TUBES ARE WARM. MOST OF THEM.'],
  ]) app.tele.say(who, text);
  queueCard({
    style: 'memo', who: 'general', banner: 'INCOMING CALL', headline: 'KEEP YOUR EYES ON THAT SCOPE',
    body: 'CLICK A BLIP AND IT TELLS YOU WHO IT IS. NO REPLY? SHOOT IT. GARBLED? SEND A FLYBOY TO LOOK. SHOTS CAN MISS, SO WATCH THE BLIP. WHEN THE TROUBLE LAMP LIGHTS, FIGURE OUT WHAT BROKE. LOSE THREE CITIES AND YOU ARE FIRED, ALSO VAPORIZED.',
    sound: 'phone',
  });
}

function startBreak() {
  const g = app.g;
  const cards = offerUpgrades(g, g.level);
  if (!cards.length) {
    g.level++;
    callout(app.fx, SCOPE.cx, 120, 'LEVEL ' + g.level, C.AMBER, true, 1.5);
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
  callout(app.fx, SCOPE.cx, 120, 'LEVEL ' + g.level, C.AMBER, true, 1.5);
  callout(app.fx, SCOPE.cx, 150, u.name + ' IN SERVICE', C.AMBER, false, 2.6);
}

function endRun() {
  app.report = buildReport(app.g);
  app.reportAge = 0;
  app.screen = 'over';
  audio.play('overTune');
}

// ---------------------------------------------------------------- briefings

const DENY = {
  RANGE: 'OUT OF MISSILE RANGE',
  EMPTY: 'NO MISSILES LEFT',
  SENT: 'ALREADY ON ITS WAY',
  NONE: 'NO FIGHTER FREE',
  BASE: 'FIGHTER BASE IS OUT',
  SITE: 'MISSILE SITE IS OUT',
  FAST: 'FIGHTERS CAN\'T CATCH IT',
};

const FAULT_BRIEF = {
  tubes: {
    who: 'tech', sound: 'crackle', illus: 'tubes',
    headline: 'THIS IS WHAT A TUBE FAULT LOOKS LIKE',
    body: 'THE SWEEP SLOWS DOWN AND THE TRACE DIMS AND FLICKERS. LATER ON THE BLIPS JITTER. LISTEN FOR THE CRACKLE. PRESS Q TO SEND A CREW, BUT THE SWEEP STOPS DEAD WHILE THEY WORK, SO PICK A QUIET MOMENT. IT WILL NOT FIX ITSELF.',
  },
  core: {
    who: 'tech', sound: 'parity', illus: 'core',
    headline: 'THIS IS WHAT A CORE FAULT LOOKS LIKE',
    body: 'SOME IFF ANSWERS COME BACK WRONG, AND ASKING TWICE CAN GET TWO DIFFERENT ANSWERS. GHOST TRACKS APPEAR. LISTEN FOR PARITY BEEPS. PRESS W TO SEND A CREW: THE COMPUTER GOES OFFLINE WHILE THEY WORK. NO IFF, NO ALARMS, AND IT FORGETS EVERY ANSWER.',
  },
  modem: {
    who: 'operator', sound: 'modem', illus: 'modem',
    headline: 'THIS IS WHAT A MODEM FAULT LOOKS LIKE',
    body: 'ONE RADAR SITE\'S LINE GARBLES, HONEY. BLIPS IN ITS WEDGE SHOW UP LATE OR NOT AT ALL, AND THE WEDGE SHIMMERS. LISTEN FOR THE SQUEAL. PRESS E AND I WILL REDIAL, BUT THAT WEDGE GOES DARK WHILE I DO.',
  },
};

const INTRO = {
  fast: (g) => ({
    headline: 'FAST MOVER AT 60,000 FEET',
    body: g.ups.has('f106')
      ? 'HE IS QUICK AND HE IS HIGH. YOUR NEW F-106 CAN CATCH HIM. A MISSILE CAN TOO.'
      : 'READ THE TAG: BIG SPEED, BIG ALTITUDE. THE F-102 CANNOT CLIMB TO HIM. PUT A MISSILE ON HIM THE MOMENT HE IS IN RANGE.',
  }),
  raid: () => ({
    headline: 'A RAID THAT SPLITS',
    body: 'THREE OF THEM, WINGTIP TO WINGTIP. RIGHT NOW ONE BIG BLAST WOULD GET THE LOT. PART WAY IN THEY BREAK UP AND FAN OUT THREE WAYS, AND THEN EACH ONE NEEDS ITS OWN SHOT. EARLY IS CHEAP. LATE IS EXPENSIVE.',
  }),
  static: () => ({
    headline: 'A STATIC BOMBER',
    body: 'HE PAINTS NO BLIP. HE HIDES IN A WEDGE OF FUZZ, AND SO DOES ANYBODY BEHIND HIM. EACH OUTLYING RADAR DRAWS A FAINT LINE THROUGH HIM. WHERE THE LINES CROSS, THAT IS HIM. GIVE THE COMPUTER A FEW SWEEPS AND IT PUTS AN S TRACK THERE. THEN SHOOT.',
  }),
  sites: () => ({
    headline: 'THEY ARE COMING FOR OUR STUFF',
    body: 'SOME BOMBERS ARE AFTER OUR MISSILE SITES, FIGHTER BASES AND RADARS. A HIT PUTS THE SITE OUT OF ACTION UNTIL A CREW FIXES IT. CLICK A KNOCKED-OUT SITE AND SEND A CREW. THE SAME CREW YOU NEED FOR THE TUBES.',
  }),
  carrier: () => ({
    headline: 'A MISSILE CARRIER',
    body: 'LOOKS LIKE ANY OTHER BOMBER. ONLY A PILOT\'S EYES CAN TELL. WHEN IT GETS CLOSE ENOUGH IT LETS GO OF A FAST MISSILE AND RUNS HOME. FIGHTERS CANNOT CATCH THE MISSILE. YOUR MISSILES CAN. BETTER YET, KILL THE CARRIER FIRST.',
  }),
  bigRaid: () => ({
    headline: 'BIGGER RAIDS',
    body: 'FOUR TO SIX AT ONCE, IN SMALL GROUPS THAT EACH SPLIT. SOMETIMES A STATIC BOMBER LEADS, AND HIS FUZZ HIDES THE REST UNTIL THEY FAN OUT OF IT.',
  }),
};

// ---------------------------------------------------------------- events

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
        if (ev.changed) callout(fx, shownPos(ev.track).x, shownPos(ev.track).y, 'ANSWER CHANGED: ' + r, C.CYAN, false, 2.2);
      }
      break;
    }

    case 'iffOffline':
      if (app.now - app.offlineSaid > 1.5) {
        app.offlineSaid = app.now;
        const p = shownPos(ev.track);
        callout(fx, p.x, p.y, 'NO IFF: COMPUTER OFFLINE', C.AMBER);
        audio.play('deny');
      }
      break;

    case 'klaxon': {
      audio.play('klaxon', 1.5);
      app.klaxonAt = app.now + 4.5;
      const tgt = goalObj(g, ev.threat.goal);
      chatter(ev.threat.goal.type === 'city' ? 'attack' : 'siteHit', 0.7, { CITY: tgt.name, SITE: tgt.name });
      break;
    }

    case 'chime': {
      audio.play('chime', 1.2);
      const tgt = goalObj(g, ev.threat.goal);
      chatter('unknown', 0.35, { CITY: tgt.name });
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
      boom(fx, ev.site.x, ev.site.y, 6, 'miss');
      callout(fx, ev.site.x, ev.site.y, ev.herc ? 'HERCULES AWAY!' : 'BOMARC AWAY', C.AMBER, ev.herc);
      chatter('bomarc', 0.5);
      break;

    case 'deny': {
      audio.play('deny');
      const p = shownPos(ev.track);
      callout(fx, p.x, p.y + 30, DENY[ev.reason] || 'NO');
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

    case 'miss':
      audio.play('miss');
      boom(fx, ev.x, ev.y, 9, 'miss');
      callout(fx, ev.x, ev.y, ev.by === 'missile' ? 'MISS! MISSILE GONE' : 'MISS', C.WHITE, ev.by === 'missile', 1.6);
      chatter(ev.by === 'missile' ? 'missileMiss' : 'miss', 0.55);
      break;

    case 'winchester':
      audio.play('winchester');
      callout(fx, ev.fighter.x, ev.fighter.y, ev.fighter.callsign + ': WINCHESTER', C.AMBER, false, 2.2);
      chatter('winchester', 0.5);
      break;

    case 'gunnerDamaged':
      audio.play('gunner');
      callout(fx, ev.x, ev.y, 'TAIL GUNNER! ' + ev.fighter.callsign + ' HIT', C.RED, false, 2.4);
      say('gunnerDamaged');
      break;

    case 'gunnerLost':
      audio.play('gunner');
      audio.play('boom');
      boom(fx, ev.x, ev.y, 11, 'kill');
      callout(fx, ev.x, ev.y, ev.fighter.callsign + ' LOST! -300', C.RED, false, 2.6);
      say('gunnerLost');
      break;

    case 'genie':
      audio.play('genie');
      boom(fx, ev.x, ev.y, TUNE.genieRadius, 'genie');
      callout(fx, ev.x, ev.y - 10, 'GENIE!', C.AMBER, true, 1.4);
      if (once('genie')) say('genie');
      break;

    case 'visual': {
      audio.play('visual');
      const v = ev.track.vis;
      const p = ev.fighter;
      if (v === 'BOMBER') callout(fx, p.x, p.y, 'PILOT: ENEMY BOMBER!', C.AMBER, false, 1.4);
      else if (v === 'CARRIER') {
        callout(fx, p.x, p.y, 'PILOT: IT\'S A CARRIER!', C.RED, false, 2.2);
        say('visualCarrier');
      } else if (v === 'AIRLINER') {
        const lied = ev.track.iff && ev.track.iff !== 'FRIEND';
        callout(fx, p.x, p.y, lied ? 'AIRLINER! GOOD THING YOU LOOKED' : 'AIRLINER. HOLD FIRE.', C.CYAN, false, 3);
        say('visualFriend');
      } else if (v === 'SLEIGH') {
        callout(fx, p.x, p.y, 'PILOT: IT\'S... A SLEIGH?!', C.CYAN, false, 3);
        audio.play('bells');
        app.tele.say('operator', 'PILOT REPORTS EIGHT REINDEER AND A VERY JOLLY PILOT. HE WAVED.');
      } else {
        callout(fx, p.x, p.y, 'PILOT: NOTHING THERE', C.GRAY, false, 3);
        say('visualGhost');
      }
      break;
    }

    case 'observed':
      audio.play('tick', 0.3);
      break;

    case 'straining':
      callout(fx, ev.fighter.x, ev.fighter.y, 'CLIMBING... CLIMBING...', C.AMBER, false, 2.2);
      break;

    case 'cantClimb':
      audio.play('cantClimb');
      callout(fx, ev.fighter.x, ev.fighter.y, 'HE IS WAY UP THERE!', C.AMBER, true, 1.5);
      callout(fx, ev.fighter.x, ev.fighter.y + 30, 'FAST BOMBERS NEED A MISSILE', C.AMBER, false, 3);
      say('cantClimb');
      break;

    case 'kill': {
      boom(fx, ev.x, ev.y, ev.by === 'genie' ? 8 : 14, 'kill');
      if (ev.by !== 'hercules' && ev.by !== 'genie') {
        audio.play('boom', 0.08);
        const k = ev.track.kind;
        const word = k === 'fast' ? 'FAST MOVER DOWN!' : k === 'fastmissile' ? 'MISSILE KILLED!'
          : k === 'carrier' ? (ev.track.launched ? 'CARRIER DOWN' : 'CARRIER DOWN, MISSILE AND ALL!')
            : k === 'static' ? 'STATIC SILENCED!' : 'SPLASH!';
        callout(fx, ev.x, ev.y, word + ' +' + ev.pts, C.AMBER);
        chatter(ev.by === 'fighter' ? 'fighterKill' : 'kill', 0.7);
      }
      break;
    }

    case 'scandal':
      boom(fx, ev.x, ev.y, 16, 'kill');
      audio.play('boom');
      audio.play('scandal');
      shake(fx, 0.35, 2);
      callout(fx, ev.x, ev.y, 'THAT WAS AN AIRLINER! ' + ev.pts, C.RED, true, 1.5);
      say('scandal');
      queueCard({
        style: 'scandal', who: 'congress', banner: 'SCANDAL!  SCANDAL!  SCANDAL!',
        headline: 'YOU SHOT DOWN AN AIRLINER',
        body: pickLine('scandal', rng).text + ' SETTLEMENT: $19,000,000. SCORE: -1000.',
        auto: 6,
      }, 1.2);
      break;

    case 'sleighDown':
      boom(fx, ev.x, ev.y, 18, 'kill');
      audio.play('boom');
      audio.play('scandal');
      shake(fx, 0.5, 3);
      callout(fx, ev.x, ev.y, 'YOU SHOT DOWN SANTA! ' + ev.pts, C.RED, true, 2);
      queueCard({
        style: 'scandal', who: 'operator', banner: 'THE SCANDAL OF THE CENTURY',
        headline: 'YOU SHOT DOWN SANTA CLAUS',
        body: 'ONE SLEIGH, EIGHT REINDEER, AND THE HOPES OF EVERY CHILD IN AMERICA. THE LITTLE GIRL ON LINE ONE HAS BEEN TOLD. SHE IS NOT TAKING IT WELL, AND NEITHER IS THE PRESIDENT. SCORE: -2500.',
        auto: 8,
      }, 1.2);
      break;

    case 'ghostGone':
      if (ev.by !== 'fighter') {
        boom(fx, ev.x, ev.y, 8, 'miss');
        callout(fx, ev.x, ev.y, 'HIT NOTHING. A GHOST.', C.GRAY, false, 2.5);
        say('visualGhost');
      }
      break;

    case 'friendlyFire':
      boom(fx, ev.x, ev.y, 10, 'kill');
      callout(fx, ev.x, ev.y, 'THAT WAS YOUR OWN JET! -300', C.RED, false, 3);
      say('friendlyFire');
      break;

    case 'nuke': {
      nukeBloom(fx, ev.x, ev.y, TUNE.herculesRadius);
      audio.play('nuke');
      const word = ev.bombers >= 3 ? 'TRIPLE!!!' : ev.bombers === 2 ? 'TWO FOR ONE!'
        : ev.bombers === 1 ? 'VAPORIZED!' : 'BEAUTIFUL. AND POINTLESS.';
      callout(fx, ev.x, ev.y - 34, word, C.AMBER, ev.bombers > 0, 1.5);
      if (ev.bombers) chatter('kill', 1);
      if (once('nuke')) {
        queueCard({
          style: 'memo', who: 'general', banner: 'THE W31 PERFORMS', headline: 'I HAVE NEVER FELT SO ALIVE',
          body: 'DID YOU SEE THAT BLOOM? SHE NEVER MISSES. REMEMBER, SHE DOES NOT CARE WHOSE PLANE IT IS. CHECK THE DASHED CIRCLE BEFORE YOU PULL THE TRIGGER, SON. AND GET THE RAIDS BEFORE THEY SPLIT.',
          auto: 7, sound: 'phone',
        }, 2.2);
      }
      break;
    }

    case 'introduce': {
      const make = INTRO[ev.what];
      if (!make) break;
      const c = make(g);
      queueCard({
        style: 'memo', who: ev.what === 'static' ? 'tech' : ev.what === 'sites' ? 'operator' : 'general',
        banner: 'FLASH TRAFFIC: NEW THREAT', headline: c.headline, body: c.body, sound: 'phone',
      }, 0.5);
      break;
    }

    case 'raid':
      audio.play('raid');
      note(ev.size > 3 ? 'BIG RAID! ' + ev.size + ' BOMBERS' : 'RAID! THREE IN FORMATION');
      app.tele.say('general', ev.size > 3 ? 'THEY SENT THE WHOLE BOWLING LEAGUE!' : 'A WHOLE FORMATION! THEY BROUGHT FRIENDS!');
      break;

    case 'raidSplit': {
      const lead = g.tracks.find((t) => t.raid === ev.raid);
      if (lead && isVisible(g, lead)) {
        const p = shownPos(lead);
        callout(fx, p.x, p.y, 'RAID SPLITTING!', C.AMBER, false, 2);
      }
      audio.play('select');
      break;
    }

    case 'fastBomber':
      audio.play('raid');
      note('FAST MOVER! CHECK ITS TAG');
      break;

    case 'staticBomber':
      audio.play('staticHiss');
      app.hissAt = app.now + 6;
      chatter('staticBomber', 0.8);
      break;

    case 'sTrack': {
      audio.play('sTrack');
      const p = shownPos(ev.track);
      callout(fx, p.x, p.y, 'S TRACK: ' + ev.track.num, C.P7, false, 2.2);
      chatter('sTrack', 0.8);
      break;
    }

    case 'carrierLaunch':
      audio.play('carrierLaunch');
      callout(fx, ev.x, ev.y, 'MISSILE AWAY!', C.RED, true, 2);
      say('missileAway');
      note('FAST MISSILE! ONLY YOUR MISSILES CAN STOP IT', 4);
      break;

    case 'siteHit':
      shake(fx, 0.45, 3);
      boom(fx, ev.x, ev.y, 14, 'site');
      audio.play('siteHit');
      callout(fx, ev.x, ev.y, ev.o.name + ' HIT!', C.RED, false, 2.5);
      say('siteHit', { SITE: ev.o.name });
      if (once('siteHitTip')) note('CLICK THE KNOCKED-OUT SITE TO SEND A CREW', 5);
      break;

    case 'siteRestored':
      audio.play('fixed');
      callout(fx, ev.o.x, ev.o.y, ev.o.short + ' BACK UP', C.P7);
      say('siteRestored', { SITE: ev.o.name });
      break;

    case 'siteShrug':
      boom(fx, ev.x, ev.y, 10, 'site');
      callout(fx, ev.x, ev.y, 'HARDENED! IT HELD', C.CYAN, false, 2);
      say('siteShrug', { SITE: ev.o.name });
      break;

    case 'cityHit':
      shake(fx, 0.7, 5);
      boom(fx, ev.x, ev.y, 20, 'city');
      audio.play('cityHit');
      if (ev.lost) {
        app.tele.say('operator', 'THE LINE TO ' + ev.city.name + ' HAS GONE VERY QUIET.');
        if (ev.slipped) say('slipped');
        queueCard({
          style: 'newsreel', who: ev.slipped ? 'general' : 'congress', banner: 'MOVIETONE-ISH NEWSREEL',
          headline: ev.slipped ? 'IT SAID IT WAS A FRIEND' : ev.city.name + ' IS GONE',
          body: (ev.slipped ? 'THE COMPUTER WAVED IT THROUGH. ' + ev.city.name + ' IS GONE. ' : '')
            + (ev.kind === 'fastmissile' ? 'A FAST MISSILE GOT THROUGH. ' : '')
            + (CITY_PUNCHLINES[ev.city.name] || '') + ' CITIES LOST: ' + g.stats.citiesLost + ' OF 3.',
          auto: 6,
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
      audio.play('machineAlarm');
      setTimeout(() => audio.play(b.sound), 750);
      say('faultWarn');
      if (once('fault-' + f.type)) {
        queueCard({
          style: 'memo', who: b.who, banner: 'MACHINE TROUBLE: FIRST TIME BRIEFING',
          headline: b.headline, body: b.body, sound: b.sound, illus: b.illus,
        }, 0.4);
      }
      break;
    }

    case 'faultActive':
      audio.play(ev.fault.type === 'tubes' ? 'crackle' : ev.fault.type === 'core' ? 'parity' : 'modem');
      break;

    case 'faultNamed': {
      const sys = SYSTEMS[ev.fault.type];
      audio.play('sTrack');
      say('faultNamed', { SYS: sys.long, KEY: sys.key });
      break;
    }

    case 'faultFixed':
      audio.play('fixed');
      callout(fx, 70, 420, SYSTEMS[ev.system].name + ' REPAIRED', C.P7);
      if (ev.system === 'core') {
        audio.play('online');
        say('online');
      } else say('fixed');
      break;

    case 'nothingWrong':
      audio.play('nothingWrong');
      callout(fx, 110, 420, 'NOTHING WRONG WITH THE ' + SYSTEMS[ev.system].name, C.GRAY, false, 2.6);
      say('nothingWrong_' + ev.system);
      if (ev.system === 'core') audio.play('online');
      break;

    case 'crewSent':
      audio.play('crew');
      if (ev.system === 'site') callout(fx, ev.o.x, ev.o.y, 'CREW TO ' + ev.o.short, C.P7);
      else {
        callout(fx, 70, 420, 'CREW TO THE ' + SYSTEMS[ev.system].name);
        if (ev.system === 'core') {
          audio.play('offline');
          say('offline');
        } else if (ev.system === 'tubes') chatter('sweepStop', 0.6);
      }
      break;

    case 'crewDeny':
      audio.play('deny');
      callout(fx, 90, 420, ev.reason);
      break;

    case 'busySignal':
      audio.play('busy');
      callout(fx, 90, 420, 'BUSY SIGNAL! REDIALING');
      say('busy');
      break;

    case 'relayHeld':
      say('relayHeld');
      break;

    case 'sleigh':
      audio.play('phone');
      setTimeout(() => audio.play('bells'), 900);
      queueCard({
        style: 'memo', who: 'operator', banner: 'INCOMING CALL: LINE ONE',
        headline: 'A LITTLE GIRL IS ON THE LINE',
        body: 'SHE SAYS THE NEWSPAPER PRINTED THIS NUMBER FOR CALLING SANTA, AND SHE WANTS TO KNOW WHERE HE IS. SIR, THERE IS SOMETHING VERY FAST AND VERY JOLLY ON THE NORTH RIM. IT SQUAWKS FRIEND. PLEASE DO NOT SHOOT IT.',
        auto: 10,
      }, 0.3);
      say('sleigh');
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

// Coaching along the bottom of the scope during the first, calm minute or two.
function coach() {
  const g = app.g;
  if (app.note && app.now < app.note.until) return app.note.text;
  if (g.level > 1 && !(g.level === 2 && g.time < 90)) return '';
  const t = selectedTrack(g);
  if (t) {
    if (!t.iff && !t.vis) return '';
    if (fighterOn(g, t.id) || missileOn(g, t.id)) return 'COVERED. TAB FOR THE NEXT TRACK';
    if (t.vis === 'AIRLINER' || (t.iff === 'FRIEND' && !t.vis)) return 'FRIEND. LEAVE IT ALONE (ESC)';
    if (t.iff === 'GARBLED' && !t.vis) return 'DOUBTFUL: PRESS 1 AND LET A PILOT LOOK';
    if (missileOption(g, t).reason === 'RANGE') return 'MISSILE OUT OF RANGE: WAIT, OR PRESS 1';
    return 'HOSTILE: PRESS 2 (MISSILE) OR 1 (FIGHTER)';
  }
  const m = app.m;
  if (m.faults.length && crewFree(m) && !m.crews.some((c) => c.job)) return 'TROUBLE LAMP: READ THE CLUES, THEN Q, W OR E';
  if (g.tracks.some((o) => isVisible(g, o) && !o.iff && !o.vis && !fighterOn(g, o.id) && !missileOn(g, o.id))) {
    return 'CLICK A BLIP, OR PRESS TAB';
  }
  return '';
}

function step(dt) {
  if (app.hold) return; // debug: freeze a frame for inspection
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

  if (g.over) {
    drainEvents();
    app.overT += dt;
    if (!app.pending.length && app.overT > 1.2) endRun();
    return;
  }

  stepSim(g, app.m, dt);
  drainEvents();

  if (hostileCritical(g).length && app.now > app.klaxonAt) {
    audio.play('klaxon', 1.5);
    app.klaxonAt = app.now + 4.5;
  }
  // Quiet sky: the staff make small talk on the teletype.
  if (app.now > app.idleAt && !g.threats.some((t) => t.critical) && !app.tele.queue.length) {
    if (app.idleAt) say('idle');
    app.idleAt = app.now + 35 + Math.random() * 25;
  }
  if (unlocatedStatic(g) && app.now > app.hissAt) {
    audio.play('staticHiss');
    app.hissAt = app.now + 6;
  }

  // Let go of a track that has been dark for a long while.
  const sel = selectedTrack(g);
  if (sel && sel.paints.length && g.time - sel.paints[0].t > g.sweepPeriod * 2.5 && !g.effects.sweepStop) g.selected = null;
  const sg = selectedGround(g);
  if (sg && !goalObj(g, sg).out) g.selected = null;

  if (levelDue(g) && !app.pending.length) startBreak();
}

// ---------------------------------------------------------------- draw

function draw() {
  const s = view.s;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let ox = 0;
  let oy = 0;
  if (app.screen === 'play' && !app.card && !app.paused) [ox, oy] = shakeOffset(app.fx);
  ctx.setTransform(s, 0, 0, s, ox * s, oy * s);
  vgaClear(CLEAR);

  if (app.screen === 'title') {
    drawTitleScope(ctx, A, s, app.now, TITLE_SCOPE.x, TITLE_SCOPE.y, TITLE_SCOPE.r);
    drawTitle(app.now, app.powered);
  } else if (app.screen === 'play') {
    const g = app.g;
    const ui = {
      now: app.now, mouse: app.mouse, hover: app.hover, fx: app.fx, threats: g.threats,
      hint: coach(), dim: app.card ? 0.55 : app.paused ? 0.45 : 0,
    };
    drawScope(ctx, A, s, g, app.m, ui);
    drawScopeVga(g, app.m, ui);
    drawPanel(g, app.m, app.tele, g.threats, app.now);
    if (app.card) drawCard(app.card, app.now);
    if (app.paused) drawPause(audio.isMuted());
  } else if (app.screen === 'upgrade') {
    drawPickScreen(app.pick, cardAt(app.mouse.x, app.mouse.y));
  } else {
    drawReport(app.report, app.now, app.reportAge);
  }
  if (app.mouse.x >= 0) drawCursor(app.mouse.x, app.mouse.y);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(vga.present(), 0, 0, W, H);
  ctx.imageSmoothingEnabled = true;

  // analog details on top of the console
  if (app.screen === 'play') {
    const flick = app.g.effects.flicker ? 0.85 + Math.random() * 0.15 : 1;
    for (const n of nixieSpots(app.g)) nixieRow(ctx, s, n.x, n.y, n.text, flick);
  } else if (app.screen === 'upgrade') {
    for (const sp of artSpots(app.pick)) {
      if (sp) traceArt(ctx, A, s, sp.strokes, sp.x, sp.y, sp.k, sp.age, TRACE_SECONDS);
    }
  } else if (app.screen === 'over' && app.reportAge > 1.2) {
    const { x, y, k } = REPORT_SCORE;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    nixieRow(ctx, s * k, 0, 0, String(app.report.score).padStart(6, ' '));
    ctx.restore();
  }
}

function cardAt(x, y) {
  if (!app.pick) return -1;
  return cardRects(app.pick.cards.length).findIndex((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
}

// ---------------------------------------------------------------- input

function doAction(action) {
  const g = app.g;
  const t = selectedTrack(g);
  if (action === 'crew') {
    const goal = selectedGround(g);
    if (goal && sendCrewToSite(g, app.m, goal)) g.selected = null;
    else if (!goal) {
      audio.play('deny');
      note('CLICK A KNOCKED-OUT SITE FIRST', 2.5);
    }
  } else if (action === 'recall') {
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
    if (app.card.age > 0.5) app.card = null;
  } else if (!app.paused && !app.g.over) {
    const g = app.g;
    const hit = hitTest(g, app.m, x, y);
    if (!hit || hit.type === 'close') {
      g.selected = null;
    } else if (hit.type === 'menu') {
      doAction(hit.action);
    } else if (hit.type === 'track') {
      const f = selectedFighter(g);
      const t = trackById(g, hit.id);
      if (f && t && !fighterOn(g, t.id) && !f.damaged && t.kind !== 'fastmissile') {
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
    } else if (hit.type === 'ground') {
      g.selected = { kind: 'ground', goal: hit.goal };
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
    if ((go || k === 'escape') && app.card.age > 0.5) app.card = null;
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
      const t = nextTrack(g, g.threats, shift ? -1 : 1);
      if (t) {
        select(g, 'track', t.id);
        audio.play('select');
        drainEvents();
      }
      break;
    }
    case 'escape': g.selected = null; break;
    case '1': case 'f': doAction('fighter'); break;
    case '2': case 'b': doAction('missile'); break;
    case 'r': doAction('recall'); break;
    case 'c': doAction('crew'); break;
    case 'q': crew('tubes'); break;
    case 'w': crew('core'); break;
    case 'e': crew('modem'); break;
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
    view,
    step(seconds) {
      const held = app.hold;
      app.hold = false;
      for (let i = 0; i < Math.round(seconds / STEP); i++) step(STEP);
      app.hold = held;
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
      spawnTrack, spawnSingle, spawnRaid, spawnCarrier, spawnAirliner, spawnSleigh, startFault, sendCrew,
      sendCrewToSite, select, nuclearBlast, applyUpgrade, shownPos, computeThreats, launchFighter,
      launchMissile, fighterName, missileName, faultOf, beliefOf, LEVEL_SECONDS,
    },
  };
}
