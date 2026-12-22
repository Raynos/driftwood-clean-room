# Nine Dragon: what Driftwood V3 should take

Room: `/Users/raynos/projects/game-demos/nine-dragon-clean-room` (ND). Paths are relative to it unless they start with "Driftwood". Read-only: I ran no game, tests, audio or phone. **[V]** = I checked code, git or files. **[D]** = a document claims it.

## 1. State and direction

- `main` = `origin/main` = `02565040`, 21 Dec, 1,365 commits [V]. `origin/art` (`ac59b363`) adds remastered asset packs [V].
- The playable game is "Dead Drop": levels 1–6, six districts.
- **That game is being dropped.** Uncommitted papers dated 21–22 Dec restart it: a photoreal wet-neon city on sloped ground, about 10 walkable levels, up to 24 districts and a new story, "Both Hands". See `docs/research/v2-for-real/DECISIONS.md` and `docs/plans/NINE-DRAGON-CITY-SAGA/2026-12-21-opus-v2-for-real-PLAN.md` ("Planning only. Nothing here is built").
- `NEXT.md` still says to resume the old city. The uncommitted papers are newer.
- Open: city shape, story lock, district count, plan lock and phone memory (1,683 MB against a 1,000 MB goal [D]).

**Frames.** I viewed about 25: approved paintings, `docs/v2/astra/photos/` and scene captures. Wet streets and neon are the best part (`shower`). Characters look like plastic figures with simple faces. Market and skyline repeat window-box towers. The gap to the approved paintings is large.

## 2. Jake's newest preferences

Quotes are as recorded in room documents.

**Complained about or rejected**
- "Everything has to be polished. All the clean zones fail on polish." (`docs/v2/POLISH.md`, 18 Dec)
- "Basically the prompt to get more sunlight broke the design of the zone"; "No you have to go back to square one" (`docs/v2/SQUARE-ONE.md`)
- "an absolutely chaotic mess"; "we can't have it be so dark" (`docs/v2/CITY-DESIGN.md`)
- "the quests are too wishy washy... Make the quests more serious"; "we want the combat to feel better like the other zones" (`docs/v2/DEAD-DROP.md`)

**Approved (`DECISIONS.md`, paraphrased by the room)**
- Six scene pictures and one character: `docs/mockups/both-hands/scenes/*-approved.jpg`, `cast/zhen-approved.jpg`.
- "Go all out on graphics, polish and city"; "Epic orchestral music"; no skill tree.
- "Show the owner early and often, and keep building while waiting."
- Combat bar: "Showcase and Signal Dunes, together".

The audit says the city was rejected four times, after 80, 168, 361 and 556 commits, while its checks passed (`project/AUDIT-2026-12-21-SESSIONS.md`).

## 3. WebGPU spike

`docs/v2/SPIKE-WEBGPU.md`, 18 Dec. Verdict for ND: yes. All numbers [D].

| Test | WebGPU | three's WebGL2 backend |
|---|---|---|
| Real iPhone, 10 s | 60 fps | 35.3 fps |
| Desktop, 48 lights | about 2.1 ms GPU | about 10 ms |
| CPU per draw | 2.7 µs | 4.1 µs |

Limits: heat, landscape, crowds, skinned characters and heavier scenes were not cleared. **The classic `WebGLRenderer` that Driftwood uses was never measured**, so 35 fps says nothing about Driftwood.

Of the sibling rooms only Brasscap kept a port; Cratefall gave up and Pine Hollow deferred (`project/archive/v2/SIBLINGS-WEBGPU.md`).

**For Driftwood: stay on `WebGLRenderer`.** It has 27 `ShaderMaterial` uses and 8 `onBeforeCompile` hits [V], and the latter silently do nothing on WebGPU. Its weakest score, polish, is not a renderer problem. Port techniques instead: baked lamp light, lamp-lit fog, batching, wet reflections, metered exposure. Spike only if V3 replaces every material anyway.

## 4. What POLISH.md means by polish

"A thing is not done until its checks below pass, and no new thing starts in an area while its last one is failing."

Among its 14 repeated faults it cites Driftwood's last two bosses as endings a fair player could not reach. Key checks:

| Area | Pass mark |
|---|---|
| Camera | 0 frames in a wall over 10 minutes |
| Fight framing | hero and attacker visible 95% of frames |
| Movement | no stop over 0.5 s; foot slide under 5 cm |
| Fairness | 2 attackers at most, 1 at levels 1–3 |
| Warnings | 0.6 s off-screen; 1.2 s for heavy blows |
| Impact | hit-stop 60–150 ms |
| Bosses | beaten within 3 tries |
| Phone | 7 thumb buttons at most, each 44 px or more |
| Views | 10 random spots per district, 4 headings |

Checks run in a real browser on a fresh save at 402x874, 874x402 and 1440x900, with a picture kept. Each surface has an owner, and the lead may not pass their own work. A fresh reviewer plays 15 minutes per screen size, first ten minutes first.

It is a good list, not proof: ND's last outside score was 5.0/10, on an earlier discarded city [D]. The new plan gates on 7, then 8, and calls 9 "a fine goal and a useless gate".

## 5. Cutscenes

**Built [V].** 16 scenes, 590 s in total, 9.6–87 s each. They play at mission beats: arrival, a shooting, boss entrances and exits, the ending choice.

- All in-engine, in the real place with the real characters. No video.
- No letterbox: only a black dip, subtitles and a skip button.
- Every shot has a separate portrait version.
- Skip is a 0.8 s hold. Story events fire once whether watched or skipped.
- Control returns by an authored move into the play camera (only `arrival` has one), a 0.35 s blend when the cameras are near, or a blink of black.
- A scene will not start while the hero is airborne, dead or (by default) in danger.

**Design [V].** About 1,325 lines in `src/scene/`:
- `data.ts`: scenes as data. Times hang on spoken words, so a new recording retimes the shot.
- `score.ts`: the timeline, a pure function of time. Pause, seek and skip come free.
- `shot.ts`: backs the lens off until everyone fits, faces above subtitles.
- `safe.ts`: swings shots round walls and reports faults.
- `player.ts`, `subtitles.ts`, `mouth.ts`, `page.ts`: playback, text, lips, skip.
- `src/hero/anim/face.ts`: 21 face channels. Body acting is keyed poses, with no motion capture.

**Missing:** starting in the air, slow motion, shake, live stick during a long exit, boss name card, replay list (`docs/research/v2-for-real/story-v2/study-cutscenes.md`).

**How quality is judged.**
- `docs/v2/CUTSCENES.md` scores nine rows 0–3 (mouth, eyes, feeling, body, staging, camera, light, sound, hand-back). Ship at 2 or more on every row.
- A test checks each speaker's face is framed, unblocked and turned to the lens at three screen shapes.
- The room's own marks after ten rounds were people 6.5, acting 7, staging 7, light 6 (`project/archive/v2/shots/hero/ROUNDS.md`). Not outside scores.

**What Jake said.**
- Asked on 18 Dec: "Can we have everything fully voice acted? Can we have in-game cutscenes?" and "Definitely need to iterate on it" (`project/archive/v2/V2-PLAN.md`).
- Complained about a cutscene pose and called the story "whack" (`docs/research/v2-for-real/player-and-looks.md`).
- **I found no recorded approval of any finished cutscene.**
- Newest decision (22 Dec, `DECISIONS.md`): "Conversations are text... A voice may play with the text and stops on a tap." "No conversations staged as cutscenes." "Cutscenes are only for action set pieces, big reveals and showing the world. Each must be good enough that nobody wants to skip it."

So the scenes that exist, mostly dialogue, are the kind now rejected. **V3 should copy the machinery and the new rules, not the old scenes.**

**Planned, not built.** About 11 minutes in all.
- Twelve big scenes, 24 boss entrances, 24 finishes. Big scene 15–30 s, entrance 8–12 s, finish 4–6 s, spoken line 8 words at most.
- The scene ends on the first attack and never replays after a death.
- A kill test in silent grey boxes comes first: one repair, then cut.

**Port to Driftwood**

| Piece | Size | Risk |
|---|---|---|
| Timeline, data, shot solver | S–M | low, little renderer code |
| Player, wall safety, hand-back | M | physics, moving boat, save |
| Faces | S–M | see below |
| Each scene's staging | main cost | needs repeated looks |

Driftwood already has `cam.shot` (scripted lens with blend), a skippable sail-in (`src/ui/intro.ts`), talk shots, and painted faces with blink, gaze and six mouth cells (`src/render/models/face.ts`) [V]. ND's mouth tracks could pick those cells, which suits the toon look and avoids face morphs. Talk mouths there now shuffle at random.

My first candidates: the Gull ship, the Maelstrom, the Marigold flood and the last boss's entrance.

## 6. Voice acting

**Engine [D].** Two local models. VoxCPM2 (Apache-2.0) invents each voice; Fish Audio Drama 3 then acts every line from that reference. Jake listened on 18 Dec and picked Drama 3 for all lines. No fee, hardware or generation time is recorded.

**Licence [D].** `V2-PLAN.md` says commercial use is allowed under USD 500,000 yearly revenue, with the credit "Built with Fish Audio" (it is in `src/credits.ts`). I did not check the licence. Someone must before V3 ships.

**Language.** Jake: "all in game cutscenes should be in english, main quest & side quests english too" (`V2-PLAN.md`). Mandarin is street flavour only. Driftwood needs English alone, which is simpler.

**Casting.** One invented reference voice per character, reused for every line. 42 speakers are defined, 31 used [V]. Each has a one-line brief. A listening page offered Keep or New voice, but Jake left casting to the lead: "figure it out yourself".

**Emotion [V].** All 823 lines carry an acting note in brackets, 745 of them distinct: "[coughing] Ahem... [low and serious] don't go up there."

**Measured by me from shipped files**

| Item | Value |
|---|---|
| Lines | 823 (732 English story, 91 Mandarin street) |
| Clips | 1,646, two takes each |
| Minutes | 47.2 heard once; 94.7 for both takes |
| English words | 6,203 in 42 minutes |
| Audio | mono AAC, 48 kbps, 37.1 MB |
| Mouth tracks | 1.3 MB |

**Loading [V].** One file per take, fetched as the player nears the line. Compressed cache is 1.5 MB phone, 6 MB desktop. Only the next lines are unpacked. A scene waits at most 1.5 s, then plays silent with subtitles.

**Playback [V].**
- While a story line plays, music drops to 35%, ambience to 50% and effects to 65%.
- At most 3 voices on phone, 6 on desktop. Barks are placed in the world and leashed to 30 m. Story lines always win.
- Subtitles always show for story, and for street talk within 6 m.

**Lip sync [V].** The room's own aligner (`tools/voice/mouth.mjs`, `hmm.mjs`) gives word times and mouth shapes from the recording and its text.

**Quality checks.** Levels set to −19 LUFS with peaks at −1.5 dB; tests that every line has both takes, a sane length and matching words; hiss and lip-closure checks. **Gaps:** I found no automatic transcription check. Human listening and real-iPhone interruption are still open in `docs/v2/astra/AUDIO.md`. I found no verdict from Jake on performances in the game.

**Two warnings**
1. **The generation script is not in the repo.** `tools/voice/build.mjs` starts from WAVs in `~/.cache/nine-dragon-voices`, which does not exist on this Mac [V]. The recordings, reference voices and generator may be on another machine. Find them first.
2. These 823 lines belong to the dropped game. The new plan allows no final voice until script and grey city are approved, scratch voice only.

**Voicing Driftwood in English**

Today's quest, NPC, world and chat files hold about 740 strings and 9,300 words [V, rough count of strings of 4+ words]. That includes unspoken summaries and about 2,450 words of chat. At ND's pace that is **at most 64 minutes heard once, about 50 MB with two takes**. Quest and NPC talk alone is nearer 35–45 minutes. There are 22 NPC ids to cast. A new script changes this.

1. Decide the licence and recover the generator.
2. Decide scope. I suggest voicing cutscenes, quests, NPC talk, boss barks and hero effort sounds, and leaving zone chat as text: chat lines have fill-in names, and real MMO chat is silent.
3. Lock the script, then cast 22 voices plus the hero and bosses.
4. Give every line an id. Driftwood's quest lines are plain arrays, and it has no recorded audio at all.
5. Port the runtime (about 490 lines) and build tools (about 910 lines): size M. Driftwood's 346-line procedural audio engine needs a speech bus and dips.
6. Generate, transcribe automatically to catch wrong words, then have a person listen to every story line.

Prove it on one quest: Nana Koa's opening, on a real phone.

## 7. Five lessons

1. **Gate on Jake's look, in Jake's words.** 8,454 sampled drops had zero faults on a city Jake rejected within minutes. Outside judges may stop a look, never pass one.
2. **Polish is a numeric gate on each surface as it is built,** not a last round. It was the lowest score in 7 of 8 rooms [D].
3. **Say a short steer back, change one place, show before and after, then spread.** "More light" removed the city Jake liked.
4. **Few, short, action-only cutscenes** that hand over on the first attack. Talk stays tappable text with a voice.
5. **Fix bodies before filming them, and lock the script before voicing it.** ND's blade was 112° off the enemy at the moment of the hit (`docs/research/v2-for-real/combat-and-animation.md`) [D].

## 8. Eight portable pieces

| Piece | Source | Size |
|---|---|---|
| Polish checks | `docs/v2/POLISH.md` | S |
| Look gates with commit caps | V2 plan, `player-and-looks.md` | S |
| Scene core | `src/scene/` | M |
| Shot solver and face test | `shot.ts`, `safe.ts`, tests | S–M |
| Voice runtime | `src/audio/voices/`, `speech.ts` | M |
| Voice build and lips | `tools/voice/` | M |
| Random-view light audit | `tools/capture/turns.mjs`, `grey.mjs` | S |
| Blade-at-hit test | `combat-and-animation.md` | S |

- The light audit takes 600 random views and wants mean grey of 31–42% with 3–15% near black. Driftwood needs its own bands for bright sea and night.
- The blade test wants the blade within the enemy's radius plus 0.25 m at the hit, for every move. It targets Animation (6.5) directly. It is proposed in ND, not shipped.

## 9. Needs Jake

- Cutscenes: accept ND's newest rule (action only, talk as text)?
- Voice: approve the Drama 3 licence and credit, and say where the generator lives.
- Voice scope: is silent zone chat acceptable under "full voice acting"?
