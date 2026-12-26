# STATE: PipiShot · fourteen old places (order version 5)

## Goal
Places of earlier times in many lands, without real landmarks, where nothing modern is seen: no porcelain toilet in a dinosaur swamp.

## Checklist
- [x] Order version 5 (`ERAS_ORDER`) for new runs: version 4 plus rooms 55-68; 5 to 9 a campaign, one in stages 2-6, never two running, in endless too. Versions 1-4 are unchanged (hashes in `tests/places.test.js`). If stages 2-6 all have weak gravity, one of them is calm instead.
- [x] Each old place has its own toilets (`ERA_TOILETS` in `src/toilets.js`, not in the random pool) and fixtures (`OLD_FIXTURES` in `src/levels.js`); no borrowing from other times.
- [x] Obstacles, boards, walls, ropes, quake props, gags and the sad-mood lamp are of wood, stone, hide, bamboo, iron or clay. Looks only; collision shapes are the same.
- [x] Names in six languages; custom challenge maker offers the places; toilet pictures load with the stage, with a painted stand-in until then.
- [ ] Final renders: `art/scenes/room-55..68.webp` (only 58 is real) and `art/toilets/*.webp` (eggshell, bamboo, closestool are drafts; the other six are the painted stand-ins). Same names, then `npm run build`.

## Known limits
- The stickman's lines are shared by all rooms, so he can still speak of a duck or a lamp in an old place.
- In weak-gravity rooms there is no old place.

# Earlier: PipiShot · the result card is a bottom sheet

## Goal
On a small upright phone the result card filled the screen: nothing of the game left, the language pill cut in half, the guest's button stuck to its text.

## Checklist
- [x] Upright phones: a sheet along the bottom, as tall as its content; the room above stays sharp. `#stage` (a wrapper of the stage canvases) slides up until he and the toilet stand just above it (`liftStage` in `src/main.js`, `figureSpan` in `src/stage.js`). HUD and controls are hidden meanwhile, and his bubble is not drawn (the card quotes him).
- [x] One frame for every result (`resultCard` in `src/dialogs.js`): stars half out of the top edge (none for a lost turn), one strip of figures with the goal under Hit, rank as a slim line, the badge with its words under its name, gains as chips, the guest's place in one row, four small buttons in one row. No language pill: it is in the menu and on the title.
- [x] Short landscape: rows on the left, buttons beside them. Desktop and tablet: the centred card.
- [x] Replay dialog: the picture gives way so every button is in view. Pause menu and ranking fade at the foot when longer than the screen.

Measured at 360x634: lost with guest row 404 px (64%), won with everything 428 px (68%), no scrolling. New check: `tests/browser.cjs resultSheet` (builds the sign-in variant itself).

## Known limits
- Not tested on real phones, in Samsung Internet's forced dark mode, or in Safari.
- A won card with everything at once scrolls (with a fade) at 568x320.
- "More ways to play", the pause menu and the ranking are lists and still scroll.
- `?mode=3am` can throw in `floorWater` (non-finite gradient) after a long hard shot; it does so without this change too.
- Replay dialog: while the camera moves in on the moment, the toilet and the goal tag can leave the picture at the right. That is `film()`'s push, unchanged here.
- Known before: `lang-browser` campaign at 320x568 (logo over run badge), `custom-browser` at 320x568 (pause over the webcam sign).

# Earlier: PipiShot · Save clip films the whole stage, and says how long it is

## Goal
A saved clip showed on phones as under 1 s long, and held only the moment. It must be the whole turn, with what the player heard, and its true length.

## Checklist
- [x] `src/remux.js`: MediaRecorder's fragmented MP4 kept the lengths of its first flush in its header; it is rewritten as an ordinary MP4 (moov first, every sample as it was). A WebM gets a Duration. Anything not understood is left as it came.
- [x] `Replay(tape, moment, motion, true)` (`src/replay.js`): from the first step to the end and a 1.2 s hold; waiting runs at 3x, the moment stays slow, at most 60 s, keeping the end. **Replay** and **Watch again** are as before.
- [x] The theatre plays the horror bed and the ghost's sounds, for replays and clips; the camera is not pushed in during a lunge.
- [x] The clip is filmed from one canvas of the theatre's own, so redrawing the dialog does not stop it. A bar shows progress, the screen is kept awake, 4 Mbit/s. Stop recording and going to the background keep what was filmed (at least 1 s). The recorder has no time slice any more.

Checked in desktop Chromium with a phone viewport: a 20.5 s horror-stage clip has its header at 20.49 s (before the rewrite the track headers said 0.68 s), packets and timestamps unchanged, the scream audible; with a forced 200 ms slice the header went from 0.000 s to 20.55 s. Unit tests, `tests/replay-browser.cjs` (all parts) and `browser.cjs reviveAndTimer` pass.

## Known limits
- Not tested on real phones or in Safari: not the file in a gallery app, the share sheet with a file this size, or the wake lock.
- A clip takes as long to make as it lasts.
- Rain, quake rumble and the win or lose tune are not in the clip.

# Earlier: PipiShot · a real ghost and a horror soundtrack

## Goal
The shadow that crossed the horror stages frightened nobody. In its place: a drowned woman in white who stands far off, comes nearer and then rushes the screen, and a composed soundtrack with a scream.

## Checklist
- [x] `src/haunt.js`: when she shows herself, a pure function of (level, time). Rounds of 30 s: far, near, lunge; two lunges a stage at most, none with reduced motion. Never in men's rooms, trials or 3 AM.
- [x] `src/ghost.js` draws her (`art/scenes/ghost-*.webp`, rendered by `tools/ghost.py`). The lunge covers the room but not the toilet, the aim, the stream or the controls. Its tinted copies are made ahead, so the first one does not stutter.
- [x] `src/audio.js`: a 56 s loop for horror stages and the haunted restroom, ghost sounds on the schedule (`art/sound/*.mp3`, synthesised by `tools/horror_sound.py`). Fetched when such a stage begins; the old drone plays until then.
- [x] The stickman is nervous when she is near and jumps at the lunge. Looks only: `bodyCollider` poses him without it.
- [x] No white flash, one darkening and one cut per lunge; the scream is limited to -3.7 dBFS.

## Known limits
- Replays show her but do not play her sounds.
- On a slow first download she can come before her pictures or sounds have arrived; she is then not seen or not heard.
- Not tested on real phones or in Safari.

# Earlier: PipiShot · a bolder interface

## Goal
The screens should look good at first sight and keep their colours on phones whose browser forces its own dark mode (Samsung Internet), which turned the gold buttons brown.

## Checklist
- [x] `src/plates.js` paints the big buttons, the tank's water and the sliders as pictures, which a forced dark mode leaves alone; the CSS gold stays underneath as the fallback. Painted once per size and state.
- [x] The title screen is the game itself playing (`src/attract.js`, `demo` games in `src/stage.js`): nothing it does is saved, ranked or heard. A still with reduced motion.
- [x] Result card: the action row is fixed below the scrolling part, one row of numbers, a short revive label with its price on a second line.
- [x] Pause, hold and result cards share one style. On phones the language is changed from the pause menu, not during play.

## Known limits
- Samsung Internet itself could not be tested; Chromium's forced dark mode was.
- On 320x568 the title's stickman is small, and long result cards scroll.
- Sign-in, name and delete cards keep the older dark card.

# Earlier: PipiShot · men's rooms like the other stages, New Run in one tap

## Goal
In the men's rooms the stream left from the belly, was over twice as thick and everything was drawn much bigger than on the other stages; the stickman's bubbles were too big; New Run asked for a second tap.

## Checklist
- [x] Campaign men's rooms release at 0.79 m (`ROOM_RELEASE_M`), at the crotch of the 1.57 m body (`ROOM` in `src/rig.js`). Trials keep 0.9 m.
- [x] The jet there is as thick on screen as on a plain stage (`jet` in `urinalMetrics`, `src/water.js`), and the camera stands back (`ROOM_FIT`).
- [x] Bubbles: his 12 px on phones and 13-14 on desktop, bosses and visitors a size up.
- [x] New Run starts at the first tap; for 450 ms after it a second tap does nothing.

## Known limits
- The lower outlet makes men's rooms more forgiving, so `NERVES` went up a little (2.7 degrees, 23.5%). Bot pass rates, casual / good / pro: frightening visits 13/48/70, bosses at the next urinal 18/39/71, friendly visits 69/91/100.
- On phones he is still about a third taller there than on plain stages: further back, the drain hole gets too small to see.

# Earlier: PipiShot · nerves in the men's room, a pause button

## Goal
Men's-room stages had become too easy: when a boss, Mr. Idead, the IT man or the developers come in, the stickman must shake so that the hole is really hard to hit. And a pause button that looks like one.

## Checklist
- [x] `level.nerves` (order 4 men's rooms only; 0.7 at the first, 1 after 17 stages): `nerveLevel` and `nerveShot` in `src/boss.js`, up to 2.5 degrees and 22% of launch speed, in waves of 2.4-3 s, dying away 6 s after he has gone. Pure functions of (level, time). The body, knees and face follow them (`src/rig.js`).
- [x] By person: bosses, Mr. Idead, the IT man and groups 1; colleagues, relatives, the caretaker and the ideas man 0.3; the sleep leader 0.25; the kind manager and the senior colleague 0.
- [x] The wind no longer shifts on the 3rd and 6th burst on these stages: he is made to stop there anyway.
- [x] `#hold` beside the menu: a small card with Resume and Menu. `P` opens and closes it, `Esc` still opens the menu.

Measured with a bot that has human-like hands (casual / good / pro, share of stages passed, before then after): frightening visits 29/81/97 then 8/45/74; bosses at the next urinal 15/43/79 then 13/37/67; friendly visits unchanged at 60/92/100.

## Known limits
- Waiting for the lull of a wave does not pay: the bot that does it passes fewer stages than the one that keeps firing (34 against 45), as the clock runs.
- Casual hands pass few frightening visits. `NERVES`, `VISITING` and `BESIDE` in `src/boss.js` set the strength.
- Runs begun on order 4 get the nerves at once; orders 1-3 and trials play as before.

# Earlier: PipiShot · office cast, slow roaches, installable game

## Goal
Four new people in the men's room and a slogan for the curly boss, roaches that are slow and real enough to shiver at, and a game that can be installed on a phone.

## Checklist
- [x] People 11-14 (`tools/people.py`, `art/scenes/man-11..14`): sleep leader (pees asleep, wakes to ask about the deadline), kind manager, senior colleague in the red T-shirt, ideas man with round glasses. Rules in `src/boss.js`, `src/game.js`; dealing in `officeCast` (`src/levels.js`), order 4 only.
- [x] The kind manager and the senior colleague never block and never make him tremble. The first leaves him confident until the stage ends (sway x0.5, wind x0.6); the second gives a free aim support.
- [x] The curly boss (2) has his own lines: "Yeah yeah, that's right. Remember that!"
- [x] Roaches (`src/pests.js`): stop-and-go walks, gait by ground covered, sweeping feelers, a few about from the start, and one close-up on the glass per scare (`art/scenes/roach-close.webp`). Fewer, longer scares in order 4 (`pest.slow`), at most 34% of the clock as before.
- [x] Install: `src/manifest.json`, `src/sw.js`, `src/install.js`, `art/icons`, `art/screenshots`. The page comes from the network first and from the cache offline; pictures are filed by content hash. "Install the game" is in the pause menu where the browser allows it.
- [x] The first Starter hint no longer covers Fire on small phones. The home page has a link preview.
- [x] Mr. Idead (6) wears a tucked-in striped shirt with rolled sleeves, black trousers, a belt, a watch, thin glasses and green slides in place of the yellow suit, on every stage order.
- [x] In the campaign's men's room the stickman is the size of the office people, about 1.57 m (`ROOM` in `src/rig.js`), drawn and hit alike; the outlet has not moved. Reality Check stages and trials now draw the smaller head their collider already had.

## Left for the owner
- [x] Production D1 has `0002_challenges.sql` and `0003_rooms.sql` (2026-12-25): on the live site a challenge was saved and read back, and a room took two players through a round.
- A privacy page before Google sign-in or a store listing goes public.
- Real phones and Safari, including installing; a room between two devices.

## Stopping point
Runs begun on orders 1-3 keep their levels. They get the new roach drawing and the curly boss's lines, not the new people. On Reality Check days a roach room has no roaches (`realityLevel` drops `pest`), as before.

# Earlier: PipiShot · fright in the Haunted Restroom

## Goal
In the haunted room the stickman is scared and shakes while he pees, and the shaking really throws the stream off.

## Checklist
- [x] `src/hazards.js` `frightOf`: flutter of the launch angle and speed, a pure function of (level, time), so the aim dots, the stream and replays agree. Always 2 degrees and 3.5% of speed, 5 degrees and 9% while the eye shows. Angle alone changes nothing near 45 degrees, where range stands still.
- [x] `src/rig.js`: trembling body, knocking knees, nervous face (shocked while the eye shows). `src/game.js`: his small talk there is from the horror lines.
- [x] Reality Check in that room (`level.haunted`): no eye and half the shaking, because a steady aim clears the goal there by only 2-5 points.
- [x] `src/stage.js` no longer caches the aim dots in that room, and `calmGoalBonus` no longer raises its goal.

## Stopping point
The stream only flutters in runs of order 4 (`level.fright`). In archived runs (orders 1-3) he looks scared but the levels and the stream are unchanged. Rebuilt `dist/index.html` (3439 KiB). Other rooms with the horror mood are unchanged. Not tested on real phones. No deployment.

# Earlier: PipiShot · fixture proportions and ranking previews

## Goal
Keep the toilets and urinals in proportion across screen sizes, and show the shared score and rank in Facebook previews.

## Checklist
- [x] Removed tutorial widening and aligned the camera, ceramic, supports and collision geometry. Checked the 11 regular toilets, haunted toilet and seven urinal profiles. Starter has smaller targets and keeps its practice goals. Chromium passed Starter, boss restroom and Reality Check. Also checked the smart toilet on Starter 2 at 576×1072.
- [x] Trials now use version 2. Version 1 ghost challenges and replies retain their original geometry. The flush test player now aims near the centre to allow for pressure loss. All 144 selected regression tests passed in the final combined run.
- [x] Score shares and Copy link use `/s`. Pages Functions serve public preview metadata and a personalised 1200×630 PNG from `/score-card`. The numbers are supplied by the link and never submitted to the leaderboard. The local server supports both routes. Verified the #3 / 1,811 sample and the Chromium publishShare flow with mocked ranking responses.

## Stopping point
Default build in `dist/index.html` (3444 KiB). Local main only. The Pages Functions and dist assets must ship together. No live Facebook post or deployment.

# Earlier: PipiShot · 3 AM aim

## Goal
Give the player only a short cue for the launch angle.

## Checklist
- [x] `src/silent.js`, `src/stage.js`, `src/water.js` skip prediction in 3 AM and show three gold dots regardless of where the shot lands. Other modes retain their guides.
- [x] 38 targeted tests passed. Chromium passed `tests/silent-browser.cjs` including a check that aiming at water or porcelain gives the same cue.

## Stopping point
Rebuilt the game locally on main. No deployment.

# Earlier: PipiShot · stream rendering and frozen rooms

## Goal
Stop the yellow line between bursts and keep low gravity out of ice levels.

## Checklist
- [x] `src/water.js` and `src/duelart.js` break the stream across gaps. Added `tests/stream.test.js`. Across 3,080 simulated frames at 100 px/unit, the previous renderer drew segments over 40 px in 541 frames. The new renderer drew none.
- [x] `src/places.js` and `src/levels.js` resolve weather for order 4 campaign and endless before calculating goals. Frozen rooms use Freezing or Snowfall. Aquarium Hall uses humidity in place of low gravity. Orders 1–3, Reality Check and shared challenges retain their rules.
- [x] 61 targeted tests passed including `tests/groups.test.js`, physics and saved-run checks. Chromium showed Freezing with no gravity chip at 1280×720 and 390×844 (seed 11, stage 4). Eight of nine sample stages cleared with the stock bot. Seed 2 stage 30 cleared at 75% with a wider aim and power search, against a 63% goal.

## Stopping point
Rebuilt `dist/index.html` (3443 KiB). Local main only. No deployment.

# Earlier: PipiShot · 3 AM bathroom

## Goal
Restore the bowl's proportions in 3 AM and give the three people in the doorway distinct faces and pajamas.

## Checklist
- [x] New 3 AM turns use the original porcelain proportions for both drawing and collision. Version 1 challenge links and replies keep their 1.3× width. The campaign and other modes are unchanged.
- [x] Embedded `art/silent-family.webp` for offline play, improved the doorway and rim lighting, faded the stream once the alarm settles the turn, and refreshed `art/silent-title.webp`.
- [x] All 34 silent, replay and challenge unit tests passed. Chromium passed `tests/silent-browser.cjs` and its auth mode. Checked bowl and family proportions at 320×568, 390×844, 844×390 and 1280×720.

## Stopping point
Default build restored in `dist/index.html` (3442 KiB). Local only. No deployment.

# Earlier: PipiShot · six languages

## Goal
Remove the Vietnamese localization and preserve existing runs. The supported languages are English, Spanish, Chinese, Japanese, Brazilian Portuguese and Indonesian.

## Checklist
- [x] Removed the Vietnamese pack, dialogue, two-player strings and dedicated font subset. Updated the language menu tests and README.
- [x] Rebuilt `dist/index.html` (3278 KiB). Compared all 117 two-player rows for each remaining language against 401889e. All matched.
- [x] Passed 28 tests in i18n, packs, pass, groups and visit. Chromium passed `langMenu`, switching languages mid-turn and on the results screen, and loading a legacy save.

## Stopping point
The existing language fallback opens saves with `lang: 'vi'` in English. The browser check preserved round 3 and 700 points after changing languages and reloading. Local only. No push or deployment.

# Earlier: PipiShot · tab icon and names

## Goal
Own tab icon and a fun tab name in place of the globe and "Precision Aim Game". No gameplay change, no new sounds, no push, no deploy.

## Checklist
- [x] `art/favicon.svg`: Pipi, a gold drop flying up-right, dark outline, black eyes, raised brow, smirk, white shine, transparent; drawn on a 64 grid to read at 16 px.
- [x] `build.js` puts it into `dist/index.html` as a data URI (`FAVICON_DATA` in `src/index.html`), like the other pictures, so it shows offline.
- [x] Titles: `<title>PipiShot · Aim &amp; Pray</title>`; `pageTitle` in `src/i18n.js` and `src/lang/*.js`: en Aim & Pray, vi Tè Là Trúng, es Apunta y reza, zh 一泡入魂, ja 狙って祈れ, pt Mira e reza, id Jangan meleset!. `applyLangUI()` sets `document.title` at start and on every language change.
- [x] `titleTagline` on the sign-in gate = the same slogan without the name (en is HTML: `Aim &amp; Pray`); the in-game text logo is unchanged.

## Results (2026-12-24)
- `npm run build`: 3400 KiB. `node --test tests/packs.test.js`: 4/4. Other suites not run (no permission in this session).
- Not checked: how the icon looks in a real tab (owner checks in the browser).

## Stopping point
Done and committed locally.

# Earlier: STATE: PipiShot · M5-M9

## Goal
M5 to M9d of PEW_SHOT_CLAUDE.md (outside the repo), on top of M1-M4. Local commits only: no push, no deploy, no production data, no new sounds.

## Checklist
- [x] M5 Daily Challenge: `src/trial.js`, `src/daily.js`, `src/modes.js`, `src/trial-i18n.js`; `tests/daily.test.js`, `tests/daily-browser.cjs`
- [x] M6a Boss, Drunk, Trickshot, gauntlet of 20 with a boss every 5: `src/trial.js`, `src/progress.js`
- [x] M6b Bladder Shake: `src/specials.js`
- [x] M6c Chain reactions (fan, slip, flush, bell, sensor): `src/specials.js`, `src/trialart.js`
- [x] M6d Toilet Revenge, Airplane Turbulence, Zero Gravity; `tests/specials.test.js`, `tests/specials-browser.cjs`
- [x] M7 Open Bar: ten drinks in free mode, two at once: `src/bar.js`; `tests/bar.test.js`, `tests/bar-browser.cjs`
- [x] M8 Fun titles, then vi, ja, pt-BR, id: `src/badges.js`, `src/lang/`, `src/lines-*.js`, `src/fonts.js`; `tests/badges.test.js`, `tests/packs.test.js`, `tests/lang-browser.cjs`
- [x] M9a Crossing Streams on one keyboard: `src/duel.js`, `src/duelart.js`, `src/duelplay.js`; `tests/duel.test.js`, `tests/duel-browser.cjs`
- [x] M9b Pass the phone: `src/pass.js`, `src/duocards.js`; `tests/pass.test.js`, `tests/pass-browser.cjs`
- [x] M9c Private room: `worker/room.js`, `worker/migrations/0003_rooms.sql`, `src/online.js`, `src/roomcards.js`; `tests/online.test.js`, `tests/room-browser.cjs`
- [x] M9d Challenge maker and Streamer Mode: `src/custom.js`, `src/maker.js`, `src/streamer.js`, `src/stream.css`; `tests/custom.test.js`, `tests/custom-browser.cjs`

## Decisions (M5-M9)
- A *trial* is a turn outside the campaign named by a code (`day-2026-12-24`, `t-boss`). The code alone gives room, pockets and luck (`src/trial.js`), so a link needs only the code and the inputs. A change to a trial must raise `TRIAL.version`.
- Trials use one scale both ways on every screen (`level.fixed`), like 3 AM: what is drawn is what is hit.

- Specials: rules are pure functions of (level, time) in `src/specials.js`; what a stage collects hangs on the game's own copy of the level, so guide, stream and replay agree. Tuned from the starting numbers: fan 20 m/s2 and shake relief 8 s/s, because weaker ones never reached his face or calmed him.
- Drinks work only in free mode (`t-free-1..3`): no score kept, no dares. Not in the campaign, so old saves and Reality Check are untouched. Mop revive does not exist there; a drink at an empty tank is the revive.
- Languages: strings of M9 are rows of seven in `src/duo-i18n.js`; older tables take packs from `src/lang/`.
- Crossing Streams is an engine of its own, mirror-symmetric (swapping sides with the same inputs swaps the result). Drops meet through a grid, not every pair.
- Pass the phone and rooms never count for the daily puzzle or best scores.
- Rooms: the project has Pages Functions and D1, no Durable Objects or sockets, so both sides poll one D1 row. The server owns start, deadline (80 s) and the two append-only input logs; each browser replays both and reaches the same verdict. A turn not in by the deadline is lost.
- Built challenges are `c-1` plus nine digits, every choice from a fixed list. A link carries a turn that clears the stage; the receiver's game refuses one that does not. The server checks only the shape.
- Streamer Mode hides his own name and room codes, not other players' names on the world board. Crossing Streams has no webcam corner.

## Commits (local, on `main`, after 7392344)
e69307c languages · 7a8e6ef daily rules · 023c8f3 specials, bar, gauntlet · a717f14 titles · 8417c21 Crossing Streams · 3f81411 Pass the phone · b389a26 rooms · 768e49c wiring of M5-M9c · 0b0f3ef M9d · bad7383 README · 080e946 storage fix. Rules and page wiring share files, so the commits before 768e49c do not build into a whole game on their own.

## Results (2026-12-24, Windows, Playwright Chromium)
- `npm test` on the final code (080e946): 537/537, about 13 minutes.
- Browser suites pass: daily, specials, bar, lang, duel, pass, room, custom; silent, replay, challenge; auth and silent on an `AUTH_REQUIRED` build; every check of `tests/browser.cjs`. Room and custom fail by timeout when three heavy jobs share the machine; alone they pass.
- Room proof: two browser profiles, connection of one cut in mid-round, same verdict on both, rematch, reload, deadline, full, wrong and expired rooms.
- Found and fixed at the end: since M5 the game did not start where storage is forbidden (`tests/browser.cjs offline`).
- Build: 3399 KiB (2972 before M5). Default build is in `dist/`.
- Not tested: Safari, real phones, real network between two devices, real Google sign-in, deployed site.

## Stopping point (M5-M9)
M5-M9d done and committed locally; not pushed or deployed. Left for the owner: apply `0002_challenges.sql` and `0003_rooms.sql` to the production D1, push, deploy, then try Safari, real phones and a room between two devices.

# Earlier: STATE: PipiShot · M1-M4

## Goal
M1 3 AM Silent Mode, M2 Instant Replay, M3 Save Clip, M4 Ghost Challenge (spec: PEW_SHOT_CLAUDE.md, outside the repo).

## Decisions (M1)
- Rules live in `src/silent.js` (version 1); `Game` takes `opts.silent`; drawing in `src/silentart.js`.
- Fixed room 41, classic toilet, rookie physique, fresh pockets, seeded rand. Input: `angle`, `power`, `tap`, `drink`, `useSupport`, per tick.
- A 3 AM link settles nothing. A mid-stage campaign game is kept in memory and restored paused.

## Decisions (M2-M4)
- A challenge holds inputs only; the receiver's game replays them, so a result cannot be claimed. A change to the 3 AM rules or the physics must raise `SILENT.version`, or old links end differently.
- `?c=<id>` needs D1 table `challenges` (`worker/migrations/0002_challenges.sql`, applied to production 2026-12-25). Without it the game makes a `#c=` link that carries the night.
- Looks use `game.decor`, never `rand` or `fate`: an extra draw there would break every tape.

## Status
- [x] M1 3 AM Silent Mode (`tests/silent.test.js`, `tests/silent-browser.cjs`).
- [x] M2 Instant Replay: every turn is a tape of inputs by step (`Game.note`), `src/replay.js` plays it into a new `Game`; one moment per turn (`src/moments.js`). No autoplay. `tests/replay.test.js`, `tests/replay-browser.cjs`.
- [x] M3 Save Clip: `src/clip.js` films the replay on a 9:16 set (`openStudio` in `src/stage.js`), MP4 or WebM, else a picture.
- [x] M4 Ghost Challenge (3 AM only): `src/dare.js` (format, shared with the Worker), `src/nights.js` (who won), `src/challenge.js` (links), `worker/challenge.js`, ghost stream in `src/stage.js`. `tests/challenge.test.js`, `tests/challenge-browser.cjs`.

## Run
`npm run build`, `npm start`, open `/?mode=3am`. `npm test`; `node tests/silent-browser.cjs`, `tests/replay-browser.cjs`, `tests/challenge-browser.cjs` with `CHROME_BIN`.

## Stopping point (M1-M4)
M1-M4 committed on `main`, not pushed or deployed. Next: apply 0002 to D1, deploy, try Safari and real phones. M5-M9 not started.

# Earlier: STATE — PipiShot

## Goal
Finish the work Antigravity left half-done, then add two dog-stage rules:
1. **Bladder pressure (uncommitted WIP in src/ + tests/)**: the stream is strong when the bladder is full, weakens as it empties, sputters near empty, and recovers after a drink. Get `npm test` green again (4 tests fail right now), then build and commit.
2. **Dog stages only in plausible places**: a dog can appear only at home (rooms 0 Tropical Garden bathroom, 1 Rainy Tokyo apartment, 2 Japanese home) or in a public restroom setting (9 Underground Pool Hall, 12 Subway Station, 17 Neon Arcade, 23 Steam Bath). Never in space (13, 19, 34, 36) or anywhere else. This applies to the campaign and to endless.
3. **Dog stages run on a 25 s countdown** (was 15 s). Boss/office stages stay at 15 s and pest stages stay at 15 s.

Already done in commit e3dc9f6, so do not redo it: Global Top 20 with your rank pinned, "On this device" removed, new publish modal, trimmed advice/revive text, trick/bank-shot bonus.

## Checklist
- [x] **T1 — Make the bladder-pressure WIP pass the tests.** The 4 failing tests are: `tests/physics.test.js` "reachable with bursts, stage 24" and "stage 36", `tests/features.test.js` "flying pests scare the stickman…", and `tests/motion.test.js` "droplets leave floor marks only on misses…". They fail because the test bots never drink, so the pressure collapse in the last 18% of the tank sends the final drops short.
  - First make the bots play like a real player. In `solve()` (`tests/physics.test.js`), the pest test's aim loop (`tests/features.test.js` ~L679) and `tests/motion.test.js`, call `g.drink()` when `g.stamina < 60 && g.bottles > 0` (check `drink()` in `src/game.js` for its real preconditions).
  - If stages are still unwinnable, soften `bladderPressure()` in `src/physics.js`, for example by starting the terminal zone at fill < 0.12 instead of 0.18, or by flooring pressure at around 20. Keep the `pFactor` formula in `src/physics.js` `effectiveShot` and `src/game.js` `activePower` identical, and keep the asserts in the `tests/mechanics.test.js` "biological bladder pressure" test consistent with the new curve.
  - Never lower a stage goal just to make a test pass.
  - Commit with the message "Bladder pressure model: strong when full, sputters near empty, rebounds on drink".
- [x] **T2 — Restrict dogs to home and public-restroom rooms.**
  - In `src/dog.js`, export `DOG_ROOMS = new Set([0, 1, 2, 9, 12, 17, 23])`.
  - In `src/levels.js` `campaignDogs()`, filter `eligible` by `DOG_ROOMS.has(room)`. The existing fallback still guarantees one dog per campaign, because room 23 always falls at index ≥ 20.
  - In `levelAt()`'s endless branch, require `DOG_ROOMS.has(level.room)` next to `hasDog(index, seed)`.
  - Update the tests in `tests/features.test.js` (~L225–238: assert every dog room is in `DOG_ROOMS`; lower the "dogs >= 15 in 300" bound to match the real count, measured rather than guessed) and `tests/campaign.test.js`. Add a test that no space room (13, 19, 34, 36) ever gets a dog, across many seeds and both order versions.
  - Commit with the message "Dogs only appear at home or in public restrooms, never in space".
- [x] **T3 — 25 s dog countdown.**
  - In `src/dog.js`, set `DOG_TIME_LIMIT = 25`. `MAX_BLOCKED` scales with it automatically; confirm the schedule still keeps the dog out under 40% of the time.
  - In `src/levels.js`, add `BOSS_TIME_LIMIT = 15` and use it for the office/boss branch instead of `DOG_TIME_LIMIT`.
  - Check that the HUD countdown and the "hurry" chatter (fires below 5 s, `src/game.js` ~L661) still behave; the EN/ES hurry lines say "Five seconds left", which stays correct.
  - Update the asserts that expect 15: `tests/features.test.js` L232–233 and L514, `tests/campaign.test.js` L237–238, and the "15 s" comment in the features test.
  - Commit with the message "Dog stages: 25 s countdown (boss/pest stay 15 s)".
- [x] **T4 — Build, verify, push.** Run `npm test` (all green) and `npm run build` (regenerates `dist/index.html`). Commit `dist/index.html` with the message "Rebuild dist", then `git push origin main`. Update this file with every box ticked and the exact stopping point.

## Verification
- `npm test` shows `fail 0` (baseline before this work: 173 pass / 4 fail; clean HEAD e3dc9f6 is green).
- Across seeds 0..1000 and order versions 1 and 2, no level whose `room` is 13, 19, 34 or 36 has `level.dog`, and every dog level has `DOG_ROOMS.has(level.room)` and `timeLimit === 25`.
- Boss levels have `timeLimit === 15`, and pest levels have `timeLimit === PEST_TIME_LIMIT` (15).
- `npm run build` succeeds and `dist/index.html` is updated.
- In the game, a dog stage shows a countdown starting at 25. A full tank gives a long arc, a nearly empty tank gives a short, sputtering stream, and drinking restores the range.

## Stopping point
All tasks T1-T4 done. npm test 178/178 pass, build OK, dist/index.html committed and pushed to origin main.
