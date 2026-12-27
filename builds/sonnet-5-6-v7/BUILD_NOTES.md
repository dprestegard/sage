# Build notes: VOZDUKH, The Five-Day Plan

- **Model:** Claude Sonnet 5.6 (`claude-sonnet-5-6`)
- **Effort:** xhigh (the reasoning effort setting used for this build)
- **Plan:** v7, `plans/plan-v7-motherland.md` (written by this build from the user's request)
- **Started from:** a copy of `builds/sonnet-5-6` at commit `7ad3122` (that folder last changed in `622f846`)
- **Built:** 2026-12-27. Not yet played by the user.

## Run it
```powershell
python builds/sonnet-5-6-v7/tools/serve.py
```
Then open http://localhost:8169. This server turns browser caching off, so a reload always picks up new code. `python -m http.server 8169 --directory builds/sonnet-5-6-v7` also works. `?seed=N` repeats a run. `?debug` exposes test hooks as `window.__sage`.

## What the user asked for
- "The new version is fantastic, let's do a soviet version now, defending the motherland."
- Two interceptor tiers flying at once: a short-range MiG and a faster, longer-range one, with more of the short-range kind, in place of the F-102 to F-106 upgrade.
- "Totally over the top soviet communist propaganda of course."

## What changed from One Bad Week
- You are a radar operator in Moscow. Six Soviet cities, a new cast, new calls, decisions, bosses, weapons, gags, endings and upgrades. All text is new.
- Two tiers of jets, both on the console from Monday.
- Aliens have jobs, to answer the one complaint about v6.
- Two new enemy planes that give the long-range jet its reason to exist.
- A red and gold console beside the green scope, posters, Cyrillic slogans with translations, a state newspaper, an anthem and a balalaika.

## Two tiers
| | MiG-21 (key `1`) | MiG-25 (key `2`) |
|---|---|---|
| How many | 6 | 2 |
| Reach | Inside the dashed ring (150 px from Moscow; the MiG-23 upgrade gives 172) | The whole scope |
| Speed | 20 px/s (MiG-23: 28) | 46 px/s |
| Fast high-altitude bombers | Cannot climb to them | Catches them |
| Damage to a boss | 1 | 2 |

Both look before they shoot and both can be recalled. `3` or right-click fires a rocket.

## New things in the sky
| | From | What it does | Answer |
|---|---|---|---|
| Spy plane | Tuesday | Circles outside the ring taking photographs. A full film costs score and big-button meter | MiG-25 |
| Missile carrier | Wednesday | Stops outside the ring, counts down, launches a fast missile | MiG-25 or rocket before it launches; only rockets stop the missile |
| Abductor | Thursday | Hovers over a city and beams it up, with a countdown | Kill it, and the city goes back |
| Impostor | Thursday | A saucer in an airliner's hat that answers FRIEND, oddly, and wobbles | A pilot or a gadget unmasks it |

## Modules
Same layout as One Bad Week.

| File | What it holds |
|---|---|
| `units.js` | Tracks, both jet types, rockets, damage, cities, alarms, difficulty and night numbers |
| `campaign.js`, `bosses.js` | Night set-up and waves; the five bosses |
| `arsenal.js`, `gags.js`, `phone.js` | Tea, PAPERS! and big weapons; machine gags; calls and choice effects |
| `sim.js`, `story.js`, `upgrades.js` | One simulation step; all text; upgrade pool and card art |
| `main.js` | Screens, input, event handling |
| `scope.js`, `panel.js`, `screens.js`, `fx.js` | Drawing |
| `render.js`, `font.js`, `portraits.js`, `audio.js` | Framebuffer, 5×7 font with Cyrillic, faces, synth |
| `tools/sim.mjs`, `tools/serve.py` | Headless campaign player; no-cache static server |

## Machine trouble
One gag at a time, fixed with one click, and it gives up after 26 s if ignored.

| Gag | First seen | Effect | Fix |
|---|---|---|---|
| Blown tube | Monday | Sweep takes 1.8x as long | Click the glowing tube |
| Capitalist cockroach in the relays | Tuesday | IFF answers come back garbled | Click the cockroach |
| Drunk mechanic | Wednesday | He drinks the coolant: no MiG-25 (gives up after 8 s with the locked tank upgrade) | Click the mechanic |
| Abduction | Thursday | A saucer takes the samovar and PAPERS!, the score readout or the teletype | Click the saucer |
| Vertical hold | Friday | The picture rolls | Smack the cabinet; a bonus if the picture is lined up |

## Difficulty
| | Dacha Weekend | Five-Year Plan | Shock Worker |
|---|---|---|---|
| Spawn interval | ×1.35 | ×0.94 | ×0.68 |
| Enemy speed | ×0.86 | ×1 | ×1.2 |
| Cities lost that end the run | 4 | 3 | 3 |
| Tea and PAPERS! per night | 3 | 2 | 1 |
| Meter needed to load the big button | 12 | 15 | 17 |
| Boss hit points | ×0.75 | ×1 | ×1.2 |

To retune, edit `DIFFS` in `src/units.js`; the per-night numbers are `NIGHT_TUNE` in the same file.

## Departures from the plan
- **News and boss cards pause the game and take one click to dismiss**, as in v6. The plan says the propaganda never delays a click; these cards do, though nothing moves while one is up.
- Balance was tuned after the first scripted runs came out far too hard: thinner waves, weaker bosses, and a boss now waits for stragglers to clear. The plan sets no numbers.

## Verification (2026-12-27)
**In the browser.** Most situations were set up with the `?debug` hooks, then clicked or screenshotted:
- Mouse controls were exercised: title difficulty, night card, blip menu rows and its X, recall, right-click fire, jet slots, tea, PAPERS!, the big button, phone, tube, smack, cockroach, mechanic, saucer, decision, pick, pause, sound, quit and the report. Some were real pointer clicks; the rest went through the same click handler at the button's position.
- All five bosses, all five big weapons, all five gags, all six endings, the spy, the carrier and its missile, the abductor and the impostor were seen.
- An autopilot played a whole week on Dacha Weekend through the real screens: five bosses, four decisions, four picks, no errors.
- All 66 sound effects and 3 music loops were rendered offline: no errors, no clipping (highest peak 0.89). The teletype tick, unchanged from v6, is close to silent.
- A script checked that calls, cards, endings, upgrade text and chatter fit their boxes.
- The blip menu never covered its own blip at any of 25,752 positions tried.

**Headless**, `node tools/sim.mjs 80`, a scripted operator taking one action every 5.5, 3.8 or 2 s:

| | Slow (5.5 s) | Casual (3.8 s) | Sharp (2 s) |
|---|---|---|---|
| Dacha Weekend wins | 79/80 | 80/80 | 80/80 |
| Five-Year Plan wins | 24/80 | 75/80 | 80/80 |
| Shock Worker wins | 0/80 | 17/80 | 80/80 |

A winning run is 11.4–18.1 minutes of play (medians), before cards, decisions and picks. A player who does nothing loses on Monday at every difficulty (80 runs each). No run got stuck.

## Known issues and open questions
- **Balance is tuned by script.** The scripted operator never misreads a tag, never hunts for a blip and never stops to laugh. A real player may find it harder than the table suggests.
- **Shock Worker is a little harder than v6's DEFCON 1** for the casual script (17/80 against 23/80), and a sharp script never loses on any difficulty.
- **The geese and the Bald Eagle are the walls** for slow players on Five-Year Plan.
- **The builder has not heard the sound.** The checks above only show it plays.
- **The Russian slogans have not been checked by a native speaker.**
- The blip menu can cover another blip or a city. It never covers its own.
