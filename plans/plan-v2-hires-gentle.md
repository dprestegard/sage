# SAGE: lo-fi Cold War radar-scope game (plan v2)

> **Plan v2: hi-res, gentler.** Based on v1. Adds what the user learned from play-testing the first build (opus-5-5): a higher resolution, blip readability rules, and a difficulty budget. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
Build a small browser game based on the 1950s SAGE air-defense system, with Dr. Strangelove-style satire. The player is a radar-scope operator using a light gun: they pick out blips, sort friendly from hostile, and send interceptors or SAMs before bombers reach the cities. It should fit a weekend jam: one screen, one endless mode that keeps getting harder, sessions of about 10 minutes.

## Decisions
- **Platform:** HTML5 canvas and plain JavaScript (ES modules), no build step, opened from `index.html` through a static server.
- **Core loop:** radar-scope commander.
- **Tone:** dark comedy and satire.
- **Scope:** jam-sized, endless and escalating.
- **Look:** **480x300** internal resolution, a CGA-like 4-color palette, chunky ordered (Bayer) dithering, and phosphor persistence on the scope.
- **Scaling:** whole-number scaling when the window allows at least 2x; otherwise fit the window, fractional scaling allowed.
- **Controls:** the mouse is the light gun. Click a blip to select it, then assign a weapon (panel buttons or clicking a base, builder's choice).
- **Sound:** made live with Web Audio from square, triangle and noise voices, like an 8-bit console.
- **Lose state:** losing 3 cities ends the run. The score is mainly survival time plus kills.

## Readability rules (new in v2)
In v1, blips were too small and dim to tell apart. Every build must meet these:
- A blip is at least about 20 pixels in area (for example a radius-3 diamond), with a solid bright core.
- **Bright phosphor is for blips only.** The sweep beam, graticule, range rings and any noise or static stay in the dim range so they never compete with blips.
- Blips persist long enough to stay visible for most of a sweep rotation, and leave a short fading trail (2 to 3 earlier positions) so the player can read heading.
- Text uses a bitmap font no smaller than 3x5 pixels.

## Difficulty budget (new in v2)
In v1, equipment failures came every ~5 s and level 2 felt like a wall. Every build must stay within this budget:
- **Equipment failures overall:** level 1 averages no more than one every ~12 to 15 s, and the first failure comes no earlier than ~15 s into a run. Later levels ramp slowly, to no more than one every ~8 to 10 s at level 5.
- **Levels:** each lasts about 60 s. Each step up should feel like a nudge, not a wall: bomber spawn rate and speed rise by no more than ~10 to 15% per level.
- **Raids** (several bombers at once) start no earlier than level 4.
- **First threat:** a new player has at least ~25 s from the first bomber appearing until it can reach a city.

## Machine trouble: builder's choice, within constraints
How the vacuum tubes, magnetic core memory, and 24 sites linked by modems show up in play is up to each builder. This is deliberate, so the builds can be compared. Whatever the design:
- All three subsystems must appear and have a visible effect on the scope or on decisions.
- Repairs cost the player something (time, attention or a resource). The tension is between the sky and the machine.
- Failures stay within the difficulty budget above.
- Document the design in `BUILD_NOTES.md`.

## File layout (inside each build folder)
- `index.html`: canvas and the script tag
- `src/main.js`: fixed-timestep loop, scaling, state machine (title, play, game over)
- `src/render.js`: palette, dither patterns, primitives, presenting the frame
- `src/scope.js`: radar sweep, phosphor persistence, blips, light-gun selection
- `src/units.js`: bombers, friendly airliners, interceptors, SAM sites, cities
- `src/director.js`: wave spawning and difficulty ramp
- `src/audio.js`: Web Audio synth for sound effects and jingles
- `src/machine.js`: machine trouble
- `src/text.js`: bitmap font and the satirical teletype lines
- Extra modules (for example a `panel.js` for the side console) are fine; list them in `BUILD_NOTES.md`.

## Build order
1. Loop, 480x300 scaled canvas, palette and dither test screen
2. Scope with sweep, persistence and blips that meet the readability rules, then click to select
3. Units and weapon assignment, intercept resolution, cities, lose state
4. Director: waves, mix of friendlies and hostiles, difficulty ramp within budget
5. Audio synth and sound effects
6. Title and game-over screens, satirical text, score
7. Machine trouble

## Verification
- Serve the build folder with a static server (for example `python -m http.server`) and open it in a browser
- Check that only the 4 palette colors appear and that scaling stays crisp at 2x or more
- **Readability:** in a screenshot, every live track is obvious at a glance, and the sweep is clearly dimmer than the blips
- **Budget:** log equipment failures over a 3-minute run and check that the average gaps fit the difficulty budget
- Play a full run: select blips, assign weapons, repair each subsystem, lose 3 cities, reach game over, restart
- Check that audio starts on the first click, as browsers require
