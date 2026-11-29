# Build notes: opus-5-5-v5

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Effort:** xhigh (reasoning effort setting used for this build)
- **Plan:** v5, `plans/plan-v5-plain-terms.md`
- **Started from:** a copy of `builds/sonnet-5-5` at repo commit `d0f97a8` (that folder last changed in `1c0653c`)
- **Started / finished:** 2026-11-28 / 2026-11-29 (first pass, not yet play-tested by a person)

Only `builds/sonnet-5-5/` (the starting point) was read. No other build folder was read or imported from, and nothing here imports from sonnet-5-5 at runtime. Anything not mentioned below works as in sonnet-5-5; see its [build notes](../sonnet-5-5/BUILD_NOTES.md).

## Run it
```powershell
python -m http.server 8165 --directory builds/opus-5-5-v5
```
Or use the `sage-opus-5-5-v5` entry in `.claude/launch.json`, which runs `tools/serve.py` (the same static server with caching turned off, so edited modules always reload). `?seed=N` repeats a run. `?debug` exposes test hooks as `window.__sage` (`__sage.app.hold = true` freezes a frame).

Headless checks (Node 18 or later; `package.json` only marks `src/*.js` as ES modules, there is no build step):
```powershell
node builds/opus-5-5-v5/tools/check.mjs
```
```powershell
node builds/opus-5-5-v5/tools/check.mjs runlength
```

## Build order progress
- [x] 1. Copy sonnet-5-5, run it, start these notes
- [x] 2. Two-tier city alarms, with a headless test
- [x] 3. 768x480 grid, distances rescaled by k = 230/146, VGA layer with 16 colors and new fonts
- [x] 4. Analog scope layer; cities, bases, missile sites and radar sites spread out
- [x] 5. IFF marks that fade, permanent visual-ID marks
- [x] 6. Hit chances, two tries per sortie, misses, tail gunners
- [x] 7. Machine trouble rework
- [x] 8. Raids that split; static bombers, attacks on your bases, carriers and fast missiles, bigger raids
- [x] 9. Ramp and unlock schedule, tuned with headless runs
- [x] 10. New and updated upgrades with card art
- [x] 11. Nixies, explosions, character lines, sounds, report lines
- [x] 12. Verification (headless and browser). A human play-test is still to do.

## Modules
| File | What | Status |
|---|---|---|
| `map.js` | Scope geometry, city/site/radar layout, coastline and the warp that places them | new |
| `units.js` | Tracks, sweep and painting, IFF, weapons, combat, two-tier alarms | rewritten |
| `threats.js` | Static bombers and S tracks, carriers and fast missiles, raid splitting | new |
| `director.js` | Spawning, ramp, unlocks, the sleigh | rewritten |
| `machine.js` | Diagnose-and-time machine trouble, crews (also for bombed sites) | rewritten |
| `sim.js` | One simulation step, shared by the browser and the headless tools | new |
| `upgrades.js` | The pool of 18 and its rules (no DOM now) | rewritten |
| `vga.js`, `font.js` | 768x480 indexed framebuffer, 16-color palette, original 8x8 and 8x16 fonts | new (replace `render.js`) |
| `analog.js` | Full-resolution scope layer and the vectorscope beam for card art | new |
| `nixie.js` | Nixie tubes | new |
| `scope.js` | VGA overlays on the scope (tag, menu, labels, banners, callouts), hit testing | rewritten |
| `panel.js`, `screens.js`, `pick.js` | Console, title/cards/report, pick screen and card art | rewritten |
| `fx.js`, `text.js`, `audio.js`, `main.js` | Effects state, cast and lines, synth, glue | changed |
| `tools/` | `check.mjs` (every headless check), `operator.mjs` (scripted operators), `tune.mjs`, `diag.mjs`, `serve.py` | new |

`units.js`, `threats.js`, `director.js`, `machine.js`, `sim.js`, `upgrades.js` and `map.js` use no DOM, audio or drawing.

## Look
**One canvas, three passes per frame**, all in device pixels: (1) the analog scope, (2) the VGA framebuffer scaled with smoothing off, (3) analog details that sit on the console (nixie glow, card-art beams). Scaling is whole device pixels when 2x or more fits, otherwise fit-to-window; both layers share one transform, so they stay aligned at every scale, including during screen shake.

**Analog scope:** the tube face, fine grain (a noise texture drawn at device resolution), the faint map overlay (coast, Great Lakes, St. Lawrence, James Bay; not painted by the sweep), dim range rings and bearing marks, a thin sweep with a short conic glow, and a metal bezel outside the rim with a slight vignette. Blips are procedural rather than two persistence buffers: every paint keeps its timestamp, so the blue-white flash (`#dfe9ff`, gone in about 0.25 s) and the yellow-green afterglow (`#b8d040` fading through darker greens) are exact and leave no 8-bit residue. The afterglow keeps a blip at 40% or more until the sweep comes round, then fades out just as the sim stops counting it as visible. Earlier paints make the 2 to 3 dot trail. Only blips and explosions get the flash; the sweep, rings, map, static and grain stay dimmer. The computer's symbols (IFF marks, brackets, alarm rings, chevrons, own fighters and missiles) are smooth strokes on this layer: amber for alerts and your own weapons, phosphor tones for marks.

**VGA layer:** 768x480, one byte per pixel; index 255 means "no pixel, the scope shows through". The palette, picked as 6-bit DAC values:

| # | Name | DAC (r,g,b) | Use |
|---|---|---|---|
| 0 | BLACK | 0,0,0 | boxes behind text |
| 1 | NAVY | 2,4,10 | console background |
| 2 | STEEL | 8,12,20 | panels, metal around the scope |
| 3 | SLATE | 18,23,32 | frames, dim chrome |
| 4 | GRAY | 34,38,44 | secondary text |
| 5 | WHITE | 56,58,60 | main text |
| 6 | AMBER | 63,42,6 | alerts, headings, your weapons |
| 7 | BROWN | 30,17,4 | dim amber |
| 8 | RED | 56,8,6 | critical |
| 9 | SKIN | 52,38,28 | portraits |
| 10 | P7 | 46,52,16 | tag text, matches the phosphor |
| 11 | OLIVE | 18,22,6 | dim green, uniforms |
| 12 | CYAN | 16,44,54 | friendly, info |
| 13 | ICE | 52,56,63 | bright highlight |
| 14 | PAPER | 54,50,38 | spare |
| 15 | MAROON | 26,3,3 | blink backgrounds |

**Fonts:** 68 glyphs drawn for this build on a 5x7 grid. The 8x8 font places them in an 8x8 cell; the 8x16 font doubles them vertically into an 8x16 cell. Strokes are 1 px wide (thin terminal style, not the bold ROM style). The title's big letters are the 8x8 glyphs drawn at 9x.

**Nixies:** mission clock, score, missile stock and "spent $ millions" on the console, plus the final score on the report (at 2x). Each tube is 12x20: wire numerals as stroked paths, the nine unlit numerals stacked faintly behind, an orange glow, a honeycomb mesh, a glass highlight. They flicker slightly during a tube fault.

**Card art:** the vectorscope beam is drawn by `analog.js`: a blue-white head, hot fresh lines, steady P7 afterglow, in a black window the VGA card leaves. Labels pop in on the VGA layer after the trace.

## Cities and map
| City | Bearing | Distance |
|---|---|---|
| Duluth | -142 deg (NW) | 0.72 R |
| Boston | -25 deg (NE) | 0.78 R |
| New York | 12 deg (E) | 0.74 R |
| Washington | 45 deg (SE) | 0.62 R |
| St. Louis | 137 deg (SW) | 0.60 R |
| Omaha | 171.5 deg (W) | 0.78 R |

Real positions are projected around southern Michigan, then warped by bearing and scale so the cities land on those spots; the coastline goes through the same warp, so Boston and New York stay on the water. Closest pair: 0.40 R. Three missile sites (range 0.58 R) cover every city (nearest site 0.21 to 0.51 R) and only 17% of the rim. Two fighter bases: Otis (Cape Cod) and Selfridge (Detroit). Five outlying radar sites (Calumet, North Bay, Lockport, Somerset, Osceola) each own the wedge of bearings nearest to them.

## City alarms (two tiers)
`beliefOf()` decides the tier from what the system knows: hostile for `NO REPLY`, a BOMBER or CARRIER visual, a located S track or a fast missile; unknown for `GARBLED` or never asked; none for `FRIEND`, AIRLINER, NOTHING or the sleigh. Visual IDs override IFF. The predicted target is whichever city (or, from level 5, site, base or radar) the track points at most squarely. An alarm starts when the predicted arrival is 15 s or less: hostile gives the klaxon (repeating every 4.5 s), the blinking banner, a solid blinking ring, the rim chevron and a dashed line; unknown gives one soft chime, a dashed ring and `UNKNOWN INBOUND`. Hostile tracks under 45 s out also get a thin dashed ring. Tiers follow the answers the moment they change. While the core is being repaired there are no alarms or markers at all. If a bomber that last said `FRIEND` hits a city, the newsreel says "IT SAID IT WAS A FRIEND" and the report counts it.

Over 60 headless runs, 98.8% of klaxons came from real enemies (sonnet-5-5: about 15%). The rest were ghosts or airliners whose last answer was a core-fault `NO REPLY`, which is exactly what the rule asks for.

## Weapons
Hit chances are the plan's table (`HIT` in `units.js`). A fighter flies to the blip, makes the safe visual-ID pass (0.9 s), then shoots; a miss shows `MISS`, and it tries again 2.5 s later while staying on the bomber's tail, then calls `WINCHESTER` and goes home. Every try at a bomber, fast bomber, static bomber or carrier gives the tail gunner a 15% shot: two times in three the fighter is damaged (drawn red, flies home at 70% speed, rearm takes 50% longer), one time in three it's lost (45 s replacement, $4.5M, -300). A missile that misses is gone. The tag shows the hit chance once you know what the track is ("X3 75%"). The F-102 still can't climb to a fast bomber; nobody's fighter can catch a fast missile (the menu says `TOO FAST`). The Hercules is unchanged: it always goes off and takes everything in its circle.

## New enemies
- **Static bombers (level 4):** no blip. The main radar shows a noisy wedge (about 14 degrees wide) from the centre toward it, and any other blip inside it goes unpainted. Each outlying radar within 1.3 R draws a faint jittery line from its site through the bomber. With two or more lines showing for 2.5 sweeps (6.5 s), an `S` track appears (`S07`, drawn with static ticks around it) that counts as hostile. A lost line (modem fault, repair or bomb damage) pauses the fix; down to one line resets it; a core repair wipes every S track. Before the fix, a `STATIC` note blinks near the rim end of the wedge and a hiss repeats.
- **Attacks on your bases (level 5):** 28% of single bombers go for a missile site, fighter base or radar site instead. A hit knocks it out (amber X, blinking `OUT` label, panel lamp) until a crew spends 13 s on it: click the site, then `SEND CREW` (or `C`). A missile site can't launch, a base can't launch and its airborne fighters divert, a radar's wedge goes dark and its static line disappears. Costs money and a callout, not a city.
- **Missile carriers (level 6):** a bomber on radar, `CARRIER` only to a pilot's eyes. At its launch point it fires a fast missile (2.75x its speed) and turns back the way it came. Launch is at least 18.8 s after it appears and the missile reaches the city at least 25.8 s after it appears (headless minimums). Only missiles stop the fast missile (BOMARC 60%, Hercules always).
- **Raids that split (level 3):** a tight vic (20 px sides, inside 0.1 R). At 35 to 55% of the way, one wingman breaks 72 to 80 degrees and the other 38 to 48 degrees toward their own sides, fly on 8 to 11 s, then pick whatever ground target lies most nearly ahead. Headless: a blast before the split always got all three; 4 s after it no circle covered more than two; 8 s after, none covered more than one.
- **Bigger raids (level 7):** 4 to 6 bombers as 2+2, 3+2, 3+3 or 2+2+2 groups entering about 20 degrees apart, each splitting the same way; 40% are led by a static bomber whose wedge hides the group until it fans out.
- Every bomber course is plotted to keep clear of other cities (and, from level 5, of other sites), so alarms don't predict a city the bomber is only flying over.

## How the machine trouble item was handled
The design the plan asks for, with this build's numbers:

| Key | Subsystem | Symptoms (scope, sound, panel) | Repair: what goes offline |
|---|---|---|---|
| `Q` | Vacuum tubes | Sweep 1.6 to 1.85x slower, trace dims and flickers, grain gets heavier; jitter from level 3 (not with spare tubes). Crackle. One tube in the 16-tube bank flickers | 5 s (2.5 with spares): the sweep stops, the picture fades away |
| `W` | Core memory | Each IFF ask comes back wrong with a chance of 42% (grows 6% a level, capped at 70%), so asking twice can disagree (`ANSWER CHANGED` callout). Up to 2 ghosts, a new one about every 15 s. Level 1: only one of the two, alternating. Parity beeps. The core plane sparkles | 6 s: COMPUTER OFFLINE. No IFF, every answer and mark wiped, no alarms, S tracks lost; ghosts vanish at the end |
| `E` | Modem links | One radar site's wedge gets late positions (1.6 sweeps old) and loses 35% of paints, and shimmers faintly; that site's static line is lost. Modem squeal. Its lamp on the modem board flickers dark | 6 s (35% busy signal: +4 s, never with relays): that wedge goes dark |

- **Warning:** 3.5 s before the effect (6.5 s with Marginal Checking): a generic machine alarm, then the subsystem's own sound, the panel clue, a dashed amber ring outside the rim, and the banner `MACHINE FAULT: DIAGNOSE (Q TUBES · W CORE · E MODEM)`. A `TROUBLE` lamp on the panel blinks during warnings and stays lit while anything is unrepaired; it never says what.
- **Faults never clear by themselves.** A crew sent during the warning fixes it early, at the same offline cost.
- **Wrong guess:** the healthy subsystem goes offline for half its repair time (a modem inspection darkens a random healthy wedge), the crew reports back ("NOTHING WRONG WITH THE TUBES, SIR"), takes its 5 s coffee break, and it costs money.
- **Crews:** one, a second from the upgrade, shared with bombed sites. Crew status is in the scope's bottom-left corner and on the panel.
- **Schedule:** first warning 30 to 40 s in; minimum gaps 55/48/42/36 s for levels 1 to 4, 30 s after, plus up to 7 s. Level 1 never has two at once. A new fault only hits a healthy subsystem nobody is working on, so at most three are live.
- **Teaching:** the first fault of each type opens a card that names it, lists the symptoms and shows a little picture of the panel clue. After that nothing names a fault, except Marginal Checking, which names it on the panel and banner 5 s into the warning.
- Repairs never lock the light gun or the weapons (checked headless: launches work with the sweep stopped and the computer offline).

## Difficulty
- Levels last 60 s. Level 1 keeps sonnet-5-5's pacing (one bomber per ~14.5 s at 2.6 x k px/s, the two teaching airliners), at most one fault, nothing new.
- Speed rises 6% a level. **Spawn rate rises 9% a level through level 7, then 22% a level from level 8** (see Departures).
- One new threat per level, levels 2 to 7, each with a briefing card the first time; level 8 on raises the caps (two fast, static or carrier at once) and raid frequency.
- Every bomber still has at least 25 s to its goal (26.5 s, 31 s for the first).

Run length, 60 seeds per scripted operator (`tools/operator.mjs`: sees only what the player sees, acts at a fixed pace, diagnoses after a reaction delay with 70% (casual) or 90% (sharp) accuracy, lives with misses, picks upgrades by a fixed preference):

| Operator | Seconds per action | Median run | First city lost (10th pct) |
|---|---|---|---|
| Does nothing | – | 1.7 min | 0.7 min |
| Slow, never repairs | 7 | 3.4 min | 1.4 min |
| Casual | 4.5 | 7.3 min (target 7–10) | 2.5 min |
| Sharp | 2 | 13.6 min (target 11–15) | 12.3 min |

sonnet-5-5 measured 19.8 and 25+ min. These operators are this build's own (sonnet-5-5's scripts weren't in its folder), written from its description.

## Upgrades (pool of 18)
The 13 kept from sonnet-5-5 (Long Phosphor now also doubles IFF mark life; Crate of Spare Tubes now halves tube repairs; Percolator speeds every job, site repairs included) and the 5 required new ones: Marginal Checking (any break), Static Sorter and Static Sniffers (from the level 4 break), Hardened Sites (from the level 5 break; a bracket marks each hardened site and the first hit is shrugged off), MB-1 Genie (only after the F-106: the shot always hits and bursts over 0.4 of the Hercules radius, taking anything inside except the firing jet). Nike Hercules and F-106 still have 2.2x draw weight from the level 3 break (offered there in 70% of 3,000 sequences). Five new vector icons: a sick meter, crossing static lines, a missile sniffing a wave, a bunker, a rocket with a burst.

## Zany bits (the user invited them)
- **The sleigh.** In about 60% of runs, sometime between 3:50 and 7:10 (level 3 or later), Delores puts through a little girl who got this number from the newspaper and wants to know where Santa is. Then something very fast and very jolly crosses from the north rim, squawking `FRIEND`. A pilot's visual ID reports eight reindeer and a sleigh mark (a star). Shooting it costs 2,500 points, a front-page scandal card, a permanent spot on the Naughty List medal, and a special report verdict. (A nod to the 1955 newspaper misprint that started Santa tracking.)
- **The General's mood** on the teletype header: SERENE, TESTY, LIVID, CHEWING CIGAR, APOPLECTIC.
- **Spent $ millions** nixie counter, which only goes up.
- **Idle teletype small talk** when the sky is quiet (creamed chipped beef, a 250-ton computer named Herbert, a bill to make the scope square).
- New lines for every new event, new medals (Wrong Wrench Citation, Order of the Blank Screen, Good Faith Medal, Tail Gunner Appreciation Pin) and verdicts.

## Departures from the plan
- **Two-stage spawn ramp.** One flat step can't hit both run-length targets with level 1 fixed: the casual and sharp operators hit their walls about 8 levels apart at 11% (6.5 vs 16.7 min). 9% through level 7 (while threats are still arriving) and 22% from level 8 (where the plan says caps rise) gives 7.3 and 13.6 min. Speed stays at 6%.
- **Missile range 0.58 R** instead of sonnet-5-5's 0.67 R scaled, so that most of the rim (83%) is out of reach.
- **Alarm timing:** both tiers "start" at 15 s to arrival; site, base and radar alarms only exist from level 5.
- **Selecting a track always asks IFF again** (it used to ask once), which is how the player re-checks after a mark fades. The core's wrong answers are rolled per ask, so a re-check can disagree.
- **BOMARC against an airliner or the sleigh** hits 80% (the table has no number); against a ghost it always "hits nothing".
- **Tail gunners also fire at Genie shots**, and the burst spares the jet that fired it.
- **Warning length 3.5 s** (rule: at least 3).
- **`Space`** does nothing during play now (it used to pick a fault). `C` sends a crew to a selected bombed site.
- **Fonts are thin** (1-px strokes) rather than bold ROM-style.
- **Blips are procedural** per paint, not two persistence buffers (the plan offers buffers as "a simple way").

## Verification (2026-11-29)
**Headless** (`tools/check.mjs`, all passing on the final code):
- Alarms (60 runs): every klaxon had `NO REPLY`, a BOMBER or CARRIER visual, an S track or a fast missile; 98.8% were real enemies. A `FRIEND` airliner never raised anything; `GARBLED` ones only chimed (directed test: landing airliners raise nothing and only the unknown tier).
- Hit rates (120 sharp runs) match the table within noise, e.g. F-102 vs bomber 74.8% (n=2,109), F-106 vs bomber 85.9% (n=2,249), BOMARC vs fast 68.7% (n=383). (BOMARC vs static reads high, 64%, because some runs took Static Sniffers.) Tail gunner: 16.9% of fighter shots, 33% of those fatal. 300 sorties: never more than two tries, always home after. The Hercules went off 100/100.
- Raids: all three before the split 100/100; at most two 4 s after, 100/100; at most one 8 s after, 100/100.
- Static: every static bomber got an S track after a median 2.51 sweeps with at least two lines; a knocked-out radar loses its line and its wedge can't be painted.
- Carriers: launch 18.8 s or more after appearing, missile arrival 25.8 s or more; fighters refused 300/300; BOMARC 36/60; Hercules 40/40.
- Machine: each fault still active after 3 minutes unrepaired, symptoms present, each repair's offline effect happens, wrong guess offline for half a repair, weapons launch during offline, crews restore sites.
- Budget: first warning 30.1 s; shortest gap 30.0 s, all gaps on schedule; level 1 never had two faults; shortest travel 26.5 s. Held levels (40 min each) measured rate steps 1.089 to 1.102 for levels 2 to 7 and 1.199 to 1.235 for 8 to 12; speed steps 1.054 to 1.066.
- Unlocks (60 nine-minute runs): each threat first appeared exactly at its level in 60/60, never earlier.
- Upgrades (3,000 sequences): no early Hercules/F-106/static/Hardened cards, no Genie before the F-106, no repeats.

**In the browser** (real clicks and keys through the page, plus scripted setups):
- Only palette indices 0 to 15 (and "no pixel") ever reached the VGA framebuffer on the play, pick, report and title screens. 2x device-pixel scaling at 1536x960; fractional fit at 1.25 DPR.
- Clicking a blip selected it and asked IFF (`NO REPLY` back); clicking the menu's F-102 row launched; `Tab` then `1` launched at the next track; `W` with no core fault took the computer offline for 3 s, counted a wrong guess and started the coffee break; `Q` stopped the sweep for the 5 s repair. Audio was running after the first click.
- The menu never covered its blip (8 px margin) and stayed inside the scope area at all 4,453 positions tried.
- IFF mark (square for `GARBLED`) shown on the answer and gone 2.5 sweeps later; a visual-ID diamond stayed.
- A Hercules blast on a raid before its split got all three; flash, ring and mushroom were gone in about 1.3 s, the scar faded over 6 s.
- Briefing card, pick screen traces and labels, after-action report with nixie score, title with its live mini-scope all checked by eye.
- An autoplayed run through `main.js` (17 cards, 11 picks) reached game over at 11.2 min and re-enlisted. Fuzz: 5,741 random inputs over 12 runs, and 3,311 random inputs mixed into 6 sharp-operator runs reaching levels 12 to 14 with Hercules, F-106 and Genie: no errors.

## Known issues and open questions
- **No human play-test yet.** The plan's real target is a good human losing the third city around 8 to 10 minutes; the scripted operators never misread a tag or hunt for a blip. If runs go long, lower `RAMP.lateFrom` or raise `RAMP.lateRate` in `director.js`.
- **Sound has not been listened to.** The new sounds play without errors; levels are unjudged.
- Below 2x scale, VGA pixels are uneven (allowed by the plan); the analog layer stays smooth.
- The menu can cover a nearby city or another blip in dense spots. It never covers its own.
- An S track always appears after exactly 2.5 sweeps when its lines are steady; there is no randomness in the fix time.
