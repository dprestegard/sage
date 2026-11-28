// Web Audio synth: square, triangle and noise voices only, like an 8-bit console.
let ctx = null, master = null, noiseBuf = null, muted = false;
const VOL = 1.0;    // master level; a limiter after it keeps big moments from clipping
const BOOST = 3.0;  // per-voice volumes below are written small; this lifts them to a normal level

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15;
  lim.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = muted ? 0 : VOL; master.connect(lim);
  if (ctx.state === 'suspended') ctx.resume();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : VOL; return muted; }
export const isMuted = () => muted;

function tone(type, f0, f1, dur, vol = 0.15, when = 0, attack = 0.004) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol * BOOST, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol = 0.15, f0 = 2000, f1 = f0, when = 0, type = 'lowpass', q = 0.8) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol * BOOST, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
function melody(notes, step, type = 'square', vol = 0.09, oct = 0) {
  let t = 0;
  for (const [n, len] of notes) { if (n) tone(type, midi(n + oct), midi(n + oct), step * len * 0.95, vol, t); t += step * len; }
}

const S = {
  ping() { tone('triangle', 1320, 1320, 0.06, 0.04); },
  select() { tone('square', 1500, 1500, 0.025, 0.05); tone('square', 2200, 2200, 0.025, 0.04, 0.05); },
  click() { tone('square', 900, 900, 0.02, 0.04); },
  bad() { tone('square', 150, 120, 0.15, 0.08); },
  tick() { noise(0.012, 0.025, 4000, 4000, 0, 'highpass'); },
  // F-102: a rising jet whoosh. Soft and long.
  f102() { noise(1.0, 0.14, 300, 1600, 0, 'bandpass', 1.2); tone('triangle', 180, 420, 0.9, 0.07); },
  f106() { noise(0.9, 0.16, 400, 2400, 0, 'bandpass', 1.4); tone('triangle', 240, 640, 0.8, 0.08); },
  // BOMARC: harsh ramjet crack, square shriek going up. Clearly different.
  bomarc() { noise(0.5, 0.25, 4000, 300); tone('square', 220, 1400, 0.35, 0.09); tone('square', 1400, 900, 0.3, 0.05, 0.35); },
  nike() { noise(0.9, 0.3, 2500, 150); tone('square', 110, 1000, 0.5, 0.1); tone('square', 1000, 1500, 0.4, 0.06, 0.5); },
  boom() { noise(0.7, 0.3, 1600, 80); tone('triangle', 100, 40, 0.5, 0.18); },
  nuke() { noise(2.4, 0.42, 900, 40); tone('triangle', 70, 25, 2.2, 0.3); noise(1.5, 0.2, 300, 60, 0.6); },
  cityHit() { noise(1.2, 0.4, 700, 50); tone('square', 330, 80, 1.2, 0.09); },
  miss() { tone('triangle', 700, 300, 0.35, 0.08); },
  fail() { tone('triangle', 520, 330, 0.3, 0.1); tone('triangle', 440, 260, 0.5, 0.1, 0.32); },
  vid() { tone('triangle', 700, 700, 0.07, 0.07); tone('triangle', 930, 930, 0.09, 0.07, 0.08); },
  radio() { noise(0.15, 0.06, 2500, 2500, 0, 'bandpass', 2); tone('square', 1000, 1000, 0.04, 0.03, 0.16); },
  klaxon() { for (let i = 0; i < 4; i++) tone('square', i % 2 ? 520 : 660, i % 2 ? 520 : 660, 0.18, 0.08, i * 0.2); },
  phone() { for (let b = 0; b < 2; b++) for (let i = 0; i < 9; i++) tone('square', i % 2 ? 440 : 480, i % 2 ? 440 : 480, 0.03, 0.045, b * 0.6 + i * 0.045); },
  modem() { for (let i = 0; i < 14; i++) { const f = 900 + Math.random() * 1700; tone('square', f, f * 1.1, 0.07, 0.04, i * 0.08); } noise(1.2, 0.05, 3000, 3000, 0, 'highpass'); },
  parity() { for (let i = 0; i < 3; i++) tone('square', 1000, 1000, 0.1, 0.07, i * 0.18); tone('square', 600, 600, 0.3, 0.06, 0.6); },
  tubeWarn() { tone('square', 60, 60, 1.2, 0.07); for (let i = 0; i < 6; i++) noise(0.03, 0.12, 5000, 5000, Math.random() * 1.2, 'highpass'); },
  alarm() { tone('square', 880, 880, 0.08, 0.06); tone('square', 660, 660, 0.12, 0.06, 0.1); },
  repairStart() { for (let i = 0; i < 4; i++) noise(0.03, 0.1, 2000, 2000, i * 0.07, 'bandpass', 3); },
  repairDone() { tone('square', 660, 660, 0.08, 0.06); tone('square', 990, 990, 0.12, 0.06, 0.09); },
  scandal() { melody([[67, 1], [66, 1], [65, 1], [64, 3]], 0.22, 'square', 0.08); },
  card() { tone('square', 523, 523, 0.06, 0.06); tone('square', 784, 784, 0.1, 0.06, 0.07); },
  newsreel() { melody([[60, 1], [64, 1], [67, 1], [72, 2], [67, 1], [72, 3]], 0.11, 'square', 0.07); melody([[48, 3], [43, 3], [48, 3]], 0.11, 'triangle', 0.1); },
  title() {
    melody([[67, 1], [72, 1], [76, 1], [79, 2], [76, 1], [79, 1], [84, 4], [0, 1], [81, 1], [79, 1], [76, 1], [72, 1], [74, 2], [72, 4]], 0.12, 'square', 0.07);
    melody([[48, 4], [55, 4], [53, 4], [55, 4], [48, 6]], 0.12, 'triangle', 0.12);
  },
  over() {
    melody([[72, 2], [71, 2], [70, 2], [69, 4], [0, 1], [67, 1], [67, 1], [72, 3], [67, 1], [64, 6]], 0.16, 'square', 0.07);
    melody([[48, 6], [44, 6], [43, 6], [36, 8]], 0.16, 'triangle', 0.12);
  },
};
export function play(name) { if (!ctx || muted) return; const f = S[name]; if (f) f(); }
