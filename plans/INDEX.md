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
| v2 | [plan-v2-hires-gentle.md](plan-v2-hires-gentle.md) | 2026-11-26 | v1 | **Current** | Resolution 320x200 → 480x300 (fractional fit below 2x). New readability rules: big bright blips; dim sweep, graticule and noise; persistence trails. New difficulty budget: failures ≤ 1 per ~12–15 s at level 1, 60 s levels, ≤ ~15% ramp per level, raids from level 4. Machine trouble is now explicitly the builder's choice, within constraints. |

## Builds

| Build | Model | Plan | Notes |
|---|---|---|---|
| [opus-5-5](../builds/opus-5-5/) | Claude Opus 5.5 | v1, then revised to v2 | Built from v1. Revision 2 (after the user's play feedback) became the basis for v2. |
