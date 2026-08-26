# Ring of Fire — Reproducible Build Prompt

Use this single prompt to test another model with the same specs and user inputs that produced this project with opencode + GLM-5,2 on 2026-07-01.

---

## Project Spec (from PLAN.md)

`Ring of Fire` is a fast, readable bullet hell game built around circular danger patterns, tight movement, and escalating enemy waves. The first goal is a small but complete playable loop: move, shoot, dodge, take damage, restart, and eventually defeat a first boss.

### Recommended Stack

- Runtime: Browser
- Language: JavaScript

## Architecture Guide (from AGENT.md)

`Ring of Fire` is a browser-based JavaScript bullet hell game. The game is centered on a large circular arena, a small green player, tight movement, dash-based survival, health-based damage, floor progression, and enemy projectile patterns.

The goal is to architect this game from prototype to finished game without letting the code collapse into one giant scene file. Treat modularity as part of the product, not cleanup for later.

---

## How to run the test

Feed the model the Project Spec + Architecture Guide as the initial context. The expected deliverable is a modular browser-based JS bullet hell game with a seeded, reproducible automated test suite.
