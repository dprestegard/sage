# One Bad Week: Both Sides (plan v9)

> **Plan v9: the intercepts on film.** Based on plan v8 and the `sonnet-5-6-v8` build. Kills are now replayed in low-poly 3D, and the nuclear weapons got louder. No game rule changes. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
A small fictional arcade game for the browser: a cartoon of the Cold War, not a simulator. Every speed, range, timing and percentage is an invented game-balance value. The player is a radar-scope operator with a light gun. The tone is farce. All characters are invented.

## Starting point
Copy `builds/sonnet-5-6-v8/` into your own folder, then add what this plan adds. You may read that folder and `explorations/intercept-3d/` (the prototype of the looks); never edit a build folder that is not yours, and never read any other build folder.

## What the user asked for
- "Make this low poly 3d somehow, like the graphical level of Strike Commander or TIE Fighter perhaps. The whole game wouldn't work that way but I'd love to see at least some of the intercepts in this visual style, almost like cutscenes or like the slow motion Sniper Elite detailed bullet diagrams."
- After seeing four looks and four ways to fit them in: put it on the console screen and in a boss kill cam, with the X-ray diagram for boss kills.
- "I liked option C the most": the gun camera look (Strike Commander) for the intercepts.
- "Carefully model the different interceptors and missiles."
- "Give the nukes some spiciness."

## The films

### Console screen (ordinary kills)
- When a jet or a missile kills something, the replay plays where the teletype is. The radar keeps running.
- The gun camera look: textured low poly, a low warm sun, haze, the ground far below, film furniture in the corners, slow motion through the hit, the target coming apart, parachutes.
- Each side has its own ground, sky and paint. America: a Michigan evening, square fields, section roads and a river; bombers in bare metal. Soviet Union: a cold dawn over the Moscow district, birch and pine forest, huge collective fields, snow and a frozen river; bombers in two-tone camouflage.
- It shows the weapon that did it: the right jet firing the right air-to-air missile, or the right surface-to-air missile dropping its boosters and running in.
- It never covers a ringing telephone. It does not play while the teletype has been stolen or every tube is out.
- It rests a few seconds between films so the teletype can be read. Nuclear blasts do not wait.
- Click it to stop it. `F` turns films off and on.
- Airliners, geese, chaff and your own lost jets are never filmed.

### Boss kill cam (bosses and the UFO)
- Full screen, about six seconds: the machine seen through, what is inside it, and a label as each part stops working, then a verdict.
- The game is paused. Click, Space, Enter or Escape skips it.
- A boss that got through, or that the UFO swatted, gets no film.
- The big-button finisher (Doomsday Charge / Tsar Bomba) gets a full-screen film of its own.

## Weapons to model
Modelled to true relative scale, with the features that tell them apart.

| | America | Soviet Union |
|---|---|---|
| Short-range jet | F-102 Delta Dagger, AIM-4 Falcon | MiG-21, K-13 |
| Its upgrade | F-104 Starfighter, AIM-9 Sidewinder | MiG-23, R-23 |
| Long-range jet | F-106 Delta Dart, AIM-4 Falcon | MiG-25, R-40 |
| Missile | CIM-10 Bomarc | S-75 |
| Nuclear missile | MIM-14 Nike Hercules | S-200 |

Every target has a model too: each side's bombers, fast bombers, spy planes, carriers and fast missiles, the eggs, the saucers, each boss and its escorts.

## Spicy nukes
- On film: the double flash, a fireball that boils, the violet glow of the air around it, the condensation ring, a shock wave that hits the camera, the picture breaking up, and a mushroom cloud.
- On the scope: a double flash, a shock ring that bends the picture as it passes, fallout drifting down, a harder shake and a Geiger counter.
- Readouts in the voice of each side.

## Unchanged from plan v8
Everything else: both sides, the UFO, no alien level, the week, the weapons' rules, the endings. A scripted week must come out the same, seed for seed, as in the v8 build.

## Verification
- The headless scripted player gets results identical to v8 for the same seeds, on both sides and every difficulty.
- Every film for every weapon, target and boss renders headless without errors, and is looked at as a still.
- In the browser, on both sides: a jet kill, a missile kill, a nuclear blast, a boss kill, the UFO kill and the finisher have been played; skipping and `F` work; nothing covers the telephone; no console errors.
