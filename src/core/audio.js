// All sounds are generated on the fly with the Web Audio API - no sound files needed.
let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let engine = null;
// per-play() pitch and volume multipliers (set around each sound call)
let pitchMul = 1, volMul = 1;
const lastPlayed = {};
export const audioSettings = { master: 0.7, music: 0.35, sfx: 0.8 };

try {
  const s = JSON.parse(localStorage.getItem('helldrive-audio') || 'null');
  if (s) Object.assign(audioSettings, s);
} catch { /* ignore */ }

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(comp);
  musicBus = ctx.createGain(); musicBus.connect(comp);
  applyVolumes();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startEngine();
  startMusic();
}

export function applyVolumes() {
  try { localStorage.setItem('helldrive-audio', JSON.stringify(audioSettings)); } catch { /* ignore */ }
  if (!ctx) return;
  master.gain.value = audioSettings.master;
  sfxBus.gain.value = audioSettings.sfx;
  musicBus.gain.value = audioSettings.music * 0.5;
}

function rateLimit(name, ms) {
  const now = performance.now();
  if (lastPlayed[name] && now - lastPlayed[name] < ms) return false;
  lastPlayed[name] = now;
  return true;
}

function env(g, t, a, peak, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
}

function noise(t, dur, { type = 'lowpass', freq = 1000, freqEnd = null, q = 1, vol = 0.5, attack = 0.005 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.setValueAtTime(freq * pitchMul, t); f.Q.value = q;
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd * pitchMul, t + dur);
  const g = ctx.createGain();
  env(g, t, attack, Math.max(0.0002, vol * volMul), dur);
  src.connect(f); f.connect(g); g.connect(sfxBus);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + attack + 0.05);
}

function tone(t, dur, { type = 'square', freq = 440, freqEnd = null, vol = 0.2, attack = 0.005, detune = 0 } = {}) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq * pitchMul, t); o.detune.value = detune;
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd * pitchMul, t + dur);
  const g = ctx.createGain();
  env(g, t, attack, Math.max(0.0002, vol * volMul), dur);
  o.connect(g); g.connect(sfxBus);
  o.start(t); o.stop(t + dur + attack + 0.05);
}

const SOUNDS = {
  mg: (t) => { noise(t, 0.06, { type: 'bandpass', freq: 1800, q: 0.8, vol: 0.35 }); tone(t, 0.04, { type: 'square', freq: 180, freqEnd: 60, vol: 0.12 }); },
  shotgun: (t) => { noise(t, 0.25, { freq: 2500, freqEnd: 300, vol: 0.6 }); tone(t, 0.12, { freq: 120, freqEnd: 40, vol: 0.25 }); },
  cannon: (t) => { noise(t, 0.6, { freq: 900, freqEnd: 80, vol: 0.8 }); tone(t, 0.35, { type: 'sine', freq: 90, freqEnd: 30, vol: 0.6 }); },
  rocket: (t) => { noise(t, 0.4, { type: 'bandpass', freq: 600, freqEnd: 2500, q: 2, vol: 0.4 }); },
  flame: (t) => { noise(t, 0.12, { type: 'bandpass', freq: 500, q: 0.6, vol: 0.18 }); },
  tesla: (t) => { tone(t, 0.18, { type: 'sawtooth', freq: 1400, freqEnd: 200, vol: 0.18 }); noise(t, 0.15, { type: 'highpass', freq: 3000, vol: 0.25 }); },
  rail: (t) => { tone(t, 0.5, { type: 'sawtooth', freq: 2400, freqEnd: 100, vol: 0.25 }); noise(t, 0.3, { type: 'highpass', freq: 1500, vol: 0.4 }); },
  enemyShot: (t) => { tone(t, 0.12, { type: 'triangle', freq: 600, freqEnd: 200, vol: 0.08 }); },
  splat: (t) => { noise(t, 0.22, { freq: 1600, freqEnd: 150, vol: 0.7, q: 2 }); tone(t, 0.12, { type: 'sine', freq: 140, freqEnd: 50, vol: 0.5 }); },
  crunch: (t) => { noise(t, 0.3, { type: 'bandpass', freq: 900, freqEnd: 200, q: 1.5, vol: 0.8 }); tone(t, 0.2, { type: 'square', freq: 70, freqEnd: 35, vol: 0.3 }); },
  thud: (t) => { tone(t, 0.25, { type: 'sine', freq: 110, freqEnd: 40, vol: 0.6 }); noise(t, 0.12, { freq: 500, vol: 0.4 }); },
  hit: (t) => { noise(t, 0.08, { type: 'bandpass', freq: 2500, q: 2, vol: 0.25 }); },
  partHit: (t) => { tone(t, 0.1, { type: 'square', freq: 520, freqEnd: 300, vol: 0.12 }); noise(t, 0.08, { type: 'highpass', freq: 2000, vol: 0.2 }); },
  partBreak: (t) => { tone(t, 0.3, { type: 'square', freq: 900, freqEnd: 120, vol: 0.2 }); tone(t + 0.05, 0.3, { type: 'square', freq: 1300, freqEnd: 200, vol: 0.12 }); noise(t, 0.3, { type: 'bandpass', freq: 3000, q: 1, vol: 0.4 }); },
  explosion: (t) => { noise(t, 1.0, { freq: 1200, freqEnd: 60, vol: 0.9 }); tone(t, 0.6, { type: 'sine', freq: 70, freqEnd: 25, vol: 0.7 }); },
  bigExplosion: (t) => { noise(t, 2.2, { freq: 900, freqEnd: 40, vol: 1 }); tone(t, 1.5, { type: 'sine', freq: 55, freqEnd: 20, vol: 0.9 }); },
  honk: (t) => { tone(t, 0.32, { type: 'square', freq: 392, vol: 0.18, attack: 0.01 }); tone(t, 0.32, { type: 'square', freq: 494, vol: 0.14, attack: 0.01 }); },
  bigHonk: (t) => { tone(t, 0.6, { type: 'sawtooth', freq: 196, vol: 0.3, attack: 0.01 }); tone(t, 0.6, { type: 'sawtooth', freq: 247, vol: 0.25, attack: 0.01 }); noise(t, 0.5, { type: 'lowpass', freq: 400, vol: 0.4 }); },
  pickup: (t) => { tone(t, 0.08, { type: 'square', freq: 880, vol: 0.1 }); tone(t + 0.06, 0.1, { type: 'square', freq: 1320, vol: 0.1 }); },
  coin: (t) => { tone(t, 0.06, { type: 'triangle', freq: 1200, vol: 0.12 }); tone(t + 0.05, 0.12, { type: 'triangle', freq: 1800, vol: 0.12 }); },
  wrench: (t) => { tone(t, 0.06, { type: 'square', freq: 1600 + Math.random() * 400, freqEnd: 900, vol: 0.12 }); noise(t, 0.05, { type: 'highpass', freq: 4000, vol: 0.2 }); },
  click: (t) => { tone(t, 0.04, { type: 'square', freq: 700, vol: 0.08 }); },
  buy: (t) => { tone(t, 0.08, { type: 'square', freq: 660, vol: 0.1 }); tone(t + 0.08, 0.08, { type: 'square', freq: 880, vol: 0.1 }); tone(t + 0.16, 0.15, { type: 'square', freq: 1320, vol: 0.1 }); },
  error: (t) => { tone(t, 0.15, { type: 'square', freq: 160, vol: 0.15 }); tone(t + 0.15, 0.2, { type: 'square', freq: 120, vol: 0.15 }); },
  place: (t) => { tone(t, 0.06, { type: 'square', freq: 300, freqEnd: 600, vol: 0.12 }); noise(t, 0.05, { type: 'bandpass', freq: 2000, vol: 0.2 }); },
  remove: (t) => { tone(t, 0.08, { type: 'square', freq: 500, freqEnd: 200, vol: 0.12 }); },
  boost: (t) => { noise(t, 0.5, { type: 'bandpass', freq: 400, freqEnd: 1600, q: 1, vol: 0.5 }); },
  jump: (t) => { noise(t, 0.4, { type: 'bandpass', freq: 300, freqEnd: 1200, vol: 0.6 }); tone(t, 0.3, { type: 'sine', freq: 150, freqEnd: 400, vol: 0.3 }); },
  boss: (t) => { tone(t, 1.2, { type: 'sawtooth', freq: 55, vol: 0.4 }); tone(t, 1.2, { type: 'sawtooth', freq: 58, vol: 0.4 }); tone(t + 0.3, 1.2, { type: 'sawtooth', freq: 82, vol: 0.3 }); },
  victory: (t) => { [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.14, 0.3, { type: 'square', freq: f, vol: 0.14 })); },
  roar: (t) => { noise(t, 1.0, { type: 'bandpass', freq: 300, freqEnd: 120, q: 3, vol: 0.8 }); tone(t, 1.0, { type: 'sawtooth', freq: 90, freqEnd: 50, vol: 0.35 }); },
  shock: (t) => { tone(t, 0.6, { type: 'sine', freq: 60, freqEnd: 25, vol: 0.8 }); noise(t, 0.6, { freq: 400, freqEnd: 60, vol: 0.7 }); },
  sizzle: (t) => { noise(t, 0.25, { type: 'highpass', freq: 3000, vol: 0.12 }); },
  splash: (t) => { noise(t, 0.4, { type: 'lowpass', freq: 1500, freqEnd: 300, vol: 0.4 }); },
  zap: (t) => { tone(t, 0.08, { type: 'sawtooth', freq: 2000, freqEnd: 800, vol: 0.08 }); },
  // ---- juice: feedback sounds
  hitmarker: (t) => { tone(t, 0.03, { type: 'square', freq: 2400, freqEnd: 1800, vol: 0.05 }); },
  killConfirm: (t) => { tone(t, 0.05, { type: 'square', freq: 1500, vol: 0.07 }); tone(t + 0.04, 0.09, { type: 'square', freq: 2250, vol: 0.06 }); tone(t, 0.12, { type: 'sine', freq: 160, freqEnd: 60, vol: 0.35 }); },
  comboTick: (t) => { tone(t, 0.09, { type: 'square', freq: 660, vol: 0.09 }); tone(t, 0.12, { type: 'triangle', freq: 1320, vol: 0.07 }); },
  orb: (t) => { tone(t, 0.07, { type: 'sine', freq: 1500, freqEnd: 2100, vol: 0.08 }); tone(t, 0.1, { type: 'triangle', freq: 3000, vol: 0.03 }); },
  milestone: (t) => { [392, 494, 587, 784].forEach((f, i) => tone(t + i * 0.06, 0.35, { type: 'sawtooth', freq: f, vol: 0.1 })); tone(t, 0.6, { type: 'sine', freq: 80, freqEnd: 40, vol: 0.6 }); noise(t, 0.5, { type: 'highpass', freq: 5000, vol: 0.15 }); },
  slowmo: (t) => { noise(t, 0.7, { type: 'bandpass', freq: 1800, freqEnd: 200, q: 2, vol: 0.35 }); tone(t, 0.7, { type: 'sine', freq: 240, freqEnd: 60, vol: 0.3 }); },
  land: (t) => { tone(t, 0.22, { type: 'sine', freq: 90, freqEnd: 35, vol: 0.7 }); noise(t, 0.2, { freq: 700, freqEnd: 120, vol: 0.5 }); },
  bigAir: (t) => { tone(t, 0.1, { type: 'square', freq: 880, vol: 0.08 }); tone(t + 0.08, 0.18, { type: 'square', freq: 1175, vol: 0.08 }); },
  cashout: (t) => { [1046, 1318, 1568, 2093].forEach((f, i) => tone(t + i * 0.05, 0.12, { type: 'triangle', freq: f, vol: 0.09 })); noise(t + 0.2, 0.25, { type: 'highpass', freq: 6000, vol: 0.12 }); },
  smash: (t) => { noise(t, 0.15, { type: 'bandpass', freq: 1200, q: 1, vol: 0.35 }); },
};

const LIMITS = { hitmarker: 55, killConfirm: 45, orb: 35, comboTick: 0, land: 150, mg: 45, flame: 70, hit: 30, splat: 35, enemyShot: 60, partHit: 70, zap: 40, wrench: 60, smash: 60, sizzle: 120, crunch: 60, coin: 40, pickup: 50 };

// play('splat') or play('comboTick', { pitch: 1.3, vol: 0.8 })
// Sounds marked in VARY get a slightly random pitch so repeats don't get grating.
const VARY = { splat: 0.12, crunch: 0.08, hit: 0.15, thud: 0.1, smash: 0.15, coin: 0.06, partHit: 0.1, hitmarker: 0.05 };
export function play(name, opts = null) {
  if (!ctx || ctx.state !== 'running') return;
  if (!rateLimit(name, LIMITS[name] ?? 20)) return;
  const fn = SOUNDS[name];
  if (!fn) return;
  const t = ctx.currentTime + 0.005;
  const vary = VARY[name] ? 1 + (Math.random() - 0.5) * 2 * VARY[name] : 1;
  pitchMul = (opts && opts.pitch ? opts.pitch : 1) * vary;
  volMul = opts && opts.vol != null ? opts.vol : 1;
  try { fn(t); } finally { pitchMul = 1; volMul = 1; }
}

// ---- Engine sound: two detuned oscillators through a lowpass, pitch follows speed
function startEngine() {
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
  o1.type = 'sawtooth'; o2.type = 'square';
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 400;
  const g = ctx.createGain(); g.gain.value = 0;
  o1.connect(f); o2.connect(f); f.connect(g); g.connect(sfxBus);
  o1.start(); o2.start();
  engine = { o1, o2, f, g };
}

export function setEngine(speedRatio, throttle, active, heavy = 1) {
  if (!engine) return;
  const t = ctx.currentTime;
  const base = (34 + speedRatio * 70) / Math.sqrt(heavy);
  engine.o1.frequency.setTargetAtTime(base, t, 0.08);
  engine.o2.frequency.setTargetAtTime(base * 1.505, t, 0.08);
  engine.f.frequency.setTargetAtTime(250 + Math.abs(throttle) * 600 + speedRatio * 600, t, 0.1);
  engine.g.gain.setTargetAtTime(active ? 0.05 + Math.abs(throttle) * 0.05 : 0, t, 0.1);
}

// ---- Music: a simple looping heavy riff, generated
let musicTimer = null, musicIntensity = 0;
export function setMusicIntensity(v) { musicIntensity = v; }
function startMusic() {
  const bpm = 132, beat = 60 / bpm;
  let next = ctx.currentTime + 0.1, step = 0;
  const riff = [0, 0, 12, 0, 3, 0, 5, 6, 0, 0, 12, 0, 10, 8, 7, 5];
  const root = 41.2; // E1
  musicTimer = setInterval(() => {
    while (next < ctx.currentTime + 0.3) {
      const t = next, s = step % 16;
      // kick
      if (s % 4 === 0 || (musicIntensity > 0.5 && s % 4 === 2)) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
        env(g, t, 0.003, 0.7, 0.18); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.25);
      }
      // snare
      if (s % 8 === 4) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500;
        const g = ctx.createGain(); env(g, t, 0.002, 0.35, 0.15);
        src.connect(f); f.connect(g); g.connect(musicBus); src.start(t, Math.random()); src.stop(t + 0.2);
      }
      // hat
      if (musicIntensity > 0.2) {
        const src = ctx.createBufferSource(); src.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = ctx.createGain(); env(g, t, 0.001, 0.08, 0.04);
        src.connect(f); f.connect(g); g.connect(musicBus); src.start(t, Math.random()); src.stop(t + 0.06);
      }
      // distorted bass riff
      if (musicIntensity > 0.05) {
        const n = riff[s];
        const freq = root * Math.pow(2, n / 12);
        for (const det of [-8, 8]) {
          const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = freq * 2; o.detune.value = det;
          f.type = 'lowpass'; f.frequency.value = 500 + musicIntensity * 900;
          env(g, t, 0.005, 0.16 * Math.min(1, musicIntensity * 1.5), beat * 0.9);
          o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + beat);
        }
      }
      next += beat / 2;
      step++;
    }
  }, 60);
}
