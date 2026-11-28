# SAGE: lo-fi Cold War radar-scope game (plan v3)

> **Plan v3: eyes on the scope, distinct weapons, upgrades.** Based on v2. Adds what the user learned from play-testing opus-5-5 revision 2: it was still too hard, launching from the side panel pulled the eyes off the scope, machine trouble felt like chores, and the satire and feedback didn't land. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
Build a small browser game based on the 1950s SAGE air-defense system, with Dr. Strangelove-style satire. The player is a radar-scope operator using a light gun: they pick out blips, sort friendly from hostile, and send interceptors or missiles before bombers reach the cities. It should fit a weekend jam: one screen, one endless mode that keeps getting harder, sessions of about 10 minutes.

## Decisions
- **Platform:** HTML5 canvas and plain JavaScript (ES modules), no build step, opened from `index.html` through a static server.
- **Core loop:** radar-scope commander.
- **Tone:** dark comedy and satire.
- **Scope:** jam-sized, endless and escalating, with an upgrade pick between levels (including swapping BOMARC for Nike Hercules).
- **Look:** 480x300 internal resolution, a CGA-like 4-color palette, chunky ordered (Bayer) dithering, and phosphor persistence on the scope.
- **Scaling:** whole-number scaling when the window allows at least 2x; otherwise fit the window, fractional scaling allowed.
- **Controls:** the mouse is the light gun, with keyboard shortcuts as a second path (see Controls).
- **Sound:** made live with Web Audio from square, triangle and noise voices, like an 8-bit console.
- **Lose state:** losing 3 cities ends the run. The score is mainly survival time plus kills.

## Controls: keep the eyes on the scope (new in v3)
In v2 the player had to look away from the blip to the panel buttons to launch, and lost track of the sky. Every build must meet these:
- **Launch at the blip.** Selecting a blip opens a small pop-up menu right next to it on the scope, with at least F-102 and BOMARC (and a way to dismiss it). Choosing an option launches from a sensible base or site. The menu must not cover the selected blip and must stay inside the scope area.
- **Track tag at the blip.** The selected track shows a short tag beside it: track number, IFF result, and speed or altitude (enough to spot a fast high-altitude bomber). The panel may repeat this, but the player must never need the panel to decide.
- **IFF is fast.** Interrogation is instant or takes no more than ~0.3 s.
- **Keyboard shortcuts.** At minimum: launch F-102 and BOMARC on the selected track (for example `1` / `2` or `F` / `B`), cycle through visible tracks (for example `Tab`), deselect (`Esc`), pause (`P`), mute (`M`). Show them on the title screen.
- **No input lock.** Repairs never freeze the light gun or the weapons.

## Interceptors and missiles must play differently (new in v3)
- **F-102 interceptor:** slower and longer range. It needs eyes on the target: when it reaches a track it gets a **visual ID**, which shows the track's true identity even when IFF is wrong (corrupted core, ghosts). It can be **recalled or retargeted** while airborne, and returns to base to rearm. It cannot catch a fast high-altitude bomber.
- **BOMARC missile:** fast and final. Shorter range, limited stock with a slow restock, cannot be recalled. It is the only weapon that stops a fast high-altitude bomber. Shooting down an airliner with it is a scandal (a large score penalty and a satirical message).
- **Fast high-altitude bomber:** a new threat, appearing no earlier than level 3. It is readable from its track tag (speed or altitude) and noticeably faster than normal bombers, but it still respects the first-threat time below. Sending an F-102 at it should fail visibly and with a joke.
- The upshot: fighters are for doubtful tracks, missiles are for sure threats and fast movers. Builders may tune numbers freely as long as this holds.

## Readability rules (from v2, extended)
- A blip is at least about 20 pixels in area (for example a radius-3 diamond), with a solid bright core.
- **Bright phosphor is for blips only.** The sweep beam, graticule, range rings and any noise or static stay in the dim range so they never compete with blips. The pop-up menu and track tag may use bright text but must stay small.
- Blips persist long enough to stay visible for most of a sweep rotation, and leave a short fading trail (2 to 3 earlier positions) so the player can read heading.
- Text uses a bitmap font no smaller than 3x5 pixels.
- **No dead zones (new in v3).** Nothing important lives only in the lower panel or the teletype:
  - Critical alerts (a city under attack, a machine failure starting) also flash at or around the edge of the scope.
  - A city that a hostile track is heading for gets a ring or marker on the scope, and threats approaching from the lower half of the scope get the same attention as anywhere else.

## Difficulty budget (revised in v3)
v2's ramp was still too steep, both in bomber speed and in how fast the radar picture got confusing.
- **Levels:** each lasts about 60 s. Each step up raises bomber spawn rate and speed by only **~5 to 8%**.
- **Confusion ramps slowly too.** Ghost tracks, position jitter, wrong IFF and blind sectors grow at the same gentle rate. In levels 1 and 2, at most one of these effects is active at a time.
- **Raids** (several bombers at once) start no earlier than level 4.
- **Fast high-altitude bombers** start no earlier than level 3, and at first no more than one at a time.
- **First threat:** a new player has at least ~25 s from the first bomber appearing until it can reach a city.

## Machine trouble: builder's choice, within new rules
How the vacuum tubes, magnetic core memory, and 24 sites linked by modems show up in play is still up to each builder, so the builds can be compared. v2's frequent small failures felt like chores. Whatever the design:
- **Fewer, bigger events.** Level 1 averages no more than one machine event every ~40 to 60 s, and the first comes no earlier than ~30 s into a run. By level 5, no more than one every ~25 to 30 s.
- **Clear warning.** Each event announces itself at least ~3 s before its full effect lands (a flickering tube, a parity alarm, a modem squeal), on the scope and in sound.
- **Felt through the sky.** The main effect of every event is on the radar picture or on decisions (ghosts, jitter, wrong IFF, a blind sector, a slower sweep), not a separate minigame in the panel.
- **Repairs cost something, but never lock input.** For example time while the effect persists, a limited number of repair crews, or giving something up. The tension is still between the sky and the machine.
- All three subsystems must appear. Document the design in `BUILD_NOTES.md`.

## Upgrades between levels (new in v3)
- At each level break, the game pauses and offers **3 random upgrade cards; the player picks 1**. Each card has a one-line effect, a satirical memo line (from a general, a contractor, a congressman...), and a **vectorscope drawing** (see below).
- Each upgrade can be taken once; once picked it leaves the pool.
- No single upgrade, or stack of them, removes the need to make choices. Upgrades soften the ramp; they don't stop it.

### Required upgrades
| Upgrade | Effect | Offered |
|---|---|---|
| **Nike Hercules** (replaces BOMARC) | All missile sites switch to Nike Hercules. Faster than BOMARC (Mach 3.65), easily catches fast high-altitude bombers. Nuclear warhead (W31): a blast radius that kills a whole raid. The only catch: it kills **everything** in the radius, including airliners and your own fighters, with the usual penalties. No sector blinding, no city damage. It should feel great. | Level 3 break or later |
| **F-106 Delta Dart** (replaces F-102) | Faster interceptor that can catch fast high-altitude bombers. Keeps visual ID and recall. Whether it also carries a Genie nuclear rocket is the builder's choice. | Level 3 break or later |
| **DEW Line** | Bombers appear farther out, buying more time before they reach cities. | Any break |
| **IFF Mark X** | IFF stays correct even when the core memory is corrupted. | Any break |
| **Second repair crew** | Two repairs can run at once. | Any break |
| **Duck and Cover pamphlets** | Each city survives one extra hit. The memo should doubt the pamphlet's effectiveness. | Any break |
| **Microwave relay links** | Modem links fail less often and redialing always works. | Any break |

Builders add **at least 3 more** of their own (pool of 10 or more), and record them in `BUILD_NOTES.md`.

### Vectorscope card art
- **Nike Hercules and F-106 cards get a big diagram:** a side-view wireframe of the missile or aircraft, traced live by a bright beam dot stroke by stroke, like an oscilloscope, with phosphor afterglow on the lines. When the trace finishes, labels pop in. Nike Hercules: the four-rocket booster cluster, the sustainer, the W31 warhead, and "MACH 3.65". F-106: the delta wing, the area-ruled fuselage, and its top speed.
- **Every other card gets a small traced icon** in the same style (for example a radar dish for the DEW Line, a pamphlet, a microwave tower).
- Drawings use only the 4 palette colors. The trace takes about 1 to 2 s, and the player can pick a card before it finishes.

## Satire and juice (new in v3)
- **Big moments:** kills get a flash and an explosion bloom; a lost city gets a short screen shake and a newsreel-style card with a punchline. Effects stay within the 4-color palette and must not hide the scope for more than ~1.5 s (or the game pauses while they show).
- **Characters:** at least 3 recurring characters speak in the teletype and on cards (for example a gung-ho general, a nervous tube technician, a congressman worried about the budget), each with a recognizable voice.
- **Sound:** a klaxon for city danger, a phone ring for incoming calls or memos, a short tune for the title and for game over, and clearly different launch sounds for F-102 and BOMARC.
- **After-action report:** the game-over screen is a mock report: time survived, bombers stopped, airliners shot down, money spent (each launch and repair has a satirical price), and medals awarded, however undeserved.

## File layout (inside each build folder)
- `index.html`: canvas and the script tag
- `src/main.js`: fixed-timestep loop, scaling, state machine (title, play, upgrade pick, game over)
- `src/render.js`: palette, dither patterns, primitives, screen effects, presenting the frame
- `src/scope.js`: radar sweep, phosphor persistence, blips, track tags, pop-up menu, light-gun selection
- `src/units.js`: bombers (normal and fast high-altitude), airliners, interceptors, missiles, SAM sites, cities
- `src/director.js`: wave spawning and difficulty ramp
- `src/upgrades.js`: upgrade pool, the pick screen, and the vectorscope card drawings
- `src/audio.js`: Web Audio synth for sound effects and jingles
- `src/machine.js`: machine trouble
- `src/text.js`: bitmap font, characters, and the satirical teletype and card lines
- Extra modules (for example a `panel.js` for the side console) are fine; list them in `BUILD_NOTES.md`.

## Build order
1. Loop, 480x300 scaled canvas, palette and dither test screen
2. Scope with sweep, persistence and blips that meet the readability rules; click to select, track tag, pop-up menu, keyboard shortcuts
3. Units and both weapons with their differences (visual ID, recall, fast high-altitude bomber), intercept resolution, cities, lose state
4. Director: waves, mix of friendlies and hostiles, difficulty ramp within budget
5. Scope-edge alerts and threatened-city markers
6. Audio synth and sound effects
7. Title and game-over screens (after-action report), characters, satirical text, score, juice
8. Upgrades between levels, including Nike Hercules, F-106 and the vectorscope card art
9. Machine trouble

## Verification
- Serve the build folder with a static server (for example `python -m http.server`) and open it in a browser
- Check that only the 4 palette colors appear and that scaling stays crisp at 2x or more
- **Readability:** in a screenshot, every live track is obvious at a glance, the sweep is clearly dimmer than the blips, and the pop-up menu never covers its blip
- **Eyes on the scope:** play a full level using only the scope (pop-up menu and track tag) without looking at the panel, and again using only keyboard shortcuts for launches
- **Weapons:** an F-102 visually IDs a track with corrupted IFF, can be recalled, and fails against a fast high-altitude bomber; a BOMARC stops one
- **Budget:** log bomber spawns and machine events over a 5-minute run; check the per-level ramp stays within ~5 to 8% and event gaps fit the budget, and that in levels 1–2 no two confusion effects overlap
- **Dead zones:** a bomber heading for a city in the lower half of the scope triggers the city marker and a scope-edge alert
- **Upgrades:** Nike Hercules and F-106 are never offered before the level 3 break and never twice; the Nike Hercules card traces its diagram stroke by stroke, then shows labels; a Nike Hercules blast destroys a raid and also any airliner or fighter inside the radius
- Play a full run: pick an upgrade at each level break, handle at least one event from each subsystem, lose 3 cities, read the after-action report, restart
- Check that audio starts on the first click, as browsers require
