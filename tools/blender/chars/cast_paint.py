"""cast_paint.py: what the cast is painted with (the pictures: docs/v3/art/cast/). Kit's own brushes (hero_paint.py), other
colours and other clothes. A brush reads places in the drawing's space (Body.draft), whoever wears it.
"""
import numpy as np

from hero_paint import GOLDEN, band, fit_p, folds, wave, wear
from paint import Brush, curve, ss

LEATHER = dict(boot=0x7F4526, boottop=0x8C4F2C, sole=0x6E5C56, belt=0x7C4423, gold=0xE6B03A)


# ---- what everybody has: skin, hair, leather. `c` holds the colours of one person
def skin(cv, c, legs=True):
    """c: skin, warm (where blood shows), deep (creases and shade), light"""
    W, Dp, Lt = c['warm'], c['deep'], c['light']
    b = cv.on('head'); y, x = b.y, np.abs(b.x); b.lay(W, 0.30 * ss(1.4515, 1.4325, y) * ss(0.02, 0.06, b.z)); b.lay(Dp, 0.30 * ss(0.057, 0.090, x) * ss(1.551, 1.475, y)); b.done()
    b = cv.on('ear'); b.lay(Dp, 0.8 * b.stroke([(0.75, 0.25), (0.75, 0.75)], 0.13, aspect=1.0)); b.done()
    b = cv.on('neck'); y, x, z = fit_p(b.y), b.x, b.z; f = ss(0.0, 0.03, z); b.lay(Dp, 0.8 * ss(1.418, 1.452, y + np.abs(x) * 0.35))
    for s in (1, -1):
        b.lay(Dp, 0.65 * f * b.stroke(curve((s * 0.010, 1.3435), (s * 0.034, 1.351), (s * 0.066, 1.357)), [0.0030, 0.0036, 0.001], x, y)); b.lay(Lt, 0.6 * f * b.stroke(curve((s * 0.014, 1.350), (s * 0.036, 1.358), (s * 0.062, 1.363)), [0.0015, 0.003, 0.001], x, y)); b.lay(Dp, 0.4 * f * b.stroke(curve((s * 0.036, 1.425), (s * 0.022, 1.38), (s * 0.008, 1.347)), [0.001, 0.004, 0.002], x, y))
    b.done()
    b = cv.on('arm'); v = b.v; b.lay(W, 0.42 * np.exp(-((v - 0.40) / 0.09) ** 2) * ss(0.2, -0.8, b.n[:, 2])); b.lay(Lt, 0.45 * np.exp(-((v - 0.60) / 0.14) ** 2) * ss(0.35, 0.95, b.n[:, 2])); b.done()
    if legs: b = cv.on('leg'); y = fit_p(b.y); a = b.x - 0.0945; b.lay(Lt, 0.40 * np.exp(-(a / 0.012) ** 2) * ss(0.30, 0.36, y) * ss(0.47, 0.43, y) * (b.n[:, 2] > 0)); b.done()
    b = cv.on('palm', 'index', 'fingers', 'thumb'); b.lay(W, 0.40 * ss(0.80, 0.97, b.v)); b.lay(W, 0.35 * np.exp(-((b.v - 0.44) / 0.05) ** 2)); b.done()


def hair(cv, c, chart='hair', slots=6, along=1.0):
    """c: hroot, hdark, hlight, htip, hridge: strands along each lock, dark at the root, a bright ridge"""
    b = cv.on(chart, chart=True); q = b.u * slots; slot = np.floor(q); lu = q - slot; v = b.v; mid = np.abs(lu - 0.5) * 2; n = cv.noise(lu * 7 + slot * 11, v * 1.6 * along + slot * 3, 0) * 0.6 + cv.noise(lu * 17 + slot * 5, v * 2.2 * along + 7, 1) * 0.4
    b.lay(c['hroot'], 0.85 * ss(0.34, 0.02, v)); b.lay(c['hdark'], 0.70 * ss(0.50, 0.40, n)); b.lay(c['hlight'], 0.65 * ss(0.56, 0.64, n) * ss(0.2, 0.5, v)); b.lay(c['htip'], 0.45 * ss(0.62, 1.0, v)); b.lay(c['hridge'], 0.55 * ss(0.90, 0.99, mid) * ss(0.12, 0.4, v)); b.lay(c['hroot'], 0.60 * ss(0.62, 0.35, mid)); b.done()


def leather(cv, D=0x4A2413, L=0xB4713F, T=0xD9A25E):
    """boots with a turned top, a strap belt, gold"""
    b = cv.on('bootL'); x, y, z = b.x - 0.100, b.y, b.z; al = np.arctan2(x, z - 0.03) * 0.06; b.lay(D, 0.55 * ss(0.050, 0.030, y)); d = z - 0.112 + (y - 0.05) * 0.55 + x * x * 5; b.lay(D, 0.9 * band(d, 0.0016) * (y < 0.115)); b.lay(T, 0.8 * b.stitch(d - 0.0055, x, 0.0065) * (y < 0.115))
    d2 = np.hypot(z + 0.090, (y - 0.035) / 1.25) - 0.066; b.lay(D, 0.85 * band(d2, 0.0014) * (z < 0.02)); b.lay(T, 0.75 * b.stitch(d2 + 0.005, y, 0.0065) * (z < 0.02))
    for y0, w in ((0.128, 0.004), (0.146, 0.003), (0.112, 0.003)): b.lay(D, 0.6 * band(y - y0 - 0.006 * wave(al * 60 + y0 * 90), w))
    b.lay(L, 0.7 * wear(b, 26, 0.54, 0.60, 1, (1, 1, 0.6)) * ss(0.085, 0.130, z) * ss(0.045, 0.060, y)); b.done()
    b = cv.on('topL'); v = b.v; b.lay(D, 0.8 * ss(0.16, 0.02, v)); b.lay(L, 0.8 * band(v - 0.27, 0.05)); b.lay(D, 0.6 * band(v - 0.80, 0.02)); b.lay(L, 0.6 * wear(b, 24, 0.58, 0.64, 0) * ss(0.2, 0.35, v)); b.lay(D, 0.45 * ss(0.44, 0.36, b.noise(16, 1, (1, 0.25, 1)))); b.done()
    b = cv.on('soleL'); v = b.v; g = np.abs((b.u * 22) % 1 - 0.5); b.lay(0x2E2428, 0.85 * (g < 0.10) * (v < 0.72) * (v > 0.2)); b.lay(0x9A8880, 0.7 * band(v - 0.80, 0.05)); b.lay(0x3C3032, ss(0.30, 0.18, v)); b.done()
    b = cv.on('belt'); v = b.v; b.lay(D, 0.75 * np.maximum(ss(0.34, 0.2, v), ss(0.72, 0.86, v))); b.lay(L, 0.5 * band(v - 0.40, 0.035)); b.lay(T, 0.6 * (np.abs((b.u * 80) % 1 - 0.5) < 0.3) * band(v - 0.66, 0.022)); b.done()
    b = cv.on('gold', chart=True); b.lay(0xFFE595, 0.35 * ss(0.2, 0.9, b.n[:, 1])); b.done()


def plain_band(cv):
    b = cv.on('band'); v = b.v / 0.6; b.lay(0x8E5714, 0.8 * np.maximum(band(v - 0.36, 0.018), band(v - 0.68, 0.018))); b.lay(0xF6CF66, 0.7 * band(v - 0.55, 0.05)); b.lay(0x5A3510, ss(0.14, 0.02, v)); b.done()


def kerchief(cv):
    D, L = 0x8E141F, 0xE8483F; b = cv.on('tie', 'kerchief'); n = cv.noise(b.u * 9, b.v * 14 + b.u * 5, 2); b.lay(D, 0.75 * ss(0.44, 0.36, n)); b.lay(L, 0.6 * ss(0.62, 0.70, n)); b.done()
    b = cv.on('tail'); w = np.where(b.v > 0.805, (b.v - 0.82) / 0.17, (b.v - 0.62) / 0.17); u = b.u
    for u0, k in ((0.10, 1), (0.30, 0.8), (0.58, 1), (0.80, 0.8)): b.lay(D, 0.75 * k * b.stroke(curve((u0, 0.0), (u0 + 0.03, 0.4), (u0 - 0.02, 0.85)), [0.055, 0.040, 0.006], u, w, 0.9, 1.0)); b.lay(L, 0.5 * k * b.stroke(curve((u0 + 0.09, 0.05), (u0 + 0.11, 0.4), (u0 + 0.05, 0.8)), [0.03, 0.03, 0.004], u, w, 0.9, 1.0))
    b.lay(D, 0.8 * ss(0.10, 0.0, w)); b.done()
    b = cv.on('knot'); b.lay(D, 0.6 * ss(0.45, 0.35, cv.noise(b.u * 40, b.v * 9, 1))); b.lay(L, 0.4 * ss(0.3, 0.9, b.n[:, 1])); b.done()


def shade(cv, ao, bare=()):
    """what lies in a corner goes darker and richer; `bare` charts are left alone: many pieces wear one patch of them, so one piece's corner would show on all"""
    if ao is None: return
    a = np.repeat(np.repeat(ao, cv.S // len(ao), 0), cv.S // len(ao), 1); k = ss(0.94, 0.22, a) * (cv.part >= 0); k = np.where(cv.on('head').m, k * 0.55, k * 0.85); k = np.where(cv.on(*bare, chart=True).m, 0, k) if bare else k
    Y = cv.C.mean(2, keepdims=True); t = np.clip((Y - 0.30) / 0.45, 0, 1); tint = np.array([0.56, 0.42, 0.46]) * (1 - t) + np.array([0.76, 0.63, 0.55]) * t; cv.C = (cv.C * (1 - k[..., None] * (1 - tint))).astype(np.float32)


def fill(cv, base):
    for ch, c in base.items(): cv.on(ch, chart=True).fill(c).done()


# ---------------------------------------------------------------------------------------------------------- Marin
KITS = dict(skin=0xEFA772, warm=0xE8906A, deep=0xD5855B, light=0xF8BC8E, hroot=0x5E2A14, hdark=0x6E3417, hlight=0xA7602C, htip=0xB06A33, hridge=0xB9743A)


def marin(cv):
    c = KITS; s_ = c['skin']; fill(cv, dict(LEATHER, head=s_, ear=0xE9996A, neck=s_, arm=s_, hand=s_, leg=s_, hair=0x87451F, scalp=0x5A2A14, pony=0x87451F, shirt=0x5A786B, sleeve=0xA8A88A, collar=0x638173, trousers=0x413C5A, hem=0x9A8F9C, scarf=0xC9262B))
    skin(cv, c); hair(cv, c); hair(cv, c, 'pony', 2, 2.2); leather(cv); plain_band(cv); kerchief(cv)
    b = cv.on('scalp'); n = cv.noise(b.u * 60, b.v * 3 + b.u * 6, 1); b.lay(0x87451F, 0.75 * ss(0.10, 0.5, b.v)); b.lay(0x6E3417, 0.6 * ss(0.5, 0.38, n)); b.lay(0xA7602C, 0.45 * ss(0.6, 0.7, n)); b.done()
    # a year without sleep: soft plum under the eyes
    b = cv.on('head'); ax = np.abs(b.x); q = np.hypot((ax - 0.040) / 0.026, (b.y - 1.4985) / 0.0085); b.lay(0xB86A5C, 0.50 * ss(1.15, 0.35, q) * (b.z > 0.02)); b.done()
    # ---- the shirt: sea green, sun-worn, a yoke across the back, buttons down the front
    D, L, T = 0x35514A, 0x7F9E8E, 0xB9C6A8; r = np.random.default_rng(11)
    b = cv.on('shirt'); a = np.arctan2(b.x, b.z + 0.006); X, Y = a * 0.13, fit_p(b.y); torso = b.u < 0.625; k = torso.astype(float); st = []
    for i in range(15): x0 = (i / 15 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.045, 0.11); st.append(([(x0, 1.030), (x0 + r.uniform(-0.006, 0.006), 1.045 + h * 0.4), (x0 + r.uniform(-0.022, 0.022), 1.045 + h)], [0.0062, 0.0050, 0.0008]))
    for s in (1, -1): st += [([(s * 0.150, 1.262), (s * 0.110, 1.225), (s * 0.060, 1.205)], [0.006, 0.005, 0.001]), ([(s * 0.165, 1.200), (s * 0.125, 1.170), (s * 0.070, 1.160)], [0.006, 0.006, 0.001]), ([(s * 0.245, 1.262), (s * 0.290, 1.205), (s * 0.350, 1.165)], [0.007, 0.006, 0.001]), ([(s * 0.050, 1.190), (s * 0.052, 1.130), (s * 0.040, 1.070)], [0.001, 0.005, 0.004])]
    m = b.c.copy(); folds(b, X, Y, st, D, L, 0.7); b.c = m * (1 - k[:, None]) + b.c * k[:, None]; f, bk = k * (b.z > 0), k * (b.z < -0.01)
    b.lay(D, 0.85 * f * band(b.x - 0.013, 0.0012) * ss(1.262, 1.256, Y)); b.lay(T, 0.8 * f * b.stitch(b.x - 0.0085, Y, 0.007) * ss(1.262, 1.254, Y)); yo = 1.318 - 0.10 * np.abs(b.x) ** 1.3; b.lay(D, 0.8 * bk * band(Y - yo, 0.0014)); b.lay(T, 0.7 * bk * b.stitch(Y - yo + 0.006, X, 0.007))
    for y0 in (1.225, 1.165, 1.105, 1.055): d = np.hypot(b.x, Y - y0); b.lay(0x8E5714, f * (1 - ss(0.0056, 0.0068, d))); b.lay(0xE6B03A, f * (1 - ss(0.0044, 0.0054, d)))
    # two flap pockets, a button on each
    px, py = np.abs(b.x) - 0.066, Y - 1.243; tip = 0.007 * (1 - np.clip(np.abs(px) / 0.026, 0, 1)); fl = (np.abs(px) < 0.026) * (py < 0.004) * (py > -0.019 - tip); b.lay(0x64836F, 0.8 * f * fl); e = np.maximum(np.abs(px) - 0.026, np.maximum(py - 0.004, -0.019 - tip - py)); b.lay(D, 0.9 * f * band(e, 0.0013)); b.lay(T, 0.7 * f * fl * b.stitch(e + 0.004, np.where(np.abs(px) > 0.024, Y, b.x), 0.006))
    bx = np.maximum(np.abs(px) - 0.024, -0.052 - py); b.lay(D, 0.7 * f * band(bx, 0.0011) * (py < -0.016)); d = np.hypot(px, py + 0.018); b.lay(0x8E5714, f * (1 - ss(0.0050, 0.0062, d))); b.lay(0xE6B03A, f * (1 - ss(0.0038, 0.0048, d)))
    s = (b.u > 0.638).astype(float); w = ((b.u - 0.64) % 0.18) / 0.17
    for i in range(7): u0, v0 = r.uniform(0, 1), r.uniform(0.25, 0.7); b.lay(D, 0.7 * s * b.stroke(curve((u0, 1.0), (u0 + r.uniform(-0.05, 0.05), (1 + v0) / 2), (u0 + r.uniform(-0.12, 0.12), v0)), [0.030, 0.026, 0.004], w, b.v, 0.9, 1.3))
    b.lay(L, 0.35 * k * wear(b, 30, 0.60, 0.68, 2)); b.done()
    b = cv.on('cuff'); v = b.v; b.lay(0x6E7460, ss(0.30, 0.0, v)); b.lay(0xC6C6A6, 0.6 * band(v - 0.46, 0.05)); b.lay(0x6E7460, 0.75 * band(v - 0.62, 0.012) * (np.abs((b.u * 40) % 1 - 0.5) < 0.32)); t = np.abs((b.u + 0.06) % 1 - 0.06) if False else np.abs(((b.u - 0.75 + 0.5) % 1) - 0.5); tab = (t < 0.050) * (v > 0.40); b.lay(0x5A786B, tab.astype(float)); b.lay(D, 0.9 * band(t - 0.050, 0.006) * (v > 0.40)); d = np.hypot(t * 0.38, (v - 0.70) * 0.10); b.lay(0x8E5714, 1 - ss(0.0105, 0.0120, d)); b.lay(0xE6B03A, 1 - ss(0.0080, 0.0095, d)); b.done()
    b = cv.on('collar'); v = b.v; b.lay(D, 0.7 * ss(0.30, 0.05, v)); b.lay(D, 0.5 * ss(0.84, 0.95, v)); b.lay(T, 0.75 * band(v - 0.735, 0.010) * (np.abs((b.u * 70) % 1 - 0.5) < 0.32)); b.done()
    # ---- sailor's trousers: navy gone violet, a seam down each front, salt at the knee
    D, L, T = 0x272139, 0x5F5979, 0x8F88A0; b = cv.on('trousers'); ax, x, y, z = np.abs(b.x), b.x, b.y, b.z; F, B = (b.n[:, 2] > 0.05).astype(float), (b.n[:, 2] < -0.05).astype(float)
    def lit(st, side):
        for q, w in st: b.lay(D, 0.75 * side * b.stroke(curve(*q), w, ax, y, 0.9)); w0 = max(w); b.lay(L, 0.40 * side * b.stroke(curve(*q) + np.array([w0 * 1.3, w0 * 0.6]), np.asarray(w) * 0.7, ax, y, 0.9))
    lit([([(0.004, 0.815), (0.045, 0.806), (0.095, 0.822)], [0.008, 0.006, 0.001]), ([(0.006, 0.800), (0.045, 0.772), (0.085, 0.760)], [0.008, 0.006, 0.001]), ([(0.012, 0.780), (0.034, 0.725), (0.040, 0.655)], [0.006, 0.006, 0.001]), ([(0.110, 0.970), (0.100, 0.930), (0.080, 0.895)], [0.004, 0.005, 0.001]), ([(0.036, 0.560), (0.070, 0.548), (0.104, 0.560)], [0.001, 0.007, 0.001]), ([(0.146, 0.540), (0.112, 0.516), (0.072, 0.520)], [0.007, 0.007, 0.001]), ([(0.030, 0.505), (0.066, 0.486), (0.108, 0.494)], [0.007, 0.007, 0.001]), ([(0.158, 0.492), (0.128, 0.468), (0.090, 0.466)], [0.007, 0.006, 0.001])], F)
    lit([([(0.004, 0.815), (0.045, 0.822), (0.100, 0.805)], [0.008, 0.006, 0.001]), ([(0.008, 0.795), (0.045, 0.765), (0.090, 0.758)], [0.008, 0.006, 0.001]), ([(0.040, 0.545), (0.080, 0.530), (0.128, 0.548)], [0.001, 0.008, 0.001]), ([(0.150, 0.520), (0.112, 0.500), (0.066, 0.506)], [0.007, 0.007, 0.001]), ([(0.034, 0.486), (0.080, 0.468), (0.120, 0.478)], [0.007, 0.007, 0.001])], B)
    b.lay(D, 0.9 * band(x, 0.0012) * ss(0.79, 0.81, y)); sd = z + 0.002; o = (ax > 0.06) * (b.n[:, 0] * np.sign(x) > 0.3); b.lay(D, 0.85 * o * band(sd, 0.0011)); b.lay(T, 0.55 * o * b.stitch(sd - 0.006, y, 0.0085)); fr = ax - 0.088 - 0.012 * ss(0.85, 0.45, y); b.lay(T, 0.55 * F * band(fr, 0.0009) * ss(0.93, 0.90, y))
    fly = 0.017 * np.sqrt(np.clip((y - 0.865) / 0.022, 0, 1)); b.lay(T, 0.7 * F * b.stitch(x - fly, y, 0.007) * ss(0.864, 0.868, y)); t = np.clip((y - 0.905) / 0.065, 0, 1); px = 0.118 - 0.042 * t; b.lay(D, 0.9 * F * band(ax - px, 0.0014) * ss(0.902, 0.906, y)); b.lay(T, 0.65 * F * b.stitch(ax - px + 0.005, y, 0.0075) * ss(0.902, 0.906, y))
    qx, qy = np.abs(ax - 0.062) - 0.034, np.abs(y - 0.892 + 0.10 * np.maximum(0.0, 0.034 - np.abs(ax - 0.062)) * (y < 0.892)) - 0.036; d = np.maximum(qx, qy); b.lay(D, 0.9 * B * band(d, 0.0013)); b.lay(T, 0.75 * B * b.stitch(d + 0.005, np.where(qx > qy, y, ax), 0.0075)); b.lay(L, 0.35 * wear(b, 26, 0.58, 0.66, 1) * ss(0.62, 0.50, y)); b.done()
    b = cv.on('hem'); v = b.v; b.lay(0x6C6272, 0.8 * ss(0.28, 0.05, v)); b.lay(0xBBB0BA, 0.6 * band(v - 0.42, 0.06)); b.lay(0x6C6272, 0.7 * band(v - 0.70, 0.012) * (np.abs((b.u * 44) % 1 - 0.5) < 0.3)); b.lay(0x7C7282, 0.6 * ss(0.44, 0.36, b.noise(18, 1, (1, 0.3, 1)))); b.done()


# ------------------------------------------------------------------------------------------------------ Nana Koa
def sprig(b, X, Y, x, y, a, size, col, k=1.0, n=3):
    """a printed spray of leaves: a stem from (x, y) at an angle, a leaf at its end and pairs down it"""
    ca, sa = np.cos(a), np.sin(a); at = lambda u, v: (x + (ca * u - sa * v) * size, y + (sa * u + ca * v) * size); m = b.stroke(curve(at(0, 0), at(0.35, 0.05), at(0.72, 0.0)), [0.020 * size, 0.016 * size, 0.010 * size], X, Y, 0.5)
    leaf = lambda u, v, r, l, w: b.stroke(curve(at(u, v), at(u + np.cos(r) * l * 0.5, v + np.sin(r) * l * 0.5 + 0.02), at(u + np.cos(r) * l, v + np.sin(r) * l)), np.array([0.018, w * 1.0, w * 1.28, w * 0.9, 0.004]) * size, X, Y, 0.35)
    m = np.maximum(m, leaf(0.68, 0.0, 0.0, 0.40, 0.085))
    for i in range(n):
        u = 0.16 + 0.24 * i
        for s in (1, -1): m = np.maximum(m, leaf(u, 0.0, s * 0.95, 0.34 - 0.03 * i, 0.075))
    b.lay(col, k * m)


def nana(cv):
    c = dict(skin=0xD28C5A, warm=0xD27248, deep=0xAC673F, light=0xE8AC78, hroot=0x857884, hdark=0x9F929B, hlight=0xE6DDDA, htip=0xD6CBCB, hridge=0xEFE8E2); s_ = c['skin']; CR = 0xF3D9AE
    fill(cv, dict(LEATHER, head=s_, ear=0xC97E50, neck=s_, arm=s_, hand=s_, leg=s_, foot=s_, hair=0xC9BEC0, scalp=0xB4A8AE, shirt=0xC2413A, sleeve=CR, dress=0xC2413A, apron=0xE6CDA2, tie=0xE6CDA2, belt=0xD9B06A, rope=0xE3BF7C, petal=0xD8322E, shell=0xFBF1DE, wood=0x8A4E2A, strap=0x5E3522, sole=0x5A3324, gold=0xF2B63A))
    skin(cv, c); hair(cv, c)
    b = cv.on('scalp', chart=True); n = cv.noise(b.u * 50, b.v * 3 + b.u * 6, 1); b.lay(0xA79DAA, 0.6 * ss(0.5, 0.38, n)); b.lay(0xE2DBDF, 0.5 * ss(0.6, 0.7, n)); b.done()
    # ---- sixty-eight years of smiling: a few soft lines, each one short
    b = cv.on('head'); x, ax, y, f = b.x, np.abs(b.x), b.y, (b.z > 0.02).astype(float); D, Lt = 0xA2562F, 0xE3A673
    def line(pts, w, k=0.7, col=D): b.lay(col, k * f * b.stroke(curve(*pts), w, ax, y, 0.8))
    line([(0.019, 1.4935), (0.030, 1.4830), (0.0335, 1.4660)], [0.0006, 0.0017, 0.0005], 0.75); line([(0.022, 1.4950), (0.034, 1.4850), (0.0385, 1.4690)], [0.0005, 0.0020, 0.0005], 0.40, Lt)
    line([(0.068, 1.5230), (0.074, 1.5265), (0.080, 1.5275)], [0.0012, 0.0010, 0.0004]); line([(0.068, 1.5180), (0.075, 1.5180), (0.081, 1.5160)], [0.0012, 0.0010, 0.0004]); line([(0.026, 1.5000), (0.042, 1.4955), (0.058, 1.4990)], [0.0004, 0.0012, 0.0004], 0.55)
    line([(0.006, 1.5880), (0.026, 1.5900), (0.046, 1.5860)], [0.0010, 0.0011, 0.0003], 0.45); line([(0.004, 1.5990), (0.022, 1.6010), (0.040, 1.5985)], [0.0010, 0.0010, 0.0003], 0.35)
    b.lay(0xD5683F, 0.45 * f * np.exp(-(((ax - 0.056) / 0.018) ** 2 + ((y - 1.492) / 0.012) ** 2)))
    for px, py in ((0.050, 1.500), (0.058, 1.505), (0.063, 1.497), (-0.052, 1.503), (-0.060, 1.498)): b.lay(0x9C5730, 0.55 * f * (1 - ss(0.0010, 0.0018, np.hypot(x - px, y - py))))
    b.done()
    # ---- the dress: coral, a woven trim at the crossed neck, a leaf print
    D, L = 0x8C2429, 0xDD6652; r = np.random.default_rng(21)
    b = cv.on('shirt'); a = np.arctan2(b.x, b.z + 0.006); X, Y = a * 0.13, fit_p(b.y); k = (b.u < 0.625).astype(float); st = []
    for i in range(13): x0 = (i / 13 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.03, 0.07); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.015, 0.015), 1.045 + h)], [0.0062, 0.0050, 0.0008]))
    for s in (1, -1): st += [([(s * 0.150, 1.262), (s * 0.110, 1.215), (s * 0.055, 1.190)], [0.007, 0.006, 0.001]), ([(s * 0.165, 1.205), (s * 0.128, 1.150), (s * 0.070, 1.120)], [0.007, 0.006, 0.001])]
    m = b.c.copy(); folds(b, X, Y, st, D, L, 0.6); b.c = m * (1 - k[:, None]) + b.c * k[:, None]; f = k * (b.z > 0)
    for x0, y0, an, sz in ((0.085, 1.120, 1.9, 0.105), (0.235, 1.130, 1.3, 0.110), (-0.225, 1.115, 1.6, 0.110), (0.345, 1.120, 1.8, 0.110), (-0.350, 1.150, 1.4, 0.100)): sprig(b, X, Y, x0, y0, an, sz, CR, k)
    # the crossed front: her left over her right, and the band round the neck
    q = (Y - 1.105) - (0.20 * b.x / 0.10) * -1.0; d = (b.x * 0.86 - (Y - 1.150) * 0.52); tr = f * (Y < 1.300) * (Y > 1.040); b.lay(CR, tr * band(d, 0.0105)); b.lay(0xB1413A, tr * (1 - ss(0.0030, 0.0042, np.abs(d - 0.0052 * wave(Y * 420))))); b.lay(D, 0.9 * tr * band(np.abs(d) - 0.0115, 0.0011)); del q
    e = np.interp(Y, fit_p(np.array([1.165, 1.205, 1.246, 1.286, 1.314])), [0.0, 0.15, 0.33, 0.55, 0.72]); d = (np.abs(a) - e) * 0.115; g = k * ss(1.225, 1.232, Y); hi = np.maximum(ss(0.025, 0.023, d) * (b.z > -0.01), ss(1.366, 1.372, Y)); b.lay(CR, g * hi); b.lay(0xB1413A, g * hi * (np.abs(((np.abs(X) * 90 + Y * 60) % 1) - 0.5) < 0.16)); b.lay(D, 0.8 * g * band(d - 0.0245, 0.0011) * (b.z > -0.01))
    s = (b.u > 0.638).astype(float); w = ((b.u - 0.64) % 0.18) / 0.17
    for u0, v0, an in ((0.18, 0.30, 1.2), (0.52, 0.42, 1.8), (0.84, 0.28, 1.4)): sprig(b, w * 0.30, b.v * 0.14, u0 * 0.30, v0 * 0.14 + 0.01, an, 0.075, CR, s, 2)
    b.done()
    b = cv.on('cuff'); v = b.v; b.lay(0xC9A878, ss(0.30, 0.0, v)); b.lay(0xB1413A, 0.8 * band(v - 0.62, 0.05) * (np.abs((b.u * 26) % 1 - 0.5) < 0.28)); b.done()
    b = cv.on('dress'); an = np.arctan2(b.x, b.z); X, Y = an * 0.19, b.y; hem = 0.398
    for i in range(18): x0 = (i / 18 - 0.5) * 1.19 + r.uniform(-0.01, 0.01); h = r.uniform(0.16, 0.40); c_ = curve((x0, 0.980), (x0 + r.uniform(-0.01, 0.01), 0.980 - h * 0.5), (x0 + r.uniform(-0.03, 0.03), 0.980 - h)); b.lay(D, 0.65 * b.stroke(c_, [0.0060, 0.0065, 0.001], X, Y, 0.9)); b.lay(L, 0.35 * b.stroke(c_ + np.array([0.009, 0]), [0.004, 0.005, 0.001], X, Y, 0.9))
    for i in range(12): x0 = (i / 12 - 0.5) * 1.19 + 0.03; h = r.uniform(0.12, 0.24); b.lay(D, 0.55 * b.stroke(curve((x0, hem), (x0 + 0.008, hem + h * 0.5), (x0 + r.uniform(-0.02, 0.02), hem + h)), [0.010, 0.007, 0.001], X, Y, 0.9))
    for i in range(8): x0 = (i / 8 - 0.5) * 1.19 + 0.05; sprig(b, X, Y, x0, 0.455 + 0.012 * (i % 2), 1.25 + 0.5 * (i % 2), 0.170, CR); i == 7 or sprig(b, X, Y, x0 + 0.075, 0.665 + 0.03 * (i % 2), 1.9 - 0.7 * (i % 2), 0.130, CR, 1.0, 2)
    b.lay(CR, ss(0.418, 0.4165, Y) * (b.v < 0.96)); b.lay(0xB1413A, 0.8 * band(Y - 0.4115, 0.0014)); b.lay(D, 0.75 * band(Y - 0.4195, 0.0012)); wr = b.x - 0.125 - (0.95 - Y) * 0.10; b.lay(D, 0.9 * (b.z > 0) * band(wr, 0.0018)); b.lay(CR, 0.95 * (b.z > 0) * band(wr + 0.0085, 0.0045)); b.lay(0x5E1A20, ss(0.965, 0.99, b.v)); b.done()
    b = cv.on('apron'); D2, L2 = 0xBE9C70, 0xF6E4C2; x, y = b.x, b.y; ed = np.minimum(b.u, 1 - b.u)
    for x0, h in ((-0.09, 0.30), (-0.05, 0.20), (0.02, 0.26), (0.065, 0.18), (0.10, 0.30)): b.lay(D2, 0.65 * b.stroke(curve((x0, 0.965), (x0 * 1.06, 0.965 - h * 0.5), (x0 * 1.18, 0.965 - h)), [0.006, 0.006, 0.001], x, y, 0.9)); b.lay(L2, 0.5 * b.stroke(curve((x0 + 0.009, 0.965), (x0 * 1.06 + 0.009, 0.965 - h * 0.5), (x0 * 1.18 + 0.009, 0.965 - h)), [0.004, 0.005, 0.001], x, y, 0.9))
    b.lay(0xB08D5E, 0.8 * (np.maximum(band(ed - 0.040, 0.004), 0)) * (np.abs((y * 105) % 1 - 0.5) < 0.31)); b.lay(0xB08D5E, 0.8 * band(b.v - 0.955, 0.004) * (np.abs((x * 105) % 1 - 0.5) < 0.31)); b.lay(D2, 0.6 * ss(0.985, 1.0, b.v))
    qx, qy = np.abs(x) - 0.068, np.abs(y - 0.790) - 0.066; d = np.hypot(np.maximum(qx + 0.02, 0), np.maximum(qy + 0.02, 0)) + np.minimum(np.maximum(qx, qy) + 0.02, 0) - 0.02; b.lay(0xF6E6C6, 0.8 * (d < 0)); b.lay(0xB08D5E, 0.95 * band(d, 0.0014)); b.lay(0xB08D5E, 0.85 * b.stitch(d + 0.0065, np.where(qx > qy, y, x), 0.0095)); b.lay(D2, 0.7 * (d < 0) * ss(0.838, 0.852, y)); b.lay(0xB08D5E, 0.8 * (np.abs(x) < 0.066) * band(y - 0.838, 0.0011)); b.done()
    b = cv.on('bow'); b.lay(D2, 0.6 * ss(0.45, 0.36, cv.noise(b.u * 9, b.v * 14, 1))); b.lay(L2, 0.4 * ss(0.3, 0.9, b.n[:, 1])); b.done()
    b = cv.on('belt', 'knot'); u, v = b.u * 34, (b.v - 0.2) / 0.62; tri = np.abs((u + v * 0.9) % 1 - 0.5) * 2; tr2 = np.abs((u - v * 0.9) % 1 - 0.5) * 2; pl = np.where((np.floor(v * 2) % 2) == 0, tri, tr2); b.lay(0x9A7238, 0.85 * ss(0.30, 0.12, pl)); b.lay(0xF2D595, 0.7 * ss(0.72, 0.95, pl)); b.lay(0x9A7238, 0.8 * band(v - 0.5, 0.03)); b.lay(0x9A7238, 0.7 * np.maximum(ss(0.12, 0.0, v), ss(0.88, 1.0, v))); b.done()
    b = cv.on('cord'); v = b.v; s = (b.u * 2 + v * 14) % 1; b.lay(0xA8803F, 0.8 * band(s - 0.5, 0.13) * (v < 0.72)); b.lay(0x8E6A32, 0.9 * band(v - 0.74, 0.025)); b.lay(0xA8803F, 0.8 * (v > 0.77) * (np.abs((b.u * 9) % 1 - 0.5) < 0.18)); b.done()
    b = cv.on('flower'); m = np.abs(b.u - 0.5) * 2; v = b.v; b.lay(0x8E1620, 0.8 * ss(0.42, 0.05, v)); b.lay(0xF0604C, 0.65 * ss(0.45, 0.95, v)); b.lay(0xA81E24, 0.55 * (band(m - 0.05, 0.05) + band(m - 0.55, 0.05)) * ss(0.95, 0.5, v)); b.done(); cv.on('flower10').fill(0xF6C038).done()
    b = cv.on('shell'); f = (b.n[:, 2] > 0).astype(float); b.lay(0xC9A57C, 0.8 * f * band(b.u - 0.0, 0.03)); b.lay(0xD9BC94, 0.5 * ss(0.25, -0.6, b.n[:, 1])); b.done()
    b = cv.on('ladle'); b.lay(0x5E3018, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 5, b.v * 3, 1))); b.lay(0xB8723E, 0.6 * ss(0.60, 0.68, cv.noise(b.u * 7, b.v * 4, 2))); b.done(); b = cv.on('ladle1'); b.lay(0x4A2412, 0.75 * ss(0.80, 0.92, b.v)); b.lay(0xC98650, 0.8 * band(b.v - 0.74, 0.04)); b.done()
    b = cv.on('foot', 'toe'); b.lay(c['light'], 0.4 * ss(0.4, 1.0, b.n[:, 1]) * (b.z > 0.02)); b.lay(c['deep'], 0.5 * ss(0.03, 0.018, b.y)); b.done()
    b = cv.on('toe'); b.lay(0xF0BC90, 0.8 * (b.n[:, 1] > 0.45) * ss(0.70, 0.80, (b.v - 0.02) / 0.08)); b.done()
    b = cv.on('sandal'); v = (b.v - 0.1) / 0.8; b.lay(0x9A6238, 0.6 * band(b.u - 0.25, 0.1)); b.lay(0x3E2014, 0.6 * np.maximum(ss(0.08, 0.0, v), ss(0.92, 1.0, v))); b.done()
    b = cv.on('band'); v = b.v / 0.6; b.fill(0x8A4A26); b.lay(0xBE7A48, 0.8 * band(v - 0.5, 0.12)); b.lay(0x55290F, 0.7 * ss(0.44, 0.36, cv.noise(b.u * 20, v * 3, 2))); b.done()


# ------------------------------------------------------------------------------------------------------------ Pip
def pip(cv):
    c = dict(skin=0xF2AD7C, warm=0xE98C62, deep=0xD68A5E, light=0xFBC498, hroot=0xA8481A, hdark=0xBC5A20, hlight=0xF2A24A, htip=0xF0983E, hridge=0xF8B662); s_ = c['skin']; BL, BD, BLt = 0x57799F, 0x37527A, 0x7C9CBE
    fill(cv, dict(LEATHER, head=s_, ear=0xEB9A6A, neck=s_, arm=s_, hand=s_, leg=s_, foot=s_, hair=0xDC7428, scalp=0xB4551E, shirt=BL, tails=BL, collar=0x6385AA, sleeve=0x9BA6BA, shorts=0xBE966A, scarf=0xF0CC5C, paper=0xE8D0A4, wood=0xC98D4E, belt=0x6E3A24))
    skin(cv, c); hair(cv, c); leather(cv); r = np.random.default_rng(33)
    b = cv.on('scalp', chart=True); n = cv.noise(b.u * 60, b.v * 3 + b.u * 6, 1); b.lay(0xDC7428, 0.7 * ss(0.10, 0.5, b.v)); b.lay(0xA8481A, 0.6 * ss(0.5, 0.38, n)); b.done()
    b = cv.on('head'); f = (b.z > 0.02).astype(float); b.lay(0xEC8A62, 0.45 * f * np.exp(-(((np.abs(b.x) - 0.054) / 0.019) ** 2 + ((b.y - 1.492) / 0.012) ** 2)))
    for px, py in ((0.034, 1.499), (0.043, 1.504), (0.050, 1.497), (0.058, 1.502), (0.064, 1.496), (0.046, 1.491), (-0.032, 1.500), (-0.041, 1.496), (-0.049, 1.503), (-0.057, 1.498), (-0.065, 1.502), (-0.050, 1.490), (0.010, 1.503), (-0.008, 1.506)): b.lay(0xC9683A, 0.75 * f * (1 - ss(0.0011, 0.0020, np.hypot(b.x - px, b.y - py))))
    # the hat's own shade across his brow, cut like a brim, and the round of the cheeks
    b.lay(0xD98A60, 0.75 * f * ss(-0.0025, 0.0025, b.y - (1.5665 - 0.55 * np.abs(b.x)) - 0.03 * (np.abs(b.x) > 9))); b.lay(0xDE8E64, 0.45 * f * ss(0.062, 0.080, np.abs(b.x) + 0.35 * np.maximum(0, 1.475 - b.y))); b.lay(0xFFD8AE, 0.55 * f * np.exp(-((b.x / 0.010) ** 2 + ((b.y - 1.512) / 0.016) ** 2)))
    b.done()
    # ---- the shirt: washed blue, a placket down the front
    b = cv.on('shirt'); a = np.arctan2(b.x, b.z + 0.006); X, Y = a * 0.13, fit_p(b.y); k = (b.u < 0.625).astype(float); st = []; f = k * (b.z > 0)
    for i in range(14): x0 = (i / 14 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.04, 0.10); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0066, 0.0052, 0.0008]))
    for s in (1, -1): st += [([(s * 0.150, 1.262), (s * 0.110, 1.205), (s * 0.060, 1.170)], [0.007, 0.007, 0.001]), ([(s * 0.165, 1.205), (s * 0.128, 1.145), (s * 0.075, 1.110)], [0.007, 0.006, 0.001]), ([(s * 0.250, 1.250), (s * 0.290, 1.190), (s * 0.340, 1.160)], [0.007, 0.006, 0.001])]
    m = b.c.copy(); folds(b, X, Y, st, BD, BLt, 0.7); b.c = m * (1 - k[:, None]) + b.c * k[:, None]; b.lay(BD, 0.8 * f * band(b.x - 0.013, 0.0012) * (Y < 1.20)); b.lay(BD, 0.55 * f * band(b.x + 0.013, 0.0010) * (Y < 1.20))
    for y0 in (1.150, 1.095): d = np.hypot(b.x, Y - y0); b.lay(BD, f * (1 - ss(0.0046, 0.0058, d))); b.lay(0xC8D3DE, f * (1 - ss(0.0034, 0.0044, d)))
    s = (b.u > 0.638).astype(float); w = ((b.u - 0.64) % 0.18) / 0.17
    for i in range(7): u0, v0 = r.uniform(0, 1), r.uniform(0.25, 0.7); b.lay(BD, 0.7 * s * b.stroke(curve((u0, 1.0), (u0 + r.uniform(-0.05, 0.05), (1 + v0) / 2), (u0 + r.uniform(-0.12, 0.12), v0)), [0.030, 0.026, 0.004], w, b.v, 0.9, 1.3))
    b.lay(BLt, 0.35 * k * wear(b, 30, 0.60, 0.68, 2)); b.done()
    b = cv.on('tails'); X, Y = np.arctan2(b.x, b.z) * 0.15, b.y
    for i in range(18): x0 = (i / 18 - 0.5) * 0.94 + r.uniform(-0.01, 0.01); h = r.uniform(0.05, 0.12); q = curve((x0, 0.965), (x0 + 0.004, 0.965 - h * 0.5), (x0 + r.uniform(-0.015, 0.015), 0.965 - h)); b.lay(BD, 0.7 * b.stroke(q, [0.0065, 0.006, 0.001], X, Y, 0.9)); b.lay(BLt, 0.4 * b.stroke(q + np.array([0.009, 0]), [0.004, 0.004, 0.001], X, Y, 0.9))
    b.lay(BD, 0.75 * b.stitch(b.v - 0.56, X, 0.0085, 0.012)); b.lay(0x26395A, ss(0.84, 0.90, b.v)); b.lay(BD, 0.8 * (b.z > 0) * band(b.x, 0.0014)); b.done()
    b = cv.on('cuff'); v = b.v; b.lay(0x5E6A84, ss(0.30, 0.0, v)); b.lay(0xBCC5D4, 0.7 * band(v - 0.50, 0.08)); b.lay(0x5E6A84, 0.7 * ss(0.44, 0.36, cv.noise(b.u * 16, v * 3, 1))); b.done()
    b = cv.on('collar'); v = b.v; b.lay(BD, 0.7 * ss(0.30, 0.05, v)); b.lay(BD, 0.5 * ss(0.84, 0.95, v)); b.lay(0xA9BDD4, 0.6 * band(v - 0.735, 0.010) * (np.abs((b.u * 70) % 1 - 0.5) < 0.32)); b.done()
    # ---- the neckerchief
    D, L = 0xC4902E, 0xFBE79A
    b = cv.on('kerchief', 'knot', 'corner'); n = cv.noise(b.u * 14, b.v * 14 + b.u * 5, 2); b.lay(D, 0.7 * ss(0.44, 0.36, n)); b.lay(L, 0.6 * ss(0.62, 0.70, n)); b.done(); b = cv.on('corner'); b.lay(D, 0.8 * band(b.v - 0.462, 0.006)); b.done()
    b = cv.on('tailA', 'tailB'); w = np.where(b.v > 0.805, (b.v - 0.82) / 0.17, (b.v - 0.62) / 0.17)
    for u0 in (0.12, 0.38, 0.66, 0.88): b.lay(D, 0.75 * b.stroke(curve((u0, 0.0), (u0 + 0.02, 0.4), (u0, 0.8)), [0.05, 0.035, 0.006], b.u, w, 0.9))
    b.lay(D, 0.7 * ss(0.10, 0.0, w)); b.done()
    # ---- shorts: sand, a turned hem, a patch on his right leg put on by himself
    D, L, T = 0x8A6440, 0xDDB98A, 0x7A5636; b = cv.on('shorts'); ax, x, y = np.abs(b.x), b.x, b.y; F, B = (b.n[:, 2] > 0.05).astype(float), (b.n[:, 2] < -0.05).astype(float)
    for q, w in (([(0.004, 0.815), (0.045, 0.806), (0.095, 0.822)], [0.008, 0.006, 0.001]), ([(0.006, 0.800), (0.045, 0.765), (0.085, 0.745)], [0.008, 0.006, 0.001]), ([(0.012, 0.780), (0.034, 0.725), (0.040, 0.655)], [0.007, 0.006, 0.001]), ([(0.130, 0.800), (0.120, 0.740), (0.100, 0.690)], [0.007, 0.006, 0.001]), ([(0.150, 0.640), (0.132, 0.690), (0.122, 0.730)], [0.008, 0.005, 0.001])):
        b.lay(D, 0.7 * b.stroke(curve(*q), w, ax, y, 0.9)); b.lay(L, 0.45 * b.stroke(curve(*q) + np.array([0.010, 0.005]), np.asarray(w) * 0.7, ax, y, 0.9))
    b.lay(D, 0.9 * band(x, 0.0014) * ss(0.79, 0.81, y)); b.lay(D, 0.85 * band(y - 0.640, 0.0013) * (b.v < 0.86)); b.lay(T, 0.8 * b.stitch(y - 0.633, np.arctan2(ax - 0.094, b.z) * 0.085, 0.0085) * (b.v < 0.86)); sd = np.abs(b.z); b.lay(D, 0.8 * (ax > 0.1) * band(sd, 0.0012))
    px, py = x + 0.104, y - 0.712; d = np.maximum(np.abs(px + py * 0.06) - 0.029, np.abs(py) - 0.035); b.lay(0x7E4A38, F * (d < 0)); b.lay(0x5A2F24, F * band(d, 0.0016)); b.lay(0x9A6450, 0.6 * F * (d < -0.003) * ss(0.55, 0.65, cv.noise(px * 160, py * 160, 1))); b.lay(0xE8D0A4, F * (np.abs(d) < 0.0048) * (np.abs((np.where(np.abs(px) > 0.0265, py, px) / 0.0115) % 1 - 0.5) < 0.12)); b.lay(0x5A3C24, ss(0.90, 0.96, b.v)); b.done()
    # ---- the hat: somebody's chart of the isle, much folded
    I, Is, Ed = 0x9A6E3E, 0xA9A468, 0xB08A56; b = cv.on('paper', chart=True); n = cv.noise(b.u * 9, b.v * 9, 0) * 0.6 + cv.noise(b.u * 23, b.v * 23, 1) * 0.4; b.lay(0xD2B27E, 0.55 * ss(0.50, 0.36, n)); b.lay(0xF6E6C4, 0.55 * ss(0.56, 0.68, n)); b.done()
    for i in range(14):
        b = Brush(cv, cv.part == list(cv.names).index(f'hat{i}'))
        if not len(b.u): continue           # (the brim's inside wears its outside's paint)
        lu, lv = (b.u - b.u.min()) / (np.ptp(b.u) + 1e-9), (b.v - b.v.min()) / (np.ptp(b.v) + 1e-9); q = cv.noise(lu * 3.1 + i * 5.3, lv * 2.7 + i * 3.1, 2) * 0.72 + cv.noise(lu * 11 + i, lv * 10, 3) * 0.28; b.lay(Is, 0.85 * ss(0.640, 0.650, q)); b.lay(I, 0.9 * band(q - 0.645, 0.008)); e = np.minimum(np.minimum(lu, 1 - lu), np.minimum(lv, 1 - lv)); b.lay(Ed, 0.75 * ss(0.035, 0.0, e)); b.lay(0xFFF4DC, 0.5 * band(e - 0.050, 0.012))
        q = np.abs(cv.noise(lu * 2.3 + i * 2.7, lv * 2.3 + 11, 1) - 0.5); b.lay(I, 0.7 * (q < 0.010) * (np.abs(((lu + lv) * 14) % 1 - 0.5) < 0.30)); fold = np.abs(lu - 0.52 + (lv - 0.5) * 0.1); b.lay(Ed, 0.55 * ss(0.012, 0.0, fold))
        if i == 0:      # the compass rose, on the tall face over his right brow
            X, Y = (b.x + 0.074) * 1.0, b.y - 1.710; h = np.hypot(X, Y); an = np.arctan2(X, Y); b.lay(0xE8D0A4, (h < 0.046).astype(float)); b.lay(I, band(h - 0.036, 0.0016)); b.lay(I, 0.8 * band(h - 0.030, 0.0009))
            for k in range(8): R = 0.046 if k % 2 == 0 else 0.026; t = an - k * np.pi / 4; along, across = h * np.cos(t), h * np.sin(t); w = 0.0062 * np.clip(1 - along / R, 0, 1); b.lay(I if k % 2 == 0 else 0xB98C56, (along > 0) * (np.abs(across) < w)); b.lay(0xF3E2BE, 0.8 * (along > 0.004) * (across > 0.0010) * (across < w - 0.0012))
        b.done()
    # ---- a sword of two planks
    b = cv.on('toy'); n = cv.noise(b.u * 7, b.v * 3, 1) * 0.5 + cv.noise(b.u * 22, b.v * 4, 2) * 0.5; b.lay(0x8E5A2C, 0.7 * ss(0.46, 0.38, n)); b.lay(0xE4B274, 0.6 * ss(0.56, 0.64, n)); b.done(); b = cv.on('toy1', 'toy3'); b.lay(0xB57A40, 0.5 + 0 * b.u); b.lay(0x6E421E, 0.7 * (np.hypot((b.u - 0.0) * 6, (b.v - 0.70) * 12) < 0.32)); b.done()
    b = cv.on('toy2'); s = ((b.v - 0.8) * 60 + b.u) % 1; b.lay(0x7C4A26, 0.85 + 0 * b.u); b.lay(0x4E2A14, 0.8 * band(s - 0.5, 0.12)); b.done()
    b = cv.on('foot', 'toe'); b.lay(c['light'], 0.4 * ss(0.4, 1.0, b.n[:, 1]) * (b.z > 0.02)); b.lay(0xB98A66, 0.6 * ss(0.022, 0.010, b.y)); b.done(); b = cv.on('toe'); b.lay(0xFBD0AE, 0.8 * (b.n[:, 1] > 0.45) * ss(0.70, 0.80, (b.v - 0.02) / 0.08)); b.done()


# ---------------------------------------------------------------------------------------------------- Keeper Fitch
def button(b, k, x, y, x0, y0, r=0.0092, tones=(0xB9801F, 0xE9B23C, 0xFFE9A4)):
    """a button, painted, brass unless told: a dark rim, a lit face, a glint"""
    d = np.hypot(x - x0, y - y0); b.lay(0x17142A, k * (1 - ss(r * 1.16, r * 1.30, d))); b.lay(tones[0], k * (1 - ss(r * 0.96, r * 1.06, d))); b.lay(tones[1], k * (1 - ss(r * 0.68, r * 0.78, d))); b.lay(tones[2], k * (1 - ss(r * 0.22, r * 0.34, np.hypot(x - x0 + r * 0.28, y - y0 - r * 0.30))))


def fitch(cv):
    c = dict(skin=0xE8AC7E, warm=0xDC805A, deep=0xBF7C54, light=0xF6CDA2, hroot=0xB3A59E, hdark=0xC6B9AE, hlight=0xF0E8DC, htip=0xE8DECF, hridge=0xF6EFE2); s_ = c['skin']
    N, ND, NL, T, J, JD, JL = 0x34304F, 0x201C36, 0x514C74, 0xBE8E58, 0x8A7E78, 0x5C524F, 0xAEA29A; r = np.random.default_rng(71)
    fill(cv, dict(LEATHER, head=s_, nose=0xE79F72, ear=0xDC9468, neck=J, arm=s_, hand=s_, hair=0xD9CDBF, scalp=0xC3B6AA, shirt=N, slv=N, sleeve=N, collar=N, lapel=N, coat=N, trousers=0x56433A, knit=0x2C2844, rib=J, boot=0x54463C, boottop=0x66544A, sole=0x3A3236, belt=0x7A4626, glass=0xFFE3A0, gold=0xD9A23A))
    skin(cv, c, legs=False); hair(cv, c); leather(cv, D=0x2C2320, L=0x857061, T=0x9A8470)
    # ---- a face the wind has had for seventy-one years
    b = cv.on('head'); x, ax, y, f = b.x, np.abs(b.x), b.y, (b.z > 0.02).astype(float); D, Lt = 0xA0633F, 0xF6CDA2
    def line(pts, w, k=0.7, col=D): b.lay(col, k * f * b.stroke(curve(*pts), w, ax, y, 0.8))
    line([(0.018, 1.4950), (0.031, 1.4850), (0.0370, 1.4660)], [0.0008, 0.0022, 0.0006], 0.85); line([(0.022, 1.4970), (0.036, 1.4870), (0.0425, 1.4680)], [0.0006, 0.0022, 0.0005], 0.45, Lt)
    line([(0.020, 1.5110), (0.036, 1.5030), (0.056, 1.5090)], [0.0005, 0.0018, 0.0005], 0.80); line([(0.026, 1.5030), (0.040, 1.4965), (0.054, 1.5000)], [0.0004, 0.0013, 0.0004], 0.55)
    line([(0.068, 1.5270), (0.075, 1.5320), (0.083, 1.5340)], [0.0014, 0.0011, 0.0004]); line([(0.068, 1.5220), (0.076, 1.5210), (0.084, 1.5180)], [0.0014, 0.0011, 0.0004]); line([(0.054, 1.4900), (0.064, 1.4760), (0.066, 1.4600)], [0.0006, 0.0024, 0.0006], 0.55)
    line([(0.0045, 1.5520), (0.0070, 1.5600), (0.0055, 1.5700)], [0.0008, 0.0015, 0.0004], 0.75); line([(0.004, 1.5880), (0.026, 1.5930), (0.052, 1.5850)], [0.0009, 0.0014, 0.0004], 0.60); line([(0.010, 1.6000), (0.030, 1.6035), (0.048, 1.5985)], [0.0006, 0.0011, 0.0003], 0.45)
    b.lay(0xD9764F, 0.40 * f * np.exp(-(((ax - 0.050) / 0.016) ** 2 + ((y - 1.496) / 0.010) ** 2))); b.lay(D, 0.30 * f * np.exp(-(((ax - 0.036) / 0.018) ** 2 + ((y - 1.548) / 0.007) ** 2))); b.done()
    b = cv.on('nose'); b.lay(0xCF6F4A, 0.55 * ss(0.50, 0.85, b.v) * ss(1.0, 0.86, b.v)); b.lay(0xF9D2AA, 0.60 * ss(0.5, 0.95, b.n[:, 2] * 0.8 + b.n[:, 1] * 0.5) * ss(0.98, 0.8, b.v)); b.lay(0xA0633F, 0.7 * ss(-0.35, -0.8, b.n[:, 1])); b.done()
    # ---- a jumper, knitted in ribs: at the neck, and down the front between the coat's edges
    def ribs(b, X, k, w=0.0088): q = (X / w) % 1; b.lay(JD, 0.75 * k * band(q - 0.5, 0.17)); b.lay(JL, 0.45 * k * band(np.abs(q - 0.5) - 0.42, 0.10))
    b = cv.on('neck'); ribs(b, np.arctan2(b.x, b.z + 0.008) * 0.075, 1.0); b.lay(JD, 0.6 * ss(1.290, 1.330, fit_p(b.y))); b.done()
    b = cv.on('roll'); ribs(b, b.u * 0.44, 1.0, 0.0110); b.lay(JD, 0.6 * ss(0.22, 0.05, b.v)); b.lay(JL, 0.3 * band(b.v - 0.62, 0.12)); b.done()
    b = cv.on('cap'); q = (b.u * 30) % 1; b.lay(0x191630, 0.8 * band(q - 0.5, 0.16)); b.lay(0x4B4670, 0.55 * band(np.abs(q - 0.5) - 0.40, 0.10)); b.lay(0x141126, 0.85 * band(b.v - 0.555, 0.030)); b.lay(0x4B4670, 0.4 * ss(0.4, 0.95, b.n[:, 1]) * (b.v > 0.6)); b.done()
    # ---- the coat above the belt
    b = cv.on('shirt'); a = np.arctan2(b.x, b.z + 0.006); X, Y, ax = a * 0.13, fit_p(b.y), np.abs(b.x); k = (b.u < 0.625).astype(float); F, B = k * (b.z > 0), k * (b.z <= 0); st = []
    for i in range(12): x0 = (i / 12 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.05, 0.11); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0072, 0.0056, 0.0008]))
    for s in (1, -1): st += [([(s * 0.165, 1.255), (s * 0.140, 1.200), (s * 0.110, 1.165)], [0.008, 0.007, 0.001]), ([(s * 0.180, 1.200), (s * 0.150, 1.140), (s * 0.115, 1.105)], [0.007, 0.006, 0.001])]
    folds(b, X, Y, st, ND, NL, 0.75); e = np.interp(Y, [1.03, 1.10, 1.20, 1.26, 1.32], [0.040, 0.046, 0.058, 0.066, 0.070]); d = ax - e; b.lay(J, F * (d < 0)); ribs(b, b.x, F * (d < 0)); b.lay(JD, 0.55 * F * ss(-0.020, -0.004, d) * (d < 0)); b.lay(T, F * band(d - 0.0022, 0.0022)); b.lay(ND, 0.8 * F * band(d - 0.0056, 0.0011))
    for y0 in (1.128, 1.068): button(b, F, ax, Y, 0.072 + 0.10 * (y0 - 1.068), y0)
    yk = 1.182 - 0.016 * np.abs(np.sin(X / 0.13 * 1.0)); b.lay(ND, 0.9 * B * band(Y - yk, 0.0022)); b.lay(T, 0.85 * B * b.stitch(Y - yk - 0.0062, X, 0.0100)); b.lay(ND, 0.8 * B * band(ax, 0.0013) * (Y < yk)); button(b, B, b.x, Y, 0.0, 1.196); b.done()
    b = cv.on('collar'); v = b.v; b.lay(ND, 0.6 * ss(0.34, 0.05, v)); b.lay(T, band(v - 0.80, 0.045)); b.lay(ND, 0.7 * band(v - 0.735, 0.012)); b.lay(ND, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 18, v * 3, 1)) * (v < 0.7)); b.done()
    b = cv.on('lapel'); u = np.abs(((b.u + 0.0) % 1) - 0.5) * 2; f = (b.n[:, 2] > -0.1).astype(float); b.lay(T, f * np.maximum(band(u - 0.0, 0.055), band(u - 1.0, 0.055))); b.lay(ND, 0.6 * f * np.maximum(band(u - 0.16, 0.03), band(u - 0.84, 0.03))); b.done()
    # ---- its sleeves and wide cuffs, a button on each
    b = cv.on('slv'); u, v = b.u, b.v
    for i in range(9): u0, v0 = i / 9 + r.uniform(-0.03, 0.03), r.uniform(0.35, 0.60); q = curve((u0, v0 - 0.05), (u0 + 0.08, v0), (u0 + 0.20, v0 + r.uniform(-0.03, 0.05))); b.lay(ND, 0.8 * b.stroke(q, [0.004, 0.018, 0.003], u, v, 0.9, 1.0)); b.lay(NL, 0.5 * b.stroke(q + np.array([0.0, -0.030]), [0.003, 0.013, 0.002], u, v, 0.9, 1.0))
    b.lay(ND, 0.8 * ss(0.88, 0.97, v)); b.done()
    b = cv.on('cuff'); u, v = b.u, b.v; b.lay(ND, ss(0.20, 0.0, v)); b.lay(T, band(v - 0.27, 0.035)); b.lay(ND, 0.7 * band(v - 0.335, 0.012)); b.lay(ND, 0.8 * ss(0.86, 0.94, v))
    for u0 in (0.25, 0.75): button(b, 1.0, u * 0.42, v * 0.10, u0 * 0.42, 0.058, 0.0100)
    b.done()
    # ---- its skirts: open edges bound in tan, flap pockets, salt and mud at the hem
    b = cv.on('coat'); u, v, x, y = b.u, b.v, b.x, b.y; ax = np.abs(x); O = (u < 0.803).astype(float); X = (u / 0.80 - 0.5) * 1.02; aX = np.abs(X); F = O * (b.z > 0); xe = np.interp(y, [0.478, 0.54, 0.66, 0.78, 0.88, 0.95, 0.99], [0.0953, 0.0936, 0.0898, 0.0845, 0.0792, 0.0700, 0.0636])
    for i in range(15): x0 = (i / 15 - 0.5) * 0.98 + r.uniform(-0.01, 0.01); h = r.uniform(0.14, 0.34); q = curve((x0, 0.975), (x0 * 1.01, 0.975 - h * 0.5), (x0 + r.uniform(-0.02, 0.02), 0.975 - h)); b.lay(ND, 0.75 * O * b.stroke(q, [0.0070, 0.0070, 0.001], X, y, 0.9)); b.lay(NL, 0.45 * O * b.stroke(q + np.array([0.010, 0]), [0.004, 0.005, 0.001], X, y, 0.9))
    for i in range(10): x0 = (i / 10 - 0.5) * 0.98 + 0.05; h = r.uniform(0.12, 0.26); b.lay(ND, 0.65 * O * b.stroke(curve((x0, 0.485), (x0 + 0.006, 0.485 + h * 0.5), (x0 + r.uniform(-0.02, 0.02), 0.485 + h)), [0.011, 0.008, 0.001], X, y, 0.9))
    q = cv.noise(X * 90, y * 90, 1) * 0.6 + cv.noise(X * 210, y * 210, 2) * 0.4; b.lay(0x7A5642, 0.50 * O * ss(0.54, 0.64, q + ss(0.58, 0.485, y) * 0.20 - 0.08) * ss(0.610, 0.505, y))
    px, py = aX - 0.225, y - 0.800; d = np.maximum(np.abs(px) - 0.052, np.abs(py) - 0.021); b.lay(N, O * (d < 0)); b.lay(ND, 0.95 * O * band(d, 0.0016)); b.lay(T, 0.7 * O * b.stitch(d + 0.0055, np.where(np.abs(px) > 0.047, py, px), 0.0095)); b.lay(ND, 0.7 * O * band(np.maximum(np.abs(px) - 0.050, np.abs(y - 0.735) - 0.075), 0.0013) * (y < 0.778)); button(b, O, px, py, 0.0, -0.004, 0.0085)
    ed = np.minimum(u, 0.80 - u) * 1.275; b.lay(T, O * band(ed - 0.0020, 0.0034)); b.lay(ND, 0.8 * O * band(ed - 0.0068, 0.0011)); b.lay(T, O * band(y - 0.4835, 0.0030)); b.lay(ND, 0.8 * O * band(y - 0.4885, 0.0011)); b.lay(ND, 0.85 * O * (b.z < 0) * band(x, 0.0016) * (y < 0.90)); b.lay(0x1C1830, 1 - O)
    for y0 in (0.880, 0.770, 0.655): button(b, F, ax - xe, y, 0.020, y0)
    b.done()
    # ---- trousers, belt, lamp
    D, L = 0x34271F, 0x7A6353; b = cv.on('trousers'); ax, x, y = np.abs(b.x), b.x, b.y
    for q, w in (([(0.006, 0.800), (0.045, 0.765), (0.085, 0.745)], [0.008, 0.006, 0.001]), ([(0.060, 0.760), (0.075, 0.640), (0.070, 0.520)], [0.007, 0.007, 0.001]), ([(0.130, 0.420), (0.100, 0.395), (0.070, 0.405)], [0.009, 0.007, 0.001]), ([(0.050, 0.370), (0.085, 0.350), (0.125, 0.365)], [0.009, 0.007, 0.001]), ([(0.110, 0.500), (0.120, 0.440), (0.105, 0.380)], [0.007, 0.007, 0.001])): b.lay(D, 0.75 * b.stroke(curve(*q), w, ax, y, 0.9)); b.lay(L, 0.45 * b.stroke(curve(*q) + np.array([0.010, 0.006]), np.asarray(w) * 0.7, ax, y, 0.9))
    b.lay(D, 0.8 * (ax > 0.1) * band(np.abs(b.z), 0.0013)); b.done()
    b = cv.on('lamp1'); b.lay(0xFFF8DC, 0.9 * np.exp(-((b.v - 0.45) / 0.20) ** 2)); b.lay(0xF09A34, 0.7 * np.maximum(ss(0.18, 0.0, b.v), ss(0.82, 1.0, b.v))); b.done()


PAINT = dict(marin=marin, nana=nana, pip=pip, fitch=fitch)


BARE = dict(nana=('hair', 'scalp', 'petal', 'arm', 'leg', 'foot'), pip=('hair', 'scalp'), fitch=('hair', 'scalp', 'gold', 'glass'))


def paint(cv, who, ao=None): PAINT[who](cv); shade(cv, ao, BARE.get(who, ()))
