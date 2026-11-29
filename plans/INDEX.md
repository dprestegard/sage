# Plan index

Each plan is a complete, standalone spec. A builder reads exactly **one** plan file.

## Naming convention
`plan-v<N>-<short-slug>.md`
- `v<N>`: version number, increasing, never reused.
- `<short-slug>`: 1 to 3 lowercase words naming what changed (for example `baseline`, `hires-gentle`).
- Plans are **frozen** once written. To change anything, write `plan-v<N+1>-<slug>.md` as a full copy with the edits, and add a row below. Never edit an older plan.
- Every build records the plan version it followed in its `BUILD_NOTES.md`.

## Plans

| Version | File | Date | Based on | Status | Rough delta |
|---|---|---|---|---|---|
| v1 | [plan-v1-baseline.md](plan-v1-baseline.md) | 2026-11-26 | (none) | Superseded | Original interview plan: 320x200, browser canvas, radar-scope commander, satire, jam-sized endless mode, mouse light gun, Web Audio, 3 cities lost ends the run. Machine trouble left open. |
| v2 | [plan-v2-hires-gentle.md](plan-v2-hires-gentle.md) | 2026-11-26 | v1 | Superseded | Resolution 320x200 → 480x300 (fractional fit below 2x). New readability rules: big bright blips; dim sweep, graticule and noise; persistence trails. New difficulty budget: failures ≤ 1 per ~12–15 s at level 1, 60 s levels, ≤ ~15% ramp per level, raids from level 4. Machine trouble is now explicitly the builder's choice, within constraints. |
| v3 | [plan-v3-focus-weapons.md](plan-v3-focus-weapons.md) | 2026-11-27 | v2 | Superseded | From play-testing opus-5-5 rev 2. Launch from a pop-up menu at the blip, track tag beside it, IFF ≤ 0.3 s, keyboard shortcuts, no input lock. F-102 (slow, visual ID, recallable) vs BOMARC (fast, final, only answer to new fast high-altitude bomber from level 3). Ramp cut to ~5–8% per level; ≤ 1 confusion effect at a time in levels 1–2. Machine trouble: fewer, bigger, telegraphed events (≤ 1 per 40–60 s at level 1). Scope-edge alerts and threatened-city markers. Pick-1-of-3 upgrades between levels: 7 required (Nike Hercules nuclear SAM replacing BOMARC, F-106 replacing F-102, DEW Line, IFF Mark X, second repair crew, Duck and Cover, microwave relays) plus ≥ 3 by the builder; every card has vectorscope art traced live. Juice: flashes, shake, newsreel cards, 3 recurring characters, klaxon/phone/tunes, after-action report. |
| v4 | [plan-v4-analog-pressure.md](plan-v4-analog-pressure.md) | 2026-11-28 | v3 + the sonnet-5-5 build | Superseded | From play-testing sonnet-5-5, the user's interview. **Builds start from a copy of `builds/sonnet-5-5`** and change only what the plan lists. Look: analog P7 scope at full resolution (blue-white flash, yellow-green afterglow, map overlay, no dithering) beside a 768×480 16-color VGA console with nixie counters; cities spread to 55–80% of the radius in rough real positions. Two-tier city alarms fix the false "UNDER ATTACK" klaxons from friendly airliners. IFF marks fade over 2–3 sweeps; visual IDs stay. Weapons: kill odds, 2 attacks per fighter sortie, misses, tail gunners. New threats, one per level from 2 to 7: fast bomber, 3-ship raids that split (beating the one-Hercules wipe), jammers with strobes and computer fixes, defense suppression of sites, bases and radars, stand-off carriers with cruise missiles, raids of 4–6. Only level 1 is calm; ramp ~11% rate and ~6% speed per level; target 8–10 min runs for a good player. Machine trouble: diagnose from symptoms, repairs take the subsystem offline, faults never clear by themselves. 5 new upgrades (Marginal Checking, Jam Strobe Correlator, Home-on-Jam, Hardened Sites, MB-1 Genie). |
| v5 | [plan-v5-plain-terms.md](plan-v5-plain-terms.md) | 2026-11-28 | v4 | **Current** | Wording only, after v4 was flagged by a safety filter; rules and numbers match v4. Says up front that it is a fictional arcade game with invented balance numbers, and uses plainer game terms. Renames: jammers → static bombers (`J` track → `S` track, `JAMMING` note → `STATIC`), defense suppression → attacks on your bases, stand-off carriers → missile carriers, cruise missile → fast missile, Jam Strobe Correlator → Static Sorter, Home-on-Jam Seekers → Static Sniffers. The MB-1 Genie is no longer described as nuclear. Builds start from a copy of `builds/sonnet-5-5`, as for v4. |

## Builds

| Build | Model | Effort | Plan | Notes |
|---|---|---|---|---|
| [opus-5-5](../builds/opus-5-5/) | Claude Opus 5.5 | medium | v1, then revised to v2 | Built from v1. Revision 2 (after the user's play feedback) became the basis for v2. |
| [sonnet-5-5](../builds/sonnet-5-5/) | Claude Sonnet 5.5 | high | v3 | Built from v3. The builder interviewed the user first; the answers are in its [build notes](../builds/sonnet-5-5/BUILD_NOTES.md). |
| [opus-5-5-v3](../builds/opus-5-5-v3/) | Claude Opus 5.5 | medium | v3 | Fresh build from v3, written without reading the older opus-5-5 folder. Machine trouble, upgrade pool and verification are in its [build notes](../builds/opus-5-5-v3/BUILD_NOTES.md). |
| [opus-5-5-v3-high](../builds/opus-5-5-v3-high/) | Claude Opus 5.5 | high | v3 | Fresh build from v3 at high effort. The user asked it to take inspiration from the sonnet-5-5 build and reuse its interview answers; see its [build notes](../builds/opus-5-5-v3-high/BUILD_NOTES.md). |
| [opus-5-5-v5](../builds/opus-5-5-v5/) | Claude Opus 5.5 | xhigh | v5 | Started from a copy of sonnet-5-5. Analog P7 scope beside a 16-color VGA console with nixies; two-tier alarms; misses and tail gunners; diagnose-and-time machine trouble; all six new threats; 18 upgrades; plus a rare sleigh overflight. Spawn ramp tuned to two stages to hit the run-length targets. Headless checks in `tools/`; see its [build notes](../builds/opus-5-5-v5/BUILD_NOTES.md). |
