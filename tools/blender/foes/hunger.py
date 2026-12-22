"""hunger.py: Old Hunger, the Tide-Eater (V3, lane foes): an angler as big as a harbour that has eaten ships and drunk
tides. An underbite full of fangs, a whirlpool where its throat should be, a lamp on a stalk that looks like somebody's
window, the wreck of a brig still standing in its back, and in its brow the one eye it keeps sewn shut.
Units: src/render/bossFx.ts shows it at 2.3 (swimming, stranded) and 4.2 (the face in the wall). Origin: the height of the
sewn eye; +Z ahead. Stranded, the clips lay that eye on the origin, where the sim keeps the part the hero hits."""
import numpy as np

from kit import Foe, Rig, Paint, line, sheet, fin, globe, tube, crom, ss, unit, cracks, crack_at
from sdf import A, F, ball, box, limb, melt, carve, both, rot, cavity

EYE = A(0, 0.78, 2.08); ER = 0.60; LOOK = unit(A(0, 0.20, 1.0)); SIDE = A(1.34, 0.30, 1.96); SR = 0.29; SLOOK = unit(A(0.52, 0.06, 0.85))
SPINE = [('b1', (0, 0.10, -1.50)), ('b2', (0, 0.02, -3.00)), ('b3', (0, -0.10, -4.40)), ('b4', (0, -0.18, -5.70)), ('b5', (0, -0.14, -6.90)), ('tail', (0, 0.0, -7.90))]; S = dict(SPINE)
LURE = [A(0, 1.72, 1.05), A(0, 2.55, 1.05), A(0, 3.32, 1.65), A(0, 3.55, 2.60), A(0, 3.10, 3.30)]; LAMP = A(0, 2.56, 3.40)


def bones():
    b = [('root', None, (0, 0, 0)), ('head', 'root', (0, 0.05, -0.60)), ('jaw', 'head', (0, -0.42, 0.10)), ('eye', 'head', tuple(EYE)), ('lidU', 'head', tuple(EYE)), ('lidD', 'head', tuple(EYE))]
    b += [(f'lure{i + 1}', 'head' if i == 0 else f'lure{i}', tuple(LURE[i])) for i in range(5)]
    b += [('throat', 'head', (0, -0.55, 0.55)), ('b1', 'root', S['b1']), ('b2', 'b1', S['b2']), ('b3', 'b2', S['b3']), ('b4', 'b3', S['b4']), ('b5', 'b4', S['b5']), ('tail', 'b5', S['tail']), ('mast', 'b1', (0, 1.75, -1.60))]
    for s, n in ((1, 'L'), (-1, 'R')): b += [('pec1' + n, 'b1', (s * 1.75, -0.75, -1.05)), ('pec2' + n, 'pec1' + n, (s * 2.75, -1.10, -1.75)), ('pec3' + n, 'pec2' + n, (s * 3.60, -1.45, -2.65))]
    return b


# ---- the sculpt ---------------------------------------------------------------------------------------
def skull():
    cran = ball((0, 0.30, 0.35), (2.02, 1.55, 2.05)); face = ball((0, -0.02, 1.35), (1.92, 1.02, 1.28)); lip = limb([(1.95, -0.62, 0.35), (1.72, -0.44, 1.55), (0.95, -0.36, 2.52), (0, -0.33, 2.78), (-0.95, -0.36, 2.52), (-1.72, -0.44, 1.55), (-1.95, -0.62, 0.35)], [0.20, 0.23, 0.25, 0.27, 0.25, 0.23, 0.20], n=22)
    brow = both(limb([(0.62, 0.36, 2.50), (1.05, 0.62, 2.34), (1.62, 0.94, 1.86), (2.18, 1.42, 1.10), (2.50, 2.02, 0.42)], [0.16, 0.24, 0.27, 0.19, 0.02], n=13)); cheek = both(ball((1.60, -0.42, 1.02), (0.55, 0.45, 0.85))); ridge = limb([(0, 1.52, 1.70), (0, 1.78, 1.20), (0, 1.98, 0.30), (0, 1.78, -0.9)], [0.20, 0.24, 0.20, 0.10], n=9)
    socket = ball(EYE + A(0, 0, -0.10), (0.84, 0.80, 0.52)); f = melt(0.45, cran, face); f = melt(0.22, f, cheek, brow, ridge); f = melt(0.16, f, lip, socket)
    f = carve(f, ball(EYE + LOOK * 0.06, ER + 0.03), 0.10); f = carve(f, both(ball(SIDE + SLOOK * 0.08, SR + 0.05)), 0.10); f = carve(f, both(ball((0.40, -0.22, 2.98), (0.10, 0.07, 0.16), rot(0, 20, 30))), 0.06)
    mouth = ball((0, -1.30, 1.20), (1.66, 0.96, 1.72)); return carve(f, mouth, 0.10)


def jaw():
    """a scoop that juts past the lip, its rim standing up in a snarl at the corners"""
    out = ball((0, -0.95, 1.10), (2.16, 1.06, 2.28)); chin = ball((0, -1.35, 2.55), (1.05, 0.52, 0.72)); inn = ball((0, -0.42, 1.12), (1.80, 1.10, 1.92)); f = melt(0.35, out, chin); f = carve(f, inn, 0.10); f = carve(f, F(lambda P: -(P[:, 1] + 0.55 - 0.16 * np.sin(np.clip(np.abs(P[:, 0]) / 1.9, 0, 1) * 3.0) - 0.10 * (P[:, 2] - 1.0)), f.lo, f.hi), 0.10)
    rim = limb([(1.98, -0.52, 0.10), (1.92, -0.42, 1.30), (1.30, -0.36, 2.55), (0, -0.44, 3.18), (-1.30, -0.36, 2.55), (-1.92, -0.42, 1.30), (-1.98, -0.52, 0.10)], [0.10, 0.19, 0.22, 0.24, 0.22, 0.19, 0.10], n=22); return melt(0.14, f, rim)


LOWER = [(0, 0.34, 0.14), (0.36, 0.48, 0.16), (0.76, 0.66, 0.18), (1.14, 0.46, 0.15), (1.56, 1.34, 0.25), (1.82, 0.60, 0.15), (1.94, 0.80, 0.13)]


def tooth(x, y, z, h, w, lean, out): d = unit(A(x, 0, z - 0.9)); o = A(x, y, z); return limb([o - A(0, 0.12, 0), o + A(0, h * 0.5, 0) + d * out * 0.9 + A(lean * 0.4, 0, 0), o + A(0, h, 0) + d * out * 0.2 + A(lean, 0, 0)], [w, w * 0.72, 0.012], n=6)


def teeth_low():
    fs = []
    for i, (x, h, w) in enumerate(LOWER):
        z = 0.62 + 2.52 * np.sqrt(max(0.0, 1 - (x / 2.02) ** 2)); y = -0.36
        for s in ((1,) if x == 0 else (1, -1)):
            k = 0.55 if (i, s) == (4, -1) else 1.0 + 0.16 * np.sin(i * 7.1 + s * 2)
            fs.append(tooth(s * x, y, z, h * k, w, -s * 0.05 * h, 0.14 * h))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def teeth_up():
    fs = []
    for i, (x, h, w) in enumerate([(0.24, 0.42, 0.12), (0.70, 0.62, 0.15), (1.12, 0.44, 0.13), (1.46, 0.60, 0.14), (1.70, 0.38, 0.11)]):
        z = 0.70 + 1.86 * np.sqrt(max(0.0, 1 - (x / 2.0) ** 2)); y = -0.50
        for s in (1, -1): d = unit(A(s * x, 0, z - 0.8)); o = A(s * x, y, z); fs.append(limb([o + A(0, 0.12, 0), o - A(0, h * 0.55, 0) + d * 0.06, o - A(0, h * (1 + 0.15 * np.sin(i * 5 + s)), 0) - d * 0.03], [w, w * 0.7, 0.012], n=5))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def barnacles(spots, seed):
    r = np.random.default_rng(seed); fs = []
    for p, n, k in spots:
        p, n = A(*p), unit(A(*n)); t = unit(np.cross(n, A(0.3, 1, 0.2))); b = np.cross(n, t)
        for _ in range(k): q = p + t * r.normal(0, 0.24) + b * r.normal(0, 0.24); w = r.uniform(0.10, 0.20); fs.append(carve(limb([q - n * 0.10, q + n * w * 1.3], [w * 1.15, w * 0.62], n=3), ball(q + n * w * 1.75, w * 0.52), 0.03))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


BARN = [((1.75, 0.98, 0.75), (0.8, 0.5, 0.3), 5), ((-1.45, 1.22, 0.95), (-0.6, 0.7, 0.4), 6), ((-1.92, -0.95, 1.55), (-0.9, -0.1, 0.4), 4), ((1.25, -1.25, 2.62), (0.5, -0.2, 0.8), 4), ((0.62, 1.72, -0.55), (0.3, 1, 0), 3)]


def wreck():
    """what is left of a brig: the stump of a mainmast with its yard and top, a snapped foremast, ribs"""
    m0, m1 = A(0.10, 1.45, -1.35), A(0.42, 5.25, -2.75); d = m1 - m0; at = lambda t: m0 + d * t; fs = [limb([m0, at(0.5), m1], [0.17, 0.14, 0.10], n=6)]
    y = unit(np.cross(unit(d), A(0.12, 0.1, 1))); fs += [limb([at(0.60) - y * 1.55, at(0.60) + y * 1.10], [0.055, 0.075], n=4), limb([at(0.90) - y * 0.75, at(0.90) + y * 0.85], [0.045, 0.055], n=4), F(lambda P: (lambda q: np.maximum(np.hypot(q @ y, q @ np.cross(unit(d), y)) - 0.32, np.abs(q @ unit(d)) - 0.06) - 0.02)(P - at(0.70)), at(0.70) - .5, at(0.70) + .5)]
    f0, f1 = A(-0.45, 1.45, -2.85), A(-1.30, 3.35, -3.55); fs += [limb([f0, f1], [0.15, 0.12], n=4), limb([f1, f1 + A(-0.02, 0.38, 0.10)], [0.09, 0.02], n=3), limb([f1 + A(0.06, 0, 0.05), f1 + A(0.14, 0.30, -0.08)], [0.05, 0.01], n=3)]
    for i, z in enumerate((-1.95, -2.55, -3.15)): fs.append(limb([(0.75, 1.40 - 0.08 * i, z), (1.55, 2.05 - 0.10 * i, z - 0.18), (1.62, 2.85 - 0.22 * i, z - 0.40)], [0.10, 0.085, 0.045], n=6))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def lantern():
    """a ship's lantern grown over with flesh: a cap, a foot, four bars and a hook"""
    c = LAMP; fs = [limb([c + A(0, 0.34, 0), c + A(0, 0.50, 0), c + A(0, 0.62, 0)], [0.36, 0.22, 0.06], n=4), limb([c + A(0, -0.36, 0), c + A(0, -0.44, 0)], [0.27, 0.20], n=3), limb([c + A(0, 0.55, 0), LURE[-1] + A(0, 0.02, 0)], [0.05, 0.07], n=3)]
    for a in np.radians([45, 135, 225, 315]): o = A(np.cos(a), 0, np.sin(a)); fs.append(limb([c + o * 0.28 + A(0, 0.36, 0), c + o * 0.40, c + o * 0.25 - A(0, 0.38, 0)], [0.045, 0.05, 0.045], n=5))
    return melt(0.05, *fs)


BR = [1.55, 1.95, 1.92, 1.58, 1.16, 0.74, 0.40, 0.12]; BD = [1.35, 1.62, 1.66, 1.42, 1.08, 0.74, 0.46, 0.22]; BODY = [(0, 0.12, 0.30), (0, 0.08, -0.70)] + [p for _, p in SPINE]


def build(lod):
    sk = Rig(bones()); w = Foe('hunger', sk, lod, 1024); k = w.k; H = 'head'; al = dict(us=None)
    w.blob('skull', skull(), lambda P: hw(sk, P), k(3000, 1500), 0.070, tex=1.55); w.blob('jaw', jaw(), 'jaw', k(1900, 950), 0.070, tex=1.25); w.blob('teethL', teeth_low(), 'jaw', k(1000, 520), 0.040, mark=(0, 0, 0.6, 0), sym=False, tex=0.9); w.blob('teethU', teeth_up(), H, k(560, 300), 0.036, mark=(0, 0, 0.6, 0), tex=0.9)
    w.blob('barn', barnacles(BARN, 3), lambda P: np.where((P[:, 1] < -0.6)[:, None], w.bone(P, 'jaw'), hw(sk, P)), k(1100, 420), 0.034, sym=False, tex=0.8); w.blob('wreck', wreck(), lambda P: line(sk, P * A(0, 0, 1) + A(0, 0.1, 0), ['b1', 'b2', 'b3'], 0.3), k(1300, 640), 0.045, sym=False, tex=0.8); w.blob('lantern', lantern(), 'lure5', k(620, 330), 0.030, mark=(0, 0, 0, 1), tex=0.9)
    R, C = k(34, 22), k(22, 14); p = tube(BODY, BR, BD, C=C, up=(0, 1, 0), R=R); w.grid('body', p, line(sk, p.P, ['head', 'b1', 'b2', 'b3', 'b4', 'b5', 'tail'], 0.45), size=(330, 420))
    p = tube([p + A(0, -0.02, 0) for p in LURE], [0.20, 0.15, 0.115, 0.09, 0.07], C=k(8, 6), R=k(16, 10)); w.grid('stalk', p, line(sk, p.P, ['head', 'lure1', 'lure2', 'lure3', 'lure4', 'lure5'], 0.14), size=(50, 170))
    q = globe(LAMP, (0.30, 0.33, 0.30), k(8, 6), k(12, 8), (0, 1, 0)); w.grid('flame', q, w.bone(q.P, 'lure5'), size=(80, 60), mark=(1, 1, 0, 0), ink=0)
    q = globe(EYE, ER, k(12, 8), k(20, 14), LOOK); w.grid('eye', q, w.bone(q.P, 'eye'), size=(190, 120), mark=(0.5, 1, 0, 0), ink=0)
    for up, n in ((1, 'U'), (-1, 'D')): q = lid(up, k(8, 6), k(18, 12)); w.grid('lid' + n, q, w.bone(q.P, 'lid' + n), size=(150, 90), ink=0.5)
    for s, n in ((1, 'L'), (-1, 'R')): m = A(s, 1, 1); q = globe(SIDE * m, SR, k(7, 5), k(12, 8), SLOOK * m); w.grid('side' + n, q, w.bone(q.P, H), 'side', (70, 46), mark=(0.35, 1, 0, 0), ink=0)
    # the throat: a funnel of water turning, at the back of the mouth
    v = np.linspace(0, 1, k(6, 4))[:, None]; a = np.linspace(0, 2 * np.pi, k(20, 14), endpoint=False)[None]; r = (1 - v) ** 0.8; from mesh import Piece
    q = Piece(np.stack([1.62 * r * np.cos(a), -0.74 + 1.05 * r * np.sin(a), 1.00 - 1.50 * v + 0 * a], 2)); w.grid('gullet', q, w.bone(q.P, 'throat'), size=(180, 90), mark=(0.7, 1, 0, 0), ink=0)
    # rags of sail on the yard, fins like torn flags
    m0, m1 = A(0.10, 1.45, -1.35), A(0.42, 5.25, -2.75); d = m1 - m0; y = unit(np.cross(unit(d), A(0.12, 0.1, 1))); Y = lambda t, u: m0 + d * t + y * u
    q = fin([Y(0.60, -1.45), Y(0.60, -0.5), Y(0.60, 0.3), Y(0.60, 1.02)], [Y(0.22, -1.30) + A(0, 0, -0.35), Y(0.34, -0.85) + A(0, 0, -0.55), Y(0.12, -0.35) + A(0, 0, -0.6), Y(0.30, 0.15) + A(0, 0, -0.5), Y(0.16, 0.85) + A(0, 0, -0.3)], R=k(6, 4), sub=k(3, 2), dip=0.30, bow=A(0, 0, -0.22)); w.grid('rag', q, line(sk, q.P * A(0, 0, 1) + A(0, 0.1, 0), ['b1', 'b2', 'b3'], 0.3), size=(190, 150), us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.7, 0, 0), ink=0)
    for s, n in ((1, 'L'), (-1, 'R')):
        m = A(s, 1, 1); q = fin([A(1.62, -0.35, -0.55) * m, A(1.78, -0.70, -1.05) * m, A(1.62, -1.02, -1.60) * m], [A(3.55, -0.55, -1.25) * m, A(4.35, -1.05, -2.10) * m, A(4.60, -1.55, -3.00) * m, A(4.05, -1.95, -3.75) * m, A(3.00, -2.00, -3.70) * m, A(2.10, -1.70, -3.00) * m], R=k(9, 6), sub=k(4, 2), dip=0.26, bow=A(0.10 * s, 0.32, 0))
        w.grid('pec' + n, q, line(sk, q.P, ['b1', 'pec1' + n, 'pec2' + n, 'pec3' + n], 0.4), 'pec', (300, 230), us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0), ink=0)
    top = lambda z: crom(BODY, [np.interp(-z, [-p[2] for p in BODY], np.linspace(0, 1, len(BODY)))])[0]; hd = lambda z: float(np.interp(-z, [-p[2] for p in BODY], BD))
    root = [top(z) + A(0, hd(z) * 0.86, 0) for z in (-3.6, -4.4, -5.3, -6.2, -7.0)]; q = fin(root, [A(0, 2.75, -5.0), A(0, 2.35, -5.9), A(0, 2.20, -6.7), A(0, 1.55, -7.3), A(0, 1.30, -8.0), A(0, 0.75, -8.2)], R=k(6, 5), sub=k(4, 2), dip=0.34, bow=A(0, 0.1, 0.15)); w.grid('dorsal', q, line(sk, q.P * A(0, 0, 1), ['b2', 'b3', 'b4', 'b5', 'tail'], 0.3), size=(260, 130), us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0), ink=0)
    q = fin([A(0, 0.26, -7.75), A(0, 0.02, -7.95), A(0, -0.24, -7.75)], [A(0, 2.70, -9.60), A(0, 1.90, -9.95), A(0, 0.95, -9.55), A(0, 0.0, -9.35), A(0, -0.85, -9.45), A(0, -1.60, -9.70), A(0, -2.10, -9.30)], R=k(8, 6), sub=k(4, 2), dip=0.26); w.grid('fluke', q, line(sk, q.P, ['b5', 'tail'], 0.3), size=(230, 230), us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0), ink=0)
    del al; w.build(640); return w


def hw(sk, P):
    """the skull's back edge goes with the first of the spine"""
    P = np.asarray(P).reshape(-1, 3); a = ss(-0.3, -1.5, P[:, 2])[:, None]; e = np.eye(len(sk.names)); return e[sk.index['head']] * (1 - a) + e[sk.index['b1']] * a


def lid(up, R, C):
    """half a shell over the eye; shut at rest (its edge on the middle line), it opens by turning away about the eye's own side axis"""
    s = A(1, 0, 0); u = np.cross(LOOK, s) * up; u = u if u[1] * up > 0 else -u; th = np.linspace(0.02 if up > 0 else -0.02, 1.95, R)[:, None]; ph = np.linspace(0.04, np.pi - 0.04, C)[None]; r = ER + (0.055 if up > 0 else 0.030); from mesh import Piece
    d = np.cos(ph)[..., None] * s * up + np.sin(ph)[..., None] * (np.cos(th)[..., None] * LOOK + np.sin(th)[..., None] * u); return Piece(EYE + d * r, closed=False)


# ---- the paint ----------------------------------------------------------------------------------------
HIDE, HIDE2, HIDE3, BELLY, BELLY2, GUM, INKC, BONE, CYAN, LAMPC, WOOD, WOOD2 = 0x3B45A6, 0x23266E, 0x5C74D8, 0xB9C6F4, 0x7F88D0, 0x8A2E78, 0x130F33, 0xFFF3D6, 0x6FF4FF, 0xFFC95A, 0x9A6A4E, 0x4E2E3C


def torn(b, n, deep, mid, tip, ray):
    v = b.v; f = np.abs(((b.u * (n - 1) + 0.5) % 1) - 0.5) * 2; b.fill(deep); b.lay(mid, ss(0.15, 0.6, v + f * 0.08)); b.lay(tip, ss(0.70, 0.96, v + (1 - f) * 0.10)); b.lay(deep, ss(0.5, 1.0, f) * 0.4 * (1 - ss(0.75, 0.98, v))); b.lay(ray, (1 - ss(0.06, 0.12, f * (0.45 + v))) * (1 - ss(0.88, 1.0, v)) * 0.9)
    h = np.hypot((f - 0.75) * 0.9, ((v * 3.1 + np.floor(b.u * (n - 1) + 0.5) * 0.37) % 1 - 0.5) * 0.9); b.lay(INKC, (1 - ss(0.10, 0.14, h)) * (v > 0.35) * (v < 0.9) * 0.85); b.lay(INKC, np.maximum(ss(0.955, 0.985, v), ss(0.985, 0.996, np.abs(b.u * 2 - 1))))


def spots(P, cell, seed):
    """round marks in a loose grid over a skin: distance to the nearest, in cells"""
    q = P / cell; i = np.floor(q); best = np.full(len(P), 9.0); o = np.stack(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1], indexing='ij'), -1).reshape(-1, 3)
    for d in o: j = i + d; h = np.sin(j @ np.array([[127.1, 269.5, 113.5], [311.7, 183.3, 271.9], [74.7, 246.1, 124.6]]) + seed) * 43758.5453; c = j + (h - np.floor(h)) * 0.8 + 0.1; best = np.minimum(best, np.linalg.norm(q - c, axis=1))
    return best


def paint(w, ao, size=2048):
    c = Paint(w, size); f = w.field['skull']; b = c.on('skull'); P, N = c.field_of(b, 'skull'); cv = cavity(f, P, N, 0.10); q = np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1); b.fill(HIDE); b.lay(HIDE2, ss(0.5, 1.5, P[:, 1] + 0.10 * np.sin(P[:, 2] * 5) + 0.08 * np.sin(P[:, 0] * 7))); b.lay(HIDE3, ss(0.30, -0.25, P[:, 1]) * ss(0.4, 1.4, P[:, 2]) * 0.75)
    s = spots(P, 0.42, 1.0); b.lay(HIDE3, (1 - ss(0.17, 0.21, s)) * ss(0.2, 0.7, P[:, 1]) * 0.55); lip = ss(0.06, 0.10, 0.34 - np.abs(P[:, 1] + 0.38 + 0.10 * (q[:, 0] / 1.9) ** 2)) * ss(0.50, 0.30, N[:, 1]) * (P[:, 2] > 0.3); b.lay(GUM, lip * 0.9); b.lay(0xD868B4, lip * ss(-0.15, -0.35, cv) * 0.8)
    m = np.linalg.norm((P - A(0, -1.30, 1.20)) / A(1.66, 0.96, 1.72), axis=1); b.lay(0x3A1048, ss(1.05, 1.01, m)); rib = np.abs(((np.arctan2(P[:, 0], P[:, 2] - 0.4) * 5) % 1) - 0.5); b.lay(0x5E1C62, ss(0.34, 0.42, rib) * ss(1.04, 1.01, m) * 0.8)
    e = P - EYE; r = np.linalg.norm(e - (e @ LOOK)[:, None] * LOOK, axis=1); b.lay(HIDE2, ss(1.02, 0.86, r) * (e @ LOOK > -0.4)); b.lay(INKC, ss(0.74, 0.66, r) * (e @ LOOK > -0.5)); a = np.arctan2(e[:, 1], e[:, 0]); b.lay(HIDE3, (1 - ss(0.02, 0.045, np.abs(r - 0.93))) * (e @ LOOK > -0.4) * 0.9)
    e = q - SIDE; r = np.linalg.norm(e - (e @ SLOOK)[:, None] * SLOOK, axis=1); b.lay(INKC, ss(0.44, 0.33, r) * (e @ SLOOK > -0.2))
    b.lay(HIDE2, ss(0.10, 0.30, cv) * 0.9); b.lay(INKC, ss(0.34, 0.60, cv)); b.lay(0x8FA6F2, ss(-0.16, -0.40, cv) * ss(-0.3, 0.2, P[:, 1]) * 0.85); sc = np.abs(P[:, 0] * 0.8 + (P[:, 1] - 1.3) * 0.6 + 1.05); b.lay(0xC6B6EE, (1 - ss(0.018, 0.034, sc)) * (P[:, 2] > 0.6) * (P[:, 1] > 0.75) * 0.9)
    c.wound(b, crack_at(P, cracks(f, [((0.8, 1.2, 2.0), (0.6, 0.5, -0.4)), ((-0.7, 0.3, 2.5), (-0.7, -0.3, 0)), ((1.2, 1.3, 1.3), (0.2, 0.6, -0.8)), ((-0.5, 1.6, 1.4), (-0.3, 0.4, -1))], 4, n=3, step=0.24, length=9, w0=0.052))); b.done()
    b = c.on('jaw'); f = w.field['jaw']; P, N = c.field_of(b, 'jaw'); cv = cavity(f, P, N, 0.10); b.fill(HIDE); b.lay(BELLY2, ss(-0.75, -1.15, P[:, 1])); b.lay(BELLY, ss(-1.10, -1.45, P[:, 1] + 0.05 * np.sin(P[:, 0] * 6))); g = np.abs(((np.arctan2(P[:, 0], P[:, 2] + 0.6) * 6.5) % 1) - 0.5); b.lay(BELLY2, ss(0.36, 0.44, g) * ss(-0.95, -1.25, P[:, 1]) * 0.9)
    rim = ss(-0.70, -0.60, P[:, 1]); b.lay(GUM, rim); b.lay(0xD868B4, rim * ss(0.35, 0.75, N[:, 1]) * 0.75); inn = np.linalg.norm((P - A(0, -0.42, 1.12)) / A(1.80, 1.10, 1.92), axis=1); i_ = ss(1.05, 1.01, inn) * (P[:, 1] < -0.45); b.lay(0x4A1450, i_); b.lay(0x8E2E76, i_ * np.exp(-((P[:, 0] / 0.7) ** 2))); b.lay(INKC, ss(0.34, 0.60, cv)); b.lay(HIDE2, ss(0.10, 0.28, cv) * (1 - rim) * 0.7)
    c.wound(b, crack_at(P, cracks(f, [((1.5, -1.0, 2.0), (-0.3, -0.7, 0.4)), ((-1.3, -1.1, 2.2), (0.3, -0.6, 0.4))], 8, n=3, step=0.24, length=8, w0=0.050))); b.done()
    for n, y0, sg in (('teethL', -0.36, 1), ('teethU', -0.50, -1)): b = c.on(n); P, N = c.field_of(b, n); h = (P[:, 1] - y0) * sg; b.fill(BONE); b.lay(0xC98E9E, ss(0.34, 0.02, h)); b.lay(GUM, ss(0.06, -0.02, h)); b.lay(0xE8C99A, (np.abs(((h * 5.0 + P[:, 0]) % 1) - 0.5) > 0.42) * (h < 0.5) * 0.6); b.done()
    b = c.on('barn'); P, N = c.field_of(b, 'barn'); cv = cavity(w.field['barn'], P, N, 0.05); b.fill(0xE8DDF6); b.lay(0xA892D6, ss(0.3, -0.5, N[:, 1])); b.lay(0x2A1550, ss(0.30, 0.50, cv)); b.lay(0x8D77C4, (np.abs(((np.arctan2(N[:, 0], N[:, 2]) * 2.6) % 1) - 0.5) > 0.36) * 0.8); b.done()
    b = c.on('wreck'); P, N = c.field_of(b, 'wreck'); g = (P[:, 0] * 3 + P[:, 2] * 4 + np.sin(P[:, 1] * 1.4) * 0.6) % 1; b.fill(WOOD); b.lay(0xC79468, ss(0.2, 0.8, N[:, 1] + N[:, 0] * 0.4) * 0.8); b.lay(WOOD2, (1 - ss(0.05, 0.13, np.abs(g - 0.5))) * 0.85); b.lay(WOOD2, ss(0.0, -0.7, N[:, 1]) * 0.6); b.lay(0x3E8A7E, ss(2.5, 1.7, P[:, 1] + 0.3 * np.sin(P[:, 0] * 9 + P[:, 2] * 7)) * 0.8); band = np.abs((P[:, 1] * 1.15) % 1 - 0.5); b.lay(0x3A3560, (1 - ss(0.05, 0.07, band)) * (np.hypot(P[:, 0] - 0.1 - (P[:, 1] - 1.45) * 0.085, P[:, 2] + 1.35 + (P[:, 1] - 1.45) * 0.37) < 0.3)); b.done()
    b = c.on('lantern'); P, N = c.field_of(b, 'lantern'); cv = cavity(w.field['lantern'], P, N, 0.04); b.fill(0xD99A3E); b.lay(0xFFE08A, ss(0.2, 0.7, N[:, 1]) * 0.8); b.lay(0x7A4320, ss(0.0, -0.6, N[:, 1]) * 0.8); b.lay(0x4A2418, ss(0.2, 0.5, cv)); b.lay(HIDE, ss(3.09, 3.16, P[:, 1])); b.done()
    b = c.on('flame'); d = unit(b.P - LAMP); b.fill(LAMPC); b.lay(0xFFF6CC, ss(0.35, -0.25, d[:, 1])); b.lay(0xFF8A3A, ss(0.45, 0.85, d[:, 1])); c.glow(b, 1.0); b.done()
    b = c.on('stalk'); b.fill(HIDE2); b.lay(HIDE3, (np.abs(((b.v * 9) % 1) - 0.5) < 0.17) * 0.8); b.lay(0xFFB060, ss(0.86, 1.0, b.v) * 0.7); b.done()
    # the body: dark back, pale ribbed belly, a line of cold lamps along the flank
    b = c.on('body'); P = b.P; th = np.abs(((b.u + 0.25) % 1) - 0.5) * 2; v = b.v; up = np.clip((P[:, 1] - np.interp(-P[:, 2], [-p[2] for p in BODY], [p[1] for p in BODY])) / np.interp(-P[:, 2], [-p[2] for p in BODY], BD), -1, 1); b.fill(HIDE); b.lay(HIDE2, ss(0.15, 0.6, up + 0.10 * np.sin(P[:, 2] * 4))); s = spots(P, 0.62, 3.0); b.lay(HIDE3, (1 - ss(0.20, 0.25, s)) * ss(0.0, 0.35, up) * 0.5); be = ss(-0.34, -0.42, up + 0.05 * np.sin(P[:, 2] * 3.2)); b.lay(BELLY2, be); b.lay(BELLY, ss(-0.52, -0.62, up)); b.lay(BELLY2, (1 - ss(0.06, 0.12, np.abs(((P[:, 2] * 2.4 + up * 0.6) % 1) - 0.5))) * be); b.lay(INKC, 1 - ss(0.012, 0.024, np.abs(up + 0.38 + 0.05 * np.sin(P[:, 2] * 3.2))))
    ph = 1.0 * np.hypot((P[:, 2] * 1.7) % 1 - 0.5, (up - 0.02 - 0.08 * np.sin(P[:, 2] * 1.6)) * 2.4 * np.interp(-P[:, 2], [-p[2] for p in BODY], BD)); on = (P[:, 2] < -1.3) & (P[:, 2] > -7.6); b.lay(INKC, (1 - ss(0.26, 0.31, ph)) * on); b.lay(CYAN, (1 - ss(0.17, 0.21, ph)) * on); b.lay(0xF2FFFF, (1 - ss(0.07, 0.10, ph)) * on); c.glow(b, (1 - ss(0.17, 0.21, ph)) * on * 0.9); del th, v
    c.wound(b, crack_at(P, cracks(limb(BODY, BR, BD), [((1.7, 0.8, -1.6), (0.1, 0.3, -1)), ((-1.7, 0.6, -2.4), (0, -0.4, -1)), ((1.2, 0.9, -3.8), (0, -0.4, -1))], 6, n=3, step=0.30, length=8, w0=0.06))); b.done()
    b = c.on('rag'); v = b.v; b.fill(0xE8DCC8); b.lay(0xB8486A, (np.abs(((b.u * 4) % 1) - 0.5) < 0.24) * 0.9); b.lay(0x8A7AA8, ss(0.35, 1.0, v) * 0.65); gx = np.hypot((b.u * 5) % 1 - 0.5, (v * 3.3 + np.floor(b.u * 5) * 0.4) % 1 - 0.5); b.lay(INKC, (1 - ss(0.13, 0.17, gx)) * (v > 0.3) * 0.9); b.lay(INKC, np.maximum(ss(0.95, 0.98, v), ss(0.98, 0.995, np.abs(b.u * 2 - 1)))); b.done()
    for n, k in (('pec', 6), ('dorsal', 6), ('fluke', 7)): b = c.on(n); torn(b, k, HIDE2, 0x5B4CC4, 0xB07CF0, 0x86E8FF); b.done()
    b = c.on('gullet'); a = b.u * 2 * np.pi; v = b.v; g = (b.u * 3 + v * 1.6) % 1; b.fill(0x1A2A86); b.lay(0x2E7AD8, ss(0.30, 0.42, g) * ss(0.98, 0.86, g)); b.lay(CYAN, ss(0.52, 0.60, g) * ss(0.90, 0.80, g)); b.lay(0xF4FFFF, ss(0.64, 0.68, g) * ss(0.78, 0.73, g)); b.lay(0x08061E, ss(0.72, 0.95, v)); c.glow(b, (0.35 + 0.65 * ss(0.5, 0.6, g) * ss(0.92, 0.8, g)) * (1 - ss(0.7, 0.95, v))); del a; b.done()
    # the sewn eye: gold as the lamp, slit like a cat's
    b = c.on('eye'); d = unit(b.P - EYE); up = unit(np.cross(LOOK, A(1, 0, 0))); up = up * np.sign(up[1]); x, y, fr = d[:, 0], d @ up, d @ LOOK > 0; r = np.hypot(x, y); an = np.arctan2(y, x); b.fill(0xFFEFC8); b.lay(0xE89A5A, ss(0.80, 0.95, r)); b.lay(0x5A1E1E, ss(0.80, 0.77, r) * fr); b.lay(0xFFB02E, ss(0.74, 0.71, r) * fr); b.lay(0xFF6A2A, ss(0.50, 0.70, r + 0.05 * np.sin(an * 16)) * (r < 0.73) * fr); b.lay(0xFFE77A, ss(0.46, 0.30, r + 0.05 * np.sin(an * 16 + 1)) * fr); b.lay(0x1A0820, ss(1.0, 0.9, np.hypot(x / 0.15, y / 0.60)) * fr); b.lay(0xFFFFFF, ss(0.15, 0.11, np.hypot(x + 0.26, y - 0.34)) * fr); c.glow(b, 0.55 * ss(0.76, 0.72, r) * fr); b.done()
    for n, sg in (('lidU', 1), ('lidD', -1)): b = c.on(n); v = b.v; b.fill(HIDE); b.lay(HIDE2, ss(0.6, 0.9, v)); b.lay(HIDE3, ss(0.05, 0.12, v) * ss(0.36, 0.26, v) * 0.8); b.lay(INKC, ss(0.045, 0.030, v)); st = np.abs(((b.u * 7 + 0.18 * sg) % 1) - 0.5); m = (v < 0.34) * (np.abs(b.u - 0.5) < 0.44); b.lay(INKC, (1 - ss(0.13, 0.17, st)) * m * (v < 0.33)); b.lay(0xF3D9A6, (1 - ss(0.07, 0.10, st)) * m * (v < 0.30)); b.lay(INKC, (1 - ss(0.13, 0.18, np.hypot(st * 1.0, (v - 0.31) * 2.4))) * m); b.done()
    b = c.on('side'); P = b.P; L = np.where(P[:, :1] > 0, SLOOK, SLOOK * A(-1, 1, 1)); d = unit(P - np.where(P[:, :1] > 0, SIDE, SIDE * A(-1, 1, 1))); k = (d * L).sum(1); r = np.sqrt(np.maximum(0, 1 - k * k)); fr = k > 0; b.fill(0xD8FBFF); b.lay(0x74D6F4, ss(0.45, 0.9, r)); b.lay(0x0C1C4A, ss(0.26, 0.20, r) * fr); c.glow(b, 0.75 * fr); b.done()
    if ao is not None:
        g = np.repeat(np.repeat(ao, size // ao.shape[0], 0), size // ao.shape[1], 1); k = 0.32 + 0.68 * ss(0.10, 0.75, g)[..., None]; lit = np.isin(c.names[np.maximum(c.part, 0)], ['eye', 'sideL', 'sideR', 'flame', 'gullet']) | (c.part < 0); c.C = np.where(lit[..., None], c.C, c.C * (np.array([0.40, 0.38, 0.68]) * (1 - k) + k))
    return c


REACH = 1.6
VIEW = dict(at=(0, 0.8, -1.6), span=11.5)
STRIP = dict(at=(0, 0.6, -1.4), span=13.0)
