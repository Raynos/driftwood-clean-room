#!/usr/bin/env python3
"""Turns painted tile candidates into the texture array the game ships (lane T, plan Phase 4c).

    python3 tools/tex/bake.py check [names...]     # every candidate: seamless copy + 2x2 repeat board
    python3 tools/tex/bake.py pick sand=2 grass=1  # record the chosen candidate (tools/tex/chosen.json)
    python3 tools/tex/bake.py all                  # chosen -> tools/tex/tiles/<name>.webp, the array, the board

check: for each shots/texsrc/<name>.<k>.png (painted by tools/tex/gen.sh), evens out large light and dark
patches so the repeat is harder to spot, closes what mismatch is left across the wrap edges ('diff' spreads
the edge step into a band each side; 'blend' cross-fades the image over itself shifted half a tile, for
stochastic surfaces that do not wrap), and writes shots/texcheck/<name>.<k>.jpg: the tile repeated 2x2 at
half size, so a seam or a repeating blotch shows. Pick by that board. A seam you can find there will be
found in the game.

all: writes each chosen tile, seamless, at 512 to tools/tex/tiles/<name>.webp (the source the array is
built from, kept in git), then the array: every tile in linear light divided by its own mean colour (so the
game's vertex colour sets the colour and the tile only the painted form), stored at half (0.5 = no change),
at 512 and 256, as raw RGBA for tools/tex/ktx.ts, which encodes public/tex/tiles-<S>.ktx2 (Basis ETC1S,
mipmapped), and docs/look/tiles/board.jpg: every tile 2x2 in its painted colour, labelled.
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(ROOT, "shots", "texsrc")
WORKD = os.path.join(ROOT, "shots", "texwork")
CHECK = os.path.join(ROOT, "shots", "texcheck")
PACK = os.path.join(ROOT, "shots", "texpack")
TILES = os.path.join(HERE, "tiles")
BOARD = os.path.join(ROOT, "docs", "look", "tiles")
CHOSEN = os.path.join(HERE, "chosen.json")
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
from prompts import TEX  # noqa: E402  (layer order)

WORK = 1024
SIZES = (512, 256)
# per tile: how edges are closed and how strongly large-scale brightness is flattened
SPEC = {
    "sand": dict(wrap="diff", even=0.8), "sandwet": dict(wrap="diff", even=0.8),
    "grass": dict(wrap="blend", even=0.8), "meadow": dict(wrap="blend", even=0.7), "path": dict(wrap="diff", even=0.8),
    "coral": dict(wrap="diff", even=0.6), "mushcap": dict(wrap="blend", even=0.8),
}
DEFAULT = dict(wrap="diff", even=0.6)
# laid-out surfaces (boards, stones, rows): a half-tile cross-fade would cut a board or a stone in two, so
# these are only ever closed by spreading the edge step
STRUCT = {"planks", "paving", "deepstone", "shingles", "thatch", "rope", "sailcloth", "cliff", "bark"}


def blur_wrap(a, sigma):
    """Gaussian blur with wrap-around edges, in the frequency domain."""
    h, w = a.shape[:2]
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx * fx + fy * fy))
    if a.ndim == 2:
        return np.real(np.fft.ifft2(np.fft.fft2(a) * g))
    return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[..., c]) * g)) for c in range(a.shape[2])], axis=-1)


def even_out(img, k):
    """Divide out brightness and colour drift larger than about a third of the tile."""
    if k <= 0:
        return img
    low = blur_wrap(img, img.shape[0] / 5.0)
    mean = img.reshape(-1, 3).mean(axis=0)
    return np.clip(img * (mean[None, None, :] / np.maximum(low, 1e-3)) ** k, 0, 1)


def close_diff(img, band):
    """Spread the step across each wrap edge into a band on both sides of it."""
    out = img.copy()
    for axis in (0, 1):
        a = np.moveaxis(out, axis, 0)
        d = (a[0] - a[-1]) - 0.5 * ((a[1] - a[0]) + (a[-1] - a[-2]))
        # only the smooth part of the mismatch: sharp detail that differs is left alone
        d = blur_wrap(d[None, ...].repeat(2, axis=0), 3.0)[0]
        t = (1 - np.arange(band) / band) ** 2
        for i in range(band):
            a[i] -= 0.5 * d * t[i]
            a[-1 - i] += 0.5 * d * t[i]
    return np.clip(out, 0, 1)


def close_blend(img, rng):
    """Cross-fade the image with itself shifted by half a tile, through a noisy mask."""
    h, w = img.shape[:2]
    shifted = np.roll(img, (h // 2, w // 2), axis=(0, 1))
    y = np.abs(np.arange(h) / h - 0.5)[:, None] * 2
    x = np.abs(np.arange(w) / w - 0.5)[None, :] * 2
    edge = np.maximum(x, y)
    noise = blur_wrap(rng.random((h, w)), 6.0)
    noise = (noise - noise.min()) / (noise.max() - noise.min())
    m = np.clip((edge - 0.62 + (noise - 0.5) * 0.35) / 0.2, 0, 1)
    m = (m * m * (3 - 2 * m))[..., None]
    return img * (1 - m) + shifted * m


def period_crop(img):
    """For a laid-out surface: the window, at least three quarters of the painting each way, whose far edge
    repeats its near edge best (a whole number of rows of shingles or boards), so the wrap falls on a joint."""
    h, w = img.shape[:2]
    small = img[::2, ::2]
    out = []
    for axis in (0, 1):
        a = np.moveaxis(small, axis, 0)
        n = a.shape[0]
        best = (1e9, 0, n)
        for L in range(int(n * 0.75), n):
            d = np.abs(a[: n - L] - a[L:]).mean(axis=tuple(range(1, a.ndim)))
            i = int(np.argmin(d))
            if d[i] < best[0]:
                best = (float(d[i]), i, L)
        out.append((best[1] * 2, best[2] * 2))
    (y0, hh), (x0, ww) = out
    crop = img[y0:y0 + hh, x0:x0 + ww]
    im = Image.fromarray((np.clip(crop, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((w, h), Image.LANCZOS)
    return np.asarray(im).astype(np.float64) / 255.0


def seam_error(img):
    """Mean colour step across the wrap edges relative to the mean step between neighbours (1 = invisible)."""
    ex = np.abs(img[:, 0] - img[:, -1]).mean() + np.abs(img[0] - img[-1]).mean()
    ix = np.abs(np.diff(img, axis=1)).mean() + np.abs(np.diff(img, axis=0)).mean()
    return float(ex / max(ix, 1e-6))


def seamless(name, src):
    spec = {**DEFAULT, **SPEC.get(name, {})}
    im = Image.open(src).convert("RGB")
    s = min(im.size)
    l, t = (im.size[0] - s) // 2, (im.size[1] - s) // 2
    im = im.crop((l, t, l + s, t + s)).resize((WORK, WORK), Image.LANCZOS)
    a = np.asarray(im).astype(np.float64) / 255.0
    before = seam_error(a)
    if name in STRUCT and before > 1.3:
        a = period_crop(a)
    a = even_out(a, spec["even"])
    if spec["wrap"] == "blend" or (before > 1.6 and name not in STRUCT):
        a = close_blend(a, np.random.default_rng(7))
    if seam_error(a) > 1.15:
        a = close_diff(a, 48)
    return a, before, seam_error(a)


def board2(a, size):
    small = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    sheet = Image.new("RGB", (size * 2, size * 2))
    for j in range(2):
        for i in range(2):
            sheet.paste(small, (i * size, j * size))
    return sheet


def check(names):
    os.makedirs(CHECK, exist_ok=True)
    os.makedirs(WORKD, exist_ok=True)
    for f in sorted(os.listdir(SRC)):
        if not f.endswith(".png"):
            continue
        name, k = f[:-4].rsplit(".", 1)
        if names and name not in names:
            continue
        a, b0, b1 = seamless(name, os.path.join(SRC, f))
        Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(os.path.join(WORKD, f"{name}.{k}.png"))
        board2(a, 384).save(os.path.join(CHECK, f"{name}.{k}.jpg"), quality=88)
        print(f"{name}.{k}: seam {b0:.2f} -> {b1:.2f}")


def srgb_to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def bake_all():
    chosen = json.load(open(CHOSEN))
    os.makedirs(TILES, exist_ok=True)
    os.makedirs(PACK, exist_ok=True)
    os.makedirs(BOARD, exist_ok=True)
    layers = {S: [] for S in SIZES}
    cell = 256
    cols = 6
    rows = (len(TEX) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 22)), (24, 24, 30))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 16)
    except OSError:
        font = ImageFont.load_default()
    for i, name in enumerate(TEX):
        if name not in chosen:
            raise SystemExit(f"no chosen candidate for {name}: bake.py pick {name}=<k>")
        a, b0, b1 = seamless(name, os.path.join(SRC, f"{name}.{chosen[name]}.png"))
        im = Image.fromarray((a * 255 + 0.5).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
        im.save(os.path.join(TILES, name + ".webp"), "WEBP", quality=90, method=6)
        for S in SIZES:
            t = np.asarray(im.resize((S, S), Image.LANCZOS)).astype(np.float64) / 255.0
            lin = srgb_to_lin(t)
            rel = lin / np.maximum(lin.reshape(-1, 3).mean(axis=0), 1e-4)[None, None, :]
            rgba = np.concatenate([np.clip(rel * 0.5, 0, 1), np.ones((S, S, 1))], axis=-1)
            layers[S].append((rgba * 255 + 0.5).astype(np.uint8))
        x, y = (i % cols) * cell, (i // cols) * (cell + 22)
        sheet.paste(board2(np.asarray(im).astype(np.float64) / 255.0, cell // 2), (x, y + 22))
        draw.text((x + 6, y + 3), f"{i} {name}", fill=(235, 235, 240), font=font)
        print(f"{name} <- {name}.{chosen[name]}: seam {b0:.2f} -> {b1:.2f}")
    for S in SIZES:
        np.stack(layers[S]).tofile(os.path.join(PACK, f"tiles-{S}.rgba"))
    sheet.save(os.path.join(BOARD, "board.jpg"), quality=86)
    print(f"board: {os.path.relpath(os.path.join(BOARD, 'board.jpg'), ROOT)}")
    subprocess.run(["npx", "tsx", os.path.join(HERE, "ktx.ts")], cwd=ROOT, check=True)


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        sys.exit(1)
    if args[0] == "check":
        check(set(args[1:]))
    elif args[0] == "pick":
        chosen = json.load(open(CHOSEN)) if os.path.exists(CHOSEN) else {}
        for a in args[1:]:
            n, k = a.split("=")
            chosen[n] = k
        json.dump(dict(sorted(chosen.items())), open(CHOSEN, "w"), indent=1)
        print(json.dumps(chosen))
    elif args[0] == "all":
        bake_all()
    else:
        print(__doc__)
        sys.exit(1)
