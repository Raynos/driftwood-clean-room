# Measuring polish

    node tools/polish/run.mjs                       the working tree, every quick part
    node tools/polish/run.mjs --ref b91469c         a commit
    node tools/polish/run.mjs --parts people,hits   some parts
    node tools/polish/run.mjs --long                with the bosses and a full story
    node tools/polish/run.mjs --list                what the parts are

One command builds the tree, serves it, opens one headless muted browser and
works through the parts with several pages at once (`--pages`, 3). It queues
itself through `tools/slot.sh`: one run is one slot. The report is printed and
left in `tmp/polish/out/<tree>/` with pictures, beside V2's numbers
(`baseline/v2-b91469c.json`). It exits 0 when every mark is met, 1 when one is
missed and 2 when a part could not finish. A mark that could not be measured
says so and never counts as met.

| Part    | What it does                                      | Time*   |
| ------- | ------------------------------------------------- | ------- |
| people  | talks to everyone in 11 states of the world       | 1 min   |
| routes  | walks to every quest step by its own tracker      | 3 min   |
| boat    | sails at 132 stretches of coast                   | 2 min   |
| hits    | lands and takes blows, frame by frame             | 3 min   |
| screen  | opens every screen at four sizes                  | 1 min   |
| play    | the story bot plays 16 minutes from eight points  | 6 min   |
| views   | ten random spots a place, four ways round         | 5 min   |
| bosses  | each story boss against a fair player (`--long`)  | 20 min+ |
| finish  | a fresh save to the ending card (`--long`)        | hours   |

\* On an idle Mac. With the other lanes working, two to four times that.

## How far to trust it

- The game runs on its own clock, 60 steps a second, as fast as the machine
  allows. The numbers do not depend on how busy the Mac is. Frame rate is not
  measured here at all.
- `play` and `bosses` steer with the story bot of the tree under test. When
  the bot changes between two trees, a changed number may be the bot. Read
  camera and fairness numbers as rates over the minutes played.
- `views` finds bare ground by the colours of what is drawn. It cannot tell
  dull from beautiful: look at the sheets.
- `hits` measures that a blow freezes, pushes and moves the drawn body (the
  simulated part is given beside it), on consecutive frames. Whether it
  feels good is for a person with the strips.
- The marks for a shove (10 cm) and a flinch (8 cm) are this tool's own; the
  plan only says there must be one.
- `screen` checks boxes: overlaps, cut words, small targets, things in the
  clear middle. It cannot judge whether a screen reads well.

Add a part as `parts/<id>.mjs` with `id`, `title` and `run(C)` that returns
`rows`, `unmeasured` and `notes`. It is found by itself.

`tools/slot.sh node tools/polish/trace.mjs <quest> <step>` follows the tracker
through one step and prints what it said and where the hero was.
