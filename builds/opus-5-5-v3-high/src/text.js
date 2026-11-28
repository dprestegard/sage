// Bitmap font (3x5), the recurring cast, their portraits, and every satirical line.

import { rect, sprite, BG, DIM, BRIGHT, AMBER } from './render.js';

// Each glyph: five rows, each row a 3-bit number written as one octal digit (4 = left pixel).
const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553',
  H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555',
  O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557',
  V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757',
  7: '71222', 8: '75757', 9: '75716',
  '.': '00002', ',': '00024', ':': '02020', ';': '02024', '!': '22202', '?': '61202',
  "'": '22000', '"': '55000', '-': '00700', '+': '02720', '/': '11244', '(': '12221',
  ')': '42224', '$': '36736', '%': '51245', '*': '05250', '=': '07070', '<': '12421',
  '>': '42124', '#': '57575', '&': '25253', '_': '00007', '[': '32223', ']': '62226',
  '^': '25000', '|': '22222', '@': '25743', '~': '03600',
};

const GLYPH = {};
for (const [ch, s] of Object.entries(FONT)) {
  const bits = [];
  for (const d of s) {
    const v = parseInt(d, 8);
    bits.push((v >> 2) & 1, (v >> 1) & 1, v & 1);
  }
  GLYPH[ch] = bits;
}

export const textWidth = (s, scale = 1) => Math.max(0, String(s).length * 4 - 1) * scale;

export function drawText(s, x, y, c, scale = 1) {
  s = String(s).toUpperCase();
  x = Math.round(x);
  y = Math.round(y);
  for (let i = 0; i < s.length; i++) {
    const g = GLYPH[s[i]];
    if (!g) continue;
    const gx = x + i * 4 * scale;
    for (let p = 0; p < 15; p++) {
      if (g[p]) rect(gx + (p % 3) * scale, y + ((p / 3) | 0) * scale, scale, scale, c);
    }
  }
}

export const drawTextC = (s, cx, y, c, scale = 1) => drawText(s, Math.round(cx - textWidth(s, scale) / 2), y, c, scale);
export const drawTextR = (s, rx, y, c, scale = 1) => drawText(s, rx - textWidth(s, scale), y, c, scale);

// Text on a solid background box, for labels on the busy scope.
export function drawLabel(s, x, y, c, bg = BG, pad = 1) {
  rect(x - pad, y - pad, textWidth(s) + pad * 2, 5 + pad * 2, bg);
  drawText(s, x, y, c);
}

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

export const money = (n) => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function clock(sec) {
  const s = Math.max(0, Math.floor(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// ---------------------------------------------------------------- the cast

export const CAST = {
  general: { name: 'GEN. T.J. "THUNDER" BRASSWELL', short: 'BRASSWELL', role: 'AIR DEFENSE COMMAND' },
  tech: { name: 'CPL. NORBERT FIZZ', short: 'FIZZ', role: 'TUBE SHOP, NIGHT SHIFT' },
  senator: { name: 'SEN. HOMER PENNYWHISTLE', short: 'PENNYWHISTLE', role: 'APPROPRIATIONS' },
  contractor: { name: 'MR. DALE VOSS', short: 'VOSS', role: 'AMALGAMATED COMPUTING CORP.' },
  pilot: { name: 'CAPT. "SKIP" O\'MALLEY', short: 'SKIP', role: 'INTERCEPTOR PILOT' },
};

// 14x16 portraits. '.' clear, '0' black, '1' dim, '2' bright, '3' amber.
const FACES = {
  general: [
    '..3333333333..',
    '.333332233333.',
    '33333322333333',
    '..1111111111..',
    '..2222222222..',
    '.22002222002..',
    '.22222222222..',
    '..222211222...',
    '..2222222222..',
    '..2200000022.3',
    '..2222222222.3',
    '...22222222.33',
    '..1113333111..',
    '.111133331111.',
    '11311111111311',
    '11331111113311',
  ],
  tech: [
    '....111111....',
    '...11111111...',
    '..1222222221..',
    '..2222222222..',
    '..3333223333..',
    '..3003223003..',
    '..3333223333..',
    '..2222222222..',
    '..2222112222..',
    '...22200222...',
    '...22022022...',
    '....222222....',
    '..1112222111..',
    '.11112112111..',
    '11111211211111',
    '111.11221.1111',
  ],
  senator: [
    '..............',
    '....222222....',
    '...22222222...',
    '..2222222222..',
    '..2111111112..',
    '.22202222022..',
    '.22222222222..',
    '..222211222...',
    '..2222222222..',
    '..2223333222..',
    '...22222222...',
    '...22222222...',
    '..1111331111..',
    '.111113311111.',
    '11111133111111',
    '11111133111111',
  ],
  contractor: [
    '...11111111...',
    '..1111111111..',
    '..1222222221..',
    '..2222222222..',
    '..2333223332..',
    '..2303223032..',
    '..2333223332..',
    '..2222222222..',
    '..2222112222..',
    '..2220000222..',
    '...22222222...',
    '....222222....',
    '..2221331222..',
    '.122213312221.',
    '11122133122211',
    '11122133122211',
  ],
  pilot: [
    '....333333....',
    '...33333333...',
    '..3333333333..',
    '..3111111113..',
    '..3122112213..',
    '..3111111113..',
    '..2222222222..',
    '..2222112222..',
    '..2220000222..',
    '...22222222...',
    '...11111111...',
    '..1111111111..',
    '.111113311111.',
    '11111133111111',
    '11111111111111',
    '11111111111111',
  ],
};

const FACE_MAP = { 0: BG, 1: DIM, 2: BRIGHT, 3: AMBER };

export function drawPortrait(who, x, y, scale = 2) {
  const rows = FACES[who];
  if (!rows) return;
  sprite(rows, x, y, FACE_MAP, scale);
}

// ---------------------------------------------------------------- lines

// [who, text]. `pickLine` draws from a shuffled deck per key so lines rarely repeat.
export const LINES = {
  intro: [
    ['general', 'EVENING, SON. YOU HAVE THE SCOPE. BOMBERS ARE BAD. AIRLINERS ARE VOTERS. TRY TO KEEP THOSE TWO STRAIGHT.'],
  ],
  firstLevel: [
    ['general', 'NO REPLY MEANS A MISSILE. GARBLED MEANS SEND A PILOT TO LOOK. FRIEND MEANS HANDS OFF.'],
  ],
  bomberSpotted: [
    ['general', 'UNIDENTIFIED TRACK INBOUND. LOOKS COMMUNIST FROM HERE.'],
    ['general', 'BLIP ON THE SCOPE, SON. GO GET IT.'],
    ['tech', 'UH, SIR? THERE IS A DOT. IT IS MOVING TOWARD A CITY. I THOUGHT YOU SHOULD KNOW.'],
    ['general', 'HOSTILE INBOUND. THIS IS WHAT WE PRACTICED FOR. MOSTLY.'],
  ],
  fighterLaunch: [
    ['pilot', 'WHEELS UP. GOING TO TAKE A LOOK.'],
    ['pilot', 'SCRAMBLING. SOMEBODY SAVE ME A DONUT.'],
    ['pilot', 'ROGER, VECTORING. HOPE IT IS NOT GEESE AGAIN.'],
  ],
  missileLaunch: [
    ['general', 'MISSILE AWAY! NOW THAT IS DEFENSE SPENDING YOU CAN SEE.'],
    ['senator', 'THERE GOES A SCHOOL. A WHOLE SCHOOL, ON A ROCKET.'],
    ['contractor', 'ANOTHER SATISFIED LAUNCH. INVOICE TO FOLLOW.'],
    ['general', 'FIRE IN THE HOLE. AND IN THE SKY. MOSTLY THE SKY.'],
  ],
  kill: [
    ['general', 'SPLASH ONE! THAT IS HOW WE DO IT IN THE AIR DEFENSE COMMAND.'],
    ['general', 'SCRATCH ONE RED BOMBER. I WANT THAT ON A PLAQUE.'],
    ['pilot', 'SPLASH. HEADING HOME. TELL MY WIFE I AM A HERO.'],
    ['general', 'GOOD SHOOTING, SON. I MAY LET YOU CALL ME T.J.'],
  ],
  visualAirliner: [
    ['pilot', 'VISUAL: IT IS A DC-7. PASSENGERS ARE WAVING. HOLDING FIRE.'],
    ['pilot', 'EYEBALL ID: AIRLINER. STEWARDESS GAVE ME A LOOK. RETURNING.'],
    ['pilot', 'THAT IS A CONSTELLATION FULL OF SHRINERS. NOT SHOOTING.'],
  ],
  visualGhost: [
    ['pilot', 'NOTHING OUT HERE BUT MOONLIGHT. YOUR COMPUTER IS SEEING THINGS.'],
    ['pilot', 'NO CONTACT. ALL I SEE IS SKY AND REGRET.'],
  ],
  visualGeese: [
    ['pilot', 'VISUAL: GEESE. CANADIAN GEESE. THEY LOOK SMUG.'],
    ['pilot', 'IT IS A FLOCK OF GEESE, SIR. THEY ARE NOT IMPRESSED BY ME.'],
  ],
  visualBomber: [
    ['pilot', 'VISUAL: RED STAR ON THE TAIL. ENGAGING.'],
    ['pilot', 'EYES ON A BEAR. NOT THE FUZZY KIND. ENGAGING.'],
  ],
  cantClimb: [
    ['pilot', 'HE IS AT 62,000 FEET. MY CEILING IS 54. I AM WAVING AT HIM. HE IS NOT WAVING BACK.'],
    ['pilot', 'TOO HIGH, TOO FAST. I AM AFTERBURNING AND LOSING. SEND A MISSILE.'],
    ['general', 'THE F-102 CANNOT GO THAT HIGH? WHO SIGNED FOR THIS AIRPLANE?'],
  ],
  recall: [
    ['pilot', 'RETURNING TO BASE. NO HARD FEELINGS.'],
    ['pilot', 'ROGER, BREAKING OFF. WAS JUST GETTING INTERESTING.'],
  ],
  retarget: [
    ['pilot', 'NEW VECTOR. MAKE UP YOUR MIND, SCOPE.'],
    ['pilot', 'COPY, CHANGING TARGETS. MY FUEL GAUGE IS JUDGING YOU.'],
  ],
  airlinerDown: [
    ['senator', 'AN AIRLINER? THOSE ARE CONSTITUENTS! WITH LUGGAGE!'],
    ['general', 'WELL. THEY WERE FLYING IN A VERY SUSPICIOUS STRAIGHT LINE.'],
    ['contractor', 'THE MISSILE PERFORMED EXACTLY AS DESIGNED. TARGET SELECTION IS NOT IN OUR CONTRACT.'],
  ],
  geeseDown: [
    ['senator', 'TWO HUNDRED THOUSAND DOLLARS TO KILL GEESE. I HAVE A SHOTGUN THAT COSTS NINE.'],
    ['general', 'THOSE GEESE HAD IT COMING. LOOK AT THEIR FORMATION.'],
  ],
  ghostShot: [
    ['tech', 'UH. YOU SHOT A, A GHOST, SIR. THE CORE INVENTED IT. I AM SO SORRY.'],
    ['senator', 'WE ARE NOW PAYING TO SHOOT IMAGINARY AIRPLANES. SPLENDID.'],
  ],
  cityThreat: [
    ['general', 'BOMBER CLOSING ON A CITY! DO SOMETHING DECISIVE!'],
    ['tech', 'SIR? THE CITY RING IS FLASHING. THAT IS, UH, THE BAD RING.'],
  ],
  cityHit: [
    ['general', 'WE LOST A CITY. I WANT THE NAME OF EVERY BOMBER RESPONSIBLE.'],
    ['senator', 'THAT WAS IN A SWING STATE.'],
    ['tech', 'OH NO. MY MOTHER LIVES TH- NO, WAIT, THAT IS THE OTHER ONE. STILL. OH NO.'],
  ],
  levelUp: [
    ['general', 'NEW SHIFT, NEW BOMBERS. THEY ARE GETTING BOLDER, SON.'],
    ['senator', 'ANOTHER HOUR OF OVERTIME. THE TAXPAYER WEEPS.'],
    ['contractor', 'DELIGHTED TO REPORT THE THREAT IS GROWING. SO IS OUR CATALOG.'],
    ['tech', 'SHIFT CHANGE. I HAVE BEEN AWAKE FOR THIRTY HOURS. THE TUBES HUM AT ME.'],
  ],
  missileEmpty: [
    ['general', 'OUT OF MISSILES? CALL THE CONTRACTOR. CALL HIM TWICE.'],
    ['contractor', 'MORE MISSILES ARE ON BACKORDER. ALSO MORE INVOICES.'],
  ],
  noFighters: [
    ['pilot', 'ALL INTERCEPTORS ARE UP OR REFUELING. I COULD TAKE A BICYCLE.'],
  ],
  outOfRange: [
    ['general', 'OUT OF MISSILE RANGE. WAIT FOR IT TO COME CLOSER, LIKE A MAN.'],
  ],
  nuke: [
    ['general', 'YEE-HAW! NOW THAT IS A RAID-BUSTER! LOOK AT THAT LIGHT!'],
    ['contractor', 'THE W31 ADDS A CERTAIN CONCLUSIVENESS. AVAILABLE NOW IN BULK.'],
    ['senator', 'THE SUNRISE WAS EARLY TODAY. FOUR MINUTES EARLY AND TWO MILES WIDE.'],
  ],
  fastSpotted: [
    ['general', 'FAST MOVER, HIGH ALTITUDE! THAT IS A MISSILE JOB, SON!'],
    ['tech', 'UH, THAT ONE IS VERY FAST. AND VERY HIGH. I DO NOT LIKE IT.'],
  ],
  raidSpotted: [
    ['general', 'MULTIPLE BOMBERS! A RAID! THIS IS IT! PROBABLY!'],
  ],
  // Machine trouble
  tubeWarn: [
    ['tech', 'UH-OH. TUBE BANK FOUR IS FLICKERING. THAT IS NOT A GOOD FLICKER.'],
    ['tech', 'I SMELL HOT GLASS. THAT IS EITHER A TUBE OR MY LUNCH.'],
  ],
  tubeHit: [
    ['tech', 'TUBE OUT. SWEEP IS SLOWING. I CAN FIX IT. PROBABLY. PRESS X.'],
  ],
  coreWarn: [
    ['tech', 'PARITY ALARM ON THE CORE! THE LITTLE DONUTS ARE CONFUSED!'],
    ['contractor', 'A MINOR MEMORY EVENT. OUR CORE REMEMBERS MORE THAN MOST CONGRESSMEN.'],
  ],
  coreHit: [
    ['tech', 'CORE IS CORRUPTED. IFF MAY LIE TO YOU. TRUST A PILOT\'S EYES.'],
  ],
  modemWarn: [
    ['tech', 'A MODEM LINK IS SQUEALING. SOMEBODY IN DULUTH PICKED UP THE PHONE AGAIN.'],
    ['general', 'WHO IS ON THE RADAR LINE? GET OFF THE LINE, MOTHER!'],
  ],
  modemHit: [
    ['tech', 'WE LOST THE LINK TO A RADAR SITE. THAT PIE SLICE IS BLIND NOW.'],
  ],
  fixed: [
    ['tech', 'FIXED IT! I MEAN. IT IS FIXED. I DID THAT. ON PURPOSE.'],
    ['tech', 'ALL BETTER. I ONLY BURNED ONE FINGER.'],
    ['contractor', 'REPAIR COMPLETE. WARRANTY VOID, OF COURSE.'],
  ],
  kickGood: [
    ['tech', 'YOU KICKED THE CABINET AND IT WORKED?! THAT IS NOT IN THE MANUAL.'],
    ['general', 'PERCUSSIVE MAINTENANCE. THEY DO NOT TEACH THAT AT WEST POINT. THEY SHOULD.'],
  ],
  kickBad: [
    ['tech', 'PLEASE DO NOT KICK IT. IT IS WORSE NOW. IT IS WORSE AND IT KNOWS.'],
    ['tech', 'OW. THAT WAS MY FOOT. ALSO THE FAULT GOT LONGER.'],
  ],
  phone: [
    ['senator', 'QUICK CALL: HOW MUCH DID THAT LAST MISSILE COST? NEVER MIND. I CAN HEAR IT.'],
    ['contractor', 'JUST CALLING TO SAY OUR NEW MODEL HAS EVEN MORE TUBES.'],
    ['general', 'SON, THE PRESIDENT IS WATCHING. NOT THIS. BASEBALL. BUT STILL.'],
  ],
};

const decks = {};
export function pickLine(key, rnd = Math.random) {
  const src = LINES[key];
  if (!src) return ['general', key];
  if (!decks[key] || decks[key].length === 0) {
    decks[key] = src.slice().sort(() => rnd() - 0.5);
  }
  return decks[key].pop();
}

// Newsreel punchlines for a lost city.
export const NEWSREEL = [
  ['general', 'OFFICIALS STRESS THE CITY WAS "MOSTLY SYMBOLIC" AND "HAD A LOT OF TRAFFIC ANYWAY."'],
  ['senator', 'SENATOR PENNYWHISTLE PROMISES A STRONGLY WORDED LETTER. AND A NEW CITY, BUDGET PERMITTING.'],
  ['contractor', 'AMALGAMATED COMPUTING ANNOUNCES A CITY-REPLACEMENT PROGRAM. PRICES ON REQUEST.'],
  ['general', 'THE GENERAL CALLS IT "A STRATEGIC REDISTRIBUTION OF REAL ESTATE."'],
  ['tech', 'RESIDENTS WHO DUCKED AND COVERED REPORT FEELING "MUCH LESS PREPARED THAN ADVERTISED."'],
];

export const CITY_NAMES = ['DULUTH', 'FARGO', 'BANGOR', 'BOISE', 'TOPEKA', 'BISMARCK'];
