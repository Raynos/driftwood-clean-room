"""folk_paint.py: paints whoever wears the wardrobe (wardrobe.py) from a page of colours (V3, lane hero).

`dress(cv, spec)` looks at which charts a body has and paints each in the way that thing is made: a shirt has folds and a
placket, trousers have seams, straw is plaited, rope is laid. `spec` says the colours, and `more`, a function, adds what only
that person has. Shades and lights are worked out from the one colour given, warm in the light and violet in the dark.
"""
import numpy as np

from cast_paint import BARE, PAINT, button, fill, hair, leather, plain_band, skin
from hero_paint import band, folds, wear
from paint import curve, rgb, ss
from pirates_paint import body, dirt, leg_folds, pleats

GOLD3 = (0xB9801F, 0xE9B23C, 0xFFE9A4)


def hexa(c): c = np.clip(np.asarray(c) * 255 + 0.5, 0, 255).astype(int); return int(c[0]) << 16 | int(c[1]) << 8 | int(c[2])
def mix(a, b, k): return hexa(rgb(a) * (1 - k) + rgb(b) * k)
def dark(c, k=1.0): return hexa(rgb(c) * (1 - k * (1 - np.array([0.60, 0.52, 0.62]))))
def light(c, k=1.0): return mix(c, 0xFFF0DA, min(0.9, 0.34 * k))


SKIN = dict(pale=0xF6C6A0, fair=0xF0B485, tan=0xE2A06C, sun=0xD8925E, brown=0xB97A4E, deep=0x9A6240, dark=0x7A4A32)
def skins(s): return dict(skin=s, warm=mix(s, 0xD8503A, 0.30), deep=hexa(rgb(s) * np.array([0.80, 0.70, 0.68])), light=mix(s, 0xFFE8C8, 0.38))
def hairs(h): return dict(hroot=hexa(rgb(h) * np.array([0.60, 0.54, 0.58])), hdark=hexa(rgb(h) * 0.78), hlight=mix(h, 0xFFE2BC, 0.24), htip=mix(h, 0xFFD8A8, 0.14), hridge=mix(h, 0xFFEBD0, 0.38))


# ================================================================================================= how each thing is painted
def shirt(cv, col, s):
    """folds from the belt and out of the armpits, a placket, buttons; `bare`: past the armhole it is skin"""
    D, L, T, r = dark(col), light(col), light(col, 1.7), np.random.default_rng(s.get('seed', 11)); b = cv.on('shirt'); a, X, Y, k = body(b); st = []
    if s.get('stripe') is not None: q = ((b.y - 0.977) / s.get('pitch', 0.060)) % 1; b.lay(s['stripe'], 0.92 * k * ss(0.03, 0.06, q) * ss(0.47, 0.44, q))
    if s.get('stripe_v') is not None: o = b.u > 0.638; q = np.where(o, ((b.u - 0.64) % 0.18) / 0.17 * 9, X / s.get('pitch', 0.034)) % 1; b.lay(s['stripe_v'], 0.92 * ss(0.03, 0.07, q) * ss(0.50, 0.46, q))
    for i in range(14): x0 = (i / 14 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.045, 0.11); st.append(([(x0, 1.030), (x0 + r.uniform(-0.006, 0.006), 1.045 + h * 0.4), (x0 + r.uniform(-0.022, 0.022), 1.045 + h)], [0.0064, 0.0050, 0.0008]))
    for g in (1, -1): st += [([(g * 0.150, 1.262), (g * 0.110, 1.220), (g * 0.060, 1.200)], [0.007, 0.006, 0.001]), ([(g * 0.165, 1.200), (g * 0.125, 1.165), (g * 0.070, 1.150)], [0.007, 0.006, 0.001]), ([(g * 0.245, 1.262), (g * 0.290, 1.205), (g * 0.350, 1.165)], [0.007, 0.006, 0.001])]
    m = b.c.copy(); folds(b, X, Y, st, D, L, 0.70); b.c = m * (1 - k[:, None]) + b.c * k[:, None]; F, B = k * (b.z > 0), k * (b.z < -0.01)
    if s.get('placket', True):
        b.lay(D, 0.85 * F * band(b.x - 0.013, 0.0012) * ss(1.262, 1.256, Y)); b.lay(T, 0.7 * F * b.stitch(b.x - 0.0085, Y, 0.007) * ss(1.262, 1.254, Y)); yo = 1.318 - 0.10 * np.abs(b.x) ** 1.3; b.lay(D, 0.7 * B * band(Y - yo, 0.0014)); b.lay(T, 0.6 * B * b.stitch(Y - yo + 0.006, X, 0.007))
        for y0 in s.get('buttons', (1.225, 1.165, 1.105, 1.055)): button(b, F, b.x, Y, 0.0, y0, 0.0052, s.get('tones', GOLD3))
    if s.get('laces'):
        for i in range(4):
            y0 = 1.262 - i * 0.017
            for g in (1, -1): b.lay(s['laces'], F * b.stroke([(-g * 0.013, y0), (g * 0.013, y0 - 0.015)], [0.0018, 0.0018], b.x, Y, 0.7))
    if s.get('pocket'): pocket(b, F, b.x - 0.062, Y - 1.225, 0.025, 0.028, D, T, light(col, 0.5))
    if s.get('bare'):
        c = s['c']; o = 1 - k; b.lay(c['skin'], o); al = np.hypot(np.abs(b.x) - 0.132, b.y - 1.262); b.lay(c['light'], 0.45 * o * np.exp(-(((al - 0.075) / 0.040) ** 2 + ((b.n[:, 2] - 0.7) / 0.3) ** 2))); b.lay(c['deep'], 0.55 * o * ss(0.045, 0.028, al))
    else:
        o = (b.u > 0.638).astype(float); w = ((b.u - 0.64) % 0.18) / 0.17
        for i in range(7): u0, v0 = r.uniform(0, 1), r.uniform(0.25, 0.7); b.lay(D, 0.7 * o * b.stroke(curve((u0, 1.0), (u0 + r.uniform(-0.05, 0.05), (1 + v0) / 2), (u0 + r.uniform(-0.12, 0.12), v0)), [0.030, 0.026, 0.004], w, b.v, 0.9, 1.3))
    b.lay(L, 0.30 * k * wear(b, 30, 0.60, 0.68, 2)); b.done()


def pocket(b, k, x, y, w, h, D, T, col, flap=True):
    qx, qy = np.abs(x) - w, np.abs(y) - h; d = np.maximum(qx, qy); b.lay(col, 0.7 * k * (d < 0)); b.lay(D, 0.9 * k * band(d, 0.0013)); b.lay(T, 0.7 * k * (d < 0) * b.stitch(d + 0.0045, np.where(qx > qy, y, x), 0.0065))
    if flap: b.lay(D, 0.75 * k * (d < 0) * band(y - h * 0.42 + 0.10 * np.abs(x), 0.0013)); button(b, k, x, y, 0.0, h * 0.20, 0.0046)


def cuffs(cv, col, s):
    b = cv.on('cuff'); v = b.v; D, L = dark(col), light(col); b.lay(D, (0.25 if s.get('bare') else 0.75) * ss(0.30, 0.0, v)); b.lay(L, 0.6 * band(v - 0.46, 0.05)); b.lay(D, 0.75 * band(v - 0.66, 0.012) * (np.abs((b.u * 40) % 1 - 0.5) < 0.32)); b.lay(D, 0.5 * ss(0.44, 0.36, b.noise(26, 1, (1, 0.4, 1)))); b.done()


def collar(cv, col, s):
    b = cv.on('collar'); v = b.v; D = dark(col); b.lay(D, 0.7 * ss(0.30, 0.05, v)); b.lay(D, 0.5 * ss(0.84, 0.95, v)); b.lay(light(col, 1.6), 0.75 * band(v - 0.735, 0.010) * (np.abs((b.u * 70) % 1 - 0.5) < 0.32)); b.done()


def patch(b, F, x0, y0, col):
    ex, ey = np.abs(b.x - x0), np.abs(b.y - y0) * 0.95; e = np.maximum(ex, ey) - 0.025; b.lay(col, F * (e < 0)); b.lay(dark(col), 0.9 * F * band(e, 0.0014)); b.lay(light(col, 1.6), 0.9 * F * b.stitch(e + 0.004, np.where(ex > ey, b.y, b.x), 0.010, 0.0012))


def trousers(cv, col, s):
    D, L, T = dark(col), light(col), light(col, 1.5); b = cv.on('trousers'); ax, x, y, z = np.abs(b.x), b.x, b.y, b.z; F, B = (b.n[:, 2] > 0.05).astype(float), (b.n[:, 2] < -0.05).astype(float); lo = s.get('low', 0.37)
    if s.get('stripes_t') is not None: b.lay(s['stripes_t'], 0.85 * (np.abs(((b.u * 2) % 1 * 13) % 1 - 0.5) < 0.20))
    m = b.c.copy(); leg_folds(b, D, L, lo); b.c = m * 0.42 + b.c * 0.58; b.lay(D, 0.9 * band(x, 0.0012) * ss(0.79, 0.81, y)); t = np.clip((y - 0.905) / 0.065, 0, 1); px = 0.118 - 0.042 * t; b.lay(D, 0.9 * F * band(ax - px, 0.0014) * ss(0.902, 0.906, y)); b.lay(T, 0.6 * F * b.stitch(ax - px + 0.005, y, 0.0075) * ss(0.902, 0.906, y)); fly = 0.017 * np.sqrt(np.clip((y - 0.865) / 0.022, 0, 1)); b.lay(T, 0.6 * F * b.stitch(x - fly, y, 0.007) * ss(0.864, 0.868, y))
    pocket(b, B, ax - 0.062, y - 0.892, 0.032, 0.034, D, T, light(col, 0.3), False); b.lay(T, 0.45 * (ax > 0.1) * b.stitch(z - 0.006, y, 0.0085))
    if s.get('mud', True): dirt(cv, b, np.arctan2(ax - 0.095, z) * 0.085, y, lo - 0.02, lo + 0.13, mix(col, 0x9A7650, 0.6), 0.40)
    for q in s.get('patches', ()): patch(b, F, *q)
    b.lay(L, 0.30 * wear(b, 26, 0.58, 0.66, 1) * ss(0.62, 0.50, y)); b.done()


def hem(cv, col, s):
    b = cv.on('hem'); v = b.v; D = dark(col); b.lay(D, 0.7 * ss(0.28, 0.05, v)); b.lay(light(col), 0.6 * band(v - 0.42, 0.06)); b.lay(D, 0.7 * band(v - 0.70, 0.012) * (np.abs((b.u * 44) % 1 - 0.5) < 0.3)); b.lay(D, 0.45 * ss(0.44, 0.36, b.noise(18, 1, (1, 0.3, 1)))); b.done()


def shorts(cv, col, s):
    b = cv.on('shorts'); D, L = dark(col), light(col); ax, y = np.abs(b.x), b.y; F = (b.n[:, 2] > 0).astype(float)
    for q, w in (([(0.006, 0.800), (0.045, 0.765), (0.085, 0.745)], [0.008, 0.006, 0.001]), ([(0.130, 0.840), (0.120, 0.760), (0.100, 0.700)], [0.008, 0.007, 0.001]), ([(0.060, 0.600), (0.066, 0.660), (0.058, 0.720)], [0.008, 0.007, 0.001]), ([(0.130, 0.600), (0.126, 0.650), (0.112, 0.700)], [0.008, 0.007, 0.001])):
        b.lay(D, 0.75 * b.stroke(curve(*q), w, ax, y, 0.9)); b.lay(L, 0.45 * b.stroke(curve(*q) + np.array([0.010, 0.005]), np.asarray(w) * 0.7, ax, y, 0.9))
    b.lay(D, 0.9 * F * band(b.x, 0.0014) * ss(0.78, 0.80, y)); b.lay(light(col, 1.5), 0.5 * (ax > 0.1) * b.stitch(b.z - 0.004, y, 0.0085))
    for q in s.get('patches', ()): patch(b, F, *q)
    b.done()


def gown(cv, col, s, name='dress'):
    """long folds from the waist, wide ones up from the hem, a trimmed edge"""
    b = cv.on(name); an = np.arctan2(b.x, b.z); X, Y = an * 0.19, b.y; y1 = s.get('gown_y', 0.398); D, L, r = dark(col), light(col), np.random.default_rng(s.get('seed', 11) + 3)
    if s.get('print'): s['print'](b, X, Y, y1)
    pleats(b, X, Y, 0.980, (0.18, 0.42), 20, 1.19, D, L, r, 0.75)
    for i in range(14): x0 = (i / 14 - 0.5) * 1.19 + 0.03; h = r.uniform(0.14, 0.34); b.lay(D, 0.60 * b.stroke(curve((x0, y1), (x0 + 0.008, y1 + h * 0.5), (x0 + r.uniform(-0.02, 0.02), y1 + h)), [0.012, 0.008, 0.001], X, Y, 0.9))
    if s.get('trim') is not None: b.lay(s['trim'], band(Y - y1 - 0.050, 0.0060) * (b.v < 0.94)); b.lay(dark(s['trim']), 0.7 * band(Y - y1 - 0.0580, 0.0011))
    b.lay(D, 0.7 * band(Y - y1 - 0.012, 0.0012) * (np.abs((X * 90) % 1 - 0.5) < 0.32)); b.lay(dark(col, 1.35), ss(0.945, 0.965, b.v)); b.done()


def apron(cv, col, s):
    D, L = dark(col, 0.75), light(col); lea = s.get('apron_leather', False); T = 0xD9A25E if lea else dark(col, 0.9); q = curve
    b = cv.on('apron'); x, y = b.x, b.y; ed = np.minimum(b.u, 1 - b.u)
    for x0, h in ((-0.09, 0.30), (-0.05, 0.20), (0.02, 0.26), (0.065, 0.18), (0.10, 0.30)): b.lay(D, (0.4 if lea else 0.65) * b.stroke(q((x0, 0.965), (x0 * 1.06, 0.965 - h * 0.5), (x0 * 1.18, 0.965 - h)), [0.006, 0.006, 0.001], x, y, 0.9)); b.lay(L, 0.4 * b.stroke(q((x0 + 0.009, 0.965), (x0 * 1.06 + 0.009, 0.965 - h * 0.5), (x0 * 1.18 + 0.009, 0.965 - h)), [0.004, 0.005, 0.001], x, y, 0.9))
    b.lay(T, 0.85 * band(ed - 0.040, 0.004) * (np.abs((y * 105) % 1 - 0.5) < 0.31)); b.lay(T, 0.85 * band(b.v - 0.955, 0.004) * (np.abs((x * 105) % 1 - 0.5) < 0.31)); b.lay(D, 0.6 * ss(0.985, 1.0, b.v))
    if lea: b.lay(light(col, 0.9), 0.6 * wear(b, 24, 0.55, 0.62, 1)); b.lay(D, 0.5 * ss(0.44, 0.34, b.noise(16, 2)))
    b.done(); b = cv.on('bib'); own = (cv.chart[cv.part[b.m]] == 'bib').astype(float); e = np.minimum(b.u, 1 - b.u)
    b.lay(T, own * 0.85 * band(e - 0.05, 0.006) * (np.abs((b.y * 105) % 1 - 0.5) < 0.31)); b.lay(T, own * 0.85 * band(b.v - 0.93, 0.008) * (np.abs((b.x * 105) % 1 - 0.5) < 0.31)); b.lay(D, own * 0.4 * ss(0.45, 0.36, b.noise(18, 1))); b.done()
    c2 = s['ch']['tie']; b = cv.on('tie', chart=True); b.lay(dark(c2, 0.75), 0.6 * ss(0.45, 0.36, cv.noise(b.u * 9, b.v * 14, 1))); b.lay(light(c2), 0.4 * ss(0.3, 0.9, b.n[:, 1])); b.done()


def silk(cv, col, names):
    b = cv.on(*names); n = cv.noise(b.u * 6, b.v * 8 + b.u * 3, 1); b.lay(dark(col), 0.75 * ss(0.45, 0.36, n)); b.lay(light(col), 0.6 * ss(0.60, 0.70, n)); b.done()


def sash(cv, col, s):
    b = cv.on('sash', chart=True); n = cv.noise(b.u * 6, b.v * 8 + b.u * 3, 1); b.lay(dark(col), 0.75 * ss(0.45, 0.36, n)); b.lay(light(col), 0.6 * ss(0.60, 0.70, n)); b.done()
    for nm, v0, l in (('sashA', 0.10, 0.50), ('sashB', 0.62, 0.36)): b = cv.on(nm); w = (b.v - v0) / l; b.lay(dark(col), 0.8 * ss(0.10, 0.0, w)); b.lay(light(col, 1.6), 0.8 * band(w - 0.86, 0.018)); b.lay(dark(col), 0.7 * (w > 0.92) * (np.abs((b.u * 12) % 1 - 0.5) < 0.2)); b.done()


def silk_belt(cv, col):
    b = cv.on('belt'); q = b.u * 30
    for v0, k in ((0.24, 0.9), (0.46, -1.1), (0.68, 0.7)): d = b.v - v0 - 0.035 * np.sin(q * 0.42 * k + v0 * 9); b.lay(dark(col), 0.85 * band(d, 0.020)); b.lay(light(col), 0.7 * band(d + 0.055, 0.022))
    b.done()


def headcloth(cv, col, s):
    """cloth tied round a head: folds that run to the knot, an edge, sometimes a print"""
    D, L = dark(col, 1.05), light(col); b = cv.on('bandana', chart=True); a = np.abs(b.u - 0.5) * 2; n = cv.noise(a * 2.2 + 3, b.v * 8 + a * 2.6, 1) * 0.65 + cv.noise(a * 4 + 9, b.v * 17 + a * 5.0, 2) * 0.35
    if s.get('dots') is not None: q = np.hypot((b.u * 22 + (np.floor(b.v * 11) % 2) * 0.5) % 1 - 0.5, (b.v * 11) % 1 - 0.5); b.lay(s['dots'], ss(0.26, 0.20, q) * (b.v > 0.2))
    b.lay(D, 0.70 * ss(0.45, 0.37, n)); b.lay(L, 0.5 * ss(0.58, 0.67, n)); b.lay(D, 0.8 * band(b.v - 0.175, 0.010)); b.lay(L, 0.35 * band(b.v - 0.11, 0.030)); b.done()


def straw(cv, col, s):
    """plaits: rows of slanted stitches, light and dark by turns, round and round"""
    D, L = hexa(rgb(col) * np.array([0.68, 0.58, 0.50])), light(col, 1.2); b = cv.on('straw', chart=True); v, u = b.v, b.u; row = v * 26; f = row % 1; k = np.floor(row) % 2; sl = (u * 74 + np.where(k > 0, f, 1 - f) * 0.9) % 1; e, g = np.minimum(f, 1 - f), np.minimum(sl, 1 - sl)
    b.lay(D, 0.80 * ss(0.16, 0.04, e)); b.lay(D, 0.50 * ss(0.14, 0.05, g)); b.lay(L, 0.55 * ss(0.25, 0.42, g) * ss(0.2, 0.4, e)); b.lay(D, 0.45 * ss(0.56, 0.68, cv.noise(u * 26, v * 9, 1))); b.lay(D, 0.75 * ss(0.40, 0.30, v)); b.lay(D, 0.5 * band(v - 0.70, 0.02)); b.done()


def ribbon(cv, col, s):
    b = cv.on('ribbon', chart=True); n = cv.noise(b.u * 6, b.v * 12 + b.u * 3, 1); b.lay(dark(col), 0.75 * ss(0.45, 0.36, n)); b.lay(light(col), 0.55 * ss(0.60, 0.70, n)); b.done()


def rope(cv, col, s):
    D, L = hexa(rgb(col) * np.array([0.72, 0.62, 0.55])), light(col, 1.3); b = cv.on('rope', chart=True); q = (b.u * 26 + b.v * 1.0) % 1; b.lay(D, 0.9 * band(q - 0.5, 0.10)); b.lay(L, 0.65 * band(q - 0.05, 0.13)); b.lay(D, 0.4 * band(((b.u * 78 + b.v * 3) % 1) - 0.5, 0.16)); b.done()


def strap(cv, col, s):
    b = cv.on('strap', chart=True); v = b.v; b.lay(dark(col, 1.1), 0.8 * np.maximum(ss(0.16, 0.02, v), ss(0.84, 0.98, v))); b.lay(0xD9A25E, 0.7 * np.maximum(band(v - 0.26, 0.03), band(v - 0.74, 0.03)) * (np.abs((b.u * 90) % 1 - 0.5) < 0.3)); b.done()


def sack(cv, col, s):
    D = dark(col, 1.1); b = cv.on('sack', chart=True); n = b.noise(20, 1); b.lay(D, 0.55 * ss(0.44, 0.34, n)); b.lay(light(col), 0.45 * ss(0.58, 0.68, n)); w = np.where(b.v < 0.51, b.v / 0.5, (b.v - 0.52) / 0.48); b.lay(D, 0.8 * np.maximum(ss(0.16, 0.05, w), ss(0.90, 0.98, w))); b.lay(0xD9A25E, 0.8 * band(w - 0.24, 0.012) * (np.abs((b.u * 40) % 1 - 0.5) < 0.3)); b.done()


def brush(cv, col, s):
    """paint brushes: a handle, a ferrule, a tip with a colour on it"""
    b = cv.on('brush', chart=True); b.lay(0xC8CCD4, (b.v > 0.55) * 1.0); i = np.floor(b.u * 4).astype(int)
    for k, q in enumerate((0xD8463A, 0x3A9CA8, 0xF0C040, 0x6A8A3A)): b.lay(q, (b.v > 0.70) * (i == k) * 1.0)
    b.done()


def slv(cv, col, s):
    b = cv.on('slv'); u, v = b.u, b.v; r = np.random.default_rng(s.get('seed', 11) + 7); D, L = dark(col), light(col)
    for i in range(10): u0, v0 = i / 10 + r.uniform(-0.03, 0.03), r.uniform(0.25, 0.66); q = curve((u0, v0 - 0.05), (u0 + 0.08, v0), (u0 + 0.20, v0 + r.uniform(-0.03, 0.05))); b.lay(D, 0.8 * b.stroke(q, [0.004, 0.018, 0.003], u, v, 0.9, 1.0)); b.lay(L, 0.5 * b.stroke(q + np.array([0.0, -0.030]), [0.003, 0.013, 0.002], u, v, 0.9, 1.0))
    b.lay(D, 0.6 * ss(0.90, 1.0, v)); b.done()


def shawl(cv, col, s):
    D, L = dark(col), light(col); b = cv.on('shawl'); v, u = b.v, b.u; n = cv.noise(u * 30, v * 5, 1); b.lay(D, 0.55 * ss(0.44, 0.35, n)); b.lay(L, 0.45 * ss(0.60, 0.70, n)); t = s.get('trim_s', light(col, 2.0)); q = np.abs((u * 34) % 1 - 0.5) * 2
    for v0, w in ((0.60, 0.010), (0.78, 0.010)): b.lay(t, band(v - v0, w))
    b.lay(t, 0.95 * band((v - 0.69) - (q - 0.5) * 0.070, 0.014)); b.lay(D, 0.75 * ss(0.905, 0.93, v)); b.done()


def nose(cv, c, red=0.5):
    b = cv.on('nose'); b.lay(mix(c['skin'], 0xC8402E, 0.45), red * ss(0.45, 0.85, b.v)); b.lay(c['light'], 0.55 * ss(0.5, 0.95, b.n[:, 2] * 0.8 + b.n[:, 1] * 0.5) * ss(0.98, 0.8, b.v)); b.lay(c['deep'], 0.7 * ss(-0.35, -0.8, b.n[:, 1])); b.done()


def scarf(cv, col, s):
    b = cv.on('scarf', chart=True); n = cv.noise(b.u * 9, b.v * 14 + b.u * 5, 2); b.lay(dark(col), 0.70 * ss(0.44, 0.36, n)); b.lay(light(col), 0.55 * ss(0.62, 0.70, n)); b.done()


def wood(cv, col, s):
    b = cv.on('wood', chart=True); b.lay(dark(col), 0.6 * ss(0.44, 0.36, cv.noise(b.u * 5, b.v * 3, 1))); b.lay(light(col), 0.6 * ss(0.60, 0.68, cv.noise(b.u * 7, b.v * 4, 2))); b.done()


# ================================================================================================= faces
def lines(b, c, pts, w, k=0.7, col=None, side=None):
    f = (b.z > 0.02).astype(float); b.lay(c['deep'] if col is None else col, k * f * b.stroke(curve(*pts), w, np.abs(b.x) if side is None else b.x * side, b.y, 0.8))


def cheeks(b, c, k=0.45): f = (b.z > 0.02).astype(float); b.lay(mix(c['skin'], 0xE0503A, 0.45), k * f * np.exp(-(((np.abs(b.x) - 0.054) / 0.020) ** 2 + ((b.y - 1.492) / 0.013) ** 2)))


def freckles(b, c, k=0.7, n=14, seed=3):
    r = np.random.default_rng(seed); f = (b.z > 0.02).astype(float); col = mix(c['deep'], 0x9A4A20, 0.5)
    for i in range(n): x, y = r.uniform(0.030, 0.068) * (1 if i % 2 else -1), r.uniform(1.489, 1.506); b.lay(col, k * f * (1 - ss(0.0010, 0.0019, np.hypot(b.x - x, b.y - y))))
    for x, y in ((0.010, 1.503), (-0.008, 1.506), (0.002, 1.501)): b.lay(col, k * f * (1 - ss(0.0009, 0.0017, np.hypot(b.x - x, b.y - y))))


def aged(b, c, k=1.0):
    """the lines a long life leaves: beside the mouth, at the corners of the eyes, across the brow, down the cheeks"""
    for pts, w, q in (([(0.019, 1.4935), (0.032, 1.4830), (0.0370, 1.4640)], [0.0006, 0.0020, 0.0005], 0.8), ([(0.066, 1.5250), (0.074, 1.5295), (0.081, 1.5310)], [0.0012, 0.0011, 0.0004], 0.75), ([(0.066, 1.5190), (0.075, 1.5190), (0.083, 1.5160)], [0.0012, 0.0011, 0.0004], 0.75), ([(0.024, 1.5040), (0.040, 1.4985), (0.058, 1.5030)], [0.0004, 0.0014, 0.0004], 0.6),
                      ([(0.004, 1.5820), (0.026, 1.5850), (0.048, 1.5800)], [0.0010, 0.0013, 0.0003], 0.55), ([(0.004, 1.5935), (0.022, 1.5960), (0.042, 1.5925)], [0.0010, 0.0011, 0.0003], 0.45), ([(0.060, 1.4960), (0.064, 1.4820), (0.058, 1.4680)], [0.0003, 0.0013, 0.0003], 0.45)): lines(b, c, pts, w, q * k)


def shaven(b, cv, col, k=0.45):
    """a beard that is only a shadow"""
    ax, y = np.abs(b.x), b.y; jaw = np.maximum(ss(1.474, 1.454, y), ss(0.050, 0.068, ax) * ss(1.512, 1.486, y)) * ss(0.0, 0.03, b.z); lip = np.exp(-(((y - 1.4800) / 0.0050) ** 2 + (b.x / 0.024) ** 2)) * (b.z > 0.02); st = cv.noise(b.u * 420, b.v * 300, 2); b.lay(col, k * np.maximum(jaw, lip * 0.8)); b.lay(col, 0.7 * k * jaw * ss(0.58, 0.68, st))


def lips(b, col, k=0.8): x, y = b.x / 0.017, (b.y - 1.4625) / 0.0062; f = (b.z > 0.02).astype(float); b.lay(col, k * f * ss(1.15, 0.80, np.hypot(x, y)))


def tired(b, c, k=0.5): f = (b.z > 0.02).astype(float); q = np.hypot((np.abs(b.x) - 0.040) / 0.026, (b.y - 1.5000) / 0.0085); b.lay(mix(c['deep'], 0x7A4458, 0.4), k * f * ss(1.15, 0.35, q))


# ================================================================================================= the whole of somebody
KINDS = dict(shirt=shirt, sleeve=cuffs, collar=collar, trousers=trousers, hem=hem, shorts=shorts, dress=gown, apron=apron, sash=sash, bandana=headcloth, ribbon=ribbon, straw=straw, rope=rope, strap=strap, sack=sack, slv=slv, shawl=shawl, scarf=scarf, brush=brush, wood=wood)
STUFF = dict(boot=0x7F4526, boottop=0x8C4F2C, sole=0x6E5C56, belt=0x7C4423, gold=0xE6B03A, strap=0x70402A, sack=0x7A4428, rope=0xD2AA6C, straw=0xE2BC74, wood=0x8A4E2A, shell=0xFBF1DE, glass=0xA8E0F0, bracer=0x6A3E28, brush=0xD8A868, paper=0xEAD8B0, ribbon=0xB92D33, apron=0xE6CDA2)


def dress(cv, s):
    """s: skin (a name in SKIN or a colour), hair, ch {chart: colour}, face(b, c, cv), more(cv, c), and what the painters above ask for"""
    have = {cv.chart[i] for i in np.unique(cv.part) if i >= 0}; sk_ = SKIN.get(s['skin'], s['skin']); h = s.get('hair', 0x40302A); c = s['c'] = dict(skins(sk_), **hairs(h)); c.update(s.get('own', {})); ch = dict(STUFF, **s.get('ch', {}))
    ch.setdefault('sleeve', ch.get('shirt', 0)); ch.setdefault('slv', ch.get('shirt', 0)); ch.setdefault('collar', light(ch.get('shirt', 0x888888), 0.35)); ch.setdefault('hem', light(ch.get('trousers', 0x888888), 0.7)); ch.setdefault('bib', ch['apron']); ch.setdefault('tie', ch['apron']); s['ch'] = ch
    for k in ('head', 'neck', 'arm', 'hand', 'leg', 'foot', 'lobe'): ch.setdefault(k, sk_)
    for k in ('ear', 'nose'): ch.setdefault(k, mix(sk_, c['warm'], 0.35))
    for k in ('hair', 'pony'): ch.setdefault(k, h)
    ch.setdefault('hair2', s.get('hair2', 0xD2CBD0)); h2 = ch['hair2']
    ch.setdefault('scalp', c['hdark']); miss = have - set(ch)
    if miss: raise SystemExit(f'no colour for {miss}')
    fill(cv, {k: v for k, v in ch.items() if k in have}); skin(cv, c, legs='leg' in have)
    if 'hair' in have: hair(cv, c)
    if 'hair2' in have: hair(cv, dict(c, hroot=mix(dark(h2, 0.7), 0x6A6480, 0.2), hdark=dark(h2, 0.42), hlight=light(h2, 1.4), htip=light(h2, 0.9), hridge=light(h2, 2.0)), 'hair2')
    if 'pony' in have:
        b = cv.on('pony', chart=True); q = (b.v * s.get('plait', 9)) % 1; d = np.abs((b.u * 2) % 1 - 0.5) * 2; e = (q + d * 0.5) % 1; b.lay(c['hroot'], 0.85 * band(e - 0.5, 0.10)); b.lay(c['hlight'], 0.6 * band(e - 0.02, 0.16)); b.lay(c['hdark'], 0.4 * ss(0.5, 0.4, cv.noise(b.u * 20, b.v * 12, 1))); b.done()
    if 'scalp' in have and s.get('shaved'):
        b = cv.on('scalp', chart=True); b.fill(mix(sk_, h, s['shaved'])); n = cv.noise(b.u * 700, b.v * 420, 2); b.lay(h, 0.55 * min(1.0, s['shaved'] * 3) * ss(0.56, 0.66, n)); b.lay(sk_, 0.25 * ss(0.44, 0.36, n)); b.lay(sk_, 0.55 * ss(0.12, 0.0, b.v)); b.done()
    elif 'scalp' in have: b = cv.on('scalp', chart=True); n = cv.noise(b.u * 60, b.v * 3 + b.u * 6, 1); b.lay(h, s.get('scalp_k', 0.7) * ss(0.10, 0.5, b.v)); b.lay(c['hroot'], 0.5 * ss(0.5, 0.38, n)); b.done()
    bt = ch['boot']; leather(cv, D=dark(bt, 1.15), L=light(bt), T=s.get('stitch', 0xD9A25E))
    for k, f in KINDS.items():
        if k in have: f(cv, ch[k], s)
    if s.get('silk_belt') and 'belt' in have: cv.on('belt').fill(ch['belt']).done(); silk_belt(cv, ch['belt'])
    if 'nose' in have: nose(cv, c, s.get('nose_red', 0.4))
    if 'foot' in have: b = cv.on('foot', 'toe'); b.lay(c['light'], 0.4 * ss(0.4, 1.0, b.n[:, 1]) * (b.z > 0.02)); b.lay(c['deep'], 0.5 * ss(0.03, 0.018, b.y)); b.done()
    if 'bracer' in have:
        b = cv.on('bracer', chart=True); v = b.v; col = ch['bracer']; b.lay(dark(col), 0.8 * np.maximum(ss(0.20, 0.06, v), ss(0.88, 0.97, v)))
        for v0 in (0.34, 0.56, 0.76): b.lay(dark(col), 0.8 * band(v - v0, 0.022)); b.lay(light(col), 0.5 * band(v - v0 - 0.05, 0.02))
        b.done()
    b = cv.on('head'); s.get('face', lambda b, c, cv: cheeks(b, c, 0.35))(b, c, cv); b.done()
    if s.get('more'): s['more'](cv, c)


def wears(who, spec, bare=('hair', 'hair2', 'scalp', 'pony', 'gold', 'ribbon', 'sash', 'glass', 'shell', 'brush', 'rope', 'strap', 'nose')):
    PAINT[who] = lambda cv, s=spec: dress(cv, dict(s)); BARE[who] = tuple(bare) + tuple(spec.get('bare_charts', ()))
