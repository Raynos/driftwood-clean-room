# Draw budget: the baseline

> Measured by lane H (Claude Opus 5.5), 2026-12-07, at `490d223` (the
> look as at round 1, tiers just added) with `tools/look/budget.mjs`.
> Desktop viewport, headless Chrome on a Mac; counts, not timings.

Phone is 402x874 at dpr 2 with `?tier=phone&touch`; desktop is
1440x900 with `?tier=desktop`; both `?res=1`. Each view settles 90
frames, then the worst of 24 frames is kept. `d` is draws, `t`
triangles. "Shd" is the sun shadow pass when it is drawn (every
frame on desktop, every 2nd frame on the phone); "All" is main +
shadow + post, the frame that draws the shadow map. Post is 8 draws
and 8 triangles in every view (bloom and grade).

| Tier  | View          | Main d | Main t | Shd d | Shd t | All d | All t |
|-------|---------------|-------:|-------:|------:|------:|------:|------:|
| phone | camp          |    111 |   220k |    83 |   98k |   202 |  318k |
| phone | camp-chase    |    147 |   239k |    82 |   98k |   237 |  336k |
| phone | camp-night    |    116 |   224k |   101 |  110k |   225 |  335k |
| phone | port-barnacle |     76 |   170k |    73 |   86k |   157 |  257k |
| phone | port-chase    |     67 |   168k |    69 |   78k |   144 |  247k |
| phone | lanternroot   |    235 |   415k |    66 |   74k |   309 |  490k |
| phone | throne        |    240 |   404k |    68 |   80k |   316 |  483k |
| phone | sunset-sea    |     77 |   172k |    98 |  125k |   183 |  297k |
| phone | whole-zone    |    115 |   237k |    61 |   88k |   184 |  325k |
| desk  | camp          |    183 |   251k |    83 |   98k |   274 |  349k |
| desk  | camp-chase    |    187 |   263k |    81 |   97k |   276 |  360k |
| desk  | camp-night    |    190 |   255k |   101 |  110k |   299 |  365k |
| desk  | port-barnacle |     95 |   174k |    73 |   86k |   176 |  260k |
| desk  | port-chase    |     70 |   169k |    70 |   79k |   148 |  247k |
| desk  | lanternroot   |    370 |   555k |    66 |   74k |   444 |  629k |
| desk  | throne        |    376 |   544k |    68 |   80k |   452 |  623k |
| desk  | sunset-sea    |    129 |   228k |    98 |  125k |   235 |  352k |
| desk  | whole-zone    |    189 |   298k |    61 |   88k |   258 |  387k |

## Read against the budget (docs/REMASTER-PLAN.md, Budget)

| Tier    | Ceiling       | Worst view here          | Headroom      |
|---------|---------------|--------------------------|---------------|
| phone   | 300 d / 1.0M  | throne 316 d / 483k      | -16 d / 517k  |
| desktop | 400 d / 1.65M | throne 452 d / 623k      | -52 d / 1.03M |

- Draws, not triangles, are the lever on both tiers: the Dry Deep
  views (Lanternroot, Throne) are over the draw ceiling already and
  under half the triangle ceiling.
- The shadow pass is 61-101 draws in every view, a quarter to a
  half of the frame; on the phone it is drawn every 2nd frame.
- The phone's narrow lens culls a third to a half of the main pass
  against desktop (Lanternroot 235 vs 370).
- Shader warm-up (`compileAsync` on every layer): 356 ms cold, about
  50-70 ms warm cache, headless.

Re-run: serve the game, then
`node tools/look/budget.mjs --url http://localhost:5391/ --md out.md`.
