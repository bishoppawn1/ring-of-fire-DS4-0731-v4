# Ring of Fire

**Play it live: https://bishoppawn1.github.io/ring-of-fire-DS4-0731-v4/**

A fast, readable bullet hell game built around circular danger patterns, tight
movement, and escalating enemy waves. Small green player, dash-based survival,
health-based damage, floor progression, and a boss every 5 floors.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrow keys | Move |
| SPACE | Fire (follows movement; auto-aims when idle) |
| SHIFT | Dash (brief i-frames + ring burst) |
| F | Focus (slow movement, always auto-aim) |
| X | Bomb (clears enemy bullets, limited charges) |
| P | Pause |
| M | Mute |
| ENTER | Start / Restart |

## Arsenal

- **Weapon levels** — the gun upgrades every floor: single, twin, 3-way,
  5-way spread (bullets change color per level).
- **NOVA** — graze bullets to charge the gold ring around the player; a full
  meter fires a 12-bullet 360° burst.
- **Dash burst** — every dash releases a ring of bullets.
- **Seeker** — pickups make your shots home toward enemies for 8 seconds.
- **Bombs** — start with 2, gain more from pickups and boss kills.

## Enemies & pickups

- **Diver** — fast kamikaze that steers at you and dies on contact.
- **Splitter** — splits into two minis when killed.
- **Sniper** — charges (pulsing ring) then fires a 3x-speed aimed shot.
- **Elites** — rare 3x-size/HP/value variants that always drop a pickup.
- **Pickups** — gems (+100), heal (+1 HP), shield (absorbs one hit),
  bomb charge, and seeker; magnetized toward you when close.
- **Combo** — kills chain a x1-x5 score multiplier; taking damage resets it.
- **Boss** — three phases plus an enraged final phase below 15% HP; drops a
  bomb charge and a gem on death.

## Meta

- **Seeds** — enter a seed on the menu to replay a deterministic run; the
  current seed is shown in the HUD.
- **High score** — your best run persists in localStorage.
- **Sound** — synthesized WebAudio effects (no assets), toggle with M.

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
