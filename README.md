# Pipi Shot

A physics-based stickman aiming game built with vanilla JavaScript and HTML5 Canvas, packaged into a single self-contained `dist/index.html` with embedded fonts, artwork, and synthesized Web Audio.

Defaults to **English**, with instant live switching between **EN / ES** (English, Spanish).

## Features

- **Mysterious Shuffled Stages**: 43 handcrafted stages in four tiers (tutorial, easy, medium, hard, expert) across 43 distinct rooms and 11 climates, with tightrope, moving-obstacle and bank-shot layouts, plus endless procedural stages beyond. New runs shuffle the 36 non-boss stages together and the boss rooms among the boss stages. Stages 1 and 2 are always gentle warm-ups (no moving parts, storm, dog, pest or drunk), and stages 4–7 are easy or medium. Retry, revive and reload keep the same room order. Existing runs keep their legacy shuffle until New Run.
- **Live Physics Telemetry**: Real-time velocity (`v` / `v₀`, `vₓ`, `vᵧ`) and acceleration (`a`, `aₓ`, `aᵧ`) readout in the HUD alongside launch vectors drawn directly on the canvas.
- **10 Environments & 5 Active Weather Effects**: Tropical Garden, Rainy Tokyo Night, Autumn Maple Dusk, Aquarium Hall, Sandstorm Desert, Misty Alpine Peak, Arctic Ice Chamber, Volcanic Sauna, Gale Rooftop, and Underground Pool Hall. Weather dynamically alters drag, launch speed, upward thermals, aim sway/shivering, stamina drain, and ambient visuals.
- **Billiards Bank-Shot Obstacles**: Ceilings, backwalls, and angled reflective cushions let players ricochet the stream around barriers like pool bank shots, complete with impact flash sparks, bounce path markers, and clack audio.
- **7 Randomized Toilets**: Classic Porcelain, 24K Golden Throne, Smart Bidet, Cyberpunk Neon, Ice Crystal, Rustic Oak, and Royal Jade — rotated randomly (never repeating back-to-back) on each stage transition while matching the exact ceramic collider.
- **Expressive Stickman & Localized Speech**: 5 random win moods, 5 random lose moods, weather-reactive animations (shivering, sweating, squinting, bracing), self-hit reactions (`head`, `body`, `leg`), and a single comic speech bubble at stage end (win/lose quote) in EN/ES.
- **Revive & Scrub**: lose a stage with 3+ drinks and, once per run, you can revive for 3 drinks: the stickman (sad face) runs to the bowl and scrubs it; tap **Scrub** three times (~1.1 s each), then the same stage restarts. Completed passes survive a reload. The streak and run score are kept.
- **Guard Dog stages**: from stage 4 onward in new runs, about one stage in seven brings a dog that runs out and barks. While it is out you cannot pee (a running stream is cut); it runs in and out at random, and a **15 s clock** is on. At least one appears per campaign. Never two in a row.
- **Boss stages**: stage 3 is always a boss, then stages 8, 14, 20, 26, 32 and 38, and about every sixth stage in endless. They play in offices and other indoor workplaces (Factory Floor, Clock Workshop, Cold Storage, Turbine Hall) with a 15-second clock. Fire while the boss looks away; later bosses look longer and more often.
- **Drunk stickman**: from stage 3 on in a new campaign, about a third of stages (never together with the dog or boss) have a tipsy-to-hammered stickman (stars circle his head, body reels) and the outlet, stream and preview arc sway together around the selected angle.
- **Splash-back**: a drop that lands on the inner lip of the bowl rim sometimes falls in (chance rises near the lip, capped at 8% of the tank). The bowl and crosswind now jump at most twice per stage (3rd and 6th burst).
- **Chatty stickman**: British/Australian/American slang remarks on hard stages, drunk or dog stages, low water, lucky splash-back, scrubbing, and cheeky jibes when you aim hopelessly or hit him (once each per stage, at least 6 s apart; EN/ES).
- **Room materials**: obstacles are drawn in the surface of their room (steel, ice, planks, basalt, moss, sandstone, neon, circus boards, tile); each campaign room appears once.
- **Audio & Mobile Haptics**: Synthesized Web Audio for spray, surface splashes, billiards bounces, weather ambience, flush chimes, and win/lose fanfares, plus `navigator.vibrate` haptic patterns with a toggle in the Pause menu.
- **Earthquake and lid stages**: on some stages the room shakes in bursts (rumble first), pushing the stream sideways, or the toilet lid shuts by itself for a few seconds (it wobbles first). Both follow a fixed schedule that the aim guide also uses, and neither raises the goal. The Haunted Restroom has a pale eye that now and then looks out of the bowl.
- **Real units**: the HUD shows the stream's exit speed (v₀), the wind and, on low-gravity stages, g. The scale is a 1.75 m stickman (0.875 m per world unit) with calm gravity at exactly 9.81 m/s², so one game second lasts 0.935 s. Exit speeds run from about 3.9 to 10.7 m/s on a full bladder, well above a real person's 1–3 m/s.

## How to Play

- **Aim**: Drag vertically on the canvas for angle (`0°–180°`) and horizontally for power (`10%–100%`), or use the sliders / arrow keys. Only the initial arc is hinted; wind, drag, and weather curve the rest.
- **Fire**: Hold the Fire button or `Space` to shoot, release to stop. Adjust angle and power mid-stream.
- **Water & Bottles**: The yellow bar tracks a 200-unit tank. Press B or tap the bottle row to use the highlighted bottle. Excellent clears can award your own drink, orange juice or lavender tea, or aim support. Orange juice adds more water and lavender tea trades some water for steadier aim in changing weather. A run starts with three bottles and carries up to five.
- **Scoring**: Wait for the last drop to settle. Hit the 1-star goal percentage to advance. Pause (`Esc` / `P`) to view 2- and 3-star targets, active weather effects, toilet skin, vibration toggle, and language selector.
- **Shortcuts**: `Esc` / `P` pause, `R` retry stage (once per stage, resets streak), `B` drink bottle, `M` toggle sound, `Space` fire.
- **Language**: Use the **`EN | ES`** pill in the top-right corner (or inside Pause) to switch languages immediately. Selection, stars, career seed, sound, and haptics persist in `localStorage`.

## Development

Requires Node.js 22+ and npm.

```sh
npm ci
npm test
npm run build
npm start
```

Open `http://localhost:3000` (override with `PORT=3001 npm start`). `server.js` serves the self-contained `dist/index.html` with `Cache-Control: no-store`. Rebuild with `npm run build` after editing files under `src/`.

To run the optional browser test suite with Playwright and Chromium:

```sh
npm install --no-save playwright
CHROME_BIN=/path/to/chromium node tests/browser.cjs
```

Available suites: `layout`, `touch`, `desktop`, `offline`, and `savedLevels`.

## Architecture

- `src/physics.js` — 2D ballistic model (`g = 9.81 m/s²`, `1/120 s` fixed step), weather physics (`drag`, `speedScale`, `sway`, `thermal`, `staminaRate`), gusting wind, swept ceramic/wall/bumper collisions, billiards reflections, `predict()`, and `telemetry()`.
- `src/levels.js` — 43 curated stages, endless generator that re-rolls proven layouts into new rooms and climates, seeded full-campaign shuffling plus legacy save compatibility, level data reference, and monotonic preview/goal scaling.
- `src/game.js` — Stage state, 200-unit water tank, stamina/bottle mechanics, bounce tracking, random win/lose moods, and the end-of-stage quote.
- `src/liquid.js` — Secondary splash runoff, ceramic adhesion, coalescence, floor bounces, rolling, and puddles (never double-counted for scoring).
- `src/rig.js` — 2D inverse-kinematics stickman pose, recoil spring, weather shiver/sway, and capsule self-collision zones.
- `src/runner.js` — Layered stickman renderer with 5 win moods, 5 lose moods, weather expressions, and self-hit reactions.
- `src/character.js` — Win/lose mood pools and localized speech lines (`en`, `es`).
- `src/toilets.js` — Classic porcelain sprite plus 6 cached procedural 640×640 toilet skins calibrated to the physics collider.
- `src/room.js` — 4 photographic rooms, 6 procedural architectural rooms, climate overlays (sand, snow, rain, storm lightning, haze, low-gravity dust) and the room dispatcher.
- `src/rooms2.js` — 10 more painted backdrops (Circus Big Top, Rooftop at Night, Subway Station, Spaceship Lab, Ice Cave, Jungle Temple, Ship Deck in a Storm, Neon Arcade, Factory Floor, Moon Base), each painted once with a mirrored floor reflection.
- `src/rooms3.js`, `src/hazards.js`, `src/hazardart.js` — the Bamboo Stilt House, Japanese House and Haunted Restroom; quake, lid and ghost schedules (pure functions of time) and their drawing.
- `src/units.js`, `src/taunt.js` — the unit system behind the HUD numbers; when to mock the aim.
- `src/stage.js` — DPR-aware canvas composition, floor reflections, dynamic zoom fitting, speech bubble renderer, and frame orchestration.
- `src/water.js` — Velocity-based stream ribbon rendering, guide dots, bounce markers, launch velocity/acceleration vectors, ripples, and splashes.
- `src/boss.js` / `src/bossart.js` — boss glance schedule per variant and level, and the three boss outfits.
- `src/dog.js` / `src/dogart.js` — guard-dog schedule (pure function of time), which stages get a dog or a drunk stickman, and the dog drawing.
- `src/audio.js` — Procedural Web Audio engine (jet, splashes, bounce clack, weather bed, flush sweep, fanfares) and `navigator.vibrate` haptics.
- `src/i18n.js` — Centralized `en` and `es` translations for UI, rooms, weather, toilets, and skill-rating tiers.
- `src/dialogs.js` — Pause, unlocked-only Stage Picker, local Leaderboard, and Results modals.
- `src/ranking.js` — Point calculation, character evolutions, skill rating (the only Bronze-to-Legend ladder), career persistence, and legacy save migration.
- `src/main.js`, `src/icons.js`, `src/index.html`, `src/ui.css` — Input handling, HUD, responsive layout, and live language switching.
- `tests/` — Unit tests (`physics.test.js`, `mechanics.test.js`, `motion.test.js`) and Playwright browser checks (`browser.cjs`).

## Assets

- Bathroom backgrounds (`art/bath.webp`, `art/portrait.webp`, `art/rooms.webp`) are bundled directly into `dist/index.html`.
- `art/porcelain.png` was rendered from Blender 4.3 (`tools/porcelain.py`). Rebuild with `blender -b -t 2 -P tools/porcelain.py` followed by `npm run build`.
- Embedded `Be Vietnam Pro` webfonts (via Fontsource) support English and Spanish (latin subset); the font license is appended to the HTML build comment.


## World leaderboard (Cloudflare Pages + D1)

The game works offline; the world rank needs a tiny API in the same Pages project (`functions/api/[[path]].js`, logic in `worker/index.js`). One-time setup for https://pipishot.pages.dev:

1. `npx wrangler login`
2. `npx wrangler d1 create pipishot` and copy `wrangler.example.jsonc` to `wrangler.jsonc` and paste the `database_id`.
3. `npx wrangler d1 execute pipishot --remote --file worker/schema.sql`
4. `npm run build` then `npx wrangler pages deploy dist --project-name pipishot` (the `functions/` folder is picked up automatically).
   If the project is connected to Git instead, set build command `npm run build`, output `dist`, and bind D1 as `DB` in Pages > Settings > Bindings.

Players can save an optional nickname on their device and view the global Top 5 without posting.
The world ranking uses the last score the player explicitly agreed to post. A local best and a
dated copy of the last confirmed ranking are kept separately. The browser profile and each app
installation have separate player IDs and share the board rather than an account.
Scores are reported by the client and the board is intended for casual play.

Use the default build for same-origin Cloudflare Pages. If packaging the HTML in a native shell,
build with `PIPI_API=https://pipishot.pages.dev npm run build` so the shell uses the same HTTPS API.
This repository ships the web bundle and Pages Function. Native runtime testing belongs to the shell project.


## Google Sign-In for web

Account sign-in defaults to off. Enable it for an isolated Pages preview first.

1. Create a Google Identity Services **Web application** OAuth client for Pipi Shot. Add the exact HTTPS preview origin to Authorized JavaScript origins. Add the production origin only for a separately approved rollout. The popup flow uses a public client ID and needs no client secret. See [Google setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) for FedCM and popup headers.
2. Bind a dedicated preview D1 database as `DB`. For a fresh database, apply `worker/schema.sql` first. Then apply `worker/migrations/0001_accounts.sql`. Keep the existing `players` rows when upgrading.
3. Set runtime variables `AUTH_REQUIRED=true`, `APP_ORIGIN=https://your-stable-preview-host` (no trailing slash), and `GOOGLE_CLIENT_ID`. Set `AUTH_REQUIRED=true` for the static build as well. Leave `PIPI_API` unset for same-origin cookies. Stable preview hosts need to match the request origin and the Google allowlist.

For local D1, configure a local Wrangler file based on `wrangler.example.jsonc`, then run:

```sh
npx wrangler d1 execute pipishot --local --file worker/schema.sql
npx wrangler d1 execute pipishot --local --file worker/migrations/0001_accounts.sql
AUTH_REQUIRED=true npm run build
npx wrangler pages dev dist --binding AUTH_REQUIRED=true --binding APP_ORIGIN=https://localhost:8788 --binding GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID --local-protocol=https
```

The browser fixture uses synthetic Google and API responses. Run `AUTH_REQUIRED=true npm run build`, `PORT=3104 npm start`, then `CHROME_BIN=/path/to/chromium node tests/auth-browser.cjs`. For normal gameplay regression tests, rebuild with `npm run build` to restore the default gate-off bundle. `npm test` includes signed synthetic tokens and SQLite fixtures.

Account scores share the leaderboard with legacy rows. Legacy rows stay separate from account ownership. Only completed sessions of play associated with the current account can be offered for posting. An unfinished run from another account stays playable locally and needs a New Run to qualify for posting. Career, settings and inventory stay on the device. Authenticated score posting remains opt-in, and scores remain client-reported.

For a rollback, switch off the runtime and build flags together and rebuild. This restores legacy score behavior and hides account score rows while the gate is off. Keep the additive tables. Verify the actual Google prompt, cookie behavior, account deletion and D1 migration in the isolated preview before enabling authentication for players.
