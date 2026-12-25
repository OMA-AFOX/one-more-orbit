// The whole game, without any pictures. The scoreboard keeps a copy of this file to check scores, so change both together.
// Space is flat here: x is sideways, y is onwards. Everything moves in steps of a sixtieth of a second.
export const DT = 1 / 60, CATCH = 0.45; // how far outside a ring you can be and still get caught by it
const LAPS = 3; // you hit the planet a little after this many
const randomSource = (seed) => () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };

export function voyage(seed) {
  const rand = randomSource(seed), planets = [{ x: 0, y: 0, r: 1.25, ring: 2.5, moon: null, sway: 0, kind: 0 }];
  const s = { planets, t: 0, at: 0, angle: -Math.PI / 2, dir: 1, dist: 2.5, turned: 0, flying: false, x: 0, y: -2.5, vx: 0, vy: 0, score: 0, reached: 0, over: null, news: null, sink: 0 };
  const grow = () => {
    const i = planets.length, last = planets[i - 1], hard = Math.min(1, i / 40), r = 0.75 + rand() * (0.85 - hard * 0.25);
    const side = rand() * 2 - 1, p = { x: Math.max(-4.4, Math.min(4.4, last.x * 0.35 + side * 4)), y: last.y + 7 + rand() * 1.8 + hard * 1.2, r, ring: r + 1.25 - hard * 0.3, sway: 0, moon: null, kind: Math.floor(rand() * 6) };
    const twist = rand(), spin = rand(); if (i > 5 && twist < 0.18 + hard * 0.3) p.moon = { far: p.ring + 1.15, speed: (spin < 0.5 ? -1 : 1) * (0.9 + spin * 0.7), from: spin * 40 }; else if (i > 11 && twist > 0.72) p.sway = 0.7 + spin * 0.9;
    p.home = p.x; planets.push(p);
  };
  while (planets.length < 6) grow();
  s.speed = () => 4.7 + Math.min(3.3, s.reached * 0.085);
  s.moonAt = (p) => { const a = p.moon.from + p.moon.speed * s.t * DT; return [p.x + Math.cos(a) * p.moon.far, p.y + Math.sin(a) * p.moon.far]; };

  /** One step. `tap` lets go of the planet. */
  s.step = (tap) => {
    if (s.over) return; s.t++; s.news = null;
    for (let i = s.at; i < planets.length; i++) { const p = planets[i]; if (p.sway) p.x = p.home + Math.sin(s.t * DT * 0.8 + i) * p.sway; }
    const here = planets[s.at], v = s.speed();
    if (!s.flying) {
      const turn = (v / here.ring) * DT; s.angle += s.dir * turn; s.turned += turn;
      const laps = s.turned / (Math.PI * 2), sink = Math.max(0, (laps - 1) / (LAPS - 1)), aim = here.ring - (here.ring - here.r) * Math.min(1.05, sink * sink); s.sink = Math.min(1, sink);
      s.dist += (aim - s.dist) * Math.min(1, DT * 9); s.x = here.x + Math.cos(s.angle) * s.dist; s.y = here.y + Math.sin(s.angle) * s.dist;
      s.vx = -Math.sin(s.angle) * s.dir; s.vy = Math.cos(s.angle) * s.dir;
      if (s.dist < here.r + 0.16) { s.over = 'crash'; return; }
      if (tap) { s.flying = true; s.quick = laps < 0.8; s.news = 'launch'; }
      return;
    }
    s.x += s.vx * v * 1.9 * DT; s.y += s.vy * v * 1.9 * DT;
    for (let i = s.at + 1; i < Math.min(planets.length, s.at + 4); i++) {
      const p = planets[i], dx = s.x - p.x, dy = s.y - p.y, d = Math.hypot(dx, dy);
      if (p.moon) { const [mx, my] = s.moonAt(p); if (Math.hypot(s.x - mx, s.y - my) < 0.55) { s.over = 'moon'; return; } }
      if (d > p.ring + CATCH) continue;
      const skipped = i - s.at - 1; s.gain = 1 + (s.quick ? 1 : 0) + skipped * 2; s.score += s.gain; s.skipped = skipped; s.reached += 1 + skipped; s.at = i; s.flying = false; s.angle = Math.atan2(dy, dx); s.dir = dx * s.vy - dy * s.vx >= 0 ? 1 : -1; s.dist = d; s.turned = 0; s.sink = 0; s.news = 'caught';
      while (planets.length < s.at + 6) grow(); return;
    }
    if (Math.abs(s.x) > 11 || s.y < here.y - 9 || s.y > planets[s.at + 3].y) s.over = 'lost';
  };
  return s;
}

/** Plays a list of taps, each a step number, and returns the score */
export function play(seed, taps) {
  const s = voyage(seed); let next = 0;
  while (!s.over && s.t < 216000) { const tap = taps[next] === s.t; if (tap) { if (s.flying) return -1; next++; } s.step(tap); }
  return s.over && next === taps.length ? s.score : -1;
}
