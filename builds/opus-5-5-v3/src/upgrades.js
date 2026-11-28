// Upgrade pool, the pick-1-of-3 screen, and the vectorscope card drawings traced live.
import { BLACK, DIM, BRIGHT, AMBER, rand } from './config.js';
import { pset, dpset, rect, frame, line, bayer } from './render.js';
import { drawText, textW, centerText, wrap, WHO } from './text.js';
import { addFighter, reinterrogateAll } from './units.js';

// ---- vector art (polylines) ----
function ring(cx, cy, r, n = 10) { const p = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }
function arc(cx, cy, r, a0, a1, n = 8) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }

// Big side views, 130 x 40 boxes, pointing right.
const NIKE = {
  w: 130, h: 40,
  strokes: [
    [[50, 17], [118, 17], [130, 20], [118, 23], [50, 23], [50, 17]],          // sustainer + nose
    [[100, 17], [100, 23]], [[110, 17], [110, 23]],                            // W31 warhead section
    [[58, 17], [66, 8], [76, 8], [79, 17]], [[58, 23], [66, 32], [76, 32], [79, 23]], // sustainer fins
    [[104, 17], [106, 13], [109, 13], [110, 17]], [[104, 23], [106, 27], [109, 27], [110, 23]], // canards
    [[50, 14], [46, 12]], [[50, 26], [46, 28]],                                // interstage
    [[4, 12], [46, 12], [46, 28], [4, 28], [4, 12]],                           // booster cluster outline
    [[4, 16], [46, 16]], [[4, 20], [46, 20]], [[4, 24], [46, 24]],             // four motors
    [[4, 13], [1, 12], [1, 19], [4, 19]], [[4, 21], [1, 21], [1, 28], [4, 27]], // nozzles
    [[10, 12], [5, 2], [15, 2], [22, 12]], [[10, 28], [5, 38], [15, 38], [22, 28]], // booster fins
  ],
  labels: [
    { s: 'BOOSTER X4', at: [20, 12], to: [2, -8] },
    { s: 'SUSTAINER', at: [84, 23], to: [44, 46] },
    { s: 'W31', at: [105, 17], to: [100, -8] },
    { s: 'MACH 3.65', at: [128, 21], to: [96, 46] },
  ],
};
const F106 = {
  w: 130, h: 40,
  strokes: [
    [[6, 18], [30, 16], [52, 18], [62, 18], [82, 15], [110, 16], [130, 20]],   // top line, waisted
    [[6, 24], [30, 25], [52, 23], [62, 23], [82, 25], [110, 23], [130, 20]],   // bottom line
    [[94, 16], [99, 11], [108, 12], [113, 16]],                                 // canopy
    [[10, 18], [18, 2], [30, 2], [34, 17]],                                     // squared-off fin
    [[80, 24], [32, 37], [24, 25]],                                             // delta wing
    [[86, 24], [90, 28], [100, 27]],                                            // intake
    [[6, 18], [2, 19], [2, 23], [6, 24]],                                       // exhaust
  ],
  labels: [
    { s: 'AREA RULE', at: [57, 18], to: [38, -8] },
    { s: 'DELTA WING', at: [45, 32], to: [2, 46] },
    { s: 'MACH 2.3', at: [126, 21], to: [96, 46] },
    { s: 'GENIE', at: [104, 26], to: [100, -8] },
  ],
};
// Small icons in 30 x 30 boxes.
const ICON = {
  dew: [arc(15, 2, 13, 0.35, 2.8, 8), [[15, 15], [15, 5]], [[15, 15], [9, 29], [21, 29], [15, 15]], [[3, 29], [27, 29]]],
  iffx: [[[4, 10], [26, 10], [26, 27], [4, 27], [4, 10]], [[8, 14], [15, 23]], [[15, 14], [8, 23]], ring(21, 18, 3, 8), [[15, 10], [15, 3], [10, 3]]],
  crew2: [ring(9, 7, 3, 8), [[9, 10], [9, 20]], [[4, 14], [14, 14]], [[9, 20], [5, 28]], [[9, 20], [13, 28]],
    ring(21, 7, 3, 8), [[21, 10], [21, 20]], [[16, 14], [26, 14]], [[21, 20], [17, 28]], [[21, 20], [25, 28]]],
  duck: [[[5, 3], [25, 3], [25, 28], [5, 28], [5, 3]], [[8, 18], [22, 18]], [[10, 18], [10, 25]], [[20, 18], [20, 25]], ring(15, 22, 2, 6), [[8, 7], [22, 7]], [[8, 11], [18, 11]]],
  relay: [[[15, 3], [8, 29]], [[15, 3], [22, 29]], [[10, 22], [20, 22]], [[12, 14], [18, 14]], [[10, 22], [18, 14]],
    [[17, 6], [23, 6], [23, 10], [17, 10]], arc(23, 8, 4, -0.8, 0.8, 4), arc(23, 8, 7, -0.8, 0.8, 4)],
  overtime: [[[15, 2], [18, 8], [18, 23], [21, 28], [9, 28], [12, 23], [12, 8], [15, 2]], [[4, 12], [8, 10], [4, 16], [8, 18]], [[6, 8], [6, 20]]],
  klystron: [ring(15, 13, 9, 12), [[11, 22], [11, 28]], [[15, 22], [15, 28]], [[19, 22], [19, 28]], [[11, 15], [13, 10], [15, 15], [17, 10], [19, 15]]],
  hangar: [arc(15, 24, 12, Math.PI, Math.PI * 2, 10), [[2, 24], [28, 24]], [[10, 20], [20, 20]], [[15, 17], [15, 22]], [[13, 20], [11, 23]], [[17, 20], [19, 23]]],
  tubecart: [[[4, 16], [26, 16], [24, 24], [6, 24], [4, 16]], ring(9, 26, 2, 6), ring(21, 26, 2, 6), ring(10, 11, 3, 8), ring(17, 11, 3, 8), ring(23, 12, 2, 6), [[26, 16], [29, 9]]],
  nike: NIKE.strokes, f106: F106.strokes,
};

// ---- pool ----
export const POOL = [
  { id: 'nike', name: 'NIKE HERCULES', minBreak: 3, big: NIKE,
    effect: 'MISSILE SITES SWITCH TO NIKE HERCULES: MACH 3.65, CATCHES ANYTHING. W31 NUCLEAR WARHEAD KILLS A WHOLE RAID. AND EVERYTHING ELSE NEARBY.',
    memo: ['GEN', 'FINALLY, A MISSILE WITH SOME PERSONALITY. AIRLINERS ARE ADVISED TO FLY ELSEWHERE.'] },
  { id: 'f106', name: 'F-106 DELTA DART', minBreak: 3, big: F106,
    effect: 'INTERCEPTORS BECOME F-106S: MUCH FASTER, CATCH FAST HIGH BOMBERS. KEEPS VISUAL ID AND RECALL. GENIE ROCKET RARELY MISSES.',
    memo: ['CON', 'IT IS THE F-102 BUT FINISHED. THE F-102 WAS A DOWN PAYMENT.'] },
  { id: 'dew', name: 'DEW LINE', icon: 'dew',
    effect: 'BOMBERS SHOW UP FARTHER OUT. MORE TIME BEFORE THEY REACH CITIES.',
    memo: ['GEN', 'RADARS ON TOP OF THE WORLD, MANNED BY MEN WHO HAVE NOT SEEN THE SUN SINCE 1955.'] },
  { id: 'iffx', name: 'IFF MARK X', icon: 'iffx',
    effect: 'IFF STAYS CORRECT EVEN WHEN CORE MEMORY IS CORRUPTED.',
    memo: ['TECH', 'NOW THE BOX TELLS THE TRUTH EVEN WHEN THE COMPUTER IS LYING. IT IS LIKE A PRIEST.'] },
  { id: 'crew2', name: 'SECOND REPAIR CREW', icon: 'crew2',
    effect: 'TWO REPAIRS CAN RUN AT ONCE.',
    memo: ['REP', 'TWO CREWS. DOUBLE THE OVERTIME. I HOPE THEY AT LEAST BRING THEIR OWN SCREWDRIVERS.'] },
  { id: 'duck', name: 'DUCK AND COVER PAMPHLETS', icon: 'duck',
    effect: 'EVERY CITY SURVIVES ONE EXTRA HIT.',
    memo: ['TECH', 'IT SAYS TO HIDE UNDER A DESK. I MEASURED MY DESK. I HAVE QUESTIONS.'] },
  { id: 'relay', name: 'MICROWAVE RELAY LINKS', icon: 'relay',
    effect: 'MODEM LINKS FAIL HALF AS OFTEN, AND REDIALING ALWAYS WORKS.',
    memo: ['CON', 'NO MORE PARTY LINES. THE LADY IN BANGOR WILL HAVE TO FIND ANOTHER HOBBY.'] },
  { id: 'overtime', name: 'MISSILE OVERTIME CONTRACT', icon: 'overtime',
    effect: 'EACH MISSILE SITE HOLDS 3 AND RELOADS FASTER.',
    memo: ['REP', 'THEY ARE BILLING US FOR THE NIGHT SHIFT, THE DAY SHIFT, AND A SHIFT I HAVE NEVER HEARD OF.'] },
  { id: 'klystron', name: 'KLYSTRON RETROFIT', icon: 'klystron',
    effect: 'RADAR SWEEPS FASTER, SO TRACKS UPDATE MORE OFTEN.',
    memo: ['TECH', 'IT HUMS LOUDER NOW. I THINK THAT MEANS IT IS WORKING. OR ANGRY.'] },
  { id: 'hangar', name: 'FIVE-MINUTE ALERT HANGARS', icon: 'hangar',
    effect: 'ONE MORE INTERCEPTOR PER BASE. FIGHTERS REARM TWICE AS FAST.',
    memo: ['GEN', 'MY PILOTS NOW SLEEP IN THEIR COCKPITS. MORALE IS EXCELLENT. I ASSUME.'] },
  { id: 'tubecart', name: 'SPARE TUBE CART', icon: 'tubecart',
    effect: 'TUBE FAILURES HALF AS OFTEN, AND TUBE REPAIRS TAKE HALF THE TIME.',
    memo: ['TECH', 'A CART! WITH WHEELS! I NO LONGER HAVE TO CARRY 400 TUBES IN MY SHIRT.'] },
];

export function apply(G, id) {
  G.upg[id] = true;
  if (id === 'dew') G.detectR = 140;
  if (id === 'iffx') reinterrogateAll(G);
  if (id === 'crew2') G.mach.crews = 2;
  if (id === 'duck') for (const c of G.cities) if (c.alive) { c.hp++; c.maxHp++; }
  if (id === 'overtime') for (const s of G.sites) { s.max = 3; s.every = 14; s.stock = 3; }
  if (id === 'klystron') G.sweep.base = 3.3;
  if (id === 'hangar') for (const b of G.bases) addFighter(G, b);
}

export function offerCards(G, breakNo) {
  const avail = POOL.filter((u) => !G.upg[u.id] && (u.minBreak || 1) <= breakNo);
  const out = [];
  while (out.length < 3 && avail.length) out.push(avail.splice(Math.floor(Math.random() * avail.length), 1)[0]);
  return out;
}

// ---- drawing ----
function prep(strokes) {
  const segs = []; let L = 0;
  for (const s of strokes) for (let i = 0; i < s.length - 1; i++) {
    const [a, b] = [s[i], s[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, l0: L, len }); L += len;
  }
  return { segs, total: L };
}
const cache = new Map();
const TRACE = 1.5;

// Trace strokes into a box at (ox, oy) with scale sc. Returns true when finished.
export function traceArt(key, strokes, ox, oy, sc, t) {
  if (!cache.has(key)) cache.set(key, prep(strokes));
  const { segs, total } = cache.get(key);
  const p = Math.min(1, t / TRACE) * total;
  let dot = null;
  for (const s of segs) {
    if (s.l0 >= p) break;
    const f = Math.min(1, (p - s.l0) / (s.len || 1));
    const ex = s.a[0] + (s.b[0] - s.a[0]) * f, ey = s.a[1] + (s.b[1] - s.a[1]) * f;
    const age = t - (s.l0 / total) * TRACE;
    const X0 = ox + s.a[0] * sc, Y0 = oy + s.a[1] * sc, X1 = ox + ex * sc, Y1 = oy + ey * sc;
    // Afterglow: freshly traced lines are bright, then settle to dim through a dither.
    if (age < 0.3) line(X0, Y0, X1, Y1, BRIGHT);
    else { line(X0, Y0, X1, Y1, DIM); if (age < 0.9) line(X0, Y0, X1, Y1, BRIGHT, 1 - (age - 0.3) / 0.6); }
    if (f < 1) dot = [X1, Y1];
  }
  if (t < TRACE && dot) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) dpset(dot[0] + dx, dot[1] + dy, 0.35, BRIGHT);
    rect(Math.round(dot[0]) - 1, Math.round(dot[1]) - 1, 2, 2, AMBER);
  }
  return t >= TRACE;
}

export const CARD = { w: 148, h: 210, y: 40 };
export const cardX = (i) => 8 + i * 156;

export function drawPick(G) {
  const P = G.pick;
  centerText(`LEVEL ${P.breakNo} SURVIVED. REQUISITION ONE (1) ITEM.`, 240, 8, AMBER);
  centerText('PRESS 1, 2 OR 3, OR CLICK A CARD. (THE GAME IS PAUSED.)', 240, 18, DIM);
  centerText(`CITIES ${G.cities.filter((c) => c.alive).length}/5   SCORE ${G.score()}`, 240, 27, DIM);
  const m = G.ui.mouse;
  P.cards.forEach((u, i) => {
    const x = cardX(i), y = CARD.y, t = P.t - i * 0.15;
    const hov = m.x >= x && m.x < x + CARD.w && m.y >= y && m.y < y + CARD.h;
    rect(x, y, CARD.w, CARD.h, BLACK);
    frame(x, y, CARD.w, CARD.h, hov ? AMBER : DIM);
    if (hov) frame(x + 1, y + 1, CARD.w - 2, CARD.h - 2, AMBER);
    drawText(`[${i + 1}]`, x + 4, y + 4, AMBER);
    const nm = wrap(u.name, 30);
    nm.forEach((l, k) => drawText(l, x + 20, y + 4 + k * 6, BRIGHT));
    // art
    const ay = y + 20;
    frame(x + 4, ay, CARD.w - 8, 74, DIM);
    for (let gx = x + 8; gx < x + CARD.w - 8; gx += 10) for (let gy = ay + 4; gy < ay + 72; gy += 10) pset(gx, gy, DIM);
    if (t > 0) {
      if (u.big) {
        const ox = x + 9, oy = ay + 18;
        const done = traceArt(u.id, u.big.strokes, ox, oy, 1, t);
        if (done) {
          u.big.labels.forEach((lb, k) => {
            if (t - TRACE < k * 0.12) return;
            const lx = ox + lb.to[0], ly = oy + lb.to[1];
            const tw = textW(lb.s);
            const cx = Math.max(x + 6, Math.min(x + CARD.w - 7 - tw, lx));
            line(ox + lb.at[0], oy + lb.at[1], cx + tw / 2, ly + (lb.to[1] < 0 ? 6 : -1), DIM, 1, 1);
            rect(cx - 1, ly - 1, tw + 2, 7, BLACK);
            drawText(lb.s, cx, ly, AMBER);
          });
        }
      } else {
        traceArt(u.id, ICON[u.icon], x + CARD.w / 2 - 30, ay + 7, 2, t);
      }
    }
    let yy = y + 100;
    wrap(u.effect, 35).slice(0, 7).forEach((l) => { drawText(l, x + 5, yy, BRIGHT); yy += 6; });
    yy += 4;
    line(x + 5, yy, x + CARD.w - 6, yy, DIM); yy += 4;
    drawText(`MEMO FROM ${WHO[u.memo[0]].tag}:`, x + 5, yy, DIM); yy += 7;
    wrap(`"${u.memo[1]}"`, 35).slice(0, 9).forEach((l) => { drawText(l, x + 5, yy, DIM); yy += 6; });
  });
}
export function pickHit(G, x, y) {
  for (let i = 0; i < G.pick.cards.length; i++) {
    const cx = cardX(i);
    if (x >= cx && x < cx + CARD.w && y >= CARD.y && y < CARD.y + CARD.h) return i;
  }
  return -1;
}
export { ICON };
