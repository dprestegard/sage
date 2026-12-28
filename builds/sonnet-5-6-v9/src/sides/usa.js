// America: SAGE, the Detroit sector, 1958. Names, numbers that are only
// names, and every line of interface text. Data only; drawings are in usa-art.js.

import * as story from './usa-story.js';
import { CAST, FACES } from './usa-cast.js';
import art from './usa-art.js';

export default {
  id: 'usa',
  country: 'AMERICA',
  page: 'SAGE: One Bad Week',
  story,
  cast: CAST,
  faces: FACES,
  art,
  poster: {
    name: 'SAGE', place: 'DETROIT, 1958', button: 'AMERICA',
    lines: ['SIX F-102S AND TWO F-106S.', 'A GENERAL. A CONGRESSMAN.', 'A MOOSE.'],
  },
  boss: 'general',

  // Colours 0-5: the tube (black, dim, middle, bright), your weapons, danger.
  tube: ['#06100b', '#1f5c38', '#55b77a', '#c6ffd4', '#ffb030', '#ff4d3d'],

  // Colours 12-17. America's console is the green tube, so the Party's reds
  // turn into shades of phosphor.
  palette: ['#06100b', '#3a2a06', '#55b77a', '#c6ffd4', '#1f5c38', '#2f7a4a'],
  violet: ['#0c0716', '#3a2a06', '#968add', '#e9e4ff', '#40307a', '#5a48a8'],

  cities: ['DULUTH', 'BOSTON', 'NEW YORK', 'WASHINGTON', 'ST. LOUIS', 'OMAHA'],
  bases: [['OTIS', 'BLUE'], ['SELFRIDGE', 'GOLD'], ['SUFFOLK', 'DART']],
  hq: 'DETROIT',
  diffs: [
    { name: 'COFFEE BREAK', blurb: 'A SLOW WEEK. ONE EXTRA CITY TO SPARE.' },
    { name: 'REGULATION', blurb: 'AS THE MANUAL INTENDS.' },
    { name: 'DEFCON 1', blurb: 'FASTER, THICKER, ONE OF EACH TOY.' },
  ],
  jets: { short: 'F-102', upjet: 'F-104', long: 'F-106' },
  missiles: { std: 'BOMARC', nuke: 'HERCULES' },
  money: (digits) => '$' + digits,
  comboWords: ['CHAIN!', 'COMBO'],
  hurrahWord: null,
  items: { score: 'YOUR SCORE', toys: 'YOUR COFFEE', news: 'THE TELETYPE' },

  sounds: {
    title: 'usaTitle', lounge: 'usaLounge', barrage: 'punch', beast: 'moose', shout: 'degauss',
    spree: 'salvo', doom: 'doomsday', help: 'soviet', sitter: 'harrumph',
  },

  big: {
    barrage: { name: 'SUNDAY PUNCH', hint: 'BIG BLASTS ON YOUR ENEMIES' },
    beast: { name: 'THE ATOMIC MOOSE', hint: 'HE DOES NOT CARE WHOSE JET' },
    shout: { name: 'DEGAUSSER', hint: 'ZAPS THE SKY, BLINDS YOU A BIT' },
    spree: { name: 'WHOLE APPROPRIATION', hint: 'A FREE MISSILE FOR EVERYONE' },
    doom: { name: 'DOOMSDAY CHARGE', hint: 'THE END OF THE ARGUMENT' },
  },

  upgrades: {
    nuke: { name: 'NIKE HERCULES', art: 'hercules', cost: 28000000, who: 'general', from: 'GEN. HARDWICK',
      effect: 'MISSILES GO NUCLEAR, REACH FARTHER AND CATCH SPIES.',
      memo: 'EVERYTHING IN THE CIRCLE, SON. EVERYTHING. ISN\'T IT BEAUTIFUL?' },
    upjet: { name: 'F-104 STARFIGHTER', art: 'f104', cost: 21000000, who: 'congress', from: 'REP. PORKWELL',
      effect: 'SHORT-RANGE JETS FLY FASTER AND THE RING GROWS.',
      memo: 'IT IS MOSTLY ENGINE, AND THE ENGINE IS FROM MY DISTRICT.' },
    shrapnel: { name: 'SHRAPNEL SHELLS', art: 'shrapnel', cost: 1200000, who: 'tech', from: 'THE ARSENAL',
      effect: 'EXPLOSIONS REACH FARTHER. MUCH BIGGER CHAINS.',
      memo: 'WE FILLED THEM WITH SURPLUS PAPERCLIPS. THOUSANDS.' },
    budget: { name: 'PERMANENT EARMARK', art: 'earmark', cost: 66000000, who: 'congress', from: 'REP. PORKWELL',
      effect: 'THE BIG RED BUTTON LOADS MUCH FASTER.',
      memo: 'IT IS IN THE BUDGET FOREVER NOW. LIKE A BARNACLE.' },
    brewer: { name: 'INDUSTRIAL PERCOLATOR', art: 'coffee', cost: 380000, who: 'tech', from: 'SGT. PEMBERTON',
      effect: 'COFFEE LASTS LONGER, AND ONE MORE CUP A NIGHT.',
      memo: 'F-FORTY CUPS, SIR. I CAN SEE THE ELECTRONS NOW.' },
    radar: { name: 'DEW LINE', art: 'dew', cost: 9000000, who: 'operator', from: 'ARCTIC COMMAND',
      effect: 'BOMBERS ARE SEEN FARTHER OUT. MORE TIME TO REACT.',
      memo: 'MEN IN PARKAS WILL TELL YOU EARLIER THAT WE ARE DOOMED.' },
    iff: { name: 'IFF MARK X', art: 'markx', cost: 4000000, who: 'tech', from: 'THE CONTRACTOR',
      effect: 'IFF STAYS CLEAR EVEN WITH A MOTH IN THE WORKS.',
      memo: 'MARKS I THROUGH IX ARE NOT DISCUSSED.' },
    shelters: { name: 'DUCK AND COVER', art: 'pamphlets', cost: 12000, who: 'operator', from: 'CIVIL DEFENSE',
      effect: 'EACH CITY SURVIVES ONE EXTRA HIT.',
      memo: 'TESTED AGAINST A SMALL FIRECRACKER. RESULTS INCONCLUSIVE.' },
    stock: { name: 'MISSILE APPROPRIATION', art: 'contract', cost: 33000000, who: 'congress', from: 'REP. PORKWELL',
      effect: 'HOLD 2 MORE MISSILES AND RESTOCK 30% FASTER.',
      memo: 'I OPPOSED THIS UNTIL THEY MENTIONED THE SECOND FACTORY.' },
    hangars: { name: 'ALERT HANGARS', art: 'hangars', cost: 2200000, who: 'general', from: 'GEN. HARDWICK',
      effect: 'INTERCEPTORS REARM TWICE AS FAST.',
      memo: 'PILOTS NOW SLEEP IN THE COCKPIT. MORALE IS A RUMOR.' },
    coolant: { name: 'VELVET ROPE', art: 'rope', cost: 400, who: 'tech', from: 'SGT. PEMBERTON',
      effect: 'F-106S REARM FASTER AND VISITORS GIVE UP SOONER.',
      memo: 'HE LOOKED AT IT FOR A LONG TIME, SIR. HE RESPECTS ROPE.' },
    phosphor: { name: 'LONG PHOSPHOR', art: 'phosphor', cost: 90000, who: 'tech', from: 'THE LAB',
      effect: 'LONGER TRAILS AND A HEADING LINE ON EVERY TRACK.',
      memo: 'DO NOT LICK THE SCOPE. THIS IS A DIFFERENT PHOSPHOR.' },
    spotters: { name: 'GROUND OBSERVERS', art: 'observers', cost: 4500, who: 'operator', from: 'MRS. ABERNATHY',
      effect: 'ANYTHING NEAR A CITY IS IDENTIFIED FOR FREE.',
      memo: 'VOLUNTEERS WITH BINOCULARS. MOSTLY THEY WERE UP ANYWAY.' },
    spares: { name: 'CRATE OF SPARE TUBES', art: 'spares', cost: 150000, who: 'tech', from: 'SGT. PEMBERTON',
      effect: 'MACHINE TROUBLE COMES FAR LESS OFTEN.',
      memo: 'SOME OF THESE ARE EVEN THE CORRECT TUBE, SIR.' },
  },

  medals(g) {
    const s = g.stats;
    const list = [];
    if (s.ufoSpared > 0 && !s.ufoShot) list.push(['DIPLOMATIC RESTRAINT RIBBON', 'DID NOT SHOOT THE STRANGER']);
    if (s.ufoShot > 0) list.push(['FIRST CONTACT MEDAL (HOSTILE)', 'SOMEONE HAD TO GO FIRST']);
    if (s.bestChain >= 4) list.push(['DOMINO THEORY STAR', 'A CHAIN OF ' + s.bestChain]);
    if (s.airliners > 0) list.push(['CUSTOMER SERVICE RIBBON', 'FOR AIRLINE OUTREACH']);
    if (s.geese > 0) list.push(['CANADIAN INCIDENT CROSS', s.geese + (s.geese > 1 ? ' GEESE' : ' GOOSE')]);
    if (s.saved > 0) list.push(['CITY RETURN CITATION', 'SHOT AN ABDUCTOR IN TIME']);
    if (s.perfect > 0) list.push(['ORDER OF THE OPEN PALM', 'A PERFECTLY TIMED SMACK']);
    if (s.fightersLost > 0) list.push(['FRIENDSHIP MEDAL (REVOKED)', 'THEN REINSTATED. CLERICAL.']);
    if (s.cantClimb > 0) list.push(['ICARUS, JUNIOR GRADE', 'HOPED A JET COULD FLY HIGHER']);
    if (s.nukes > 0) list.push(['WARM GLOW COMMENDATION', 'RESPONSIBLE USE OF THE SUN']);
    if (s.coffees >= 6) list.push(['PERCOLATOR CLUSTER', 'HAS NOT BLINKED SINCE TUESDAY']);
    if (g.money >= 60000000) list.push(['CONGRESSIONAL PORK LEAF', 'KEPT A DISTRICT EMPLOYED']);
    if (s.missed >= 3) list.push(['UNAVAILABLE FOR COMMENT', 'LET IT RING']);
    list.push(['DISTINGUISHED SITTING CROSS', 'FOR REMAINING SEATED']);
    return list.slice(0, 4);
  },

  reportLeft: (rep) => ['BOMBERS STOPPED', String(rep.stats.bombers)],
  reportRight: (rep, money) => [
    ['CITIES MISPLACED', String(rep.down)],
    ['AIRLINERS SHOT DOWN', String(rep.stats.airliners)],
    ['GEESE', String(rep.stats.geese)],
    ['FIGHTERS VAPORIZED', String(rep.stats.fightersLost)],
    ['CALLS TAKEN / MISSED', rep.stats.calls + ' / ' + rep.stats.missed],
    ['UFOS SEEN / SHOT', rep.stats.ufoSeen + ' / ' + rep.stats.ufoShot],
    ['MONEY SPENT', money(rep.money)],
  ],

  text: {
    intro: [
      ['general', 'SON, THE FREE WORLD IS A CIRCLE AND YOU ARE LOOKING AT IT.'],
      ['tech', 'S-SIR, ALL 49,000 TUBES ARE WARM. MOST OF THEM.'],
    ],
    rebuilt: '{CITY} HAS BEEN REBUILT, MOSTLY.',
    replaced: ['congress', 'A REPLACEMENT JET HAS ARRIVED. TRY TO KEEP THIS ONE.'],
    deny: {
      RANGE_JET: 'BEYOND THE RING: SEND THE F-106', RANGE: 'OUT OF MISSILE RANGE', EMPTY: 'NO MISSILES LEFT',
      SENT: 'ALREADY ON ITS WAY', NONE: 'NO FIGHTER FREE', SHIELD: 'SHIELDED! GUARDS FIRST',
      ROCKET: 'ONLY A MISSILE STOPS THAT', DRY: 'HE IS SITTING IN IT! GET HIM OUT', HIGH: 'TOO HIGH: SEND THE F-106',
      NOTEA: 'THE POT IS EMPTY', NOPAPERS: 'NO PINGS LEFT TONIGHT', TUBES: 'TUBES OUT! NOTHING FIRES', NO: 'NO',
    },
    gagHint: {
      tube: 'CLICK THE HOT TUBE IN THE MACHINE ROOM',
      roll: 'SMACK THE CABINET AS IT COMES ROUND',
      moth: 'SQUASH THE MOTH',
      abduct: 'CLICK THE SAUCER. TAKE IT BACK',
      sitter: 'NO F-106! CLICK THE CONGRESSMAN',
    },
    trouble: {
      tube: 'PULL THE HOT TUBE', roll: 'SMACK THE CABINET', moth: 'MOTH ON THE SCOPE',
      abduct: 'CLICK THAT SAUCER', sitter: 'CLICK PORKWELL',
    },
    machineOk: 'ALL NOMINAL-ISH',
    sitterNoise: 'AHEM', sitterTag: 'GET HIM OUT', sitterGone: 'OUT YOU GO! +100',
    bingo: 'THE SHORT JET CANNOT LEAVE THE RING: SEND THE F-106',
    recovered: 'MISSILE RETURNED',
    away: 'HERCULES AWAY!',
    pilot: { bomber: 'PILOT: BOMBER!', spy: 'PILOT: A SPY PLANE!', saucer: 'PILOT: IT IS ROUND!', airliner: 'AIRLINER. HOLD FIRE.', goose: 'PILOT: IT IS A GOOSE', ufo: 'PILOT: WHAT IS THAT?!' },
    sendLong: 'USE THE F-106 (2)',
    scandal: { callout: 'THAT WAS AN AIRLINER!', who: 'congress', banner: 'SCANDAL!  SCANDAL!  SCANDAL!', headline: 'YOU SHOT DOWN AN AIRLINER' },
    gooseKill: 'THAT WAS A GOOSE! -300',
    friendlyFire: 'THAT WAS YOUR OWN JET!',
    geiger: 'GEIGER COUNTER: LIVELY',
    nukeWords: ['TRIPLE!!!', 'TWO FOR ONE!', 'VAPORIZED!', 'BEAUTIFUL. POINTLESS.'],
    nukeLesson: { who: 'general', banner: 'THE W31 PERFORMS', headline: 'I HAVE NEVER FELT SO ALIVE',
      body: 'SHE DOES NOT CARE WHOSE PLANE IT IS. CHECK THE DASHED CIRCLE BEFORE YOU PULL THE TRIGGER, SON.' },
    raidNote: 'HIGH AND FAST: F-106 (2) OR MISSILE (3). NOT F-102',
    spyNote: 'SPY PLANE! SEND THE F-106 BEFORE THE FILM IS FULL',
    spyLesson: { who: 'general', banner: 'A SPY IN OUR SKY', headline: 'HE IS TAKING PICTURES',
      body: 'IT CIRCLES OUTSIDE THE RING, TOO HIGH FOR BOMARC. CLICK IT, SEND THE F-106 (2) BEFORE HIS FILM IS FULL.' },
    carrierLesson: { who: 'general', banner: 'HE IS NOT COMING CLOSER', headline: 'A MISSILE CARRIER',
      body: 'IT PARKS OUTSIDE THE RING AND COUNTS DOWN. KILL IT FIRST: THE F-106 (2) REACHES IT, OR A MISSILE.' },
    carrierNote: 'CARRIER COUNTING DOWN: F-106 (2) OR MISSILE (3)',
    cruise: 'IT FIRED! SHOOT IT!',
    cruiseNote: 'THAT ONE IS TOO FAST FOR JETS: MISSILE (3)',
    abductNote: 'KILL IT BEFORE THE COUNT ENDS TO PUT THE CITY BACK',
    abductLesson: { who: 'tech', banner: 'IT IS PULLING', verb: 'IT IS STEALING ',
      body: 'THE SAUCER IS BEAMING THE CITY UP. SHOOT IT DOWN BEFORE THE COUNT REACHES ZERO AND EVERYBODY COMES BACK.' },
    unmask: 'IT IS A SAUCER IN A HAT!',
    cityCard: {
      who: 'congress', banner: 'MOVIETONE-ISH NEWSREEL', standsWho: 'general',
      fell: '{CITY} IS GONE', taken: '{CITY} TOURS SPACE', stands: '{CITY} SURVIVES!?',
      takenBody: 'THE WHOLE CITY LEAVES ON AN UNSCHEDULED VACATION. ', lost: 'CITIES LOST: ',
    },
    gameOver: 'THE FREE WORLD HAS BEEN CANCELLED',
    doomReady: 'THE DOOMSDAY CHARGE IS WARM',
    doomCard: { who: 'general', banner: 'THE FORM YOU SIGNED', headline: 'THE DOOMSDAY CHARGE IS WARM',
      body: 'SHIELDS ARE DOWN, SON. ONE BUTTON AND IT IS ALL OVER. ALL OF IT. OR BE A HERO THE SLOW WAY.' },
    bigCard: { who: 'general', banner: 'CONGRESS PAID UP', headline: 'THE BIG RED BUTTON',
      body: 'IT IS LOADED! CLICK IT TO LIFT THE COVER, CLICK AGAIN TO FIRE. OR PRESS X TWICE. SAVE IT OR SPEND IT.' },
    noBig: 'THE BUTTON IS NOT FUNDED YET',
    toysStolen: 'THE SAUCER HAS YOUR TOYS. CLICK IT!',
    wrongTube: 'THAT TUBE WAS FINE. THE HOT ONE!',
    teaBanner: 'COFFEE. THE WORLD SLOWS DOWN.',
    pingBanner: 'PING! EVERYBODY SQUAWK!',
    helpBanner: 'MISSILES FROM THE EAST... HELPING?!',
    nightClear: 'SHIFT OVER. THE CITIES ARE STILL THERE-ISH.',
    win: 'THAT WAS THE WHOLE WEEK. YOU DID IT.',
    geeseHint: 'GEESE WOBBLE. PING (V) SHOWS WHICH IS WHICH',
    friendHint: 'FRIEND. LEAVE IT ALONE',
    longHint: 'OUTSIDE THE RING: F-106 (2), OR WAIT FOR IT',
    turnback: 'IT LEFT. EMBARRASSED.',
    saucerLesson: { who: 'tech', banner: 'S-SIR. SIR. SIR.', headline: 'THAT IS NOT A BOMBER',
      body: 'IT WEAVES. SOME OF THEM HOP. SHOOT IT LIKE ANYTHING ELSE, JUST A LITTLE FASTER.' },
    ufoLesson: { who: 'tech', banner: 'S-SIR. S-SIR! SIR.', headline: 'THAT IS NOT ON ANY LIST',
      body: 'TOO FAST FOR ANYBODY WE KNOW. ITS WAKE SWATS WHATEVER FLIES. YOU MAY SHOOT IT. THE MANUAL DOES NOT SAY WHAT HAPPENS THEN.' },
    invasion: 'YOU SHOT IT. NOW THERE ARE MANY OF THEM.',
    ufoInBlast: 'UFO IN THE BLAST!',

    score: 'SCORE', cityDead: 'ASH', coffee: 'COFFEE', brewing: 'BREWING', ping: 'PING',
    toysHidden: 'A SAUCER HAS YOUR COFFEE', bigFill: 'SHOOT THINGS TO FUND IT',

    missilesOnly: 'MISSILES ONLY',
    ruin: 'ASH', egg: 'EGG', notOurs: 'NOT FROM HERE', impostorSays: '"BEEP. HOWDY."',
    confirmed: 'CONFIRMED HOSTILE', airlinerHold: 'AIRLINER. HOLD!', gooseHold: 'A GOOSE. HOLD!',
    likely: 'LIKELY HOSTILE', squawk: 'SQUAWKS FRIEND', airliner: 'AIRLINER', farOut: 'FAR OUT (DEW)',
    lostCorner: 'CITIES LOST', deaf: 'DEGAUSSING. PLEASE HOLD.',

    decisionFooter: 'NOBODY WILL CHECK. SOMEBODY WILL REMEMBER.',
    pauseRows: [
      ['CLICK A BLIP', 'IDENTIFY IT'],
      ['RIGHT-CLICK IT', 'MISSILE'],
      ['1 / 2 / 3', 'F-102 / F-106 / MISSILE'],
      ['TAB, R, ESC', 'NEXT, RECALL, DESELECT'],
      ['C / V / X', 'COFFEE / PING / BIG BUTTON'],
      ['Y / N', 'THE TELEPHONE'],
      ['RED / CYAN / PINK', 'TROUBLE / FRIEND / NOT FROM HERE'],
      ['GLOWING TUBE', 'CLICK IT'],
    ],
    pauseButtons: ['BACK TO WORK', 'SURE? CLICK AGAIN'],
    pickTitle: 'EMERGENCY APPROPRIATIONS',
    pickSub: 'CHOOSE ONE. THE OTHER TWO GO TO A GOLF COURSE.',
    pickCost: 'CONTRACT: ',
    medalsTitle: 'MEDALS AWARDED',
    endPrompt: 'CLICK OR PRESS ENTER FOR THE FRONT DESK',
    defect: 'DEFECT',
  },
};
