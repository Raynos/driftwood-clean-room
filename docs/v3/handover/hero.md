# Handover: the hero lane

Kit, the V3 hero, is the default (Jake's pick; the coordinator's go on
12-22). `?hero=old` brings V2's back, and so does a failed download.
Method and costs: `docs/v3/CHARACTER-METHOD.md`. Frames and strips:
`docs/v3/art/hero/v3/` (`lab-` from `?charlab=hero`, `game-` from the real
game). A fresh reviewer has still to judge him.

## Done

- `7e25ded`: the whole path with a plain figure (`?hero=v3&body=plain`).
- `05b3262`: the boy of sheet B, sculpted, painted, with a drawn face.
- `86492f0`: swim clips on `player.swim.motion`, the manta seat, his palette.
- `253ea50`: second pass against the sheet: head sunk, shoulders sloped, hair
  from 15 big wedges, larger eyes, scarf knotted on the shoulder. Measured at
  equal height the sheet's boy is 5.8 heads tall and his face was already as
  wide as ours, so the head grew 6%, not 10 to 12.
- Default since the budget held (`tools/look/budget.mjs`, old hero to new):
  phone camp 217 draws both, 641k to 653k triangles; worst phone view 250 and
  715k; worst desktop view 313 and 1.47M. His update costs 0.15 ms, V2's 0.05.
- 72 clips, 13 expressions, 10 mouth shapes, six weapons held and stowed, feet
  planted on slopes, hair, scarf, rope, pouch and pack on springs.

- Speech moves the mouth of whoever speaks, on the loudness of the recording.
- Marin, Nana Koa, Pip, Keeper Fitch and Elder Lumen have V3 bodies (`FOLK` in
  `load.ts`), their sheets and frames in `docs/v3/art/cast/`. `?folk=old` brings
  V2's figures back.

| Person | Phone | Desktop | Far, phone / desktop | Files, phone |
|--------|-------|---------|----------------------|--------------|
| Marin  | 8,246 | 19,320  | 2,199 / 3,600        | 343 KB       |
| Nana   | 7,736 | 19,246  | 2,200 / 3,600        | 313 KB       |
| Pip    | 8,162 | 18,240  | 2,200 / 3,599        | 312 KB       |
| Fitch  | 9,233 | 20,029  | 2,199 / 3,600        | 333 KB       |
| Lumen  | 9,968 | 23,274  | 2,200 / 3,600        | 364 KB       |

- The people Kit fights have V3 bodies too (`FOES` in `load.ts`, drawn by
  `foe.ts`): deckhand, cutthroat, lost sailor (`ghost`), Captain Scuttle
  (`captain`), Admiral Maw (`admiral`). Every attack in `defs.ts` has its clip.

| Enemy     | Phone  | Desktop | Far, phone / desktop | Files, phone |
|-----------|--------|---------|----------------------|--------------|
| Deckhand  | 7,008  | 16,024  | 2,199 / 3,600        | 291 KB       |
| Cutthroat | 9,245  | 20,483  | 2,199 / 3,599        | 348 KB       |
| Ghost     | 9,431  | 19,959  | 2,199 / 3,600        | 337 KB       |
| Scuttle   | 9,955  | 22,481  | 2,200 / 3,599        | 426 KB       |
| Maw       | 10,743 | 23,903  | 2,200 / 3,600        | 440 KB       |

<!-- crowd -->
- **Everybody else** has a V3 body from one wardrobe (`wardrobe.py`; method in
  `CHARACTER-METHOD.md`, "A crowd from one wardrobe"). Far models are about
  2,200 triangles on the phone and 3,600 on desktop, as before.

| Who           | No | Phone triangles | Desktop          | Phone files   |
|---------------|----|-----------------|------------------|---------------|
| Villagers     | 13 | 6,800 to 8,854  | 16,954 to 20,589 | 283 to 341 KB |
| Deep folk     |  5 | 6,612 to 9,796  | 16,115 to 21,270 | 267 to 364 KB |
| Fighters      |  5 | 7,036 to 9,161  | 17,334 to 22,573 | 305 to 371 KB |
| Other players |  8 | 6,698 to 8,425  | 15,477 to 19,263 | 280 to 346 KB |
| New land      |  9 | 5,635 to 8,217  | 15,115 to 18,767 | 237 to 313 KB |

<!-- crowd -->

- Whole cast in, measured with `tools/look/budget.mjs` (all passes). Before is
  main on the morning of 12-22. Other lanes' work since is in the difference
  too. Phone caps: 300 draws, 1.0M triangles.

| View               | Draws, before | After | Triangles, before | After |
|--------------------|--------------:|------:|------------------:|------:|
| Phone, camp        |           218 |   226 |              663k |  695k |
| Phone, camp chase  |           252 |   205 |              722k |  655k |
| Phone, port        |           190 |   192 |              552k |  522k |
| Phone, port chase  |           167 |   174 |              495k |  535k |
| Phone, Lanternroot |           132 |   126 |              698k |  677k |
| Desktop, worst     |           306 |   276 |             1.30M | 1.37M |

- The highest seen on the phone: 257 draws and 788k triangles, in the first ten
  seconds of a new game at the camp.
- **Nobody is seen in the old body while the new one loads**: `folkDue()` in
  `load.ts` keeps them undrawn, for 8 s at most; a failed or slow download
  brings out V2's figure. Foes wait unseen only when over 20 m from Kit.

- Scuttle is beaten, not killed: when `gull:captain` dies his body is handed to
  `chars/beaten.ts`. He skids to the nearest rail or mast, loses his hat, sits
  there, looks at Kit and moves his mouth, until Kit is 60 m off the ship or
  `mq09_gull` is done. The fight's own death is untouched.

## For other lanes

- **anyone with a scene:** `game.actors.folk('nana')` is her V3 body once she
  has loaded (null before). `play(clip, secs, then)` holds a clip, `release()`
  hands her back, `asked` holds an expression. An npc's `anim` may also name a
  clip. `sit` lowers them by itself, `idle` stands them up again; whoever is
  first seen sitting is already down. The root stays at the feet; the seat is
  0.44 m up for Marin and Fitch, 0.42 m for Nana, 0.28 m for Pip.
  Marin: throne, slump, bowed, rise, hold, hug_in, hug. Nana: work, cheer,
  offer (the plate held out). Pip: cheer. Fitch: work, cheer.
  Lumen: cheer (the light held up); no sit, the staff stays planted.

  To seat somebody at a log or a step, stand them on the ground with their back
  to it: `sit` takes their hips back onto it. Do not put them on its top.

- **story:** camp Marin was behind the log and facing along it. Her post is now
  (-73, 105.93), looking at the lighthouse, and her shelter (-74.2, 101.6), in
  `npcs.ts` and `rounds.ts`. Somebody sitting no longer swivels to face Kit;
  they turn the head, and get up when spoken to.

- **combat:** `combat-balance`'s "no affixed elite" test takes 97 s alone and
  has a 120 s limit, so it times out when the machine is busy.
- **combat:** an enemy's clip is named by the attack's id. Retime freely; a new
  attack id with no clip falls back to a cut. `game.actors.deck` (set in
  `game.ts`) is Scuttle's ship as somewhere to sit.
- **aim:** his colours are in `src/render/chars/palette.ts` (`HERO_PALETTE`):
  skin `efa772`, sleeve `e7d0a9` with `c2a078` folds and `d08f2a` thread, wrist
  band `e6b03a` with `8e5714` engraving. The build writes that file from the
  paint, so import it, do not copy it. The sleeve is a short rolled one: a
  first-person forearm is bare skin with the gold band at the wrist.
  The clips read stroke, effort, bank, pitch, dash, haul, sinceIn, sinceUp,
  sinceDive and inBy. `skim`, `current` and `carried` have no clip of their own.
- **combat:** a clip's `wind` and `hit` marks are stretched to your phases, so
  timings can change freely. Names map in `ATTACKS` in `animator.ts`.
- **story:** speech drives the mouth (`src/render/chars/lips.ts`). It reads
  loudness from `engine.voiceBus` with one analyser and picks shapes from the
  words; a line with no recording is mouthed at reading pace. It sets
  `game.hero.say` and `game.actors.speaking`; you need call nothing.
- **My edits in shared files:** `src/main.ts` (`?charlab`, `attachLips`),
  `src/game/game.ts` (loads the kit, builds `HeroV3`, passes `swim`),
  `src/render/hero.ts` (two optional members), `src/audio/speech.ts`
  (`secs(id)`), `src/render/actors.ts` (`speaking`),
  `src/render/models/humanoid.ts` (`mouth`), `src/render/actors.ts` (a villager
  with a V3 body is drawn by `syncFolk`), `src/render/deep/throneRing.ts`
  (`MarinSitter`), `src/render/actors.ts` (`becomeFoe`, `beaten`, `deck`),
  `src/game/game.ts` (`actors.deck`, and `climb` for the way up a mast),
  `src/game/traversal.ts` (he faces the mast as he climbs),
  `src/game/life/sailorView.ts` (the other players and whoever they fight wear
  V3 bodies), `src/render/actors.ts` (bodies by id, then look; the ghost's
  blink), `src/render/models/weapons.ts` (Maw's own trident).

## Open

- The other players have no painted sheet: they are drawn from their notes in
  `people.ts`. So are the nine of the new land, from `handover/homes.md`.
- Marin's hug is posed for Kit by numbers. No scene plays it, so the two have
  not been seen together.
- V3 folk ignore the quest data's `scale`: a body has its own height.
- Under the Deep's coloured lamps, skin and hair of one hue run together
  (Dim, Brakka).
- The scarf tail can still dip into the shirt when he swims with arms ahead.
- The hands do not meet the exact ledge height in a haul (`haulHeight` unread).
- The atlases are WebP, not KTX2: over the 1 MB aim in GPU memory.
- A fresh reviewer has still to judge everybody, Kit included.

## Traps

- `game-player` "per-step cost" is a wall-clock test: it fails on a busy Mac.
- The haul scene starts the game's own ledge move directly; swimming at that
  dock by key did not start it from where the scene stands.
