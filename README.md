# SAGE: lo-fi radar-scope game (multi-model builds)

This repo holds versioned design plans and several isolated builds of the same game, each made by a different model.

## Layout
```
README.md            This file.
plans/
  INDEX.md           Every plan version, its status, and what changed. Start here.
  plan-v1-baseline.md
  plan-v2-hires-gentle.md
  plan-v3-focus-weapons.md
  plan-v4-analog-pressure.md
  plan-v5-plain-terms.md
  plan-v6-one-bad-week.md
  plan-v7-motherland.md
  plan-v8-both-sides.md
  plan-v9-gun-camera.md    <- current
builds/
  _template/         Empty starter for plans v1–v3. Copy it; don't build in it.
  sonnet-5-5/        The plan v3 build that plan v4, v5 and v6 builds start from. Copy it; don't edit it.
  sonnet-5-6/        The plan v6 build that plan v7 builds start from. Copy it; don't edit it.
  sonnet-5-6-v7/     The plan v7 build that plan v8 builds start from. Copy it; don't edit it.
  sonnet-5-6-v8/     The plan v8 build that plan v9 builds start from. Copy it; don't edit it.
  <model-name>/      One self-contained build per model (suffixed when a model has several).
```

## Plans
- The **current** plan is the one marked Current in [plans/INDEX.md](plans/INDEX.md).
- Plans are frozen. A change means a new file, `plan-v<N+1>-<slug>.md`, plus a new row in the index with a rough delta.
- Builds started from an older plan keep that plan. Record any later move to a newer one in the build's notes.

## Rules for every build
- Follow exactly one plan file. Record its version, and the reasoning effort setting the model ran at, in your `BUILD_NOTES.md`.
- Work only inside `builds/<model-name>/`. Never read, import from or edit another build folder. **Exception for plans v4 and later:** such a build starts as a copy of an earlier build (`builds/sonnet-5-5/` for v4 to v6, `builds/sonnet-5-6/` for v7, `builds/sonnet-5-6-v7/` for v8, `builds/sonnet-5-6-v8/` for v9) and may read that one, but never edits it or reads any other build. A v8 build may also read `builds/sonnet-5-6/`, for the American content, and a v9 build `explorations/intercept-3d/`, for the looks.
- No shared code between builds. Each one has its own `index.html` and `src/`.
- Record departures from the plan, and your machine-trouble design, in `BUILD_NOTES.md`.
- Plain JavaScript ES modules, no build step.
- When a build is created or moves to a new plan, add or update its row in the Builds table in `plans/INDEX.md`.

## Starting a new build
For plan v9 (current), the build starts from a copy of the sonnet-5-6-v8 build:
```powershell
Copy-Item -Recurse builds/sonnet-5-6-v8 builds/<model-name>-v9
```
Then give the model this prompt:

> Read `F:\sage\README.md` and `F:\sage\plans\plan-v9-gun-camera.md`. Your build is `F:\sage\builds\<model-name>-v9\`, already a copy of `builds\sonnet-5-6-v8`. Write in that folder only; you may also read `explorations\intercept-3d`. Follow the plan's Starting point section, replace `BUILD_NOTES.md` with your own and fill it in as you go, and add your build to the Builds table in `F:\sage\plans\INDEX.md`.

Plans v4, v5 and v6 start the same way, from a copy of sonnet-5-5, v7 from a copy of sonnet-5-6, and v8 from a copy of sonnet-5-6-v7. For plans v1–v3, copy `builds/_template` instead and use the prompt `Read F:\sage\README.md and F:\sage\plans\<plan file>. Build the game in F:\sage\builds\<model-name>\ only. Fill in BUILD_NOTES.md as you go, and add your build to the Builds table in F:\sage\plans\INDEX.md.`

## Running a build
ES modules don't load from `file://`, so serve the build folder:
```powershell
python -m http.server 8155 --directory builds/<model-name>
```
