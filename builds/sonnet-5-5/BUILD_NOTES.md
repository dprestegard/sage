# Build notes

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`)
- **Effort:** high (reasoning effort setting used for this build)
- **Plan:** v3, `plans/plan-v3-focus-weapons.md`
- **Started:** 2026-11-27
- **Finished:** 2026-11-27 (first pass, not yet play-tested by a person)

No other build folder was read or imported from.

## Run it
```powershell
python -m http.server 8157 --directory builds/sonnet-5-5
```
Or use the `sage-sonnet-5-5` entry in `.claude/launch.json`. `?seed=N` repeats a run. `?debug` exposes test hooks as `window.__sage`.

## What the user told this build (read this before comparing builds)
The prompt allowed an interview, so these answers shaped this build only. Give other agents the same answers for a like-for-like comparison.

| Question | Answer |
|---|---|
| How forgiving? | **Relaxed start.** Levels 1–2 calm and teaching both weapons; a first-time player usually reaches level 4 or later; runs of about 10 minutes. |
| Humor and feedback? | **Strangelove farce.** Loud recurring characters on big cards at key moments, plus short callouts on the scope that react to the player. |
| Slow down while the menu is open? | **No, full speed**, as the plan says. |
| How to deal with machine trouble? | **One-key triage.** Limited crews; choose which fault first, or ride it out. |

## Build order progress
- [x] 1. Loop, scaled canvas, palette
- [x] 2. Scope, sweep, blips, track tag, pop-up menu, keyboard shortcuts
- [x] 3. Units, both weapons, fast high-altitude bomber, cities, lose state
- [x] 4. Director: waves and difficulty ramp
- [x] 5. Scope-edge alerts and threatened-city markers
- [x] 6. Audio synth and sound effects
- [x] 7. Title and after-action report, characters, text, score, juice
- [x] 8. Upgrades with vectorscope card art
- [x] 9. Machine trouble

## Modules
The plan's list, plus `fx.js` (explosions, callouts, shake), `panel.js` (side console) and `screens.js` (title, cards, pause, report). `units.js`, `director.js` and `machine.js` use no DOM, so the whole game also runs headless in Node. That is how the budget numbers below were measured.

The renderer writes palette indices into a framebuffer, so only the four colors can reach the screen. Scaling is a whole number of **device** pixels when 2x or more fits, so Windows display scaling (125%, 150%) stays crisp.

## How the weapons differ
| | F-102 | BOMARC |
|---|---|---|
| Speed (px/s) | 12 | 44 |
| Reach | Whole scope | 98 px from one of 3 sites |
| Supply | 4 airframes, 12 s rearm | Stock of 4, one back every 24 s |
| Doubtful tracks | Visual ID first. Shoots only real bombers | Kills whatever it was aimed at |
| After launch | Recall or retarget | No recall |
| Fast bomber | Climbs, falls behind, gives up with a joke | Kills it |

F-106 flies at 24 px/s and catches fast bombers. It has **no Genie rocket**, so it stays the careful tool next to the Hercules, which kills everything within 24 px (82 px/s).

**IFF** answers in 0.25 s with `FRIEND`, `NO REPLY` or `GARBLED`. About 18% of bombers and 20% of airliners are honestly `GARBLED`, which gives the fighter a job even when nothing is broken. About a third of airliners are landing at a city, so an unidentified airliner can light a city marker.

## How the machine trouble item was handled
All confusion comes from these events. There is no background noise that misleads.

| Key | Subsystem | Warning (4 s) | Effect on the sky | Burns out | Repair |
|---|---|---|---|---|---|
| Q | Vacuum tubes | Crackle, flickering tube | Sweep 1.85x slower. From level 3 also position jitter | 30 s | 7 s |
| W | Core memory | Parity beeps, core plane sparkles | Levels 1–2: IFF lies **or** ghosts (they alternate). Level 3+: both | 30 s | 8 s |
| E | Modem links (24 sites) | Modem squeal, dotted wedge shows where | A wedge of the scope goes blind | 34 s | 6 s, 35% chance of a busy signal (+4 s) |

- **Triage:** `Q` / `W` / `E`, a click on the corner chip, or `Space` for the worst one. One crew, then a 5 s coffee break. A crew sent during the warning cuts the effect short.
- **Cost:** crew time, while the effect carries on, plus a line on the money report. Input is never locked.
- **On the scope:** dashed ring around the rim, banner naming the key, a chip in the bottom-left corner with repair progress.
- **Schedule:** first warning at 34–41 s. Minimum gap between warnings is 52 / 48 / 43 / 37 s at levels 1–4 and 30 s from level 5, plus up to 7 s. Never two at once in levels 1–2, never more than two later. The three subsystems are drawn from a shuffled bag.
- The first fault of each type opens a briefing card that pauses the game.

## Upgrades (pool of 13)
The seven required ones, plus six of mine:

| Upgrade | Effect |
|---|---|
| Industrial Percolator | Repair crews work 40% faster |
| Missile Appropriation | +2 missile capacity, restock 30% faster |
| Alert Hangars | Interceptors rearm twice as fast |
| Long Phosphor | Longer trails and a heading line on every track |
| Ground Observer Corps | Tracks near a city are visually identified for free |
| Crate of Spare Tubes | Tube faults last half as long and never jitter |

Nike Hercules and F-106 have 2.2x draw weight. In 3,000 simulated sequences, one of them appeared at the level 3 break 73% of the time.

## Difficulty
- Per level: bomber spawn rate x1.075, speed x1.065 (inside the 5–8% budget).
- Level 1: one bomber per 14.5 s at 2.6 px/s.
- A raid of three delays the next spawn three intervals, so raids don't raise the rate.
- Every bomber's course is picked so it takes at least 25 s to reach its city (31 s for the first).

## Departures from the plan
- **`GARBLED` is a third IFF answer.** It says "I don't know" rather than giving a wrong answer, so I don't count it as one of the confusion effects limited in levels 1–2. It does appear alongside them.
- **An IFF `FRIEND` heading for a city** gets no marker until it is 11 s out, because IFF can lie.
- **Cards pause the game:** a short intro, the first fast bomber, first raid, first nuclear blast, first fault of each type, every airliner shot down and every city hit. This follows "or the game pauses while they show".
- **Bright green off the scope:** cards, the pick screen, the title and the report use it for text and portraits. On the scope it is used for blips, the tag and menu, and the split-second core of an explosion.

## Verification (2026-11-27)
**In the browser**, using real clicks and keys for basic play and scripted setups for the rest:
- Only the 4 palette colors on the canvas. 2x device-pixel scaling at 125% display scaling.
- Clicked a blip, then the menu's missile row. Tab and `2` also work.
- The menu never covered its blip and stayed in the scope area at all 15,621 blip positions tried.
- With IFF corrupted, an airliner read `NO REPLY`; the F-102 identified it and held fire.
- Recall works. An F-102 failed on a fast bomber; a BOMARC killed one. IFF took 0.27 s measured at frame steps.
- A bomber from the lower half raised the city ring, countdown and edge arc. This found the coaching hint covering the bottom edge alert, now fixed.
- A Hercules blast killed a raid of three, an airliner and a fighter inside the radius; the bomber outside and the cities were untouched.
- Nike Hercules and F-106 cards traced, then labeled.
- Lost city newsreel, after-action report and restart work.
- On the final code, a keyboard-only scripted player reached level 13 (12.7 min) with no city lost, saw all three subsystems and took 12 upgrades.
- On the final code, 62,853 random clicks and keys over 35 runs, up to level 17 with all 13 upgrades: no errors.

**Headless simulations** (200 five-minute runs unless noted):
- Director output held at each level for a long run: rate x1.070–1.079 and speed x1.064–1.066 per level (levels 1–12). Single 60 s levels vary more because they only hold 4–6 bombers.
- Shortest bomber travel time 25.6 s. No fast bomber before level 3, no raid before level 4.
- Earliest machine warning 34.1 s. Shortest gap 30.1 s. No overlapping confusion effects in levels 1–2.
- All three subsystems were in the first three faults in 191/200 runs. Misses come from Microwave Relays absorbing a modem fault.

Survival over 60 seeds, scripted operators:

| Operator | Seconds per action | Median run | First city lost (10th percentile) |
|---|---|---|---|
| Does nothing | – | 1.5 min | 0.7 min |
| Slow, never repairs | 7 | 14.4 min | 6.1 min |
| Casual | 4.5 | 19.8 min | 17.3 min |
| Sharp | 2 | over 25 min (simulation limit) | – |

All airliner kills by these operators came from Hercules blasts, which they fire without checking the circle.

## Known issues and open questions
- **Balance needs a human play-test.** The scripted operators never misread a tag or hunt for a blip, so people should do worse than the table shows. I expect about 10 minutes for a new player, but nobody has confirmed it. If runs go long, lower `RAMP.interval` in `director.js`.
- **Sound has not been listened to.** The audio context starts on the first click and nothing errors, but levels and tunes are unjudged.
- A full level using only the mouse has not been played by hand.
- In dense spots the pop-up menu can cover a nearby city or another blip. It never covers its own.
- Below 2x, fractional scaling makes pixels slightly uneven (allowed by the plan).
