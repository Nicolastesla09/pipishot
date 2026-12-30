# PipiShot

A physics-based stickman aiming game built with vanilla JavaScript and HTML5 Canvas, packaged into `dist/index.html` with embedded fonts, artwork, and synthesized Web Audio. Twelve rooms, eleven men's rooms and the two layers of each of twelve arcade fixtures are pictures in `dist/scenes/`, fetched only when a stage needs them; without them (offline, or the page saved on its own) painted stand-ins are used.

Players can switch between six languages during play — English, Spanish, Chinese, Japanese, Brazilian Portuguese and Indonesian. The first visit follows the browser's language and falls back to English.

## Install

The game installs to a phone's home screen and then opens without a network.

- **Android (Chrome)**: open the site, then menu → **Install app** (or **Add to Home screen**).
- **iPhone and iPad (Safari)**: **Share** → **Add to Home Screen**.

The page is taken from the network first and from the last copy when there is none. Pictures are kept as stages use them; the installed game also fetches the rest ahead, unless the browser is saving data. The world rank and the other server features still need a connection. To try the service worker on localhost, open `http://localhost:3000/#sw` (`src/sw.js`, `src/install.js`; icons come from `node tools/icons.cjs`, the manifest's screenshots from `node tools/screenshots.cjs`). `node tests/install-browser.cjs` checks all of it after a build. `OUT_DIR=path npm run build` builds elsewhere, and `DIST=path npm start` serves that.

## Features

- **Lobby**. Play Now or Continue opens the campaign. 1 VS 1 offers simultaneous split controls, alternating turns or a private online room. Streamer keeps the player's name private on-screen and reserves space for a camera. It never starts a broadcast. Invitations bypass the lobby. Regenerate the two baked illustrations with `CHROME_BIN=/path/to/chromium node tools/lobby-art.cjs`.
- **Party**. Create a private link for up to 16 people including the host. Each browser gets three starts in 24 hours. The server draws a stage from the first six campaign positions, fixes its seed and rules, and replays each input log to compute the score. Best turn wins, ties share a rank. A failed turn shows the hit percentage. Refresh to see new entries. Party results stay separate from campaign progress and world ranking. Guest seats are browser-local, so a new browser can claim another seat. Anyone with the link can view the board and nicknames.
- **Practice**. The second shot starts short. Raise power to 68% against the wind. The practice boss turns early, with a release cue on the fire button. Campaign boss timing is unchanged.
- **Campaign dares**. New stage links append `-p`, the starting character tier (1–6), support count (0–5) and up to five drink letters (`c`, `x`, `z`), then `-q`, seat slot and base-36 turn seed. The recipient plays with the same starting supplies and stage clock, including untimed stages. A return link compares hit percentages. These are display-only, separate from verified ghosts, Party scoring and the world ranking. Existing links keep their original trial rules.
- **Party availability**. The lobby shows Party after the API confirms storage is available. Otherwise Online Duel remains accessible. The Node development server uses in-memory SQLite for parties and rooms (Node 24). Restarting it clears both. Cloudflare uses D1. Pending submissions and seat secrets stay in browser storage so a reload can retry without charging another start.

- **Adaptive view**. Fit keeps the playing area centered up to 16:9 and extends the scenery on wider displays. Warning chips can change without rescaling the stage. On slower devices, the renderer reduces decorative effects and the live canvas resolution. Simulation steps, controls, landing predictions and clip export keep their original rules.

- **Launch screen**. The embedded PipiShot logo and “by LSN” credit appear once on launch. Tap or press a key to skip. The local simulation waits for dismissal.
- **67-stage campaign**. Order 11 interleaves three moving cabins with the 64 stages from order 10. Retry, revive and reload keep that route. Saves and links for orders 1–10 keep their previous rules. Choose **New Run** to switch.
  - Stages 5, 11, 18, 24 and 30 rotate through a cactus desert, earthquake ruins, a snowy summit, a rainy roof and a waterfall. On wet ground, the front foot slides and the stickman leans back as traction drops. Release the fire button or lower the angle to recover. Reduced motion keeps the same traction rules.
  - Heatwave drains 1% of the tank per second of active game time, even before the first shot. Steam marks the loss. This is an arcade rule. Body heat does not evaporate urine inside the bladder. Ambient rain, including Storm Cargo Port under the wind label, makes sustained high-angle shots slippery.
  - Snowmen signal a crosswind that changes drag. In space a fictional tractor beam lifts drops within its footprint. Both use a 0.9 s warning and a 1.15 s pulse every 6.5 s. The free-floating challenge and life-size stages have no tractor beam. Life-size stages use the same 30% wind scale for snow gusts as for other indoor gusts.
  - Stage 15 is a train. Braking carries a shot forward, then acceleration shortens it. Stage 34 drops a lift for 0.8 s before a safety brake slows it for 1.6 s. Stage 59 takes place in a rotating station. The deck at a 50 m radius spins at 0.4 rad/s. Centrifugal and Coriolis forces replace Earth gravity in the station frame. Each cabin uses the same clock and forces for aim, play and replay.
  - Stage 37 brings volcanic ash. Pause as the ash arrives to avoid coughing mid-shot. At stage 43, high pressure and drag shorten the underwater stream and halve its flow. The other late landscapes add an aftershock, a swaying cliff crossing and a moving portal in low gravity.
  - The eleven challenges appear once each, shuffled by difficulty. Stages 12–27 introduce the stagger, the urge to fire, the fan and the bell. Stages 32–47 add a slippery floor, the flush button, the shower sensor and Toilet Revenge. Stages 52–63 test falling luggage, double bank shots and zero gravity.
- **Endless** begins at stage 68. Every seven stages include one landscape and one adaptive challenge, starting at stages 70 and 74 respectively. The landscapes cycle through all thirteen settings and each challenge deck includes all eleven rules.
  - **Adaptive order** applies to versions 9–11. A Physarum-inspired director watches for repeated two- or three-star clears in Endless. It tracks low angles, held shots, timing, unaided accuracy and bank shots. For example, a player who consistently holds the fire button may encounter Toilet Revenge or Motion Sensor sooner.
  - The director considers only the next three unused challenges. It moves one forward when the corresponding weight exceeds 0.5. Each attempt fades the weights by 20%. Strong clears add 0.25 to the styles used, while weaker results subtract 0.25. The director leaves the layout, physics, goals and inventory alone.
  - The weights, deck position and current choice stay in the local save. **New Run** clears them. Shared Endless challenges include the selected card and can include the result. The weights stay private. For example, `/?play=s-9-1o-41-r2` opens stage 61 for seed 145 with the third card of its original deck. The suffix ranges from `-r0` to `-ra`.
- **Reality Check stages**: one original stage in every five (never stages 1–6; men's-room stages have their own life-size restroom) is played life size: a 1.75 m stickman, a 0.40 m rim, a 0.36 m bowl opening with a marked area that counts, and a toilet 0.7–2.4 m away. The UTC date picks the stages, so everybody playing that day gets the same ones; a saved run keeps the date it started with. They score ×1.75, have their own title (5, 15 and 30 cleared), and slow down on a near miss at the rim.
  - Stream model (`src/bio.js`): driving pressure = bladder (5–52 cmH₂O, falling as it empties) + strain (Power, 0–70 cmH₂O), clamped to 8–150; drink and physique change the pressure only. Exit speed `v = 0.85·√(2ΔP/ρ)`, never above 5 m/s; flow `Q = v·8 mm²`; the usual starting volume is 400 mL. The 15-second boss round starts with 170 mL and uses the same flow model. These are simplified game parameters. Scores measure play and cannot assess a person’s health.
  - Layouts are generated by `node tools/tune-reality.mjs` so the angle × Power window that hits stays within 30% of the arcade stages at the same position.
- **10 Environments & 5 Active Weather Effects**: Tropical Garden, Rainy Tokyo Night, Autumn Maple Dusk, Aquarium Hall, Sandstorm Desert, Misty Alpine Peak, Arctic Ice Chamber, Volcanic Sauna, Gale Rooftop, and Underground Pool Hall. Weather dynamically alters drag, launch speed, upward thermals, aim sway/shivering, stamina drain, and ambient visuals.
- **Billiards Bank-Shot Obstacles**: Ceilings, backwalls, and angled reflective cushions let players ricochet the stream around barriers like pool bank shots, complete with impact flash sparks, bounce path markers, and clack audio.
- **Old places** (runs begun on the current stage order): five to nine stages of a campaign are in one of fourteen places of earlier times (Dinosaur Swamp, Mammoth Hunters' Camp, Painted Cave, Mud-Brick River House, Bronze Age Brick Town, Ancient Public Baths, Viking Village, Medieval Castle, Edo Townhouse, Old Lagoon Village, Old Chinese Courtyard, Jungle Stone City, Baroque Palace, Gaslit Street). Their toilets, basins, boards, ropes and props are of their time; nothing modern is dealt there.
- **Office places and the snake boss** (introduced with order version 6): six of a campaign's fourteen men's-room stages are instead one of ten places of an ordinary office (rooms 69–78), where colleagues whisper about you behind your back, according to how you are doing; two or three times a stage you overhear them and your aim suffers. The snake boss, a senior manager with a cobra's head, looks in on one of those stages and drops by the men's room once or twice. For trying them on localhost: `#room=70`, `#snake`, `#visit=15`.
- **7 Randomized Toilets**: Classic Porcelain, 24K Golden Throne, Smart Bidet, Cyberpunk Neon, Ice Crystal, Rustic Oak, and Royal Jade — rotated randomly (never repeating back-to-back) on each stage transition while matching the exact ceramic collider.
- **Expressive Stickman & Localized Speech**: 5 random win moods, 5 random lose moods, weather-reactive animations (shivering, sweating, squinting, bracing), self-hit reactions (`head`, `body`, `leg`), and a single comic speech bubble at stage end (win/lose quote) in EN/ES.
- **Revive & Scrub**: lose a stage with 3+ drinks and, once per run, you can revive for 3 drinks: the stickman (sad face) runs to the bowl and scrubs it; tap **Scrub** three times (~1.1 s each), then the same stage restarts. Completed passes survive a reload. The streak and run score are kept.
- **Guard Dog stages**: from stage 4 onward in new runs, about one stage in seven brings a dog that runs out and barks. While it is out you cannot pee (a running stream is cut); it runs in and out at random, and a **15 s clock** is on. At least one appears per campaign. Never two in a row.
- **Boss stages**: stage 3 is always a boss, then stages 8, 14, 20, 26, 32 and 38, plus extra men's-room visits at stages 5, 11, 17, 23, 29, 35 and 41 (an office, a later urinal, the hole of the boss just met), and about every third stage in endless (gaps of 2 to 4). They play in offices and other indoor workplaces (Factory Floor, Clock Workshop, Cold Storage, Turbine Hall). Every boss stage is played life size in the office men's room, with a 15-second clock for the adjacent urinal and the x1.75 score multiplier. Walk-in visits and group conversations keep their own clocks. In urinal rounds, the boss, short, stocky, bald and with both hands always in his trouser pockets, takes the urinal behind your back and keeps turning round to ask about work. Fire while he looks away; later bosses look longer and more often. Only what goes down the drain hole counts, nerves shake your aim (in runs on the current stage order they also flutter the stream, in waves, from the moment somebody frightening comes in until a few seconds after he has gone), and each of the seven bosses has a different urinal with a smaller hole (10 cm down to 6 cm).
- **Who is in the men's room** (runs begun on the current stage order): besides the boss, colleagues and the others, the Sleep Leader takes the urinal and dozes until he turns round to ask about the deadline, and unnerves nobody much. The Kind Manager and the Senior Colleague come to help: they never block you. The Kind Manager's words leave you standing tall, with half the aim sway and less wind for the rest of the stage; the Senior Colleague hands you a free aim support. The Ideas Man blocks like any visitor, and the curly-haired man has a slogan of his own.
- **What it takes to pass**: when a stage begins a short notice says the percentage needed (down the drain hole on men's-room stages), the goal in the top bar pulses, and a small tag over the toilet shows progress toward it. A second notice comes at half a tank if the player is behind.
- **Drunk stickman**: from stage 3 on in a new campaign, about a third of stages (never together with the dog or boss) have a tipsy-to-hammered stickman (stars circle his head, body reels) and the outlet, stream and preview arc sway together around the selected angle.
- **Splash-back**: a drop that lands on the inner lip of the bowl rim sometimes falls in (chance rises near the lip, capped at 8% of the tank). The bowl and crosswind now jump at most twice per stage (3rd and 6th burst).
- **Chatty stickman**: British/Australian/American slang remarks on hard stages, drunk or dog stages, low water, lucky splash-back, scrubbing, and cheeky jibes when you aim hopelessly or hit him (once each per stage, at least 6 s apart; EN/ES).
- **Room materials**: obstacles are drawn in the surface of their room (steel, ice, planks, basalt, moss, sandstone, neon, circus boards, tile). Challenge stages can revisit these rooms.
- **Audio & Mobile Haptics**: Synthesized Web Audio for spray, surface splashes, billiards bounces, weather ambience, flush chimes, and win/lose fanfares, plus `navigator.vibrate` haptic patterns with a toggle in the Pause menu.
- **Earthquake and lid stages**: on some stages the room shakes in bursts (rumble first), pushing the stream sideways, or the toilet lid shuts by itself for a few seconds (it wobbles first). Both follow a fixed schedule that the aim guide also uses, and neither raises the goal. The Haunted Restroom has a pale eye that now and then looks out of the bowl; he shakes with fright there, which throws the stream off, far more while it is looking (runs begun on an older stage order keep a steady stream).
- **Units**: the HUD shows the wind, on low-gravity stages g, and on Reality Check stages only the stream's exit speed, one colour-coded `v` chip while it flows (blue below 1.5 m/s, green to 3, amber to 4, red above). Arcade stages are not to scale, so they show no speed.

## 3 AM Silent Mode

Go without waking the house: open `/?mode=3am`, or use the **3 AM** button in the pause menu (and on the sign-in title screen). One fixed room, 30 s, no login and no Starter. Land 58% in the bowl; the glowing porcelain is quiet, water and floor are loud. The hall light comes on at 80 noise and the family at 100. Hold on the play field to fire and drag to aim; the sliders, Fire button and `Space` also work. No bottles or aim supports. It never writes to the campaign, score or rank.

## Other modes

Open **Modes** in the pause menu to play outside the campaign. These turns leave your campaign progress, score and rank intact. A link such as `/?play=s-8-9-41` opens a shared campaign stage directly. Old Special and Gauntlet links (`t-*` and `t-run-N`) still open individual challenges.

- **Daily puzzle** (`/?mode=daily`): one room a day, the same for everybody, changing at 00:00 UTC. Three goes count, the rest is practice. Best score and streak stay in this browser.
- **Open bar** (`t-free-1` to `t-free-3`): no clock and no score, ten drinks with ten side effects, at most two at work.
- **Crossing Streams**: two players on one keyboard (WASD and Space against the arrows and Enter) or on the two halves of a touch screen. Three rounds. Streams that meet knock each other away. Replay shows the last three seconds of action with a slow-motion clash when motion is enabled. Replaying never changes the score. The lobby previews the game on the 1 VS 1 tile.
- **Pass the phone**: two people take turns on the same challenge. The second can play against the ghost of the first.
- **Private room**: two devices play the same challenge at the same moment, invited by link or six-character code. It needs the API and the table of `0003_rooms.sql`. See [Private rooms](#private-rooms).
- **Challenge maker**: pick room, weather, obstacle, twist, distance, goal and time. The link is only made from a turn that clears the stage, and whoever opens it plays at once. The recipe is in the code (`c-1…`, see `src/custom.js`), and nothing outside its lists is accepted.
- **Streamer Mode**: hides the lesser controls, the player's own name and room codes, and keeps a corner free for a webcam (left, right or none). Crossing Streams keeps its own full screen without that corner. `V` plays the last turn again at any time, in or out of this mode.

## Replay, clip and ghost challenge

- **Instant replay**: when a turn had a moment worth seeing (a clean clear, a near miss, a boss who turned round, the house waking up), the result card offers **Replay**: about five seconds with a slow-motion middle. It is played again from the inputs, not filmed, so it shows exactly what happened. It never starts by itself, and with reduced motion on it stays at normal speed.
- **Save clip**: the whole turn, from its first step to the result, as a 720 x 1280 video with sound (on horror stages with the soundtrack and the ghost), MP4 where the browser can record it and WebM elsewhere. Aiming with nothing going on runs three times as fast, the moment stays in slow motion, and a clip is at most about a minute: of a longer turn the end is kept. It is recorded as it plays, so it takes as long as it lasts; a bar shows how far it is. **Stop recording**, or leaving the game, keeps what was filmed if that is at least a second. A browser that cannot record saves a picture of the moment instead. Nothing is uploaded.
- The saved file is put right before it is handed on (`src/remux.js`): a recorder's MP4 is rewritten as an ordinary one and a WebM gets its duration, so that galleries show the true length.
- **Ghost challenge** (3 AM, the daily puzzle, special stages and built challenges): **Challenge** on the result card makes a link to that turn. Whoever opens it plays the same room and tank against a pale ghost stream. Outside 3 AM the higher score wins. In 3 AM there is a mark on the noise bar too: a win beats a loss; then the lower peak noise, more ninja points and the shorter time decide. If both lose, more in the bowl wins. The link holds only the inputs: no name, account or claimed result, and the receiver's own game works out how the night ended. Links kept on the server last 30 days; if the server does not answer, a longer link that carries the whole night is made instead.

## How to Play

- **Aim**: Drag vertically on the canvas for angle (`0°–180°`) and horizontally for power (`10%–100%`), or use the sliders / arrow keys. Only the initial arc is hinted; wind, drag, and weather curve the rest.
- **Fire**: Hold the Fire button or `Space` to shoot, release to stop. Adjust angle and power mid-stream.
- **Water & Bottles**: The yellow bar tracks a 200-unit tank. Press B or tap the bottle row to use the highlighted bottle. Excellent clears can award your own drink, orange juice or lavender tea, or aim support. Orange juice adds more water and lavender tea trades some water for steadier aim in changing weather. A run starts with three bottles and carries up to five.
- **Scoring**: Wait for the last drop to settle. Hit the 1-star goal percentage to advance. The pause button (`P`) stops the game on a small card; the menu (`Esc`) shows 2- and 3-star targets, active weather effects, toilet skin, vibration toggle, and language selector.
- **Zoom**: Roll the mouse wheel over the scene, pinch on touch screens, or use the zoom pill or `+` / `-` / `0` (60–150%).
- **Shortcuts**: `P` pause, `Esc` menu, `R` retry stage (once per stage, resets streak), `B` drink bottle, `M` toggle sound, `V` replay the last turn, `Space` fire.
- **Language**: Use the language pill in the top-right corner on wide screens (on phones: inside the menu or on the title screen) to switch languages immediately. Selection, stars, career seed, sound, and haptics persist in `localStorage`.

## Development

Requires Node.js 22+ and npm.

```sh
npm ci
npm test
npm run build
npm start
```

Open `http://localhost:3000` (override with `PORT=3001 npm start`). `server.js` serves `dist/index.html` with `Cache-Control: no-store`, and the pictures in `dist/scenes/`. Rebuild with `npm run build` after editing files under `src/`.

For lobby tests, build normally and run `CHROME_BIN=/path/to/chromium node --test tests/title-browser.cjs tests/party-browser.cjs`. The title suite builds the account-enabled variant in its own output directory.

To run the optional gameplay suites that expect a direct campaign start, build with `DIRECT_PLAY=true npm run build`. Use `?lobby` to open the lobby in that build. Rebuild normally before deploying.

```sh
npm install --no-save playwright
CHROME_BIN=/path/to/chromium node tests/browser.cjs
```

Available suites: `layout`, `touch`, `desktop`, `offline`, and `savedLevels`.

3 AM has its own suite (rules are in `tests/silent.test.js`, part of `npm test`):

```sh
DIRECT_PLAY=true npm run build && npm start
CHROME_BIN=/path/to/chromium node tests/silent-browser.cjs
# title screen: AUTH_REQUIRED=true npm run build, then add the argument `auth`
```

Replay with clips, and the ghost challenge, have theirs. The second runs the real API code on an in-memory SQLite database, so run it from the repository root:

```sh
CHROME_BIN=/path/to/chromium node tests/replay-browser.cjs     # scenes, clip, whole, fallback, sizes
CHROME_BIN=/path/to/chromium node tests/challenge-browser.cjs  # duel, trouble, sizes
```

The newer modes each have a suite that starts its own server and runs the real API code in memory, so it needs a build but no `npm start`. Screenshots go to `output/playwright/`:

```sh
npm run build
node --test tests/camera-browser.cjs tests/office-browser.cjs tests/inertia-browser.cjs
node tests/fit-perf.cjs                # frame timings during a sustained shot, three viewport sizes
SOAK_SECONDS=1800 node tests/fit-perf.cjs  # active rendering, heap and DOM samples on the ice stage
node --test tests/daily-browser.cjs      # also: specials, bar, lang, duel, pass, room, custom
```

`room` uses two separate browser profiles and cuts the connection of one in the middle of a round. `CHROME_BIN` is optional in all suites; without it Playwright's own Chromium is used.

## Architecture

- `src/physics.js` — 2D ballistic model (`g = 9.81 m/s²`, `1/120 s` fixed step), weather physics (`drag`, `speedScale`, `sway`, `thermal`, `staminaRate`), gusting wind, swept ceramic/wall/bumper collisions, billiards reflections, `predict()`, and `telemetry()`.
- `src/levels.js` — versioned campaign routing, 43 original stages, 11 challenges, 13 landscapes, endless generator that re-rolls proven layouts into new rooms and climates, seeded full-campaign shuffling plus legacy save compatibility, level data reference, and monotonic preview/goal scaling.
- `src/director.js` — local Endless selection and save recovery. `src/special-levels.js` builds the shared layouts and `src/stage-codes.js` validates their links in the browser and Worker.
- `src/places.js`, `src/scenes.js` — which room and mood each stage of a new career is dealt, and the pictures loaded on demand.
- `src/game.js` — Stage state, 200-unit water tank, stamina/bottle mechanics, bounce tracking, random win/lose moods, and the end-of-stage quote.
- `src/silent.js`, `src/silentart.js` — the rules of 3 AM and its drawing.
- `src/moments.js`, `src/replay.js` — which moment of a turn is worth showing, and playing a turn's tape (its inputs by simulation step) into a new `Game`.
- `src/clip.js` — shows a replay in its dialog and films it at 9:16.
- `src/dare.js`, `src/nights.js`, `src/challenge.js` — the challenge format (shared with the Worker), who won, and making and opening links.
- `worker/challenge.js` — keeps challenges for 30 days.
- `src/trial.js`, `src/custom.js` — every turn outside the campaign from its code alone: daily puzzles, shared stages, legacy challenges, open bar and built challenges. Raise `TRIAL.version` when a change makes the same inputs end differently.
- `src/specials.js`, `src/bar.js`, `src/trialart.js` — the rules of the special stages and drinks, and their drawing. `src/daily.js`, `src/progress.js` — what the browser remembers of them.
- `src/duel.js`, `src/duelart.js`, `src/duelplay.js` — Crossing Streams: a mirror-symmetric engine, its drawing, its screen and keys.
- `src/pass.js`, `src/duocards.js` — Pass the phone. `src/online.js`, `src/roomcards.js`, `worker/room.js` — private rooms.
- `src/modes.js`, `src/maker.js`, `src/streamer.js` — the Modes menu, the challenge maker and Streamer Mode.
- `src/lang/`, `src/lines-*.js`, `src/duo-i18n.js`, `src/trial-i18n.js` — texts by language.
- `src/liquid.js` — Secondary splash runoff, ceramic adhesion, coalescence, floor bounces, rolling, and puddles (never double-counted for scoring).
- `src/rig.js` — 2D inverse-kinematics stickman pose, recoil spring, weather shiver/sway, and capsule self-collision zones.
- `src/runner.js` — Layered stickman renderer with 5 win moods, 5 lose moods, weather expressions, and self-hit reactions.
- `src/character.js` — Win/lose mood pools and localized speech lines (`en`, `es`).
- `src/toilets.js` — Classic porcelain sprite plus 6 cached procedural 640×640 toilet skins calibrated to the physics collider.
- `src/room.js` — 4 photographic rooms, 6 procedural architectural rooms, climate overlays (sand, snow, rain, storm lightning, haze, low-gravity dust) and the room dispatcher.
- `src/rooms2.js` — 10 more painted backdrops (Circus Big Top, Rooftop at Night, Subway Station, Spaceship Lab, Ice Cave, Jungle Temple, Ship Deck in a Storm, Neon Arcade, Factory Floor, Moon Base), each painted once with a mirrored floor reflection.
- `src/haunt.js`, `src/ghost.js`, `src/scares.js`, `src/scare-lines.js` — the horror stages. Each is dealt two or three acts (the woman, one on the ceiling, a doll, a tall man, hands on the rim, a rocking chair, shop dummies, a door, his shadow, eyes, the other side, words from the dark), with small omens between: none comes again before all have been met (kept in the player's data), at most one ends in a jump, near an act he says nothing and nothing comic is drawn, a shadow that has walked off stays away, and the cast is on the turn's tape, so a replay shows the same. Looks and sound only. `haunt.js` says what and when (pure functions of level, time and cast), the other two draw. Pictures are `art/scenes/ghost-*` and `scare-*`, sound from `tools/horror_sound.py`; both are fetched only when a stage needs them. On localhost `#scare=ID` puts an act 3 s into any stage (`ID!` with its jump, `arm` for the long arm, `smile`).
- `src/rooms3.js`, `src/hazards.js`, `src/hazardart.js` — the Bamboo Stilt House, Japanese House and Haunted Restroom; quake, lid and ghost schedules (pure functions of time) and their drawing.
- `src/units.js`, `src/taunt.js` — the unit system behind the HUD numbers; when to mock the aim.
- `src/stage.js` — DPR-aware canvas composition, floor reflections, dynamic zoom fitting, speech bubble renderer, and frame orchestration.
- `src/water.js` — Velocity-based stream ribbon rendering, guide dots, bounce markers, launch velocity/acceleration vectors, ripples, and splashes.
- `src/boss.js` / `src/bossart.js` — boss turn schedule and nerves, and the boss drawn in three outfits; `src/urinal.js` / `src/bossroom.js` — the seven urinals (sizes, what the stream strikes, stage layout) and the painted restroom.
- `src/dog.js` / `src/dogart.js` — guard-dog schedule (pure function of time), which stages get a dog or a drunk stickman, and the dog drawing.
- `src/audio.js` — Procedural Web Audio engine (jet, splashes, bounce clack, weather bed, flush sweep, fanfares) and `navigator.vibrate` haptics.
- `src/i18n.js` — Centralized translations (`en`, `es`, `zh`, and the packs of `src/lang/`) for UI, rooms, weather, toilets, and skill-rating tiers.
- `src/dialogs.js` — Pause, unlocked-only Stage Picker, local Leaderboard, and Results modals.
- `src/ranking.js` — Point calculation, character evolutions, skill rating (the only Bronze-to-Legend ladder), career persistence, and legacy save migration.
- `src/main.js`, `src/icons.js`, `src/index.html`, `src/ui.css` — Input handling, HUD, responsive layout, and live language switching.
- `tests/` — Unit tests (`physics.test.js`, `mechanics.test.js`, `motion.test.js`) and Playwright browser checks (`browser.cjs`).

## Assets

- Bathroom backgrounds (`art/bath.webp`, `art/portrait.webp`, `art/rooms.webp`) are bundled directly into `dist/index.html`.
- `art/porcelain.webp` was rendered from Blender 4.3 (`tools/porcelain.py`): run `blender -b -t 2 -P tools/porcelain.py`, convert the PNG to WebP, then `npm run build`.
- `art/wc-*.webp` (the men's room, its seven urinals, the boss, the guard dog and the roaches) were rendered with Blender's Python package (`pip install bpy pillow`): `tools/restroom.py` and `tools/critters.py` render the pictures, `tools/pack_restroom.py` and `tools/pack_critters.py` pack them, and `src/restroomart.js` knows where each one sits. The urinals are modelled from the outlines in `src/urinal.js`, so what is drawn is what the stream strikes.
- Embedded `Plus Jakarta Sans` webfonts (via Fontsource) support English and Spanish (latin subset); the font license is appended to the HTML build comment.
- The rendered people (`art/scenes/man-*.webp`, made by `tools/people.py`) are characters built from MakeHuman's CC0 assets; its `LICENSE.md` (sections C and D) claims nothing over renderings.


- `src/wild.js` and `src/wildart.js` define the thirteen landscapes, outfits and animated effects. Room 82 uses the Saguaro Sunset illustration in `art/scenes/room-82.webp`. Three.js renders rooms 83–91 offline. For the moving cabins, run `node tools/cabin-scenes.cjs`, `node tools/challenge-scenes.cjs 92 93 94`, then `npm run build`. With Playwright and Chromium available, run `node tools/wild-scenes.cjs`, then `node tools/challenge-scenes.cjs 82 83 84 85 86 87 88 89 90 91` and `npm run build`. The browser loads a WebP for the active room and draws live effects on Canvas. Test with `node --test tests/wild.test.js tests/wild-browser.cjs`.
- `art/scenes/room-43.webp` to `room-54.webp` (2160 x 1200: wall above row 900, floor below) and `room-12.webp` (Subway Station, rendered by `tools/realrooms.py`), `room-55.webp` to `room-68.webp` (the old places) with their nine seats in `art/toilets/ID.webp` (640 x 640, transparent), `room-69.webp` to `room-78.webp` (the office places), `wc-3.webp` to `wc-13.webp` (laid out like `wc-room0.webp`) are copied to `dist/scenes/` by `npm run build`.
- `art/fixtures/<id>-back.webp` and `<id>-front.webp` (rendered by `tools/fixtures.py`, each covering the fixture's `sprite` box of `src/fixtures.js`) are copied to `dist/scenes/` too; until both are loaded the fixture is drawn in code.

## World leaderboard (Cloudflare Pages + D1)

The game works offline; the world rank needs a tiny API in the same Pages project (`functions/api/[[path]].js`, logic in `worker/index.js`). One-time setup for https://pipishot.pages.dev:

1. `npx wrangler login`
2. `npx wrangler d1 create pipishot` and copy `wrangler.example.jsonc` to `wrangler.jsonc` and paste the `database_id`.
   The D1 database keeps its original name, `pipishot`. If it already exists, skip creation and schema setup and bind the existing one, or scores and accounts start empty.
3. `npx wrangler d1 execute pipishot --remote --file worker/schema.sql`
   Then `npx wrangler d1 execute pipishot --remote --file worker/migrations/0002_challenges.sql`, also on a database that already exists. It only adds the table for ghost challenges; until it is applied, the game makes the longer links that need no server.
   Then `npx wrangler d1 execute pipishot --remote --file worker/migrations/0003_rooms.sql`, which only adds the table for private rooms. Until it is applied, opening a room says that the server cannot be reached.
   Apply `npx wrangler d1 execute pipishot --remote --file worker/migrations/0004_parties.sql` for Party. The migration adds three tables and indexes and can be run again. If the readiness probe or room creation reports a missing Party table, the Worker also runs these statements as one D1 batch and checks again. Keep the fallback schema in worker/party.js in sync with 0004. Confirm that `GET /api/party` returns `{"ready":true}` after deploying the Functions.
4. `npm run build` then `npx wrangler pages deploy dist --project-name pipishot` (the `functions/` folder is picked up automatically).
   If the project is connected to Git instead, set build command `npm run build`, output `dist`, and bind D1 as `DB` in Pages > Settings > Bindings.

### Link previews

Campaign invitations and rematches generated in the game use a 1200 × 630 JPEG of the shared stage. Opening Challenge prepares a public still without the HUD or profile. The same-origin `/api/stage-frame` endpoint stores it in the existing D1 challenges table (`0002_challenges.sql`) for up to 30 days. Each photo is limited to 128 KiB and served only with its stage code and random id. It is a client-supplied illustration. It cannot set the level, alter scores or select a replay. When storage is unavailable, the link still works with the general game card.

Deploy `functions/index.js` and `functions/api/` with the built page, `dist/challenge-scenes/` and the default share cards. The Pages Function looks up the room from the stage code and sets Open Graph and Twitter tags. Check `/?play=s-7-0-1k7mav&pts=1383&hit=83` for Storm Cargo Port, 1,383 points and 83%, with a 1200 × 630 JPEG at `/challenge-scenes/31.jpg`. These are representative room images rendered by the game. Pest rounds use separate cards such as `p38.jpg` for Turbine Hall. The game renders the first scare from the shared stage code for both players. Run `node tools/challenge-scenes.cjs p38` to regenerate just that social preview. Regenerate them with `node tools/challenge-scenes.cjs` using Playwright and Chromium before building.

Stage wins share the points earned on that stage and hit percentage. Losses include only the percentage. Unplayed stages and old links still work without a score. The optional result is supplied by the sender for display only and never affects the recipient's progress or ranking.

### Private rooms

The project is Pages Functions and D1 only, with no Durable Objects or sockets, so a room is one D1 row that both browsers ask for every 1.6 to 2 seconds. The server says when a round starts and closes and keeps each side's inputs, which can only grow. It keeps no names: seats are random keys stored as digests. Each browser plays both sets of inputs and reaches the same verdict. A player whose connection drops plays on, and his inputs go out with the next answer that gets through; a turn that is not in 80 seconds after the start is lost. A room closes two hours after its last round began.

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

1. Create a Google Identity Services **Web application** OAuth client for PipiShot. Add the exact HTTPS preview origin to Authorized JavaScript origins. Add the production origin only for a separately approved rollout. The popup flow uses a public client ID and needs no client secret. See [Google setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) for FedCM and popup headers.
2. Bind a dedicated preview D1 database as `DB`. For a fresh database, apply `worker/schema.sql` first. Then apply `worker/migrations/0001_accounts.sql`. Keep the existing `players` rows when upgrading.
3. Set runtime variables `AUTH_REQUIRED=true`, `APP_ORIGIN=https://your-stable-preview-host` (no trailing slash), and `GOOGLE_CLIENT_ID`. Set `AUTH_REQUIRED=true` for the static build as well. Leave `PIPI_API` unset for same-origin cookies. Stable preview hosts need to match the request origin and the Google allowlist.

For local D1, configure a local Wrangler file based on `wrangler.example.jsonc`, then run:

```sh
npx wrangler d1 execute pipishot --local --file worker/schema.sql
npx wrangler d1 execute pipishot --local --file worker/migrations/0001_accounts.sql
npx wrangler d1 execute pipishot --local --file worker/migrations/0002_challenges.sql
npx wrangler d1 execute pipishot --local --file worker/migrations/0003_rooms.sql
npx wrangler d1 execute pipishot --local --file worker/migrations/0004_parties.sql
AUTH_REQUIRED=true npm run build
npx wrangler pages dev dist --binding AUTH_REQUIRED=true --binding APP_ORIGIN=https://localhost:8788 --binding GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID --local-protocol=https
```

The browser fixture uses synthetic Google and API responses. Run `AUTH_REQUIRED=true npm run build`, `PORT=3104 npm start`, then `CHROME_BIN=/path/to/chromium node tests/auth-browser.cjs`. For normal gameplay regression tests, use `DIRECT_PLAY=true npm run build` to bypass the lobby. `npm test` includes signed synthetic tokens and SQLite fixtures.

Account scores share the leaderboard with legacy rows. Legacy rows stay separate from account ownership. Only completed sessions of play associated with the current account can be offered for posting. An unfinished run from another account stays playable locally and needs a New Run to qualify for posting. Career, settings and inventory stay on the device. Authenticated score posting remains opt-in, and scores remain client-reported.

For a rollback, switch off the runtime and build flags together and rebuild. This restores legacy score behavior and hides account score rows while the gate is off. Keep the additive tables. Verify the actual Google prompt, cookie behavior, account deletion and D1 migration in the isolated preview before enabling authentication for players.
