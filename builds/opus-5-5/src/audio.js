// Tiny Web Audio synth: square / triangle / noise voices, 8-bit style.
let ctx = null, master = null, noiseBuf = null, humGain = null, muted = false;
const VOL = 0.5;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOL;
  master.connect(ctx.destination);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  // The machine hum: a filtered 60 Hz square, louder as tubes die.
  const o = ctx.createOscillator();
  o.type = 'square';
  o.frequency.value = 60;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 160;
  humGain = ctx.createGain();
  humGain.gain.value = 0;
  o.connect(f); f.connect(humGain); humGain.connect(master);
  o.start();
}

function tone(type, f0, dur, vol = 0.12, f1 = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.2, freq = 2000, delay = 0, freqEnd = null) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur + 0.02);
}

export const sfx = {
  ping() { tone('triangle', 1320, 0.09, 0.04); },
  click() { tone('square', 1000, 0.02, 0.04); },
  select() { tone('square', 880, 0.04, 0.07); tone('square', 1320, 0.05, 0.07, null, 0.045); },
  iff() { for (let i = 0; i < 4; i++) tone('square', 600 + i * 220, 0.04, 0.05, null, i * 0.07); },
  iffDone(friendly) {
    if (friendly) { tone('triangle', 1046, 0.08, 0.1); tone('triangle', 1318, 0.12, 0.1, null, 0.08); }
    else { tone('square', 220, 0.2, 0.08); }
  },
  launch() { noise(0.6, 0.15, 3000, 0, 300); tone('square', 200, 0.35, 0.05, 900); },
  boom() { noise(0.9, 0.35, 1400, 0, 80); tone('triangle', 120, 0.6, 0.2, 35); },
  miss() { tone('square', 320, 0.15, 0.06, 150); },
  cityHit() { noise(2.2, 0.45, 900, 0, 40); tone('square', 110, 1.8, 0.14, 28); },
  alarm() { for (let i = 0; i < 6; i++) tone('square', i % 2 ? 660 : 880, 0.14, 0.06, null, i * 0.16); },
  tubePop() { noise(0.05, 0.3, 7000); tone('sine', 90, 0.3, 0.2, 40, 0.02); },
  fixed() { tone('triangle', 523, 0.06, 0.08); tone('triangle', 784, 0.1, 0.08, null, 0.07); },
  fault() { tone('square', 1500, 0.06, 0.05); tone('square', 1500, 0.06, 0.05, null, 0.12); },
  linkDrop() { tone('square', 700, 0.1, 0.04, 200); },
  modem(dur) { for (let t = 0; t < dur; t += 0.05) tone('square', 400 + Math.random() * 2000, 0.05, 0.035, null, t); },
  busySignal() {
    for (let i = 0; i < 2; i++) { tone('square', 480, 0.25, 0.05, null, i * 0.5); tone('square', 620, 0.25, 0.04, null, i * 0.5); }
  },
  coreReload(dur) {
    for (let t = 0; t < dur; t += 0.08) tone('square', 200 + ((Math.random() * 4) | 0) * 110, 0.03, 0.035, null, t);
  },
  friendlyDown() {
    [392, 370, 349].forEach((f, i) => tone('triangle', f, 0.28, 0.12, null, i * 0.3));
    tone('triangle', 330, 0.9, 0.12, 300, 0.9);
  },
  jingle() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone('square', f, 0.12, 0.07, null, i * 0.12));
  },
  gameOver() {
    [784, 659, 523, 392, 330, 262].forEach((f, i) => tone('triangle', f, 0.25, 0.12, null, i * 0.22));
  },
};

export function setHum(level) {
  if (humGain) humGain.gain.setTargetAtTime(muted ? 0 : level, ctx.currentTime, 0.3);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : VOL;
  return muted;
}
