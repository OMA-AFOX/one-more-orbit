import assert from 'node:assert/strict';
import { test } from 'node:test';
import { play, voyage } from './rules.js';

/** A player who looks ahead, then taps late or early by up to `wobble` steps */
function pilot(seed, wobble, most = 60) {
  const s = voyage(seed), taps = []; let n = seed + 1; const chance = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  while (!s.over && s.reached < most) {
    if (s.flying) { s.step(false); continue; }
    const p = s.planets[s.at + 1], back = { x: p.x - s.x, y: p.y - s.y }, along = back.x * s.vx + back.y * s.vy, off = Math.abs(back.x * s.vy - back.y * s.vx);
    if (along > 0 && off < p.ring * 0.4 && s.turned > 0.25 && s.wait == null) s.wait = Math.max(0, 3 + Math.round((chance() * 2 - 1) * wobble));
    const tap = s.wait === 0; if (s.wait != null) s.wait = tap ? null : s.wait - 1; if (tap) taps.push(s.t); s.step(tap);
  }
  return { s, taps };
}
test('a careful player can get a long way, so every gap can be crossed', () => { const far = Array.from({ length: 60 }, (_, i) => pilot(i, 0).s.reached).sort((a, b) => a - b); assert.ok(far[30] >= 12, `${far[30]}`); });
test('playing the taps again gives the same score', () => { for (let i = 0; i < 40; i++) { const { s, taps } = pilot(i, 4, 1e9); assert.ok(s.over); assert.equal(play(i, taps), s.score); assert.equal(play(i, [...taps, 1e6]), -1); } });
test('never letting go ends in a crash after about three laps', () => { const s = voyage(1); while (!s.over) s.step(false); assert.equal(s.over, 'crash'); assert.ok(s.turned / (2 * Math.PI) > 2 && s.turned / (2 * Math.PI) < 3.6, s.turned); });
