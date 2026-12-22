"""lumen_paint.py: what Elder Lumen is painted with (docs/v3/art/cast/lumen.jpg). Lamps sewn in gold round every hem."""
import numpy as np

from cast_paint import BARE, LEATHER, PAINT, fill, hair, skin
from hero_paint import band, fit_p, folds
from paint import curve, ss

N, ND, NL, T, TD, GLOW = 0x4C3076, 0x33204F, 0x6C4A9C, 0xD99A3A, 0x8E5B22, 0xFFD668


def lamp(b, x, y, k, h=0.050):
    """one lamp, sewn: a round belly, a neck, a flame, a scroll each side; (0, 0) is its foot, h its height"""
    q, p = x / h, y / h; t = np.clip(p, 0.001, 0.999); belly = np.abs(q) / (0.40 * np.sin(np.pi * t ** 0.62) ** 0.9 * (1 - 0.30 * t) + 1e-3) + 9 * ((p <= 0.0) | (p >= 1.0)); b.lay(T, k * (belly < 1.0)); b.lay(GLOW, k * ss(0.72, 0.58, belly) * (p > 0.12) * (p < 0.80)); b.lay(0xFFF3BE, k * ss(0.9, 0.5, np.hypot(q / 0.17, (p - 0.34) / 0.18))); b.lay(T, k * (np.abs(q) < 0.24) * band(p + 0.02, 0.045)); b.lay(GLOW, k * (np.hypot(q / 0.07, (p - 1.10) / 0.09) < 1))
    for s in (1, -1): b.lay(T, k * b.stroke(curve((s * 0.44, 0.10), (s * 0.62, 0.34), (s * 0.50, 0.62), (s * 0.40, 0.48)), [0.05, 0.05, 0.03], q, p))


def lamps(b, X, Y, k, pitch, h, y0):
    """a row of them"""
    lamp(b, ((X / pitch) % 1 - 0.5) * pitch, Y - y0, k, h)


def scroll(b, X, Y, k, pitch, a=0.006, w=0.0013):
    """a running wave with a curl in it"""
    q = (X / pitch) % 1; b.lay(T, k * band(Y - a * np.sin(q * 2 * np.pi), w)); b.lay(T, k * band(np.hypot((q - 0.25) * pitch, Y + a * 0.1) - a * 0.55, w * 0.8)); b.lay(T, k * band(np.hypot((q - 0.75) * pitch, Y - a * 0.1) - a * 0.55, w * 0.8))


def lumen(cv):
    c = dict(skin=0x84B2A9, warm=0x7F9BAA, deep=0x5F8388, light=0xB0CABD, hroot=0x8FA79C, hdark=0xB4C8B8, hlight=0xEFFAE6, htip=0xE4F2DC, hridge=0xF8FFEE); s_ = c['skin']; r = np.random.default_rng(27)
    fill(cv, dict(LEATHER, head=s_, ear=0x7FAAA6, neck=s_, arm=s_, hand=s_, foot=s_, lobe=s_, fin=0xE9A93C, hair=0xD6E6D2, pony=0xD6E6D2, scalp=0x9DB4A8, shirt=N, slv=N, robe=N, cape=N, mantle=N, belt=0xE8A83A, sash=0xE8A83A, sole=0x5A3A30, strap=0x6A3E2C, wood=0xC9A98A, gold=0xDDA23A, glass=0xFFC04A))
    skin(cv, c, legs=False); hair(cv, c); hair(cv, c, 'pony', 3, 1.6)
    b = cv.on('scalp'); n = cv.noise(b.u * 60, b.v * 3 + b.u * 6, 1); b.lay(0xD2E2D2, 0.7 * ss(0.10, 0.5, b.v)); b.lay(0x93AA9E, 0.6 * ss(0.5, 0.38, n)); b.done()
    # ---- the lights in the skin: a crown of them on the brow, a few under each eye
    b = cv.on('head'); x, ax, y, f = b.x, np.abs(b.x), b.y, (b.z > 0.02).astype(float); b.lay(c['deep'], 0.35 * f * np.exp(-(((ax - 0.040) / 0.026) ** 2 + ((y - 1.549) / 0.008) ** 2)))
    for px, py, R in ((0, 1.5700, 0.0036), (0, 1.5835, 0.0046), (0, 1.5985, 0.0034), (0.0095, 1.5765, 0.0028), (0.0125, 1.5905, 0.0036), (0.0225, 1.5835, 0.0027), (0.0245, 1.5980, 0.0032), (0.0360, 1.5920, 0.0022), (0.0270, 1.4985, 0.0026), (0.0355, 1.4935, 0.0038), (0.0460, 1.4950, 0.0042), (0.0560, 1.5000, 0.0032), (0.0410, 1.4860, 0.0022), (0.0520, 1.4870, 0.0025)):
        d = np.hypot(ax - px, y - py); b.lay(0xD9B45C, 0.45 * f * ss(R * 2.1, R * 0.9, d)); b.lay(0xFFD45E, f * ss(R * 1.12, R * 0.90, d)); b.lay(0xFFF6CC, f * ss(R * 0.60, R * 0.30, np.hypot(ax - px + R * 0.15, y - py - R * 0.2)))
    b.done()
    b = cv.on('fin0'); b.lay(c['deep'], 0.5 * ss(0.4, -0.5, b.n[:, 1])); b.lay(0xE9A93C, 0.55 * ss(0.70, 1.0, b.v)); b.done()
    b = cv.on('fin1', 'fin2'); q = np.abs(np.cos(b.u * np.pi * 3)); b.lay(0xC98426, 0.60 * ss(0.70, 1.0, b.v)); b.lay(0xFFD884, 0.70 * ss(0.75, 0.1, q) * ss(0.95, 0.3, b.v)); b.lay(0xA8651C, 0.80 * ss(0.972, 0.992, q)); b.lay(s_, 0.8 * ss(0.14, 0.0, b.v)); b.lay(0x5A3420, 0.9 * ss(0.945, 0.975, b.v)); b.done()
    # ---- purple cloth: long folds, and gold where it ends
    b = cv.on('robe'); u, v, y = b.u, b.v, b.y; X = u * 1.40; O = (v < 0.945).astype(float); th = u * 2 * np.pi; w = np.sin(th * 9 + 0.4)
    b.lay(ND, 0.60 * O * ss(-0.25, -0.95, w) * ss(0.93, 0.70, y)); b.lay(NL, 0.40 * O * ss(0.45, 1.0, w) * ss(0.93, 0.70, y))
    for i in range(22): x0 = i / 22 + r.uniform(-0.012, 0.012); h = r.uniform(0.12, 0.34); b.lay(ND, 0.75 * O * b.stroke(curve((x0, 0.985), (x0 + 0.004, 0.985 - h * 0.5), (x0 + r.uniform(-0.01, 0.01), 0.985 - h)), [0.0055, 0.0055, 0.0008], u, y, 0.9))
    # open down the front over a pale under-robe, both edges bound
    sx = np.where(u > 0.5, u - 1, u) * 1.40; e = np.interp(y, [0.14, 0.45, 0.80, 0.94], [0.047, 0.036, 0.017, 0.002]); d = np.abs(sx) - e; b.lay(0xD2B4AC, O * (d < 0)); b.lay(0xA88594, 0.75 * O * (d < 0) * ss(-0.016, -0.002, d)); b.lay(0xAE8C98, 0.7 * O * (d < 0) * ss(0.30, 0.9, np.abs(np.sin(sx * 150 + y * 3))) * 0.6); b.lay(T, O * band(d - 0.0045, 0.0042)); b.lay(TD, 0.8 * O * band(d - 0.0100, 0.0011)); b.lay(ND, 0.7 * O * (d < 0) * band(d + 0.0006, 0.0012))
    K = O * (d > 0.012); Y = y - 0.140 - 0.010 * np.cos(th * 9 + 0.4) * ss(0.30, 0.16, y); b.lay(ND, 0.45 * K * (Y < 0.105)); b.lay(T, K * band(Y - 0.0055, 0.0050)); b.lay(T, K * band(Y - 0.0200, 0.0016)); b.lay(T, K * band(Y - 0.1050, 0.0018)); lamps(b, X, Y, K, 1.40 / 15, 0.062, 0.027); scroll(b, X, Y - 0.121, K, 1.40 / 30, 0.0065); b.lay(0x21143A, 1 - O); b.done()
    b = cv.on('cape'); v, x, y = b.v, b.x, b.y; O = (v < 0.972).astype(float); hw = np.interp(y, [0.47, 0.56, 0.76, 1.0, 1.24], [0.215, 0.208, 0.188, 0.164, 0.130]); q = x / hw; y1 = 0.560 - 0.085 * (1 - q * q); Y = y - y1
    for i in range(9): x0 = (i / 8 - 0.5) * 1.7 + r.uniform(-0.05, 0.05); h = r.uniform(0.25, 0.55); b.lay(ND, 0.70 * O * b.stroke(curve((x0, 1.15), (x0 * 1.02, 1.15 - h * 0.5), (x0 + r.uniform(-0.06, 0.06), 1.15 - h)), [0.050, 0.040, 0.006], q, y, 0.9, 1.0)); b.lay(NL, 0.40 * O * b.stroke(curve((x0 + 0.09, 1.10), (x0 + 0.10, 1.10 - h * 0.5), (x0 + 0.06, 1.10 - h)), [0.03, 0.03, 0.004], q, y, 0.9, 1.0))
    b.lay(T, O * band(Y - 0.004, 0.0052)); b.lay(T, 0.95 * O * band(Y - 0.0520, 0.0018)); scroll(b, q * 0.21, Y - 0.029, O * (np.abs(q) < 0.96), 0.0525, 0.0090, 0.0016); b.lay(T, O * band(np.abs(q) - 0.985, 0.020)); b.lay(0x2A1A44, 1 - O); b.done()
    b = cv.on('mantle'); u, v, x, y = b.u, b.v, b.x, b.y; O = (v < 0.958).astype(float); X = u * 1.55; b.lay(ND, 0.85 * O * ss(0.10, 0.0, v)); b.lay(ND, 0.75 * O * np.exp(-((v - 0.37) / 0.035) ** 2)); b.lay(NL, 0.45 * O * np.exp(-((v - 0.20) / 0.05) ** 2))
    for i in range(13): u0 = i / 13 + r.uniform(-0.02, 0.02); b.lay(ND, 0.65 * O * b.stroke(curve((u0, 0.38), (u0 + 0.012, 0.55), (u0 + r.uniform(-0.02, 0.02), 0.78)), [0.0085, 0.0070, 0.001], u, v, 0.9)); b.lay(NL, 0.40 * O * b.stroke(curve((u0 + 0.018, 0.42), (u0 + 0.028, 0.56), (u0 + 0.02, 0.74)), [0.005, 0.005, 0.001], u, v, 0.9))
    for i in range(8): u0 = i / 8 + r.uniform(-0.03, 0.03); b.lay(ND, 0.6 * O * b.stroke(curve((u0, 0.10), (u0 + 0.03, 0.20), (u0 + 0.075, 0.30)), [0.004, 0.020, 0.003], u, v, 0.9))
    b.lay(T, O * band(v - 0.930, 0.024)); b.lay(T, 0.95 * O * band(v - 0.765, 0.0085)); scroll(b, X, (v - 0.845) * 0.17, O, 1.55 / 34, 0.0062, 0.0014); b.lay(T, 0.9 * O * band(v - 0.012, 0.012)); b.lay(0x2A1A44, 1 - O); b.done()
    b = cv.on('slv'); u, v = b.u, b.v; O = (v < 0.845).astype(float); X = u * 0.52
    for i in range(9): u0, v0 = i / 9 + r.uniform(-0.03, 0.03), r.uniform(0.12, 0.42); q = curve((u0, v0 - 0.05), (u0 + 0.06, v0 + 0.04), (u0 + 0.14, v0 + 0.16)); b.lay(ND, 0.75 * O * b.stroke(q, [0.004, 0.020, 0.003], u, v, 0.9)); b.lay(NL, 0.45 * O * b.stroke(q + np.array([0.0, -0.035]), [0.003, 0.014, 0.002], u, v, 0.9))
    Y = (0.840 - v) * 0.33; b.lay(ND, 0.45 * O * (Y < 0.068)); b.lay(T, O * band(Y - 0.0050, 0.0050)); b.lay(T, O * band(Y - 0.0680, 0.0017)); lamps(b, X, Y, O, 0.52 / 7, 0.041, 0.016); b.lay(0x2A1A44, 1 - O); b.done()
    b = cv.on('shirt'); b.lay(ND, 0.5 * ss(1.24, 1.30, fit_p(b.y))); b.done()
    # ---- silk
    D, L = 0xB06F1E, 0xFFD27A; b = cv.on('belt'); n = cv.noise(b.u * 10, b.v * 5 + b.u * 9, 2); b.lay(D, 0.75 * ss(0.44, 0.34, n)); b.lay(L, 0.6 * ss(0.60, 0.70, n)); b.lay(D, 0.8 * np.maximum(ss(0.12, 0.0, b.v), ss(0.90, 1.0, b.v)))
    for v0 in (0.38, 0.62): b.lay(D, 0.7 * band(b.v - v0 - 0.05 * np.sin(b.u * 25 + v0 * 9), 0.022))
    b.done()
    b = cv.on('sash', 'knot0'); n = cv.noise(b.u * 6, b.v * 5 + b.u * 2, 1); b.lay(D, 0.70 * ss(0.42, 0.34, n)); b.lay(L, 0.55 * ss(0.62, 0.70, n))
    for v0 in (0.48, 0.88): b.lay(0xA3601A, 0.8 * band(b.v - v0 + 0.018, 0.006))
    b.done(); b = cv.on('sash2', 'sash3'); b.lay(0xA3601A, 0.6 * (np.abs((b.u * 12) % 1 - 0.5) < 0.18)); b.done()
    b = cv.on('sandal'); b.lay(T, np.maximum(band(b.v - 0.2, 0.04), band(b.v - 0.8, 0.04))); b.done()
    # ---- driftwood, and a light
    b = cv.on('claw0', 'claw1'); u, v = b.u, b.v; n = cv.noise(u * 7, v * 9, 1) * 0.5 + cv.noise(u * 16 + v * 5, v * 26, 2) * 0.5; b.lay(0x8E6A54, 0.80 * ss(0.47, 0.37, n)); b.lay(0xE9D2B4, 0.65 * ss(0.56, 0.66, n))
    for i in range(9): u0, v0 = r.random(), i / 9 + r.uniform(0, 0.06); d = np.hypot((u - u0) * 0.09, (v - v0) * 1.7); b.lay(0x7A5644, 0.8 * band(d - 0.011, 0.0026)); b.lay(0x7A5644, 0.8 * (d < 0.0042))
    b.done(); b = cv.on('gold', chart=True); b.lay(0xFFE595, 0.35 * ss(0.2, 0.9, b.n[:, 1])); b.done()
    b = cv.on('claw5'); b.lay(0xFFE79A, 0.90 * np.exp(-((b.v - 0.52) / 0.16) ** 2)); b.lay(0xE88A24, 0.7 * np.maximum(ss(0.16, 0.0, b.v), ss(0.84, 1.0, b.v))); b.done()


PAINT['lumen'] = lumen
BARE['lumen'] = ('hair', 'scalp', 'pony', 'gold', 'glass', 'foot', 'strap', 'fin', 'lobe')
