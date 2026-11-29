# SAGE: lo-fi Cold War radar-scope game (plan v5)

> **Plan v5: the same game as v4, in plain game language.** Rules and numbers match v4; some wording and a few in-game names changed. It is based on v3 and on the sonnet-5-5 build of it, which play-testers rated highly for its visual design, characters, dialogue, art, overall feel and the Nike Hercules. v5 **starts from a copy of that build** and changes only what this plan lists, so "new in v4" and similar marks mean new compared with that build. What the user found after play-testing it: repairs never added pressure, the ramp was too gentle, the 4-color dithered look should become an analog radar beside a VGA console, city alarms sometimes went off for friendly traffic, the player's shots never missed, enemy bombers never fought back, and one Hercules shot cleared every 3-ship raid. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
Build a small fictional arcade game for the browser, inspired by the 1950s SAGE air-defense system, with Dr. Strangelove-style satire. It is a cartoon of the Cold War, not a simulator: the speeds, ranges, timings and percentages in this plan are invented game-balance values (screen distances, countdowns and dice rolls), chosen to make it fun. They don't describe how real equipment performs. The player is a radar-scope operator using a light gun: they pick out blips, sort friendly from hostile, and send interceptors or missiles before bombers reach the cities. It should fit a weekend game jam: one screen, one endless mode that keeps getting harder, sessions of about 10 minutes.

## Starting point (new in v4)
1. Copy the sonnet-5-5 build into your own folder, for example:
   ```powershell
   Copy-Item -Recurse builds/sonnet-5-5 builds/<model-name>-v5
   ```
2. Run the copy and confirm it plays before changing anything.
3. Replace the copied `BUILD_NOTES.md` with your own. Record this plan's version, your reasoning effort, and the git commit of `builds/sonnet-5-5` you copied. Link to sonnet-5-5's notes for anything you kept unchanged rather than copying them.
4. **Exception to the README rule:** you may read `builds/sonnet-5-5/` because it is your starting point. Never edit it, and never read or import from any other build folder. After the copy, your build shares no code with it at runtime.
5. **Keep everything this plan doesn't change**: the pop-up launch menu, track tag, keyboard shortcuts, characters and their voices, cards, teletype, callouts, audio, upgrade pick screen, after-action report, score, `?seed=N`, `?debug` and the DOM-free simulation modules (`units.js`, `director.js`, `machine.js`) that run headless in Node. Where this plan gives a number, it replaces the build's number. Where it doesn't, keep the build's.

### Carried-over interview answers
The sonnet-5-5 builder interviewed the user. These answers still apply, with the changes noted:

| Question | sonnet-5-5 answer | In this plan |
|---|---|---|
| How forgiving? | Relaxed start, levels 1–2 calm, runs of about 10 minutes | **Only level 1 is calm.** A good player loses the third city around **8–10 minutes** in |
| Humor and feedback? | Strangelove farce: loud recurring characters on big cards, short callouts on the scope | Unchanged |
| Slow down while the menu is open? | No, full speed | Unchanged |
| Machine trouble? | One-key triage: limited crews, choose which fault first, or ride it out | **Diagnose and time it:** symptoms only, a repair takes the subsystem offline, and faults never clear by themselves |

## Decisions
- **Platform:** HTML5 canvas and plain JavaScript (ES modules), no build step, opened from `index.html` through a static server.
- **Core loop:** radar-scope commander.
- **Tone:** dark comedy and satire.
- **Scope:** game-jam sized, endless and escalating, with an upgrade pick between levels.
- **Look (changed in v4):** two layers. An **analog radar scope** drawn smoothly at full screen resolution with a P7 phosphor, beside a **VGA-style console** on a 768×480 grid with 16 colors. No dithering. See Look.
- **Controls:** the mouse is the light gun, with keyboard shortcuts as a second path.
- **Sound:** made live with Web Audio from square, triangle and noise voices, like an 8-bit console.
- **Lose state:** losing 3 cities ends the run. The score is mainly survival time plus enemy planes stopped.

## Look (rewritten in v4)
### Layout
- One 16:10 frame on a **768×480 logical grid**: the scope region is the left 480×480 (circle about 460 px across, radius R ≈ 230), the console the right 288×480 (36 characters per line in an 8-px font).
- **Rescale v3 first.** The sonnet-5-5 build measures distances and speeds in pixels of a 146-px-radius scope. Multiply every distance, speed and radius by k = R / 146 (about 1.58) so all timing stays the same, then apply this plan's changes. New numbers in this plan are given as fractions of R.

### Analog scope layer
- Drawn at the screen's real resolution, not on a pixel grid: anti-aliased strokes, soft glow, continuous phosphor decay, no dithering, no palette limit.
- **P7 phosphor**, the classic 1950s radar tube, in two parts:
  - **Flash:** a blip flashes blue-white (around `#dfe9ff`) when the sweep paints it, fading within about 0.2–0.3 s.
  - **Afterglow:** yellow-green (around `#b8d040`, fading through `#5a6a1c` to black) that lasts several seconds, so a blip stays visible for most of a sweep rotation.
  - A simple way to build it: two persistence buffers, one fast-decaying and one slow, composited additively.
- **Sweep:** a thin line with a short, dim trailing glow.
- **Map overlay:** a faint, steady outline of the coast and the Great Lakes, like the map overlay on a real SAGE console. Optional state lines. It is not painted by the sweep.
- **Range rings and bearing marks:** dim, and they may sit on the bezel. **Noise:** fine analog grain in the dim range, never blip-shaped.
- **Bezel:** a CRT bezel around the scope with a slight vignette. It must not hide blips at the rim.
- **Explosions** happen on this layer. The Nike Hercules blast must stay the best moment in the game: a blue-white flash, an expanding ring, and an afterglow scar that fades over several seconds. The bright part must not hide the scope for more than ~1.5 s.

### VGA layer
- Everything digital: the console, track tags, the pop-up menu, banners, callouts, cards, the title, the pick screen and the report. The tag, menu and callouts are drawn over the scope region on this layer, so they stay crisp.
- One indexed framebuffer, 768×480, with a **16-entry palette** picked as if from VGA's 18-bit DAC (6 bits per channel). Only those 16 colors can reach this layer, as v3's 4-color framebuffer enforced for its palette.
- Whole-number scaling in device pixels when 2x or more fits; otherwise fit the window, fractional allowed. The two layers stay aligned at every scale.
- **Fonts:** original VGA-style bitmap fonts: 8×16 for headings and cards, 8×8 for tags, the menu and dense console text. Nothing smaller than 8×8. Don't copy a ROM font.

### Nixie tubes
- The **mission clock** (MM:SS), **score** and **missile stock** are nixie tubes on the console: an orange glowing numeral, the unlit numerals faintly stacked behind it, and a honeycomb mesh, about 10×18 px or larger. Draw them at full resolution with glow, like the scope, set in VGA-drawn bezels. More counters (money spent, for example) are the builder's choice.

### Vectorscope card art
- The v3 rules stand: Nike Hercules and F-106 get a big traced diagram, every other card a small traced icon, the trace takes 1–2 s, and the player can pick before it finishes. In v4 the art is drawn with the analog renderer (a smooth glowing beam with P7 afterglow) in a window on the VGA card. The 4-color limit no longer applies to it.

## Cities and map (changed in v4)
- Six cities, placed **roughly in their real relative positions** and stretched as needed so each one sits at **55–80% of R** from the center and no two are closer than ~0.3 R. Suggested set around a scope centered on southern Michigan: DULUTH (northwest), BOSTON (northeast), NEW YORK (east), WASHINGTON (southeast), ST. LOUIS (southwest), OMAHA (west). Keep sonnet-5-5's punchlines for cities that stay and write new ones in the same voice.
- Two fighter bases and three missile sites, placed so **every city is inside at least one missile site's range** while most of the rim is not.
- **Four or five outlying radar sites** are shown as small dim marks. Modem faults, static bombers and attacks on your bases all use them (see below).
- **The first-threat rule still holds:** every enemy has at least ~25 s from first appearing until it can reach its goal. Enemies head for cities near the rim from the far side, as sonnet-5-5's course plotting already does.

## Controls: keep the eyes on the scope (from v3)
- **Launch at the blip.** Selecting a blip opens a small pop-up menu right next to it on the scope, with the fighter and missile options and a way to dismiss it. Choosing an option launches from a sensible base or site. The menu must not cover the selected blip and must stay inside the scope area.
- **Track tag at the blip.** The selected track shows a short tag beside it: track number, IFF result, and speed or altitude (enough to spot a fast high-altitude bomber). The player must never need the panel to decide.
- **IFF is fast.** Interrogation takes no more than ~0.3 s.
- **Keyboard shortcuts.** At minimum: launch the fighter and the missile on the selected track (`1` / `2`), cycle through tracks (`Tab`), deselect (`Esc`), pause (`P`), mute (`M`). Show them on the title screen.
- **Repair keys (changed in v4):** `Q` / `W` / `E` send a crew to the tubes, the core or the modems, which is the player's diagnosis. `Space` no longer picks a fault for you. Clicking a knocked-out site, base or radar opens the pop-up menu with **SEND CREW**.
- **No input lock.** Repairs never freeze the light gun or the weapons. A repair can take a subsystem offline (see Machine trouble), which hurts the picture or the information, never the controls.

## IFF marks on the scope (new in v4)
- When an IFF answer comes back, a small mark appears beside that blip: one shape each for `FRIEND`, `NO REPLY` and `GARBLED`. It **fades over 2–3 sweeps**. After that the player has to re-check or remember.
- A **visual ID** from a fighter leaves a permanent mark (bomber, airliner, or nothing) for the life of the track.
- Marks are smaller and dimmer than blips, distinct from each other and from the blip shape, and drawn on the scope layer in phosphor tones. The exact symbols are the builder's choice (letters, or NTDS-style circle, diamond and square, for example).
- Wiping marks is part of the core-memory repair (see Machine trouble).

## City alarms: two tiers (bug fix, new in v4)
In sonnet-5-5 most "UNDER ATTACK" alarms were false. In a 60-run headless test only about 15% came from real bombers. An IFF `FRIEND` lost its pass 11 s from a city, so airliners flying over or landing at cities set off the klaxon, along with ghosts and tracks nobody had asked about. (The "RAID!" callout itself was always real.) In v4 the alarm reflects what the system believes:

| What the system knows about the track | Alarm |
|---|---|
| Last IFF answer `NO REPLY`, visual ID BOMBER, an `S` track (a located static bomber), or a fast missile | **Hostile:** klaxon, `!! <CITY> UNDER ATTACK <N>S !!` banner, solid blinking ring, rim chevron, as in v3 |
| Last answer `GARBLED`, or never asked | **Unknown:** one soft chime when it starts, a dashed ring on the target, a small `UNKNOWN INBOUND` note. No klaxon, no flashing banner |
| Last answer `FRIEND`, or visual ID AIRLINER or NOTHING | **None**, even when it is heading for a city |

- So a wrong IFF answer (core fault) can let a bomber slip through with no klaxon. That is the price of leaving the core fault unrepaired. The lost-city newsreel should rub it in ("IT SAID IT WAS A FRIEND").
- Alarms update the moment an answer changes. The same tiers apply to sites, bases and radars under attack (see Attacks on your bases).
- While the core is being repaired, the computer is offline: no alarms and no threatened-city markers (see Machine trouble).

## Fighters and missiles (changed in v4)
v3's roles still hold: fighters are for doubtful blips and can be recalled, missiles are fast and final. The F-102 gets a visual ID first, can't catch a fast bomber, and holds fire on an airliner. A BOMARC takes out whatever it is sent at, airliner included. New in v4: **shots can miss, fighters get a limited number of tries, and bombers fight back.**

| Hit chance | vs bomber | vs fast bomber | vs `S` track | vs fast missile | Tries |
|---|---|---|---|---|---|
| F-102 | 75% | can't catch | 55% | can't catch | 2 per launch |
| F-106 | 85% | 75% | 65% | can't catch | 2 per launch |
| BOMARC | 80% | 70% | 55% | 60% | 1 |
| Nike Hercules | blast, always | blast, always | blast, always | blast, always | 1 |

Each percentage is the chance that one dice roll hits. These are starting balance values that builders may tune, keeping the same ranking between the four.
- **Fighter's turn:** reach the blip, visual ID (as v3), then take a shot. A miss shows `MISS` at the blip. The fighter tries again by itself about 2.5 s later if it has a try left, then heads home (`WINCHESTER`). The player can recall it at any time.
- **Missile miss:** `MISS` at the blip. The missile is gone and its cost spent, and the player decides whether to spend another.
- **Bombers fight back:** each time a fighter takes a shot at a bomber, fast bomber, static bomber or carrier, there is a ~15% chance that the tail gunner hits the fighter. Two times in three it is damaged (aborts, flies home, rearm takes 50% longer). One time in three it is lost (replacement after the v3 delay, a money line, and a callout). The visual ID pass is safe.
- **Static spoils the aim:** the player can only pick a static bomber once the computer has placed its `S` track, and hit chances against it are lower (see the table), unless the player has the Static Sniffers upgrade.
- **The Hercules keeps everything that made it great:** it always goes off, takes out everything in its circle, including airliners and your own fighters, and spares cities. Raids are made harder instead (see Group raids).

## New enemies (new in v4)
They unlock on a schedule (see Difficulty budget). The first time each one appears, a briefing card pauses the game, as the first fast bomber does in sonnet-5-5.

### Static bombers
- A static bomber paints **no blip** on the main radar. Instead the main radar shows a **static wedge**: a noisy wedge from the scope center pointing its way, with no clue how far out it is. Other blips inside the wedge are hidden from the main radar too.
- Each outlying radar site close enough to it shows its own fainter **static line**, running from that site through the static bomber. The lines cross where it really is, and a sharp player can see that by eye.
- **The computer works it out over time:** once two or more static lines have been showing for about 2–3 sweeps, an `S` track appears where the static bomber is. It can be selected, tagged and engaged like any track, and it counts as hostile for alarms. Losing a line (a radar site in a modem fault or knocked out) pauses this progress, and being left with only one line resets it. A core repair removes every `S` track.
- Static wedges and lines stay in the dim-to-medium range and look like noise, never like a blip. While static is showing but there is no `S` track yet, show a `STATIC` note with its own sound. It has no city alarm, since where it's headed is unknown.

### Attacks on your bases
- Some bombers head for one of your **missile sites, fighter bases or outlying radar sites** instead of a city. That site gets the same tiered ring as a city, labeled with its name.
- **A hit puts the site out of action** until a repair crew restores it (about 12–15 s of crew time, shared with machine faults):
  - **Missile site:** can't launch.
  - **Fighter base:** can't launch. Its airborne fighters land at the other base.
  - **Radar site:** its wedge of the scope goes dark and its static line is lost.
- These sites don't count toward the 3-city loss. A hit costs money on the report and a callout.

### Missile carriers
- They look like a normal bomber on the radar (`NO REPLY`). Only a visual ID reveals `CARRIER`.
- At a launch point, while still well short of its city, a carrier launches a **fast missile** toward the city and turns for home. The launch gets its own sound and a `MISSILE AWAY` callout.
- The fast missile is a new track (about 2.5–3x bomber speed) and counts as hostile at once. Only your missiles can stop it (see the hit-chance table). Fighters can't catch it.
- Timing: at least ~15 s from the carrier appearing to its launch point, so it can be stopped before launch. At least ~25 s from the carrier appearing to the fast missile reaching the city.
- A carrier heading home is worth points but is no longer a threat.

## Group raids (changed in v4)
- **3-ship raids split.** A raid enters in a tight formation that one Hercules circle can cover (neighbors no more than ~0.1 R apart). At a split point **35–55% of the way to its city**, the bombers turn toward different places and spread out, so about 4 s after the split no circle covers more than two of them and about 8 s after, none covers more than one. A Hercules launched early, before the split, gets all three; a late one gets one or two. Tune missile site ranges and split points so that window is usually real but short.
- **Bigger raids from level 7:** 4–6 bombers in two or three smaller groups that split the same way, sometimes led by a static bomber whose wedge hides the rest until they move out of it.
- A raid still counts as one spawn per bomber in the rate budget (as in sonnet-5-5), so raids never raise bombers per minute.

## Readability rules (from v3, adapted to the analog scope)
- A blip is a glowing dot about 5 px in radius or more on the 768×480 grid (v3's radius-3 diamond scaled by k), with a bright core.
- **The bright P7 flash is for blips and explosions only.** The sweep, graticule, range rings, map overlay, static and noise stay clearly dimmer, so nothing competes with blips. The pop-up menu, track tag and IFF marks stay small.
- Blips stay visible for most of a sweep rotation and leave a short fading trail (2–3 earlier positions) so the player can read heading. The P7 afterglow does this naturally.
- **No dead zones.** Critical alerts (a city under attack, a machine fault starting) also flash at or around the edge of the scope. A threatened city gets a ring or marker on the scope, and threats from the lower half of the scope get the same attention as anywhere else.

## Difficulty budget (revised in v4)
- **Levels last about 60 s.**
- **Level 1 is the only calm level:** sonnet-5-5's level 1 pacing (one bomber per ~14.5 s at the base speed, the scripted teaching airliners), at most one machine fault at a time, and no raids, fast bombers or new threats.
- **From level 2, each level raises bomber spawn rate by ~11% and speed by ~6%** (sonnet-5-5 used 7.5% and 6.5%). These are starting values: tune them toward the run-length target.
- **One new threat per level, levels 2–7:**

| Level | New |
|---|---|
| 2 | Fast high-altitude bomber (one at a time) |
| 3 | 3-ship raids that split |
| 4 | Static bombers |
| 5 | Attacks on your bases |
| 6 | Missile carriers |
| 7 | Bigger raids (4–6), sometimes led by a static bomber |
| 8+ | Mixes; caps rise (two fast bombers or two static bombers at once, raids more often) |

- **Confusion effects** (ghosts, jitter, wrong IFF answers, stale or dark sectors) grow ~6% per level, as in sonnet-5-5.
- **First threat:** at least ~25 s from any enemy appearing until it can reach its goal (for carriers, until the missile could arrive).
- **Run-length target:** a good human player loses the third city around **8–10 minutes** in. Measure with sonnet-5-5's scripted operators, giving them the new rules: they must diagnose faults after a reaction delay and live with misses. Aim for a median of about **7–10 min for the Casual operator** (4.5 s per action) and **11–15 min for the Sharp one** (2 s per action), down from 19.8 and 25+ min in sonnet-5-5. Scripted operators never misread a tag, so confirm with a human play-test.

## Machine trouble: diagnose and time it (rewritten in v4)
In sonnet-5-5 a banner named the key, one press fixed it in a few seconds, and faults burned out by themselves, so repairs added no pressure. In v4 the player has to **work out what broke** and **pick a moment to take the hit**, because a repair takes its subsystem offline and an unrepaired fault never goes away.

| Key | Subsystem | Fault symptoms (scope · sound · panel) | Repair: offline while the crew works |
|---|---|---|---|
| `Q` | Vacuum tubes | Sweep slows (about 1.6–1.85x) and the trace dims and flickers; from level 3 positions jitter. Tube crackle. One tube in the panel's tube bank flickers | ~5 s: **the sweep stops.** No new paints; the afterglow fades on the old picture |
| `W` | Core memory | Some IFF answers come back wrong, and asking again after a wrong one can give a different answer. Ghost tracks appear (no more than 2 at a time, a new one every ~15 s). In level 1 only one of the two. Parity beeps. The panel's core plane sparkles | ~6 s: **COMPUTER OFFLINE.** No IFF; every IFF answer and mark is wiped; no city alarms or markers; `S` tracks lost. Ghosts vanish when it's done |
| `E` | Modem links | One radar site's link garbles: blips in its wedge update late (stale positions) and drop out at random, and that site's static line is lost. Modem squeal. A dark or blinking lamp on the panel's modem board | ~6 s, with a 35% chance of a busy signal (+4 s): **the wedge goes fully dark** |

- **Faults never clear by themselves.** A fault stays until it is repaired.
- **Warning:** at least ~3 s before the effect lands: a generic machine alarm, the subsystem's own sound, the panel clue, and a dashed ring around the rim. The banner reads `MACHINE FAULT: DIAGNOSE (Q TUBES · W CORE · E MODEM)` and **never names the subsystem**. The panel never prints `FAULT` beside a subsystem's name either; its pictures are the clue, and looking costs eye time.
- **Wrong guess:** the crew inspects a healthy subsystem, which goes offline for about half its repair time. Then it reports back (`NOTHING WRONG WITH THE TUBES, SIR`) and takes its coffee break, and the trip costs money.
- **Crews:** one at the start, a second from the upgrade. A 5 s coffee break after each job. Crews also repair knocked-out sites, bases and radars, so machine faults and bomb damage compete for them.
- **Schedule:** first warning 30–40 s into a run. Minimum gap between new faults: 55 / 48 / 42 / 36 s at levels 1–4 and 30 s from level 5, plus up to 7 s. In level 1, never two faults at once. A new fault only hits a healthy subsystem that isn't being repaired, so at most three machine faults can be live at once.
- **Teaching:** the first fault of each type opens a briefing card (pausing the game) that names it and shows its symptoms: "THIS IS WHAT A TUBE FAULT LOOKS LIKE." After that, no fault is ever named.
- Repairs never lock input (see Controls).

## Upgrades between levels (from v3, extended)
- At each level break the game pauses and offers **3 random upgrade cards; the player picks 1**. Each card has a one-line effect, a satirical memo line, and vectorscope art. Each upgrade can be taken once.
- No single upgrade, or stack of them, removes the need to make choices. Upgrades soften the ramp; they don't stop it.
- Nike Hercules and F-106 are offered from the level 3 break, never earlier (as v3).

### Kept from v3 and sonnet-5-5 (effects updated where marked)
| Upgrade | Effect |
|---|---|
| **Nike Hercules** | Replaces BOMARC, as v3. Unchanged; it should still feel great |
| **F-106 Delta Dart** | Replaces F-102: faster, catches fast bombers, keeps visual ID and recall. Better hit chances (see the hit-chance table) |
| **DEW Line** | Bombers appear farther out |
| **IFF Mark X** | IFF stays correct during a core fault. The fault still makes ghosts |
| **Second repair crew** | Two repairs can run at once |
| **Duck and Cover** | Each city survives one extra hit |
| **Microwave relays** | Modem faults come less often and redialing always works |
| **Industrial Percolator** | Crews work 40% faster on every job, so offline time is shorter |
| **Missile Appropriation** | +2 missile capacity, restock 30% faster |
| **Alert Hangars** | Fighters rearm twice as fast |
| **Long Phosphor** *(updated)* | Longer trails, a heading line on every track, and IFF marks last twice as long |
| **Ground Observer Corps** | Tracks near a city are visually identified for free |
| **Crate of Spare Tubes** *(updated)* | Tube repairs take half as long, and tube faults never jitter |

### Required new upgrades (v4)
| Upgrade | Effect | Offered |
|---|---|---|
| **Marginal Checking** | Named after the AN/FSQ-7's real maintenance feature. Fault warnings come 3 s earlier, and the panel names the faulty subsystem 5 s into the warning | Any break |
| **Static Sorter** | `S` tracks appear twice as fast, and losing a static line doesn't set them back | From the level 4 break |
| **Static Sniffers** | No hit-chance penalty against `S` tracks | From the level 4 break |
| **Hardened Sites** | Every missile site, base and radar site survives one hit | From the level 5 break |
| **MB-1 Genie** | The F-106 carries a rocket with a small area burst. Its shot always hits and also takes out anything within ~0.4 of the Hercules radius, friend or foe | Only after the F-106 is taken |

The pool is now 18. Builders may add more, and record them in `BUILD_NOTES.md`.

## Satire and juice (from v3)
- **Big moments:** each enemy stopped gets a flash and an explosion bloom; a lost city gets a short screen shake and a newsreel-style card with a punchline. Effects must not hide the scope for more than ~1.5 s, or the game pauses while they show.
- **Characters:** keep sonnet-5-5's recurring characters and their voices. Give them lines for the new events: misses, tail-gunner hits, static bombers, new `S` tracks, carriers and missile launches, knocked-out sites, wrong diagnoses, the computer going offline, and a bomber that slipped through on a wrong IFF answer.
- **Sound:** keep the klaxon, phone ring, tunes and distinct launch sounds. Add a soft chime for an unknown inbound, distinct alarm sounds for each subsystem, a static hiss, a carrier launch, and a miss.
- **After-action report:** keep it, and add lines for misses, fighters lost to tail gunners, wrong diagnoses, offline time, and sites knocked out.

## File layout
Keep sonnet-5-5's modules. New modules are fine; list them in `BUILD_NOTES.md`. Likely candidates:
- `src/analog.js`: the full-resolution scope layer (P7 persistence, glow, sweep, map overlay, static, explosions)
- `src/vga.js` (or a reworked `render.js`): the 768×480 16-color framebuffer, fonts and presenter
- `src/nixie.js`: nixie tube counters
- `src/threats.js`: static bombers, attacks on your bases, carriers and fast missiles, raid splitting

Keep the simulation free of DOM, audio and drawing, so it still runs headless.

## Build order
1. Copy sonnet-5-5, run it, start `BUILD_NOTES.md` (see Starting point)
2. Fix the city alarms (two tiers), with a headless test
3. New layout: 768×480 grid, rescale distances by k, VGA layer with 16 colors and new fonts, everything still playable
4. Analog scope layer: P7 phosphor, sweep, glow, bezel, map overlay; spread-out cities, bases, sites and radar sites
5. IFF marks that fade, and permanent visual-ID marks
6. Deeper shooting: hit chances, limited tries, misses, bombers fighting back
7. Machine trouble rework: diagnosis, offline repairs, faults that never clear, crews repairing sites
8. Raids that split, then the new enemies one at a time: static bombers with their wedges and lines, attacks on your bases, carriers with fast missiles, bigger raids
9. Difficulty ramp and unlock schedule, tuned with headless runs
10. New and updated upgrades with card art
11. Nixie counters, explosions, new character lines and sounds, report lines
12. Verification and play-test

## Verification
- Serve the build folder with a static server and open it in a browser.
- **Look:** the VGA layer uses at most 16 colors and scales crisply at 2x or more; the scope has no dithering or pixel grid; blips flash blue-white and fade yellow-green; the sweep, map and static are clearly dimmer than blips; the menu never covers its blip.
- **Cities:** every city sits at 55–80% of R and inside a missile site's range, and the shortest bomber travel time is still at least ~25 s.
- **Alarms (headless):** over 60 runs, the klaxon only ever fires for a track whose last answer was `NO REPLY`, a visual ID of a bomber, an `S` track or a fast missile. A `FRIEND` airliner flying over or landing at a city raises nothing; a `GARBLED` one raises only the soft chime.
- **IFF marks:** a mark appears on an answer and is gone 2–3 sweeps later; a visual-ID mark stays.
- **Hit chances (headless):** measured hit rates match the table within a few percent; fighters fly home after two tries; a tail gunner damages or downs a fighter at about the set rate; the Hercules always goes off.
- **Raids (headless):** a Hercules sent at a raid before its split gets all three; one about 8 s after the split gets no more than one.
- **New enemies:** a static bomber shows static lines from at least two sites and gets an `S` track within about 3 sweeps; knocking out a radar site darkens its wedge and removes its static line; a carrier left alone launches a fast missile that BOMARC and Hercules can stop and fighters can't.
- **Machine trouble:** no banner or panel text names a fault (except the first briefing of each type, and with Marginal Checking); a wrong guess takes a healthy subsystem offline; an unrepaired fault is still active 3 minutes later; each repair's offline effect happens; the controls never lock.
- **Budget (headless):** log spawns, unlocks and faults over 200 five-minute runs: rate and speed steps match the chosen values from level 2, each new enemy first appears at its level and never earlier, level 1 never has two faults at once, and fault gaps fit the schedule.
- **Run length:** the scripted Casual and Sharp operators land in their target ranges, and a human play-test lands near 8–10 minutes.
- **Upgrades:** Nike Hercules and F-106 never appear before the level 3 break, Genie never before F-106, and nothing appears twice.
- Play a full run: pick an upgrade at each break, diagnose and repair one fault of each type, meet every new enemy, lose 3 cities, read the after-action report, restart. Audio starts on the first click.
