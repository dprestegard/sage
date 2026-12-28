# Intercept cutscenes: an exploration

Not a build and not a plan. A prototype for choosing how low-poly 3D intercepts
should look and where they should go, asked for on 2026-12-27. Nothing in
`builds/` was changed.

```powershell
python -m http.server 8190 --directory explorations/intercept-3d
```

Stills: `node tools/stills.mjs [bomber|kremlin|saucer]`. Mock-ups over the real
v8 screen: `node tools/mockups.mjs`. Both write to `stills/`.

## Looks

| | Look | Good | Costs |
|---|---|---|---|
| A | Vector reconstruction (SAGE tube) | Matches the game as it is; outlines only | Furthest from the references; busy up close |
| B | Hangar deck (TIE Fighter) | Clean and readable even small; no textures | Sky gives little sense of place |
| C | Gun camera (Strike Commander) | Most atmosphere and place | Ground and camouflage per side; busy when small |
| D | Ordnance report (X-ray) | Funniest and most distinctive | Interiors and captions per target, per side |

Suggested: B for intercepts, D for boss kills.

## Where it goes

A headless count over 105 winning weeks (middle difficulty, casual operator):
124 kills (one every 7 s), 5 boss kills, 5 two-or-more nuclear blasts, about one
chain of three, about 15 minutes of play.

1. **Console monitor**: routine kills, where the teletype is. No pause. Skip if
   one is already playing; give way to the telephone.
2. **Boss kill cam**: full screen, about 5 s, skippable, game held. Also for a
   shot-down UFO.
3. **End-of-night reel**: the best three moments.
4. **Pilot ID camera**: a rule change, the picture sharpening as the jet closes.

## What a real build needs

- A new plan version and a build copied from `sonnet-5-6-v8`.
- The game uses 24 palette entries of 256. The rest can hold 14 ramps of 16, so
  two of the prototype's 16 ramps have to be shared. `present()` and `shade()` in
  `render.js` need to cover the new entries.
- `main.js` already receives every kill as an event, so the simulation and the
  headless tools need no change.
- Keep airliners and geese out of the slow-motion treatment. A diagram of a
  civilian airliner being taken apart would not be funny.
- Models: modelled here are a heavy bomber, F-102, BOMARC, airliner, Flying
  Kremlin, saucer and parachute. A full cast for both sides is roughly 30 more.
  Bosses and the three commonest aircraft per side come first.
