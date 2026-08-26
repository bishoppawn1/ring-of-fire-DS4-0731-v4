# Ring of Fire

**Play it live: https://bishoppawn1.github.io/ring-of-fire-DS4-0731-v4/**

A fast, readable bullet hell game built around circular danger patterns, tight
movement, and escalating enemy waves. Small green player, dash-based survival,
health-based damage, floor progression, and a boss every 5 floors.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrow keys | Move |
| SPACE | Fire |
| SHIFT | Dash (brief i-frames) |
| P | Pause |
| ENTER | Start / Restart |

Graze bullets (pass close without touching) for +10 bonus score.

## Run locally

```bash
npm run serve
# open http://localhost:8000
```

Opening `index.html` directly from the filesystem will not work — the game
uses ES modules, which browsers block over `file://`.

## Tests

```bash
npm test            # 138 unit tests (node:test, seeded & reproducible)
npm run test:e2e    # 21 Playwright scenarios (boot, movement, boss, victory, ...)
```

Every run is deterministic for a given seed: all randomness flows through
branch streams derived from the seed (no `Math.random` anywhere in `src/`).

## Architecture

- `src/core/` — pure state transforms: RNG, state factory, player, bullets,
  enemies, boss, waves, patterns, particles, fixed-step update orchestrator
- `src/render/` — fixed-timestep loop + canvas renderer
- `src/shell/` — keyboard input + browser bootstrap (HUD, overlays, banner)
