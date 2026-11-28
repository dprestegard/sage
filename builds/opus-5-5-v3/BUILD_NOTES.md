# Build notes

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`)
- **Effort:** medium (reasoning effort setting used for this build)
- **Plan:** v3, `plans/plan-v3-focus-weapons.md`
- **Started:** 2026-11-27
- **Finished:** 2026-11-27
- **Folder:** `builds/opus-5-5-v3`. A fresh build from the template, written without reading the older `builds/opus-5-5` (v1/v2). The user chose a new folder so both stay playable.
- **Run:** `python -m http.server 8161 --directory builds/opus-5-5-v3` (also `sage-opus-5-5-v3` in `.claude/launch.json`; port 8156 was already in use by another build's server).

## Build order progress
- [x] 1. Loop, 480x300 scaled canvas, palette and dither test
- [x] 2. Scope, sweep, persistence, blips; click to select, track tag, pop-up menu, keyboard shortcuts
- [x] 3. Units and both weapons (visual ID, recall/retarget, fast high-altitude bomber), intercepts, cities, lose state
- [x] 4. Director: waves, friendly/hostile mix, ramp within budget
- [x] 5. Scope-edge alerts and threatened-city markers
- [x] 6. Audio synth and sound effects
- [x] 7. Title, after-action report, characters, satire, score, juice
- [x] 8. Upgrades between levels, Nike Hercules, F-106, vectorscope card art
- [x] 9. Machine trouble

## Modules
Plan layout plus three extras:
- `src/config.js`: shared constants (palette, scope geometry, ramp) and small math helpers. No DOM, so the simulation modules run headless under Node for budget checks.
- `src/panel.js`: side console and teletype (character-by-character printing).
- `src/main.js` also holds the newsreel card and the after-action report drawing.

## How it plays
- **Scope:** 480x300 picture. The scope is a 142 px-radius circle on the left 300x300 square; the panel is on the right. The sweep takes 4 s per turn. The sweep, graticule, rings, blind-sector static and rim stay in the dim color only. Blips are bright: UNKN is a filled radius-3 diamond (25 px) and FRND a 5x5 square with a dark center (24 px). Both have a solid bright core. A blip stays solid for 55% of a turn, dithers bright to dim, and vanishes at 92%. Each keeps 3 fading trail dots. Own fighters and missiles are amber and drawn live (datalink).
- **Eyes on the scope:** clicking a blip (light gun, 9 px pick radius) shows a box beside it with the tag (track number, IFF, knots, altitude, a `!` and amber text when ≥ 50K, visual ID, fighter status) and the menu (`1 F-102`, `2 BOMARC`, `R RECALL`, `ESC CLOSE`). The box tries six positions and takes the first that stays inside the scope square without covering the blip, with a leader line back to it. Disabled entries show why (`RNG`, `RLD`). Fighters can be selected too (recall, or click any track to retarget). IFF answers in 0.25 s. Every track is interrogated automatically when first swept, and again when selected.
- **Keys:** `1`/`F` fighter, `2`/`B` missile, `R` recall, `Tab`/`Shift+Tab` cycle, `Esc` deselect, `X` repair, `P` pause, `M` mute. Right-click also deselects. All are listed on the title screen.
- **Weapons:**
  - F-102: 5 px/s, 70 s fuel, lead pursuit, 2 per base at 3 bases, 10 s rearm. On reaching any track it gets a visual ID (true identity, overriding bad IFF or ghosts), holds fire on friendlies and goes home. Hostiles are hit 80% of the time per pass, with a re-attack after 2.5 s. Against the fast bomber it fails with "TOO HIGH!" over the fighter and a pilot joke. A new F-102 order on a track first takes any fighter flying home with spare fuel (retarget), else scrambles from the nearest base.
  - BOMARC: 16 px/s, 100 px range from 2 sites, 2 rounds each, 22 s per round restock, 92% kill, cannot be recalled. Fired at a ghost, it destroys empty sky. Killing an airliner is a scandal: −2000 score, a $9M settlement, and an "EXTRA!" card.
- **Fast high-altitude bomber (M-50 "Bounder"):** 1100+ kt and 55–59K on its tag, about 1.85x a normal bomber. It appears from level 3, at most 1 alive until level 5 and 2 after. It always targets a city at least 25 s away.
- **Upgrades:** pick 1 of 3 at every 60 s level break. The game is paused and keys 1–3 or a click choose. Nike Hercules and F-106 need break 3 or later (the break after level 3 is cleared). Each upgrade leaves the pool once picked.

## Upgrade pool (11)
Required: Nike Hercules (22 px/s, 110 range, 15 px W31 blast that kills every track and airborne fighter inside it, with penalties, screen flash and bloom), F-106 (7.5 px/s, catches the fast bomber, keeps visual ID and recall; **Genie: yes**, as a 95% per-pass kill with no blast), DEW Line (tracks appear at 140 px instead of 120), IFF Mark X, Second repair crew, Duck and Cover (+1 hit per city, a box drawn around protected cities), Microwave relay links (half the link failures; redial always connects).

Builder's own:
- **Missile Overtime Contract:** sites hold 3 and restock every 14 s.
- **Klystron Retrofit:** sweep 3.3 s instead of 4 s, so tracks update more often.
- **Five-Minute Alert Hangars:** +1 interceptor per base and a 5 s rearm.
- **Spare Tube Cart:** half as many tube events, and tube repairs take half the time.

Card art: Nike Hercules and F-106 get 130x40 side views (booster cluster, sustainer, W31 section, fins / waisted area-rule fuselage, delta, fin, canopy). They are traced stroke by stroke by an amber beam dot over 1.5 s. Fresh lines are bright and dither down to dim (afterglow). Labels pop in one by one after the trace. All other cards get a 30x30 icon traced at 2x. Cards can be picked mid-trace, after a 0.3 s guard.

## How the machine trouble item was handled
Three subsystems, one event type each. Events are rare, warned, and act on the radar picture:

| Subsystem | Warning (3.5 s, on scope + sound) | Effect on the sky | Repair (crew) and its side cost |
|---|---|---|---|
| Vacuum tubes | Scope brightness flickers, rim flashes, 60 Hz buzz with crackle, Sgt. Pike line | Sweep slows to 1.6x period (6.4 s), so updates are staler | 7 s. Switching to the standby computer (the real AN/FSQ-7 was duplexed) **blanks blip updates for 1.5 s** |
| Core memory | Parity beeps, rim flashes | Levels 1–2: wrong IFF (40% flipped) **or** ghost tracks. Level 3+: both, with 1 + ⌊(L−1)/3⌋ ghosts | 6 s. Reloading core from drum: **IFF answers `----` until done**. Ghosts purge and everything is re-interrogated |
| Modem links (to one of the radar sites) | Modem squeal, rim arc at the affected bearing | Levels 1–2: a 50°+ blind sector (static, no updates) **or** position jitter (±3 px). Level 3+: both | 3 s redial, 55% success. A busy signal costs another try (and another $0.35). Microwave relays make it 100% |

- **Rates:** first event at 32–42 s. Gap = max(22, 52 − 6.5·(L−1)) s ±13%: about 45–59 s at level 1 and about 23–29 s at level 5. In levels 1–2 no event starts while another is active, nor within 12 s of a repair finishing, so at most one confusion effect at a time.
- **Repairs:** one crew (two with the upgrade), sent with `X` (oldest first), by clicking the fault badge in the scope's bottom-left corner, or with `[FIX]` in the panel. Events persist until repaired. That is the tension: leave the picture degraded, or spend crew time, money and the side cost. Input is never locked.

## Satire and juice
- **Cast:** Gen. T.J. "Bulldog" Hackmore (gung-ho), Sgt. Wendell Pike (nervous tube tech), Rep. Elroy Budd (budget), plus Mr. Hollister (contractor) and Blue Leader (pilot). Lines are in `text.js`.
- **Big moments:**
  - Kill: amber flash, then a dithered bloom ring.
  - Nike: a one-frame palette-shift flash, a blast bloom and a shake.
  - City lost: shake, then a newsreel card that pauses the game (auto-closes at 3.6 s or on click/key).
- **Sound:** a two-tone klaxon when a city is under attack, repeated every 4 s while the threat lasts. A phone ring for raids and level-break memos. A title jingle and a game-over tune. F-102 is a soft rising whoosh; BOMARC a harsh noise crack with a rising square shriek.
- **After-action report:** time, level, kills, airliners, own losses, sorties/VIDs, missiles (nuclear), repairs, money spent with cents, a receipts table, up to 5 medals, closing remarks, and a best score kept in localStorage.

## Scope-edge alerts and city markers
A city gets a dotted dim ring when a track the picture calls hostile (IFF UNKN or `----`, or a visual-ID hostile) is projected to pass within 9 px, ETA < 40 s. Below 15 s the ring turns bright and blinking. Below 14 s, "!! CITY UNDER ATTACK !!" flashes at the top of the scope square, an amber rim arc points at the incoming track's bearing (lower half included), and the klaxon sounds. Machine events flash their text at the bottom of the scope square and flicker the rim.

## Verification done
- **Headless budget sim** (Node, 40 × 5-minute runs, cities made invulnerable, repairs ordered 8 s after each event):
  - Bomber speed per level is 1.80 / 1.92 / 2.04 / 2.17 / 2.32 (+6.5% per level), and the mean spawn gap shrinks about 6% per level.
  - Fast bombers first appear at level 3 and raids at level 4.
  - Minimum time from first sighting of the first bomber to its city is 32 s (needs ≥ 25).
  - Machine event gaps: level 1 min 32 s (that's the first event; later gaps are about 45+ s), level 5 average 28.8 s.
  - Zero frames in levels 1–2 had two confusion effects at once.
- **In the browser:**
  - Selecting shows the tag and menu beside the blip, not covering it. Tab cycles tracks.
  - `1` scrambles an F-102, which gets a VID and re-attacks after a miss. A ghost under a corrupted core gets VID "NOTHING THERE". Recall works.
  - The F-102 fails "TOO HIGH" on the fast bomber; a BOMARC kills it.
  - The level 3 break offers Nike Hercules and F-106 with traced art and labels.
  - One Nike blast killed a 3-ship raid, an airliner (scandal card) and an F-102.
  - Losing 3 cities queues the newsreel cards, then the report; Enter restarts.
  - Only the 4 palette colors appear in the canvas, and scaling is a whole 3x in a large window.
- **Debug hooks in the console:** `SAGE.g()`, `SAGE.skip()`, `SAGE.event('core')`, `SAGE.spawn('fast')`, `SAGE.upg('nike')`, `SAGE.level(n)`.

## Departures from the plan
- **Score:** survival seconds × 10 + 150 per bomber (+250 more for a fast one); −2000 per airliner, −1000 per own transport/bomber, −500 per own fighter lost. Floor 0.
- **Friendly traffic** is airliners (about 15% fly with transponders off, so they read UNKN: honest doubt even without machine trouble), and USAF B-47s and KC-97s (always FRND unless IFF is corrupted). About half the airliners are landing at a city, so an UNKN airliner can also raise a city marker. That's deliberate: send an F-102 to look.
- **The pause rule for big moments:** city-loss and scandal cards pause the game. Other effects last 1.4 s or less.

## Known issues
- Not play-tested by a human for a full 10-minute run yet. Numbers (F-102 kill chance, BOMARC stock and restock) may want tuning after play.
- Ghosts can raise city markers and klaxons, which is intentional, but may feel noisy in late levels.
