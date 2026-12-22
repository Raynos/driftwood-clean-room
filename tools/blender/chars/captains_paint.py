"""captains_paint.py: the paint of Captain Scuttle and Dread Admiral Maw (captains.py), in the cast's own brushes."""
import numpy as np

from cast_paint import BARE, PAINT, button, fill, hair, leather, skin
from hero_paint import band, folds
from paint import curve, ss
from pirates_paint import body, leg_folds, pleats, swirl


def coat_top(b, N, ND, NL, T, r, under, edge, seam=True):
    """the coat above the belt: folds, the opening down the front with what is under it, a bound edge; returns (front, distance outside the edge, |x|, Y, trunk)"""
    a, X, Y, k = body(b); ax = np.abs(b.x); F, B = k * (b.z > 0), k * (b.z <= 0); st = []
    for i in range(12): x0 = (i / 12 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.05, 0.11); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0068, 0.0052, 0.0008]))
    for s in (1, -1): st += [([(s * 0.165, 1.255), (s * 0.140, 1.200), (s * 0.110, 1.165)], [0.008, 0.007, 0.001])]
    folds(b, X, Y, st, ND, NL, 0.75); e = np.interp(Y, [1.03, 1.10, 1.20, 1.26, 1.32], edge); d = ax - e; under(b, F * (d < 0), b.x, Y); b.lay(ND, 0.5 * F * ss(-0.020, -0.003, d) * (d < 0)); b.lay(T, F * band(d - 0.0034, 0.0036)); b.lay(ND, 0.8 * F * band(d - 0.0084, 0.0011))
    if seam: b.lay(ND, 0.85 * B * band(ax, 0.0014))
    return F, d, ax, Y, k


def bound(cv, ND, T, w=1.0):
    """collar and lapels edged in braid"""
    b = cv.on('collar'); v = b.v; b.lay(ND, 0.6 * ss(0.34, 0.05, v)); b.lay(T, band(v - 0.79, 0.055 * w)); b.lay(ND, 0.7 * band(v - 0.715, 0.012)); b.done()
    b = cv.on('lapel'); u = np.abs((b.u % 1) - 0.5) * 2; f = (b.n[:, 2] > -0.1).astype(float); b.lay(T, f * np.maximum(band(u - 0.0, 0.075 * w), band(u - 1.0, 0.075 * w))); b.lay(ND, 0.6 * f * np.maximum(band(u - 0.13, 0.02), band(u - 0.87, 0.02))); b.done()


def sleeves(cv, ND, NL, r, n=11):
    b = cv.on('slv'); u, v = b.u, b.v
    for i in range(n): u0, v0 = i / n + r.uniform(-0.03, 0.03), r.uniform(0.30, 0.62); q = curve((u0, v0 - 0.05), (u0 + 0.08, v0), (u0 + 0.20, v0 + r.uniform(-0.03, 0.05))); b.lay(ND, 0.8 * b.stroke(q, [0.004, 0.018, 0.003], u, v, 0.9, 1.0)); b.lay(NL, 0.5 * b.stroke(q + np.array([0.0, -0.030]), [0.003, 0.013, 0.002], u, v, 0.9, 1.0))
    b.done()


def cuffs(cv, ND, T):
    b = cv.on('cuff'); u, v = b.u, b.v; b.lay(ND, 0.6 * ss(0.25, 0.05, v)); b.lay(T, np.maximum(band(v - 0.30, 0.055), band(v - 0.78, 0.050)))
    for i in range(4):
        for sg in (1, -1): swirl(b, 1.0, u * 0.42, v * 0.090, (i + 0.5) / 4 * 0.42, 0.036, sg, 1, 0.026, T, 0.0024)
    b.done()


def skirt(cv, b, N, ND, NL, T, r, xe, ys, hem, tones=(0xB9801F, 0xE9B23C, 0xFFE9A4)):
    """below the belt: pleats, a vent behind, braid down both front edges, buttons"""
    u, x, y = b.u, b.x, b.y; ax = np.abs(x); O = (u < 0.803).astype(float); X = (u / 0.80 - 0.5) * 1.02; m = b.c.copy(); pleats(b, X, y, 0.975, (0.16, 0.36), 14, 0.98, ND, NL, r, 0.75); pleats(b, X, y, hem, (0.10, 0.24), 9, 0.98, ND, NL, r, 0.6, True); b.c = m * (1 - O[:, None]) + b.c * O[:, None]
    ed = np.minimum(u, 0.80 - u) * 1.275; b.lay(ND, 0.95 * O * (b.z < 0) * band(x, 0.0024) * (y < 0.93)); b.lay(T, O * (b.z < 0) * band(ax - 0.0074, 0.0040) * (y < 0.93)); b.lay(T, O * band(ed - 0.0038, 0.0062)); b.lay(ND, 0.8 * O * band(ed - 0.0112, 0.0012))
    e = np.interp(y, [q[0] for q in xe], [q[1] for q in xe])
    for y0 in ys: button(b, O * (b.z > 0), ax - e, y, 0.026, y0, 0.0098, tones)
    return O, ed, ax, y


# ------------------------------------------------------------------------------------------------- Captain Scuttle
def captain(cv):
    c = dict(skin=0xD88C5E, warm=0xC8603E, deep=0xA8633F, light=0xF0B088, hroot=0x1C1418, hdark=0x241A20, hlight=0x5C4448, htip=0x46343A, hridge=0x745A5E); s_ = c['skin']; r = np.random.default_rng(23)
    N, ND, NL, T, TD, W, WD = 0x9E2331, 0x63142A, 0xC8484A, 0xE8AE3C, 0xA86E1E, 0xF2E6D0, 0xBDA88E
    fill(cv, dict(head=s_, ear=0xC87850, neck=s_, arm=s_, hand=s_, nose=0xD27C54, hair=0x36282E, scalp=0x2A1E24, shirt=N, slv=N, sleeve=N, collar=N, lapel=N, coat=N, trousers=0x3A3036, belt=0x6A3C8C, sash=0x6A3C8C, boot=0x4E342C, boottop=0x5A3C32, sole=0x342628, gold=0xE8B040, ruffle=W, claw=0xE8662A, scab=0x4A2E24, crown=N, brim=N, plume=0xF4EEE8))
    skin(cv, c, legs=False); hair(cv, c); leather(cv, D=0x2A1814, L=0x8E604A, T=0xC89058)
    b = cv.on('scalp', chart=True); b.lay(0x54404A, 0.5 * ss(0.58, 0.68, cv.noise(b.u * 50, b.v * 3 + b.u * 6, 1))); b.done()
    # ---- a face the sun and the rum have had
    b = cv.on('head'); x, y, f = b.x, b.y, (b.z > 0.02).astype(float); ax = np.abs(x); b.lay(0xC8603E, 0.42 * f * np.exp(-(((ax - 0.050) / 0.026) ** 2 + ((y - 1.492) / 0.018) ** 2))); b.lay(0x7A4E3A, 0.20 * f * ss(1.462, 1.440, y))
    for pts, w, k in (([(0.022, 1.4960), (0.038, 1.4820), (0.0440, 1.4620)], [0.0007, 0.0023, 0.0006], 0.75), ([(0.022, 1.5090), (0.038, 1.5030), (0.056, 1.5090)], [0.0005, 0.0018, 0.0005], 0.65), ([(0.060, 1.5400), (0.071, 1.5440)], [0.0012, 0.0004], 0.6), ([(0.061, 1.5330), (0.073, 1.5320)], [0.0012, 0.0004], 0.6), ([(0.0050, 1.5480), (0.0080, 1.5580), (0.0060, 1.5680)], [0.0008, 0.0017, 0.0004], 0.7), ([(0.010, 1.5780), (0.030, 1.5800), (0.046, 1.5750)], [0.0004, 0.0013, 0.0003], 0.5)): b.lay(0x8E4A30, k * f * b.stroke(curve(*pts), w, ax, y, 0.8))
    b.lay(0xAE4C3A, 0.85 * f * b.stroke(curve((-0.052, 1.5060), (-0.062, 1.4880), (-0.060, 1.4660)), [0.0005, 0.0019, 0.0005], x, y, 0.8)); b.done()
    b = cv.on('nose'); b.lay(0xC0563C, 0.60 * ss(0.45, 0.85, b.v)); b.lay(0xF6BE98, 0.55 * ss(0.5, 0.95, b.n[:, 2] * 0.8 + b.n[:, 1] * 0.5) * ss(0.98, 0.8, b.v)); b.lay(0x7C3E2C, 0.7 * ss(-0.35, -0.8, b.n[:, 1])); b.done()
    # ---- the coat
    def under(b, k, x, Y): b.lay(0x382C34, k); b.lay(0x5C4A50, 0.8 * k * (np.abs((x / 0.012) % 1 - 0.5) < 0.16))
    b = cv.on('shirt'); F, d, ax, Y, k = coat_top(b, N, ND, NL, T, r, under, [0.046, 0.050, 0.060, 0.068, 0.072])
    for y0 in (1.140, 1.070): button(b, F, ax, Y, 0.082 + 0.05 * (y0 - 1.05), y0, 0.0108)
    b.done(); bound(cv, ND, T, 1.15); sleeves(cv, ND, NL, r); cuffs(cv, ND, T)
    b = cv.on('neck'); n = cv.noise(b.x * 260, b.y * 120, 1); b.lay(0x5A3628, 0.55 * (b.z > 0) * ss(0.60, 0.68, n) * np.exp(-((b.x / 0.028) ** 2))); b.done()
    b = cv.on('coat'); O, ed, ax, y = skirt(cv, b, N, ND, NL, T, r, [(0.478, 0.0953), (0.54, 0.0936), (0.66, 0.0898), (0.78, 0.0845), (0.88, 0.0792), (0.95, 0.0700), (0.99, 0.0636)], (0.880, 0.780, 0.680, 0.580), 0.485)
    swirl(b, O, ed, y, 0.022, 0.502, 1, 1, 0.075, T, 0.0036); swirl(b, O * (b.z < 0), ax, y, 0.022, 0.502, 1, 1, 0.075, T, 0.0036); b.lay(T, O * band(y - 0.4860, 0.0066)); b.lay(ND, 0.8 * O * band(y - 0.4945, 0.0012)); b.lay(0x43101F, 1 - O); b.done()
    # ---- linen, silk, stripes
    b = cv.on('ruf'); w = (b.v * 3) % 1; fr = (np.abs(b.n[:, 0])); b.lay(WD, 0.55 * ss(0.30, 0.75, fr)); b.lay(WD, 0.8 * ss(0.14, 0.0, w)); b.lay(0xFFFAEC, 0.6 * band(w - 0.90, 0.06)); b.done()
    b = cv.on('belt'); v = b.v; q = b.u * 30
    for v0, k in ((0.24, 0.9), (0.46, -1.1), (0.68, 0.7)): d = v - v0 - 0.035 * np.sin(q * 0.42 * k + v0 * 9); b.lay(0x432262, 0.9 * band(d, 0.020)); b.lay(0x9462B4, 0.7 * band(d + 0.055, 0.022))
    b.done(); b = cv.on('sash', 'knot'); n = cv.noise(b.u * 6, b.v * 5, 1); b.lay(0x432262, 0.7 * ss(0.45, 0.36, n)); b.lay(0x9462B4, 0.6 * ss(0.60, 0.70, n)); b.done()
    b = cv.on('sashA'); w = (b.v - 0.10) / 0.88; b.lay(T, np.maximum(band(w - 0.955, 0.030), band(np.abs(b.u % 0.5 - 0.25), 0.012) * (w > 0.75))); [swirl(b, 1.0, (b.u - u0) * 0.10, w * 0.32, 0.0, 0.292, sg, -1, 0.024, T, 0.0020) for u0 in (0.25, 0.75) for sg in (1, -1)]; b.done()
    b = cv.on('trousers'); u = (b.u * 2) % 1; b.lay(0x6A5A5C, 0.85 * (np.abs((u * 13) % 1 - 0.5) < 0.20)); leg_folds(b, 0x20181E, 0x6A5C60, 0.45); b.lay(0x20181E, 0.8 * band(b.y - 0.447, 0.008)); b.done()
    b = cv.on('topL'); b.lay(T, 0.95 * band(b.v - 0.70, 0.040)); b.done()
    b = cv.on('scab0'); b.lay(0x7A5442, 0.7 * band(b.u - 0.25, 0.06)); b.lay(0x2A1814, 0.7 * ss(0.44, 0.36, cv.noise(b.u * 6, b.v * 12, 1))); b.done()
    b = cv.on('index', 'fingers'); w = (b.v - 0.52) / 0.46
    for k, col in ((0.16, T), (0.10, 0xFFE08A)): b.lay(col, band(w - 0.20, k * 0.35))
    b.lay(0xD83A4A, band(w - 0.20, 0.030) * (np.abs((b.u % 0.25) - 0.06) < 0.03)); b.done()
    # ---- the claw: pale under, freckled over, dark at the tips
    b = cv.on('claw'); n = b.noise(26, 1) * 0.6 + b.noise(60, 2) * 0.4; w = np.where(b.v < 0.63, b.v / 0.62, (b.v - 0.64) / 0.35); b.lay(0xF6A050, 0.75 * ss(0.2, 0.9, b.n[:, 1] * 0.5 + b.n[:, 2] * 0.6)); b.lay(0xB23A16, 0.70 * ss(0.54, 0.64, n)); b.lay(0xB23A16, 0.6 * ss(0.2, -0.7, b.n[:, 1])); b.lay(0x7A2A1A, 0.8 * ss(0.86, 1.0, w)); b.lay(0xFFD8A0, 0.8 * ss(0.68, 0.74, b.noise(70, 3))); b.done()
    # ---- the hat
    b = cv.on('hat0'); b.lay(NL, 0.45 * ss(0.4, 0.95, b.n[:, 1])); b.lay(ND, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 14, b.v * 5, 1))); b.lay(T, band(b.v - 0.10, 0.06)); b.done()
    b = cv.on('hat1'); v = b.v; b.lay(NL, 0.45 * ss(0.58, 0.68, cv.noise(b.u * 20, v * 5, 1))); b.lay(ND, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 16 + 3, v * 4, 2))); b.lay(T, band(v - 0.50, 0.060)); b.lay(TD, 0.9 * np.maximum(band(v - 0.572, 0.010), band(v - 0.428, 0.010)))
    for sg in (1, -1): swirl(b, 1.0, (b.u - 0.5) * 1.05, (0.62 - v) * 0.44, 0.0, -0.066, sg, 1, 0.066, T, 0.0050)
    b.done(); b = cv.on('hat2', 'hat3', 'hat4', 'hat5'); w = (b.v % 0.25) / 0.245; e = np.abs((b.u % 0.5) - 0.25) * 4; q = (e * 1.1 + w * 9) % 1; b.lay(0xC6BAC2, 0.45 * band(q - 0.5, 0.11)); b.lay(0xFFFFFF, 0.8 * band(q - 0.05, 0.20)); b.lay(0xC8B8BC, 0.7 * band(e, 0.05)); b.done()


# ---------------------------------------------------------------------------------------------- Dread Admiral Maw
def admiral(cv):
    c = dict(skin=0x9A9FC0, warm=0x8D8CB4, deep=0x6A6E98, light=0xC6CCE4, hroot=0xA8A8C4, hdark=0xB2B2CC, hlight=0xF8F6FF, htip=0xEEEAF6, hridge=0xFFFFFF); s_ = c['skin']; r = np.random.default_rng(31)
    N, ND, NL, T, TD, TL, SL, SLD = 0x34314F, 0x1E1B32, 0x565478, 0xC4B8B0, 0x7A6E72, 0xEAE2DA, 0x2F7480, 0x1C4A58
    fill(cv, dict(head=s_, ear=0x8C90B4, neck=s_, arm=s_, hand=0x3A2E34, nose=0x9296B8, hair=0xDAD8EA, scalp=0xB4B4CE, shirt=N, slv=N, sleeve=N, collar=N, lapel=N, coat=N, trousers=0x35282E, belt=SL, sash=SL, boot=0x33272C, boottop=0x3A2E34, sole=0x4A3E42, silver=T, glass=0x14965A, crown=N, brim=N))
    skin(cv, c, legs=False); hair(cv, c); leather(cv, D=0x1A1216, L=0x6A565C, T=0x8A767A)
    b = cv.on('scalp', chart=True); b.lay(0xF0EEFA, 0.5 * ss(0.58, 0.68, cv.noise(b.u * 50, b.v * 3 + b.u * 6, 1))); b.done()
    b = cv.on('head'); x, y, f = b.x, b.y, (b.z > 0.02).astype(float); ax = np.abs(x); DK = 0x4A5488; b.lay(DK, 0.55 * f * np.exp(-(((ax - 0.0385) / 0.026) ** 2 + ((y - 1.522) / 0.017) ** 2))); b.lay(DK, 0.5 * f * np.exp(-(((ax - 0.064) / 0.014) ** 2 + ((y - 1.482) / 0.020) ** 2)))
    for pts, w, k in (([(0.022, 1.5000), (0.038, 1.4860), (0.0460, 1.4660)], [0.0007, 0.0024, 0.0006], 0.8), ([(0.0055, 1.5460), (0.0090, 1.5580), (0.0060, 1.5700)], [0.0010, 0.0022, 0.0005], 0.85), ([(0.012, 1.5800), (0.032, 1.5840), (0.052, 1.5760)], [0.0004, 0.0016, 0.0004], 0.65), ([(0.022, 1.5100), (0.040, 1.5040), (0.058, 1.5100)], [0.0005, 0.0018, 0.0005], 0.7)): b.lay(DK, k * f * b.stroke(curve(*pts), w, ax, y, 0.8))
    b.done(); b = cv.on('nose'); b.lay(0xBCC8E6, 0.55 * ss(0.5, 0.95, b.n[:, 2] * 0.8 + b.n[:, 1] * 0.5) * ss(0.98, 0.8, b.v)); b.lay(DK, 0.7 * ss(-0.35, -0.8, b.n[:, 1])); b.done()
    # ---- a breastplate the sea has had, under the coat
    def plate(b, k, x, Y):
        n = b.noise(40, 1) * 0.6 + b.noise(90, 2) * 0.4; b.lay(0xA79C98, k); b.lay(TD, 0.7 * k * ss(0.55, 0.65, n)); b.lay(TL, 0.6 * k * ss(0.40, 0.32, n)); ax = np.abs(x)
        for y0 in (1.045, 1.075, 1.105, 1.135): b.lay(0x5C5058, 0.85 * k * band(Y - y0 - 0.55 * ax, 0.0024)); b.lay(TL, 0.8 * k * band(Y - y0 - 0.55 * ax + 0.0046, 0.0024))
        b.lay(0x5C5058, 0.8 * k * b.stroke(curve((0.0, 1.215), (0.030, 1.235), (0.058, 1.275)), [0.002, 0.003, 0.001], ax, Y))
    b = cv.on('shirt'); F, d, ax, Y, k = coat_top(b, N, ND, NL, T, r, plate, [0.050, 0.054, 0.064, 0.070, 0.074])
    for y0 in (1.150, 1.080): button(b, F, ax, Y, 0.086 + 0.05 * (y0 - 1.05), y0, 0.0100, (TD, T, 0xFFFFFF))
    B = k * (b.z <= 0)
    for y0, s0 in ((1.265, 0.060), (1.262, 0.040)): q = Y - (y0 - s0 * (1 - (ax / 0.150) ** 2)); b.lay(T, 0.95 * B * band(q, 0.0050)); b.lay(TD, 0.85 * B * band(q, 0.0050) * (np.abs((ax / 0.010 + q * 70) % 1 - 0.5) < 0.18))
    b.done(); bound(cv, ND, T); sleeves(cv, ND, NL, r); cuffs(cv, ND, T)
    b = cv.on('coat'); O, ed, ax, y = skirt(cv, b, N, ND, NL, T, r, [(0.30, 0.092), (0.40, 0.0905), (0.50, 0.0878), (0.62, 0.0852), (0.75, 0.0805), (0.86, 0.0745), (0.94, 0.0668), (0.99, 0.0598)], (0.900, 0.800, 0.700, 0.600, 0.500), 0.40, (TD, T, 0xFFFFFF))
    X = (b.u / 0.80 - 0.5) * 1.1; b.lay(T, 0.9 * O * (b.z < 0) * band(np.abs(X) - 0.17, 0.0040) * (y < 0.94)); n = cv.noise(X * 26, y * 20, 1) * 0.6 + cv.noise(X * 60, y * 50, 2) * 0.4; b.lay(0x7C7A9A, 0.75 * O * ss(0.52, 0.60, n + ss(0.52, 0.28, y) * 0.22 - 0.07) * ss(0.56, 0.44, y)); b.lay(0x8E8CAA, 0.6 * O * ss(0.93, 0.985, b.v)); b.lay(0x16142C, 1 - O); b.done()
    b = cv.on('belt'); v = b.v; q = b.u * 30
    for v0, k in ((0.24, 0.9), (0.46, -1.1), (0.68, 0.7)): d = v - v0 - 0.035 * np.sin(q * 0.42 * k + v0 * 9); b.lay(SLD, 0.9 * band(d, 0.020)); b.lay(0x5AA0A8, 0.7 * band(d + 0.055, 0.022))
    b.done(); b = cv.on('sash'); w = np.where(b.v < 0.61, b.v / 0.60, (b.v - 0.62) / 0.36); n = cv.noise(b.u * 7, w * 4, 1); b.lay(SLD, 0.7 * ss(0.45, 0.36, n)); b.lay(0x5AA0A8, 0.6 * ss(0.60, 0.70, n)); b.lay(0x8FC4C4, 0.8 * (w > 0.90) * (np.abs((b.u * 30) % 1 - 0.5) < 0.25)); b.lay(SLD, 0.9 * band(w - 0.895, 0.012)); b.done()
    b = cv.on('trousers'); leg_folds(b, 0x1E1418, 0x5C4A50, 0.33); b.done(); b = cv.on('topL'); v = b.v; b.lay(T, band(v - 0.52, 0.17)); b.lay(0x5C5058, 0.8 * np.maximum(band(v - 0.705, 0.016), band(v - 0.335, 0.016))); b.lay(TL, 0.8 * band(v - 0.62, 0.016)); b.lay(TD, 0.8 * band(np.abs(((b.u * 4) % 1) - 0.5) * 0.30 + v - 0.55, 0.018)); b.done()
    b = cv.on('palm', 'index', 'fingers', 'thumb'); b.lay(0x66545A, 0.55 * ss(0.3, 0.9, b.n[:, 1] * 0.4 + np.abs(b.n[:, 0]) * 0.6)); b.lay(0x1A1216, 0.8 * np.maximum(band(b.v - 0.74, 0.014), band(b.v - 0.30, 0.010))); b.done()
    # ---- silver that has been under for an age: bright on the ridges, green-black in the grooves
    b = cv.on('silver', chart=True); n = b.noise(46, 1) * 0.6 + b.noise(110, 2) * 0.4; b.lay(TD, 0.32 * ss(0.56, 0.70, n)); b.lay(TL, 0.65 * ss(0.2, 0.9, b.n[:, 1] * 0.6 + b.n[:, 2] * 0.5)); b.done()
    b = cv.on('epa'); w = (b.v - 0.24) / 0.74; k = (b.v > 0.22).astype(float); b.lay(0x5C5058, 0.75 * k * ss(0.16, 0.0, w)); b.lay(0x5C5058, 0.6 * k * (np.abs((b.u * 9 * 4) % 1 - 0.5) < 0.08)); b.done()
    b = cv.on('jew1'); w = b.v; b.lay(0x5CDC9A, 0.8 * ss(0.55, 1.0, w)); b.lay(0x0A5C40, 0.8 * ss(0.34, 0.0, w)); b.done()
    b = cv.on('hat0'); b.lay(NL, 0.45 * ss(0.4, 0.95, b.n[:, 1])); b.lay(ND, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 14, b.v * 5, 1))); b.done()
    b = cv.on('hat1'); v = b.v; b.lay(NL, 0.40 * ss(0.58, 0.68, cv.noise(b.u * 20, v * 5, 1))); b.lay(ND, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 16 + 3, v * 4, 2))); e = band(v - 0.50, 0.066); b.lay(T, e); b.lay(TD, 0.35 * e * ss(0.56, 0.70, cv.noise(b.u * 60, v * 26, 3))); b.lay(ND, 0.9 * np.maximum(band(v - 0.578, 0.010), band(v - 0.422, 0.010))); b.done()


PAINT.update(captain=captain, admiral=admiral)
BARE.update(captain=('hair', 'scalp', 'gold', 'plume', 'sash'), admiral=('hair', 'scalp', 'silver', 'glass', 'sash'))
