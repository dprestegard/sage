# Build notes: One Bad Week, Both Sides

- **Model:** Claude Sonnet 5.6 (`claude-sonnet-5-6`)
- **Effort:** xhigh (the reasoning effort setting used for this build)
- **Plan:** v8, `plans/plan-v8-both-sides.md` (written by this build from the user's request)
- **Started from:** a copy of `builds/sonnet-5-6-v7` (that folder last changed in `a5b3eb3`), with the American content taken from `builds/sonnet-5-6` (last changed in `622f846`)
- **Built:** 2026-12-27. Not yet played by a person.

## Run it
```powershell
python builds/sonnet-5-6-v8/tools/serve.py
```
Then open http://localhost:8171. This server turns browser caching off, so a reload always picks up new code. `python -m http.server 8171 --directory builds/sonnet-5-6-v8` also works. `?side=usa` or `?side=ussr` skips the launch screen, `?seed=N` repeats a run, and `?debug` exposes test hooks as `window.__sage`.

## What the user asked for
- "The last two versions are great."
- A new version with both the Soviet and the American game, chosen at launch, and "a little sugar" if wanted.
- Feedback from a friend of the user, to be worked in: the alien level broke the shoot/don't shoot rule and stopped the flow. Replace it with a UFO that turns up at random, like the visitors in The Abyss.

## Both sides
The launch screen offers America (SAGE, Detroit, 1958) or the Soviet Union (VOZDUKH, Moscow, 1972). Each title screen has a DEFECT button (`D`) that goes back.

There is one set of rules. Each side keeps its own words, cast, faces, cities, weapons, gadgets, bosses, colours, art and tunes. The rules are v7's, so **America now differs from One Bad Week**: it flies two jet tiers at once (six F-102s and two F-106s, with the F-104 as an upgrade), and it gets the spy plane, the missile carrier and a fifth machine gag.

## Changes after the plan, at the user's request
- **The Soviet scope is an orange tube**, not green. On it, your jets, rockets and the interface are lemon and danger is crimson, so that both stand off the orange.
- **The Soviet console is MiG cockpit turquoise**, with stencilled lettering on the paint and everything that glows set into a black instrument window.

America's colours are unchanged, and the launch screen stays neutral whichever side was played last. Each side's tube colours are `tube` in `src/sides/usa.js` and `ussr.js`; the cockpit paints are indices 18 to 23 in `src/render.js`, and what uses them is `PAINT` in `src/panel.js`.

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

## Sugar (beyond what was asked)
- The hot line rings the first time a UFO shows up.
- A seventh ending, Professional Courtesy, for an operator who saw at least two and never fired on one.
- While the tubes are out, the visitor's shadow and running lights are all there is to see.
- The launch screen has a visitor crossing it every so often.
- The peaceful and provoked boss branches above.

## Modules
| File | What it holds |
|---|---|
| `side.js`, `sides/index.js`, `story.js` | Which side is loaded; text that follows it |
| `sides/usa*.js`, `sides/ussr*.js` | One side's words, cast, rules of naming, colours and art |
| `ufo.js` | The visitor: schedule, flight, wake, tubes, invasion |
| `units.js` | Tracks, jets, missiles, damage, cities, alarms, difficulty and night numbers |
| `campaign.js`, `bosses.js` | Night set-up and waves; the bosses |
| `arsenal.js`, `gags.js`, `phone.js` | Gadgets and big weapons; machine gags; calls and choice effects |
| `sim.js`, `upgrades.js` | One simulation step; upgrade pool and card art |
| `main.js` | Screens, input, event handling |
| `scope.js`, `panel.js`, `screens.js`, `shapes.js`, `fx.js` | Drawing |
| `render.js`, `font.js`, `portraits.js`, `audio.js` | Framebuffer, 5×7 font with Cyrillic, faces, synth |
| `tools/sim.mjs`, `tools/serve.py` | Headless campaign player; no-cache static server |

To change the UFO, edit the constants at the top of `ufo.js` and `planUfo`.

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
- **The wake spares the missiles that are chasing the UFO.** The feedback and the plan say it destroys everything airborne, which would make it very hard to shoot down from behind. It also spares a jet for 4 s after it has flown over to look.
- **News and boss cards pause the game and take one click to dismiss**, as before.
- **Nights 4 and 5 are thinner than in v7.** With the saucers gone the UFO's disruption and the Cold War bosses still left the slow script worse off.

## Verification (2026-12-27)
**In the browser.** Most situations were set up with the `?debug` hooks and then screenshotted:
- Real pointer clicks: choosing each side, DEFECT, starting a night, selecting a blip. The other buttons (pause, sound, resume, quit, night card, choice, pick, report) went through the same click handler at the button's position.
- The UFO with its wake and teletype message, partial and total blackout, a shoot-down and the nine-ship invasion.
- All eight late bosses (four per side), with their cards, and all seven endings on both sides.
- No console errors from the game.
- All 81 sound effects and 4 music loops rendered offline: no errors, no clipping (highest peak 0.86).

**Render test**, the real `main.js` with a stand-in page, both sides, four weeks each: every night, choice and pick, all seven boss shapes, every upgrade card. No exceptions and no missing text.

**After the colour change** the Soviet play screen (blip menu, phone, loaded big button, gag, both stages of tube failure, boss card, pause), title, night card, choice, pick, launch screen and every face were looked at again, along with America's play screen, and the render test was rerun.

**Text fit.** A script wrapped every ending, call, decision, night card, boss card and upgrade on both sides to its box. The only two it flagged, two telephone buttons of 16 letters, fit their buttons.

**Headless**, `node tools/sim.mjs 80 usa` and `node tools/sim.mjs 80 ussr`, a scripted operator taking one action every 5.5, 3.8 or 2 s that leaves the UFO alone. Wins out of 80, America / Soviet:

| | Slow (5.5 s) | Casual (3.8 s) | Sharp (2 s) |
|---|---|---|---|
| Easiest | 79 / 78 | 80 / 80 | 80 / 80 |
| Middle | 9 / 11 | 69 / 72 | 80 / 80 |
| Hardest | 0 / 0 | 9 / 10 | 79 / 80 |

A winning run is 11.5–19 minutes of play (medians), before cards, choices and picks. A player who does nothing loses on Monday at every difficulty. No run got stuck. A winning week saw about 3.5 to 4 UFOs.

With `shoot` added (20 games per setting), the script fired on every UFO and brought down every one it fired on.

## Known issues and open questions
- **Normal difficulty is harder for a slow player than v7.** v7's slow script won 24 of 80 on Five-Year Plan; this one wins 9 to 11. Turning the UFO off did not close the gap. The geese and the Bald Eagle or Mother Hen are where most runs end.
- **Balance is tuned by script.** The script never misreads a tag, never hunts for a blip and never stops to laugh.
- **Shooting the UFO may be too reliable.** The script never missed, so the invasion is in practice a choice rather than a risk you run by accident.
- **The builder has not heard the sound.** The checks above only show it plays.
- **The Russian slogans have not been checked by a native speaker.**
