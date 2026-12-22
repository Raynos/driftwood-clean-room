# The shard showcase and its saga, read for a Driftwood V3

Paths are under `/Users/raynos/projects/games/wildshard/shard-showcase/`;
`SAGA/` is `docs/plans-jake/CLEANROOM-SAGA/`. Scores are the merged blind
outside review. I read documents and viewed three before/after image pairs;
I ran no game.

## 1. What it is and where it stands

The repo was made for one shard, the Showcase: an orange-and-grey level
1–20 zone (`docs/prd.md`). That is still a placeholder; its Kitchen Sink
plan (87 slices, ~2,100 h) waits for "build it". Since 26 Nov the repo has
really been the **coordination desk for nine clean rooms**: reviews, briefs,
media, trailers, cost stats, plans.

- **Done:** nine playable rooms, a graphics bible, eight live trailers.
- **Latest scores:** Signal Dunes 7.10, Cratefall 7.02, Mossgate 6.94,
  Brasscap 6.82, Sky Reach 6.82, Driftwood 6.68, Pine Hollow 6.42, Nalati
  6.26, Nine Dragon 6.14 (V1; being rebuilt).
- **Parked or unbuilt:** PS5-feel (only its teardown is done),
  prototype-to-MMO, RPG lessons, HundredX (awaits go), FrankenThreeD (its
  licence blocks agent use until Jake rules), Rust grid engine (draft).
- **Last 40 commits:** nearly all the MMO trailer. Its final cut has waited
  for Jake since 20 Dec (A60).
- **Newest, 21 Dec:** A64, an idea board, and A65, "what 100x means". Both
  are reports; nothing in them is approved. Their pages are private, so I
  read local copies.

**The unresolved fork.** The saga plan ends with the rooms inside the
Wildshard engine. On 19 Dec Jake said: *"We are going to do a v2 rewrite
from scratch for the clean rooms anyway in rust (one mega game with all the
zones, ignore the engine and the real mmo on staging)"*
(`docs/tasks/asks/A61.md`). A61 was dropped as off-topic for that session.
A62 then drafted the Rust plan; its implementation is not approved.

## 2. What binds a V3

D-numbers are in `docs/decisions.md`; the bible is
`docs/graphics/HOW-TO-GRAPHICS-BIBLE.md`.

- **Stack:** TypeScript, three.js, Rapier, no server
  (`SAGA/support/zones/BRIEF.md`).
- **Bar:** *"it doesn't have to be AAA PS5; like Mario oddysey or Legend of
  zelda wind waker are fucking great"*, *"No junk / no trash / no half
  assing"* (`SAGA/support/zone-review/RUBRIC.md`).
- **Camera** (D35): third person; a drawn ranged weapon goes first person.
- **Concept art:** none for one-shots, *"openai sloppy vibe"* (D40). Later
  allowed as remaster targets (bible §11.9).
- **Fable** (D34, agent's wording): "Jake runs every Fable session himself;
  agents never spawn or prompt Fable".
- **Staffing** (bible §11.3): *"all fable in main agent and max 3 opus
  subagents"*, *"graphics work fable only"*; later, up to two Fable look
  lanes.
- **Review** (D42): blind Opus, blind Codex, third merger.
- **Borrowing** (D41): share techniques; each room keeps its own look.
- **Phone:** iPhone 17 Pro, portrait first, 60 fps. "No dynamic resolution
  on the phone" is an engine ruling, quoted second-hand in the RPG plan.
- **Media:** one 30 s landscape trailer at blind 8/10, stills in three
  views, at most 3 browsers (`TRAILER-BAR.md`, `PARITY.md`, fast-media plan).

**Phone budget** (bible §1.2): ceiling 314 draws / 1.075M triangles. The
only real-iPhone reading is 58–60 fps at 184 draws / 671k, and lanes may not
raise the ceiling above it. Driftwood's `docs/NEXT.md` claims 249 / 707k,
already over that reading.

**Stale here:** the bible's Driftwood note
(`docs/graphics/room/rooms/driftwood.md`) says "The facets stay". V2 dropped
them for anime cel, Jake's choice per the Driftwood memory note.

## 3. What moved quality, what wasted effort

**Moved it**
- **Remaking, not tuning.** First remakes: Mossgate +1.31, Dunes +1.16, Pine
  +1.02, Sky Reach +0.98, Driftwood +0.88. Nalati got only +0.10.
- **A chosen style plus new geometry and materials.** By eye, Driftwood's
  Port Barnacle V1→V2 is a real step: paving, planked houses, clouds, richer
  rock. So is Brasscap's main street.
- **Gameplay and HUD fixes.** Brasscap gained graphics +0.33, but UI +1.30
  and MMO +0.91.
- **Scripted first-play recordings:** 15–27 faults a round that fixed
  cameras missed (`project/archive/graphics/REMASTER-AUDIT.md`).

**Wasted it**
- **Long critic loops.** Cratefall: 38 rounds, 7.14→7.02 (some other art
  work in between). By eye, its skyline pair differs mainly in the far
  peaks. Mossgate: 922 commits, 7.07→6.94.
- **Tuning light to painted targets.** Pine's fog density went
  0.0044→0.0035→0.0047 in six hours.
- **Late human looks.** A65 says Jake rejected Nine Dragon's city four
  times, after 80 to 556 commits, while 2,997 tests passed.
- **Failed techniques:** shader-only rock relief, the vegetation kit, a storm
  as one uniform (`SAGA/support/remaster-audit/technique-audit.md`). Most
  motion techniques were never tried, and animation is Driftwood's
  second-lowest category.

**The ceiling (my calculation from `zone-review/board/data.json`).** In 23
merged reviews **no criterion has ever scored 9**; reviewers are told a 9 is
"rare … like Wind Waker". Take the best clean-room score on every criterion
and the imaginary room scores **7.62** (polish 7.17). No brief projects above
7.44. So review, borrow, rerun cannot plan its way to 9. Phone controls (U4)
and frame rate (P6) are `?` in every latest review: none used a real phone.

## 4. What "100x" means

1. **HundredX plan (18 Dec):** 100x less *main-thread time* in a stress
   suite, using a Rust WASM kernel and a worker, Mossgate first (D45). The
   source thread's own table shows 14x. The plan says phones are GPU-bound,
   so **normal phone fps won't go 100x**. Driftwood is row HX17, "measure
   first".
2. **A65, answering "go 100x bigger":** pick one number. It picks
   **players**, 19 arrivals a month to 1,900. It wants loops only where a
   machine keeps score, a few early yes/no looks from Jake, and *"No tenth
   room, and no more critic loops on looks."* That is agent advice.

PS5-feel's *"a level beyond"* (light, motion, content, 60 fps) is closest in
spirit to V3, but it was written for the engine.

**For V3:** raise the *target*, not the number of rounds. Use locked machine
tests for stuck events, fair-bot boss wins, quest completion, load and frame
time. A65 suggests Driftwood for the first "snag hunt" because it has play
bots. It puts review noise near 0.3.

## 5. Conflicts to settle

1. **three.js V3 or Rust?** If Rust is next, V3 is a donor: keep content,
   layout, simulation and assets separable from three.js. The Rust draft
   puts Driftwood in the centre cell.
2. **"Driftwood V3" already means "run BORROW-R2"** here, projected 7.23. A
   9/10 remake replaces it; keep its 11 fix-firsts as the floor.
3. **A65's advice against a look-led remake.** Use early Jake gates on one
   finished slice, not a critic loop.
4. **Fable:** D34 against lanes spawned in a Fable session. Eight at once
   burned the weekly allowance in about a day (Driftwood `docs/NEXT.md`).
5. **HundredX, FrankenThreeD and Rust** touch the same render or build code.
   Run none beside V3.
6. **Engine gate:** no engine or format work until the rooms are done, so V3
   stays standalone.
7. **Budget:** A64 sizes Driftwood V3 from V2's $1,086. That is a fix round,
   not this remake.

**Recommendation:** first prove one slice (arrival, one fight, one quest
hand-in, one Deep room) at 9 to Jake's eye on his iPhone, before touching the
rest. Nothing in this saga shows a 9 is reachable, so that is the plan's
biggest risk.

**Not checked:** other rooms' code, the live site, any phone, meta-repo
plans, Jake's chat logs. A65's session and player counts are quoted, not
verified.
