# STATE — Pew Shot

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
- [ ] **T3 — 25 s dog countdown.**
  - In `src/dog.js`, set `DOG_TIME_LIMIT = 25`. `MAX_BLOCKED` scales with it automatically; confirm the schedule still keeps the dog out under 40% of the time.
  - In `src/levels.js`, add `BOSS_TIME_LIMIT = 15` and use it for the office/boss branch instead of `DOG_TIME_LIMIT`.
  - Check that the HUD countdown and the "hurry" chatter (fires below 5 s, `src/game.js` ~L661) still behave; the EN/ES hurry lines say "Five seconds left", which stays correct.
  - Update the asserts that expect 15: `tests/features.test.js` L232–233 and L514, `tests/campaign.test.js` L237–238, and the "15 s" comment in the features test.
  - Commit with the message "Dog stages: 25 s countdown (boss/pest stay 15 s)".
- [ ] **T4 — Build, verify, push.** Run `npm test` (all green) and `npm run build` (regenerates `dist/index.html`). Commit `dist/index.html` with the message "Rebuild dist", then `git push origin main`. Update this file with every box ticked and the exact stopping point.

## Verification
- `npm test` shows `fail 0` (baseline before this work: 173 pass / 4 fail; clean HEAD e3dc9f6 is green).
- Across seeds 0..1000 and order versions 1 and 2, no level whose `room` is 13, 19, 34 or 36 has `level.dog`, and every dog level has `DOG_ROOMS.has(level.room)` and `timeLimit === 25`.
- Boss levels have `timeLimit === 15`, and pest levels have `timeLimit === PEST_TIME_LIMIT` (15).
- `npm run build` succeeds and `dist/index.html` is updated.
- In the game, a dog stage shows a countdown starting at 25. A full tank gives a long arc, a nearly empty tank gives a short, sputtering stream, and drinking restores the range.

## Stopping point
T2 done: DOG_ROOMS in src/dog.js, filtered in campaignDogs() and endless levelAt(); dog-stage winnability test bot now drinks; dog count bound set to 1..40 (measured 3..17 per 300 for seeds 0..29). Next: T3.
