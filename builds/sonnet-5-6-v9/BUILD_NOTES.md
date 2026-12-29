# Build notes: One Bad Week, Both Sides (the intercepts on film)

- **Model:** Claude Sonnet 5.6 (`claude-sonnet-5-6`)
- **Effort:** xhigh (the reasoning effort setting used for this build)
- **Plan:** v9, `plans/plan-v9-gun-camera.md` (written by this build from the user's request)
- **Started from:** a copy of `builds/sonnet-5-6-v8`, with looks taken from the prototype in `explorations/intercept-3d/`
- **Built:** 2026-12-27. Not yet played by a person.

## Run it
```powershell
python builds/sonnet-5-6-v9/tools/serve.py
```
Then open http://localhost:8172. `?side=usa` or `?side=ussr` skips the launch screen, `?seed=N` repeats a run, and `?debug` exposes test hooks as `window.__sage`.

## What the user asked for
- "Make this low poly 3d somehow, like the graphical level of Strike Commander or TIE Fighter perhaps... at least some of the intercepts in this visual style, almost like cutscenes or like the slow motion Sniper Elite detailed bullet diagrams."
- "Yes, build it, and carefully model the different interceptors and missiles. Give the nukes some spiciness."
- "I liked option C the most" (the gun camera look).

## The films
| Film | When | Where | Length | Game |
|---|---|---|---|---|
| Gun camera intercept | A jet or missile kills, or damages a boss | Console screen, in the teletype's place | 3.9 s | Keeps running |
| Nuclear blast | A warhead bursts | Console screen | 6.2 s | Keeps running |
| Ordnance report (X-ray) | A boss or the UFO is brought down | Full screen | 7.4 s | Paused |
| Doomsday Charge / Tsar Bomba | The big button | Full screen | 8.6 s | Paused |

- **Click** a console film to stop it. **Click, Space, Enter or Escape** skips a full-screen one (not in its first 0.6 s). Films are on by default. **F**, or the **FILMS** button on the pause screen, turns them all off and on, and the choice is remembered in the browser.
- A console film rests 4.5 s before the next one, and a mushroom cloud rests 14 s before the next mushroom cloud.
- No film while the telephone rings, while the teletype is stolen or while every tube is out. Airliners, geese, chaff and your own lost jets are never filmed. A boss that got through or that the UFO swatted gets none.
- The jet and missile shown are the ones that did it, at true relative size.

## The nukes
On film: double flash, boiling fireball, violet glow, condensation ring, a shock wave that hits the camera and breaks up the picture, a mushroom cloud and each side's own readout. On the scope: double flash, a shock ring that bends the picture, fallout, a harder shake and a Geiger counter. The nuclear rocket upgrade fired by a jet gets the scope effects of a small burst and no mushroom film.

## Code added
| File | What it holds |
|---|---|
| `src/film/director.js` | What gets filmed and when. `REST`, `NUKE_REST` and `LEAD` are the pacing |
| `src/film/intercept.js`, `nuke.js`, `dossier.js` | The three kinds of film. The report labels are in `models/bosses.js` |
| `src/film/raster.js`, `mesh.js`, `skins.js`, `palette.js` | Software renderer, solid builders, textures, and the 224 film colours at palette indices 32-255 |
| `src/film/stage.js`, `land.js` | Camera furniture, break-ups and smoke; each side's ground and sky |
| `src/film/models/` | 52 models: jets, missiles, targets, bosses |
| `tools/films.mjs`, `tools/png.mjs` | Recognition charts, film strips and timing without a browser |

The changes to the v8 files are hooks: `main.js` (hands events to the director, draws and skips films), `render.js` (the wider palette), `units.js` (events now say who fired; no rule change), `fx.js` and `scope.js` (the spicier blast), `screens.js` (the F line and FILMS button on the pause screen), `audio.js` (eight sounds) and `sides/usa.js`, `ussr.js` (the Geiger line).

## Carried over unchanged from v8
The two sides, the week and the rules are v8's; its [build notes](../sonnet-5-6-v8/BUILD_NOTES.md) cover them. The reference tables are repeated here.

## The UFO
| | |
|---|---|
| When | Never on Monday or Tuesday. Once on Wednesday, 35–90 s in. On Thursday and Friday 25–85 s in, with a 60% chance of another 60–110 s later. It waits while the last one or an invasion is still about, and skips a night whose boss is already down |
| How it flies | 2 to 4 times a bomber's speed that night, weaving a little, passing within 15 px of the radar station |
| Wake | Lasts 3.5 s, 15 px either side. Destroys bombers, bosses, airliners, jets and missiles. Nothing it destroys counts against you, and a boss it takes scores nothing |
| Tubes | The first goes out at 115 px from the station, all ten by 20 px. The upper console dims with them. With all of them out the scope goes black and you cannot fire. They relight a little more slowly than they failed |
| Identifying it | Not possible. The tag reads `UFO`, `???KT ???K FT`. A jet can fly over and look, but it brings back nothing |
| Shooting it | Only a missile or a nuclear blast. Worth 1000 |
| If you do | Nine ships arrive over about 15 s (eight on the easiest setting, ten on the hardest): saucers, a hopper, an abductor and an impostor. The scope turns violet |

## Peace or war
No night has saucers in its normal waves. Whether you have shot a UFO down decides the last two bosses:

| Night | At peace (America / Soviet) | After shooting one |
|---|---|---|
| 4 | The Flying Kremlin / The Flying Pentagon | The Spinner |
| 5 | The Workers' Paradise / The American Dream | The mother ship (Soviet side: the Megamart) |

The thieving saucer among the machine gags also waits until you have shot first. Phone calls and telegrams from the visitors still arrive either way.

## Machine trouble
One gag at a time, fixed with one click, and it gives up after 26 s if ignored.

| Gag | First seen | Effect | Fix |
|---|---|---|---|
| Blown tube | Monday | Sweep takes 1.8x as long | Click the glowing tube |
| Moth (Soviet: cockroach) in the relays | Tuesday | IFF answers come back garbled | Click it |
| Congressman (Soviet: drunk mechanic) | Wednesday | No long-range jet launches (he leaves after 8 s with the upgrade that guards against him) | Click him |
| Abduction | Thursday, only after shooting a UFO | A saucer takes your coffee (or samovar), the score readout or the teletype | Click the saucer |
| Vertical hold | Friday | The picture rolls | Smack the cabinet; a bonus if the picture is lined up |

The UFO's tube failure is separate and cannot be fixed.

## Difficulty
| | Coffee Break / Dacha Weekend | Regulation / Five-Year Plan | DEFCON 1 / Shock Worker |
|---|---|---|---|
| Spawn interval | ×1.35 | ×0.94 | ×0.68 |
| Enemy speed | ×0.86 | ×1 | ×1.2 |
| Cities lost that end the run | 4 | 3 | 3 |
| Gadget charges per night | 3 | 2 | 1 |
| Meter needed to load the big button | 12 | 15 | 17 |
| Boss hit points | ×0.75 | ×1 | ×1.2 |

To retune, edit `DIFFS` in `src/units.js`; the per-night numbers are `NIGHT_TUNE` in the same file.

## Departures from the plan
- **Mushroom clouds do wait for each other.** The plan says nuclear blasts do not wait. They do barge past the rest between ordinary replays, but once every missile is nuclear a week had about 25 of them, so one mushroom film now rests 14 s before the next. The scope effects happen every time.
- **The boss report runs 7.4 s,** not about six.
- **Inherited from v8:** the UFO's wake spares the missiles chasing it, news and boss cards pause the game, and nights 4 and 5 are thinner than in v7.

## Verification (2026-12-27)
**Same game as v8.** `node tools/sim.mjs 60 usa` and `... 60 ussr` (every difficulty, four operators) print results identical to the v8 build's, line for line.

**Films without a browser.**
- All 52 models build, with no invalid vertices and no report label naming a missing part.
- Every weapon against every target and boss, and every boss report: 216 films, no errors. Each target, boss, launch and report was looked at as a still, and the other film types as strips of frames.
- A soak test drove the director through 24 simulated weeks: no errors.

**In the browser,** both sides, set up with the `?debug` hooks: a jet kill, a missile kill, a nuclear blast, a boss kill, the UFO kill and the finisher; skipping by click, Space and Escape; F off and on; a ringing telephone taking the screen back; pausing over a full-screen film. No console errors.

**Speed,** milliseconds to draw one whole frame in the browser on the build machine (median): 3.8 with no film, 8.7 with a console replay, 6.2 with a boss report, 12.1 in the finisher (worst 18.2).

## Known issues and open questions
- **The pacing is a guess** until someone plays it: the 4.5 s and 14 s rests, and whether a 7 s report at a boss breaks the flow. `F` turns everything off.
- **The new sounds have not been heard** by the builder.
- **The scripted player never shoots the UFO,** so its report was only reached through the test hooks.
- **A replay is a dramatisation:** it shows the right weapon and kind of target, not the place or height on the scope.
- **From v8, still open:** normal difficulty is hard on a slow player, balance is tuned by script, and the Russian slogans have not been checked by a native speaker.
