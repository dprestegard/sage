// 3x5 bitmap font and all the satirical teletype lines.
const G = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101111101111', 9: '111101111001110',
  '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', '?': '110001010000010',
  '-': '000000111000000', ':': '000010000010000', '/': '001001010100100', "'": '010010000000000',
  '(': '001010010010001', ')': '100010010010100', '+': '000010111010000', '%': '101001010100101',
  '#': '101111101111101', '>': '100010001010100', '<': '001010100010001', '=': '000111000111000',
  '*': '000101010101000', '_': '000000000000111', '"': '101101000000000',
};

export function drawText(s, x, y, str, c, scale = 1) {
  str = String(str).toUpperCase();
  let cx = Math.round(x); y = Math.round(y);
  for (const ch of str) {
    const g = G[ch];
    if (g) {
      for (let r = 0; r < 5; r++) for (let col = 0; col < 3; col++) {
        if (g[r * 3 + col] !== '1') continue;
        if (scale === 1) s.pset(cx + col, y + r, c);
        else s.rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 4 * scale;
  }
}

export const textWidth = (str, scale = 1) => String(str).length * 4 * scale - scale;

export function centerText(s, cx, y, str, c, scale = 1) {
  drawText(s, Math.round(cx - textWidth(str, scale) / 2), y, str, c, scale);
}

export function wrap(str, max) {
  const lines = [];
  let cur = '';
  for (const w of String(str).split(' ')) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

export const pick = arr => arr[(Math.random() * arr.length) | 0];

export const LINES = {
  start: [
    'DC-12 ONLINE. 55,000 TUBES WARM. GOD HELP US.',
    'SHIFT BEGINS. THE MANUAL IS NINE FEET TALL.',
  ],
  level: [
    'SAC REPORTS MORE CONTACTS. OR GEESE.',
    'THE GENERAL HAS LEFT FOR GOLF. YOU HAVE COMMAND.',
    'RAID SIZE INCREASING. COFFEE NOW RATIONED.',
    'PENTAGON ASKS THAT YOU TRY HARDER.',
    'THIS IS NOT A DRILL. PROBABLY.',
    'CONGRESS WATCHING. LOOK BUSY.',
  ],
  kill: [
    'SPLASH ONE. TAXPAYERS DELIGHTED.',
    'TARGET DESTROYED. PILOT WANTS A RAISE.',
    'SPLASH. NICE SHOOTING, LIGHT GUN.',
    'BOMBER DOWN. VODKA SUPPLY DISRUPTED.',
  ],
  miss: [
    'MISSED. PILOT BLAMES THE SUN.',
    'NO KILL. GUIDANCE WAS AIMED AT CANADA.',
    'MISS. FILING FORM 27-B ANYWAY.',
  ],
  ghost: [
    'TARGET WAS A TUBE ARTIFACT. TELL NO ONE.',
    'WE JUST SHOT AT OUR OWN REFLECTION.',
    'GHOST TRACK. WEAPON EXPENDED ON NOTHING.',
  ],
  tubeFix: [
    'TUBE REPLACED. 54,999 TO GO.',
    'NEW TUBE IN. SMELLS LIKE HOT DUST.',
    'TUBE SEATED. NOBODY TOUCH ANYTHING.',
  ],
  coreFault: [
    'CORE PARITY ERROR. IFF CANNOT BE TRUSTED.',
    'MAGNETIC CORE CONFUSED. SO ARE WE.',
  ],
  coreFix: [
    'CORE RELOADED FROM DRUM. NOBODY PANIC.',
    'MEMORY RESTORED. RE-INTERROGATE TRACKS.',
  ],
  friendly: cs => `THAT WAS ${cs}. FORMS IN TRIPLICATE.`,
  tubeOut: n => `TUBE V${n} BURNED OUT. AIRMAN SENT WITH CART.`,
  siteDown: s => `LINK TO ${s} LOST. SOMEONE PICKED UP THE PHONE.`,
  siteUp: s => `${s} BACK ON THE LINE AT 1300 BAUD.`,
  siteBusy: s => `${s}: BUSY SIGNAL. TRY AGAIN.`,
  city: c => `${c} HAS BEEN... RELOCATED.`,
  busy: 'OPERATOR AT THE RACK. SCOPE UNATTENDED.',
  verdict: score =>
    score < 600 ? 'VERDICT: REASSIGNED TO GREENLAND.' :
    score < 1600 ? 'VERDICT: ADEQUATE. BARELY.' :
    score < 3200 ? 'VERDICT: COMMENDATION (PENDING).' :
    'VERDICT: MEDAL. TELL NO ONE.',
};
