// 3x5 bitmap font, the recurring cast, and every satirical line in the game.
import { pset, rect } from './render.js';
import { pick } from './config.js';

// Each glyph: 5 rows, 3 bits per row (4 = left, 2 = middle, 1 = right).
const F = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7],
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [6, 1, 2, 4, 7], 3: [6, 1, 2, 1, 6], 4: [5, 5, 7, 1, 1],
  5: [7, 4, 6, 1, 6], 6: [3, 4, 6, 5, 2], 7: [7, 1, 2, 2, 2], 8: [2, 5, 2, 5, 2], 9: [2, 5, 3, 1, 6],
  ' ': [0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 2], ',': [0, 0, 0, 2, 4], ':': [0, 2, 0, 2, 0], ';': [0, 2, 0, 2, 4],
  '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2], "'": [2, 2, 0, 0, 0], '"': [5, 5, 0, 0, 0], '-': [0, 0, 7, 0, 0],
  '+': [0, 2, 7, 2, 0], '/': [1, 1, 2, 4, 4], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4], '$': [3, 6, 2, 3, 6],
  '%': [5, 1, 2, 4, 5], '#': [5, 7, 5, 7, 5], '=': [0, 7, 0, 7, 0], '>': [4, 2, 1, 2, 4], '<': [1, 2, 4, 2, 1],
  '*': [0, 5, 2, 5, 0], '&': [2, 5, 2, 5, 3], '_': [0, 0, 0, 0, 7], '[': [6, 4, 4, 4, 6], ']': [3, 1, 1, 1, 3],
  '@': [2, 5, 7, 4, 3], '^': [2, 5, 0, 0, 0], '|': [2, 2, 2, 2, 2], '~': [0, 3, 6, 0, 0],
};

export function drawText(str, x, y, c, s = 1) {
  str = String(str).toUpperCase();
  let cx = Math.round(x); y = Math.round(y);
  for (const ch of str) {
    const g = F[ch] || F['?'];
    if (ch !== ' ') {
      for (let r = 0; r < 5; r++) {
        const bits = g[r];
        for (let b = 0; b < 3; b++) if (bits & (4 >> b)) {
          if (s === 1) pset(cx + b, y + r, c); else rect(cx + b * s, y + r * s, s, s, c);
        }
      }
    }
    cx += 4 * s;
  }
  return cx;
}
export const textW = (str, s = 1) => { const n = String(str).length; return n ? n * 4 * s - s : 0; };
export function centerText(str, cx, y, c, s = 1) { drawText(str, Math.round(cx - textW(str, s) / 2), y, c, s); }

export function wrap(str, n) {
  const words = String(str).toUpperCase().split(/\s+/).filter(Boolean);
  const out = []; let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
    else { out.push(cur); cur = w; }
    while (cur.length > n) { out.push(cur.slice(0, n)); cur = cur.slice(n); }
  }
  if (cur) out.push(cur);
  return out;
}

// The cast. c = teletype color index.
export const WHO = {
  GEN: { tag: 'GEN. HACKMORE', full: 'GEN. T.J. "BULLDOG" HACKMORE, USAF', c: 3 },
  TECH: { tag: 'SGT. PIKE', full: 'SGT. WENDELL PIKE, TUBE MAINTENANCE', c: 2 },
  REP: { tag: 'REP. BUDD', full: 'REP. ELROY BUDD, HOUSE APPROPRIATIONS', c: 2 },
  CON: { tag: 'HOLLISTER', full: 'MR. R. HOLLISTER, PRIME CONTRACTOR', c: 1 },
  PILOT: { tag: 'BLUE LEAD', full: 'BLUE LEADER', c: 2 },
  SAGE: { tag: 'SAGE', full: 'SAGE', c: 1 },
};

export const LINES = {
  start: [
    ['GEN', 'GENTLEMEN, THE SKY IS FULL OF COMMUNISTS AND IT IS YOUR JOB TO EMPTY IT.'],
    ['TECH', 'UH, THE COMPUTER IS WARM. THAT IS EITHER GOOD OR VERY BAD.'],
    ['REP', 'EVERY BUTTON YOU PRESS MAKES A TAXPAYER CRY. PRESS RESPONSIBLY.'],
  ],
  kill: [
    ['GEN', 'OUTSTANDING! ONE LESS RED IN MY AIRSPACE.'],
    ['GEN', 'SPLASH ONE! I WANT THAT ON A COMMEMORATIVE PLATE.'],
    ['GEN', 'THAT IS HOW WE SAY HELLO IN THIS SECTOR.'],
    ['REP', 'LOVELY. AND WHO PAYS TO SWEEP UP THE WRECKAGE?'],
    ['GEN', 'BEAUTIFUL. I HAVE NOT BEEN THIS HAPPY SINCE THE H-BOMB.'],
    ['CON', 'A FINE RESULT. WE WILL MENTION IT IN OUR NEXT BROCHURE.'],
  ],
  killFast: [
    ['GEN', 'SUPERSONIC AND STILL NOT FAST ENOUGH FOR AMERICAN KNOW-HOW!'],
    ['CON', 'PER CLAUSE 9, THAT KILL COUNTS AS A CONTRACT MILESTONE.'],
  ],
  scandal: [
    ['REP', 'YOU SHOT DOWN A DC-6 FULL OF SHRINERS. I HAVE TO ATTEND EVERY FUNERAL.'],
    ['REP', 'AN AIRLINER?! MY PHONE HAS NOT STOPPED RINGING. IT IS MY MOTHER.'],
    ['GEN', 'IN FAIRNESS, IT WAS FLYING IN A VERY COMMUNIST MANNER.'],
  ],
  friendlyFire: [
    ['GEN', 'THAT WAS ONE OF OURS, SON. IT COMES OUT OF YOUR PAY. ALL OF IT.'],
    ['REP', 'WE PAID FOR THAT AIRPLANE TWICE. ONCE TO BUILD IT, ONCE TO LOSE IT.'],
  ],
  vidFriend: [
    ['PILOT', 'VISUAL: IT IS AN AIRLINER. KIDS WAVING AT THE WINDOWS. RTB.'],
    ['PILOT', 'THAT IS A STRATOCRUISER, SIR. THE STEWARDESS WAVED. RTB.'],
    ['PILOT', 'FRIENDLY. HE ASKED ME FOR DIRECTIONS TO IDLEWILD. RTB.'],
  ],
  vidOurs: [['PILOT', 'THAT IS ONE OF OURS. HE SAYS HI. RTB.']],
  vidHostile: [
    ['PILOT', 'VISUAL CONFIRMS RED STARS. ENGAGING.'],
    ['PILOT', 'NO AIRLINER, SIR. NOBODY SERVES BORSCHT ON A DC-6. ENGAGING.'],
  ],
  ghost: [
    ['PILOT', 'NOTHING HERE BUT A CLOUD SHAPED LIKE KHRUSHCHEV. RTB.'],
    ['PILOT', 'EMPTY SKY, SIR. YOUR COMPUTER IS SEEING THINGS. RTB.'],
    ['TECH', 'THAT TRACK WAS A FLIPPED BIT. SORRY. SORRY.'],
  ],
  tooHigh: [
    ['PILOT', 'CEILING REACHED. HE IS 12,000 FEET ABOVE ME AND WAVING. RTB.'],
    ['PILOT', 'CANNOT CLIMB TO HIM. I CAN READ HIS TAIL NUMBER THOUGH. RTB.'],
    ['GEN', 'AN F-102 VERSUS THAT? SEND A MISSILE, SON. AIRPLANES ARE FOR PARADES.'],
  ],
  miss: [
    ['PILOT', 'FALCONS MISSED. COMING AROUND AGAIN.'],
    ['PILOT', 'MISSILE WENT STUPID. RE-ATTACKING.'],
  ],
  missileMiss: [
    ['CON', 'THE MISSILE PERFORMED WITHIN SPECIFICATIONS. THE SPECIFICATIONS ARE GENEROUS.'],
    ['TECH', 'UH, IT MISSED. IT IS STILL GOING. TOWARD CANADA.'],
  ],
  missileGhost: [
    ['TECH', 'THE MISSILE BLEW UP A PATCH OF EMPTY SKY. VERY ACCURATELY.'],
    ['REP', 'ONE POINT TWO MILLION DOLLARS TO KILL A RUMOR.'],
  ],
  recall: [['PILOT', 'ROGER, RTB.'], ['PILOT', 'COMING HOME. SAVE ME SOME COFFEE.']],
  retarget: [['PILOT', 'ROGER, NEW VECTOR.'], ['PILOT', 'CHANGING COURSE. MAKE UP YOUR MIND, SCOPE.']],
  bingo: [['PILOT', 'BINGO FUEL. RTB.']],
  tubeWarn: [
    ['TECH', 'UH, SIR? TUBE BANK 14 IS GLOWING A COLOR I DO NOT LIKE.'],
    ['TECH', 'I SMELL HOT DUST. THAT IS 55,000 TUBES HAVING A BAD DAY.'],
  ],
  coreWarn: [
    ['TECH', 'PARITY ALARM ON CORE MEMORY. THE LITTLE DONUTS ARE CONFUSED.'],
    ['TECH', 'CORE IS FLIPPING BITS. IT MAY SEE AIRPLANES THAT ARE NOT THERE.'],
  ],
  linkWarn: [
    ['TECH', 'MODEM TO THE GAP-FILLER IS SQUEALING. SOMEBODY PICKED UP THE PHONE IN BANGOR.'],
    ['TECH', 'LOST THE LINE TO A RADAR SITE. THE OPERATOR SAYS PLEASE HOLD.'],
  ],
  repairDone: [
    ['TECH', 'FIXED IT! I THINK. DO NOT TOUCH ANYTHING.'],
    ['TECH', 'BACK ONLINE. I USED A HAIRPIN AND A PRAYER.'],
    ['CON', 'REPAIR COMPLETE. INVOICE TO FOLLOW.'],
  ],
  busy: [['TECH', 'ALL MY GUYS ARE UP TO THEIR ELBOWS IN TUBES ALREADY, SIR.']],
  level: [
    ['GEN', 'ANOTHER MINUTE OF FREEDOM. THE COMMIES WILL SEND MORE. GOOD.'],
    ['REP', 'I HAVE REVIEWED YOUR SPENDING. I HAD TO LIE DOWN.'],
    ['CON', 'CONGRATULATIONS ON SURVIVING. OUR CATALOG IS ENCLOSED.'],
    ['TECH', 'THE COMPUTER MADE IT THROUGH ANOTHER ONE. I AM AS SURPRISED AS YOU.'],
  ],
  cityHitSaved: [['GEN', 'THE PAMPHLET WORKED! OR THE BOMB WAS A DUD. EITHER WAY, PRINT MORE PAMPHLETS.']],
  nuke: [
    ['GEN', 'NOW THAT IS WHAT I CALL AIR DEFENSE!'],
    ['REP', 'IS THE SKY SUPPOSED TO GLOW LIKE THAT?'],
    ['CON', 'THE WARHEAD IS FULLY GUARANTEED. CLAIMS MUST BE FILED IN PERSON.'],
  ],
  fastSeen: [['TECH', 'UH, THAT TRACK IS DOING 1100 KNOTS AT 55,000. THE F-102 CANNOT GET UP THERE.']],
  spend: [
    ['REP', 'ANOTHER MISSILE? I COULD HAVE BUILT A BRIDGE. A SMALL ONE. TO NOWHERE.'],
    ['REP', 'DO YOU KNOW WHAT ONE OF THOSE COSTS? NEITHER DOES THE CONTRACTOR, WHICH WORRIES ME.'],
  ],
};
export const line = (key) => pick(LINES[key]);

export const NEWSREEL = [
  ['GEN', 'ACCEPTABLE LOSSES. WE HAVE OTHER CITIES.'],
  ['REP', 'CONGRESS WILL FORM A COMMITTEE, ONCE WE FIND THE COMMITTEE ROOM.'],
  ['CON', 'REGRETTABLY, THE CITY WAS NOT COVERED UNDER WARRANTY.'],
  ['TECH', 'MY MOM LIVED THERE. NO, WAIT, SHE MOVED. PHEW. WAIT, WHERE?'],
  ['GEN', 'THE MAYOR ASSURES ME THE CRATER WILL MAKE A FINE PARK.'],
  ['REP', 'PROPERTY VALUES HAVE NEVER BEEN LOWER. OR GLOWIER.'],
];
export const SCANDAL_HEAD = ['AIRLINER DOWNED BY OUR OWN MISSILE', 'SAGE SHOOTS DOWN THE 6:15 TO IDLEWILD', 'SHRINERS LOST OVER SECTOR; GENERAL "REGRETS PAPERWORK"'];
export const CLOSERS = [
  ['GEN', 'I HAVE RECOMMENDED YOU FOR A MEDAL AND A LONG REST.'],
  ['REP', 'THE COMMITTEE THANKS YOU AND HAS SEIZED YOUR CAR.'],
  ['CON', 'WE ARE PLEASED TO OFFER SAGE MARK II. AT ONLY TWICE THE PRICE.'],
  ['TECH', 'CAN I GO HOME NOW? THE TUBES ARE LOOKING AT ME.'],
];
