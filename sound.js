// All sound is made on the spot.
let ctx = null, out = null, muted = false;
const NOTES = [0, 2, 4, 7, 9]; // a scale where nothing clashes

export function wake() {
  if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ctx.destination); hum(); }
  ctx.resume();
}
export function mute(on) { muted = on; if (out) out.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.03); }
export const isMuted = () => muted;
function hum() { for (const [f, v] of [[55, 0.03], [82.4, 0.018], [123.5, 0.008]]) { const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = v; l.frequency.value = 0.05 + Math.random() * 0.08; a.gain.value = v * 0.7; l.connect(a).connect(g.gain); o.connect(g).connect(out); o.start(); l.start(); } }
function tone(from, to, length, volume, type = 'sine', wait = 0) { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait; o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + length); o.connect(g).connect(out); o.start(t); o.stop(t + length + 0.02); }
function hiss(length, volume, from, to) { if (!ctx) return; const n = Math.floor(ctx.sampleRate * length), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 1.6; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(from, ctx.currentTime); f.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + length); g.gain.value = volume; s.connect(f).connect(g).connect(out); s.start(); }
export const launch = () => { hiss(0.5, 0.22, 500, 2600); tone(170, 420, 0.28, 0.06, 'triangle'); };
export const caught = (n, gain) => { const step = Math.min(24, n), f = 330 * 2 ** ((NOTES[step % 5] + 12 * Math.floor(step / 5)) / 12 / 1.6); for (let i = 0; i < Math.min(4, gain); i++) tone(f * [1, 1.25, 1.5, 2][i], f * [1, 1.25, 1.5, 2][i], 0.5, 0.07, 'triangle', i * 0.07); };
export const warn = (k) => tone(620 + k * 320, 560 + k * 320, 0.09, 0.035 + k * 0.04, 'square');
export const crash = () => { hiss(1.3, 0.55, 900, 70); tone(150, 32, 1, 0.3, 'sawtooth'); };
export const lost = () => { tone(520, 90, 1.5, 0.08, 'sine'); tone(390, 66, 1.7, 0.05, 'sine', 0.1); };
