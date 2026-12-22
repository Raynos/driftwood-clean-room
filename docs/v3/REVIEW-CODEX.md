# Driftwood Isle V3 — outside review

## 1. Scale check

**The Legend of Zelda: The Wind Waker HD**, scored from memory.

| Group | /10 | Reason |
|---|---:|---|
| Graphics | 9.5 | Exceptional visual identity. Occasionally excessive bloom. |
| Zone | 9 | Memorable islands, rewarding discoveries, some empty sailing. |
| Game | 9 | Excellent tools and encounters. Relatively easy combat. |
| Animation | 10 | Expressions, anticipation and reactions sell every action. |
| UI | 9 | Clear priorities, excellent inventory and navigation. |
| Polish | 9.5 | Extraordinary consistency across an enormous adventure. |

I will happily give a 9. It means exceptional work that holds up throughout ordinary play. A 10 means I struggle to identify a meaningful improvement.

## 2. Verdict

**Driftwood has an 8/10 visual identity and several genuinely exceptional locations. Its biggest remaining weakness is progression reliability.**

The ocean, silhouettes, character designs and Dry Deep give it an identity of its own. The worst pictures reveal inconsistent finishing, especially on large surfaces and in cinematic framing.

I found **two reproducible main-quest locks that survive saving and loading**, alongside several control and navigation failures. Those would take priority over further graphical work.

I read the halfway review, its scoring research, all 16 handovers and the relevant game, simulation, rendering and UI code. I also ran isolated, in-memory tests against the actual quest and input implementations, using mocked player state and simulated events. I changed no files and started no browser or server.

I have not carried forward halfway defects where the current implementation addresses them.

## 3. Picture review

All 19 supplied pictures reviewed. The combat captures appear staged, so I judge their visible rendering without assuming those enemies normally inhabit those locations.

### Surface and sailing

| Picture | What works | What looks unfinished |
|---|---|---|
| `drain` | Fantastic planet, exposed | Rocks conceal most of the |
| | reef and distant village. | wreck the shot should reveal. |
| `launch` | Beautiful shallows, wake | Cropped foreground post. The |
| | and inviting camp. | departing boat looks empty. |
| `gull` | Excellent threatening ship | Sails read as flat, nearly |
| | and volcanic silhouette. | black sheets. Masts merge |
| | | into the mountain. |
| `maelstrom` | Spectacular scale and | Waterfall streaks look like |
| | immediately readable danger. | white ribbons. The rim loses |
| | | depth against the wake. |
| `storm` | Wonderful expression and | Mast and sail crowd Kit's |
| | convincing adventure mood. | head. Deck props look sparse. |
| `freed` | Beautiful horizon, lovely | Cannot clearly see the freed |
| | town and skull silhouettes. | creature. Mostly empty water. |
| `tide` | Broken hull reads instantly. | Repetitive sand and broad, |
| | Strong sense of scale. | almost featureless hull sides. |
| `place-hand` | Strong destination and | Plain cream ramp sections |
| | appealing uphill composition. | look like unfinished geometry. |
| `place-lane` | Warm, intimate and charming. | Identical flower boxes, flat |
| | Best ordinary street shown. | banners and repeated doors. |

### Characters and combat

| Picture | What works | What looks unfinished |
|---|---|---|
| `folk` | Distinct faces, hair, ages, | Two portraits have conspicuous |
| | clothing and personalities. | screen-door stippling across |
| | | their faces and clothes. |
| `sword` | Readable pose, blade and | Impact flash appears in empty |
| | strong colour separation. | air short of the crab. |
| `rustjaw` | Excellent expression and | A timber crosses his face. |
| | memorable oversized claw. | Claw cropped, mouth blurry. |
| `foe-greatmaw` | Delightful teeth, colours | Health bar intersects the |
| | and animated-looking vines. | crown. Fire obscures the ring. |
| `foe-mother` | Excellent glowing lures, | Legs disappear among dock |
| | eyes and violet palette. | posts. Lures crowd the bar. |
| `foe-tyrant` | Outstanding molten claws | Dark legs dissolve into the |
| | and volcanic shell. | shadow. Bare arena floor. |
| `warden` | Regal crest, pearl and | Eyes hard to read. Sleeping |
| | immediately distinct shape. | figures look like mannequins. |

### Dry Deep and story

| Picture | What works | What looks unfinished |
|---|---|---|
| `sky` | Astonishing inverted world, | Massive plain trunk, white |
| | water ceiling and jewel lights. | doorway and blown-out lamps. |
| `somebody` | Beautiful curtain, bowls | Marin almost disappears into |
| | and lonely central throne. | the chair at this distance. |
| `late` | Crown and small figure tell | Throne whites lose detail. |
| | the story wonderfully. | Repeated spikes dominate Kit's |
| | | sister and crop her feet. |

**Best frame — `sky.jpg`.** This is the image I would use to sell the game. The upside-down sea, hanging lights, waterfalls and houses communicate an impossible place immediately.

**Weakest storytelling frame — `freed.jpg`.** An important emotional payoff is happening somewhere beneath the water. The player should see Skimmer unmistakably, ideally breaking the surface in profile against an uncluttered horizon.

**Most conspicuous rendering defect — `folk.jpg`.** The stippling is severe enough to undermine otherwise excellent character work. Check the camera-obstruction dissolve around conversation subjects, particularly `src/render/screenDoor.ts:51–109`.

## 4. All 56 rubric rows

Scores are out of 10. I applied the rubric's ceiling of 6 for unplayed world and game rows. Audio is scored on implemented coverage alone. I have withheld scores that require motion, a real device, sustained play or an actual complete run.

### Graphics

| Row | Score | Assessment |
|---|---:|---|
| G1 Look and feel | 8 | Cohesive anime adventure with a strong identity. |
| G2 Detail of zone | 6 | Excellent props separated by conspicuous bare areas. |
| G3 Light and image | 8 | Gorgeous water and colour. Some clipped highlights. |
| G4 Composition | 6 | Several key subjects obscured or poorly framed. |
| G5 Distinct biomes | 8 | Surface, volcanic and Deep worlds read immediately. |
| G6 Effects | 8 | Outstanding sea and magic. Uneven foam and flashes. |

**Graphics mean — 7.33.** The difference between this and a 9 is consistency across the less glamorous surfaces and camera angles.

### Zone

| Row | Score | Assessment |
|---|---:|---|
| W1 First five minutes | not judged | Needs a fresh playthrough. |
| W2 Zone depth | 6 | Substantial connected surface and lower worlds. |
| W3 Zone quests | 4 | Strong story compromised by persistent locks. |
| W4 Zone enemies | 6 | Extensive roster, habitats, elites and encounters. |
| W5 Special bosses | 6 | Individual mechanics and memorable identities. |
| W6 Combat activities | 6 | Encounters, bounties, ship fights and echoes. |
| W7 Other activities | 5 | Varied activities. Tide challenge is exploitable. |
| W8 Exploring pays | 6 | Vistas, discoveries, collections and rewards. |
| W9 Density and flow | not judged | Requires timed ordinary exploration. |
| W10 Built well | 4 | Incorrect destinations and broken route recovery. |
| W11 Happenings | 5 | Strong event machinery. Storm tracking fails. |
| W12 Pillars, signature | 6 | Sailing and the Dry Deep are excellent ideas. |

### Game and MMO systems

| Row | Score | Assessment |
|---|---:|---|
| M1 Feels alive | 5 | Sailors and routines. Duplicate story NPCs. |
| M2 Levels and bands | 6 | Real progression, bands and encounter scaling. |
| M3 A hub | 6 | Functional settlements with distinct services. |
| M4 Quests, chat, shops | 4 | Progression, selling and control-return faults. |
| M5 Loot and economy | 5 | Meaningful fittings and gear. Quest goods exposed. |
| M6 Core loop | not judged | Needs sustained play. |
| M7 Combat is fun | not judged | Timing and responsiveness require play. |
| M8 Movement, mounts | 4 | Missing touch actions and broken bell recall. |
| M9 Camera controls | 5 | Extensive aiming support with input-state faults. |
| M10 Audio coverage | 6 | 13 music tracks and 505 voice manifest entries. |
| M11 World systems | 5 | Ambitious tide and traversal systems with gaps. |
| M12 Verdict | not judged | Cannot assess desire to continue after playing. |

### Animation and models

| Row | Score | Assessment |
|---|---:|---|
| A1 Hero model | 8 | Expressive, appealing and well-equipped. |
| A2 Hero motion | not judged | Still pictures cannot establish footwork. |
| A3 Combat motion | not judged | Needs full attack and reaction sequences. |
| A4 Enemy models | 8 | Imaginative silhouettes and strong expressions. |
| A5 Enemy motion | not judged | Telegraph readability requires motion. |
| A6 NPC models | 8 | Impressive individual character designs. |
| A7 NPC motion | not judged | Cannot establish routine or talking quality. |
| A8 Mounts | not judged | Rider contact and movement need observation. |

The enemy models are among the game's strongest assets. Greatmaw, Mother and Tyrant have immediately distinguishable personalities even at 480 pixels wide.

### UI

| Row | Score | Assessment |
|---|---:|---|
| U1 Title | not judged | No current title capture. |
| U2 Loading | not judged | No observed load or transition. |
| U3 Minimal HUD | not judged | Supplied shots largely suppress ordinary HUD. |
| U4 Phone HUD | not judged | Requires physical-device verification. |
| U5 Desktop HUD | 5 | Incorrect mounted shortcut and focus behaviour. |
| U6 Minimap | 6 | Useful symbols. Boat lacks realm filtering. |
| U7 Zone map | 7 | Fog, layers, zoom, routes and selectable pins. |
| U8 Bag and hero | 6 | Equipment and details implemented. Unsafe sales. |
| U9 Quest HUD and log | 5 | Good guidance machinery with wrong destinations. |
| U10 Chat and shop | 5 | Functional commerce. Chat fails to return control. |
| U11 Hints | not judged | Frequency and interference need observation. |

### Polish

| Row | Score | Assessment |
|---|---:|---|
| P1 No placeholders | 6 | Some architecture and court figures look temporary. |
| P2 No slop | 5 | Stippling, obstructions and unfinished surfaces. |
| P3 Every m², 360° | not judged | Selected angles cannot establish coverage. |
| P4 Physics | not judged | Needs live traversal and collision testing. |
| P5 Stability | 3 | Two demonstrated persistent main-story locks. |
| P6 Frame rate | not judged | No physical-device measurements. |
| P7 Sanity of done | not judged | No fresh, complete run through restart. |

**37 rows scored, 19 not judged.** I would not publish a combined overall grade from these partial observations. The play-dependent categories are too important, and the rubric deliberately caps several of the remaining scores.

## 5. The 15 worst defects

Ranked by consequence to an ordinary player. All source paths below are relative to `src/`.

**Reproduced** means I exercised the relevant implementation in isolation. **Traced** means the failure follows from the current code paths. Neither represents a browser playthrough.

### 1. Opening Marin's chest early permanently breaks the main story

**Reproduced · Critical**

`sim/quests/content/interactables.ts:28–32`  
`sim/quests/content/main.ts:83–93`  
`sim/quests/engine.ts:235–240,1064–1069,1179`

A player can beat Rustjaw during low tide and open the chest before ringing the required Sands bell. After following the quest and beating Rustjaw again, the objective becomes **Marin's sea chest 0/1**. The chest is already used and disabled.

Saving and loading preserves the failure.

**Smallest fix:** Give the chest objective `past: true`. Require the appropriate quest step before opening the chest in future runs. Retain retrospective credit to repair existing saves.

### 2. Feeding the forge early permanently breaks the Ember Heart quest

**Reproduced · Critical**

`sim/quests/content/interactables.ts:65–71`  
`sim/quests/content/main.ts:225–227`  
`sim/quests/engine.ts:235–240,1037–1069`

A previous Cindermaw kill makes the Heart available when the quest is active. The player can take it and feed the forge before the quest records its required kill.

After the rematch, the quest asks for the Heart. Both interactions are exhausted, the forge is lit and the inventory contains zero Hearts. This survives reload.

**Smallest fix:** Credit the previous Cindermaw kill, require step 3 for the forge and reconcile existing `forge_lit` saves to the completed forge step.

### 3. Recalling a parked diving bell can lose the boat

**Reproduced · High**

`game/traversal.ts:350–361,670–674`  
`game/systems.ts:669–681`  
`game/game.ts:254–262,414,444–452`

Leave the parked bell through another route, return to the surface and whistle for the Sandpiper. The summon moves it to the surface. The next traversal update forces it back to its old underground depth before the recovery check runs.

My isolated test returned a recalled boat at `y = 0` to `y = -180`, still held and parked.

**Smallest fix:** End the parked-bell state on successful recall. Alternatively, check for displacement before assigning the stored parking height.

### 4. A save can record the ending before the player sees it

**Traced · High**

`sim/quests/content/main.ts:268`  
`sim/quests/engine.ts:298–304`  
`ui/ending.ts:17–30,67–74`  
`game/phone.ts:28–29`

Old Hunger's death completes the quest, sets `ending_seen` and requests a save. The ending starts 3.6 seconds later and has a long cinematic before its card.

A player interrupted during that interval can return to a completed story without seeing the supper or end card. The ending listener depends on a live trigger.

**Smallest fix:** Persist an `ending_pending` state. Resume it on load and clear it when the player dismisses the card. Make reward delivery idempotent.

### 5. Touch players cannot voluntarily dismount Skimmer

**Traced · High**

`game/traversal.ts:290–294`  
`game/systems.ts:545–551`  
`ui/layout.ts:75`  
`ui/hud.ts:204,788–798`

The interaction action dismounts the manta. The ordinary prompt rejects `ride` mode, and the touch riding layout supplies no interaction button.

Players must find an automatic exit, such as beaching or descending through the floor.

**Smallest fix:** Return a `Dismount Skimmer` prompt while mounted, using the existing interaction action.

### 6. Mounted aiming gives phone players a gun without a trigger

**Traced · High**

`ui/layout.ts:72–89`  
`ui/hud.ts:814–824`  
`game/actions.ts:168–177`  
`game/aim.ts:169–181`

While sailing or riding, a player can enter aiming mode. The HUD prioritises the mounted stance, whose primary button remains Boost. Neither Fire nor Attack is seated.

Desktop also labels mounted Boost as LMB even though movement reads Shift.

**Smallest fix:** Give mounted aiming a Fire primary button and retain Holster and Dismount. Derive the desktop key label from the active action.

### 7. Selling quest materials sends the player to exhausted pickups

**Reproduced · High**

`ui/panels.ts:291–295`  
`sim/progress/index.ts:453–464`  
`sim/quests/engine.ts:234–235,746–749`  
`sim/quests/content/main.ts:40–45`

Once the boat quest is ready, removing the Sailcloth returns it to active and points the player back to the already-looted nest.

The player can eventually obtain another Sailcloth from a gull's 12% drop. The tracker gives no indication of that recovery route.

**Smallest fix:** Protect outstanding quest quantities from Sell and Sell All. When a guaranteed pickup is exhausted, direct existing affected saves to a renewable source.

### 8. Following the Maelstrom Chart immediately can waste a boss victory

**Traced · High**

`sim/quests/content/main.ts:182–211`  
`game/setpieces.ts:1113–1148`  
`sim/combat/spawner.ts:53,387–396`

Scuttle provides the Chart before the player hands in his quest. The Chart permits descent, but the next quest requires that hand-in and acceptance from Tully.

An adventurous player can descend and defeat Maw before the shard-paying objective is active. The later quest expects another victory.

**Smallest fix:** Apply retrospective kill credit to Maw and award the shard once when that step completes. Check the same ordering for the Pearl Warden.

### 9. Losing pointer lock can leave Attack held

**Reproduced · High**

`game/input.ts:109,135–137,191–192`  
`game/aim.ts:169–181`

Hold LMB, lose pointer lock, then release the mouse. The release is ignored because the canvas is no longer locked. My test showed Attack remained held.

Returning to combat can continue a held attack or fire a flintlock without another press.

**Smallest fix:** Release mouse-owned actions when pointer lock is lost and process their releases regardless of lock state.

### 10. The Gale-Rider quest points to the wrong place

**Traced · Medium-high**

`sim/quests/content/side.ts:165–168`  
`sim/quests/happenings.ts:206–219`  
`sim/quests/engine.ts:55,763–784`

The objective points to Stormwatch. The Rider actually spawns with a storm roughly 150 metres from the player in a random direction. Ordinary enemy tracking only replaces that marker within 45 metres.

Following the gold marker can take the player away from the actual target.

**Smallest fix:** Track the active storm or its Rider directly, independent of the ordinary proximity threshold. Stop requesting quest storms when the quest is ready for hand-in.

### 11. The first boarding objective can point to an empty dock

**Traced · Medium-high**

`sim/quests/content/main.ts:55–58`  
`ui/hud.ts:1009–1016`  
`game/systems.ts:603–607,669–681`

The lighthouse quest uses fixed camp-dock coordinates. The boat is already owned and can be recalled or moved before this objective completes.

The HUD can insist that the player board a boat that is somewhere else.

**Smallest fix:** Resolve the boarding marker from the live Sandpiper position, as the HUD already does for the moving Gull. Update the objective wording when it has moved.

### 12. Closing desktop chat fails to give the camera back

**Traced · Medium**

`ui/chat.ts:85–91,103–118`  
`game/life/life.ts:68–75`  
`ui/hud.ts:675–679`

Enter releases the mouse for chat. Closing or unfocusing chat never calls `takePointer()`. Chat also does not participate in the HUD's normal blocked-to-unblocked transition.

The player returns to a camera that will not turn until another click.

**Smallest fix:** Expose `takePointer()` through the chat host and call it when chat relinquishes focus, provided another panel does not own the pointer.

### 13. Race the Tide works at high tide and pays extra pearls

**Reproduced · Medium**

`sim/quests/content/interactables.ts:98–101`  
`sim/quests/content/side.ts:54–62`  
`sim/quests/engine.ts:576–593,1173–1179,1206`

I collected one oyster at low tide, let the attempt fail, then collected all three at maximum high tide. The quest became ready with **four pearls** in inventory.

The reset clears the used pickups and counters while leaving the earned pearls. The oysters remain available.

**Smallest fix:** Require the low-tide window for oyster use. Rearm the challenge only on the next low tide and pay its pearls upon successful completion.

### 14. Small landscape phones have overlapping boss and menu areas

**Calculated from layout · Medium**

`ui/layout.ts:96–100,211–218,269–283`  
`ui/hud.ts:153–158`  
`ui/hud.css:270–273`  
`ui/chat.ts:56–57`

At **568 × 320**, with zero safe-area insets, scale is 0.8.

- The centred boss frame occupies x = 152–416.
- Four 44-pixel menu targets begin at x = 387.
- The two regions overlap by approximately 29 pixels.

Safe-area insets can reduce the available space further.

**Smallest fix:** Cap boss width against the actual safe-area space between the minimap and menu. Add rectangle-intersection tests at narrow landscape sizes.

### 15. Hold-to-skip rejects negative touch pointer IDs

**Traced · Medium**

`game/shots/page.ts:15,27–29,46`  
`game/input.ts:79–80`

The normal touch controller explicitly accommodates negative pointer IDs. The cinematic skip controller uses `-1` for no finger and accepts only IDs greater than or equal to zero.

On devices issuing negative IDs, holding the skip button never advances its ring.

**Smallest fix:** Store `number | null` and test `finger !== null`, matching the main input implementation.

---

## 6. What I would fix before the next review

1. **Repair existing saves and close both main-story locks.** Add out-of-order quest tests for every unique pickup, consumable quest item and boss.
2. **Guarantee control return.** Resolve bell recall, mounted touch actions, pointer release and chat focus together.
3. **Make navigation authoritative.** Every tracked marker should identify an available, reachable object or explain how to obtain a replacement.
4. **Reframe the three weakest cinematics.** Prioritise `freed`, `rustjaw` and `drain`.
5. **Finish large surfaces and remove portrait stippling.** The character designs deserve cleaner presentation.

My strongest positive finding is that Driftwood already has a world worth exploring. My strongest negative finding is that exploring ahead of the prescribed story order can punish the player permanently. Fixing that would improve the game more than another round of general visual embellishment.