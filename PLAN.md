# Pipi Shot · Engineering Plan (4.0)

## Gameplay & Systems

1. **Ballistics & Weather Physics**: Support `0°–180°` launch angles with live `v` (`vₓ`, `vᵧ`) and `a` (`aₓ`, `aᵧ`) telemetry, dynamic gusting wind, and 11 weather modifiers (`wind`, `sandstorm`, `fog`, `cold`, `heat`, `rain`, `snow`, `storm`, `lowgrav`, `humid`) affecting drag, launch speed, upward thermals, hand sway/shivering, and stamina drain.
2. **Billiards Bank-Shot Obstacles**: Add swept two-sided segment collisions (`ceiling`, `backwall`, `cushion`) with damped reflections (capped at 4 bounces per drop), bounce markers on the preview arc, impact glow flashes, sparks, and crisp clack audio.
3. **40 Curated Stages + Shuffled Progression**: Provide 40 progressively harder stages (calm tutorial, then four tiers of ten) across 20 environments and 11 climates, with tightropes and moving obstacles, plus endless procedural stages beyond. Shuffle stage order per career seed within each tier (never two neighbours with the same room or climate), omit `/40` totals, and only show unlocked stages in the picker.
4. **Stickman Rig, Moods & Multilingual Speech**: Drive articulated IK limbs and capsule self-collision zones (`head`, `body`, `leg`). Add 5 random win moods, 5 random lose moods, weather-driven expressions, and one comic end-of-stage quote in **EN / ES** (defaulting to English); the stickman is otherwise silent.
5. **7 Randomized Toilet Skins**: Combine the rendered porcelain toilet with 6 cached procedural 640×640 skins calibrated to the exact ceramic collider, rotating randomly without back-to-back repeats when changing stages.
6. **Procedural Audio & Mobile Haptics**: Synthesize Web Audio effects (spray jet, splashes, billiard bounce, weather ambient bed, flush sweep, win/lose tunes) and `navigator.vibrate` haptics with a persisted toggle.
7. **Full EN / ES Localization**: Centralize all UI strings, rooms, weather descriptions, toilet names, skill-rating tiers, and character dialogue with instant live switching from the HUD pill and Pause modal.

8. **Revive, Dog & Drunk Modifiers**: one revive per run (3 drinks, streak kept, saved at once so a reload cannot refund it) with a 3-pass scrubbing phase; seeded guard-dog stages from stage 15 with a 15 s clock; seeded drunk-stickman stages from stage 7 (never combined with the dog); rim splash-back; fewer bowl jumps; slang chatter; room-themed obstacle materials.

## Verification

- `npm test` — Validates analytic projectile motion, weather/drag/gusts, swept ceramic/bumper reflections, telemetry, stamina/bottles, secondary runoff, IK limb invariants, EN/ES translations, seeded shuffling, hidden future stages, random moods, toilet rotation, and automated solving of all 40 campaign stages (each must also clear the highest goal its tier can roll) plus representative endless stages, and the campaign coverage/shuffle invariants.
- `npm run build` — Bundles `src/`, fonts, and embedded assets into the standalone `dist/index.html`.
- `npm start` + optional `node tests/browser.cjs` — Serves `dist/index.html` (default port `3000`, configurable via `PORT`) and verifies responsive desktop/mobile layouts, input, persistence, and offline loading when Playwright/Chromium is available.
