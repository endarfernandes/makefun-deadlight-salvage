# Deadlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/endarfernandes/makefun-deadlight-salvage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/endarfernandes/makefun-deadlight-salvage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game for make.fun's **best-space-exploration-game-20261204-1200**
bounty. Original work, built from scratch in this repository.

## The game

The Aurelia fleet is dead. You pilot the salvage skiff **ISV Petrel** through the
Ashen Reach, a debris field of six derelict hulks. Dock with a hulk, send the rover
in, cut out its artifact and read the crew log. Six artifacts, six confessions —
together they tell what killed the fleet.

- **Sector flight** — thrust with inertia and drift, dodge debris, watch fuel.
  Click a hulk (or press Q to scan it) and fly in slow to dock.
- **Boarding** — drive the rover through a dark, sparking corridor. Oxygen drains
  while you are inside; hold E at the glowing artifact to cut it out (3s), then
  get back to the airlock.
- **Resources with purpose** — FUEL (thrust), HULL (debris, sparks, Vharra's heat),
  OXYGEN (boarding timer), SALVAGE alloy, ARTIFACTS (score), SCIENCE (log).
- **The log is the story** — every artifact unlocks one crew-log line; recover all
  six to solve the fleet mystery.
- **Sector map (M)** — the whole Reach, salvage route arcs, fuel caches, minimap.
- Deterministic: fixed seed `DEADLIGHT-7`. Same seed, same world, every run.
- Plays offline in a desktop browser from its own files. Keyboard + mouse.

## Controls

WASD / arrows thrust (rover in boarding) · mouse click a hulk to fly to it ·
Q scan · E dock / cut / return · M sector map · Space brake · P pause · R restart.

## Layout

- `game/index.html` — page shell + HUD panels.
- `game/src/random.js` — seeded RNG (mulberry32).
- `game/src/world.js` — sector, hulks, skiff, rover, resources, log, step logic.
- `game/src/render.js` — canvas art: planet, hulks, skiff, corridor, minimap.
- `game/src/hud.js` — DOM HUD: bars, cargo, objectives, discovery log.
- `game/src/input.js` — keyboard + mouse.
- `game/src/shots.js` — staged screenshot scenes (`?shot=hero|boarding|sector|manifest`).
- `game/src/main.js` — fixed-timestep loop, screens, click-to-fly.

## Screenshots

`?shot=hero` (cover), `?shot=boarding`, `?shot=sector`, `?shot=manifest` — each a
real render of the game's own code at a state the game genuinely reaches.

## Run

`node serve.ts` then open http://localhost:8080. `MAKEFUN_OUTPUT_DIR=out node main.ts`
writes the hand-in.

## Licence

MIT — see LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zpp83a0k&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
