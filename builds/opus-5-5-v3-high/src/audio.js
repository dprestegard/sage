// Web Audio synth: square, triangle and noise voices, like an 8-bit console.
// The context starts on the first click or key press, as browsers require.

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
let musicGain = null;

export function audioReady() { return !!ctx; }
export function isMuted() { return muted; }

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 8;
  comp.ratio.value = 6;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(comp);
  comp.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.8;
  musicGain.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.02);
}

// ---------------------------------------------------------------- voices

function tone(freq, dur, { type = 'square', vol = 0.2, slide = null, delay = 0, attack = 0.005, out = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(out || master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.3, freq = 1200, type = 'lowpass', slide = null, delay = 0, q = 0.8, attack = 0.004 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t0);
  f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start(t0, Math.random());
  s.stop(t0 + dur + 0.02);
}

// ---------------------------------------------------------------- effects

const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note to Hz

export const sfx = {
  select() { tone(1320, 0.04, { vol: 0.08 }); },
  menu() { tone(990, 0.03, { vol: 0.07, type: 'triangle' }); },
  denied() { tone(140, 0.12, { vol: 0.14 }); tone(110, 0.14, { vol: 0.12, delay: 0.08 }); },
  iff() { tone(2200, 0.03, { vol: 0.05 }); tone(2640, 0.03, { vol: 0.05, delay: 0.05 }); },

  // F-102: a jet spooling up, a long rising hiss over a low rumble.
  launchF() {
    noise(1.1, { vol: 0.22, freq: 300, slide: 2400, type: 'bandpass', q: 1.2, attack: 0.15 });
    tone(55, 0.9, { type: 'square', vol: 0.09, slide: 90, attack: 0.1 });
  },
  // BOMARC: a sharp crack and a ramjet shriek going up fast.
  launchM() {
    noise(0.12, { vol: 0.4, freq: 3000, type: 'highpass' });
    tone(180, 0.55, { type: 'square', vol: 0.14, slide: 1600 });
    noise(0.7, { vol: 0.18, freq: 900, slide: 5000, type: 'bandpass', q: 3, delay: 0.05 });
  },
  // Nike Hercules: four boosters, a deep double thump and a roar.
  launchNike() {
    for (let i = 0; i < 4; i++) noise(0.08, { vol: 0.35, freq: 800, type: 'lowpass', delay: i * 0.035 });
    tone(70, 0.8, { type: 'triangle', vol: 0.3, slide: 240 });
    noise(1.0, { vol: 0.22, freq: 500, slide: 3000, type: 'bandpass', q: 1.5, delay: 0.1 });
  },
  boom() {
    noise(0.6, { vol: 0.45, freq: 1800, slide: 120 });
    tone(90, 0.35, { type: 'triangle', vol: 0.25, slide: 40 });
  },
  nuke() {
    noise(2.6, { vol: 0.6, freq: 2400, slide: 60, attack: 0.01 });
    tone(60, 2.2, { type: 'triangle', vol: 0.45, slide: 25 });
    tone(45, 2.4, { type: 'square', vol: 0.08, slide: 22 });
  },
  miss() { tone(600, 0.3, { type: 'triangle', vol: 0.1, slide: 200 }); },
  visual() { tone(N(76), 0.06, { vol: 0.07, type: 'triangle' }); tone(N(83), 0.08, { vol: 0.07, type: 'triangle', delay: 0.07 }); },
  ghostGone() { tone(N(84), 0.25, { vol: 0.06, type: 'triangle', slide: N(60) }); },
  // A sad slide down: the F-102 runs out of sky.
  cantClimb() {
    tone(N(67), 0.25, { type: 'square', vol: 0.09, slide: N(66) });
    tone(N(66), 0.25, { type: 'square', vol: 0.09, slide: N(64), delay: 0.27 });
    tone(N(64), 0.6, { type: 'square', vol: 0.09, slide: N(55), delay: 0.54 });
  },
  recall() { tone(880, 0.06, { vol: 0.07 }); tone(660, 0.08, { vol: 0.07, delay: 0.07 }); },
  rearmed() { tone(N(79), 0.04, { vol: 0.04, type: 'triangle' }); },
  restock() { tone(N(72), 0.04, { vol: 0.05, type: 'triangle' }); tone(N(79), 0.05, { vol: 0.05, type: 'triangle', delay: 0.05 }); },

  klaxon() {
    for (let i = 0; i < 3; i++) {
      tone(440, 0.22, { type: 'square', vol: 0.13, delay: i * 0.5, attack: 0.02 });
      tone(330, 0.22, { type: 'square', vol: 0.13, delay: i * 0.5 + 0.25, attack: 0.02 });
    }
  },
  // A 1950s desk phone: a bell trilled at 20 Hz, twice.
  phone() {
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 16; i++) {
        tone(i & 1 ? 1180 : 940, 0.024, { vol: 0.07, delay: r * 0.9 + i * 0.025, attack: 0.002 });
      }
    }
  },
  tick() { noise(0.008, { vol: 0.05, freq: 5000, type: 'highpass' }); },

  // Machine warnings.
  tubeWarn() {
    for (let i = 0; i < 9; i++) noise(0.02, { vol: 0.2, freq: 3000, type: 'highpass', delay: Math.random() * 1.2 });
    tone(60, 1.4, { type: 'square', vol: 0.05, attack: 0.3 });
  },
  coreWarn() { for (let i = 0; i < 5; i++) tone(1500, 0.07, { vol: 0.09, delay: i * 0.14 }); },
  modemWarn() {
    tone(1200, 0.5, { vol: 0.07, slide: 2400 });
    tone(2100, 0.35, { vol: 0.06, delay: 0.5, slide: 1300 });
    noise(0.6, { vol: 0.08, freq: 2000, type: 'bandpass', q: 4, delay: 0.85 });
  },
  hit() { noise(0.25, { vol: 0.2, freq: 600 }); tone(98, 0.3, { vol: 0.1, slide: 70 }); },
  crew() { tone(N(60), 0.05, { vol: 0.06 }); tone(N(64), 0.05, { vol: 0.06, delay: 0.06 }); },
  fixed() { [72, 76, 79, 84].forEach((n, i) => tone(N(n), 0.08, { vol: 0.07, type: 'triangle', delay: i * 0.07 })); },
  busy() { for (let i = 0; i < 3; i++) { tone(480, 0.25, { vol: 0.06, delay: i * 0.5 }); tone(620, 0.25, { vol: 0.06, delay: i * 0.5 }); } },
  kickGood() { noise(0.1, { vol: 0.4, freq: 300 }); tone(N(84), 0.15, { vol: 0.08, type: 'triangle', delay: 0.12 }); },
  kickBad() { noise(0.1, { vol: 0.4, freq: 300 }); tone(200, 0.4, { vol: 0.1, slide: 80, delay: 0.1 }); },

  cityLost() {
    noise(1.2, { vol: 0.5, freq: 900, slide: 80 });
    tone(220, 1.0, { type: 'square', vol: 0.12, slide: 55 });
  },
  scandal() {
    // Sad trombone, in squares.
    [[N(62), 0.3], [N(61), 0.3], [N(60), 0.3], [N(59), 0.9]].reduce((t, [f, d]) => {
      tone(f, d, { type: 'square', vol: 0.1, delay: t, slide: d > 0.5 ? f * 0.94 : null });
      return t + d + 0.02;
    }, 0);
  },
  cardTrace() { tone(110, 1.4, { type: 'triangle', vol: 0.05, attack: 0.05 }); },
  pick() { [67, 72, 76, 79].forEach((n, i) => tone(N(n), 0.09, { vol: 0.08, delay: i * 0.06 })); },
  hotline() {
    sfx.phone();
    tone(N(55), 0.4, { vol: 0.08, type: 'triangle', delay: 1.9 });
  },
  pause() { tone(660, 0.05, { vol: 0.06 }); },
};

// ---------------------------------------------------------------- tunes

function playSeq(notes, { bpm = 140, type = 'square', vol = 0.09, bass = null } = {}) {
  if (!ctx) return;
  const beat = 60 / bpm;
  let t = 0;
  for (const [n, len] of notes) {
    if (n) tone(N(n), len * beat * 0.92, { type, vol, delay: t, out: musicGain });
    t += len * beat;
  }
  if (bass) {
    let tb = 0;
    for (const [n, len] of bass) {
      if (n) tone(N(n), len * beat * 0.95, { type: 'triangle', vol: vol * 1.6, delay: tb, out: musicGain });
      tb += len * beat;
    }
  }
}

// A brisk, slightly pompous march.
export function titleTune() {
  playSeq(
    [[67, 0.5], [67, 0.25], [67, 0.25], [72, 1], [76, 0.5], [74, 0.5], [72, 0.5], [71, 0.5],
      [69, 1], [74, 0.5], [72, 0.25], [71, 0.25], [72, 1.5], [0, 0.5]],
    { bpm: 132, bass: [[48, 1], [55, 1], [48, 1], [55, 1], [53, 1], [55, 1], [48, 2]] },
  );
}

// Taps, more or less, played on a tired triangle.
export function gameOverTune() {
  playSeq(
    [[55, 0.75], [55, 0.25], [60, 2], [55, 0.75], [60, 0.25], [64, 2], [55, 0.75], [60, 0.25],
      [64, 1], [55, 0.75], [60, 0.25], [64, 1], [55, 0.75], [60, 0.25], [64, 2.5]],
    { bpm: 96, type: 'triangle', vol: 0.12 },
  );
}

export function levelTune() {
  playSeq([[72, 0.25], [76, 0.25], [79, 0.25], [84, 0.75]], { bpm: 180, vol: 0.08 });
}
