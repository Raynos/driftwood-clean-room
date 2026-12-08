#!/usr/bin/env python3
"""Writes the image-generation prompt for every painted surface tile (lane T, plan Phase 4c).

    python3 tools/tex/prompts.py            # (re)write public/tex/prompts/*.txt

One prompt per tile, kept beside the shipped array so any tile can be repainted: tools/tex/gen.sh <name>
paints candidates with the codex image tool (gpt-6.2-astra through tools/look/codex.sh), tools/tex/bake.py
makes the chosen one seamless and packs every tile into one texture array under public/tex/. The game
tints every tile by the surface's own vertex colour (bake.py divides out the tile's mean colour), so
palettes hold: the prompts ask for natural colours and care only about the painted form inside the tile.
Ported from showcase-zone-clean-room's tools/tex, restyled for the declared look (docs/LOOK.md: anime cel
under wild skies).
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), "public", "tex", "prompts")

STYLE = """Style: a hand-painted anime cel game texture, as in the 3D Zelda and Fire Emblem games and a Ghibli background painting: clean simple shapes with crisp edges, each raised form carrying a thin painted light edge along its rim and a soft flat shade in its creases, soft gentle colour gradients inside each shape, two or three values per material, bright and saturated but natural colour with small hue shifts. No photographic detail, no photo noise, no grit, no realism, no fine speckle.

View: perfectly flat and straight on (orthographic), evenly lit from straight in front, with no light direction baked in, no cast shadows, no perspective, no vignette, no border or frame, no text, no logo, no watermark. The surface fills the whole image edge to edge."""

TILE = """It must tile seamlessly in both directions: whatever touches the left edge continues exactly on the right edge, and whatever touches the top edge continues exactly on the bottom edge. Keep brightness and colour even across the whole image, with no large light or dark patches and no single eye-catching feature, so the repeat is not obvious when it is laid side by side many times."""

END = """After saving, reply with one line stating the file path and its size in pixels. If you have no image generation tool available, say so plainly and do not draw the image with code."""

# name: subject. The order here is the layer order in the array (src/render/tiles.ts TILE mirrors it).
TEX = {
    "sand": "Warm golden beach sand seen from directly above: soft wind ripples drawn as long gentle curved bands, each ripple a pale lit crest line and a soft warm shade in its trough, a few tiny pebbles and pale shell flecks scattered sparsely. Pale warm tan.",
    "sandwet": "Wet beach sand at the water's edge seen from directly above: smooth, darker and a little glossy, with faint flat swash lines curving across it, a few small pale shell flecks and tiny bubble holes. Warm mid tan, slightly darker than dry sand.",
    "grass": "A lawn of short lush turf seen from directly above: painted as many small overlapping grass tufts, each tuft a clump of pointed blade strokes with a bright yellow-green lit tip and a darker blue-green base, all leaning slightly the same way, with soft shade between the tufts. Even fresh green.",
    "meadow": "A flowering meadow seen from directly above: short green turf painted as small pointed-blade tufts, with scattered tiny five-petal flowers in white, pale yellow and a few pink, each flower a clean small shape with a bright centre, spread evenly and sparsely across the whole image. Fresh green.",
    "path": "A packed dirt footpath seen from directly above: warm brown earth with soft worn hollows and gentle ruts, scattered small rounded pebbles with a lit top edge, a few tiny cracks, and a little loose sand. Warm mid brown, even.",
    "rock": "Weathered stone seen straight on: big chunky angular faces cut as flat chisel planes, like a stylised rock painted by hand, each plane a slightly different value, with sharp painted light edges where planes meet, a few horizontal strata lines and fine cracks. Warm grey-tan stone.",
    "cliff": "A sedimentary cliff face seen straight on: horizontal rock strata of varied thickness stacked from top to bottom, each layer a chunky ledge with a thin painted light top edge and a flat shaded underside, broken by a few vertical cracks into blocky chisel-cut planes. Warm tan and terracotta stone, even.",
    "planks": "Wooden deck boards seen from directly above: five horizontal planks running the full width of the image, each a slightly different honey-brown tone, with long flowing painted grain lines, a few knots, a dark gap between boards, a painted light edge on each board's upper rim, and small iron nail heads in pairs at the board ends. Board ends staggered from row to row with visible end grain.",
    "thatch": "A thatched roof seen straight on: rows of bundled straw reeds hanging downward in overlapping layers, each layer a ragged lit fringe of golden straw ending in a soft shade line above the next layer, individual reed strokes running vertically. Warm golden straw.",
    "shingles": "Roof shingles seen straight on: six horizontal rows of overlapping rounded-bottom clay shingles, about six per row, each row staggered by half a shingle, each shingle a clean shape with a painted light lower rim and a soft shade under it where it overlaps the row below. One even mid tone with slight variation shingle to shingle.",
    "paving": "Town plaza paving seen from directly above: large worn rectangular and squarish flagstones in a staggered pattern, about four rows of three or four stones, each stone slightly domed with a soft painted light bevel on its rim, gentle tone differences stone to stone in warm beige and light grey, narrow dark joints with a few tiny tufts of moss.",
    "mushcap": "The smooth skin of a giant fantasy mushroom cap seen straight on: soft glossy surface with gentle round spots of a paler tone scattered evenly, faint radial streak lines and a few tiny bumps. One even mid tone, smooth and clean.",
    "bark": "Tree bark seen straight on: deep vertical ridges and furrows running top to bottom, long chunky plates of bark with a thin painted light edge on each ridge and a flat dark shade in each furrow, a few small knots. Warm grey-brown.",
    "sailcloth": "Heavy canvas sailcloth seen straight on: a visible coarse plain weave, pale off-white, crossed by stitched seams every quarter of the image in both directions, with soft gentle sag shading between seams. Even, pale.",
    "rope": "Ship's rope seen straight on: many thick twisted three-strand ropes lying side by side horizontally across the whole image, each strand a clean twisted shape with a painted light edge on top and a shade line between strands. Warm hemp tan.",
    "deepstone": "Ancient carved stone blocks of a sunken temple floor seen from directly above: big squarish dressed blocks in a staggered pattern, each with softly worn bevels and a painted light rim, faint carved spiral and wave glyph lines on a few blocks, cracks, and a little soft moss in some joints. Cool grey-violet stone, even.",
    "coral": "A living coral reef surface seen from directly above: packed rounded brain-coral lobes and small branching coral knobs, each lobe a clean rounded shape with a painted light rim and soft shade between lobes, fine winding groove lines on the brain coral. Even warm coral pink.",
}

W = 1024


def prompt(name: str) -> str:
    return "\n\n".join([
        f"Use your image generation tool to paint a square {W}x{W} seamless texture tile for a video game and save it as {name}.png in the current directory.",
        "Subject: " + TEX[name],
        STYLE,
        TILE,
        END,
    ]) + "\n"


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for n in TEX:
        with open(os.path.join(OUT, n + ".txt"), "w") as f:
            f.write(prompt(n))
    print(f"wrote {len(TEX)} prompts to {OUT}")
