# One More Orbit

You're circling a planet. Tap to let go and sail to the next one. Every lap after the first pulls you in.

Play it at https://afox.im/experiments/one-more-orbit/

- One point for each planet, one more if you leave within a lap, and two for each planet you skip.
- `rules.js` is the whole game without pictures. The scoreboard replays it to check scores.
- `scene.js` draws it with three.js, and `sound.js` makes the effects.
- `music.js` plays `tune.mp3`, made with the program behind [Tailwind](https://github.com/OMA-AFOX/tailwind)'s soundtrack (`soundtrack/games.py` there).

No build step: serve the folder and open it. Run the tests with `node --test`.
