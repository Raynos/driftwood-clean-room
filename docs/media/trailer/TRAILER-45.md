# Trailer, 45 s: storyboard

44.6 s, landscape, 1080p at 60 fps, for a feed that plays without sound: every
line is on the screen as it is said, with the speaker's name when it is not
Kit. The 30 s one tells the story quietly; this one is the action cut. **A boy
in a very small boat, and everything that is in his way.**

**Sound:** a track written for it (150.5 beats a minute, no singing), the
game's own recorded lines, and effects laid to the frame. Every cut is on the
beat. It hushes twice, under the sea and at "Go home, Kit", and holds its
breath before the last blow. -14 LUFS, true peak -1.5 dB.

| Time      | Picture                           | Words                     |
|-----------|-----------------------------------|---------------------------|
| 0.0-4.8   | The storm, a waterspout,          | "Is that all you've       |
|           | lightning by the mast             | got?!"                    |
| 4.8-8.0   | Blue sea, the lens climbs until   | Nana: "What are you doing |
|           | he is a speck on it               | out here, child?"         |
| 8.0-10.2  | Kit at the tiller                 | "She's a year late for    |
|           |                                   | supper."                  |
| 10.2-13.6 | The sea drains off a wreck        | "The whole sea just…      |
|           |                                   | left."                    |
| 13.6-16.3 | Skimmer, below and then above     | "WOOOAAAH!"               |
| 16.3-19.7 | Captain Scuttle, and what he is   | "They've sent a boy in a  |
|           | laughing at                       | BATHTUB! FIRE!"           |
| 19.7-22.3 | Her guns, the near miss, the      | none                      |
|           | anchor comes down                 |                           |
| 22.3-25.5 | Down the falls to the town under  | "There's a sky down here, |
|           | the sea                           | and it's the sea."        |
| 25.5-27.9 | A ring of crabs; Cindermaw        | "This is fine!"           |
|           | gets up                           |                           |
| 27.9-30.3 | Over the rim of the Maelstrom     | "This is a normal amount  |
|           |                                   | of water!"                |
| 30.3-33.5 | Marin on the Throne; his face     | Marin: "Go home, Kit."    |
|           |                                   | "You first."              |
| 33.5-37.1 | Pirates in the caldera, the Dread | none                      |
|           | Admiral, Stormcall                |                           |
| 37.1-39.9 | He runs at Old Hunger, and the    | Marin: "Hit it, Kit!"     |
|           | wave lifts it off the floor       |                           |
| 39.9-44.6 | The lighthouse, the name, where   | Marin: "…You're late."    |
|           | to play it                        |                           |

**Spoilers.** It shows Marin on the Throne of Tides, and Old Hunger, which the
30 s trailer keeps back.

**What is staged.** Places, bodies, weapons and lines are the game's. The fights
are set up for the lens: foes stand on marks and the hero cannot be hurt, and
the bosses' falls backward (Old Hunger, the Admiral) are drawn for the shot, as
are Scuttle's gestures. The Gull's shot is aimed to fall short of the boat.

**Making it again.** The shots are the `x-` ones in
`tools/media/trailer/shots45.js`, the card is `isle` in `adapter.js`, and the
edit, the captions and the mix are `tools/media/trailer/cut45.py` (its head
says how to run it). Shots record at 60 fps with `trailer/shoot.mjs l <shots>`;
the card is 300 frames (`CARD_FRAMES=300`) and shows the address in
`CARD_URL`, which the room does not keep. The track is
`tools/media/trailer/driftwood-45.mp3`.

**Made with:** music, MiniMax Music; voices, Fish Audio; effects,
MOSS-SoundEffect and Stable Audio (Stability AI), with booms, thunder and
rushes of air synthesised in `cut45.py`.
