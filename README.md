# INKBOUND ATLAS

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/nothingwin/inkbound-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/nothingwin/inkbound-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A cartographer is trapped inside a living atlas. Every step inks the
parchment chart in — fog-of-war lifts, the minimap fills, MAPPED % climbs —
while ink-moth wardens hunt you by the shortest path. Gather 3 Compass
Seals to unseal the golden EXIT gate, ride portals that fold the page,
burn torches to widen the drawn world, and mind the shifting ink gates
that reseal corridors (never the whole chart). Every run is timed and
counted: TIME and STEPS against par grade you S/A/B/C.

**Systems:** 5 themed charts, 3 seals, up to 4 wardens in 3 castes
(hunter / darter / sentry), shifting gates, portals, torches, a
power-up satchel (compass needle Q, ink bomb F, hourglass −10s),
ink-streak combo scoring, live score, fog-of-war map that fills as
you run with marginalia in the unmapped dark, timed + counted runs,
endless binding, daily chart, field journal, achievements, best times,
synthesized score (WebAudio, no audio files), keyboard + mouse
click-to-walk + touch swipe + gamepad.

## Play

Static files, no build step, no network:

```sh
node serve.ts        # then open http://localhost:8080
```

Controls: WASD / arrows move · click a mapped cell to walk the ink there ·
1–5 choose chart · E endless · D daily · P pause · R restart · M mute.

## Structure

- `game/index.html` — canvas shell (1280×800 logical, landscape)
- `game/src/main.js` — state, input, simulation, staged screenshot scenes
- `game/src/sim/maze.js` — maze generation, BFS pathfinding, gate safety
- `game/src/sim/charts.js` — the five charts, endless scaling, grading
- `game/src/sim/powerups.js` — satchel items, ink streak, live score, warden castes
- `game/src/render/draw.js` — parchment chart, fog, wardens, side panel
- `game/src/audio/synth.js` — synthesized score and effects
- `game/src/engine/rng.js` — seeded deterministic RNG
- `tests/maze.test.mjs` — solvability / pathfinding / gate / grade tests
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes dossier)
- `vendor/makefun-game.ts` — make.fun kit library, unchanged

## Tests

```sh
node --test 'tests/*.test.mjs'
```
