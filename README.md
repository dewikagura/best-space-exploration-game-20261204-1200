# Kestrel Reach — every burn spends the light you need to get home: 12 worlds, 40 discoveries, 3 days to the nova, 1 ship

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/dewikagura/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/dewikagura/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**12 worlds · 40 discoveries · 3 days · 1 ship.** Kestrel, the red giant at the heart of the Reach, goes nova in 3 days. One survey ship — the *Kestrel's Lantern* — has to chart all 12 worlds and log 40 discoveries before the light runs out.

## The Burn Ledger

Fuel is the scarce resource **and** the threat. Every burn is logged — fuel spent vs discoveries found vs salvage banked — and refuel exists only at stations and derelicts. A route is a decision: burn far for a rich site, or stay close and safe. Run dry between worlds and the Lantern is stranded.

## The Survey Log

Every discovery is logged with its world and value. Charting an anomaly marks a shortcut on the star map; completing a sector's log page unlocks the deep-range scanner for the next sector. Discoveries change the next move — the map rewards going further.

## Play

Open `game/index.html` in desktop Chrome. No network, no build step — every file the game loads lives under `game/`, and every sound is synthesised with WebAudio.

- **WASD / arrows** — thrust (burns fuel, and the ledger notices)
- **Space** — retro brake
- **E** — scan an anomaly in range; the ring answers with a named discovery
- **F** — dock at a station or derelict to refuel (slow below 60 u/s first)
- **C** — star-chart view of the whole Reach
- **Click a world** — plot a route with a fuel estimate
- **P** — pause · **M** — mute · **R** — fly again after the run ends

Win by logging all 40 discoveries before the nova. Lose by running dry adrift, falling into Kestrel, or letting the 3 days run out.

## Structure

One job per file, named for what it does, under `game/src/`:

| File | Job |
|---|---|
| `config.js` | every number and name that defines the Reach |
| `rng.js` | deterministic seeded random numbers |
| `world.js` | builds the 12 worlds, sites and sectors from a seed |
| `ship.js` | flight model, thrust, drift, docking, the tank |
| `ledger.js` | the Burn Ledger — fuel spent vs found vs banked |
| `survey.js` | the Survey Log — finds, sector pages, shortcuts |
| `scan.js` | the scan ring, the ping, the resolution |
| `audio.js` | WebAudio synth — thrust hum, ping, discovery chime |
| `input.js` | keyboard and mouse, edge-triggered once per frame |
| `render.js` | everything painted: starfield, worlds, ship, HUD |
| `shots.js` | reproducible `?shot=` staging for screenshots |
| `main.js` | the loop and the title → play → paused → over machine |

Screenshots in `screenshots/` are real renders of the game's own code, staged with `?shot=cover|surface|map|discovery&seed=4242`. `main.ts` hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
