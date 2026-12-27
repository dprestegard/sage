# SAGE: One Bad Week (plan v6)

> **Plan v6: a five-night campaign that goes off the rails.** Based on plan v3 and on the `sonnet-5-5` build of it, which the user still rates as the best to play. Designed by the builder from a five-round interview. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
A small fictional arcade game for the browser, inspired by the 1950s SAGE air-defense system, with Dr. Strangelove-style farce. It is a cartoon of the Cold War, not a simulator: every speed, range, timing and percentage is an invented game-balance value. The player is a radar-scope operator with a light gun.

## Starting point
Copy `builds/sonnet-5-5/` into your own folder, then rebuild what this plan changes. You may read that folder; never edit it, and never read any other build folder.

## Interview answers this plan rests on
| Question | Answer |
|---|---|
| What must not break | Easy to read; calm pace with room to think; juice and the Nike Hercules; characters and farce |
| What hurt the v5 build | Crisp analog scope and lo-fi text didn't match; busy; separate repair keys were annoying; uneven pacing; the Hercules lost its crunch and bass |
| What bugs the v3 build | Small text is hard to read; cities and sites bunch in the middle; gets samey; machine trouble is a chore |
| Look | 640×400, one pixel grid for everything; a few accent colors; no map, just spread the cities |
| Machine trouble | A toy: physical, funny, one gesture |
| How wild | Go completely wild, but playable |
| Replay | Bosses, new toys, choices with different endings |
| Run length | 15–20 minutes |
| Difficulty | Picked at the start |
| Choices | Small phone calls mid-action, big decisions while paused |
| Toys | Big dumb weapons, combos and chains, gadgets that help you see |
| Music | Only during bosses and breaks |
| Humor | The same farce, more of it |
| Input | Mouse first, few keys |
| Saved between runs | Nothing |

## Pillars
1. **Readable first.** Every pixel on one grid. A 5×7 font. Blips are the brightest, biggest things on the scope. Red means danger, cyan means friendly.
2. **Mouse does everything.** Keys are shortcuts, never the only way.
3. **One click per problem.** No menus to fight, no key to memorize for a fault.
4. **Something new every night**, and one thing nobody expected.

## Look
- **640×400 logical frame**: scope on the left (400×400, radius 192), console on the right (240×400).
- The whole frame is one indexed framebuffer. Scaling fills the window and keeps pixels even (nearest-neighbor to a whole multiple, then smooth down).
- Base palette is v3's black-green, dim, bright and amber, plus a readable mid green, red (danger), cyan (friendly), pink (saucers) and white. Nights 4 and 5 shift the greens to violet.
- Ordered dithering, phosphor trails and the v3 explosions stay.
- Six cities on a ring at 70–76% of the radius. Missile sites and fighter bases spread inward of them.

## Controls
- **Click a blip:** tag and pop-up menu at the blip (as v3).
- **Right-click a blip:** fire a missile at once.
- Everything on the console is a button: coffee, ping, the big red button, the phone, the gags.
- Keys: `1`/`2` weapons, `Tab` next, `R` recall, `Esc` deselect, `C` coffee, `V` ping, `X` big button, `Y`/`N` phone, `P` pause, `M` mute.
- No input lock, ever.

## The week
One run is five nights. Each night is about two minutes of waves, then a boss. City damage carries over, but Congress rebuilds one lost city between nights. Lose 3 cities at once and the run ends.

| Night | New | Boss |
|---|---|---|
| Monday | The basics, chain kills, coffee and ping | **Big Boris**, a heavy bomber with several hits in him who drops chaff and escorts |
| Tuesday | Raids that split; a woman on a crossed line | **The Migration**: a V formation where bombers hide among geese. Geese wobble |
| Wednesday | Fast high-altitude bombers | **Mother Hen**, circling and laying fast missiles only your missiles can stop |
| Thursday | **The saucers.** The picture turns violet. Saucers weave, some hop | **The Spinner**, shielded by four orbiting drones |
| Friday | Everyone at once | **The Mothership**, crawling toward your own radar station |

## Alarms
Two tiers. A klaxon for a track the computer believes hostile (no reply, a pilot's sighting, anything obviously not ours) within 15 s of a city, or for a track nobody has asked about within 8 s. A soft chime and dashed ring for unknown ones farther out. Nothing for a friend.

## Toys
### Chains and combos
- A destroyed enemy throws shrapnel. Anything hostile inside it goes up a moment later and throws its own. Airliners and geese are never hurt by shrapnel.
- Kills close together build a score multiplier.
- Every kill fills the **Appropriation meter**. Full meter loads the **big red button**.

### Big red button (one click lifts the cover, a second fires)
| Weapon | What it does | Catch |
|---|---|---|
| Sunday Punch | Big blasts on up to seven enemies | One stray blast lands anywhere |
| The Atomic Moose | A giant moose gallops across the scope | It tramples your own jets too |
| Degausser | A ring from the center zaps saucers and missiles, stuns bombers | Your scope goes to static for a moment |
| The Whole Appropriation | A free missile at every enemy at once | None. Enjoy it |
| Doomsday Charge | Friday only, if you agreed to load it. Clears the sky | It decides your ending |

### Gadgets (a few charges each night)
- **Coffee:** the world runs at a third of its speed for 6 s. Your hands don't.
- **Ping:** repaint and interrogate everything at once, and unmask geese and decoys.

### Weapons and upgrades
v3's roles stand: F-102 identifies before it shoots and can be recalled; BOMARC is fast, short-ranged and limited. No misses. One pick of three upgrades between nights, including the Nike Hercules and F-106 with their traced card art. The Hercules keeps the v3 blast, flash, mushroom and bass, only bigger.

## Machine trouble is a toy
One at a time, one click to fix, and it gives up by itself if ignored.

| Gag | Effect | Fix |
|---|---|---|
| Blown tube | Sweep slows | Click the glowing tube. It pops out |
| Vertical hold | The picture rolls | Smack the console. Smack it when the picture lines up for a bonus |
| Moth in the relay | IFF answers garble | Squash the moth |
| Abduction (nights 4–5) | A little saucer takes a piece of your console | Shoot the saucer with the light gun |

## Choices
- **The phone** rings during play, about three times a night. Two buttons, the sky keeps moving, and ignoring it is allowed. Answers have small real effects.
- **One decision** after each of nights 1–4, paused. These set up the ending.

## Endings (six)
The Thaw · Ambassador to the Saucers · The General's Sunrise · Secretary of Missiles · The Sitting Cross · Relieved of Duty.

## Sound
v3's effects, with more bass on the big ones and a limiter. New sounds for chains, toys and saucers. Music plays only for bosses (a march, then a theremin for saucers) and between nights.

## Difficulty, picked at the title
| | Coffee Break | Regulation | DEFCON 1 |
|---|---|---|---|
| Spawn interval | ×1.35 | ×0.94 | ×0.68 |
| Enemy speed | ×0.86 | ×1 | ×1.2 |
| Cities you can lose | 4 | 3 | 3 |
| Gadget charges per night | 3 | 2 | 1 |

A new bomber is always at least about 22 s from its city.

## Verification
- A headless scripted player finishes all five nights on every difficulty with no errors, and a player who does nothing loses on Monday.
- In the browser: every button works by mouse; no overlapping text on the title, cards, picks and report; the menu never covers its blip; each boss, big weapon, gag and ending has been seen.
