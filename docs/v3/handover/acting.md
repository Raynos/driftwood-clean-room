# Handover: the acting lane

People in the scenes and in talk: `src/game/shots`, `src/render/chars`.
12-22, stopped at the freeze.

## Tools

- `tools/slot.sh node tools/acting/film.mjs [ids]`: a scene in the running
  game, desktop and phone upright, as a sheet of frames in `tmp/acting`.
- `tools/acting/talk.mjs`: a talk with a named person, before, during, after,
  and how far each of the two moved.
- `tools/acting/levels.mjs`: the loudness of every line, and
  `public/voice/levels.json`, which the game plays them by.
- `tools/blender/chars/clips_hero.py`: Kit's clips, the new ones among them.

**A trap.** The films run on a fast clock, on which a 12 s wait for a file
passes in about 2 s. On a busy Mac that brought out V2's Kit and the plain
wreck in many of my films. `film.mjs` now loads by the real clock, and writes
"(V2 KIT)" on any frame that has him. Other tools on
`tools/polish/lib/chrome.mjs` still load on the fast one.

## Scenes

All filmed in both forms unless it says otherwise.

| Scene | Fixed | Still open |
|-------|-------|------------|
| sail_in | | |
| launch | lens on Kit at the tiller | |
| sea_leaves | his face, then all of the wreck | bow just cut on a phone |
| the_beam | the lamp stands still for the line | |
| freed | Skimmer in profile; Kit crouched | a far shore, not bare sea |
| another_sky | Kit gasps; no trunk in the way | |
| somebody | he beats on the wall of water | |
| broadside | | |
| the_crown | both faces seen as he takes it | |
| hunger_comes | by the fight lane: beside the chair | |
| supper | hug, bowl, faces, no marks | |
| Rustjaw | | |
| Scuttle | | on a phone a rail hides much of him |
| Maw | | |
| Cindermaw | | two frames only; smoke on him in one |
| Pearl Warden | | |

- The hug opens the supper, until 4.4 s. It reads well.
- Quest marks: a mark that changed kind in a scene was drawn anew, and shown.
  The new one now stays hidden like the old. The reviewer's exact moment was
  not played again.
- People no longer dissolve near the lens in scenes and talk, unless they
  stand in front of a face.

## Talk

Thirteen people, both forms: Nana, Pip, Fitch, Marin; Odessa, Tully, Barnaby,
Margo; Wren, Teo; Lumen, Mote, Dim. Kit answers with his face and hands, the
two look at each other, mouths move with the voice, and nobody moved more than
3.5 cm on the way in or out.

- Dim stands half hidden in deep grass.
- Marin gets up quickly when spoken to on her log.

## Sound, measured on the files

- 505 lines, middle at -17.0 LUFS. They ran from -22.4 to -13.5 and now play
  from -18.7 to -16.1. The worst step inside one exchange went from 6.7 dB to
  2.0 dB.
- The music drops 7.5 dB under a voice, and its echo now drops with it.
- A test holds every scene line to at least the length of its recording.
- Not measured: voice against music in the running game.

## Kit

- The scarf in the water: sampled in the swim and the dive, at most 0.6 % of
  it is inside him, 1.4 cm deep. A change made for it measured no better, and
  was taken out again.
- His hands still ignore the height of a ledge. An idea: read the ledge with
  `groundAt` on the first hauling frame, and shift the hips to meet it.

## For other lanes

- screen: `src/game/life/life.ts` got one line, so that other players on foot
  are solid (`solidSailors` in `src/game/folk.ts`).
- smooth: `fetchPacked.ts` counts its waits only while the page is free. A test
  shows an answer taken for lost while the page was busy; whether a player ever
  met it is not known.
- near: a second after leaving Teo on a phone, one frame was all sand.
- fight: Old Hunger's entrance is yours (`33f6a653`). I had also moved Kit off
  the dais in `hunger.ts`; the two together put the beast off a phone's edge,
  so mine is out again. With yours alone, on a phone, about half his face is
  past the left edge two seconds into play.
