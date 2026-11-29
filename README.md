# Emberfist — Duel at Dusk

[![Emberfist](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dunz72/best-two-player-fighting-game-20261129-1200-v2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dunz72/best-two-player-fighting-game-20261129-1200-v2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game on a dusk rooftop, built for the
[make.fun](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
best-two-player-fighting-game bounty. Vanilla JavaScript, no libraries, no
network — just static files under `game/` that any browser opens offline.

## The fighters

- **KESTREL** (P1, teal) — Crane of the Dusk Wind. Tall, thin, fast, long
  reach. Special: **Gale Rush**, a dash slash that lunges across the roof.
- **BISON** (P2, orange) — Ox of the Broken Roof. Short, wide, heavy.
  Special: **Quake Slam**, a ground pound that sends a shockwave rolling
  along the floor — jump it, or block it.

Each fighter has three moves with distinct reach and recovery: a fast short
jab, a slow long kick, and a unique special that costs a full meter. Blocks
take chip damage only; clean hits freeze the action for a few frames
(hit-stop) and shake the screen.

## How to play

Serve the game locally (`node serve.ts`, then open http://localhost:8080)
or open `game/index.html` from any static server.

| | P1 | P2 |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F | , |
| Kick | G | . |
| Special | H | / |

**C** toggles a CPU driver for P2 mid-match. **R** rematches. **Esc** returns
to the menu. Best of 3 rounds, 60-second timer; a tied timer replays the
round. The menu offers 2 Players or VS CPU.

## Structure

- `game/src/config.js` — stage geometry, fighter definitions, move tables
- `game/src/fighter.js` — the frame-based fighter state machine
- `game/src/match.js` — rounds, timer, hit-stop, sparks, shockwaves
- `game/src/render.js` — canvas drawing: stage, fighters, HUD, menu
- `game/src/input.js` — keyboard maps and mouse clicks
- `game/src/ai.js` — the CPU opponent
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/main.js` — the loop, the menu, screenshot scenes
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library
