# PipiShot — Dialogue & Voice Audit Report (Phase 01)

Generated: `2027-01-02T10:53:31.580Z`

## Totals

| Source | Groups | Total entries (6 langs) |
|---|---:|---:|
| `CHATTER` | 29 | 3817 |
| `SPEECH` | 8 | 1351 |
| `VISIT` (incl. `OFFICE_LINES`) | 53 | 3726 |
| `SCARE_LINES` (replies: 4/lang) | 1 | 84 |
| `trial.bossFinal` | 1 | 6 |
| **Grand Total** | **92** | **8984** |

## Coverage by Language

| Lang | Total Lines |
|---|---:|
| `en` | 1512 |
| `es` | 1497 |
| `zh` | 1510 |
| `ja` | 1489 |
| `pt` | 1487 |
| `id` | 1489 |

## Coverage by Speaker

| Speaker | Lines (6 langs) |
|---|---:|
| `stickman` | 6177 |
| `boss.0` | 485 |
| `colleague.4` | 444 |
| `idead.6` | 360 |
| `boss.2` | 258 |
| `dev.8` | 240 |
| `dev.9` | 180 |
| `snake.15` | 156 |
| `ideas.14` | 144 |
| `elder.13` | 108 |
| `kind.12` | 108 |
| `sleeper.11` | 96 |
| `dev.10` | 84 |
| `voice.dark` | 84 |
| `it.7` | 60 |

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

| Group | Source | Speaker | en | es | zh | ja | pt | id | Total |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `accurate` | chatter | `stickman` | 22 | 22 | 20 | 21 | 21 | 21 | 127 |
| `boss` | chatter | `stickman` | 21 | 21 | 22 | 21 | 21 | 21 | 127 |
| `bossAsk` | chatter | `boss.0` | 24 | 24 | 24 | 23 | 24 | 24 | 143 |
| `bossBlock` | chatter | `stickman` | 21 | 21 | 22 | 20 | 20 | 20 | 124 |
| `confused` | chatter | `stickman` | 22 | 22 | 20 | 21 | 21 | 21 | 127 |
| `dog` | chatter | `stickman` | 21 | 21 | 22 | 20 | 20 | 20 | 124 |
| `dogBlock` | chatter | `stickman` | 20 | 20 | 21 | 20 | 20 | 20 | 121 |
| `drink` | chatter | `stickman` | 21 | 21 | 21 | 20 | 21 | 21 | 125 |
| `drunk` | chatter | `stickman` | 23 | 23 | 22 | 21 | 21 | 21 | 131 |
| `drunkHeavy` | chatter | `stickman` | 21 | 22 | 22 | 21 | 21 | 21 | 128 |
| `ghost` | chatter | `stickman` | 21 | 21 | 22 | 21 | 21 | 21 | 127 |
| `hard` | chatter | `stickman` | 23 | 23 | 22 | 23 | 23 | 23 | 137 |
| `hurry` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `idle` | chatter | `stickman` | 21 | 21 | 21 | 21 | 21 | 21 | 126 |
| `leak` | chatter | `stickman` | 21 | 21 | 22 | 20 | 20 | 20 | 124 |
| `lid` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `lowWater` | chatter | `stickman` | 22 | 22 | 22 | 22 | 22 | 22 | 132 |
| `moodCalm` | chatter | `stickman` | 25 | 25 | 25 | 25 | 25 | 25 | 150 |
| `moodComic` | chatter | `stickman` | 26 | 26 | 26 | 25 | 26 | 26 | 155 |
| `moodHorror` | chatter | `stickman` | 25 | 25 | 25 | 25 | 25 | 25 | 150 |
| `moodOld` | chatter | `stickman` | 24 | 24 | 24 | 24 | 24 | 24 | 144 |
| `moodSad` | chatter | `stickman` | 25 | 25 | 25 | 25 | 25 | 25 | 150 |
| `mop` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `pest` | chatter | `stickman` | 21 | 21 | 22 | 21 | 21 | 21 | 127 |
| `pestBlock` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `quake` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `revive` | chatter | `stickman` | 20 | 20 | 22 | 20 | 20 | 20 | 122 |
| `tauntAim` | chatter | `stickman` | 24 | 24 | 22 | 25 | 25 | 25 | 145 |
| `tauntSelf` | chatter | `stickman` | 24 | 24 | 22 | 23 | 24 | 24 | 141 |
| `speech.bank` | speech | `stickman` | 21 | 21 | 22 | 22 | 21 | 21 | 128 |
| `speech.barely` | speech | `stickman` | 25 | 23 | 24 | 24 | 23 | 23 | 142 |
| `speech.bossBeaten` | speech | `stickman` | 21 | 21 | 21 | 21 | 21 | 21 | 126 |
| `speech.lose` | speech | `stickman` | 42 | 39 | 41 | 41 | 40 | 41 | 244 |
| `speech.nearMiss` | speech | `stickman` | 23 | 22 | 22 | 22 | 22 | 22 | 133 |
| `speech.perfect` | speech | `stickman` | 34 | 31 | 33 | 33 | 32 | 33 | 196 |
| `speech.streak` | speech | `stickman` | 22 | 21 | 22 | 22 | 21 | 21 | 129 |
| `speech.win` | speech | `stickman` | 49 | 43 | 40 | 41 | 40 | 40 | 253 |
| `visit.curlyAsk` | visit | `boss.2` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.curlyBye` | visit | `boss.2` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.devsAsk` | visit | `dev.8` | 12 | 12 | 12 | 12 | 12 | 12 | 72 |
| `visit.devsMeet` | visit | `dev.9` | 16 | 16 | 16 | 16 | 16 | 16 | 96 |
| `visit.devsReply` | visit | `stickman` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.elderAsk` | visit | `elder.13` | 12 | 12 | 12 | 12 | 12 | 12 | 72 |
| `visit.elderBye` | visit | `elder.13` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.elderReply` | visit | `stickman` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.flatColleague` | visit | `colleague.4` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.flatLeader` | visit | `boss.2` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.flatReply` | visit | `stickman` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.gossipFlatter` | visit | `colleague.4` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.gossipPlain` | visit | `dev.8` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.gossipReply` | visit | `stickman` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.gossipSnake` | visit | `dev.8` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.gossipTold` | visit | `dev.10` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.gossipWait` | visit | `dev.9` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.greetBoss` | visit | `stickman` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.greetCaretaker` | visit | `stickman` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.greetColleague` | visit | `stickman` | 8 | 8 | 8 | 8 | 8 | 8 | 48 |
| `visit.greetDevs` | visit | `stickman` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.greetElder` | visit | `stickman` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.greetFlat` | visit | `stickman` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.greetIdead` | visit | `stickman` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.greetIdeas` | visit | `stickman` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.greetIt` | visit | `stickman` | 1 | 1 | 1 | 1 | 1 | 1 | 6 |
| `visit.greetKind` | visit | `stickman` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.greetSleeper` | visit | `stickman` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.greetSnake` | visit | `stickman` | 4 | 4 | 4 | 4 | 4 | 4 | 24 |
| `visit.ideadAsk` | visit | `idead.6` | 47 | 47 | 47 | 47 | 47 | 47 | 282 |
| `visit.ideadBye` | visit | `idead.6` | 7 | 7 | 7 | 7 | 7 | 7 | 42 |
| `visit.ideadFamily` | visit | `idead.6` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.ideadReply` | visit | `stickman` | 16 | 16 | 16 | 16 | 16 | 16 | 96 |
| `visit.ideasAsk` | visit | `ideas.14` | 18 | 18 | 18 | 18 | 18 | 18 | 108 |
| `visit.ideasBye` | visit | `ideas.14` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.ideasReply` | visit | `stickman` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.itSet` | visit | `it.7` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.kindAsk` | visit | `kind.12` | 12 | 12 | 12 | 12 | 12 | 12 | 72 |
| `visit.kindBye` | visit | `kind.12` | 6 | 6 | 6 | 6 | 6 | 6 | 36 |
| `visit.kindReply` | visit | `stickman` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.plotAsk` | visit | `boss.2` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.plotCalm` | visit | `boss.2` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.plotNo` | visit | `colleague.4` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.plotOT` | visit | `boss.2` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.plotYes` | visit | `colleague.4` | 5 | 5 | 5 | 5 | 5 | 5 | 30 |
| `visit.sleeperAsk` | visit | `sleeper.11` | 16 | 16 | 16 | 16 | 16 | 16 | 96 |
| `visit.snakeAsk` | visit | `snake.15` | 16 | 16 | 16 | 16 | 16 | 16 | 96 |
| `visit.snakeBye` | visit | `snake.15` | 10 | 10 | 10 | 10 | 10 | 10 | 60 |
| `visit.snakeReply` | visit | `stickman` | 12 | 12 | 12 | 12 | 12 | 12 | 72 |
| `visit.visitBossAsk` | visit | `boss.0` | 42 | 42 | 42 | 42 | 42 | 42 | 252 |
| `visit.visitBye` | visit | `boss.0` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `visit.visitColleagueAsk` | visit | `colleague.4` | 42 | 42 | 42 | 42 | 42 | 42 | 252 |
| `visit.visitReply` | visit | `stickman` | 44 | 44 | 44 | 42 | 42 | 42 | 258 |
| `scare.lines` | scare | `voice.dark` | 14 | 14 | 14 | 14 | 14 | 14 | 84 |
| `trial.bossFinal` | trial | `boss.0` | 1 | 1 | 1 | 1 | 1 | 1 | 6 |
