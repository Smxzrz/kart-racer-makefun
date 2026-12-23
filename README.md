[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Smxzrz/kart-racer-makefun/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Smxzrz/kart-racer-makefun/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Duskline Kart GP

A complete, original kart racer that plays offline in a desktop browser.
Eight karts line up on the Sunset Harbor Circuit at golden hour: drift for
mini-turbos, grab glowing item crates, dodge ink slicks, take the wooden
pier shortcut over the sea, and cross the checkered line first after 3 laps.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. No build step, no network
requests, no image or sound files — all art is canvas vector drawing and all
audio is synthesised with WebAudio.

## Controls

| Input | Action |
| --- | --- |
| ↑ / W | Accelerate (hold at GO for a launch boost) |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer (or drag the mouse) |
| SHIFT / SPACE | Hold while steering to drift; release for a mini-turbo (blue, then orange) |
| E / ENTER | Use item (or click the item slot) |
| P | Pause · M mute · R restart |

## The race

- **Grid & laps** — you start 8th of 8 under the start/finish gantry; the HUD
  shows lap counter, live position tower, minimap, item slot and speedometer.
- **Items** — four crate rows per lap feed a position-weighted roulette:
  trailing karts draw comebacks (homing Boomerang Buoy, Tailwind), leaders
  draw defence (Bubble Shield, Ink Slick), and everyone loves a Chili Boost.
- **Drifting** — hold drift through the Lighthouse Hairpin and palm esses;
  sparks turn blue, then orange, and releasing cashes in the mini-turbo.
- **Shortcut** — on the long left sweeper, a plank pier over the sea cuts the
  corner at speed if you can hold the narrow deck.
- **Rivals** — seven named racers with distinct liveries chase racing lines,
  use items, spin exactly once when hit, and rubber-band just enough to keep
  the pack in sight. Results end on a podium with full standings.

## Layout

- `game/index.html` + `game/src/*.js` — the game, split by job:
  `track`, `race`, `kart-physics`, `rivals-ai`, `items`, `render-road`,
  `render-karts`, `hud`, `audio`, `input`, `shots`, `main`.
- `screenshots/` — four real renders: grid, drift, finish, podium.
- `main.ts` — hand-in program; copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. All names, art, sounds and track design are original.
