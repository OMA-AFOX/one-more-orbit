// One More Orbit: tap to let go of a planet and sail to the next. The rules are in rules.js, the picture in scene.js.
import { DT, voyage } from './rules.js';
import { makeScene } from './scene.js';
import { pausing } from './pause.js';
import { arcade } from './scores.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id), canvas = $('stage'), board = arcade('one-more-orbit');
const KEY = 'one-more-orbit-best'; let best = 0; try { best = Number(localStorage.getItem(KEY)) || 0; } catch { /* private mode */ }
let s = voyage(20), mode = 'title', taps = [], tap = false, acc = 0, last = 0, beep = 0, world, ready = 0;
try { world = makeScene(canvas); } catch (e) { console.error(e); $('text').textContent = 'This game needs 3D graphics, and this browser has them switched off.'; $('go').hidden = true; }
const resize = () => world?.resize(innerWidth, innerHeight); addEventListener('resize', resize); resize();

function start() {
  sound.wake(); board.hide(); const seed = board.begin(); s = voyage(seed); world.reset(seed); taps = []; tap = false; acc = 0; mode = 'play'; ready = performance.now() + 250; $('panel').hidden = true; $('score').textContent = 0; document.body.classList.add('playing'); hint('Tap to let go when the dots point at the next planet.');
}
let hinting; function hint(text, time = 5200) { $('hint').textContent = text; $('hint').classList.add('on'); clearTimeout(hinting); hinting = setTimeout(() => $('hint').classList.remove('on'), time); }
function pop(text, x, y, big) { const p = world.screen(x, y, 1.2), n = document.createElement('b'); n.textContent = text; n.className = big ? 'big' : ''; n.style.left = `${Math.max(70, Math.min(innerWidth - 70, p.x))}px`; n.style.top = `${p.y}px`; $('pops').append(n); setTimeout(() => n.remove(), 1100); }

const ENDS = { crash: ['One orbit too many', 'Each lap after the first pulls you in. Let go sooner.'], lost: ['Lost in space', 'You flew past everything.'], moon: ['Hit a moon', 'Watch where the moons are before you let go.'] };
function finish() {
  mode = 'over'; const [title, why] = ENDS[s.over]; if (s.over === 'lost') { sound.lost(); world.lose(); } else { sound.crash(); world.boom(s.x, s.y); navigator.vibrate?.(120); }
  const record = s.score > best; if (record) { best = s.score; try { localStorage.setItem(KEY, best); } catch { /* private mode */ } }
  $('title').textContent = title; $('text').textContent = `${why} You reached ${s.reached} ${s.reached === 1 ? 'planet' : 'planets'} and scored ${s.score}. ${record ? 'That’s your best yet.' : `Your best is ${best}.`}`; $('go').textContent = 'Fly again'; $('hint').classList.remove('on');
  setTimeout(() => { $('panel').hidden = false; document.body.classList.remove('playing'); $('go').focus({ preventScroll: true }); board.end(s.score, taps); }, s.over === 'lost' ? 1300 : 1100);
}
function news() {
  if (s.news === 'launch') { sound.launch(); $('hint').classList.remove('on'); }
  if (s.news === 'caught') {
    $('score').textContent = s.score; sound.caught(s.reached, s.gain); const p = s.planets[s.at]; world.puff(s.x, s.y, '#ffe08a'); pop(s.skipped ? `Skipped ${s.skipped === 1 ? 'one' : 'two'}! +${s.gain}` : s.gain > 1 ? `Quick! +${s.gain}` : '+1', p.x, p.y, s.gain > 2);
    if (s.reached === 1) hint('Leave within a lap for a bonus. Stay too long and you’ll crash.'); if (p.moon || s.planets[s.at + 1].moon) if (!news.moon) { news.moon = true; hint('Mind the moon.', 3000); }
  }
}
function frame(now) {
  requestAnimationFrame(frame); // asked for first, so one bad frame can never stop the game
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (pause.on) { world?.draw(s, 0, mode, 0); return; }
  for (acc += dt; acc >= DT; acc -= DT) {
    if (mode === 'title') { s.turned = 0; s.step(false); continue; }
    if (mode !== 'play') { if (s.over === 'lost') { s.x += s.vx * 0.09; s.y += s.vy * 0.09; } continue; }
    const go = tap && !s.flying; tap = false; if (go) taps.push(s.t); s.step(go); if (s.news) news(); if (s.over) { finish(); break; }
    if (!s.flying && s.sink > 0.12) { beep -= DT; if (beep <= 0) { beep = 0.42 - s.sink * 0.3; sound.warn(s.sink); } } else beep = 0;
  }
  sound.sink(mode === 'over' ? 0.6 : mode === 'play' && !s.flying ? Math.min(1, s.sink || 0) : 0); document.body.classList.toggle('danger', mode === 'play' && !s.flying && s.sink > 0.45);
  world?.draw(s, dt, mode, s.reached < 5 ? 1 : s.reached < 12 ? 1 - (s.reached - 4) / 9 : 0);
}
const pause = pausing({ can: () => mode === 'play', change: () => { tap = false; } });
requestAnimationFrame(frame);

const press = (e) => { if (mode === 'play' && performance.now() > ready) { e.preventDefault(); if (!s.flying) tap = true; } };
canvas.addEventListener('pointerdown', press); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.code === 'Space' && mode === 'play') { if (e.repeat) e.preventDefault(); else press(e); } });
$('go').addEventListener('click', start);
$('sound').addEventListener('click', (e) => { sound.mute(!sound.isMuted()); e.currentTarget.textContent = sound.isMuted() ? 'Sound off' : 'Sound on'; e.currentTarget.blur(); }); if (sound.isMuted()) $('sound').textContent = 'Sound off';
window.__game = { get s() { return s; }, get mode() { return mode; }, tap: () => { tap = true; }, world };
