// The Soviet Union: VOZDUKH, the Moscow district, 1972. Names, numbers that are
// only names, and every line of interface text. Data only; drawings are in
// ussr-art.js.

import * as story from './ussr-story.js';
import { CAST, FACES } from './ussr-cast.js';
import art from './ussr-art.js';

export default {
  id: 'ussr',
  country: 'THE SOVIET UNION',
  page: 'VOZDUKH: The Five-Day Plan',
  story,
  cast: CAST,
  faces: FACES,
  art,
  poster: {
    name: 'VOZDUKH', place: 'MOSCOW, 1972', button: 'SOVIET UNION',
    lines: ['SIX MIG-21S AND TWO MIG-25S.', 'A MARSHAL. A MECHANIC.', 'A BEAR.'],
  },
  boss: 'marshal',

  // Colours 0-5. An orange tube, comrade. Your weapons turn lemon so they stand
  // off it, and danger leans to crimson for the same reason.
  tube: ['#130701', '#8a430e', '#e07c18', '#ffe8c6', '#ffe838', '#ff2458'],

  // Colours 12-17: the posters and the newspaper.
  palette: ['#260807', '#b01b12', '#dc9a68', '#fff0d0', '#7a2a1c', '#c9a81c'],
  violet: ['#260807', '#b01b12', '#dc9a68', '#fff0d0', '#7a2a1c', '#c9a81c'],

  cities: ['LENINGRAD', 'MURMANSK', 'SVERDLOVSK', 'BAKU', 'KIEV', 'MINSK'],
  bases: [['KUBINKA', 'SOKOL'], ['OREL', 'BERKUT'], ['ZHUKOVSKY', 'GROM']],
  hq: 'MOSCOW',
  diffs: [
    { name: 'DACHA WEEKEND', blurb: 'A GENTLE QUOTA. ONE SPARE CITY.' },
    { name: 'FIVE-YEAR PLAN', blurb: 'AS THE PARTY INTENDS.' },
    { name: 'SHOCK WORKER', blurb: 'FOUR YEARS OF WORK IN ONE WEEK.' },
  ],
  jets: { short: 'MIG-21', upjet: 'MIG-23', long: 'MIG-25' },
  missiles: { std: 'S-75', nuke: 'S-200' },
  money: (digits) => digits + ' R.',
  comboWords: ['SOLIDARITY!', 'GLORY'],
  hurrahWord: 'УРА!',
  items: { score: 'YOUR SCORE', toys: 'YOUR SAMOVAR', news: 'THE TELETYPE' },

  sounds: {
    title: 'ussrTitle', lounge: 'ussrLounge', barrage: 'katyusha', beast: 'bear', shout: 'hurrah',
    spree: 'quota', doom: 'tsar', help: 'westHelp', sitter: 'hic',
  },

  big: {
    barrage: { name: 'KATYUSHA BARRAGE', hint: 'ROCKETS ON YOUR ENEMIES' },
    beast: { name: 'THE ATOMIC BEAR', hint: 'HE DOES NOT CARE WHOSE JET' },
    shout: { name: 'THE GREAT HURRAH', hint: '200 MILLION SHOUT AT ONCE' },
    spree: { name: 'OVERFULFIL THE PLAN', hint: 'A FREE ROCKET FOR EVERYONE' },
    doom: { name: 'THE TSAR BOMBA', hint: 'THE END OF THE ARGUMENT' },
  },

  upgrades: {
    nuke: { name: 'S-200 VEGA', art: 'vega', cost: 41000000, who: 'marshal', from: 'MARSHAL ZHELEZOV',
      effect: 'ROCKETS GO NUCLEAR, REACH FARTHER AND CATCH SPIES.',
      memo: 'EVERYTHING IN THE CIRCLE, SOLDIER. EVERYTHING. I AM WEEPING.' },
    upjet: { name: 'MIG-23 SWING WING', art: 'mig23', cost: 33000000, who: 'commissar', from: 'THE DESIGN BUREAU',
      effect: 'SHORT-RANGE JETS FLY FASTER AND THE RING GROWS.',
      memo: 'THE WINGS MOVE. THE COMMITTEE HAS APPROVED THE MOVING.' },
    shrapnel: { name: 'SHRAPNEL SHELLS', art: 'shrapnel', cost: 900000, who: 'tech', from: 'THE ARSENAL',
      effect: 'EXPLOSIONS REACH FARTHER. MUCH BIGGER CHAINS.',
      memo: 'FILLED WITH SURPLUS TRACTOR BOLTS. THOUSANDS.' },
    budget: { name: 'SHOCK BRIGADE', art: 'brigade', cost: 50000, who: 'commissar', from: 'COMMISSAR PRAVDIN',
      effect: 'THE BIG RED BUTTON LOADS MUCH FASTER.',
      memo: 'TRIPLE SHIFTS. ONE OF THEM HAS NOT SLEPT SINCE 1961.' },
    brewer: { name: 'GIANT SAMOVAR', art: 'tea', cost: 300000, who: 'tech', from: 'SGT. PYOTR',
      effect: 'TEA LASTS LONGER, AND ONE MORE GLASS A NIGHT.',
      memo: 'FORTY GLASSES, COMRADE. I CAN SEE THE ELECTRONS.' },
    radar: { name: 'DUGA RADAR', art: 'duga', cost: 120000000, who: 'operator', from: 'RADIO MINISTRY',
      effect: 'BOMBERS ARE SEEN FARTHER OUT. MORE TIME TO REACT.',
      memo: 'IT ALSO GOES TAP TAP TAP ON EVERY RADIO IN EUROPE.' },
    iff: { name: 'PAROL IFF', art: 'markx', cost: 3000000, who: 'commissar', from: 'STATE SECURITY',
      effect: 'IFF STAYS CLEAR EVEN WITH A COCKROACH IN THE WORKS.',
      memo: 'THE PASSWORD IS CLASSIFIED. ALSO FROM US.' },
    shelters: { name: 'GAS MASK DRILL', art: 'masks', cost: 9000, who: 'commissar', from: 'CIVIL DEFENCE',
      effect: 'EACH CITY SURVIVES ONE EXTRA HIT.',
      memo: 'USELESS AGAINST BOMBS. VERY EFFECTIVE AGAINST DOUBT.' },
    stock: { name: 'ROCKET QUOTA', art: 'contract', cost: 27000000, who: 'commissar', from: 'FACTORY NO. 7',
      effect: 'HOLD 2 MORE ROCKETS AND RESTOCK 30% FASTER.',
      memo: 'THE FACTORY NOW MAKES ONLY ROCKETS. AND ONE SPOON.' },
    hangars: { name: 'SUBBOTNIK HANGARS', art: 'hangars', cost: 0, who: 'commissar', from: 'THE PEOPLE',
      effect: 'INTERCEPTORS REARM TWICE AS FAST.',
      memo: 'VOLUNTEERS WORK SATURDAYS. VOLUNTARILY. ALL OF THEM.' },
    coolant: { name: 'LOCKED COOLANT TANK', art: 'locker', cost: 400, who: 'tech', from: 'SGT. PYOTR',
      effect: 'MIG-25S REARM FASTER AND THE MECHANIC SOBERS SOONER.',
      memo: 'THE KEY IS HELD BY A MAN WHO DOES NOT DRINK. WE FOUND ONE.' },
    phosphor: { name: 'LONG PHOSPHOR', art: 'phosphor', cost: 90000, who: 'tech', from: 'THE INSTITUTE',
      effect: 'LONGER TRAILS AND A HEADING LINE ON EVERY TRACK.',
      memo: 'DO NOT LICK THE SCOPE. IT IS STATE PHOSPHOR.' },
    spotters: { name: 'YOUNG PIONEERS', art: 'observers', cost: 700, who: 'operator', from: 'TROOP 14',
      effect: 'ANYTHING NEAR A CITY IS IDENTIFIED FOR FREE.',
      memo: 'BINOCULARS AND VERY RED SCARVES. UNSTOPPABLE.' },
    spares: { name: 'CRATE OF SPARE TUBES', art: 'spares', cost: 150000, who: 'tech', from: 'SGT. PYOTR',
      effect: 'MACHINE TROUBLE COMES FAR LESS OFTEN.',
      memo: 'SOME ARE EVEN THE CORRECT TUBE, COMRADE.' },
  },

  medals(g) {
    const s = g.stats;
    const list = [];
    if (s.ufoSpared > 0 && !s.ufoShot) list.push(['ORDER OF THE HELD TONGUE', 'DID NOT SHOOT THE STRANGER']);
    if (s.ufoShot > 0) list.push(['HERO OF FIRST CONTACT', 'SOMEONE HAD TO GO FIRST']);
    if (s.bestChain >= 4) list.push(['ORDER OF SOLIDARITY', 'A CHAIN OF ' + s.bestChain]);
    if (s.airliners > 0) list.push(['AEROFLOT SERVICE RIBBON', 'FIRMNESS WITH PASSENGERS']);
    if (s.geese > 0) list.push(['STATE GOOSE PENALTY', s.geese + (s.geese > 1 ? ' GEESE' : ' GOOSE')]);
    if (s.saved > 0) list.push(['RETURNER OF CITIES', 'SHOT AN ABDUCTOR IN TIME']);
    if (s.perfect > 0) list.push(['HERO OF PERCUSSIVE REPAIR', 'A PERFECTLY TIMED SMACK']);
    if (s.fightersLost > 0) list.push(['FRIENDSHIP MEDAL (REVOKED)', 'THEN REINSTATED. CLERICAL.']);
    if (s.cantClimb > 0) list.push(['ICARUS, SECOND CLASS', 'SENT A MIG-21 TOO HIGH']);
    if (s.nukes > 0) list.push(['ORDER OF THE SECOND SUN', 'RESPONSIBLE USE OF THE ATOM']);
    if (s.coffees >= 6) list.push(['ORDER OF THE SAMOVAR', 'HAS NOT BLINKED SINCE TUESDAY']);
    if (g.money >= 60000000) list.push(['FIVE-YEAR SPENDING BANNER', 'OVERFULFILLED THE BUDGET']);
    if (s.missed >= 3) list.push(['UNAVAILABLE FOR COMMENT', 'LET IT RING']);
    list.push(['HERO OF SOCIALIST SITTING', 'FOR REMAINING SEATED']);
    return list.slice(0, 4);
  },

  reportLeft: (rep) => ['CAPITALISTS STOPPED', String(rep.stats.bombers)],
  reportRight: (rep, money) => [
    ['CITIES LOST, OFFICIALLY', 'NONE'],
    ['CITIES LOST, ACTUALLY', String(rep.down)],
    ['AEROFLOT SHOT DOWN', String(rep.stats.airliners)],
    ['OUR OWN JETS LOST', String(rep.stats.fightersLost)],
    ['CALLS TAKEN / MISSED', rep.stats.calls + ' / ' + rep.stats.missed],
    ['UFOS SEEN / SHOT', rep.stats.ufoSeen + ' / ' + rep.stats.ufoShot],
    ['RUBLES (SECRET)', money(rep.money)],
  ],

  text: {
    intro: [
      ['marshal', 'COMRADE! THE MOTHERLAND IS A CIRCLE AND YOU ARE LOOKING AT IT.'],
      ['commissar', 'THE PARTY EXPECTS ZERO LOSSES. AND IF NOT, ZERO REPORTED.'],
    ],
    rebuilt: '{CITY} HAS BEEN REBUILT IN ONE NIGHT. MOSTLY PLYWOOD.',
    replaced: ['commissar', 'A REPLACEMENT JET HAS ARRIVED. THE PEOPLE HAVE MANY.'],
    deny: {
      RANGE_JET: 'BEYOND THE RING: SEND THE MIG-25', RANGE: 'OUT OF ROCKET RANGE', EMPTY: 'NO ROCKETS LEFT',
      SENT: 'ALREADY ON ITS WAY', NONE: 'NO JET FREE', SHIELD: 'SHIELDED! GUARDS FIRST',
      ROCKET: 'ONLY A ROCKET STOPS THAT', DRY: 'NO COOLANT! SEND HIM HOME', HIGH: 'TOO HIGH: SEND THE MIG-25',
      NOTEA: 'THE SAMOVAR IS EMPTY', NOPAPERS: 'NO MORE PAPERS TONIGHT', TUBES: 'TUBES OUT! NOTHING FIRES', NO: 'NYET',
    },
    gagHint: {
      tube: 'CLICK THE HOT TUBE IN THE MACHINE ROOM',
      roll: 'SMACK THE CABINET AS IT COMES ROUND',
      moth: 'SQUASH THE CAPITALIST COCKROACH',
      abduct: 'CLICK THE SAUCER. TAKE IT BACK',
      sitter: 'NO MIG-25! CLICK THE DRUNK MECHANIC',
    },
    trouble: {
      tube: 'PULL THE HOT TUBE', roll: 'SMACK THE CABINET', moth: 'SQUASH THE COCKROACH',
      abduct: 'CLICK THAT SAUCER', sitter: 'CLICK THE MECHANIC',
    },
    machineOk: 'NOMINAL, SAYS PARTY',
    sitterNoise: 'HIC', sitterTag: 'SEND HIM HOME', sitterGone: 'HOME TO BED! +100',
    bingo: 'THE SHORT JET CANNOT LEAVE THE RING: SEND THE MIG-25',
    recovered: 'ROCKET RETURNED',
    away: 'VEGA AWAY!',
    pilot: { bomber: 'PILOT: CAPITALIST!', spy: 'PILOT: A SPY PLANE!', saucer: 'PILOT: IT IS ROUND!', airliner: 'AEROFLOT. HOLD FIRE.', goose: 'PILOT: A STATE GOOSE', ufo: 'PILOT: WHAT IS THAT?!' },
    sendLong: 'USE THE MIG-25 (2)',
    scandal: { callout: 'THAT WAS AEROFLOT!', who: 'commissar', banner: 'INCIDENT!  INCIDENT!  INCIDENT!', headline: 'YOU SHOT DOWN AEROFLOT' },
    gooseKill: 'A STATE GOOSE! -300',
    friendlyFire: 'THAT WAS OUR OWN FALCON!',
    geiger: 'DOSIMETER: WITHIN PLAN',
    nukeWords: ['URAAAA!!!', 'TWO FOR ONE!', 'VAPORIZED!', 'GLORIOUS. POINTLESS.'],
    nukeLesson: { who: 'marshal', banner: 'THE S-200 PERFORMS', headline: 'I HAVE NEVER FELT SO ALIVE',
      body: 'IT DOES NOT CARE WHOSE PLANE IT IS. CHECK THE DASHED CIRCLE BEFORE YOU PRESS, COMRADE.' },
    raidNote: 'HIGH AND FAST: MIG-25 (2) OR ROCKET (3). NOT MIG-21',
    spyNote: 'SPY PLANE! SEND THE MIG-25 BEFORE THE FILM IS FULL',
    spyLesson: { who: 'commissar', banner: 'A SPY IN OUR SKY', headline: 'HE IS TAKING PICTURES',
      body: 'IT CIRCLES OUTSIDE THE RING AND FLIES TOO HIGH FOR ROCKETS. CLICK IT, SEND THE MIG-25 (2) BEFORE HIS FILM IS FULL.' },
    carrierLesson: { who: 'marshal', banner: 'HE IS NOT COMING CLOSER', headline: 'A MISSILE CARRIER',
      body: 'IT PARKS OUTSIDE THE RING AND COUNTS DOWN. KILL IT FIRST: THE MIG-25 (2) REACHES IT, OR A ROCKET.' },
    carrierNote: 'CARRIER COUNTING DOWN: MIG-25 (2) OR ROCKET (3)',
    cruise: 'IT FIRED! ROCKET IT!',
    cruiseNote: 'THAT MISSILE IS TOO FAST FOR JETS: ROCKET IT (3)',
    abductNote: 'KILL IT BEFORE THE COUNT ENDS TO PUT THE CITY BACK',
    abductLesson: { who: 'tech', banner: 'IT IS PULLING', verb: 'IT IS STEALING ',
      body: 'THE SAUCER IS BEAMING THE CITY UP. SHOOT IT DOWN BEFORE THE COUNT REACHES ZERO AND EVERYBODY COMES BACK.' },
    unmask: 'IT IS A SAUCER IN A HAT!',
    cityCard: {
      who: 'pravda', banner: 'ANOTHER GREAT VICTORY', standsWho: 'pravda',
      fell: '{CITY} IMPROVED!', taken: '{CITY} TOURS SPACE', stands: '{CITY} STANDS FIRM!',
      takenBody: 'THE WHOLE CITY VOLUNTEERS FOR THE SPACE PROGRAMME. ', lost: 'LOSSES: ',
    },
    gameOver: 'THE MOTHERLAND HAS BEEN POSTPONED',
    doomReady: 'THE TSAR BOMBA IS WARM',
    doomCard: { who: 'marshal', banner: 'THE FORM YOU SIGNED', headline: 'THE TSAR BOMBA IS WARM',
      body: 'SHIELDS ARE DOWN. ONE BUTTON AND IT IS ALL OVER. ALL OF IT. OR BE A HERO THE SLOW WAY.' },
    bigCard: { who: 'marshal', banner: 'THE PLAN IS OVERFULFILLED', headline: 'THE BIG RED BUTTON',
      body: 'IT IS LOADED! CLICK IT TO LIFT THE COVER, CLICK AGAIN TO FIRE. OR PRESS X TWICE. SAVE IT OR SPEND IT.' },
    noBig: 'THE PLAN IS NOT YET FULFILLED',
    toysStolen: 'THE SAUCER HAS YOUR TOYS. CLICK IT!',
    wrongTube: 'THAT TUBE WAS FINE. THE HOT ONE!',
    teaBanner: 'TEA BREAK. THE WORLD WAITS POLITELY.',
    pingBanner: 'PAPERS! EVERYBODY SHOW YOUR PAPERS!',
    helpBanner: 'ROCKETS FROM THE WEST... HELPING?!',
    nightClear: 'SHIFT OVER. THE MOTHERLAND IS STILL THERE.',
    win: 'THE PLAN IS FULFILLED IN FIVE DAYS!',
    geeseHint: 'GEESE WOBBLE. PAPERS! (V) SHOWS WHICH IS WHICH',
    friendHint: 'COMRADE. LEAVE IT ALONE',
    longHint: 'OUTSIDE THE RING: MIG-25 (2), OR WAIT FOR IT',
    turnback: 'IT LEFT. EMBARRASSED.',
    saucerLesson: { who: 'tech', banner: 'COMRADE. COMRADE.', headline: 'THAT IS NOT A BOMBER',
      body: 'IT WEAVES. SOME OF THEM HOP. SHOOT IT LIKE ANYTHING ELSE, JUST A LITTLE FASTER.' },
    ufoLesson: { who: 'tech', banner: 'COMRADE. COMRADE! COMRADE.', headline: 'THAT IS NOT ON ANY LIST',
      body: 'TOO FAST FOR ANYBODY WE KNOW. ITS WAKE SWATS WHATEVER FLIES. YOU MAY SHOOT IT. THE MANUAL DOES NOT SAY WHAT HAPPENS THEN.' },
    invasion: 'YOU SHOT IT. NOW THERE ARE MANY OF THEM.',
    ufoInBlast: 'UFO IN THE BLAST!',

    score: 'HEROISM', cityDead: 'BETTER', coffee: 'TEA', brewing: 'BREWING', ping: 'PAPERS!',
    toysHidden: 'A SAUCER HAS YOUR SAMOVAR', bigFill: 'SHOOT THINGS TO FULFIL THE PLAN',

    missilesOnly: 'ROCKETS ONLY',
    ruin: 'IMPROVED', egg: 'FREEDOM EGG', notOurs: 'NOT A COMRADE', impostorSays: '"DA. DA. BEEP."',
    confirmed: 'CONFIRMED CAPITALIST', airlinerHold: 'AEROFLOT. HOLD!', gooseHold: 'STATE GOOSE. HOLD!',
    likely: 'LIKELY CAPITALIST', squawk: 'SQUAWKS COMRADE', airliner: 'AEROFLOT', farOut: 'FAR OUT (DUGA)',
    lostCorner: 'CITIES IMPROVED', deaf: 'DEAFENED BY PATRIOTISM',

    decisionFooter: 'NOBODY WILL CHECK. EVERYBODY WILL REMEMBER.',
    pauseRows: [
      ['CLICK A BLIP', 'IDENTIFY IT'],
      ['RIGHT-CLICK IT', 'ROCKET'],
      ['1 / 2 / 3', 'MIG-21 / MIG-25 / ROCKET'],
      ['TAB, R, ESC', 'NEXT, RECALL, DESELECT'],
      ['C / V / X', 'TEA / PAPERS / BIG BUTTON'],
      ['Y / N', 'THE TELEPHONE'],
      ['RED / CYAN / PINK', 'TROUBLE / FRIEND / NOT OURS'],
      ['GLOWING TUBE', 'CLICK IT'],
    ],
    pauseButtons: ['BACK TO YOUR POST', 'DESERT? CLICK AGAIN'],
    pickTitle: 'THE COMMITTEE GRANTS ONE REQUEST',
    pickSub: 'CHOOSE ONE. THE OTHER TWO GO TO A DIFFERENT DACHA.',
    pickCost: 'COST TO THE PEOPLE: ',
    medalsTitle: 'MEDALS AWARDED, BY ORDER OF THE PEOPLE',
    endPrompt: 'CLICK OR PRESS ENTER FOR THE FRONT DESK',
    defect: 'DEFECT',
  },
};
