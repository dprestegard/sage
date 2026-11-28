# Build notes

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Effort:** medium (reasoning effort setting used for this build)
- **Plan:** v1 (`plans/plan-v1-baseline.md`); revision 2 brought it in line with v2 (`plans/plan-v2-hires-gentle.md`), which was written from it
- **Started:** 2026-11-26
- **Finished:** 2026-11-26 (first playable, then revision 2 after user feedback)

## Build order progress
- [x] 1. Loop, scaled canvas, palette and dither test
- [x] 2. Scope, sweep, blips, click to select
- [x] 3. Units, weapon assignment, intercepts, cities, lose state
- [x] 4. Director: waves and difficulty ramp
- [x] 5. Audio synth and sound effects
- [x] 6. Title and game-over screens, text, score
- [x] 7. Machine trouble

## How to play
Run `python -m http.server 8155 --directory builds/opus-5-5` from `F:\sage`, then open http://localhost:8155.
Click a blip to select it, which starts an IFF interrogation. Then press F-102 or BOMARC in the panel.
Bombers and tube ghosts both give NO REPLY. Airliners reply FRIENDLY, unless the core is corrupted.
Bombers fly straight at a city; ghosts wander and flicker. Lose 3 of 4 cities and the run ends. M mutes.

## How the machine trouble item was handled
The user left this to the model. All of it is in `src/machine.js`.

Every repair takes the operator away from the scope. While a repair runs (1.2 to 2.4 s), the light gun and weapon buttons are locked and the scope shows a progress banner. The tension is between watching the sky and fixing the machine.

- **Vacuum tubes (12 in the rack):** they burn out at random, more often at higher levels. Each dead tube adds snow to the scope and makes ghost tracks spawn faster. Ghosts give no IFF reply, so they waste weapons if you shoot them. With 6 or more dead, the sweep slows to 60%. With all 12 dead, the scope goes blind. Click a dead tube to replace it (1.6 s).
- **Magnetic core memory:** an occasional parity error. While it lasts, IFF answers are wrong 50% of the time and track labels show `?`. RELOAD loads the core from drum (2.4 s): the scope blanks to static and all IFF results are wiped, so tracks must be interrogated again.
- **24 sites on 1300-baud modem links:** shown as 8 compass sectors with 3 links each. Each dead link in a sector adds position jitter there. When all 3 are down, the sector goes blind and is hatched out. Click a dead link to redial (1.2 s, with modem noise). Redialing works 80% of the time; otherwise you get a busy signal.

## Revision 2 (user feedback: level 2 too hard, blips too hard to see)
- **Failure rates cut by about two thirds.** Average gaps between failures are now: tubes 40−3L s (minimum 12), modem links 35−2.5L s (minimum 10), core 80−5L s (minimum 35). The first failures are held off for about 15 to 25 s. Overall that's one failure every ~14 s at level 1, ~13 s at level 2 and ~10 s at level 5. Before, it was one every ~5 s from the start.
- **Gentler level ramp.** Levels last 60 s instead of 40. Bomber spawn gap is max(3, 12−0.9L) s. Multi-bomber raids start at level 4 instead of 3.
- **Resolution 480x300** instead of 320x200 (+50% each way). The world, speeds, ranges and UI were all rescaled. The scope radius is 141 px; the panel is 180 px wide, with a 12-line teletype.
- **Blip visibility.** Blips are radius-3 diamonds (25 px). Bright phosphor is reserved for blips; the sweep, graticule and tube snow stay dim. Blip persistence went from τ 1.5 s to 4 s, so each track leaves 2 to 3 fading dots that show its heading.
- **Window fit:** whole-number scaling when the window allows at least 2x; otherwise a fractional fit, so small windows aren't stuck at 1x.

## Departures from the plan (v1)
- Resolution is 480x300, not 320x200 (user request, revision 2).
- Added `src/panel.js` for the right-hand console (track readout, weapons, rack, core, net, cities, teletype). `main.js` would have been too big otherwise.
- Weapons are chosen with panel buttons, not by clicking bases on the scope. The game picks the nearest base or site that is available and in range.
- There are 4 cities, and losing 3 ends the run.
- Score = 2 × seconds survived + 100 per bomber − 300 per airliner shot down.
- `window.__sage` exposes the game state for debugging and testing. It has no effect on play.

## Known issues
- Balance is only roughly tuned; it hasn't had a long play session by a human.
- When the window is smaller than 960x600, the fractional scaling makes some pixels slightly uneven.
- No touch input.
