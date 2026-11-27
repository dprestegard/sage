# SAGE: lo-fi Cold War radar-scope game (plan)

## Context
Build a small browser game based on the 1950s SAGE air-defense system. The tone is Dr. Strangelove-style satire. The player is a radar-scope operator using a light gun: they pick out blips, sort friendly from hostile, and send interceptors or SAMs before bombers reach the cities. It should fit a weekend jam: one screen, one endless mode that keeps getting harder, sessions of about 10 minutes. `F:\sage` is empty, so everything is new.

## Decisions from the interview
- **Platform:** HTML5 canvas and plain JavaScript (ES modules), no build step, opened from `index.html`.
- **Core loop:** radar-scope commander.
- **Tone:** dark comedy and satire.
- **Scope:** jam-sized, endless and escalating.
- **Look:** 320x200 internal resolution scaled up by whole numbers, a CGA-like 4-color palette, chunky ordered (Bayer) dithering, and a phosphor glow on the scope.
- **Controls:** the mouse is the light gun. Click a blip to select it, then click a weapon or base to assign it.
- **Sound:** made live with Web Audio from square, triangle and noise voices, like an 8-bit console.
- **Lose state:** 3 cities hit ends the run. The score is how long you survived plus your kills.

## Open item: machine trouble (to design together)
This covers the vacuum tubes, magnetic core memory and the 24 sites linked by modems. We haven't agreed how these show up in play yet. The plan saves a `machine.js` module for it and keeps it out of the core loop until we've talked it through.

## Repo layout: one shared plan, isolated copies per model
Several models will build this game, each on its own copy, so the plan and the builds are kept apart:
```
F:\sage\
  PLAN.md              # the original plan (this file), frozen; builds never edit it
  README.md            # explains the layout and how to start a new build
  builds\
    _template\         # empty starter: index.html stub + src\ folder + BUILD_NOTES.md
    opus-5-5\          # one folder per model, copied from _template
    sonnet-5-5\
    ...
```
- Each build folder is self-contained: its own `index.html` and `src\`, no shared code and no imports across folders, so builds can't affect each other.
- Each build keeps a `BUILD_NOTES.md` recording the model, the date, how it handled the open item, and any departures from the plan.
- Starting a build: copy `_template` to `builds\<model-name>\` and point the model at `PLAN.md` and that folder only.
- Optional: `git init` at `F:\sage` so each build's progress is tracked (one commit per build step, prefixed with the model name).

Setup step (first thing after approval): write `PLAN.md`, `README.md` and `builds\_template\`. No game code goes in the template.

## File layout (inside each build folder)
- `index.html`: canvas and the script tag
- `src/main.js`: fixed-timestep loop, scaling, state machine (title, play, game over)
- `src/render.js`: palette, dither patterns, sprite blitting, scope glow and fade
- `src/scope.js`: radar sweep, blips, light-gun selection
- `src/units.js`: bombers, friendly airliners, interceptors, SAM sites, cities
- `src/director.js`: wave spawning and difficulty ramp
- `src/audio.js`: Web Audio synth for blips, alarms, launches, explosions and the jingles
- `src/machine.js`: the open item above
- `src/text.js`: bitmap font and the satirical teletype and newsreel lines

## Build order
1. Loop, 320x200 scaled canvas, palette and dither test screen
2. Scope with sweep and blips, then click to select
3. Units and weapon assignment, intercept resolution, cities, lose state
4. Director: waves, mix of friendlies and hostiles, difficulty ramp
5. Audio synth and sound effects
6. Title and game-over screens, satirical text, score
7. Machine trouble (after we design it)

## Verification
- Serve one build folder at a time (for example `builds\opus-5-5\`) with a static server (for example `npx serve` or `python -m http.server`), then open it in the browser pane
- Check that integer scaling stays crisp, the dithering reads well, and only the 4 palette colors appear
- Play a full run: select blips, assign weapons, lose 3 cities, reach game over, restart
- Check that audio starts on the first click, as browsers require
