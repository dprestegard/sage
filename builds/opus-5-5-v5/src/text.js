// Recurring characters, portraits, the teletype and all the satire.

import { C, rect, frame, sprite } from './vga.js';

export function money(n) {
  return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function clock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------------------------------------------------------------- characters

export const CAST = {
  general: { name: 'GEN. BUCK HARDWICK', tag: 'GEN HARDWICK', color: C.AMBER },
  tech: { name: 'SGT. PEMBERTON, TUBES', tag: 'SGT PEMBERTON', color: C.CYAN },
  congress: { name: 'REP. THADDEUS PORKWELL', tag: 'REP PORKWELL', color: C.RED },
  operator: { name: 'DELORES, SWITCHBOARD', tag: 'DELORES', color: C.P7 },
};

// 16x18 portraits: '.' clear, '0' black, '1', '2', '3' recolored per character.
const PORTRAITS = {
  general: [
    '....33333333....',
    '...3333223333...',
    '..333332233333..',
    '.33333333333333.',
    '...1111111111...',
    '...2222222222...',
    '...2000220002...',
    '...2202222022...',
    '...2222222222...',
    '...2222112222...',
    '...2200000022...',
    '...22022220233..',
    '....22222222.333',
    '.....222222....3',
    '..111132231111..',
    '.11131132311311.',
    '1113331111133311',
    '1111311111113111',
  ],
  tech: [
    '................',
    '.....111111.....',
    '...1111111111...',
    '..111222222111..',
    '..122222222221..',
    '..222222222222..',
    '..233332233332..',
    '..230032230032..',
    '..233332233332..',
    '..222222222222.2',
    '...2222112222..2',
    '...2222222222...',
    '...2220000222...',
    '....22222222....',
    '.....222222.....',
    '..111112211111..',
    '.11313111111111.',
    '1113331111111111',
  ],
  congress: [
    '................',
    '.....222222.....',
    '...2222222222...',
    '..222222222222..',
    '..122222222221..',
    '..220022220022..',
    '..222022220222..',
    '..222222222222..',
    '..222221122222..',
    '..221111111122..',
    '..222000000222..',
    '...2222222222...',
    '....22222222....',
    '...3.222222.3...',
    '..11332222331...',
    '.1111133331111..',
    '111112332111111.',
    '111111331111111.',
  ],
  operator: [
    '....33333333....',
    '...3333333333...',
    '..333333333333..',
    '.33322222222333.',
    '.33222222222233.',
    '1132222222222311',
    '1132002222002311',
    '1132202222022311',
    '1132222222222311',
    '.33222211222233.',
    '.33222222222233.',
    '.31222333322133.',
    '..1122222222333.',
    '...11.2222......',
    '....1113311.....',
    '..111111111111..',
    '.11111111111111.',
    '1111111111111111',
  ],
};

// VGA recoloring: uniform, skin and accent per character.
const PORTRAIT_MAP = {
  general: { 0: C.BLACK, 1: C.OLIVE, 2: C.SKIN, 3: C.AMBER },
  tech: { 0: C.BLACK, 1: C.BROWN, 2: C.SKIN, 3: C.CYAN },
  congress: { 0: C.BLACK, 1: C.SLATE, 2: C.SKIN, 3: C.RED },
  operator: { 0: C.BLACK, 1: C.CYAN, 2: C.SKIN, 3: C.AMBER },
};

export function drawPortrait(who, x, y, scale = 3) {
  const w = 16 * scale;
  const h = 18 * scale;
  rect(x - 3, y - 3, w + 6, h + 6, C.SLATE);
  rect(x - 2, y - 2, w + 4, h + 4, C.BLACK);
  rect(x, y, w, h, C.NAVY);
  sprite(PORTRAITS[who] || PORTRAITS.general, x, y, scale, PORTRAIT_MAP[who] || PORTRAIT_MAP.general);
  frame(x - 3, y - 3, w + 6, h + 6, C.GRAY);
}

// ---------------------------------------------------------------- lines

export const LINES = {
  kill: [
    ['general', 'BEAUTIFUL! I FELT THAT ONE IN MY MEDALS.'],
    ['general', 'ONE LESS! KEEP THAT TRIGGER FINGER MOIST.'],
    ['congress', 'FINE SHOOTING. WAS THAT THE EXPENSIVE ONE?'],
    ['general', 'SPLASH! SOMEBODY GET THIS OPERATOR A CIGAR.'],
    ['operator', 'HOLD PLEASE. THE ENEMY WOULD LIKE TO COMPLAIN.'],
  ],
  fighterKill: [
    ['general', 'MY FLYBOY LOOKED HIM IN THE EYE FIRST. CLASSY.'],
    ['congress', 'A FIGHTER KILL! WE GET THE PLANE BACK! BLESS YOU.'],
  ],
  bomarc: [
    ['congress', 'THERE GOES A SMALL HIGH SCHOOL.'],
    ['congress', 'THAT MISSILE WAS BUILT IN MY DISTRICT. FIRE MORE.'],
    ['general', 'BIRD IS AWAY! NO TAKE-BACKS!'],
  ],
  fighter: [
    ['general', 'GO TAKE A LOOK, BOYS. WAVE IF THEY ARE FRIENDLY.'],
    ['operator', 'INTERCEPTOR IS ON THE LINE. HE SOUNDS TIRED.'],
  ],
  miss: [
    ['general', 'MISSED?! AIM WITH YOUR GUT, SON!'],
    ['tech', 'S-STATISTICALLY, SIR, THAT WAS EXPECTED.'],
    ['congress', 'THAT MISS COST A SMALL HOSPITAL. A NICE ONE.'],
    ['general', 'HE DODGED! NOBODY TOLD ME THEY COULD DODGE!'],
  ],
  missileMiss: [
    ['congress', 'A MILLION DOLLARS, AND IT WENT RIGHT PAST HIM.'],
    ['general', 'MISSED! FIRE ANOTHER ONE, THEY ARE TAX DEDUCTIBLE!'],
    ['tech', 'THE PROXIMITY FUSE WAS, UH, NOT PROXIMATE.'],
  ],
  winchester: [
    ['operator', 'PILOT SAYS HE IS WINCHESTER. HE SAYS IT LIKE A SWEAR.'],
    ['general', 'OUT OF AMMO? THROW YOUR HELMET AT HIM!'],
  ],
  gunnerDamaged: [
    ['general', 'THE TAIL GUNNER WINGED HIM! THAT IS CHEATING!'],
    ['operator', 'PILOT REPORTS NEW HOLES IN HIS AIRPLANE. HE IS COMING HOME.'],
  ],
  gunnerLost: [
    ['congress', 'WE LOST THE WHOLE AIRPLANE? DOES IT HAVE A WARRANTY?'],
    ['general', 'A TAIL GUNNER! WHO LETS THEM HAVE TAIL GUNNERS?!'],
  ],
  visualFriend: [
    ['operator', 'PILOT SAYS IT IS AN AIRLINER. A STEWARDESS WAVED.'],
    ['congress', 'AN AIRLINER! THANK HEAVEN YOU LOOKED FIRST.'],
    ['general', 'CIVILIANS. DISAPPOINTING. COME ON HOME.'],
  ],
  visualGhost: [
    ['tech', 'S-SIR, HE SAYS THERE IS NOTHING THERE. THAT WAS US.'],
    ['general', 'NOTHING THERE? THEY HAVE INVISIBLE BOMBERS!'],
    ['tech', 'IT IS A GHOST, SIR. PROBABLY A WARM CAPACITOR.'],
  ],
  visualCarrier: [
    ['operator', 'PILOT SAYS THERE IS A MISSILE STRAPPED UNDER THAT ONE.'],
    ['general', 'A CARRIER! KILL IT BEFORE IT LETS GO!'],
  ],
  cantClimb: [
    ['general', 'HE IS AT 60,000 FEET! DID YOU SEND A KITE?'],
    ['operator', 'PILOT SAYS HE CAN SEE IT. HE CANNOT REACH IT.'],
    ['general', 'FAST MOVERS GET MISSILES! WRITE IT ON YOUR HAND!'],
    ['congress', 'WE PAID FOR A SUPERSONIC JET. SUPER-ISH, I GUESS.'],
  ],
  scandal: [
    ['congress', 'THAT WAS FLIGHT 12 TO CLEVELAND! I HAD A COUSIN ON IT! WELL, A DONOR!'],
    ['congress', 'HEARINGS! THERE WILL BE HEARINGS! TELEVISED ONES!'],
    ['general', 'OFFICIALLY THAT WAS A WEATHER BALLOON WITH LUGGAGE.'],
  ],
  friendlyFire: [
    ['general', 'YOU VAPORIZED MY OWN PILOT! HE OWED ME TWELVE DOLLARS!'],
    ['congress', 'THAT AIRCRAFT WAS NOT PAID OFF.'],
  ],
  attack: [
    ['general', 'THEY ARE ON TOP OF {CITY}! DO SOMETHING!'],
    ['operator', '{CITY} IS ON LINE ONE. THEY SOUND CONCERNED.'],
    ['tech', 'S-SIR, {CITY} IS ABOUT TO BE VERY WARM.'],
  ],
  unknown: [
    ['operator', 'SOMETHING UNIDENTIFIED IS HEADED FOR {CITY}, HONEY. COULD BE ANYBODY.'],
    ['tech', 'UNKNOWN TRACK NEAR {CITY}, SIR. WE NEVER ASKED IT.'],
  ],
  noMissiles: [
    ['congress', 'OUT OF MISSILES. SHALL I PASS A BAKE SALE?'],
  ],
  faultWarn: [
    ['tech', 'SOMETHING IN THE MACHINE JUST WENT CLUNK, SIR.'],
    ['tech', 'I SMELL HOT DUST. THAT IS NEVER GOOD DUST.'],
    ['operator', 'THE MACHINE ROOM IS MAKING ITS UNHAPPY NOISE AGAIN.'],
    ['tech', 'A RELAY JUST SAID A BAD WORD, SIR.'],
  ],
  fixed: [
    ['tech', 'F-FIXED IT. I HIT IT WITH THE SMALL WRENCH.'],
    ['tech', 'ALL BETTER, SIR. PLEASE DO NOT ASK HOW.'],
  ],
  nothingWrong_tubes: [
    ['tech', 'NOTHING WRONG WITH THE TUBES, SIR. THEY ARE VERY HAPPY TUBES.'],
    ['tech', 'TUBES ARE FINE, SIR. I COUNTED ALL 49,000. TWICE.'],
  ],
  nothingWrong_core: [
    ['tech', 'CORE CHECKS OUT, SIR. EVERY BIT IS A BIT.'],
    ['tech', 'NOTHING WRONG WITH THE CORE. I ASKED IT A RIDDLE AND IT GOT IT.'],
  ],
  nothingWrong_modem: [
    ['operator', 'THE MODEMS ARE FINE, HONEY. I CALLED EVERY ONE. THEY ARE FINE.'],
    ['operator', 'NOTHING WRONG WITH THE LINES. THE GIRLS IN OSCEOLA SAY HELLO.'],
  ],
  offline: [
    ['tech', 'C-COMPUTER IS OFFLINE. YOU ARE ON YOUR OWN, SIR. GOOD LUCK.'],
    ['general', 'NO COMPUTER? IN MY DAY WE SHOT DOWN BOMBERS WITH A PENCIL.'],
  ],
  online: [
    ['tech', 'COMPUTER IS BACK. IT HAS FORGOTTEN EVERYTHING. LIKE ME AFTER BINGO.'],
  ],
  sweepStop: [
    ['tech', 'SWEEP IS STOPPED WHILE WE SWAP TUBES. DO NOT TOUCH THE GLASS.'],
  ],
  busy: [
    ['operator', 'BUSY SIGNAL. REDIALING. HOLD PLEASE.'],
  ],
  relayHeld: [
    ['operator', 'A LINE DROPPED BUT THE MICROWAVE RELAY CAUGHT IT.'],
  ],
  landed: [
    ['operator', 'AN AIRLINER HAS LANDED AT {CITY}. PASSENGERS UNAWARE.'],
  ],
  staticBomber: [
    ['tech', 'S-SIR, SOMEBODY IS PLAYING A VACUUM CLEANER INTO OUR RADAR.'],
    ['general', 'STATIC! THE COWARD IS HIDING IN THE FUZZ!'],
    ['operator', 'THERE IS A HISS ON EVERY LINE, HONEY. LIKE A KETTLE.'],
  ],
  sTrack: [
    ['tech', 'GOT HIM! THE LINES CROSS RIGHT THERE. I DREW IT WITH A RULER.'],
    ['operator', 'THE COMPUTER SAYS IT FOUND THE NOISY ONE.'],
  ],
  missileAway: [
    ['general', 'MISSILE AWAY! FIGHTERS CANNOT CATCH IT! USE A MISSILE ON THE MISSILE!'],
    ['congress', 'A MISSILE TO SHOOT DOWN THEIR MISSILE. WHAT A GREAT DAY FOR CONTRACTORS.'],
  ],
  carrierHome: [
    ['general', 'THE CARRIER IS RUNNING HOME. SHOOT IT ANYWAY, OUT OF PRINCIPLE.'],
  ],
  siteHit: [
    ['operator', '{SITE} IS NOT ANSWERING. THE LINE JUST HISSES.'],
    ['general', 'THEY HIT {SITE}! THE NERVE! THAT WAS OURS!'],
  ],
  siteRestored: [
    ['tech', '{SITE} IS BACK UP. DUCT TAPE, SIR. MILITARY GRADE.'],
  ],
  siteShrug: [
    ['general', 'HA! {SITE} TOOK THE HIT AND SPAT IT OUT. CONCRETE, SON.'],
  ],
  slipped: [
    ['general', 'IT SAID IT WAS A FRIEND! IT LIED! WE TRUSTED IT!'],
    ['congress', 'THE COMPUTER WAS TOLD IT WAS A FRIEND. THE COMPUTER IS VERY TRUSTING.'],
  ],
  genie: [
    ['general', 'THE GENIE! THREE WISHES, AND EVERY ONE OF THEM GOES BANG!'],
  ],
  sleigh: [
    ['operator', 'LINE ONE, SIR. A LITTLE GIRL. SHE SAYS THE NEWSPAPER PRINTED OUR NUMBER FOR SANTA.'],
    ['general', 'TELL HER WE ARE TRACKING HIM. AND SOMEBODY FIND THAT NEWSPAPER.'],
  ],
  idle: [
    ['operator', 'THE CAFETERIA IS SERVING CREAMED CHIPPED BEEF AGAIN. I AM SO SORRY.'],
    ['tech', 'S-SIR, THE COMPUTER WEIGHS 250 TONS. I HAVE NAMED IT HERBERT.'],
    ['general', 'WHEN THIS IS OVER, REMIND ME TO HAVE THE MOON INVESTIGATED.'],
    ['congress', 'I HAVE A BILL TO MAKE THE SCOPE SQUARE. MORE ROOM FOR MY DISTRICT.'],
    ['operator', 'YOUR MOTHER CALLED. SHE SAYS SIT UP STRAIGHT.'],
    ['tech', 'THE AIR CONDITIONING USES MORE POWER THAN THE TOWN. THE TOWN IS UPSET.'],
    ['general', 'I HAVE NOT BLINKED SINCE 1952. IT IS A DISCIPLINE.'],
    ['congress', 'THIS ROOM COSTS ELEVEN DOLLARS A SECOND. PLEASE BREATHE LESS.'],
    ['operator', 'THE LIGHT GUN IS NOT A TOY, HONEY. STOP POINTING IT AT DALE.'],
    ['tech', 'IF THE TUBES HUM IN A MINOR KEY, SIR, THAT IS NORMAL. MOSTLY.'],
  ],
  faultNamed: [
    ['tech', 'MARGINAL CHECK SAYS IT IS THE {SYS}, SIR. PRESS {KEY}.'],
  ],
};

export function pickLine(key, rng, vars = {}) {
  const list = LINES[key];
  if (!list) return null;
  const [who, raw] = list[Math.floor(rng() * list.length) % list.length];
  const text = raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  return { who, text };
}

export const CITY_PUNCHLINES = {
  DULUTH: 'RESIDENTS REPORT THE WEATHER HAS FINALLY WARMED UP.',
  BOSTON: 'THE HARBOR NOW CONTAINS TEA, AND ALSO BOSTON.',
  'NEW YORK': 'RENTS DOWN SHARPLY. BROKERS CALL IT A FIXER-UPPER.',
  WASHINGTON: 'CONGRESS FORMS A COMMITTEE TO FIND OUT WHERE WASHINGTON WENT.',
  'ST. LOUIS': 'THE BREWERIES REPORT THE BEER IS ALREADY WARM.',
  OMAHA: 'STRATEGIC AIR COMMAND ASKS WHO WAS WATCHING OMAHA.',
};

export const PAMPHLET_LINES = [
  'CITIZENS HID UNDER DESKS. INCREDIBLY, THIS TIME IT WORKED.',
  'THE PAMPHLET HELD. DO NOT COUNT ON IT TWICE.',
];

// ---------------------------------------------------------------- teletype

export function createTeletype(cols = 35, keep = 40) {
  return {
    cols,
    lines: [],   // {text, color}
    queue: [],
    typed: 0,
    say(who, text) {
      const cast = CAST[who];
      this.queue.push({ text: (cast ? cast.tag : who) + ':', color: cast ? cast.color : C.AMBER });
      for (const l of wrapText(text, cols - 1)) this.queue.push({ text: ' ' + l, color: C.GRAY });
      // Never let a busy sky back the teletype up far behind events.
      while (this.queue.length > 8) this.lines.push(this.queue.shift());
    },
    update(dt) {
      if (!this.queue.length) return 0;
      const before = Math.floor(this.typed);
      this.typed += dt * 90;
      const cur = this.queue[0];
      if (this.typed >= cur.text.length) {
        this.lines.push(this.queue.shift());
        if (this.lines.length > keep) this.lines.splice(0, this.lines.length - keep);
        this.typed = 0;
      }
      return Math.floor(this.typed) > before ? 1 : 0;
    },
    visible(n) {
      const out = this.lines.slice(-n);
      if (this.queue.length) {
        out.push({ text: this.queue[0].text.slice(0, Math.floor(this.typed)) + '_', color: this.queue[0].color });
        if (out.length > n) out.shift();
      }
      return out;
    },
    reset() { this.lines = []; this.queue = []; this.typed = 0; },
  };
}

function wrapText(s, maxChars) {
  const out = [];
  let cur = '';
  for (const word of String(s).split(' ')) {
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= maxChars) cur += ' ' + word;
    else { out.push(cur); cur = word; }
  }
  if (cur) out.push(cur);
  return out;
}
