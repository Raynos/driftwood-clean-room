#!/usr/bin/env python3
"""A top-down map of the land, from tools/land/dump.ts.

  npx tsx tools/land/dump.ts DIR && python3 tools/land/map.py DIR/land.json out.png [--box x0,z0,x1,z1] [--scale 6]
                                     [--deep] [--plain] [--was OLD/land.json]

North is up. Bands: deep water, shelf, bared at low tide (pale), beach, then green to rock by height; a contour
every 2 m. --was outlines the old shore (dry at high tide) in red. --plain leaves the working marks out.
"""
import argparse, json
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--box', default='-250,-250,250,250'); ap.add_argument('--scale', type=float, default=3)
ap.add_argument('--deep', action='store_true'); ap.add_argument('--plain', action='store_true'); ap.add_argument('--was')
A = ap.parse_args()
D = json.load(open(A.src)); N, O = D['n'], D['o']
x0, z0, x1, z1 = map(float, A.box.split(',')); S = A.scale
W, H = int((x1 - x0) * S), int((z1 - z0) * S)
grid = D['low'] if A.deep else D['up']

def sample(g, x, z):
    fx, fz = min(max(x - O, 0), N - 1.001), min(max(z - O, 0), N - 1.001)
    i, j = int(fx), int(fz); u, v = fx - i, fz - j; k = j * N + i
    return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + N] * (1 - u) + g[k + N + 1] * u) * v

def mix(a, b, t): t = max(0, min(1, t)); return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

def colour(h):
    if A.deep: return mix((40, 40, 84), (226, 206, 170), (h + 250) / 110) if h < -80 else (214, 110, 70)
    if h < -30: return (18, 66, 122)
    if h < -3.5: return mix((74, 178, 196), (22, 84, 142), (-h - 3.5) / 22)
    if h < 1: return mix((150, 206, 196), (222, 226, 190), (h + 3.5) / 4.5)
    if h < 2.6: return (240, 222, 164)
    return mix(mix((126, 184, 84), (74, 134, 66), h / 18), (168, 146, 128), (h - 18) / 40)

im = Image.new('RGB', (W, H)); px = im.load()
rows = [[sample(grid, x0 + (i + .5) / S, z0 + (j + .5) / S) for i in range(W)] for j in range(H)]
for j in range(H):
    for i in range(W):
        h = rows[j][i]; c = colour(h)
        a = rows[j][max(i - 1, 0)]; b = rows[max(j - 1, 0)][i]
        lit = max(-.34, min(.34, ((h - a) + (h - b)) * S * .16)) if (h > -6 or A.deep) else 0
        c = tuple(v * (1 + lit) for v in c)
        if h > -3.5 or A.deep:
            q = 4 if A.deep else 2
            if int(h // q) != int(a // q) or int(h // q) != int(b // q): c = tuple(v * .84 for v in c)
        px[i, j] = tuple(int(max(0, min(255, v))) for v in c)
d = ImageDraw.Draw(im, 'RGBA')
def P(x, z): return ((x - x0) * S, (z - z0) * S)
def font(n): 
    try: return ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', n)
    except OSError: return ImageFont.load_default()
if A.was:
    B = json.load(open(A.was)); g = B['low'] if A.deep else B['up']
    for j in range(1, H):
        for i in range(1, W):
            a = sample(g, x0 + (i + .5) / S, z0 + (j + .5) / S) > 1
            if a != (sample(g, x0 + (i - .5) / S, z0 + (j + .5) / S) > 1) or a != (sample(g, x0 + (i + .5) / S, z0 + (j - .5) / S) > 1): d.rectangle([i - 1, j - 1, i, j], fill=(214, 40, 60, 255))
if not A.plain:
    f = font(max(9, int(S * 1.6)))
    step = 10 if S >= 4 else 50
    for v in range(int(-280 // step * step), 281, step):
        a = 90 if v % 50 == 0 else 38
        d.line([P(v, z0), P(v, z1)], fill=(0, 0, 0, a)); d.line([P(x0, v), P(x1, v)], fill=(0, 0, 0, a))
        d.text((P(v, z0)[0] + 2, 1), str(v), fill=(255, 255, 255, 255), font=f, stroke_width=2, stroke_fill=(0, 0, 0, 200)); d.text((1, P(x0, v)[1] + 1), str(v), fill=(255, 255, 255, 255), font=f, stroke_width=2, stroke_fill=(0, 0, 0, 200))
    KIND = [('solid', (60, 40, 30, 150), 0, 0.5), ('scatter', (20, 70, 30, 150), 0, 0.5), ('slot', (230, 30, 30, 255), 0, .7), ('lair', (230, 30, 30, 255), 1, 1.2), ('thing', (255, 230, 0, 255), 1, .9), ('folk', (255, 0, 220, 255), 1, .9), ('quest', (255, 255, 255, 255), 1, .9), ('stop', (0, 0, 0, 255), 1, .8), ('happening', (0, 230, 255, 255), 1, .8), ('lift', (120, 0, 255, 255), 1, .8), ('zip', (120, 0, 255, 255), 1, .8), ('respawn', (255, 140, 0, 255), 1, 1.2)]
    for pre, col, label, r in KIND:
        for k, x, y, z in D['things']:
            if not k.startswith(pre) or (y < -80) != A.deep or k.startswith('deep-') != A.deep and k.startswith('deep-'): continue
            if not (x0 < x < x1 and z0 < z < z1): continue
            a, b = P(x, z); q = r * S / 2 + .5
            d.ellipse([a - q, b - q, a + q, b + q], fill=col)
            if label and S >= 5: d.text((a + q, b - q), k.split(':', 1)[1], fill=col, font=font(max(9, int(S * 1.15))), stroke_width=1, stroke_fill=(0, 0, 0, 190))
    for t in D['trails']:
        d.line([P(p[0], p[1]) for p in t['pts']], fill=(255, 120, 0, 230), width=max(2, int(S * .5)))
else:
    f = font(max(13, int(S * 4.6)))
    for i in D['isles']:
        if x0 < i['x'] < x1 and z0 < i['z'] < z1: d.text(P(i['x'], i['z'] - i['r'] - 7), i['name'], fill=(255, 255, 255, 255), font=f, anchor='mm', stroke_width=3, stroke_fill=(16, 40, 80, 230))
im.save(A.out); print(A.out, im.size)
