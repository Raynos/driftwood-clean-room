"""hero_paint.py: what the hero is painted with (the picture: docs/v3/art/hero/hero-b-sailor.jpg).

One function a garment, like the sculpt. The light's own steps are the game's (toon.ts), so the paint holds only what
light does not: folds, seams, stitches, trim, wear, and the bake of what lies in a corner.
"""
import numpy as np

from hero_sculpt import CHIN, HEAD_K, fit_y
from paint import curve, rgb, ss

BASE = dict(head=0xEFA772, ear=0xE9996A, neck=0xEFA772, arm=0xEFA772, hand=0xEFA772, leg=0xEFA772, hair=0x87451F, scalp=0x4E2413, shirt=0xE4CCA3, sleeve=0xE7D0A9, collar=0xEAD5B0, scarf=0xC9262B, shorts=0x3B6A73, boot=0x7F4526, boottop=0x8C4F2C, sole=0x6E5C56,
            belt=0x7C4423, gold=0xE6B03A, rope=0xDCC293, pouch=0x773B20, pack=0x7D4124, roll=0xE6D4B0, strap=0x693620)
# the paint's heights are written against these worn heights; `was` carries a texel there from wherever fit puts it now
PAINT_Y = [(-1, -1), (0.30, 0.30), (0.468, 0.497), (0.845, 0.902), (0.97, 1.030), (1.12, 1.181), (1.165, 1.227), (1.33, 1.392), (1.424, 1.446), (3, 3.022)]
fit_p = lambda y: np.interp(y, [a for a, _ in PAINT_Y], [b for _, b in PAINT_Y])
was = lambda y: np.interp(y, fit_y(np.array([a for a, _ in PAINT_Y])), [b for _, b in PAINT_Y])
GOLDEN, PALE = 0xD08F2A, 0xD9A25E
wave = np.sin
band = lambda d, w: 1 - ss(w * 0.75, w * 1.25, np.abs(d))


def wear(b, f, lo, hi, k=0, st=(1, 1, 1)): return ss(lo, hi, b.noise(f, k, st) * 0.65 + b.noise(f * 2.7, (k + 1) % 4, st) * 0.35)


def skin(cv):
    b = cv.on('head'); y, x = CHIN[0] + (b.y - CHIN[1]) / HEAD_K, np.abs(b.x) / HEAD_K; b.lay(0xE9946A, 0.30 * ss(1.4515, 1.4325, y) * ss(0.02, 0.06, b.z)); b.lay(0xE0855C, 0.35 * ss(0.057, 0.090, x) * ss(1.551, 1.475, y)); b.done()
    b = cv.on('ear'); b.lay(0xCC6F4B, 0.75 * b.stroke([(0.75, 0.25), (0.75, 0.75)], 0.13, aspect=1.0)); b.done()
    b = cv.on('neck'); y, x, z = was(b.y), b.x, b.z; f = ss(0.0, 0.03, z)
    b.lay(0xD98A62, 0.85 * ss(1.418, 1.452, y + np.abs(x) * 0.35))
    for s in (1, -1):
        b.lay(0xDB8D62, 0.7 * f * b.stroke(curve((s * 0.010, 1.3435), (s * 0.034, 1.351), (s * 0.066, 1.357)), [0.0030, 0.0036, 0.001], x, y)); b.lay(0xF8BC8E, 0.6 * f * b.stroke(curve((s * 0.014, 1.350), (s * 0.036, 1.358), (s * 0.062, 1.363)), [0.0015, 0.003, 0.001], x, y))
        b.lay(0xDB8D62, 0.45 * f * b.stroke(curve((s * 0.036, 1.425), (s * 0.022, 1.38), (s * 0.008, 1.347)), [0.001, 0.004, 0.002], x, y))
    b.lay(0xD5865C, 0.55 * f * b.stroke([(0, 1.330), (0, 1.262)], [0.001, 0.0042], x, y)); b.done()
    b = cv.on('arm'); v = b.v; b.lay(0xE58D62, 0.42 * np.exp(-((v - 0.40) / 0.09) ** 2) * ss(0.2, -0.8, b.n[:, 2])); b.lay(0xF7B988, 0.45 * np.exp(-((v - 0.60) / 0.14) ** 2) * ss(0.35, 0.95, b.n[:, 2])); b.done()
    b = cv.on('leg'); y, z = was(b.y), b.z; cx = 0.0945; a = (b.x - cx)
    k = np.exp(-((y - 0.502) / 0.030) ** 2 - (a / 0.030) ** 2) * (b.n[:, 2] > 0.2); b.lay(0xE8925F + 0, 0.50 * k)
    for s in (1, -1): b.lay(0xD07D54, 0.45 * (b.n[:, 2] > 0) * b.stroke(curve((s * 0.020, 0.520), (s * 0.026, 0.497), (s * 0.014, 0.474)), [0.001, 0.0032, 0.001], a, y))
    b.lay(0xF8BC8E, 0.40 * np.exp(-(a / 0.012) ** 2) * ss(0.30, 0.36, y) * ss(0.47, 0.43, y) * (b.n[:, 2] > 0)); b.lay(0xD98A60, 0.4 * (b.n[:, 2] < 0) * np.exp(-((y - 0.495) / 0.009) ** 2)); b.done()
    b = cv.on('palm', 'index', 'fingers', 'thumb'); b.lay(0xE88F68, 0.40 * ss(0.80, 0.97, b.v)); b.lay(0xE88F68, 0.35 * np.exp(-((b.v - 0.44) / 0.05) ** 2)); b.done()


def hair(cv):
    b = cv.on('hair', chart=True); q = b.u * 6; slot = np.floor(q); lu = q - slot; v = b.v; mid = np.abs(lu - 0.5) * 2                  # mid 1 on the ridge, 0 beneath
    n = cv.noise(lu * 7 + slot * 11, v * 1.6 + slot * 3, 0) * 0.6 + cv.noise(lu * 17 + slot * 5, v * 2.2 + 7, 1) * 0.4
    b.lay(0x5E2A14, 0.85 * ss(0.34, 0.02, v)); b.lay(0x6E3417, 0.70 * ss(0.50, 0.40, n)); b.lay(0xA7602C, 0.65 * ss(0.56, 0.64, n) * ss(0.2, 0.5, v)); b.lay(0xB06A33, 0.45 * ss(0.62, 1.0, v)); b.lay(0xB9743A, 0.55 * ss(0.90, 0.99, mid) * ss(0.12, 0.4, v)); b.lay(0x5A2915, 0.60 * ss(0.62, 0.35, mid)); b.done()


def folds(b, X, Y, strokes, dark, light, k=0.75):
    """painted folds: a dark stroke with a pale one along its lit side"""
    for pts, w in strokes:
        c = curve(*pts); b.lay(dark, k * b.stroke(c, w, X, Y, 0.9)); w0 = float(np.max(w)); b.lay(light, k * 0.55 * b.stroke(c + np.array([w0 * 1.35, w0 * 0.5]), np.asarray(w) * 0.75, X, Y, 0.9))


def shirt(cv):
    r = np.random.default_rng(3); D, L = 0xC2A078, 0xF8EBCF
    b = cv.on('shirt'); a = np.arctan2(b.x, b.z + 0.006); X, Y = a * 0.13, was(b.y); torso = b.u < 0.625; k = torso.astype(float)
    st = []
    for i in range(17):
        x0 = (i / 17 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.045, 0.115); st.append(([(x0, 1.030), (x0 + r.uniform(-0.006, 0.006), 1.045 + h * 0.4), (x0 + r.uniform(-0.022, 0.022), 1.045 + h)], [0.0062, 0.0050, 0.0008]))
    for s in (1, -1):
        st += [([(s * 0.150, 1.262), (s * 0.110, 1.215), (s * 0.055, 1.180)], [0.007, 0.006, 0.001]), ([(s * 0.165, 1.215), (s * 0.128, 1.160), (s * 0.070, 1.120)], [0.007, 0.006, 0.001]), ([(s * 0.245, 1.262), (s * 0.290, 1.205), (s * 0.350, 1.165)], [0.007, 0.006, 0.001]), ([(s * 0.020, 1.100), (s * 0.055, 1.072), (s * 0.100, 1.052)], [0.001, 0.005, 0.004]), ([(s * 0.150, 1.330), (s * 0.120, 1.310), (s * 0.090, 1.285)], [0.005, 0.004, 0.001])]
    m = b.c.copy(); folds(b, X, Y, st, D, L); b.c = m * (1 - k[:, None]) + b.c * k[:, None]
    f = k * (b.z > 0)
    b.lay(0xB08C62, 0.85 * f * band(b.x + 0.0, 0.0011) * ss(1.262, 1.256, Y)); [b.lay(0xCBAE84, 0.9 * f * b.stitch(b.x - q, Y, 0.007) * ss(1.262, 1.254, Y)) for q in (0.012, -0.012)]
    for y0 in (1.205, 1.145, 1.085): d = np.hypot(b.x, Y - y0); b.lay(0x8A6038, f * (1 - ss(0.0050, 0.0062, d))); b.lay(0xC79A64, f * (1 - ss(0.0038, 0.0048, d)))
    # gold thread down both sides of the V
    e = np.interp(Y, fit_p(np.array([1.165, 1.205, 1.246, 1.286])), [0.0, 0.15, 0.33, 0.55]); d = (np.abs(a) - e) * 0.115; g = f * ss(1.2215, 1.2265, Y) * ss(1.352, 1.345, Y); t = Y / 0.0165
    b.lay(GOLDEN, g * band(d - 0.0065, 0.0014)); b.lay(GOLDEN, g * band(d - 0.0165 - 0.0045 * wave(t * 6.283), 0.0016)); b.lay(GOLDEN, g * (1 - ss(0.0022, 0.0030, np.hypot((t * 2 % 1 - 0.5) * 0.00825, d - 0.0165 + 0.0036 * np.sign(wave(t * 6.283)))))) ; b.lay(GOLDEN, f * (1 - ss(0.0040, 0.0050, np.abs(b.x) + np.abs(Y - 1.2155) * 0.8)))
    # sleeves: folds round the elbow end, a seam at the shoulder
    s = (b.u > 0.638).astype(float); w = ((b.u - 0.64) % 0.18) / 0.17
    for i in range(7): u0, v0 = r.uniform(0, 1), r.uniform(0.25, 0.7); st = b.stroke(curve((u0, 1.0), (u0 + r.uniform(-0.05, 0.05), (1 + v0) / 2), (u0 + r.uniform(-0.12, 0.12), v0)), [0.030, 0.026, 0.004], w, b.v, 0.9, 1.3); b.lay(D, 0.7 * s * st)
    b.done()
    b = cv.on('cuff'); g = ss(0.42, 0.46, b.v) * ss(0.86, 0.82, b.v); t = b.u * 9; c = b.v - 0.64; b.lay(0xC7A67C, ss(0.30, 0.0, b.v)); b.lay(GOLDEN, 0.95 * g * band(c - 0.085 * wave(t * 6.283), 0.022)); b.lay(GOLDEN, 0.95 * g * (1 - ss(0.026, 0.036, np.hypot((t * 2 % 1 - 0.5) * 0.10, c + 0.06 * np.sign(wave(t * 6.283)))))); b.lay(0xB9966A, 0.8 * band(b.v - 0.93, 0.018)); b.done()
    b = cv.on('collar'); k = 1 - np.abs(b.u * 2 - 1); v = b.v; b.lay(0xC7A67C, 0.8 * ss(0.30, 0.05, v)); b.lay(0xC7A67C, 0.6 * ss(0.84, 0.95, v)); b.lay(0xBF9B6C, 0.8 * band(v - 0.735, 0.010) * (np.abs((b.u * 70) % 1 - 0.5) < 0.32))
    c, q = (k - 0.150) / 0.055, (v - 0.585) / 0.105; dia = np.abs(c) + np.abs(q); b.lay(GOLDEN, band(dia - 0.86, 0.13)); b.lay(GOLDEN, 1 - ss(0.28, 0.40, dia)); b.lay(GOLDEN, band(q - 0.5 * wave(c * 3.0), 0.17) * ss(1.0, 1.15, np.abs(c)) * ss(1.9, 1.75, np.abs(c))); b.done()


def scarf(cv):
    D, L = 0x8E141F, 0xE8483F
    b = cv.on('kerchief'); v = b.v / 0.42; n = cv.noise(b.u * 9, v * 6 + b.u * 5, 2); b.lay(D, 0.75 * ss(0.44, 0.36, n)); b.lay(L, 0.6 * ss(0.62, 0.70, n)); b.done()
    b = cv.on('tail'); w = np.where(b.v > 0.805, (b.v - 0.82) / 0.17, (b.v - 0.62) / 0.17); u = b.u
    for u0, k in ((0.10, 1), (0.30, 0.8), (0.58, 1), (0.80, 0.8)): s = b.stroke(curve((u0, 0.0), (u0 + 0.03, 0.4), (u0 - 0.02, 0.85)), [0.055, 0.040, 0.006], u, w, 0.9, 1.0); b.lay(D, 0.75 * k * s); b.lay(L, 0.5 * k * b.stroke(curve((u0 + 0.09, 0.05), (u0 + 0.11, 0.4), (u0 + 0.05, 0.8)), [0.03, 0.03, 0.004], u, w, 0.9, 1.0))
    b.lay(D, 0.8 * ss(0.10, 0.0, w)); b.done()
    b = cv.on('knot'); b.lay(D, 0.6 * ss(0.45, 0.35, cv.noise(b.u * 40, b.v * 9, 1))); b.lay(L, 0.4 * ss(0.3, 0.9, b.n[:, 1])); b.done()


def shorts(cv):
    D, L, T = 0x25474F, 0x54868C, 0xA9BDB2; r = np.random.default_rng(5)
    b = cv.on('shorts'); ax, x, y, z = np.abs(b.x), b.x, was(b.y), b.z; F, B = (b.n[:, 2] > 0.05).astype(float), (b.n[:, 2] < -0.05).astype(float); la = np.arctan2(ax - 0.092, z - 0.002); hem = 0.645
    lit = lambda st, side: [b.lay(c, k * side * b.stroke(curve(*[(p[0], p[1]) for p in q]), w, ax, y, 0.9)) for q, w in st for c, k in ((D, 0.75),)]
    lit([([(0.004, 0.868), (0.045, 0.858), (0.090, 0.872)], [0.008, 0.006, 0.001]), ([(0.006, 0.856), (0.045, 0.826), (0.085, 0.812)], [0.008, 0.006, 0.001]), ([(0.012, 0.835), (0.036, 0.780), (0.042, 0.715)], [0.006, 0.006, 0.001]), ([(0.100, 0.660), (0.108, 0.730), (0.098, 0.800)], [0.007, 0.006, 0.001]), ([(0.060, 0.655), (0.064, 0.700), (0.074, 0.750)], [0.006, 0.005, 0.001]), ([(0.146, 0.655), (0.142, 0.720), (0.134, 0.780)], [0.006, 0.005, 0.001]), ([(0.110, 1.015), (0.100, 0.985), (0.080, 0.955)], [0.004, 0.004, 0.001])], F)
    lit([([(0.004, 0.870), (0.045, 0.876), (0.095, 0.862)], [0.008, 0.006, 0.001]), ([(0.006, 0.856), (0.045, 0.830), (0.090, 0.826)], [0.008, 0.006, 0.001]), ([(0.085, 0.655), (0.092, 0.730), (0.084, 0.800)], [0.007, 0.006, 0.001]), ([(0.130, 0.655), (0.132, 0.710), (0.120, 0.770)], [0.006, 0.005, 0.001])], B)
    b.lay(L, 0.35 * F * np.exp(-((ax - 0.085) / 0.016) ** 2) * ss(0.68, 0.74, y) * ss(0.97, 0.88, y))
    # seams: the middle, the outsides, the fly, slanted pockets ahead, square ones behind
    b.lay(D, 0.9 * band(x, 0.0012) * ss(0.85, 0.87, y)); side = np.abs(np.arctan2(ax - 0.05, z)) - 1.571; sd = (z + 0.002); b.lay(D, 0.85 * (ax > 0.06) * band(sd, 0.0011) * (b.n[:, 0] * np.sign(x) > 0.3)); b.lay(T, 0.55 * (ax > 0.06) * b.stitch(sd - 0.006, y, 0.0085) * (b.n[:, 0] * np.sign(x) > 0.3))
    fly = 0.017 * np.sqrt(np.clip((y - 0.935) / 0.022, 0, 1)); b.lay(T, 0.7 * F * b.stitch(x - fly, y, 0.007) * ss(0.934, 0.938, y))
    t = np.clip((y - 0.965) / 0.065, 0, 1); px = 0.118 - 0.042 * t; b.lay(D, 0.9 * F * band(ax - px, 0.0014) * ss(0.962, 0.966, y)); b.lay(T, 0.65 * F * b.stitch(ax - px + 0.005, y, 0.0075) * ss(0.962, 0.966, y))
    qx, qy = np.abs(ax - 0.060) - 0.034, np.abs(y - 0.957 + 0.10 * np.maximum(0.0, 0.034 - np.abs(ax - 0.060)) * (y < 0.957)) - 0.036; d = np.maximum(qx, qy); al = np.where(qx > qy, y, ax); b.lay(D, 0.9 * B * band(d, 0.0013)); b.lay(T, 0.75 * B * b.stitch(d + 0.005, al, 0.0075)); b.lay(D, 0.4 * B * (d < 0) * ss(0.984, 0.992, y))
    # salt: thick at the hem, breaking into chips upward
    h = y - hem; n = b.noise(34, 0, (1, 0.8, 1)) * 0.5 + b.noise(95, 2, (1, 0.7, 1)) * 0.5; inside = b.n[:, 1] < -0.6; s = ss(0.0, 0.03, n - 0.47 - h * 2.6); b.lay(0xC6BC9A, 0.88 * s * (~inside)); b.lay(0x7F9C98, 0.35 * ss(0.12, 0.0, h) * (1 - s))
    b.lay(D, 0.8 * band(h - 0.0235, 0.0010)); b.lay(0xDDE0CC, 0.85 * b.stitch(h - 0.0280, la * 0.09, 0.0085)); b.done(); del r


def boots(cv):
    D, L = 0x4A2413, 0xB4713F
    b = cv.on('bootL'); x, y, z = b.x - 0.100, b.y, b.z; al = np.arctan2(x, z - 0.03) * 0.06
    b.lay(D, 0.55 * ss(0.050, 0.030, y)); d = z - 0.112 + (y - 0.05) * 0.55 + x * x * 5; b.lay(D, 0.9 * band(d, 0.0016) * (y < 0.115)); b.lay(PALE, 0.8 * b.stitch(d - 0.0055, x, 0.0065) * (y < 0.115)); b.lay(0x8F5230, 0.5 * ss(0.0, 0.01, d))
    d2 = np.hypot((z + 0.090) / 1.0, (y - 0.035) / 1.25) - 0.066; b.lay(D, 0.85 * band(d2, 0.0014) * (z < 0.02)); b.lay(PALE, 0.75 * b.stitch(d2 + 0.005, y, 0.0065) * (z < 0.02))
    f = (z > 0.0) * ss(0.030, 0.026, np.abs(x)) * (y > 0.078); b.lay(0x6A361C, 0.75 * f); b.lay(D, 0.9 * (z > 0) * band(np.abs(x) - 0.0285, 0.0014) * (y > 0.078) * (d < 0)); b.lay(PALE, 0.7 * (z > 0) * b.stitch(np.abs(x) - 0.0335, y - z * 0.6, 0.0065) * (y > 0.078) * (d < -0.004))
    q = (y - z * 0.45 - 0.045) / 0.0165; lace = (np.abs((q + np.abs(x) * 16) % 1 - 0.5) < 0.24) * (np.abs(x) < 0.024) * f * (d < -0.008); b.lay(0x3A1C10, 0.6 * (np.abs((q + np.abs(x) * 16) % 1 - 0.5) < 0.36) * (np.abs(x) < 0.026) * f * (d < -0.006)); b.lay(0xC99A62, 0.95 * lace)
    for y0, w in ((0.128, 0.004), (0.146, 0.003), (0.112, 0.003)): b.lay(D, 0.6 * band(y - y0 - 0.006 * wave(al * 60 + y0 * 90), w) * (np.abs(al) > 0.045))
    s = wear(b, 26, 0.54, 0.60, 1, (1, 1, 0.6)); b.lay(0xCE9460, 0.75 * s * ss(0.085, 0.130, z) * ss(0.045, 0.060, y)); b.lay(L, 0.55 * wear(b, 34, 0.60, 0.66, 2) * (y < 0.10)); b.done()
    b = cv.on('topL'); v = b.v; b.lay(D, 0.8 * ss(0.16, 0.02, v)); b.lay(L, 0.8 * band(v - 0.27, 0.05)); b.lay(PALE, 0.8 * (np.abs((b.u * 46) % 1 - 0.5) < 0.30) * band(v - 0.70, 0.016)); b.lay(D, 0.6 * band(v - 0.80, 0.02)); b.lay(L, 0.6 * wear(b, 24, 0.58, 0.64, 0) * ss(0.2, 0.35, v)); b.lay(D, 0.45 * ss(0.44, 0.36, b.noise(16, 1, (1, 0.25, 1)))); b.done()
    b = cv.on('soleL'); v = b.v; g = np.abs((b.u * 22) % 1 - 0.5); b.lay(0x2E2428, 0.85 * (g < 0.10) * (v < 0.72) * (v > 0.2)); b.lay(0x9A8880, 0.7 * band(v - 0.80, 0.05)); b.lay(0x3C3032, ss(0.30, 0.18, v)); b.done()


def leather(cv):
    D, L = 0x431F11, 0xB06B3B
    b = cv.on('pack', chart=True); v = b.v; x, y = np.abs(b.x), b.y; n = wear(b, 18, 0.55, 0.62, 0); b.lay(0x8F4F2C, 0.45 * ss(0.10, 0.03, x) * ss(1.05, 1.12, y)); b.lay(L, 0.55 * n * ss(0.07, 0.10, x)); b.lay(L, 0.35 * wear(b, 40, 0.60, 0.65, 2)); b.done()
    for nm, c, h in (('packflap', fit_y(1.145), (0.110, 0.056)), ('pack', fit_y(1.085), (0.106, 0.108))):
        b = cv.on(nm); own = cv.names[cv.part[b.m]] == nm; qx, qy = np.abs(b.x) - h[0] + 0.030, np.abs(b.y - c) - h[1] + 0.030; d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - 0.030; al = np.where(qx > qy, b.y, b.x); k = own * (b.n[:, 2] < -0.1); b.lay(PALE, 0.85 * k * b.stitch(d + 0.0125, al, 0.0095, 0.0011)); b.lay(D, 0.5 * k * band(d + 0.0155, 0.0010)); b.lay(L, 0.55 * own * band(d + 0.001, 0.004)); b.done()
    b = cv.on('packflap')
    for s in (1, -1): d = np.hypot(b.x - s * 0.078, b.y - fit_y(1.112)); k = b.n[:, 2] < -0.1; b.lay(0x5A3510, k * (1 - ss(0.0058, 0.0068, d))); b.lay(0xE6B03A, k * (1 - ss(0.0044, 0.0054, d)))
    b.done()
    b = cv.on('pouch', chart=True); v = np.where(b.v > 0.56, (b.v - 0.57) / 0.43, b.v / 0.55); b.lay(PALE, 0.8 * (np.abs((b.u * 34) % 1 - 0.5) < 0.3) * band(v - 0.24, 0.018)); b.lay(L, 0.6 * band(v - 0.12, 0.05)); b.lay(L, 0.5 * wear(b, 34, 0.57, 0.63, 1)); b.done()
    b = cv.on('strap', chart=True); w = (b.v - 0.5) / 0.45; k = b.v > 0.49; b.lay(PALE, 0.85 * k * (np.abs((b.u * 74) % 1 - 0.5) < 0.31) * np.maximum(band(w - 0.33, 0.028), band(w - 0.67, 0.028))); b.lay(D, 0.7 * k * np.maximum(ss(0.24, 0.10, w), ss(0.76, 0.90, w))); b.lay(0x874A2A, 0.45 * k * band(w - 0.5, 0.12)); b.done()
    b = cv.on('belt'); v = b.v; b.lay(D, 0.75 * np.maximum(ss(0.34, 0.2, v), ss(0.72, 0.86, v))); b.lay(L, 0.5 * band(v - 0.40, 0.035)); b.lay(PALE, 0.6 * (np.abs((b.u * 80) % 1 - 0.5) < 0.3) * band(v - 0.66, 0.022)); b.done()
    b = cv.on('gold', chart=True); b.lay(0xFFE595, 0.35 * ss(0.2, 0.9, b.n[:, 1])); b.done()
    b = cv.on('band'); v = b.v / 0.6; t = b.u * 7; b.lay(0x8E5714, 0.8 * np.maximum(band(v - 0.36, 0.018), band(v - 0.68, 0.018))); k = ss(0.38, 0.40, v) * ss(0.66, 0.64, v); b.lay(0x9A6119, 0.85 * k * band(v - 0.52 - 0.075 * wave(t * 6.283), 0.020)); b.lay(0x9A6119, 0.8 * k * (1 - ss(0.022, 0.032, np.hypot((t * 2 % 1 - 0.5) * 0.12, v - 0.52 + 0.05 * np.sign(wave(t * 6.283)))))); b.lay(0x5A3510, ss(0.14, 0.02, v)); b.done()
    b = cv.on('rope'); s = (b.u * 2 + b.v * 16) % 1; b.lay(0xA07F50, 0.85 * band(s - 0.5, 0.13)); b.lay(0xF3E2BC, 0.6 * band(s - 0.15, 0.13)); b.done()
    b = cv.on('bedroll'); yc, zc = fit_y(1.238), -0.160; r_ = np.hypot(b.y - yc, b.z - zc); a = np.arctan2(b.y - yc, b.z - zc); end = np.abs(b.x) > 0.1445; q = (r_ / 0.0098 - a / 6.283) % 1; b.lay(0x8E744C, 0.9 * end * band(q - 0.5, 0.11)); b.lay(0xC5AA7C, 0.6 * (~end) * ss(0.42, 0.34, b.noise(44, 1, (0.18, 1, 1)))); b.lay(0xC5AA7C, 0.55 * end * ss(0.40, 0.50, r_ / 0.0465) * 0.6); b.done()


def paint(cv, ao=None):
    for ch, c in BASE.items(): cv.on(ch, chart=True).fill(c).done()
    for f in (skin, hair, shirt, scarf, shorts, boots, leather): f(cv)
    if ao is None: return
    a = np.repeat(np.repeat(ao, cv.S // len(ao), 0), cv.S // len(ao), 1); k = ss(0.94, 0.22, a) * (cv.part >= 0)
    face = cv.on('head').m; k = np.where(face, k * 0.55, k * 0.85)
    # a corner goes darker and richer: pale cloth to warm sand, skin to red, dark leather to plum
    Y = cv.C.mean(2, keepdims=True); t = np.clip((Y - 0.30) / 0.45, 0, 1); tint = np.array([0.56, 0.42, 0.46]) * (1 - t) + np.array([0.76, 0.63, 0.55]) * t
    cv.C = (cv.C * (1 - k[..., None] * (1 - tint))).astype(np.float32)
