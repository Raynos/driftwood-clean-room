"""pirates_paint.py: the paint of the people Kit fights (pirates.py), in the cast's own brushes (cast_paint.py)."""
import math

import numpy as np

from cast_paint import BARE, PAINT, button, fill, hair, leather, skin
from hero_paint import band, fit_p, folds, wear
from paint import curve, ss
from rig import DRAFT_BODY as D


def pleats(b, X, y, y0, hs, n, span, dark, light, r, k=0.7, up=False):
    """folds that hang from (or stand on) a line at height y0, spread over `span` metres of X"""
    s = 1 if up else -1
    for i in range(n):
        x0 = (i / n - 0.5) * span + r.uniform(-0.012, 0.012); h = r.uniform(*hs); q = curve((x0, y0), (x0 * 1.01, y0 + s * h * 0.5), (x0 + r.uniform(-0.02, 0.02), y0 + s * h)); b.lay(dark, k * b.stroke(q, [0.0070, 0.0065, 0.001], X, y, 0.9)); b.lay(light, k * 0.55 * b.stroke(q + np.array([0.010, 0]), [0.004, 0.005, 0.001], X, y, 0.9))


def dirt(cv, b, X, y, lo, hi, col, k=0.6, seed=0):
    """salt and mud, thicker towards `lo`"""
    q = cv.noise(X * 80 + seed, y * 80, 1) * 0.6 + cv.noise(X * 190 + seed, y * 190, 2) * 0.4; b.lay(col, k * ss(0.50, 0.60, q + ss(hi, lo, y) * 0.24 - 0.09) * ss(hi, lo + (hi - lo) * 0.3, y))


def body(b):
    """the shirt's own places: X metres round, Y as worn, trunk or sleeve"""
    a = np.arctan2(b.x, b.z + 0.006); k = (b.u < 0.625).astype(float); return a, a * 0.13, fit_p(b.y), k


def leg_folds(b, dark, light, low):
    ax, y = np.abs(b.x), b.y
    for q, w in (([(0.006, 0.800), (0.045, 0.765), (0.085, 0.745)], [0.008, 0.006, 0.001]), ([(0.130, 0.800), (0.120, 0.730), (0.100, 0.680)], [0.007, 0.006, 0.001]), ([(0.060, 0.760), (0.075, 0.640), (0.070, 0.540)], [0.007, 0.007, 0.001]), ([(0.150, 0.560), (0.120, 0.520), (0.080, 0.530)], [0.009, 0.007, 0.001]), ([(0.050, 0.500), (0.085, 0.470), (0.125, 0.490)], [0.009, 0.007, 0.001]),
                 ([(0.110, low + 0.13), (0.120, low + 0.08), (0.105, low + 0.02)], [0.007, 0.007, 0.001]), ([(0.070, low), (0.074, low + 0.06), (0.066, low + 0.12)], [0.009, 0.007, 0.001])):
        b.lay(dark, 0.75 * b.stroke(curve(*q), w, ax, y, 0.9)); b.lay(light, 0.45 * b.stroke(curve(*q) + np.array([0.010, 0.006]), np.asarray(w) * 0.7, ax, y, 0.9))
    b.lay(dark, 0.8 * (ax > 0.1) * band(np.abs(b.z), 0.0013))


def tear(b, k, X, y, x0, y0, w, h, skin_, dark, lean=0.35):
    """a rip with the skin showing"""
    p, q = X - x0 - (y - y0) * lean, y - y0; d = 1 - np.abs(p) / w - np.abs(q) / h; b.lay(dark, k * ss(-0.35, -0.12, d)); b.lay(0xE4D8C4, 0.8 * k * ss(-0.16, -0.06, d)); b.lay(skin_, k * ss(-0.02, 0.06, d)); b.lay(dark, 0.6 * k * ss(0.55, 0.9, d) * (q > 0))


# ---------------------------------------------------------------------------------------------------- the deckhand
def deckhand(cv):
    c = dict(skin=0xD99663, warm=0xCB7049, deep=0xAE6E45, light=0xF0BA88); s_ = c['skin']; CR, CRD, BL = 0xE9DCC4, 0xB8A486, 0x5B7699; r = np.random.default_rng(5); SL, SLD, SLL = 0x4C5068, 0x30334A, 0x6D7390
    fill(cv, dict(head=s_, nose=0xD48D5C, ear=0xC98256, neck=s_, arm=s_, hand=s_, leg=s_, shirt=CR, sleeve=CR, collar=CR, tails=CR, trousers=SL, rag=SL, bandana=0xB92D33, ribbon=0xB92D33, sash=0xDDA83A, rope=0xC79C62, bracer=0x70412A, boot=0x5C3E31, sole=0x443330, gold=0xE6B03A))
    skin(cv, c); leather(cv, D=0x33211A, L=0x8A6450, T=0x4A3026)
    for nm, q in (('belt0', 0xC79C62), ('belt1', 0xC79C62), ('belt2', 0xDDA83A)): cv.on(nm).fill(q).done()
    # ---- the face: shaved a week ago, scarred, a nose that has met things
    b = cv.on('head'); x, ax, y, f = b.x, np.abs(b.x), b.y, (b.z > 0.02).astype(float); D_ = 0x8E5434
    b.lay(0x8A6350, 0.42 * ss(0.030, 0.004, b.z) * ss(1.515, 1.545, y)); st = cv.noise(b.u * 420, b.v * 300, 2); jaw = np.maximum(ss(1.470, 1.452, y), ss(0.050, 0.070, ax) * ss(1.500, 1.480, y)) * ss(0.0, 0.03, b.z); b.lay(0x86604C, 0.36 * jaw); b.lay(0x5C4034, 0.70 * jaw * ss(0.60, 0.70, st))
    def line(pts, w, k=0.7, col=D_, side=None): X = ax if side is None else x * side; b.lay(col, k * f * b.stroke(curve(*pts), w, X, y, 0.8))
    line([(0.020, 1.4930), (0.034, 1.4820), (0.0420, 1.4640)], [0.0007, 0.0021, 0.0006], 0.70); line([(0.0040, 1.5500), (0.0070, 1.5590), (0.0050, 1.5700)], [0.0008, 0.0015, 0.0004], 0.65); line([(0.022, 1.5100), (0.038, 1.5040), (0.056, 1.5100)], [0.0005, 0.0016, 0.0005], 0.60)
    line([(0.046, 1.5010), (0.058, 1.4960), (0.070, 1.4960)], [0.0006, 0.0019, 0.0004], 0.85, 0xB0503E, -1); line([(0.050, 1.4930), (0.060, 1.4895)], [0.0005, 0.0013], 0.7, 0xB0503E, -1); line([(0.052, 1.5500), (0.060, 1.5430), (0.066, 1.5330)], [0.0005, 0.0016, 0.0004], 0.7, 0xB0503E, 1); b.done()
    b = cv.on('nose'); b.lay(0xC65E4C, 0.75 * ss(0.34, 0.40, b.v) * ss(0.66, 0.60, b.v)); b.lay(0xF4C498, 0.55 * ss(0.5, 0.95, b.n[:, 2] * 0.8 + b.n[:, 1] * 0.5) * ss(0.98, 0.8, b.v)); b.lay(0x7C4630, 0.7 * ss(-0.35, -0.8, b.n[:, 1])); b.done()
    b = cv.on('neck'); y, x, z = fit_p(b.y), b.x, b.z; f = ss(0.0, 0.03, z); b.lay(c['deep'], 0.7 * f * b.stroke([(0, 1.330), (0.001, 1.200)], [0.0015, 0.0032], x, y)); n = cv.noise(x * 260, y * 120, 1)
    b.lay(0x7A4A34, 0.55 * f * ss(0.62, 0.70, n) * np.exp(-((x / 0.026) ** 2 + ((y - 1.262) / 0.040) ** 2))); b.done()
    # ---- the vest: broad stripes washed thin; past the armhole it is his own shoulder
    b = cv.on('shirt'); a, X, Y, k = body(b); q = ((b.y - 0.977) / 0.098) % 1; b.lay(BL, k * (ss(0.03, 0.06, q) * ss(0.53, 0.50, q))); m = b.c.copy(); st = []
    for i in range(12): x0 = (i / 12 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.04, 0.10); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0068, 0.0052, 0.0008]))
    for s in (1, -1): st += [([(s * 0.150, 1.262), (s * 0.110, 1.205), (s * 0.060, 1.170)], [0.007, 0.007, 0.001]), ([(s * 0.165, 1.205), (s * 0.128, 1.145), (s * 0.075, 1.110)], [0.007, 0.006, 0.001])]
    folds(b, X, Y, st, 0x7D7468, 0xFFF6E4, 0.55); b.c = m * (1 - k[:, None]) + b.c * k[:, None]; F = k * (b.z > 0); n = b.noise(26, 1) * 0.6 + b.noise(70, 2) * 0.4; b.lay(0xB98A5C, 0.45 * k * ss(0.56, 0.66, n)); b.lay(CRD, F * band(b.x - 0.014, 0.0012) * (Y < 1.20)); b.lay(CRD, F * band(b.x + 0.014, 0.0012) * (Y < 1.20))
    for y0 in (1.158, 1.110): button(b, F, b.x, Y, 0.0, y0, 0.0048)
    tear(b, F, b.x, Y, 0.072, 1.085, 0.016, 0.018, 0xC98A5E, 0x5C5148); e = np.interp(Y, fit_p(np.array([1.165, 1.205, 1.246, 1.286, 1.314])), [0.0, 0.15, 0.33, 0.55, 0.72]); b.lay(CRD, F * band((np.abs(a) - e) * 0.115 - 0.010, 0.0014) * (Y > 1.225))
    s = 1 - k; b.lay(s_, s); d = np.stack([np.where(b.x < 0, -1.0, 1.0) * math.sin(math.radians(D['arm_out'])), np.full(len(b.x), -math.cos(math.radians(D['arm_out'])))], 1); vx, vy = b.x - np.where(b.x < 0, -1.0, 1.0) * D['shoulder_x'], b.y - D['shoulder_y']; al = vx * d[:, 0] + vy * d[:, 1]; out = vx * -d[:, 1] * np.where(b.x < 0, -1, 1) + vy * d[:, 0] * np.where(b.x < 0, -1, 1); th = np.arctan2(b.z - D['shoulder_z'], out) * 0.050
    b.lay(c['light'], 0.45 * s * np.exp(-(((al - 0.075) / 0.040) ** 2 + ((th - 0.020) / 0.022) ** 2))); b.lay(c['deep'], 0.60 * s * b.stroke(curve((0.120, 0.058), (0.142, 0.030), (0.140, -0.002)), [0.001, 0.0045, 0.001], al, th)); b.lay(c['deep'], 0.55 * s * ss(0.045, 0.028, al)); L_ = s * (b.x > 0)
    for sg in (1, -1): b.lay(0x3C4A5C, 0.9 * L_ * b.stroke(curve((0.0, 0.104), (sg * 0.014, 0.080), (sg * 0.034, 0.086)), [0.0050, 0.0042, 0.0006], th - 0.016, al))
    b.lay(0x3C4A5C, 0.9 * L_ * b.stroke(curve((0.0, 0.096), (0.001, 0.112)), [0.0048, 0.0010], th - 0.016, al)); b.done()
    for part in ('cuff', 'rags'):
        b = cv.on(part); n = cv.noise(b.u * 22, b.v * 2, 1); b.lay(CRD, 0.7 * ss(0.44, 0.34, n)); b.lay(0xA98258, 0.6 * ss(0.62, 0.96, b.v)); b.lay(0x6E5A48, ss(0.955, 0.985, b.v)); b.done()
    b = cv.on('rags'); q = (b.y > 0.905).astype(float); b.lay(BL, 0.85 * q * ss(0.944, 0.941, b.y)); b.done()
    b = cv.on('collar'); v = b.v; b.lay(CRD, 0.7 * ss(0.30, 0.05, v)); b.lay(CRD, 0.6 * ss(0.84, 0.95, v)); b.lay(0xA98258, 0.5 * ss(0.58, 0.68, cv.noise(b.u * 30, v * 5, 1))); b.done()
    # ---- trousers torn off at the calf
    b = cv.on('trousers'); leg_folds(b, SLD, SLL, 0.37); F = (b.n[:, 2] > 0).astype(float); b.lay(SLD, 0.9 * F * band(b.x, 0.0014) * ss(0.79, 0.81, b.y)); dirt(cv, b, np.arctan2(np.abs(b.x) - 0.095, b.z) * 0.085, b.y, 0.33, 0.44, 0x7C6250, 0.45); tear(b, F, b.x, b.y, 0.118, 0.560, 0.026, 0.038, s_, 0x23253A, 0.5); tear(b, F, b.x, b.y, -0.112, 0.440, 0.017, 0.028, s_, 0x23253A, -0.5); b.done()
    b = cv.on('hem'); X = np.arctan2(np.abs(b.x) - 0.0975, b.z) * 0.088; pleats(b, X, b.y, 0.345, (0.02, 0.05), 12, 0.55, SLD, SLL, r, 0.7); dirt(cv, b, X, b.y, 0.27, 0.36, 0x7C6250, 0.60, 7); b.lay(0x6B5138, 0.6 * ss(0.70, 0.95, b.v)); b.lay(0x23253A, ss(0.955, 0.985, b.v)); b.done()
    # ---- red cloth over the head: folds that run to the knot
    RD, RL = 0x7E1A24, 0xDE5A4E; b = cv.on('cap'); a = np.abs(b.u - 0.5) * 2; n = cv.noise(a * 2.2 + 3, b.v * 8 + a * 2.6, 1) * 0.65 + cv.noise(a * 4 + 9, b.v * 17 + a * 5.0, 2) * 0.35; b.lay(RD, 0.75 * ss(0.45, 0.37, n)); b.lay(RL, 0.6 * ss(0.58, 0.67, n)); b.lay(RD, 0.8 * band(b.v - 0.175, 0.010)); b.lay(RL, 0.35 * band(b.v - 0.11, 0.030)); b.done()
    b = cv.on('cap1', 'cap2', 'cap3'); n = cv.noise(b.u * 5, b.v * 9, 2); b.lay(RD, 0.7 * ss(0.45, 0.36, n)); b.lay(RL, 0.5 * ss(0.60, 0.70, n)); b.done()
    for nm, v0 in (('cap2', 0.12), ('cap3', 0.56)):
        b = cv.on(nm); w = (b.v - v0) / 0.42
        for u0 in (0.15, 0.40, 0.65, 0.90): b.lay(RD, 0.8 * b.stroke(curve((u0, 0.0), (u0 + 0.03, 0.4), (u0, 0.8)), [0.05, 0.035, 0.006], b.u, w, 0.9))
        b.lay(RD, 0.6 * ss(0.12, 0.0, w)); b.done()
    b = cv.on('sash', 'belt2'); n = cv.noise(b.u * 6, b.v * 10, 1); b.lay(0xA6731C, 0.75 * ss(0.45, 0.36, n)); b.lay(0xF6CE6E, 0.6 * ss(0.60, 0.70, n)); b.lay(0x97622A, 0.55 * ss(0.60, 0.70, cv.noise(b.u * 9 + 3, b.v * 26, 2))); b.done()
    for nm, v0, l in (('sashA', 0.10, 0.50), ('sashB', 0.62, 0.36)): b = cv.on(nm); w = (b.v - v0) / l; b.lay(0x8E5C24, 0.6 * ss(0.72, 1.0, w)); b.lay(0xA6731C, 0.8 * ss(0.10, 0.0, w)); b.done()
    b = cv.on('belt0', 'belt1'); s = (b.u * 24 + b.v * 1.0) % 1; b.lay(0x7C5428, 0.9 * band(s - 0.5, 0.10)); b.lay(0xE8C68C, 0.65 * band(s - 0.05, 0.13)); b.lay(0x9A6E3A, 0.5 * band(((b.u * 72 + b.v * 3) % 1) - 0.5, 0.16)); b.done()
    b = cv.on('band'); v = b.v; b.lay(0x3E2014, 0.8 * np.maximum(ss(0.20, 0.06, v), ss(0.88, 0.97, v))); b.lay(0xA06844, 0.6 * wear(b, 40, 0.54, 0.62, 1))
    for v0 in (0.30, 0.55, 0.78): b.lay(0x3E2014, 0.8 * band(v - v0, 0.018)); b.lay(0xB47C54, 0.5 * band(v - v0 - 0.045, 0.018))
    for u0 in (0.22, 0.26, 0.72, 0.76): button(b, 1.0, b.u * 0.22, v * 0.09, u0 * 0.22, 0.041 if u0 in (0.22, 0.72) else 0.064, 0.0048)
    b.done()
    b = cv.on('boot'); dirt(cv, b, b.x + b.z * 0.7, b.y, 0.028, 0.085, 0xA06E44, 0.55, 3); b.lay(0x33211A, 0.9 * band(b.z - 0.070 + (b.y - 0.07) * 0.4, 0.0022) * (b.y > 0.055)); b.lay(0x33211A, 0.9 * band(b.z - 0.035 + (b.y - 0.07) * 0.4, 0.0022) * (b.y > 0.07)); b.done()


# --------------------------------------------------------------------------------------------------- the cutthroat
def swirl(b, k, X, Y, x0, y0, sx, sy, size, col, w=0.0026):
    """a gold flourish that grows out of a corner: two curls and a leaf"""
    X, Y = (X - x0) * sx / size, (Y - y0) * sy / size; w = w / size
    for pts, ww in (([(0.05, 0.05), (0.30, 0.55), (0.10, 1.00)], 1.1), ([(0.10, 1.00), (-0.02, 1.16), (0.12, 1.22), (0.20, 1.10), (0.12, 1.04)], 0.8), ([(0.05, 0.05), (0.62, 0.22), (1.00, 0.12)], 1.1), ([(1.00, 0.12), (1.18, 0.02), (1.22, 0.18), (1.10, 0.24), (1.04, 0.16)], 0.8), ([(0.16, 0.26), (0.52, 0.52), (0.52, 0.80), (0.36, 0.78), (0.38, 0.64)], 0.9), ([(0.30, 0.15), (0.60, 0.42), (0.86, 0.44), (0.86, 0.30), (0.74, 0.32)], 0.8)): p = np.array(pts, float); t = np.linspace(0, 1, 14); q = np.stack([np.interp(t, np.linspace(0, 1, len(p)), p[:, i]) for i in (0, 1)], 1); q = (q + np.roll(q, 1, 0) * 0 + np.concatenate([q[:1], q[:-1]]) + np.concatenate([q[1:], q[-1:]])) / 3; b.lay(col, k * b.stroke(q, [w * ww * 0.6, w * ww * 1.3, w * ww * 0.5], X, Y, 0.7))


def cutthroat(cv):
    c = dict(skin=0xD6925F, warm=0xC76C46, deep=0xA86842, light=0xEFB684, hroot=0x1E1318, hdark=0x261920, hlight=0x5C4246, htip=0x4A3338, hridge=0x74565A); s_ = c['skin']; r = np.random.default_rng(17)
    N, ND, NL, T, J, JD, JL = 0x93202E, 0x5E1322, 0xC04448, 0xD09A58, 0x33262C, 0x1E151B, 0x54424A
    fill(cv, dict(head=s_, ear=0xC57E52, neck=s_, arm=s_, hand=s_, hair=0x3A282E, scalp=0x2A1C22, pony=0x3A282E, shirt=N, slv=J, collar=N, lapel=N, coat=N, trousers=0x4B2C47, belt=0x2E2126, boot=0x3B2A2B, boottop=0x4A3535, sole=0x2A2022, bracer=0x2E2126, scab=0x3A2623, gold=0xE0A83A, crown=0x33242B, brim=0x33242B, edge=N, ribbon=0xA02430, plume=0xC4252F))
    skin(cv, c, legs=False); hair(cv, c); hair(cv, c, 'pony', slots=3); leather(cv, D=0x1A1012, L=0x6E5250, T=0x8A6A5A)
    b = cv.on('scalp', chart=True); b.lay(0x54404A, 0.5 * ss(0.58, 0.68, cv.noise(b.u * 50, b.v * 3 + b.u * 6, 1))); b.done()
    b = cv.on('head'); x, y, f = b.x, b.y, (b.z > 0.02).astype(float); ax = np.abs(x); b.lay(0x7A4E3A, 0.22 * f * ss(1.468, 1.448, y)); b.lay(0x5A3428, 0.45 * f * ss(1.452, 1.436, y) * ss(0.022, 0.012, ax))
    for pts, w, col in (([(-0.044, 1.5060), (-0.054, 1.4900), (-0.052, 1.4700)], [0.0006, 0.0021, 0.0005], 0xB0503E), ([(-0.048, 1.4860), (-0.058, 1.4830)], [0.0012, 0.0004], 0xB0503E)): b.lay(col, 0.85 * f * b.stroke(curve(*pts), w, x, y, 0.8))
    b.lay(0x8E5434, 0.55 * f * b.stroke(curve((0.020, 1.4940), (0.031, 1.4840), (0.0370, 1.4680)), [0.0005, 0.0016, 0.0005], ax, y, 0.8)); b.done()
    # ---- a black shirt laced at the neck, in the waistcoat's opening
    b = cv.on('neck'); x, y, f = b.x, fit_p(b.y), (b.z > 0).astype(float); e = np.interp(y, [1.16, 1.22, 1.30, 1.36], [0.004, 0.016, 0.040, 0.062]); d = np.abs(x) - e; b.lay(J, np.maximum(f * ss(-0.001, 0.001, d) * ss(1.345, 1.325, y), (1 - f) * ss(1.330, 1.320, y))); b.lay(JD, 0.9 * f * band(d, 0.0016) * (y < 1.335))
    for i in range(3): y0 = 1.205 + 0.017 * i; w = 0.016 + 0.005 * i; [b.lay(0x8E6A52, f * b.stroke([(-w * s, y0), (w * s, y0 + 0.013)], 0.0014, x, y, 0.7)) for s in (1, -1)]
    b.done()
    b = cv.on('shirt'); a, X, Y, k = body(b); ax = np.abs(b.x); F, B = k * (b.z > 0), k * (b.z <= 0); st = []
    for i in range(12): x0 = (i / 12 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.05, 0.11); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0068, 0.0052, 0.0008]))
    for s in (1, -1): st += [([(s * 0.165, 1.255), (s * 0.140, 1.200), (s * 0.110, 1.165)], [0.008, 0.007, 0.001])]
    folds(b, X, Y, st, ND, NL, 0.75); e = np.interp(Y, [1.03, 1.10, 1.20, 1.26, 1.32], [0.040, 0.044, 0.054, 0.064, 0.070]); d = ax - e; b.lay(J, F * (d < 0)); b.lay(JD, 0.8 * F * (d < 0) * ss(0.44, 0.36, b.noise(30, 1, (1, 0.25, 1)))); b.lay(JD, 0.55 * F * ss(-0.020, -0.004, d) * (d < 0)); b.lay(T, F * band(d - 0.0026, 0.0028)); b.lay(ND, 0.8 * F * band(d - 0.0066, 0.0011))
    for y0 in (1.150, 1.100, 1.050): button(b, F, ax, Y, 0.070 + 0.08 * (y0 - 1.05), y0)
    b.lay(ND, 0.85 * B * band(ax, 0.0014)); b.lay(J, 1 - k); b.done()
    b = cv.on('collar'); v = b.v; b.lay(ND, 0.6 * ss(0.34, 0.05, v)); b.lay(T, band(v - 0.80, 0.045)); b.lay(ND, 0.7 * band(v - 0.735, 0.012)); q = np.minimum(b.u, 1 - b.u)
    for u0 in (0.10, 0.90): swirl(b, 1.0, b.u * 0.50, v * 0.075, u0 * 0.50, 0.054, 1 if u0 < 0.5 else -1, -1, 0.026, T, 0.0016)
    del q; b.done()
    b = cv.on('lapel'); u = np.abs((b.u % 1) - 0.5) * 2; f = (b.n[:, 2] > -0.1).astype(float); b.lay(T, f * np.maximum(band(u - 0.0, 0.055), band(u - 1.0, 0.055))); b.lay(ND, 0.6 * f * np.maximum(band(u - 0.10, 0.02), band(u - 0.90, 0.02))); b.done()
    b = cv.on('bangle8'); b.lay(ND, 0.7 * ss(0.30, 0.0, b.v)); b.lay(T, band(b.v - 0.52, 0.16)); b.done()
    # ---- its skirts, bound in gold, a flourish in each corner
    b = cv.on('coat'); u, x, y = b.u, b.x, b.y; ax = np.abs(x); O = (u < 0.803).astype(float); X = (u / 0.80 - 0.5) * 1.02; F = O * (b.z > 0); xe = np.interp(y, [0.478, 0.54, 0.66, 0.78, 0.88, 0.95, 0.99], [0.0953, 0.0936, 0.0898, 0.0845, 0.0792, 0.0700, 0.0636]); m = b.c.copy(); pleats(b, X, y, 0.975, (0.16, 0.36), 14, 0.98, ND, NL, r, 0.75); pleats(b, X, y, 0.485, (0.10, 0.24), 9, 0.98, ND, NL, r, 0.6, True); b.c = m * (1 - O[:, None]) + b.c * O[:, None]
    ed = np.minimum(u, 0.80 - u) * 1.275; b.lay(ND, 0.95 * O * (b.z < 0) * band(x, 0.0024) * (y < 0.93)); b.lay(T, O * (b.z < 0) * band(np.abs(x) - 0.0068, 0.0030) * (y < 0.93))
    for s in (0, 1): swirl(b, O, ed if s == 0 else np.abs(x), y, 0.016, 0.500, 1, 1, 0.062, T) if s == 0 else swirl(b, O * (b.z < 0), np.abs(x), y, 0.020, 0.500, 1, 1, 0.062, T)
    b.lay(T, O * band(ed - 0.0030, 0.0046)); b.lay(ND, 0.8 * O * band(ed - 0.0090, 0.0011)); b.lay(T, O * band(y - 0.4845, 0.0042)); b.lay(ND, 0.8 * O * band(y - 0.4905, 0.0011)); b.lay(0x3C0D18, 1 - O)
    for y0 in (0.880, 0.790, 0.700): button(b, F, ax - xe, y, 0.022, y0)
    b.done()
    # ---- sleeves, sash, gloves
    b = cv.on('slv'); u, v = b.u, b.v
    for i in range(10): u0 = i / 10 + r.uniform(-0.03, 0.03); q = curve((u0, 0.86), (u0 + 0.02, 0.66), (u0 + r.uniform(-0.05, 0.05), r.uniform(0.30, 0.52))); b.lay(JD, 0.8 * b.stroke(q, [0.020, 0.018, 0.003], u, v, 0.9, 1.0)); b.lay(JL, 0.55 * b.stroke(q + np.array([0.032, 0.0]), [0.012, 0.012, 0.002], u, v, 0.9, 1.0))
    b.done(); b = cv.on('cuff', 'bangle0', 'bangle1'); b.lay(JL, 0.4 * ss(0.3, 0.9, b.n[:, 1])); b.done()
    b = cv.on('belt'); v = b.v; q = b.u * 30
    for v0, k in ((0.24, 0.9), (0.46, -1.1), (0.68, 0.7)): d = v - v0 - 0.035 * np.sin(q * 0.42 * k + v0 * 9); b.lay(JD, 0.9 * band(d, 0.020)); b.lay(JL, 0.7 * band(d + 0.055, 0.022))
    b.done(); b = cv.on('band'); v = b.v; b.lay(0x5C4648, 0.7 * band(v - 0.5, 0.10)); b.lay(0x140C0F, 0.7 * np.maximum(ss(0.12, 0.0, v), ss(0.9, 1.0, v))); b.done()
    b = cv.on('palm'); b.fill(0x33262A); b.lay(0x5C4648, 0.5 * ss(0.56, 0.66, b.noise(60, 1))); b.lay(0x140C0F, 0.7 * band(b.v - 0.30, 0.008)); b.done()
    b = cv.on('index', 'fingers', 'thumb'); w = (b.v - 0.52) / 0.46; b.lay(0x33262A, ss(0.46, 0.44, w)); b.lay(0x140C0F, 0.9 * band(w - 0.45, 0.025)); b.done()
    b = cv.on('trousers'); leg_folds(b, 0x301A30, 0x6F4668, 0.33); b.done(); b = cv.on('topL'); b.lay(T, 0.9 * band(b.v - 0.70, 0.030)); b.done()
    b = cv.on('scab0'); b.lay(0x6A4A40, 0.7 * band(b.u - 0.25, 0.06)); b.lay(0x1E1210, 0.7 * ss(0.44, 0.36, cv.noise(b.u * 6, b.v * 12, 1))); b.done()
    # ---- the hat
    b = cv.on('hat0'); b.lay(0x54424A, 0.5 * ss(0.4, 0.95, b.n[:, 1])); b.lay(0x1C1217, 0.7 * ss(0.44, 0.36, cv.noise(b.u * 14, b.v * 5, 1))); b.lay(0x8C2430, band(b.v - 0.10, 0.07)); b.done()
    b = cv.on('hat1'); v = b.v; b.lay(0x54424A, 0.45 * ss(0.58, 0.68, cv.noise(b.u * 20, v * 5, 1))); b.lay(0x1C1217, 0.6 * ss(0.44, 0.36, cv.noise(b.u * 16 + 3, v * 4, 2))); b.lay(T, band(v - 0.50, 0.060)); b.lay(0x1C1217, 0.9 * np.maximum(band(v - 0.572, 0.010), band(v - 0.428, 0.010)))
    for u0 in (0.36, 0.445, 0.555, 0.64): button(b, 1.0, b.u * 1.10, v * 0.42, u0 * 1.10, 0.278, 0.0100)
    b.done()
    b = cv.on('hat2', 'hat3'); w = (b.v % 0.5) / 0.49; q = (np.abs((b.u % 0.5) - 0.25) * 4 * 1.4 + w * 13) % 1; b.lay(0x7E121E, 0.8 * band(q - 0.5, 0.12)); b.lay(0xEE5A4C, 0.6 * band(q - 0.1, 0.12)); b.lay(0xF0B49A, 0.8 * band(np.abs((b.u % 0.5) - 0.25), 0.012)); b.done()


# ----------------------------------------------------------------------------------------------------- the ghost
def ghost(cv):
    c = dict(skin=0xA3C6B4, warm=0x8CB4A6, deep=0x6E9B90, light=0xCDE8D6, hroot=0x587A74, hdark=0x64867C, hlight=0xB9D2B8, htip=0xA6C6AE, hridge=0xD0E4C6); s_ = c['skin']; r = np.random.default_rng(29); N, ND, NL, T, PALE = 0x38636E, 0x21454F, 0x5E9094, 0xC9CBAE, 0x9CCBB8
    fill(cv, dict(head=s_, ear=0x8DB3A4, neck=s_, arm=s_, hand=s_, leg=s_, foot=0xB7DDCB, hair=0x8CAB97, scalp=0x6A8C80, shirt=N, slv=N, sleeve=N, collar=N, cape=N, lapel=N, coat=N, trousers=0x3C6670, rag=0x3C6670, scarf=0x2F8884, weed=0x5B6C34, shell=0xDDBFA8, gold=0x9C9A62, glass=0xD8FFE8))
    skin(cv, c); hair(cv, c)
    b = cv.on('scalp', chart=True); b.lay(0xA6C6AE, 0.5 * ss(0.58, 0.68, cv.noise(b.u * 50, b.v * 3 + b.u * 6, 1))); b.done()
    b = cv.on('head'); ax, y, f = np.abs(b.x), b.y, (b.z > 0.02).astype(float); b.lay(0x5E8C88, 0.75 * f * np.exp(-(((ax - 0.0385) / 0.026) ** 2 + ((y - 1.520) / 0.020) ** 2))); b.lay(0x6E9B90, 0.60 * f * np.exp(-(((ax - 0.062) / 0.016) ** 2 + ((y - 1.476) / 0.022) ** 2))); b.lay(0x5E8C88, 0.6 * f * b.stroke(curve((0.022, 1.5080), (0.036, 1.4980), (0.046, 1.4780)), [0.0006, 0.0018, 0.0004], ax, y, 0.8)); b.done()
    # ---- a striped shirt and a jacket with nothing left at its ends
    def stripes(b, k, Y): q = (Y / 0.030) % 1; b.lay(0xCBD3BC, k); b.lay(0x5E9490, k * ss(0.04, 0.10, q) * ss(0.50, 0.44, q)); b.lay(0x8FAFA0, 0.6 * k * ss(0.45, 0.36, b.noise(34, 1, (1, 0.3, 1))))
    b = cv.on('neck'); y, x, f = fit_p(b.y), b.x, (b.z > 0).astype(float); e = np.interp(x, [-0.08, 0, 0.08], [1.275, 1.228, 1.275]) + 0.004 * np.sin(x * 260); stripes(b, f * (y < e), y); b.lay(0x3C6670, 0.8 * f * band(y - e, 0.0016)); b.done()
    b = cv.on('shirt'); a, X, Y, k = body(b); ax = np.abs(b.x); F, B = k * (b.z > 0), k * (b.z <= 0); st = []
    for i in range(13): x0 = (i / 13 - 0.5) * 0.816 + r.uniform(-0.012, 0.012); h = r.uniform(0.05, 0.14); st.append(([(x0, 1.030), (x0, 1.045 + h * 0.4), (x0 + r.uniform(-0.02, 0.02), 1.045 + h)], [0.0068, 0.0052, 0.0008]))
    folds(b, X, Y, st, ND, NL, 0.75); e = np.interp(Y, [1.03, 1.10, 1.20, 1.26, 1.32], [0.052, 0.052, 0.058, 0.066, 0.070]); d = ax - e; stripes(b, F * (d < 0), Y); b.lay(0x3E6E70, 0.55 * F * ss(-0.022, -0.004, d) * (d < 0)); b.lay(T, F * band(d - 0.0022, 0.0022)); b.lay(ND, 0.8 * F * band(d - 0.0056, 0.0011))
    for y0 in (1.130, 1.060): button(b, F, ax, Y, 0.078, y0, 0.0098)
    b.lay(ND, 0.8 * B * band(ax, 0.0013)); b.done()
    b = cv.on('collar'); v = b.v; b.lay(ND, 0.6 * ss(0.34, 0.05, v)); b.lay(T, np.maximum(band(v - 0.80, 0.040), band(v - 0.66, 0.022))); b.done()
    b = cv.on('cape'); u, v = b.u, b.v; e = np.minimum(np.minimum(u, 1 - u) * 0.26, np.where(v < 0.985, (0.97 - v) * 0.20, 0.2)); o = (b.n[:, 2] < 0.2).astype(float); b.lay(ND, 0.5 * ss(0.45, 0.36, cv.noise(u * 9, v * 3, 1))); b.lay(T, o * np.maximum(band(e - 0.010, 0.0036), band(e - 0.021, 0.0026))); b.done()
    b = cv.on('lapel'); u = np.abs((b.u % 1) - 0.5) * 2; f = (b.n[:, 2] > -0.1).astype(float); b.lay(T, f * np.maximum(band(u - 0.0, 0.060), band(u - 1.0, 0.060))); b.done()
    b = cv.on('slv'); u, v = b.u, b.v
    for i in range(9): u0, v0 = i / 9 + r.uniform(-0.03, 0.03), r.uniform(0.35, 0.60); q = curve((u0, v0 - 0.05), (u0 + 0.08, v0), (u0 + 0.20, v0 + r.uniform(-0.03, 0.05))); b.lay(ND, 0.8 * b.stroke(q, [0.004, 0.018, 0.003], u, v, 0.9, 1.0)); b.lay(NL, 0.5 * b.stroke(q + np.array([0.0, -0.030]), [0.003, 0.013, 0.002], u, v, 0.9, 1.0))
    b.done()
    def fade(b, v, lo=0.35): n = cv.noise(b.u * 26, v * 3, 1) * 0.35; b.lay(NL, 0.55 * ss(lo - 0.15, 0.75, v + n - 0.17)); b.lay(PALE, 0.85 * ss(lo + 0.2, 1.0, v + n - 0.17)); b.lay(0xB9DFCB, 0.8 * ss(0.92, 0.98, v))
    b = cv.on('cuff'); fade(b, b.v); b.done()
    b = cv.on('coat'); u, v, x, y = b.u, b.v, b.x, b.y; ax = np.abs(x); O = (u < 0.803).astype(float); X = (u / 0.80 - 0.5) * 0.92; pleats(b, X, y, 0.985, (0.08, 0.20), 13, 0.88, ND, NL, r, 0.75); ed = np.minimum(u, 0.80 - u) * 1.15; b.lay(T, O * band(ed - 0.0022, 0.0036)); b.lay(ND, 0.8 * O * band(ed - 0.0074, 0.0011)); xe = np.interp(y, [0.80, 0.87, 0.94, 0.995], [0.077, 0.075, 0.071, 0.066])
    for y0 in (0.935, 0.850): button(b, O * (b.z > 0), ax - xe, y, 0.020, y0, 0.0098)
    tear(b, O, X, y, 0.30, 0.900, 0.016, 0.022, 0x8FB9AC, 0x17343C); tear(b, O, X, y, -0.10, 0.880, 0.014, 0.018, 0x8FB9AC, 0x17343C, -0.4); fade(b, v, 0.45); b.lay(0x17343C, (1 - O) * ss(0.98, 0.90, v)); b.done()
    b = cv.on('knot'); n = cv.noise(b.u * 8, b.v * 16, 2); b.lay(0x1C5B5C, 0.75 * ss(0.45, 0.36, n)); b.lay(0x68BDB0, 0.6 * ss(0.60, 0.70, n)); b.done()
    b = cv.on('trousers'); leg_folds(b, 0x24474F, 0x64949A, 0.35); q = ss(0.46, 0.33, b.y); b.lay(NL, 0.45 * q); b.lay(0x24474F, 0.9 * (b.z > 0) * band(b.x, 0.0014) * ss(0.79, 0.81, b.y)); b.done(); b = cv.on('hem'); b.lay(NL, 0.45 + 0 * b.v); fade(b, b.v, 0.20); b.done()
    b = cv.on('leg', 'foot', 'toe'); b.lay(0xC4EBD8, 0.8 * ss(0.30, 0.10, b.y)); b.done()
    # ---- weed, barnacles, the lantern
    b = cv.on('weed'); n = cv.noise(b.u * 40, b.v * 9, 1); b.lay(0x34461F, 0.8 * ss(0.46, 0.36, n)); b.lay(0x93A552, 0.65 * ss(0.58, 0.68, n)); b.done()
    b = cv.on('shell'); v = b.v; b.lay(0xA87F70, 0.75 * (np.abs((b.u * 9) % 1 - 0.5) < 0.16) * (v < 0.6)); b.lay(0xF6E6D2, 0.8 * band(v - 0.62, 0.07)); b.lay(0x4A3434, ss(0.72, 0.80, v)); b.done()
    b = cv.on('claw1'); b.lay(0xFFFFFF, 0.9 * np.exp(-((b.v - 0.5) / 0.22) ** 2)); b.lay(0x7FE6C8, 0.7 * np.maximum(ss(0.16, 0.0, b.v), ss(0.84, 1.0, b.v))); b.done()


PAINT.update(deckhand=deckhand, cutthroat=cutthroat, ghost=ghost)
BARE.update(deckhand=('gold', 'ribbon', 'sash'), cutthroat=('hair', 'scalp', 'pony', 'gold', 'plume'), ghost=('hair', 'scalp', 'weed', 'shell', 'gold', 'glass', 'scarf'))
