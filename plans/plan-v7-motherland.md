# VOZDUKH: The Five-Day Plan (plan v7)

> **Plan v7: One Bad Week, seen from the other side.** Based on plan v6 and on the `sonnet-5-6` build of it. This file is frozen. Changes go in a new plan version (see `plans/INDEX.md`).

## Context
A small fictional arcade game for the browser: a cartoon of the Cold War, not a simulator. Every speed, range, timing and percentage is an invented game-balance value. The player is a radar-scope operator in Moscow with a light gun, defending the Motherland. The tone is farce, with propaganda turned up as far as it goes. All characters are invented.

## Starting point
Copy `builds/sonnet-5-6/` into your own folder, then rebuild what this plan changes. You may read that folder; never edit it, and never read any other build folder.

## What the user asked for
- "The new version is fantastic, let's do a soviet version now, defending the motherland."
- "Two simultaneous tiers of interceptors": MiG-21 or MiG-23 at short range, and MiG-25 or similar, faster with longer range, in place of the F-102 to F-106 upgrade. "With more of the short range available."
- "Totally over the top soviet communist propaganda of course."

From play feedback on v6, not yet addressed there: **outside the boss fights the aliens don't make much sense or do much.**

## Kept from plan v6
640×400 on one pixel grid, mouse first, the five-night week with a boss each night, chain reactions, two gadgets, a big button, one-click machine trouble, a ringing telephone, paused decisions, six endings, three difficulties, nothing saved. Everything about readability stays.

## Two tiers of interceptors
Both are on the console from Monday.

| | MiG-21 | MiG-25 |
|---|---|---|
| How many | 6 | 2 |
| Reach | Inside a dashed ring on the scope | The whole scope |
| Speed | Modest | Very fast |
| Fast high-altitude bombers | Cannot climb to them | Catches them |
| Rearm | Short | Long |

Both look before they shoot, and both can be recalled. Keys: `1` MiG-21, `2` MiG-25, `3` missile. Right-click still fires a missile.

Threats that make the long arm worth having:
- **Spy plane:** circles at the edge, taking photographs. Outside the MiG-21 ring and too high for the S-75. If its film fills, it costs score and some of the big button's meter.
- **Missile carrier:** stops outside the ring, counts down, launches a fast missile that only rockets can stop. Kill it before it launches.

## Aliens with jobs
- **Abductor** (from Thursday): flies to a city and hovers, beaming it up over several seconds. Visible beam and countdown. Killing it puts the city back.
- **Impostor** (from Thursday): a saucer in a friendly airliner's hat. It answers FRIEND, oddly, and wobbles. A pilot or a gadget unmasks it; it unmasks itself when close to a city.
- Plain weaving and hopping saucers remain.

## The other side of everything
- **Weapons:** S-75 rockets; the S-200 VEGA upgrade takes over the nuclear blast, with the same crunch and bass, or bigger.
- **Gadgets:** tea from the samovar (slow time) and PAPERS! (identify everything).
- **Big button:** Katyusha barrage, the Atomic Bear, the Great Hurrah, Overfulfil the Plan, and on Friday the Tsar Bomba if signed.
- **Bosses:** Fat Sam, the geese, the Bald Eagle, the Spinner, and an alien Megamart crawling toward Moscow.
- **Cities:** six Soviet cities around Moscow. A lost city is reported as a triumph.
- **Endings:** six, rewritten.

## Propaganda
Posters between nights, slogans in Cyrillic with translations, a state newspaper for news, a Commissar, a red-and-gold console beside the green scope, an anthem and a balalaika. It never covers a blip or delays a click.

## Verification
- A headless scripted player finishes all five nights on every difficulty with no errors, and a player who does nothing loses on Monday.
- In the browser: every button works by mouse; no overlapping text on the title, cards, picks and report; both interceptor tiers, both new enemy planes, both new alien jobs, each boss, big weapon, gag and ending have been seen.
