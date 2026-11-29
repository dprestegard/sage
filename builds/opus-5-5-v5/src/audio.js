// An 8-bit-style synth: square, triangle and noise voices on Web Audio.
// Nothing exists until unlock() runs from a user gesture, as browsers require.

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
const lastPlayed = new Map();

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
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
  if (master) master.gain.value = muted ? 0 : 0.5;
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

function tone(type, freq, dur, { at = 0, vol = 0.15, to = null, attack } = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  envelope(g, t, dur, vol, attack);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, { at = 0, vol = 0.2, filter = 'lowpass', freq = 1200, to = null, attack } = {}) {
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
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random());
  s.stop(t + dur + 0.02);
}

// Notes as [semitones from A4 or null for a rest, beats].
function tune(notes, beat, type, vol, at = 0, transpose = 0) {
  let t = at;
  for (const [n, len] of notes) {
    if (n !== null) tone(type, 440 * Math.pow(2, (n + transpose) / 12), len * beat * 0.92, { at: t, vol });
    t += len * beat;
  }
}

const SOUNDS = {
  select: () => tone('square', 1320, 0.05, { vol: 0.07 }),
  tick: () => tone('square', 2100, 0.012, { vol: 0.025 }),
  iffFriend: () => { tone('triangle', 880, 0.08, { vol: 0.14 }); tone('triangle', 1320, 0.12, { at: 0.08, vol: 0.14 }); },
  iffNo: () => tone('square', 180, 0.18, { vol: 0.1 }),
  iffGarble: () => { for (let i = 0; i < 6; i++) tone('square', 400 + Math.random() * 900, 0.03, { at: i * 0.03, vol: 0.07 }); },
  // Interceptor: a jet spooling up, rising in pitch.
  launchF: () => {
    noise(0.9, { vol: 0.16, filter: 'bandpass', freq: 400, to: 3200, attack: 0.25 });
    tone('triangle', 180, 0.8, { vol: 0.14, to: 720, attack: 0.1 });
  },
  // BOMARC: a rocket thump and a long falling roar.
  launchM: () => {
    tone('square', 140, 0.5, { vol: 0.2, to: 40 });
    noise(1.2, { vol: 0.34, freq: 2400, to: 180 });
    tone('square', 760, 0.25, { vol: 0.07, to: 1900 });
  },
  launchHerc: () => {
    tone('square', 110, 0.8, { vol: 0.24, to: 34 });
    noise(1.6, { vol: 0.4, freq: 3400, to: 150 });
    tune([[-12, 1], [-5, 1], [0, 2]], 0.09, 'square', 0.09);
  },
  boom: () => { noise(0.55, { vol: 0.35, freq: 1600, to: 90 }); tone('triangle', 150, 0.4, { vol: 0.25, to: 45 }); },
  nuke: () => {
    noise(0.12, { vol: 0.5, filter: 'highpass', freq: 800 });
    noise(2.6, { at: 0.05, vol: 0.55, freq: 900, to: 50 });
    tone('triangle', 90, 2.2, { vol: 0.4, to: 24 });
    tone('square', 55, 1.4, { vol: 0.14, to: 28 });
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
  parity: () => { for (let i = 0; i < 5; i++) tone('square', 1560, 0.08, { at: i * 0.17, vol: 0.1 }); },
  fixed: () => tune([[3, 1], [7, 1], [10, 1], [15, 2]], 0.07, 'triangle', 0.18),
  crew: () => tune([[-5, 1], [2, 1]], 0.06, 'triangle', 0.16),
  busy: () => { for (let i = 0; i < 3; i++) tone('square', 480, 0.14, { at: i * 0.28, vol: 0.09 }); },
  deny: () => { tone('square', 150, 0.09, { vol: 0.1 }); tone('square', 120, 0.12, { at: 0.1, vol: 0.1 }); },
  recall: () => tune([[7, 1], [0, 2]], 0.08, 'square', 0.08),
  visual: () => { noise(0.08, { vol: 0.1, filter: 'highpass', freq: 3000 }); tune([[12, 1], [19, 1]], 0.06, 'triangle', 0.15, 0.08); },
  cantClimb: () => tune([[-2, 1], [-3, 1], [-4, 1], [-5, 4]], 0.16, 'square', 0.1),
  cityHit: () => { noise(1.4, { vol: 0.5, freq: 700, to: 50 }); tone('triangle', 70, 1.2, { vol: 0.4, to: 28 }); },
  scandal: () => tune([[-9, 2], [-10, 2], [-11, 2], [-14, 6]], 0.14, 'square', 0.12),
  card: () => tune([[0, 1], [4, 1], [7, 2]], 0.06, 'square', 0.07),
  upgrade: () => tune([[0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [12, 3]], 0.08, 'square', 0.1),
  raid: () => { for (let i = 0; i < 3; i++) tone('square', 300, 0.12, { at: i * 0.18, vol: 0.13, to: 520 }); },
  // v5 additions
  chime: () => { tone('triangle', 988, 0.35, { vol: 0.09, attack: 0.01 }); tone('triangle', 740, 0.5, { at: 0.18, vol: 0.08, attack: 0.01 }); },
  machineAlarm: () => {
    for (let i = 0; i < 3; i++) {
      tone('square', 330, 0.11, { at: i * 0.26, vol: 0.08 });
      tone('square', 247, 0.11, { at: i * 0.26 + 0.12, vol: 0.08 });
    }
  },
  staticHiss: () => {
    noise(1.4, { vol: 0.13, filter: 'bandpass', freq: 2600, to: 1400, attack: 0.15 });
    for (let i = 0; i < 8; i++) noise(0.04, { at: Math.random() * 1.2, vol: 0.12, filter: 'highpass', freq: 4000 });
  },
  carrierLaunch: () => {
    noise(1.0, { vol: 0.22, filter: 'bandpass', freq: 600, to: 4000, attack: 0.05 });
    for (let i = 0; i < 6; i++) tone('square', 700 + i * 120, 0.08, { at: 0.15 + i * 0.09, vol: 0.06 });
  },
  miss: () => { tone('triangle', 900, 0.35, { vol: 0.12, to: 220 }); noise(0.3, { vol: 0.06, filter: 'highpass', freq: 2500 }); },
  gunner: () => {
    for (let i = 0; i < 9; i++) noise(0.025, { at: i * 0.055, vol: 0.22, filter: 'bandpass', freq: 1800 });
    tone('square', 200, 0.3, { at: 0.5, vol: 0.08, to: 90 });
  },
  offline: () => { tone('square', 660, 0.9, { vol: 0.09, to: 60 }); tone('triangle', 330, 0.9, { vol: 0.1, to: 40 }); },
  online: () => { tone('square', 80, 0.6, { vol: 0.07, to: 700 }); tune([[12, 1], [19, 2]], 0.07, 'triangle', 0.12, 0.6); },
  siteHit: () => { noise(1.0, { vol: 0.45, freq: 500, to: 60 }); tone('square', 90, 0.6, { vol: 0.15, to: 30 }); },
  nothingWrong: () => { tone('triangle', 220, 0.12, { vol: 0.15 }); tune([[7, 1], [4, 1], [0, 2]], 0.09, 'triangle', 0.1, 0.15); },
  sTrack: () => { tone('square', 880, 0.06, { vol: 0.08 }); tone('square', 1320, 0.09, { at: 0.09, vol: 0.08 }); },
  winchester: () => { tone('square', 260, 0.12, { vol: 0.08 }); tone('square', 196, 0.18, { at: 0.15, vol: 0.08 }); },
  genie: () => { noise(0.08, { vol: 0.4, filter: 'highpass', freq: 1200 }); noise(1.2, { at: 0.04, vol: 0.32, freq: 1400, to: 80 }); tone('triangle', 120, 0.9, { vol: 0.25, to: 35 }); },
  bells: () => {
    for (let i = 0; i < 14; i++) {
      const n = [2400, 2700, 3000, 3300][i % 4];
      tone('triangle', n + Math.random() * 60, 0.09, { at: i * 0.07 + Math.random() * 0.02, vol: 0.05 });
    }
  },
  // Title: a jaunty little march.
  titleTune: () => {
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
};

export function play(name, minGap = 0) {
  if (!ctx || ctx.state !== 'running' || muted || !SOUNDS[name]) return;
  const now = ctx.currentTime;
  if (minGap && now - (lastPlayed.get(name) || -99) < minGap) return;
  lastPlayed.set(name, now);
  SOUNDS[name]();
}
