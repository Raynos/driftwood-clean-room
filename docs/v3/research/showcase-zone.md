# Showcase zone (Cratefall): what it teaches Driftwood V3

Paths are under `/Users/raynos/projects/game-demos/showcase-zone-clean-room`
unless marked DW (`/Users/raynos/projects/game-demos/driftwood-clean-room`).
"Doc" means a document claims it; other numbers I read in code. I ran nothing
and played no clip or audio.

## 1. What it is and where it stands

A highland foundry town, six combat bands of crate robots, a peaceful west of
courses, and a 15 m Crate Titan. Levels 1–20, phone first, three.js.

| Blind review    | G    | W    | M    | A    | U    | P    | All  |
|-----------------|-----:|-----:|-----:|-----:|-----:|-----:|-----:|
| R1 `26d30fc`    | 7.67 | 7.42 | 7.17 | 6.88 | 6.80 | 6.50 | 7.07 |
| R2 `5b8326f`    | 7.17 | 7.58 | 7.50 | 6.88 | 7.40 | 6.33 | 7.14 |
| R3 `f565b75`    | 7.17 | 7.42 | 7.17 | 6.75 | 7.10 | 6.50 | 7.02 |
| DW R2 `dca81c8` | 7.00 | 6.92 | 7.00 | 6.50 | 7.00 | 5.67 | 6.68 |

- **Last done (18 Dec):** wet-ground reflections, water, eye exposure
  (`764e729`), then a trailer. No review covers this.
- **Owed:** the R3 fix list (`docs/BORROW-R3.md`). I found no sign it was
  started: the 19 px quest bar (`src/ui/panels.css:188`) and "Test course"
  (`src/game.ts:538`) remain.
- **Never done:** a real-phone check. U4 and P6 are `?` in all three rounds.

## 2. Best rows, and how they were made

Eleven rows scored 8 in every round: G3, W2, W5, W11, W12, M3, M10 (coverage
only, unheard), M11, A4, U1, U2. No row ever got a 9.

- **Bosses and elites (W5):** each elite has one rule: a tell, an answer that
  works in every stance, a failure that never kills from full health
  (`src/systems/mechanics.ts`, `mechanics/tricks.ts`). Each is proved by a
  tell/window/success/fail strip (`docs/media/combat/elites/titan-fist.jpg`).
- **Signature (W11, W12):** falling crates are the event, form the robots and
  boss, and are the loading toy (`src/systems/events.ts`, `src/ui/loading.ts`).
- **Enemy models (A4):** one silhouette and job per family, from scripted
  Blender (`art/robots`).
- **HUD (U 6.80→7.40 in R2):** measured from real games (`docs/HUD-STUDY.md`),
  then budgeted: seven thumb buttons, clear middle, one notice lane.

## 3. Why it stuck at about 7

1. **The score's movement is noise.** Three rounds span 0.12; the two
   reviewers' drafts differ by 0.77 (R2) and 0.65 (R3).
2. **Picture work did not raise the picture score.** 281 commits touched source
   or art between R1 and R2; G fell 7.67→7.17. Another 146 left it there.
3. **It chased frames.** Its own critic ran 38 rounds; faults per round stayed
   at 1–4 from round 20. `docs/LOOK.md` says a critic asked for the five worst
   frames always has five. About 41 of the 146 commits mention faces or heads
   (keyword count), yet A6 went 7, 5, 6.
4. **Motion was skipped.** `docs/REMASTER.md` admits it. A7 scored 6 every
   time; A3 went 7, 8, 6.
5. **Low rows are systemic.** W10, A7, U3, P3 and P4 never passed 6. Each round
   fixed listed snags and the next found new ones.
6. **It aimed at 7.** Both borrow briefs say "Aim for 7 in every category".

## 4. Beside Driftwood

I viewed 22 images here and 7 of DW's. `docs/golden/sheets` is out of date; the
current set is `docs/media/golden/now` (3 Dec, before the wet work). I did not
open `shots/` or read HIGHLAND-*, and only outlined AUDIO.

- Cratefall is muted, textured and grounded. Its best frame is the town at
  night, with lamplight on wet stone (`06-town-night-d.jpg`). By day, pale
  cliffs repeat.
- Driftwood has the stronger identity: saturated colour, ink lines, superb sea,
  readable island (DW `docs/media/golden/driftwood-isle-d.jpg`).
- Driftwood loses at arm's length: plain sand, faceted rock, weak ground
  contact (DW `docs/media/combat/sword-combo-d.jpg`).
- Borrow the material detail at 3 m and the lamplit night, not the realism.

## 5. Five lessons

1. **Polish is coverage.** Machine-audit every walkable metre, camera heading
   and HUD state, and gate on zero snags. P was the lowest group every round.
2. **Animation first,** judged from continuous play with the HUD on.
3. **Gate looks with a paired blind score** against a fixed target (DW
   `tools/look/score.sh`). Stop on a frame after three tries.
4. **Combat needs bite and framing.** Attack slots fixed crowding (M7 6→8), then
   R3 found a careless bot took 22 kills for 9 HP lost. In
   `docs/media/hud/busy-fight-p.jpg` a robot hides the hero.
5. **Finish the fix list, on a real phone, before new work.**

## 6. First-person control and combat feel

**Driftwood is already as quick on paper**, so copying timings will not make it
feel snappier.

| Number               | Cratefall             | Driftwood now         |
|----------------------|-----------------------|-----------------------|
| Touch look, rad/px   | 0.0052                | ~0.0087, aimed 0.0052 |
| Look curve           | none, no smoothing    | speeds up with flick  |
| Mouse, rad/count     | 0.0024                | 0.0023                |
| Aimed look speed     | ×0.8 × FOV ratio      | ×0.6 touch, 0.8 mouse |
| FOV portrait / wide  | 72° / 50°             | 84° / 68°             |
| Assist slow-down     | up to 33%             | 25%, 50% on target    |
| Assist pull          | ≤16°/s, weak points   | 2.2/s, 10° cone       |
| Gun kick, rad        | 0.0095–0.065          | 0.05 / 0.13           |
| Attack buffer        | 0.20 s, all actions   | 0.32 s, skill 0.40    |
| Sword light: hit     | 0.15 s                | 0.08 s                |
| Sword light: chain   | 0.31 s                | 0.27 s                |
| Hit-stop light/heavy | 55 / 110 ms           | 50–70 / 90 ms         |
| Finisher / boss kill | 160 ms + 0.2× 0.45 s  | 260 ms                |
| Knock light/3rd/heavy| 2.5–3 / 7–8 / 9       | 3 / 8 / 8–12          |
| Roll: length, i-frame| 6.4 m, 0.42 s         | 5.5 m, 0.30 s         |

Cratefall also has:

- **Aim:** sights up in 0.18–0.26 s. ADS zoom is 0.74 bow, 0.78 crossbow, 0.36
  rifle.
- **Camera:** shake 0.16 light, 0.34 heavy, 0.75 worst hit taken, decaying at
  1.6/s; −2.5° FOV punch on heavies and crits.
- **Hero hurt:** staggers at 9.5% of max health lost, falls at 22%.

**What was said**

- **Jake, as recorded in the docs:** combat was "simple, there's not much, just
  two skills and a light attack"; the camera stared at enemies while they fled;
  button purposes were confusing. Jake ruled that aiming always goes to the
  eyes. I found no verdict from Jake on the current first-person feel, and
  `docs/FIRST-PERSON.md` says it still needs a phone.
- **Reviewers:** M9 went 7, 6, 7 (DW R2 has 8). R3 called the bow a flat limb
  across a third of the screen, with blob hands and no nocked arrow. It also
  said swings look small beside their effects, the hero hides the contact, and
  deaths repeat.

**Port**

1. **Weapon weight** (`src/systems/fpmotion.ts`, 254 lines): look lag, inertia,
   footfall, landing dip, recoil springs, hit jolt, and follow-through on a
   miss. DW has only simple sway, bob and kick.
2. **Recoil you can pull down,** which recovers without overshooting
   (`src/systems/shooter.ts`; `GUNS` in `src/data/moves.ts`).
3. **Crosshair-locked aim blend** (`src/core/camera.ts`): the held point stays
   put as the view moves to the eyes (doc: under 0.3 px drift).
4. **Zoom-scaled look speed, gyro (off by default) and settings** for
   slow-down, pull and aim speed (`src/core/input-gyro.ts`,
   `src/ui/panels/settings.ts`).
5. **Assist limits** (`src/systems/aimassist.ts`, 91 lines): capped speed, aims
   at weak points, checks sight lines. DW has assist already; merge the limits.
6. **More verbs** (`src/data/moves.ts`, `src/systems/combat.ts`): counter within
   0.6 s of a perfect dodge (always crits, ×3 stagger), swap strike within
   0.4 s, two-level charged heavy.
7. **Duel framing** (`src/core/camera.ts`): shifts the hero 21% (portrait) or
   36% (wide) of the half-width off centre, clearing the contact point.

**Avoid**

- **The bow, and reused third-person arms.** Build a first-person rig. DW's
  harpoon gun is a plain box today (DW
  `docs/media/hud/aiming-the-harpoon-p.jpg`). The room's audit measured arms at
  8% of the screen but did not count the weapon, so it missed R3's complaint.
- **A weapon under the thumb buttons:** the hip rifle fills the lower right
  (`docs/media/hud/shooter-hip-p.jpg`).
- **Heavy commitment:** no dodge from release until 0.2 s after landing (doc).
- **Near-identical hip and aimed reticles,** and effects larger than the swing.

**My recommendation:** keep DW's timings. Spend on bigger body poses, visible
contact, distinct enemy reactions and one death per family, then tune on Jake's
phone.

## 7. Portable pieces

None was test-ported. DW already has attack slots, HUD slots and planted feet
while running.

| # | Piece                       | Files (`src/` unless `tools/`)      |
|---|-----------------------------|-------------------------------------|
| 1 | Feet on slopes, two-bone IK | `entities/humanoid/footing`, `ik`   |
| 2 | Tells drawn on the body     | `systems/warn`, `gfx/vfx/tells`     |
| 3 | Stagger, Broken, finisher   | `systems/finisher`, `systems/mobs`  |
| 4 | First-person weapon weight  | `systems/fpmotion`                  |
| 5 | HUD state matrix            | `tools/hud-matrix/`                 |
| 6 | Elite trick kit             | `systems/mechanics/tricks`          |
| 7 | Camera way-out scoring      | `core/camera`, `systems/camfade`    |
| 8 | Loudness calibration        | `tools/audio/`, `core/audio/norm`   |

- **1** needs an adapter, because DW poses bones by angle.
- **2** uses a gold arc for "open" and brackets for "aimed at you"; it needs its
  effects atlas.
- **3** opens a foe for 3–4.5 s at ×1.4 damage, then a 1.45 s finisher. Port the
  design, not the 1,338-line `mobs.ts`.
- **5** covers many HUD states in three layouts; DW's check covers rest and
  fight only.

**Take 1–5 first:** they aim at A2, A3, M7, first-person feel and U3.
