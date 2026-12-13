// Tiny WebAudio chimes, synthesised on the spot: no sound files to load,
// so the game stays fully offline.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, startOffset, length, type = 'sine', gain = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

export const sounds = {
  step() { tone(220, 0, 0.05, 'triangle', 0.03); },
  bump() { tone(110, 0, 0.09, 'square', 0.05); },
  seed(count) { [523, 659, 784].slice(0, count + 1).forEach((f, i) => tone(f, i * 0.07, 0.22)); },
  thorn() { tone(160, 0, 0.18, 'sawtooth', 0.08); tone(120, 0.08, 0.2, 'sawtooth', 0.07); },
  spring() { tone(392, 0, 0.12, 'sine', 0.1); tone(587, 0.09, 0.18, 'sine', 0.1); },
  dew() { tone(1319, 0, 0.1, 'sine', 0.06); tone(1760, 0.05, 0.14, 'sine', 0.05); },
  key() { [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.28, 'triangle', 0.1)); },
  caught() {
    tone(330, 0, 0.16, 'square', 0.08); tone(262, 0.12, 0.16, 'square', 0.08);
    tone(196, 0.24, 0.3, 'square', 0.09);
  },
  star(index) { tone(784 + index * 262, 0, 0.32, 'triangle', 0.11); },
  chest() { [659, 880, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.34, 'triangle', 0.11)); },
  dash() { tone(880, 0, 0.16, 'sine', 0.07); tone(1320, 0.06, 0.18, 'sine', 0.06); },
  shieldBlock() { tone(1175, 0, 0.22, 'triangle', 0.12); tone(1568, 0.07, 0.26, 'triangle', 0.1); },
  achievement() { [784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.36, 'triangle', 0.11)); },
  alert() { tone(988, 0, 0.12, 'square', 0.06); tone(988, 0.16, 0.12, 'square', 0.06); },
  gateOpen() { [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.3)); },
  portal() {
    [587, 880, 1175, 880, 587].forEach((f, i) => tone(f, i * 0.06, 0.24, 'sine', 0.09));
    tone(1760, 0.3, 0.3, 'triangle', 0.08);
  },
  combo(level) { tone(659 + level * 110, 0, 0.2, 'triangle', 0.1); },
  gearGate() { tone(196, 0, 0.14, 'square', 0.05); tone(147, 0.1, 0.18, 'square', 0.05); },
  daily() { [523, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, 'triangle', 0.1)); },
  depthClear() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35)); },
  victory() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.4)); },
};
