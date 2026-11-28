// 3x5 bitmap font, recurring characters, portraits, teletype and all the satire.

import { sprite, rect, AMBER, DIM } from './render.js';

// Each glyph is five rows of three bits.
const G = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011',
  D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100',
  G: '011 100 101 101 011', H: '101 101 111 101 101', I: '111 010 010 010 111',
  J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010',
  P: '110 101 110 100 100', Q: '010 101 101 110 011', R: '110 101 110 101 101',
  S: '011 100 010 001 110', T: '111 010 010 010 010', U: '101 101 101 101 111',
  V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111',
  0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '110 001 010 100 111',
  3: '110 001 010 001 110', 4: '101 101 111 001 001', 5: '111 100 110 001 110',
  6: '011 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111',
  9: '111 101 111 001 110',
  '.': '000 000 000 000 010', ',': '000 000 000 010 100', ':': '000 010 000 010 000',
  ';': '000 010 000 010 100', '!': '010 010 010 000 010', '?': '110 001 010 000 010',
  "'": '010 010 000 000 000', '"': '101 101 000 000 000', '-': '000 000 111 000 000',
  '+': '000 010 111 010 000', '/': '001 001 010 100 100', '(': '001 010 010 010 001',
  ')': '100 010 010 010 100', '[': '011 010 010 010 011', ']': '110 010 010 010 110',
  $: '011 110 010 011 110', '%': '101 001 010 100 101', '*': '000 101 010 101 000',
  '=': '000 111 000 111 000', '<': '001 010 100 010 001', '>': '100 010 001 010 100',
  '#': '101 111 101 111 101', '&': '010 101 010 101 011', _: '000 000 000 000 111',
  '^': '010 101 000 000 000', '|': '010 010 010 010 010',
};

const GLYPHS = new Map();
for (const [ch, rows] of Object.entries(G)) {
  GLYPHS.set(ch, rows.split(' ').join(''));
}

export const textWidth = (s, scale = 1) => Math.max(0, String(s).length * 4 - 1) * scale;

export function drawText(s, x, y, c, scale = 1) {
  s = String(s).toUpperCase();
  x = Math.round(x);
  y = Math.round(y);
  for (let i = 0; i < s.length; i++) {
    const g = GLYPHS.get(s[i]);
    if (!g) continue;
    const gx = x + i * 4 * scale;
    for (let p = 0; p < 15; p++) {
      if (g[p] === '1') rect(gx + (p % 3) * scale, y + Math.floor(p / 3) * scale, scale, scale, c);
    }
  }
}

export const drawTextC = (s, cx, y, c, scale = 1) =>
  drawText(s, cx - textWidth(s, scale) / 2, y, c, scale);

export const drawTextR = (s, rx, y, c, scale = 1) =>
  drawText(s, rx - textWidth(s, scale), y, c, scale);

export function wrap(s, maxChars) {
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

export function money(n) {
  return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function clock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------------------------------------------------------------- characters

export const CAST = {
  general: { name: 'GEN. BUCK HARDWICK', tag: 'GEN HARDWICK' },
  tech: { name: 'SGT. PEMBERTON, TUBES', tag: 'SGT PEMBERTON' },
  congress: { name: 'REP. THADDEUS PORKWELL', tag: 'REP PORKWELL' },
  operator: { name: 'DELORES, SWITCHBOARD', tag: 'DELORES' },
};

// 16x18 portraits: '.' clear, 1 dim, 2 bright, 3 amber, 0 black.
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

export function drawPortrait(who, x, y, scale = 3) {
  rect(x - 2, y - 2, 16 * scale + 4, 18 * scale + 4, AMBER);
  rect(x - 1, y - 1, 16 * scale + 2, 18 * scale + 2, 0);
  for (let j = 0; j < 18 * scale; j += 4) rect(x, y + j, 16 * scale, 1, DIM);
  sprite(PORTRAITS[who] || PORTRAITS.general, x, y, scale);
}

// ---------------------------------------------------------------- lines

export const LINES = {
  start: [
    ['general', 'SON, THE FREE WORLD IS A CIRCLE AND YOU ARE LOOKING AT IT.'],
    ['tech', 'S-SIR, ALL 49,000 TUBES ARE WARM. MOST OF THEM.'],
  ],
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
  noMissiles: [
    ['congress', 'OUT OF MISSILES. SHALL I PASS A BAKE SALE?'],
  ],
  faultTubes: [
    ['tech', 'T-TUBE BANK 7 IS FLICKERING. I SMELL TOAST.'],
    ['tech', 'SIR, A 6SN7 IS GLOWING A COLOR I DO NOT LIKE.'],
  ],
  faultCore: [
    ['tech', 'PARITY ALARM! THE CORE IS REMEMBERING THINGS WRONG!'],
    ['tech', 'MEMORY FAULT, SIR. A BIT HAS FLIPPED. SEVERAL BITS.'],
  ],
  faultModem: [
    ['operator', 'THE LINE TO SITE {SITE} IS MAKING A SHRIEKING NOISE.'],
    ['operator', 'SITE {SITE} MODEM IS GOING. SOMEONE PICKED UP IN THE KITCHEN.'],
  ],
  fixed: [
    ['tech', 'F-FIXED IT. I HIT IT WITH THE SMALL WRENCH.'],
    ['tech', 'ALL BETTER, SIR. PLEASE DO NOT ASK HOW.'],
  ],
  expired: [
    ['tech', 'IT, UH, FIXED ITSELF. I WOULD LIKE CREDIT ANYWAY.'],
    ['operator', 'THE FAULT HUNG UP ON ITS OWN.'],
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
  DETROIT: 'AUTOMAKERS UNVEIL A NEW CONVERTIBLE: THE WHOLE FACTORY.',
  'NEW YORK': 'RENTS DOWN SHARPLY. BROKERS CALL IT A FIXER-UPPER.',
  OMAHA: 'STRATEGIC AIR COMMAND ASKS WHO WAS WATCHING OMAHA.',
  TOLEDO: 'HOLY TOLEDO, SAYS NOBODY, FROM TOLEDO.',
};

export const PAMPHLET_LINES = [
  'CITIZENS HID UNDER DESKS. INCREDIBLY, THIS TIME IT WORKED.',
  'THE PAMPHLET HELD. DO NOT COUNT ON IT TWICE.',
];

// ---------------------------------------------------------------- teletype

export function createTeletype(cols = 39, keep = 40) {
  return {
    cols,
    lines: [],   // {text, color}
    queue: [],
    typed: 0,
    say(who, text) {
      const name = CAST[who] ? CAST[who].tag : who;
      this.queue.push({ text: name + ':', color: AMBER });
      for (const l of wrap(text, cols - 1)) this.queue.push({ text: ' ' + l, color: DIM });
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
