# The scoring: what 9 needs on Driftwood

**Short answer.** No merged review has ever given a 9 on any row: 0 of
1,026 scored rows in 19 clean-room reviews. Taking the best score any
sibling ever got on every row gives only **7.62** (G 7.67, W 7.83, M 7.75,
A 7.62, U 7.70, P 7.17). A 9 in all six groups has no precedent here.

Sources: `ZR` is the zone-review folder in the brief. Scores come from the
JSON in `ZR/cleanroom-*/REVIEW.md` (blind outside reviews, merged), which
matches every room copy that carries JSON. Driftwood R2 is at `dca81c8`;
since then `src/` changed only in the Unstuck and physics code. The R2
capture frames are gone from disk. I viewed two library stills: the sunset
sea looks far more finished than the bare Sunken Palace, as R2 says.

## The 56 rows

Format: row, Driftwood R2 / best sibling (review), then a condition for 9.
**R** = the rubric's own target; **I** = my inference. The rubric has no
per-row text for 9, so even R rows only infer that meeting it earns a 9.
CF Cratefall, MG Mossgate, SD Signal Dunes, SR Sky Reach, BC Brasscap,
NA Nalati, PH Pine Hollow. Ties are common; one is named.

**Graphics**
- G1 8/8 CF R3. Deep, Trench and Keep look as finished as the surface. I
- G2 6/7 MG R3. No bare slab over 2 m in any played frame. I
- G3 7/8 BC R2. Props have contact shadows; night and Deep keep form. I
- G4 6/7 CF R1. No camera-in-solid frame in 15 min; roads and edges frame
  a landmark. R
- G5 7/8 MG R3. Each Deep place is named from an unlabelled still. R
- G6 8/8 CF R1. Trench and palace get effects; no flat foam strokes. I

**Zone**
- W1 7/8 CF R1. Both fresh runs reach the boat with no death or detour. R
- W2 7/8 CF R3. No filler: no empty walk over 50 m in the Deep. R
- W3 7/8 MG R3. All 13 main quests guide to a payoff; no bare counters. R
- W4 7/8 SD R2. Mixed packs in every band; elites gate, off the path. R
- W5 6/8 SD R2. No accidental boss; Maw and the Warden get set pieces. R
- W6 7/8 CF R3. Five played activities, each with its own rule. R
- W7 8/8 NA R2. Every toy works first try; no groundings. I
- W8 7/8 PH R2. Secrets hinted in the world; each reviewer finds three. R
- W9 6/8 MG R2. Both runs: a notice per 20–40 s, an interaction per
  1–2 min, a set piece per 5–15 min. R
- W10 5/6 BC R2. No snag, dead walk or unreachable marker. R
- W11 8/8 CF R3. Timer, fail branch, far signal, clear place to stand. R
- W12 8/8 SR R2. The Deep lands early and is the best-looking half. I

**MMO**
- M1 8/8 CF R2. Sailors react to you and finish events without you. R
- M2 6/7 BC R2. Kills drive levels; con colours and grey "!" seen. R
- M3 8/8 BC R2. Every giver reached cleanly; gear compared at camp. I
- M4 8/8 MG R3. Every verb works unclipped in all three layouts. R
- M5 7/7 MG R3. Late gold has a sink; upgrades are real choices. R
- M6 6/7 CF R3. At most one early death; 15 min ends on a payoff. R
- M7 5/8 CF R2. Never over two attackers; every hit warned and in frame. R
- M8 7/8 SR R2. No groundings; docks and shores work first try. I
- M9 8/8 SD R2. D35 kept, with a real harpoon viewmodel. R
- M10 7/8 CF R3. Music by place and fight, and Jake approves the mix. R
- M11 8/8 CF R3. The tide changes routes but never strands you. I
- M12 6/8 MG R3. Both finish by ordinary play and want another zone. R

**Animation**
- A1 7/8 SD R2. Gear tiers change the outfit; hands are modelled. R
- A2 6/7 MG R3. Clear starts, stops and turns; feet planted on slopes. R
- A3 6/8 CF R2. Visible hit-stop, reactions and deaths. R
- A4 7/8 SD R2. No human foe shares the hero's body. R
- A5 6/8 CF R2. Attacks read from the body with floor markers off. I
- A6 7/7 SR R2. Every NPC recognisable without a name plate. R
- A7 6/7 SD R2. Idle, talk, routine and reaction seen per named NPC. R
- A8 7/8 NA R2. Skimmer's wings beat, the sail fills, riders connect. I

**UI**
- U1 8/8 MG R3. Lettering stays clear of the clouds. I
- U2 8/8 CF R3. The tip can be read even on a warm load. I
- U3 6/7 MG R3. One chip, one toast, HP only in combat, every mode. R
- U4 ?/none. On an iPhone, both ways up: no overlaps, fixed controls. R
- U5 7/8 CF R3. Target frame, folded chat, no dead bar entries. I
- U6 7/8 MG R2. Shows height; markers never overlap. I
- U7 7/8 MG R3. **Capped at 8: a 9 is impossible** (RUBRIC:269–270).
- U8 7/8 CF R2. Nothing clipped at any width; stats labelled. I
- U9 6/7 MG R3. Tracker names the live step on every quest. R
- U10 7/8 CF R2. Desktop chat folds; items preview; quick buying. R
- U11 7/7 CF R3. Each hint once, never overlapping or cut off. R

**Polish**
- P1 7/8 MG R2. Keep, palace and harpoon view are finished art. R
- P2 6/7 SD R2. No half-assed corner: Trench, palace, Port rock. R
- P3 6/7 SD R2. A 360° orbit holds at every named place. R
- P4 5/6 CF R3. Nothing jitters, floats, clips or grounds. R
- P5 6/7 CF R3. Two full runs, no soft lock, fall or Unstuck. R
- P6 ?/none. Steady on a real iPhone, no hitches (60 fps is Jake's
  PS5-plan bar). R
- P7 4/8 NA R1. Unforged level 1 to boss, death and restart, card. R

## 1. The arithmetic

A group is the plain mean of its scored rows; overall is the plain mean of
the six groups (RUBRIC:31–32). `?` rows leave the divisor. So a point is
worth 1/36 overall in P or G but 1/72 in W or M.

| Group | Rows scored | Sum now | Sum for 9.0 | Points short |
|-------|------------:|--------:|------------:|-------------:|
| G     |           6 |      42 |          54 |           12 |
| W     |          12 |      83 |         108 |           25 |
| M     |          12 |      84 |         108 |           24 |
| A     |           8 |      52 |          72 |           20 |
| U     |          10 |      70 |          90 |           20 |
| P     |           6 |      34 |          54 |           20 |

That is 121 points. Because U7 stops at 8, a U of 9.0 also needs a 10
somewhere.

**U4 and P6** are `?` in every merged review because reviewers have no real
iPhone; both wait for Jake to play (RUBRIC:251, 319–320). To score them he
plays portrait and landscape on the phone, with a recorded frame-time log
from a long session. The reviewer brief lets P6 be scored if evidence is
"clear either way", but no reviewer has used that. P6 at 9 alone lifts P
only from 5.67 to 6.14.

Other limits: an unplayed W or M row is capped at 6. M10 scores coverage
only until Jake listens.

## 2. What has scored 9 or 10

No 10 anywhere. Two 9s in 2,046 clean-room draft scores, both on W12, both
merged to 8:

- **Mossgate R2, Opus:** the pillars "hold up in play"; the flame lights
  fires, wakes the land, and is weapon buff and key
  (`ZR/cleanroom-mossgate-r2/opus.md:405`). Codex gave 8, citing
  repetitive objectives; the merge gives no separate reason.
- **Sky Reach R2, Codex:** the paper kite's release-and-ride returns at
  town scale (`codex.md:53`). Cut because that moment was reached only
  from a workshop start, not earned play (`REVIEW.md:1130`).

What reviewers say separates 8 from 9:

- The brief: a 9 "is rare: it means the style is nailed and detailed, like
  Wind Waker".
- Cratefall R3 G1, 8: "a very good stylised indie look rather than a fully
  nailed one", because of clay-like boulders, repeated quarry rock and
  simple faces.
- Cratefall R2 verdict: "What stops it being nailed is polish at the
  seams": colliders, camera in walls, an overgrown phone HUD, faces in two
  styles, a weak ending.

So an 8 has a great best part; a 9 needs the weakest part to match it, seen
in ordinary play. Merging also makes a lone 9 fall: both reviewers must give
it.

## 3. Rows one bad element holds down

Shown by a merge note:

- **A4:** human foes on the hero's body, 8 to 7.
- **W5:** one accidental elite, 7 to 6.
- **U9, U7:** one dead route, the Trench.
- **P5:** three stranding steps. In Mossgate R3, one repeatable fall
  through the world meant 5.
- **M9:** a drawn bow that stays third person meant 6 (Cratefall R2).
- **G2, G5:** Deep and palace shots overrode better library frames.

Likely the same, by their wording: P1, P2, P3 ("every seen m²"), P4, P7,
A6, U3, U11.

## 4. Is 9 in all six reachable?

**Not realistically under this rubric as run.** The largest gain in one
round was +69 points (Mossgate R1 to R2), from a 5.76 start. Rooms already
near 7 moved +8, −9 and −5 in their next round. Driftwood needs +121. Even
8 on every row needs +67.

For 9 to happen, all of this must be true:

1. Every row averages 9, with at least one 10 in U, or Jake lifts the U7
   cap.
2. The Deep, the ending and every minor NPC match the best surface frame.
3. Both reviewers finish the game unaided, without debug starts.
4. Jake plays on an iPhone and listens. His play overrules reviewers on
   fun (W and M).
5. The reviewers actually use 9. Nothing shows they would, even for a
   shipped game; that is untested.

I recommend V3 aims for **no row under 8**, with 9 sought on G1, W7, W12
and M11. That would already beat every room. Before building, ask Jake to
approve written 9 anchors and rule on U7, and run the two reviewers on a
known 9-grade game to test the scale.

## 5. Twelve rows to move first

Low scores with cheap causes. Cost is my judgement, not measured.

1. **P7 (4):** Trench route, throne approach, boss balance; record a run.
2. **M7 (5):** attacker cap; no unseen or seated hits.
3. **W10 (5):** reachable markers; the same Trench route.
4. **P4 (5):** boat groundings, camera collision, dock steps. Dearest.
5. **M6 (6):** flatten early deaths and the two boss walls.
6. **W5 (6):** move Old Pincer off the plank route.
7. **P5 (6):** the three stranding steps.
8. **U9 (6):** tracker label follows the live step.
9. **M12 (6):** follows from 1, 2 and 5.
10. **M2 (6):** less discovery XP; show grey "!" and con colours.
11. **U3 (6):** apply the touch HUD's rules in mouse mode.
12. **A3 (6):** hit-stop and knock-back.

All twelve at 8 gives **7.23** overall (P 7.17, A 6.75). These fixes are
necessary but are not the step change; that has to come from the Deep,
characters and animation, and finish everywhere.
