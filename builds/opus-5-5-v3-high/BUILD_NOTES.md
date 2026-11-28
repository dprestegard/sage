# Build notes

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Effort:** high (reasoning effort setting used for this build)
- **Plan:** v3, `plans/plan-v3-focus-weapons.md`
- **Started:** 2026-11-27
- **Finished:** 2026-11-27 (first pass; checked by scripts and in the browser, not yet play-tested by a person)
- **Folder:** `builds/opus-5-5-v3-high`. A fresh build from `_template`, next to the medium-effort `opus-5-5-v3`, so both stay playable.

## Run it
```powershell
python -m http.server 8163 --directory builds/opus-5-5-v3-high
```
Or use the `sage-opus-5-5-v3-high` entry in `.claude/launch.json`. `?seed=N` repeats a run, `?level=N` starts at a later level, and `?debug` exposes test hooks as `window.__sage`.

## How this build relates to the others (read this before comparing)
- **Inspiration from sonnet-5-5, by request.** The user asked this build to take inspiration from the Sonnet 5.5 build. That overrides the README rule against reading other build folders, for that one folder only. I read its `BUILD_NOTES.md` and skimmed its `screens.js`, `fx.js` and the start of `text.js`, and briefly ran it. **No code was copied or imported.** Every module here was written from scratch. Ideas I took on purpose: a framebuffer of palette indices (so only 4 colors can reach the screen), whole-number scaling in device pixels, headless simulation modules, pausing teaching cards, a corner of the panel for crews, and the plain `NO REPLY` / `GARBLED` / `FRIEND` IFF vocabulary.
- **Interview answers.** I offered an interview, but the user dismissed the question dialog and pointed me at the Sonnet build instead, so this build reuses the answers recorded in Sonnet's notes: relaxed start, Strangelove farce (loud recurring characters plus callouts on the scope), full game speed while the menu is open, and one-key machine triage.
- I also read the top lines of `opus-5-5`'s and `opus-5-5-v3`'s notes to add an **Effort** line to them (medium) and to Sonnet's (high). Nothing else in those folders was read or changed.

## Build order progress
- [x] 1. Loop, 480x300 scaled canvas, palette and dither
- [x] 2. Scope, sweep, persistence, blips; click to select, track tag, pop-up menu, keyboard shortcuts
- [x] 3. Units and both weapons (visual ID, recall and divert, fast high-altitude bomber), intercepts, cities, lose state
- [x] 4. Director: waves, friendly/hostile mix, ramp within budget
- [x] 5. Scope-edge alerts and threatened-city markers
- [x] 6. Audio synth and sound effects
- [x] 7. Title, after-action report, characters, satire, score, juice
- [x] 8. Upgrades between levels, Nike Hercules, F-106, vectorscope card art
- [x] 9. Machine trouble

## Modules
The plan's layout, plus:
- `src/config.js`: screen and scope geometry, palette indices, all tuning numbers (`TUNE`), math helpers, seeded RNG. No DOM.
- `src/fx.js`: explosion blooms, the nuclear flash, rings, scope callouts, screen shake.
- `src/panel.js`: side console, doomsday clock, and the teletype (prints character by character).
- `src/screens.js`: title, character / newsreel / scandal cards, pause, after-action report.

`units.js`, `director.js`, `machine.js` (and `scope.js` for painting) run headless under Node. That is how the numbers below were measured.

## How it plays
- **Screen:** the scope is a 141 px circle on the left 300x300 square; the console is on the right. Palette: near-black green, dim green, bright green, amber.
- **Phosphor:** the sweep (4 s per turn) burns a short dithered afterglow into a separate **dim-only** buffer, so the beam, rings, ticks, snow and blind-sector hatching can never reach bright. Blips are bright: a filled radius-3 diamond (25 px) for anything not answering `FRIEND`, and a 21 px rounded square for `FRIEND` / visually identified airliners. A blip stays solid for 60% of a turn, then dithers out by 94%, and keeps 3 earlier paints as a fading trail. Tracks over 55,000 ft get a small caret above the blip once interrogated. Own fighters and missiles are amber and drawn live.
- **Eyes on the scope:** click a blip (12 px light-gun radius) or press `Tab`. A box opens beside it with the tag (track number and IFF; knots and altitude, amber with `!` when too high for an F-102; visual ID or fighter status) and the menu (`1 F-102`, `2 BOMARC`, `R RECALL` when a fighter is on it, `CLOSE`). Disabled rows say why (`RANGE`, `EMPTY`, `NONE`); `DIVERT` means no fighter is on the ground, so the nearest airborne one will be diverted. The box tries eight positions around the blip and keeps the last one that worked, so it does not jump about. It always stays inside the glass, never covers the blip, and has a leader line back to it. IFF answers in 0.22 s, automatically on a track's first paint and again whenever you select it.
- **Keys:** `1`/`F` fighter, `2`/`B` missile, `R` recall, `Tab`/`Shift+Tab` cycle tracks, `Esc` or right-click deselect, `X` repair crew, `K` kick the cabinet, `H` Moscow hotline (if bought), `P` pause, `M` mute. All of them are on the title screen.
- **Fighters on the scope:** click an airborne fighter to select it (tag + `R RECALL`), then click any track to divert it there.
- **Cities:** six of them. Lose three and the run ends. A city a non-friendly track is heading for gets an amber ring with its ETA in seconds (solid under 10 s), and the rim of the scope flashes an amber arc at the **bearing the threat is coming from**, labelled `CITY ETA`. So a bomber from the south is as loud as one from the north. A klaxon sounds once per track at 13 s. A track answering `FRIEND` only lights the ring inside 9 s, because IFF can lie.
- **Score:** 2 points per second survived, +100 per bomber, +300 per fast bomber, +50 per bomber for nuclear multi-kills; −1500 per airliner, −500 per lost city, −50 per flock of geese.

## How the weapons differ
| | F-102 | BOMARC |
|---|---|---|
| Speed (px/s) | 9 | 42 |
| Reach | Whole scope | 104 px from one of 3 sites |
| Supply | 2 bases x 2 airframes, 11 s rearm | Shared stock of 4, one back every 23 s |
| Doubtful tracks | Visual ID on arrival. Shoots only real bombers; airliners and geese get waved off, ghosts vanish | Kills whatever it was aimed at |
| After launch | Recall or divert at any time | No recall |
| Fast high bomber | Reaches it, climbs, stalls at 54,000 ft and falls behind for 3 s with a "CAN'T CLIMB!" callout and a sad slide on the speaker, then heads home | Kills it |

- **F-106:** 15.5 px/s, ceiling 70,000 ft, catches fast bombers, keeps visual ID and recall. **No Genie rocket**: it stays the careful weapon next to the Nike.
- **Nike Hercules:** 74 px/s, 128 px reach, W31 blast radius 23 px that kills **everything** inside: bombers, airliners (scandal), geese, ghosts and our own airborne fighters. Cities are never harmed. A whole-scope amber flash for a quarter second, a fireball and shock ring, and a "RAID BUSTED xN" callout.
- **Geese (my addition):** a slow, wobbly, low track (about 40 kt, 3,000 ft) that answers `NO REPLY`. It is not a machine fault, just honest doubt from level 1. Reading the tag (or sending a fighter) is the answer.
- **Honest `GARBLED`:** 16% of bombers and 18% of airliners have weak transponders. It means "don't know", not a wrong answer, so it gives the fighter a job before any machine trouble.

## How the machine trouble item was handled
All misleading confusion (wrong IFF, ghosts, jitter, blind sectors) comes from these events. Nothing misleads in the background.

| Subsystem | Warning (4 s, on the scope and in sound) | Effect on the sky (28 s unless fixed) | Repair |
|---|---|---|---|
| Vacuum tubes | Crackle and a hum; dashed amber ring chasing round the rim; "TUBE FLICKERING" banner | Sweep 1.8x slower (blips linger, the picture updates less often) with dim snow. From level 3 also ±2.5 px position jitter | 7 s |
| Core memory | Five parity beeps; "PARITY ALARM" | Levels 1–2 alternate: **either** IFF lies (55% of tracks swap `FRIEND` ↔ `NO REPLY`) **or** ghost tracks appear mid-scope and fly at cities. Level 3+: both. Every track is asked again when the effect lands and when it clears | 8 s |
| Modem links (24 sites, ticks round the rim) | Modem squeal; "MODEM SQUEAL" | 4 sites drop and a 60° wedge goes blind: hatched dim, labelled `NO DATA`, its rim ticks flashing amber. Tracks in it are not painted (missiles and fighters still work) | 6 s, 30% chance of a busy signal (+4 s) |

- **Repairs cost time, never input:** `X` (or clicking a banner) sends a crew to the worst fault, active faults first. One crew (two with an upgrade). The effect carries on while they work. Each repair is $4,200 on the report. A crew sent during the warning can stop the fault before it lands.
- **Kick the cabinet (my flair):** `K` gambles on the worst fault, once per fault. 40% it clears at once; otherwise it lasts 6 s longer and Cpl. Fizz is upset. Costs $11 (one boot, scuffed).
- **On the scope, not the panel:** banners at the top of the glass name the fault, its countdown and crew progress, and are clickable. The rim ring chases during warnings. The panel repeats it as three lamps.
- **Schedule:** first warning between 32 and 40 s. The gap after each warning is 50 / 45 / 38 / 33 s at levels 1–4, then 28 s, plus 0–8 s. In levels 1–2 only one fault at a time, so at most one confusion effect at a time; from level 3, up to two. Subsystems come from a shuffled bag, so all three appear early. The first fault of each kind opens a maintenance card (pauses) that explains it.

## Upgrades (pool of 13)
Pick 1 of 3 at every level break (the game is paused). Each upgrade can be taken once. Nike Hercules and F-106 can only appear from the level 3 break and carry 2.2x draw weight. In 3,000 simulated sequences one of them was in the level 3 offer 73% of the time.

The seven required ones, plus six of mine:

| Upgrade | Effect | Memo from |
|---|---|---|
| Texas Towers | Unidentified tracks show a dotted course line 14 s ahead | General |
| Ground Observer Corps | Anything within 30 px of a living city is visually identified for free (and ghosts there vanish) | General |
| Defense Bond Drive | +2 missile stock, restock 30% faster | Senator |
| Alert Hangars | One more interceptor at each base; rearm twice as fast | General |
| Mandatory Overtime | Repair crews work 40% faster | Tech |
| Moscow Hotline | Once per level, `H` turns every bomber back for 6 s | General |

**Vectorscope art:** every card traces its drawing with a bright beam dot, stroke by stroke, with a dim halo on fresh lines (the afterglow) that settles to a bright line. The beam blanks between strokes. Nike Hercules (four-rocket booster with fins, interstage, sustainer with fins and canards, crossed W31 section, nose cone) and F-106 (area-ruled fuselage pinched at the wing, canopy, intake, squared-off tail, delta wing in light perspective) are big side views traced in 1.7 s, then labels pop in one by one: `4-ROCKET BOOSTER`, `SUSTAINER`, `W31`, `MACH 3.65`, and `AREA RULE`, `DELTA WING`, `MACH 2.3`. The other eleven get small icons traced in 1.2 s (radar dome, transponder, two crewmen, pamphlet, microwave tower, offshore platform, binoculars, bond certificate, hangar, clock, telephone). The three cards start 0.15 s apart, and you can pick before they finish.

## Difficulty
- Per level: bomber slot rate x1.07 and speed x1.06 (inside the 5–8% budget). The ramp keeps growing until level 30.
- Level 1: one bomber about every 14.5 s at 2.7 px/s (about 400 kt). The first bomber appears 6 s in and has at least 31 s to its city.
- Every bomber's course is plotted so it needs at least 25 s to reach its city through level 4. After that the floor eases by 1 s per level to 18 s. Fast bombers always keep 25 s; they come in from the far side and cross the whole scope.
- Fast high bombers from level 3 (one at a time until level 6, two until 10, then three). Raids from level 4: 3 bombers, 4 from level 8, sometimes 5 from level 12. A raid of n uses n slots, so raids add lumps without raising the average rate.
- DEW Line adds 8 s to every bomber's minimum travel time.

## Satire and juice
- **Cast:** Gen. T.J. "Thunder" Brasswell (gung-ho), Cpl. Norbert Fizz (nervous tube tech), Sen. Homer Pennywhistle (budget), Mr. Dale Voss of Amalgamated Computing (contractor), plus Capt. "Skip" O'Malley on the radio. Each has a pixel portrait and a voice in the teletype and on cards. Lines come from shuffled decks so they rarely repeat.
- **Cards (pause the game):** the intro orders, the first fast bomber, the first raid, the first fault of each kind, every airliner shot down (scandal card with marching ants), and every lost city (newsreel card with running film sprockets, after a 0.8 s shake).
- **On the scope:** an explosion flash and bloom with debris for kills, callouts that react to what you did (`SPLASH +100`, `VIS: AIRLINER`, `NO CONTACT: GHOST`, `CAN'T CLIMB!`, `THAT WAS GEESE`, `DUCKED AND COVERED!`, `OWN FIGHTER LOST`), rings for visual IDs, a light-gun reticle and a flash ring where you click.
- **Doomsday clock (my flair):** a little clock in the console shows minutes to midnight. It starts at 7, falls with lost cities, airliners, hits and nuclear blasts, and creeps back with kills. It ends up on the report.
- **Sound:** title march, Taps-style game-over tune, level fanfare, klaxon, a trilled 1950s desk phone (memos every minute or so and at each level break), jet-spool hiss for the F-102, crack and ramjet shriek for BOMARC, four booster thumps and a roar for Nike, sad trombone for scandals, a descending slide for "can't climb", teletype ticks, and tube crackle, parity beeps, modem squeal and busy signal for the machine. A compressor keeps it loud without clipping.
- **After-action report:** "Classified: top secret. If found, please do not read." Time and level, bombers by weapon, fast bombers, airliners, geese, ghosts, visual IDs, F-102 ceiling embarrassments, own fighters vaporized, sorties and missiles, repairs and kicks, cities misplaced, money spent (every launch, repair, kick and settlement has a price), the doomsday clock, the final score, four medals (always the Distinguished Sitting Medal), a closing verdict from one of the cast, and a "RELIEVED OF COMMAND" stamp that slams down.

## Departures from the plan
- **`GARBLED` and geese are honest doubt,** not machine faults, so they are not counted against the "one confusion effect at a time" rule in levels 1–2. They do appear alongside faults.
- **Cards pause the game** (intro, first fast bomber, first raid, first fault of each kind, every airliner, every lost city). This follows "or the game pauses while they show". The nuclear flash lasts 0.28 s and does not pause.
- **The 25 s travel floor holds through level 4, then eases to 18 s by level 11.** I read the plan's first-threat rule as protecting new players. Applying it to every bomber all game made long runs too easy (see the simulation below). Fast bombers keep 25 s throughout.
- **Bright green off the scope:** cards, the pick screen, the title, the report and the console use it for text and portraits. On the scope, bright is only used for blips, their trails, the tag and menu text, and the split-second core of an explosion.
- **Six cities rather than an unspecified number.** Losing three ends the run, as the plan says.

## Verification (2026-11-27)
**In the browser (built-in preview, real clicks and keys, plus `?debug` hooks to skip time):**
- The displayed canvas holds exactly 4 colors (`#0a120d`, `#266642`, `#aaffbe`, `#ffb23e`) at 2x device-pixel scaling on a 125% display.
- Title → warm-up click (title tune) → start → intro card → play. Clicked a blip with the light gun; the tag and menu opened beside it; clicked the menu's `1 F-102` row and a fighter launched.
- Keyboard only: `Tab`, `Tab`, `1` launched a fighter, `R` recalled it, `Tab`, `2` fired a BOMARC, `Esc` deselected, `P` paused, `M` muted.
- With the core corrupted, a bomber's tag read `FRIEND` (the lie) on the scope.
- Firing a BOMARC at an airliner gave the scandal card and −1500 points.
- A bomber flying in from the south rim lit the city's ETA ring and a rim alert at bearing 3.07 rad (south).
- Lost city: shake, then the newsreel card. Pick screen: Nike Hercules and F-106 traced stroke by stroke, then labelled. The after-action report, medals and stamp render.
- Found and fixed while testing: the selection dropped once per sweep, just before the repaint; the launch event's `type` was being overwritten; north-side rim labels hid under the machine banners; the menu rows were too small a target (now 8 px).

**Headless (Node, scripts in the session scratchpad):**
- Weapons: corrupt core makes an airliner read `NO REPLY`; the F-102's visual ID shows `AIRLINER` and holds fire; IFF Mark X keeps IFF honest; recall works; the F-102 fails on a fast bomber and goes home; a BOMARC kills it; the F-106 kills it; a Nike blast kills a raid of 3, an airliner and an own fighter inside the radius, spares a bomber outside it and does no city damage; Duck and Cover absorbs a hit; IFF answers in 0.23 s.
- Upgrades: over 3,000 seeded sequences × 14 breaks, Nike/F-106 were never offered before the level 3 break and no upgrade was offered twice.
- Pop-up placement: 728,028 placements (every blip position inside the glass × 4 box sizes × 3 preferences): 0 covered the blip, 0 left the scope.
- Budget (100 runs × 8 minutes): first machine warning at 32.0 s at the earliest; shortest gaps 50.1 / 38.1 / 33.1 / 28.0 s at levels 2 / 3 / 4 / 5+; no overlapping confusion effects in levels 1–2; first fast bomber at level 3, first raid at level 4. Bomber speed x1.060 per level exactly. The underlying slot rate is x1.07 per level; counted bombers per level average x1.075 from level 1 to 8, but single levels swing (x0.99 to x1.20), because a level only holds 4–7 bombers and raids arrive in lumps.

**Survival, scripted operators (24 seeds each, after tuning):**

| Operator | Seconds per action | Median run |
|---|---|---|
| Does nothing | – | 1.5 min (level 2) |
| Slow, never repairs | 7 | 13.3 min (level 14) |
| Casual, repairs | 4.5 | 22.4 min (level 23); 10% of runs lose a first city before 14 min |

The bots never misread a tag, never lose a blip, never hunt for the cursor and act instantly, so people should do much worse. Most of their airliner kills (4.6 to 9 per run) come from trusting a lying core or nuking without checking the circle, which is the trap working as designed. Before the travel-floor change, a casual bot lasted 23.7 minutes and a sharp one (2 s per action) 25.2.

## Known issues and open questions
- **Balance needs a human play-test.** I expect around 10 minutes for a new player, but nobody has confirmed that. To make it harder, lower `TUNE.spawnInterval` or `minTravelLate` in `config.js`; to make it easier, raise them.
- **Sound has not been heard by a person.** The context starts on the first click or key and nothing errors, but the levels and tunes are unjudged.
- In crowded spots the pop-up box can cover a nearby city label or another blip. It never covers its own.
- The preview pane was hidden while testing, so real-time animation (sweep speed, trace timing) was checked by stepping the simulation and by screenshots, not by watching it run.
- Below 2x, fractional scaling makes pixels slightly uneven (the plan allows this).
