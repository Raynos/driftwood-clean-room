# The sea, beside its targets (lane W)

Bible §11.9: each frame is our capture (left) beside its painted
target (right). `-d` is the desktop tier at 1440 x 900, `-p` the
phone tier at 402 x 874. The targets exist only for desktop, so the
phone capture stands beside the same target. Rounds are folders; a
round's frames are shot from that round's commit with
`tools/media/shoot.mjs --view d,p golden/<name>`.

Frames: sunset-sea, port-barnacle, driftwood-isle, the-whole-zone,
castaway-camp, the-maelstrom, storm-front.

## Round 1: the open sea, the shoals and the shore

Built (`src/render/seaSurface.ts`):

- Wavelets in three flat tones over the whole sea, sized to the lens:
  about 3 m at the bow, 10 to 20 m from a hilltop, long dashes at the
  horizon. No tile, so nothing repeats.
- Whitecaps on two wind trains, each a short stroke that is crisp
  ahead and breaks into lace behind; far off they shrink to ticks.
- The sun's image as ribbons on wavelets, and a road at a low sun.
- Clear shoals: the bed shows through, under a fine net of light that
  sits on the bed; a broad net takes over from far off.
- Shore foam measured in metres from the waterline: a crisp line,
  lace behind it, lines of wash running in.
- The deep colour is reached before a shelf's drop, so the drop no
  longer draws a straight outline in the water.

Not yet (rounds 2 and 3): the Maelstrom's breaking ridges and its
throat, the spouts and the rain's depth, wave faces near the bow.

## Shader cost on the phone tier

`tools/look/seabench.mjs`: the sea mesh alone, 12 draws into a
4096 x 4096 target, least of nine runs, in ms per draw. Measured on
the shared build machine (load average about 50), so only the ratio
means anything, and a third of it is noise.

| Lens           | Before, ms | Round 1, ms | Texture reads    |
|----------------|-----------:|------------:|------------------|
| Over a shoal   | 3.0 to 3.6 |  3.9 to 4.4 | 11 before, 9-10  |
| Open water     | 3.2 to 3.7 |  2.6 to 4.1 | 11 before, 6     |
| Low, at helm   | 1.5 to 2.0 |  1.7 to 1.9 | 11 before, 6     |

Open water costs what it did; a shoal costs about a fifth more. The
net, the foam's cells, the whitecap strokes and the Maelstrom's arms
run only on the pixels that can show them. One draw, as before; one
new 256 x 256 texture, drawn at boot. Both tiers run the same shader:
the phone needed no cheaper path at this cost.
