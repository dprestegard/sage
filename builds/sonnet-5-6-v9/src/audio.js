// A small synth on Web Audio: square, triangle, sine and crunchy noise voices,
// a limiter on the way out, and a tiny music sequencer for bosses and breaks.
// The tunes are original: an anthem, two marches, a theremin, a lounge band and
// a balalaika.
// Nothing exists until unlock() runs from a user gesture, as browsers require.
// The nuclear blast is the sonnet-5-5 one with more weight underneath.

let ctx = null;
let master = null;
let musicBus = null;
let noiseBuf = null;
let muted = false;
const lastPlayed = new Map();
const VOLUME = 0.5;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = 0.004;
    limit.release.value = 0.3;
    limit.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    master.connect(limit);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(master);
    // Held-sample noise, crunchier than plain white noise.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) {
      if (i % 4 === 0) v = Math.random() * 2 - 1;
      d[i] = v;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

export const audioState = () => (ctx ? ctx.state : 'none');
export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : VOLUME;
  return muted;
}

export function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

function envelope(g, t, dur, vol, attack = 0.005) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(type, freq, dur, { at = 0, vol = 0.15, to = null, attack, out = master, vibrato = 0 } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 6.2;
    depth.gain.value = freq * vibrato;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.02);
  }
  envelope(g, t, dur, vol, attack);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, { at = 0, vol = 0.2, filter = 'lowpass', freq = 1200, to = null, attack, out = master } = {}) {
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  const g = ctx.createGain();
  envelope(g, t, dur, vol, attack);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

const hz = (n) => 440 * Math.pow(2, n / 12);

// Notes as [semitones from A4 or null for a rest, beats].
function tune(notes, beat, type, vol, at = 0, transpose = 0) {
  let t = at;
  for (const [n, len] of notes) {
    if (n !== null) tone(type, hz(n + transpose), len * beat * 0.92, { at: t, vol });
    t += len * beat;
  }
}

const SOUNDS = {
  select: () => tone('square', 1320, 0.05, { vol: 0.07 }),
  tick: () => tone('square', 2100, 0.012, { vol: 0.025 }),
  click: () => tone('square', 660, 0.03, { vol: 0.07 }),
  iffFriend: () => { tone('triangle', 880, 0.08, { vol: 0.14 }); tone('triangle', 1320, 0.12, { at: 0.08, vol: 0.14 }); },
  iffNo: () => tone('square', 180, 0.18, { vol: 0.1 }),
  iffGarble: () => { for (let i = 0; i < 6; i++) tone('square', 400 + Math.random() * 900, 0.03, { at: i * 0.03, vol: 0.07 }); },
  // Interceptor: a jet spooling up, rising in pitch.
  launchF: () => {
    noise(0.9, { vol: 0.16, filter: 'bandpass', freq: 400, to: 3200, attack: 0.25 });
    tone('triangle', 180, 0.8, { vol: 0.14, to: 720, attack: 0.1 });
  },
  // The long-range jet: bigger, faster, and it takes the windows with it.
  launch25: () => {
    noise(0.14, { at: 0.5, vol: 0.55, freq: 700, to: 90 });
    tone('sine', 72, 0.5, { at: 0.5, vol: 0.5, to: 32 });
    noise(1.1, { vol: 0.24, filter: 'bandpass', freq: 600, to: 5200, attack: 0.18 });
    tone('square', 120, 0.9, { vol: 0.09, to: 980, attack: 0.08 });
    tone('triangle', 240, 0.9, { vol: 0.14, to: 1400, attack: 0.08 });
  },
  // S-75: a rocket thump and a long falling roar.
  launchM: () => {
    tone('square', 140, 0.5, { vol: 0.2, to: 40 });
    noise(1.2, { vol: 0.34, freq: 2400, to: 180 });
    tone('square', 760, 0.25, { vol: 0.07, to: 1900 });
  },
  launchHerc: () => {
    tone('square', 110, 0.8, { vol: 0.24, to: 34 });
    tone('sine', 62, 1.1, { vol: 0.35, to: 30 });
    noise(1.6, { vol: 0.4, freq: 3400, to: 150 });
    tune([[-12, 1], [-5, 1], [0, 2]], 0.09, 'square', 0.09);
  },
  boom: () => { noise(0.55, { vol: 0.35, freq: 1600, to: 90 }); tone('triangle', 150, 0.4, { vol: 0.25, to: 45 }); },
  // A chain link: the pop climbs a step for every link.
  chain: (n = 1) => {
    const f = 220 * Math.pow(2, Math.min(14, n * 2) / 12);
    noise(0.22, { vol: 0.26, freq: 2600, to: 300 });
    tone('square', f, 0.14, { vol: 0.13, to: f * 1.5 });
    tone('triangle', f / 2, 0.2, { vol: 0.22, to: f / 4 });
  },
  combo: (n = 2) => {
    const base = Math.min(12, n * 2);
    tune([[base - 5, 1], [base, 1], [base + 7, 2]], 0.045, 'square', 0.07, 0.05);
  },
  // The films' own noises. Console films are silent: the scope already spoke.
  filmWhistle: () => { tone('sine', 1500, 1.1, { vol: 0.07, to: 320, attack: 0.3 }); noise(1.1, { vol: 0.08, filter: 'bandpass', freq: 500, to: 2400, attack: 0.8 }); },
  filmHit: () => { noise(0.08, { vol: 0.4, filter: 'highpass', freq: 1400 }); noise(1.1, { at: 0.04, vol: 0.34, freq: 700, to: 60 }); tone('sine', 90, 0.8, { vol: 0.5, to: 30 }); },
  filmTick: () => { tone('square', 1760, 0.035, { vol: 0.07 }); tone('square', 880, 0.06, { at: 0.04, vol: 0.05 }); },
  filmBreak: () => { noise(1.4, { vol: 0.26, freq: 2400, to: 120 }); tone('triangle', 130, 1.1, { vol: 0.22, to: 38 }); },
  filmStamp: () => { noise(0.09, { vol: 0.45, freq: 2800, to: 400 }); tone('square', 110, 0.16, { vol: 0.22, to: 60 }); },
  filmNuke: () => {
    noise(0.1, { vol: 0.45, filter: 'highpass', freq: 2000 });
    noise(4.2, { at: 0.12, vol: 0.5, freq: 420, to: 45, attack: 0.5 });
    tone('sine', 55, 3.8, { at: 0.1, vol: 0.55, to: 22, attack: 0.3 });
  },
  filmShock: () => { noise(1.8, { vol: 0.55, freq: 1500, to: 60 }); tone('triangle', 70, 1.4, { vol: 0.4, to: 22 }); },
  // A counter getting very interested, then thinking better of it.
  geiger: () => {
    let at = 0;
    for (let i = 0; i < 46; i++) {
      at += 0.008 + Math.random() * 0.012 + (i * i) / 26000;
      noise(0.012, { at, vol: 0.16 + Math.random() * 0.1, filter: 'highpass', freq: 2600 });
    }
  },
  nuke: () => {
    noise(0.12, { vol: 0.5, filter: 'highpass', freq: 800 });
    noise(2.6, { at: 0.05, vol: 0.55, freq: 900, to: 50 });
    tone('triangle', 90, 2.2, { vol: 0.4, to: 24 });
    tone('square', 55, 1.4, { vol: 0.14, to: 28 });
    // the floor of it
    tone('sine', 68, 1.6, { vol: 0.6, to: 28, attack: 0.012 });
    tone('sine', 41, 2.4, { at: 0.08, vol: 0.45, to: 22 });
    noise(0.5, { at: 0.02, vol: 0.4, freq: 180, to: 60 });
  },
  klaxon: () => {
    for (let i = 0; i < 2; i++) {
      tone('square', 520, 0.2, { at: i * 0.4, vol: 0.13, to: 600 });
      tone('square', 390, 0.18, { at: i * 0.4 + 0.2, vol: 0.13 });
    }
  },
  phone: () => {
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 10; i++) {
        tone('triangle', i & 1 ? 1180 : 940, 0.035, { at: ring * 0.55 + i * 0.035, vol: 0.13 });
      }
    }
  },
  answer: () => { noise(0.05, { vol: 0.2, filter: 'highpass', freq: 2000 }); tone('triangle', 700, 0.08, { at: 0.05, vol: 0.12 }); },
  hangup: () => { noise(0.08, { vol: 0.24, freq: 900 }); tone('square', 110, 0.1, { at: 0.02, vol: 0.12 }); },
  modem: () => {
    for (let i = 0; i < 14; i++) {
      tone('square', 600 + Math.random() * 1700, 0.09, { at: i * 0.085, vol: 0.07, to: 500 + Math.random() * 1900 });
    }
    noise(1.2, { vol: 0.07, filter: 'bandpass', freq: 1800 });
  },
  crackle: () => {
    for (let i = 0; i < 16; i++) noise(0.03, { at: Math.random() * 1.2, vol: 0.28, filter: 'highpass', freq: 1500 });
    tone('triangle', 60, 1.2, { vol: 0.2 });
  },
  tubePop: () => {
    noise(0.05, { vol: 0.5, filter: 'highpass', freq: 2500 });
    tone('triangle', 1400, 0.3, { at: 0.03, vol: 0.18, to: 200 });
    tune([[7, 1], [14, 2]], 0.07, 'triangle', 0.14, 0.2);
  },
  thwack: () => {
    noise(0.16, { vol: 0.6, freq: 1100, to: 100 });
    tone('square', 90, 0.18, { vol: 0.24, to: 40 });
    tone('triangle', 340, 0.25, { at: 0.04, vol: 0.1, to: 300 });
  },
  splat: () => {
    noise(0.14, { vol: 0.45, filter: 'bandpass', freq: 500, to: 160 });
    tone('square', 300, 0.1, { vol: 0.1, to: 80 });
  },
  buzz: () => { for (let i = 0; i < 5; i++) tone('square', 190 + Math.random() * 60, 0.12, { at: i * 0.11, vol: 0.05 }); },
  rollWarn: () => { for (let i = 0; i < 4; i++) noise(0.14, { at: i * 0.2, vol: 0.18, filter: 'bandpass', freq: 300 + i * 260 }); },
  yoink: () => tone('sine', 300, 0.7, { vol: 0.22, to: 1500, vibrato: 0.06 }),
  saucer: () => {
    tone('sine', 620, 0.9, { vol: 0.14, to: 980, vibrato: 0.05 });
    tone('sine', 930, 0.9, { at: 0.12, vol: 0.07, to: 700, vibrato: 0.07 });
  },
  hop: () => tone('sine', 500, 0.14, { vol: 0.16, to: 1400 }),
  egg: () => { tone('triangle', 240, 0.12, { vol: 0.22, to: 520 }); noise(0.07, { at: 0.1, vol: 0.2, filter: 'highpass', freq: 2000 }); },
  honk: () => {
    for (const [at, f] of [[0, 330], [0.16, 260]]) {
      tone('square', f, 0.14, { at, vol: 0.13, to: f * 0.8 });
      tone('square', f * 1.5, 0.14, { at, vol: 0.06, to: f });
    }
  },
  visual: () => { noise(0.08, { vol: 0.1, filter: 'highpass', freq: 3000 }); tune([[12, 1], [19, 1]], 0.06, 'triangle', 0.15, 0.08); },
  cantClimb: () => tune([[-2, 1], [-3, 1], [-4, 1], [-5, 4]], 0.16, 'square', 0.1),
  cityHit: () => { noise(1.4, { vol: 0.5, freq: 700, to: 50 }); tone('triangle', 70, 1.2, { vol: 0.4, to: 28 }); tone('sine', 45, 1.4, { vol: 0.4, to: 24 }); },
  scandal: () => tune([[-9, 2], [-10, 2], [-11, 2], [-14, 6]], 0.14, 'square', 0.12),
  card: () => tune([[0, 1], [4, 1], [7, 2]], 0.06, 'square', 0.07),
  upgrade: () => tune([[0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [12, 3]], 0.08, 'square', 0.1),
  raid: () => { for (let i = 0; i < 3; i++) tone('square', 300, 0.12, { at: i * 0.18, vol: 0.13, to: 520 }); },
  deny: () => { tone('square', 150, 0.09, { vol: 0.1 }); tone('square', 120, 0.12, { at: 0.1, vol: 0.1 }); },
  recall: () => tune([[7, 1], [0, 2]], 0.08, 'square', 0.08),
  restock: () => tune([[-5, 1], [2, 1]], 0.05, 'triangle', 0.1),
  rebuilt: () => tune([[3, 1], [7, 1], [10, 1], [15, 2]], 0.07, 'triangle', 0.18),

  // Toys.
  coffee: () => {
    noise(0.7, { vol: 0.2, filter: 'bandpass', freq: 700, to: 2200, attack: 0.1 });
    for (let i = 0; i < 7; i++) tone('sine', 300 + Math.random() * 500, 0.06, { at: 0.08 * i, vol: 0.14, to: 900 });
    tone('triangle', 880, 1.2, { at: 0.5, vol: 0.1, to: 220 });
  },
  ping: () => {
    tone('sine', 1180, 1.3, { vol: 0.25 });
    tone('sine', 1180, 0.8, { at: 0.34, vol: 0.09 });
    tone('sine', 1180, 0.6, { at: 0.62, vol: 0.04 });
  },
  bigReady: () => tune([[0, 1], [0, 1], [0, 1], [5, 3], [3, 1], [5, 4]], 0.075, 'square', 0.12),
  cover: () => { noise(0.05, { vol: 0.3, filter: 'highpass', freq: 1200 }); tone('square', 420, 0.3, { at: 0.04, vol: 0.09, to: 840 }); },
  quota: () => {
    tune([[0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [12, 1], [16, 3]], 0.07, 'square', 0.1);
    for (let i = 0; i < 6; i++) noise(0.05, { at: i * 0.12, vol: 0.3, filter: 'highpass', freq: 1800 });
  },
  // A very large bear, and his feet.
  bear: () => {
    tone('square', 150, 1.1, { vol: 0.22, to: 82, vibrato: 0.09, attack: 0.08 });
    tone('triangle', 225, 1.1, { vol: 0.28, to: 118, vibrato: 0.11, attack: 0.08 });
    noise(1.1, { vol: 0.2, filter: 'bandpass', freq: 420, to: 190, attack: 0.1 });
    tone('square', 130, 0.9, { at: 1.25, vol: 0.2, to: 70, vibrato: 0.1, attack: 0.08 });
    for (let i = 0; i < 16; i++) noise(0.07, { at: 2.2 + i * 0.22, vol: 0.34, freq: 260 });
  },
  // URA! Two syllables, a great many throats.
  hurrah: () => {
    for (let i = 0; i < 14; i++) {
      const f = 130 + Math.random() * 180;
      const at = Math.random() * 0.12;
      tone('square', f, 0.34, { at, vol: 0.03, to: f * 1.12, attack: 0.06 });
      tone('square', f * 1.2, 1.3, { at: at + 0.38, vol: 0.033, to: f * 1.55, vibrato: 0.03, attack: 0.1 });
    }
    noise(1.8, { vol: 0.24, filter: 'bandpass', freq: 500, to: 1900, attack: 0.25 });
    tone('sine', 55, 1.8, { vol: 0.45, to: 220 });
  },
  // Katyusha: a ragged ripple of launches and that howl.
  katyusha: () => {
    for (let i = 0; i < 14; i++) {
      noise(0.55, { at: i * 0.075, vol: 0.22, filter: 'bandpass', freq: 500 + Math.random() * 500, to: 2600 });
      tone('square', 190 + i * 11, 0.45, { at: i * 0.075, vol: 0.055, to: 880 });
      noise(0.09, { at: i * 0.075, vol: 0.3, freq: 500, to: 90 });
    }
    tone('sine', 58, 1.6, { vol: 0.4, to: 30 });
  },
  tsar: () => {
    tone('square', 200, 1.3, { vol: 0.16, to: 1600 });
    noise(4.6, { at: 1.3, vol: 0.65, freq: 2200, to: 36 });
    tone('sine', 70, 4.8, { at: 1.3, vol: 0.75, to: 17 });
    tone('sine', 38, 4.8, { at: 1.45, vol: 0.5, to: 19 });
    tone('triangle', 120, 3.8, { at: 1.3, vol: 0.4, to: 21 });
  },

  // The new arrivals.
  spy: () => tune([[12, 1], [11, 1], [8, 1], [7, 2], [null, 1], [0, 1], [-1, 3]], 0.09, 'triangle', 0.17),
  shutter: () => {
    noise(0.03, { vol: 0.5, filter: 'highpass', freq: 3000 });
    noise(0.05, { at: 0.09, vol: 0.45, filter: 'highpass', freq: 1800 });
    tone('square', 2400, 0.02, { at: 0.09, vol: 0.1 });
    tone('triangle', 500, 0.5, { at: 0.14, vol: 0.08, to: 1900 });
  },
  beam: () => {
    tone('sine', 220, 1.6, { vol: 0.18, to: 660, vibrato: 0.12, attack: 0.2 });
    tone('sine', 331, 1.6, { vol: 0.1, to: 990, vibrato: 0.09, attack: 0.3 });
  },
  unmask: () => {
    tone('square', 600, 0.1, { vol: 0.12, to: 180 });
    tone('sine', 180, 0.5, { at: 0.08, vol: 0.25, to: 900, vibrato: 0.08 });
    tune([[6, 1], [5, 1], [0, 3]], 0.09, 'square', 0.09, 0.35);
  },
  hic: () => {
    for (const at of [0, 0.55]) {
      tone('triangle', 260, 0.09, { at, vol: 0.3, to: 640 });
      noise(0.04, { at: at + 0.08, vol: 0.2, filter: 'bandpass', freq: 900 });
    }
    tune([[-9, 2], [-11, 2], [-14, 3]], 0.11, 'triangle', 0.16, 1.0);
  },

  punch: () => {
    for (let i = 0; i < 5; i++) tone('sine', 1500 - i * 90, 0.5, { at: i * 0.19, vol: 0.09, to: 240 });
  },
  moose: () => {
    tone('square', 150, 1.1, { vol: 0.22, to: 92, vibrato: 0.04, attack: 0.08 });
    tone('triangle', 225, 1.1, { vol: 0.26, to: 138, vibrato: 0.05, attack: 0.08 });
    tone('square', 130, 0.9, { at: 1.25, vol: 0.2, to: 78, vibrato: 0.05, attack: 0.08 });
    for (let i = 0; i < 16; i++) noise(0.07, { at: 2.2 + i * 0.22, vol: 0.34, freq: 260 });
  },
  degauss: () => {
    tone('sine', 55, 1.8, { vol: 0.5, to: 420 });
    tone('square', 60, 1.8, { vol: 0.12, to: 30, vibrato: 0.2 });
    noise(1.8, { vol: 0.2, filter: 'bandpass', freq: 200, to: 4000 });
  },
  salvo: () => {
    for (let i = 0; i < 8; i++) {
      noise(0.5, { at: i * 0.09, vol: 0.22, freq: 2600, to: 260 });
      tone('square', 150, 0.2, { at: i * 0.09, vol: 0.1, to: 50 });
    }
  },
  doomsday: () => {
    tone('square', 200, 1.3, { vol: 0.16, to: 1600 });
    noise(4.2, { at: 1.3, vol: 0.6, freq: 2200, to: 40 });
    tone('sine', 70, 4.4, { at: 1.3, vol: 0.7, to: 18 });
    tone('triangle', 120, 3.6, { at: 1.3, vol: 0.4, to: 22 });
  },

  // Somebody clearing his throat in the hangar.
  harrumph: () => {
    for (const at of [0, 0.32]) {
      tone('triangle', 130, 0.16, { at, vol: 0.32, to: 90 });
      noise(0.14, { at, vol: 0.22, freq: 500, to: 200 });
    }
    tune([[-7, 1], [-9, 1], [-12, 3]], 0.11, 'triangle', 0.16, 0.8);
  },

  // The visitor. `n` is how near it is, 0 to 1.
  ufoIn: () => {
    tone('sine', 220, 1.4, { vol: 0.22, to: 1760, vibrato: 0.05, attack: 0.3 });
    tone('sine', 1100, 1.6, { at: 0.4, vol: 0.1, to: 660, vibrato: 0.09, attack: 0.2 });
  },
  hum: (n = 0.5) => {
    tone('sine', 420 + n * 640, 0.42, { vol: 0.04 + n * 0.13, to: 380 + n * 760, vibrato: 0.04 + n * 0.05, attack: 0.1 });
    tone('triangle', 52 + n * 20, 0.42, { vol: n * 0.3, attack: 0.1 });
  },
  tubeOut: () => {
    noise(0.05, { vol: 0.18, filter: 'highpass', freq: 3500 });
    tone('square', 900, 0.16, { vol: 0.06, to: 90 });
  },
  tubeBack: () => tone('triangle', 300, 0.12, { vol: 0.09, to: 1200 }),
  blackout: () => {
    tone('square', 180, 1.1, { vol: 0.18, to: 24 });
    tone('sine', 90, 1.4, { vol: 0.4, to: 22 });
  },
  tubesBack: () => {
    tone('square', 60, 0.8, { vol: 0.1, to: 480 });
    tune([[0, 1], [7, 1], [12, 2]], 0.07, 'triangle', 0.14, 0.7);
  },
  swat: () => { noise(0.3, { vol: 0.24, filter: 'bandpass', freq: 1600, to: 300 }); tone('sine', 900, 0.2, { vol: 0.08, to: 200 }); },

  // Bosses.
  bossAlarm: () => {
    for (let i = 0; i < 3; i++) {
      tone('square', 220, 0.34, { at: i * 0.5, vol: 0.14, to: 330 });
      tone('square', 110, 0.34, { at: i * 0.5, vol: 0.16 });
    }
  },
  bossHit: () => { noise(0.18, { vol: 0.34, freq: 2000, to: 200 }); tone('square', 120, 0.18, { vol: 0.17, to: 60 }); },
  shielded: () => { tone('square', 1900, 0.09, { vol: 0.07 }); tone('triangle', 2500, 0.3, { at: 0.02, vol: 0.09 }); },
  shieldDown: () => { tone('sine', 1500, 0.9, { vol: 0.2, to: 120, vibrato: 0.08 }); noise(0.5, { vol: 0.2, filter: 'highpass', freq: 1500 }); },
  bossDown: () => {
    for (let i = 0; i < 6; i++) noise(0.4, { at: i * 0.17, vol: 0.3, freq: 1500 - i * 150, to: 90 });
    tone('sine', 60, 2, { at: 0.5, vol: 0.55, to: 24 });
    tune([[0, 1], [4, 1], [7, 1], [12, 3]], 0.1, 'square', 0.1, 1.1);
  },
  // A cavalry bugle, from the other side.
  westHelp: () => tune([[-2, 1], [3, 1], [7, 1], [10, 2], [7, 1], [10, 4]], 0.09, 'square', 0.1),
  soviet: () => tune([[-7, 2], [-5, 1], [-4, 1], [-5, 2], [-12, 4]], 0.13, 'triangle', 0.2),
  mimic: () => { tone('sine', 1200, 0.5, { vol: 0.08, to: 600, vibrato: 0.1 }); },
  glitch: () => { for (let i = 0; i < 12; i++) noise(0.04, { at: i * 0.07, vol: 0.2, filter: 'bandpass', freq: 200 + Math.random() * 3000 }); },

  // The Soviet title: an anthem of our own, slow and very sure of itself.
  ussrTitle: () => {
    const lead = [
      [-5, 1], [-2, 1], [3, 3], [5, 1], [7, 2], [3, 2], [0, 3], [2, 1], [3, 2], [-2, 4],
      [-4, 1], [0, 1], [5, 3], [3, 1], [2, 2], [5, 2], [3, 6],
    ];
    const bass = [[-21, 4], [-17, 4], [-21, 4], [-16, 4], [-21, 4], [-14, 4], [-19, 4], [-14, 4], [-21, 4]];
    tune(lead, 0.2, 'square', 0.075);
    tune(lead, 0.2, 'triangle', 0.09, 0, -12);
    tune(bass, 0.2, 'triangle', 0.22);
    for (let i = 0; i < 8; i++) noise(0.04, { at: i * 0.045, vol: 0.07 + i * 0.012, filter: 'highpass', freq: 3000 });
    for (let i = 2; i < 36; i += 4) noise(0.1, { at: i * 0.2, vol: 0.12, filter: 'highpass', freq: 2500 });
  },
  // The American title: a jaunty little march.
  usaTitle: () => {
    const lead = [
      [-5, 1], [-5, 0.5], [-5, 0.5], [0, 2], [-1, 1], [-3, 1], [-5, 2],
      [-3, 1], [-3, 0.5], [-1, 0.5], [0, 1], [-3, 1], [2, 3], [null, 1],
      [4, 1], [2, 1], [0, 1], [-1, 1], [0, 3],
    ];
    const bass = [
      [-21, 2], [-17, 2], [-21, 2], [-17, 2], [-19, 2], [-12, 2], [-19, 2], [-14, 2], [-17, 2], [-14, 2], [-21, 3],
    ];
    tune(lead, 0.17, 'square', 0.075);
    tune(bass, 0.17, 'triangle', 0.2);
  },
  // Game over: a slow descent.
  overTune: () => {
    tune([[0, 2], [-1, 2], [-4, 2], [-5, 4], [-9, 2], [-10, 2], [-12, 6]], 0.24, 'square', 0.08);
    tune([[-24, 4], [-28, 4], [-29, 4], [-31, 2], [-36, 6]], 0.24, 'triangle', 0.22);
  },
  winTune: () => {
    tune([[3, 1], [3, 1], [3, 1], [3, 3], [-1, 3], [1, 3], [3, 2], [1, 1], [3, 6]], 0.12, 'square', 0.09);
    tune([[-21, 3], [-14, 3], [-25, 3], [-23, 3], [-21, 3], [-14, 3], [-21, 6]], 0.12, 'triangle', 0.24);
  },
};

export function play(name, minGap = 0, arg) {
  if (!ctx || ctx.state !== 'running' || muted || !SOUNDS[name]) return;
  const now = ctx.currentTime;
  if (minGap && now - (lastPlayed.get(name) || -99) < minGap) return;
  lastPlayed.set(name, now);
  SOUNDS[name](arg);
}

// ---------------------------------------------------------------- music

// Each voice loops on its own: [semitones from A4 or null, beats].
const TRACKS = {
  march: {
    beat: 0.135,
    voices: [
      { type: 'triangle', vol: 0.3, notes: [[-24, 2], [-17, 2], [-24, 2], [-17, 2], [-24, 2], [-17, 2], [-26, 2], [-19, 2], [-28, 2], [-21, 2], [-28, 2], [-21, 2], [-29, 2], [-22, 2], [-29, 2], [-25, 2]] },
      { type: 'square', vol: 0.07, notes: [[-12, 1], [-12, 1], [-12, 2], [-9, 2], [-7, 2], [-5, 3], [-7, 1], [-9, 2], [-7, 2], [-12, 3], [-14, 1], [-12, 4], [null, 4], [-13, 1], [-13, 1], [-13, 2], [-9, 2], [-8, 2], [-5, 4], [-8, 4]] },
      { type: 'noise', vol: 0.1, notes: [[0, 2], [0, 1], [0, 1], [0, 2], [0, 2]] },
    ],
  },
  weird: {
    beat: 0.19,
    voices: [
      { type: 'triangle', vol: 0.32, notes: [[-33, 1], [-33, 1], [-21, 1], [-33, 1], [-30, 1], [-33, 1], [-27, 1], [-32, 1]] },
      { type: 'theremin', vol: 0.09, notes: [[-9, 6], [-3, 4], [-4, 6], [-8, 4], [null, 2], [0, 4], [-1, 4], [-3, 2], [-9, 8], [null, 4]] },
      { type: 'noise', vol: 0.06, notes: [[0, 4], [0, 4]] },
    ],
  },
  ussrLounge: {
    beat: 0.2,
    voices: [
      { type: 'balalaika', vol: 0.1, notes: [[7, 2], [5, 1], [3, 1], [2, 2], [0, 2], [3, 2], [2, 1], [0, 1], [-1, 2], [-5, 2], [-4, 2], [0, 2], [5, 2], [3, 2], [2, 2], [-1, 2], [0, 4]] },
      { type: 'triangle', vol: 0.24, notes: [[-24, 2], [-17, 2], [-24, 2], [-17, 2], [-24, 2], [-17, 2], [-17, 2], [-22, 2], [-19, 2], [-24, 2], [-19, 2], [-24, 2], [-17, 2], [-22, 2], [-24, 2], [-17, 2]] },
      { type: 'square', vol: 0.02, notes: [[null, 1], [-9, 1], [null, 1], [-9, 1], [null, 1], [-9, 1], [null, 1], [-10, 1]] },
    ],
  },
  usaLounge: {
    beat: 0.21,
    voices: [
      { type: 'triangle', vol: 0.24, notes: [[-19, 2], [-15, 2], [-12, 2], [-10, 2], [-14, 2], [-10, 2], [-7, 2], [-11, 2], [-21, 2], [-17, 2], [-14, 2], [-16, 2], [-12, 2], [-9, 2], [-12, 2], [-18, 2]] },
      { type: 'square', vol: 0.04, notes: [[null, 2], [2, 1], [5, 3], [null, 2], [3, 1], [0, 3], [null, 4], [-2, 2], [0, 1], [2, 1], [3, 4], [null, 2], [0, 1], [-2, 1], [-3, 4], [null, 8]] },
    ],
  },
};

let track = null;
let voices = [];

export function music(name) {
  if (name === track) return;
  track = name;
  voices = [];
  if (!name || !TRACKS[name] || !ctx) return;
  voices = TRACKS[name].voices.map((v) => ({ ...v, i: 0, at: ctx.currentTime + 0.08 }));
}

// Called every frame: keeps a quarter of a second of music queued.
export function pumpMusic() {
  if (!ctx || ctx.state !== 'running' || !track) return;
  if (!voices.length) voices = TRACKS[track].voices.map((v) => ({ ...v, i: 0, at: ctx.currentTime + 0.08 }));
  const beat = TRACKS[track].beat;
  const now = ctx.currentTime;
  for (const v of voices) {
    if (v.at < now - 0.5) v.at = now + 0.05;   // back from a hidden tab
    let guard = 0;
    while (v.at < now + 0.25 && guard++ < 8) {
      const [n, len] = v.notes[v.i];
      const at = Math.max(0, v.at - now);
      const dur = len * beat;
      if (n !== null && !muted) {
        if (v.type === 'noise') noise(0.06, { at, vol: v.vol, filter: 'highpass', freq: 3500, out: musicBus });
        else if (v.type === 'balalaika') {
          // tremolo: the same string plucked again and again
          for (let k = 0; k * 0.075 < dur * 0.92; k++) {
            tone('triangle', hz(n), 0.07, { at: at + k * 0.075, vol: v.vol * (k ? 0.7 : 1.3), out: musicBus });
            if (!k) tone('square', hz(n + 12), 0.04, { at, vol: v.vol * 0.25, out: musicBus });
          }
        } else if (v.type === 'theremin') tone('sine', hz(n + 12), dur * 0.98, { at, vol: v.vol * 1.6, attack: 0.12, vibrato: 0.022, out: musicBus });
        else tone(v.type, hz(n), dur * 0.9, { at, vol: v.vol, out: musicBus });
      }
      v.at += dur;
      v.i = (v.i + 1) % v.notes.length;
    }
  }
}

export const musicName = () => track;
