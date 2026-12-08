# AGENTS.md — The Next Door

Read `docs/GAME_DESIGN.md` first. It is the single source of truth for game rules. If code and design disagree, change the design doc first, then the code.

## Project

2D line-art roguelite for mobile (portrait). Pick one of two doors per room, fight, upgrade, beat the boss after 10 rooms. Ships as web (itch.io) first, then Android APK.

The owner is a designer, not a programmer. Keep steps simple, never ask them to edit code by hand, and explain anything they must click in plain Turkish.

## Stack (decided)

- Phaser 3 + TypeScript + Vite
- Capacitor for the Android APK (built by GitHub Actions, no local Android Studio)
- Logical resolution 360x640 rendered at 2x, antialiased line art (`pixelArt` off)
- No other runtime dependencies without a strong reason

## Architecture rules

- Data-driven: enemies, upgrades, room types, weapons, bosses are plain data files in `src/data/`. Adding content must not require editing systems.
- Systems are separate modules in `src/systems/`: input, player, combat, enemies, rooms (generation + doors), upgrades, progression (run state), boss, ui, audio.
- Scenes in `src/scenes/` stay thin: they wire systems together.
- One `RunState` object holds everything about the current run (seed, room number, stats, upgrades). Systems read and change it through functions, not hidden globals.
- Room generation is deterministic from the run seed (`src/systems/rng.ts`).
- The player must never see the next room before committing to a door. The next room is built only after the transition covers the screen.
- Do not overengineer: no ECS framework, no plugin system, no premature abstractions.

## Folder layout

```
src/
  main.ts           game boot
  config.ts         constants (screen size, colors)
  scenes/           Boot, Menu, Run, Result
  systems/          one file per system
  data/             enemies.ts, upgrades.ts, rooms.ts, weapons.ts, bosses.ts
  ui/               HUD, cards, joystick, door mats, panels
public/assets/art/  sprite atlas cut from assets-src/ by scripts/extract-art.py (credit in CREDITS.md)
docs/               design docs
```

## Working rules

- Small commits, one purpose each. The owner approved pushing directly to `main`; never force-push. Make sure `npm run build` passes before every push.
- Keep the game playable after every milestone. Build milestone by milestone (see `docs/ROADMAP.md`), do not build everything at once.
- Art comes from the owner's drawings in `assets-src/`; add sprites by extending `scripts/extract-art.py` and regenerating the atlas. Other free assets (CC0) are fine; check the license and record it in `CREDITS.md`. Do not make placeholder art when an asset exists.
- Gameplay feel beats technical elegance: tune numbers in `src/data/`, not in logic.
- Mobile performance first: sprite sheets, object pooling for bullets and enemies, no per-frame allocations in hot loops.
- Never commit secrets, keystores or `node_modules`.

## Change log

Record notable changes in `docs/CHANGELOG.md` (newest first).
