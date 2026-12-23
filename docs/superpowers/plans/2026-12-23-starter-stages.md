# Starter Stages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three easy practice stages, played once per device, before the real stage 1.

**Architecture:** `src/starter.js` holds the three levels and the pure rules (who is a newcomer, what
finishing gives). `data.starter` (0-2 = next Starter stage, 3 = done) is the only new saved field. A
`Game` built with `opts.starter` plays a Starter level; `main.js` branches on `game.starter` wherever a
finished, abandoned or started stage would write to the career.

**Tech Stack:** plain JS canvas game, esbuild, node:test, Playwright checks in `tests/browser.cjs`.

**Spec:** docs/superpowers/specs/2026-12-23-starter-stages-design.md

## Global Constraints
- Goals exactly `[30,50,70]`, `[40,58,75]`, `[40,58,75]`; gift exactly 1 drink and 1 aim support.
- Saved runs of order versions 1, 2, 3 and every level from `levelAt` stay byte-identical.
- No arrow or pointer drawn near the stickman. No built-in picture added; use rooms painted from built-in pictures.
- All text in en, es and zh (`src/i18n.js`, account copy in `src/main.js`). Interface text at least 12 px, buttons at least 44 px high.
- Buttons must not be hit by a finger that is firing or dragging.

## Review Focus
- A player from before this change who only ever lost (no records, `srGames > 0`) is not a newcomer -> Task 1.
- Storage blocked: Starter plays and can be skipped, nothing throws -> Task 4.
- Tapping skip twice, or while the stream runs, never skips stage 1 or fires -> Task 3.
- Signing in from the pause card in the middle of Starter keeps the Starter stage or, for an account with a score, moves on at the next break without a loss -> Task 4.
- Changing the language on a Starter result card or on the sign-in card keeps the card -> Task 4.

---

### Task 1: Levels and rules

**Files:** Create `src/starter.js`, `tests/starter.test.js`; modify `src/ranking.js` (`career`), `src/game.js` (constructor).

**Interfaces - Produces:**
- `STARTER_STAGES = 3`
- `starterLevel(step: 0|1|2, lang = 'en'): level` - a fresh object each call, same shape as `levelAt`
- `isNewcomer(stored): boolean` - false when `stored` has any of: `best`, `records` or `seen` with entries, `srGames > 0`, `bestScore > 0`, `completed`, or a `run` with `round > 0`, `score > 0` or `active`
- `finishStarter(data, { skipped = false } = {})` - sets `data.starter = 3`; unless skipped or already 3, adds 1 classic drink and 1 support to `data.run`, capped at `MAX_ITEMS`
- `career(stored).starter` - `stored.starter` if it is an integer 0-3, else `isNewcomer(stored) ? 0 : 3`
- `new Game(step, motion, toilet, { starter: step, ... })` sets `game.starter = step` (undefined otherwise) and uses `starterLevel(step)`

- [ ] **Step 1: Failing tests** in `tests/starter.test.js`
  - goals as in Global Constraints; no `drunk`, `dog`, `pest`, `move`, `wall`, `rope`, `bumpers`, `quake`, `lid`, `fixture` on any step; step 0 `weather === 'calm'` and no wind; step 1 wind non-zero, no gust; step 2 `urinal` and a boss of level 1.
  - forgiving: with `predict` over angles 20-70 step 2 and powers 40-100 step 4 (as a fresh `Game` would fire at time 0), the share of aims that end in `water` is at least 0.25, 0.20, 0.10 for steps 0, 1, 2; the start aim (angle 48, power 68) hits on step 0.
  - the shared test player of `tests/bot.js` passes each step.
  - `isNewcomer`: true for null, `{}` and a save with only `seed`, `lang`, `sound` and an untouched run; false for each listed sign on its own, `srGames: 1` included.
  - `career({}).starter === 0`; `career({ srGames: 1 }).starter === 3`; `career({ starter: 2 }).starter === 2`; `career({ starter: 9 })` falls back to the rule; it survives a JSON round trip.
  - `finishStarter`: 3 drinks and 3 supports become 4 and 4, a second call changes nothing, `{ skipped: true }` gives nothing.
- [ ] **Step 2: Run** `node --test tests/starter.test.js`, expect failures.
- [ ] **Step 3: Implement.** Tune distance, bowl `scale`, `guide` and wind until the shares hold. Step 2 uses `urinalLevel` with `BOSS_LAYOUTS`-style `[distance, hole]`, boss variant 0 and `timeLimit` 40; keep the first glance no earlier than 3 s.
- [ ] **Step 4: Run** the file and `tests/levels*.js`, `tests/physics.test.js`, expect pass.
- [ ] **Step 5: Commit** "Add the three Starter stages and who plays them".

### Task 2: Play Starter without touching the career

**Files:** Modify `src/main.js`; test `tests/browser.cjs` (new check `starter`).

**Interfaces - Consumes:** Task 1. **Produces:** `startStarter(step, startPaused = false)`, `starterLosses` (per step, reset on a pass).

- [ ] **Step 1: Test helper.** The shared save helpers of `tests/browser.cjs` (and of the sign-in flow check) write `starter: 3` unless a test sets it, so every existing check still opens on its own stage.
- [ ] **Step 2: Failing check `starter`:** a fresh browser opens on Starter 1; win or lose a step and reload; `run`, `seed`, `best`, `records`, `sr`, `srGames`, `srHist`, `seen`, `bestScore`, `bestStreak`, `attempt` in the save are unchanged throughout; a reload stays on the same step with no penalty note; after step 3 the game is on stage 1 with 4 drinks and 4 supports.
- [ ] **Step 3: Implement.** `bootGame` and `next` go to `startStarter(data.starter)` while `data.starter < 3`. With `game.starter !== undefined`: `finish()` calls neither `recordSr` nor `recordWin` on `data` (practice points = `recordWin` on a `structuredClone` of `data`), advances `data.starter` on a pass and saves; `syncActiveRun`, `rememberStage`, `offerFinishedRun`, `settleAbandoned` and revive do nothing; `retry` replays the step free. Each step starts with `START_ITEMS` drinks and supports. After 2 losses on a step the aim support is on from the start without spending one.
- [ ] **Step 4: Run** `starter`, `desktop`, `touch`, `savedLevels`, `newRunSafety`, expect pass. **Step 5: Commit.**

### Task 3: What the player reads and presses

**Files:** Modify `src/main.js`, `src/dialogs.js`, `src/i18n.js`, `src/ui.css`; test `tests/browser.cjs`.

- [ ] **Step 1: Extend the check:** stage pill reads "Starter 1/3"; coach line shows at the start of each step; skip button at least 44 px high, not overlapping other controls at 320x568, 390x844, 568x320 and 1280x720 in all languages; pressing it while the stream runs or within 600 ms after does nothing; pressed twice quickly it lands on stage 1 once, with 3 drinks.
- [ ] **Step 2: Implement.** Coach lines (they replace `goalHints`' first note, and stay 6 s):
  - 1: "Drag to aim, hold to fire. {goal}% in the bowl to pass." On a mouse/keyboard device use the control names of the existing how-to text.
  - 2: "Wind bends the stream. Aim a little against it."
  - 3: "Boss turns round? Let go! Hit the drain hole."
  Skip button "I know how to play", at the top under the stage pill, away from the fire button. Result card, pass: "Starter 1/3 done", stars, "Practice points: {n}", one button "Next" ("Start the real game" after step 3). Result card, loss: what went wrong as today, one button "Try again", and "Nothing lost, this is practice". No skill rating, streak, share, ranking, revive or New Run on Starter cards. Pause card: "Skip Starter" in place of New Run.
- [ ] **Step 3: Run** the check, `goalHints`, `layout`, `newRunSafety`; look at the screenshots. **Step 4: Commit.**

### Task 4: Sign-in card and accounts

**Files:** Modify `src/main.js`, `src/i18n.js`, `src/ui.css`; test: the sign-in browser flow and `tests/browser.cjs`.

- [ ] **Step 1: Failing checks** (build with `AUTH_REQUIRED=true`): guest finishing step 3 sees the card; "Keep playing without saving" and Escape both go to stage 1 running, with the gift; signing in there goes to stage 1 with the gift and the run belongs to the account; a signed-in player gets no card; a signed-in account whose world score is above 0 leaves Starter: at once if nothing was fired, else after the current step; skipping shows no card; the language menu on the card redraws the same card; with `localStorage` throwing, Starter plays and skips without an error.
- [ ] **Step 2: Implement.** After step 3: `finishStarter(data)`, `start(0, false, false, true)`, then `showAccountGate('starter')`, a new mode: title "Starter cleared!", text "Sign in to save your score and race in the world ranking.", gift line "+1 drink, +1 aim support for your first run", Google button, error and retry as in `login`, language menu, ghost button "Keep playing without saving" (`data-auth="play"`).
- [ ] **Step 3: Run** the sign-in flow, all unit tests and all browser checks. **Step 4: Rebuild `dist/index.html` and commit.**
