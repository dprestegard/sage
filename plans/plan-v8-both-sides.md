# One Bad Week: Both Sides (plan v8)

> **Plan v8: both wars in one game, and the flying saucers reworked.** Based on plan v7 and on the `sonnet-5-6-v7` and `sonnet-5-6` builds. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
A small fictional arcade game for the browser: a cartoon of the Cold War, not a simulator. Every speed, range, timing and percentage is an invented game-balance value. The player is a radar-scope operator with a light gun. The tone is farce. All characters are invented.

## Starting point
Copy `builds/sonnet-5-6-v7/` into your own folder, then rebuild what this plan changes. Take the American content from `builds/sonnet-5-6/`. You may read those two folders; never edit them, and never read any other build folder.

## What the user asked for
- "The last two versions are great."
- "Yet another version that has both soviet and american versions (selectable at launch)."
- "Sprinkle a little sugar on it if you're feeling creative."

And this feedback from a friend of the user, passed on to be worked in:
- "The UFO invasion I'm meh about. All the targets are pre identified which messes with the core shoot/don't shoot mechanic. It also seems like a flow killer."
- "Get rid of the alien invasion as a level and instead at a certain level have UFO appearances become a random event that can happen anytime."
- "The UFOs work like [the visitors] in Cameron's The Abyss. The UFO enters the scope as a regular pip and a teletype message 'This thing is too fast to be ours or the russkies!' The pip moves anywhere from 2-4x as fast as regular pips, goes in a slightly weaving pattern and leaves an air disturbance wake behind it that's like a Hercules explosion. Anything airborne (hostile, friendly, BOMARC, F-102, airliner, boss) gets destroyed."
- "As the UFO pip passes over the center of the scope all your vacuum tubes progressively fail (100% out when it is right overhead) and then as it moves away all the tubes come back online."
- "You can't identify the UFO pip, it just comes up as 'UFO', and if you shoot it down it triggers an alien invasion which sends like 8-10 ships like the pink ones."

## Both sides, one game
- A launch screen offers America (SAGE, Detroit, 1958) or the Soviet Union (VOZDUKH, Moscow, 1972). Each title screen has a way to change sides.
- One set of rules for both. Each side keeps its own words, faces, cast, cities, weapons, bosses, colours, art and tunes.
- The rules are plan v7's, so America now also flies two tiers at once: six short-range F-102s (F-104 as an upgrade) and two long-range F-106s, with BOMARC and then Nike Hercules. It gets the spy plane, the missile carrier and a fifth machine gag as well.

## The UFO
- From Wednesday on, at random moments, including during a boss. Wednesday always has one.
- It appears as an ordinary blip, 2 to 4 times as fast as a bomber, weaving a little, on a path that crosses the radar station in the middle.
- Its wake destroys everything airborne that touches it: bombers, bosses, airliners, your jets and your missiles. Cities are not airborne. Nothing the wake destroys counts against you.
- The closer it is to the middle, the more of your vacuum tubes are out. Overhead, all of them: the scope and console go dark and you cannot fire. They relight as it leaves.
- It cannot be identified. Its tag says `UFO` and nothing else. Jets look before they shoot, and there is nothing to identify, so only a missile or a nuclear blast brings it down. Chain reactions and automatic weapons leave it alone.
- Shoot it down and 8 to 10 visiting ships arrive (saucers, hoppers, an abductor, an impostor).

## No alien level
- No night has saucers in its normal waves. Aliens come only as the UFO, and as the invasion you provoke.
- Thursday and Friday get Cold War bosses. If you have shot down a UFO, the alien bosses (the Spinner, the mother ship) come instead.

| Night | America | Soviet Union |
|---|---|---|
| 4, at peace | The Flying Kremlin | The Flying Pentagon |
| 5, at peace | The Workers' Paradise (a flying apartment block) | The American Dream (a flying suburban house) |

## Sugar
- The hot line rings the first time a UFO shows up.
- A seventh ending for an operator who never fires on one.
- Something to see in the dark while it is overhead.

## Kept from plan v7
640×400 on one pixel grid, mouse first, the five-night week with a boss each night, chain reactions, two gadgets, a big button, one-click machine trouble, a ringing telephone, paused decisions, three difficulties, nothing saved. Everything about readability stays.

## Verification
- A headless scripted player finishes all five nights on every difficulty, on both sides, with no errors; a player who does nothing loses on Monday.
- In the browser, on both sides: every button works by mouse; no overlapping text on the launch screen, titles, cards, picks and reports; the UFO, its wake, the blackout, the invasion, all eight new and old late bosses and every ending have been seen.
