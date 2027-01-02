# PipiShot — Dialogue & Voice Audit Report (Phase 01)

Generated: `2027-01-02T14:51:18.815Z`

## Totals

| Source | Groups | Total entries (3 langs) |
|---|---:|---:|
| `CHATTER` | 29 | 1925 |
| `SPEECH` | 8 | 683 |
| `VISIT` (incl. `OFFICE_LINES`) | 53 | 1866 |
| `SCARE_LINES` (replies: 4/lang) | 1 | 42 |
| `trial.bossFinal` | 1 | 3 |
| **Grand Total** | **92** | **4519** |

## Coverage by Language

| Lang | Total Lines |
|---|---:|
| `en` | 1512 |
| `es` | 1497 |
| `zh` | 1510 |

## Coverage by Speaker

| Speaker | Lines (3 langs) |
|---|---:|
| `stickman` | 3115 |
| `boss.0` | 243 |
| `colleague.4` | 222 |
| `idead.6` | 180 |
| `boss.2` | 129 |
| `dev.8` | 120 |
| `dev.9` | 90 |
| `snake.15` | 78 |
| `ideas.14` | 72 |
| `elder.13` | 54 |
| `kind.12` | 54 |
| `sleeper.11` | 48 |
| `dev.10` | 42 |
| `voice.dark` | 42 |
| `it.7` | 30 |

## Unmapped Categories

_None — every category is mapped to a speaker._

## Notes & Special Timing Constraints

- **IT Man (`it.7`)**: 4 lines separated by `|` emitted one by one with `IT_SILENCE = 1s`, `IT_STEP = 0.9s`.
- **Group visits (`devs`, `flatter`)**: speaker IDs assigned per script beat (`by` index in `CASTS`).
- **Win / Perfect speech**: `endSpeech()` may upgrade to `perfect` once airborne drops settle — audio must play only once on final verdict.
- **Ghost / Voice in the dark (`scare-lines.js`)**: selected deterministically per scare `h.from`, must fire once per event, never per render frame.
- **3 AM Silent Mode**: intentionally silent except when family wakes up; preserve intentional silence.
- **Starter Coach**: `COACH_SECONDS` window suppresses low-priority chatter.
- **Game physics/timers**: voice playback must never delay timers, boss block duration, or physics.

## Groups Inventory

| Group | Source | Speaker | en | es | zh | Total |
|---|---|---|---:|---:|---:|---:|
| `accurate` | chatter | `stickman` | 22 | 22 | 20 | 64 |
| `boss` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `bossAsk` | chatter | `boss.0` | 24 | 24 | 24 | 72 |
| `bossBlock` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `confused` | chatter | `stickman` | 22 | 22 | 20 | 64 |
| `dog` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `dogBlock` | chatter | `stickman` | 20 | 20 | 21 | 61 |
| `drink` | chatter | `stickman` | 21 | 21 | 21 | 63 |
| `drunk` | chatter | `stickman` | 23 | 23 | 22 | 68 |
| `drunkHeavy` | chatter | `stickman` | 21 | 22 | 22 | 65 |
| `ghost` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `hard` | chatter | `stickman` | 23 | 23 | 22 | 68 |
| `hurry` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `idle` | chatter | `stickman` | 21 | 21 | 21 | 63 |
| `leak` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `lid` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `lowWater` | chatter | `stickman` | 22 | 22 | 22 | 66 |
| `moodCalm` | chatter | `stickman` | 25 | 25 | 25 | 75 |
| `moodComic` | chatter | `stickman` | 26 | 26 | 26 | 78 |
| `moodHorror` | chatter | `stickman` | 25 | 25 | 25 | 75 |
| `moodOld` | chatter | `stickman` | 24 | 24 | 24 | 72 |
| `moodSad` | chatter | `stickman` | 25 | 25 | 25 | 75 |
| `mop` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `pest` | chatter | `stickman` | 21 | 21 | 22 | 64 |
| `pestBlock` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `quake` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `revive` | chatter | `stickman` | 20 | 20 | 22 | 62 |
| `tauntAim` | chatter | `stickman` | 24 | 24 | 22 | 70 |
| `tauntSelf` | chatter | `stickman` | 24 | 24 | 22 | 70 |
| `speech.bank` | speech | `stickman` | 21 | 21 | 22 | 64 |
| `speech.barely` | speech | `stickman` | 25 | 23 | 24 | 72 |
| `speech.bossBeaten` | speech | `stickman` | 21 | 21 | 21 | 63 |
| `speech.lose` | speech | `stickman` | 42 | 39 | 41 | 122 |
| `speech.nearMiss` | speech | `stickman` | 23 | 22 | 22 | 67 |
| `speech.perfect` | speech | `stickman` | 34 | 31 | 33 | 98 |
| `speech.streak` | speech | `stickman` | 22 | 21 | 22 | 65 |
| `speech.win` | speech | `stickman` | 49 | 43 | 40 | 132 |
| `visit.curlyAsk` | visit | `boss.2` | 14 | 14 | 14 | 42 |
| `visit.curlyBye` | visit | `boss.2` | 6 | 6 | 6 | 18 |
| `visit.devsAsk` | visit | `dev.8` | 12 | 12 | 12 | 36 |
| `visit.devsMeet` | visit | `dev.9` | 16 | 16 | 16 | 48 |
| `visit.devsReply` | visit | `stickman` | 8 | 8 | 8 | 24 |
| `visit.elderAsk` | visit | `elder.13` | 12 | 12 | 12 | 36 |
| `visit.elderBye` | visit | `elder.13` | 6 | 6 | 6 | 18 |
| `visit.elderReply` | visit | `stickman` | 10 | 10 | 10 | 30 |
| `visit.flatColleague` | visit | `colleague.4` | 8 | 8 | 8 | 24 |
| `visit.flatLeader` | visit | `boss.2` | 8 | 8 | 8 | 24 |
| `visit.flatReply` | visit | `stickman` | 10 | 10 | 10 | 30 |
| `visit.gossipFlatter` | visit | `colleague.4` | 14 | 14 | 14 | 42 |
| `visit.gossipPlain` | visit | `dev.8` | 14 | 14 | 14 | 42 |
| `visit.gossipReply` | visit | `stickman` | 8 | 8 | 8 | 24 |
| `visit.gossipSnake` | visit | `dev.8` | 14 | 14 | 14 | 42 |
| `visit.gossipTold` | visit | `dev.10` | 14 | 14 | 14 | 42 |
| `visit.gossipWait` | visit | `dev.9` | 14 | 14 | 14 | 42 |
| `visit.greetBoss` | visit | `stickman` | 8 | 8 | 8 | 24 |
| `visit.greetCaretaker` | visit | `stickman` | 6 | 6 | 6 | 18 |
| `visit.greetColleague` | visit | `stickman` | 8 | 8 | 8 | 24 |
| `visit.greetDevs` | visit | `stickman` | 6 | 6 | 6 | 18 |
| `visit.greetElder` | visit | `stickman` | 5 | 5 | 5 | 15 |
| `visit.greetFlat` | visit | `stickman` | 6 | 6 | 6 | 18 |
| `visit.greetIdead` | visit | `stickman` | 6 | 6 | 6 | 18 |
| `visit.greetIdeas` | visit | `stickman` | 5 | 5 | 5 | 15 |
| `visit.greetIt` | visit | `stickman` | 1 | 1 | 1 | 3 |
| `visit.greetKind` | visit | `stickman` | 5 | 5 | 5 | 15 |
| `visit.greetSleeper` | visit | `stickman` | 5 | 5 | 5 | 15 |
| `visit.greetSnake` | visit | `stickman` | 4 | 4 | 4 | 12 |
| `visit.ideadAsk` | visit | `idead.6` | 47 | 47 | 47 | 141 |
| `visit.ideadBye` | visit | `idead.6` | 7 | 7 | 7 | 21 |
| `visit.ideadFamily` | visit | `idead.6` | 6 | 6 | 6 | 18 |
| `visit.ideadReply` | visit | `stickman` | 16 | 16 | 16 | 48 |
| `visit.ideasAsk` | visit | `ideas.14` | 18 | 18 | 18 | 54 |
| `visit.ideasBye` | visit | `ideas.14` | 6 | 6 | 6 | 18 |
| `visit.ideasReply` | visit | `stickman` | 10 | 10 | 10 | 30 |
| `visit.itSet` | visit | `it.7` | 10 | 10 | 10 | 30 |
| `visit.kindAsk` | visit | `kind.12` | 12 | 12 | 12 | 36 |
| `visit.kindBye` | visit | `kind.12` | 6 | 6 | 6 | 18 |
| `visit.kindReply` | visit | `stickman` | 10 | 10 | 10 | 30 |
| `visit.plotAsk` | visit | `boss.2` | 5 | 5 | 5 | 15 |
| `visit.plotCalm` | visit | `boss.2` | 5 | 5 | 5 | 15 |
| `visit.plotNo` | visit | `colleague.4` | 5 | 5 | 5 | 15 |
| `visit.plotOT` | visit | `boss.2` | 5 | 5 | 5 | 15 |
| `visit.plotYes` | visit | `colleague.4` | 5 | 5 | 5 | 15 |
| `visit.sleeperAsk` | visit | `sleeper.11` | 16 | 16 | 16 | 48 |
| `visit.snakeAsk` | visit | `snake.15` | 16 | 16 | 16 | 48 |
| `visit.snakeBye` | visit | `snake.15` | 10 | 10 | 10 | 30 |
| `visit.snakeReply` | visit | `stickman` | 12 | 12 | 12 | 36 |
| `visit.visitBossAsk` | visit | `boss.0` | 42 | 42 | 42 | 126 |
| `visit.visitBye` | visit | `boss.0` | 14 | 14 | 14 | 42 |
| `visit.visitColleagueAsk` | visit | `colleague.4` | 42 | 42 | 42 | 126 |
| `visit.visitReply` | visit | `stickman` | 44 | 44 | 44 | 132 |
| `scare.lines` | scare | `voice.dark` | 14 | 14 | 14 | 42 |
| `trial.bossFinal` | trial | `boss.0` | 1 | 1 | 1 | 3 |
