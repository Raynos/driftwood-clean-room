"""warden.py: the Pearl Warden, last guard of the Drowned Kings (V3, lane foes): a sea-dragon in court armour who failed one
queen and will not fail another. A porcelain mask with heavy lids and a gilt tear, a broken crown with the great pearl in
its brow, a widow's veil, a mantle of fins. Origin: where the sim keeps it (its middle); +Z ahead, +X its left, metres.
The pearl is where src/sim/combat/bosses.ts WARDEN_BROW says: 0.70 up, 0.94 ahead."""
import numpy as np

from kit import Foe, Rig, Paint, line, sheet, fin, globe, tube, crom, ss, unit, rgb, chain, cracks, crack_at
from sdf import A, F, ball, box, limb, melt, carve, both, rot, plane, cavity, project, normal

PEARL = A(0, 0.72, 0.92)
EYE = A(0.262, 0.49, 0.785); LOOK = unit(A(0.50, 0.04, 0.86)); ER = 0.160
SPINE = [('neck2', (0, 0.18, -0.12)), ('neck1', (0, -0.28, -0.36)), ('chest', (0, -0.80, -0.30)), ('belly', (0, -1.35, -0.12)), ('t1', (0, -1.90, -0.12)), ('t2', (0, -2.42, -0.42)), ('t3', (0, -2.74, -0.98)), ('t4', (0, -2.72, -1.62)), ('fluke', (0, -2.40, -2.16))]
S = dict(SPINE)


def bones():
    b = [('root', None, (0, 0, 0)), ('chest', 'root', S['chest']), ('neck1', 'chest', S['neck1']), ('neck2', 'neck1', S['neck2']), ('head', 'neck2', (0, 0.42, 0.14)), ('jaw', 'head', (0, 0.26, 0.62)),
         ('lidL', 'head', tuple(EYE)), ('lidR', 'head', tuple(EYE * A(-1, 1, 1))), ('crest1', 'head', (0, 0.88, 0.30)), ('crest2', 'crest1', (0, 1.22, -0.16)),
         ('belly', 'chest', S['belly']), ('t1', 'belly', S['t1']), ('t2', 't1', S['t2']), ('t3', 't2', S['t3']), ('t4', 't3', S['t4']), ('fluke', 't4', S['fluke']), ('flukeB', 'fluke', (0, -1.98, -2.62))]
    for s, n in ((1, 'L'), (-1, 'R')):
        b += [('fin1' + n, 'chest', (s * 0.52, -0.62, -0.34)), ('fin2' + n, 'fin1' + n, (s * 1.02, -0.92, -0.52)), ('fin3' + n, 'fin2' + n, (s * 1.42, -1.42, -0.70)), ('fin4' + n, 'fin3' + n, (s * 1.66, -2.02, -0.86)),
              ('veil1' + n, 'head', (s * 0.34, 0.66, 0.26)), ('veil2' + n, 'veil1' + n, (s * 0.50, 0.12, 0.10)), ('veil3' + n, 'veil2' + n, (s * 0.58, -0.44, 0.06)),
              ('barb1' + n, 'head', (s * 0.13, 0.12, 1.30)), ('barb2' + n, 'barb1' + n, (s * 0.30, -0.26, 1.34)), ('barb3' + n, 'barb2' + n, (s * 0.40, -0.70, 1.22))]
    head = {'head', 'jaw', 'lidL', 'lidR', 'crest1', 'crest2', 'veil1L', 'veil1R', 'veil2L', 'veil2R', 'veil3L', 'veil3R', 'barb1L', 'barb1R', 'barb2L', 'barb2R', 'barb3L', 'barb3R'}
    return [(n, p, tuple(big(c)) if n in head else c) for n, p, c in b]


BIG = 1.24


def big(p): return PEARL + (np.asarray(p, float) - PEARL) * BIG
def bigF(f): return F(lambda P: BIG * f.f((P - PEARL) / BIG + PEARL), big(f.lo), big(f.hi))


# ---- the sculpt ---------------------------------------------------------------------------------------


def skull():
    cran = ball((0, 0.56, 0.46), (0.40, 0.40, 0.46)); snout = limb([(0, 0.46, 0.70), (0, 0.32, 1.06), (0, 0.20, 1.36), (0, 0.14, 1.54)], [0.26, 0.165, 0.125, 0.115], [0.27, 0.165, 0.115, 0.105], n=12)
    nose = ball((0, 0.17, 1.55), (0.135, 0.105, 0.085)); cheek = both(ball((0.24, 0.34, 0.58), (0.17, 0.20, 0.27))); brow = both(limb([(0.10, 0.66, 0.93), (0.27, 0.68, 0.82), (0.41, 0.58, 0.60), (0.47, 0.50, 0.36)], [0.055, 0.075, 0.06, 0.02], n=9))
    ridge = limb([(0, 0.62, 0.90), (0, 0.40, 1.16), (0, 0.27, 1.44)], [0.07, 0.045, 0.03], n=8); spur = both(limb([(0.33, 0.30, 0.48), (0.47, 0.22, 0.22), (0.56, 0.24, -0.02)], [0.11, 0.075, 0.008], n=8))
    f = melt(0.16, cran, snout, cheek); f = melt(0.07, f, nose, brow, ridge); f = melt(0.06, f, spur)
    f = carve(f, both(ball(EYE + LOOK * 0.03, ER + 0.012)), 0.06); f = carve(f, both(ball((0.075, 0.245, 1.60), (0.026, 0.036, 0.05))), 0.03)
    return carve(f, box((0, 0.045, 1.25), (0.4, 0.05, 0.62), 0.02, rot(-14)), 0.02)


def jaw(): return melt(0.05, limb([(0, 0.16, 0.62), (0, 0.10, 1.00), (0, 0.055, 1.46)], [0.20, 0.10, 0.075], [0.09, 0.05, 0.04], n=9), both(ball((0.13, 0.20, 0.62), (0.08, 0.09, 0.13))))


def gorget():
    """the collar and breastplate: three lames over the chest"""
    c = lambda y, z, a, b, h, t: F(lambda P: np.maximum(np.abs(np.sqrt(((P[:, 0]) / a) ** 2 + ((P[:, 2] - z) / b) ** 2) - 1 - (y - P[:, 1]) * 0.35) * min(a, b) - t, np.abs(P[:, 1] - y - 0.10 * np.cos(np.arctan2(P[:, 0], P[:, 2] - z) * 1) * -1) - h), A(-a * 1.4, y - h - .2, z - b * 1.4), A(a * 1.4, y + h + .2, z + b * 1.4))
    return melt(0.03, c(-0.36, -0.37, 0.41, 0.42, 0.13, 0.035), c(-0.64, -0.34, 0.53, 0.55, 0.13, 0.035), c(-0.94, -0.28, 0.60, 0.61, 0.13, 0.035))


PA_H, PA_R = A(0.34, -0.26, -0.30), rot(0, 0, -58)


def pauldron():
    """a scallop shell on each shoulder, its hinge at the neck, its ribs running out to a scalloped hem"""
    def f(P):
        q = (P - PA_H) @ PA_R; x, y, z = q[:, 0], q[:, 1], q[:, 2]; r = np.hypot(x, z) + 1e-6; a = np.arctan2(z, x); c = np.cos(a * 9.5); hem = 0.78 * (1 + 0.055 * c) * (1 - 0.16 * (a / 1.4) ** 2); u = np.clip(r / hem, 0, 1.3)
        dome = 0.25 * np.sin(np.clip(u, 0, 1.2) * 1.9) + 0.030 * c * u; return 0.72 * np.maximum(np.maximum(np.abs(y - dome) - (0.045 - 0.018 * u), r - hem), (np.abs(a) - 1.35) * r)
    return both(melt(0.05, F(f, PA_H - 0.95, PA_H + 0.95), ball(PA_H + A(0.03, 0.05, 0), (0.12, 0.10, 0.16))))


def crown():
    """a gilt band and its points; the one over the left eye is snapped"""
    c, n = A(0, 0.70, 0.45), rot(-16); band = F(lambda P: (lambda q: np.maximum(np.abs(np.sqrt((q[:, 0] / 0.40) ** 2 + (q[:, 2] / 0.455) ** 2) - 1) * 0.42 - 0.030, np.abs(q[:, 1]) - 0.055))((P - c) @ n), c - .6, c + .6); fs = [band]
    for a, h, w in ((0, .52, .07), (34, .10, .06), (-34, .40, .055), (72, .32, .05), (-72, .32, .05), (112, .26, .045), (-112, .26, .045)):
        r = np.radians(a); p = c + n @ A(0.40 * np.sin(r), 0.02, 0.455 * np.cos(r)); o = n @ A(np.sin(r) * 0.32, 1, np.cos(r) * 0.32); fs.append(limb([p, p + o * h * 0.55 + n @ A(np.sin(r), 0, np.cos(r)) * 0.03, p + o * h], [w, w * 0.72, 0.03 if a == 34 else 0.006], n=6))
    return melt(0.045, *fs)


def claws():
    f = [limb([PEARL + A(0, 0, -0.22), PEARL + A(np.cos(a) * 0.29, np.sin(a) * 0.29, -0.12), PEARL + A(np.cos(a) * 0.30, np.sin(a) * 0.30, 0.06), PEARL + A(np.cos(a) * 0.20, np.sin(a) * 0.20, 0.22)], [0.07, 0.06, 0.05, 0.012], n=7) for a in np.radians([90, 162, 234, 306, 18])]
    return melt(0.05, ball(PEARL + A(0, 0, -0.19), (0.24, 0.24, 0.07)), *f)


BR = [0.27, 0.29, 0.42, 0.52, 0.46, 0.35, 0.26, 0.18, 0.115, 0.06]; BD = [0.28, 0.31, 0.44, 0.52, 0.45, 0.34, 0.25, 0.18, 0.13, 0.10]
BODY = [(0, 0.42, 0.20)] + [S[n] for n in ('neck2', 'neck1', 'chest', 'belly', 't1', 't2', 't3', 't4', 'fluke')]


def build(lod):
    sk = Rig(bones()); w = Foe('warden', sk, lod, 1024); k = w.k; H = 'head'
    w.blob('skull', bigF(skull()), H, k(2100, 1100), 0.030, mark=(0, 0, 1, 0), tex=1.75); w.blob('jaw', bigF(jaw()), 'jaw', k(260, 150), 0.024, mark=(0, 0, 1, 0), tex=1.3)
    w.blob('crown', bigF(crown()), H, k(1000, 520), 0.022, mark=(0, 0, 0, 1), sym=False); w.blob('claws', bigF(claws()), H, k(520, 280), 0.022, mark=(0, 0, 0, 1))
    w.blob('gorget', gorget(), lambda P: line(sk, P, ['neck2', 'neck1', 'chest', 'belly'], 0.10), k(1100, 620), 0.034, mark=(0, 0, 0, 1)); w.blob('pauldron', pauldron(), lambda P: pw(sk, P), k(1300, 760), 0.030, mark=(0, 0, 1, 0), tex=1.15)
    # ---- the long body: one loft from the skull to the tail
    R, C = k(46, 28), k(16, 11); t = np.linspace(0, 1, R); p = tube(BODY, BR, BD, C=C, up=(0, 0, 1), R=R, phase=0.0); p.t = t
    w.grid('body', p, line(sk, p.P, ['head', 'neck2', 'neck1', 'chest', 'belly', 't1', 't2', 't3', 't4', 'fluke'], 0.17), size=(210, 620), mark=(0, 0, 0.5, 0))
    # ---- shell plates down the back and the tail, each lapping the next
    for i, u in enumerate([0.36, 0.47, 0.58, 0.68, 0.77, 0.855]):
        c = crom(BODY, [u])[0]; T = unit(crom(BODY, [u + 0.02])[0] - crom(BODY, [u - 0.02])[0]); bk = unit(np.cross(T, A(1, 0, 0)) * -1); bk = bk if bk[2] < 0 or bk[1] < 0 and i > 3 else -bk; r = float(crom(np.array(BR)[:, None], [u])[0][0]); L = 0.40 * (1 - 0.07 * i)
        def Sx(a, v, c=c, T=T, bk=bk, r=r, L=L): th = (a - 0.5) * 2.5; q = r * (1.10 + 0.22 * v * np.sin(np.clip(v, 0, 1) * 1.7)); ln = L * (1 - 0.30 * np.abs(a - 0.5) * 2) * v; return c - T * 0.10 + T * ln[:, None] + (np.sin(th) * q)[:, None] * A(1, 0, 0) + (np.cos(th) * q)[:, None] * bk
        q = sheet(Sx, k(5, 4), k(9, 7)); w.grid(f'plate{i}', q, line(sk, q.P, ['neck1', 'chest', 'belly', 't1', 't2', 't3', 't4'], 0.1), 'plate', (110, 96), mark=(0, 0, 1, 0), ink=0)
    # ---- the mantle: seven rays from each shoulder, long at the back, banners at the tips
    for s, n in ((1, 'L'), (-1, 'R')):
        m = A(s, 1, 1); root = [A(0.44, -0.50, 0.02) * m, A(0.54, -0.60, -0.22) * m, A(0.50, -0.78, -0.50) * m, A(0.36, -1.02, -0.66) * m]
        tips = [A(1.30, -1.30, 0.34) * m, A(1.86, -1.62, 0.04) * m, A(2.16, -2.10, -0.30) * m, A(2.10, -2.62, -0.70) * m, A(1.80, -2.86, -1.04) * m, A(1.32, -2.72, -1.26) * m, A(0.82, -2.30, -1.24) * m]
        q = fin(root, tips, R=k(11, 8), sub=k(4, 2), dip=0.20, bow=A(0.20 * s, 0.24, 0)); w.grid('mantle' + n, q, line(sk, q.P, ['chest', 'fin1' + n, 'fin2' + n, 'fin3' + n, 'fin4' + n], 0.22), 'mantle', (300, 300), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0))
        # the veil, from under the crown down past the jaw
        root = [A(0.24, 0.72, 0.62) * m, A(0.38, 0.72, 0.44) * m, A(0.41, 0.72, 0.20) * m, A(0.26, 0.76, -0.02) * m]; tips = [A(0.50, 0.16, 0.60) * m, A(0.64, -0.06, 0.42) * m, A(0.72, -0.30, 0.12) * m, A(0.66, -0.62, -0.26) * m, A(0.40, -0.72, -0.52) * m]
        q = fin(root, tips, R=k(9, 6), sub=k(4, 2), dip=0.22, bow=A(0.14 * s, 0.06, 0.02)); q.P = big(q.P); w.grid('veil' + n, q, line(sk, q.P, ['head', 'veil1' + n, 'veil2' + n, 'veil3' + n], 0.16), 'veil', (170, 200), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.8, 0, 0))
        q = tube([A(0.10, 0.17, 1.46) * m, A(0.24, 0.00, 1.44) * m, A(0.34, -0.36, 1.36) * m, A(0.42, -0.74, 1.20) * m, A(0.40, -1.10, 1.24) * m], [0.040, 0.034, 0.028, 0.022, 0.003], C=k(6, 5), R=k(13, 9)); q.P = big(q.P); w.grid('barb' + n, q, line(sk, q.P, ['head', 'barb1' + n, 'barb2' + n, 'barb3' + n], 0.1), 'barb', (24, 130), ink=0.5)
        e = EYE * m; q = globe(e, ER, k(9, 7), k(14, 10), LOOK * m); q.P = big(q.P); w.grid('eye' + n, q, w.bone(q.P, H), 'eye', (96, 60), ink=0, mark=(0, 1, 0, 0))
        q = lid(e, ER + 0.012, LOOK * m, k(6, 5), k(12, 8)); q.P = big(q.P); w.grid('lid' + n, q, w.bone(q.P, 'lid' + n), 'lid', (80, 50), ink=0.4, mark=(0, 0, 1, 0))
    # ---- the crest, a tall fan off the crown swept back; the back fin; the lyre of the tail
    tips = [A(0, 1.62, 0.34), A(0, 1.98, -0.02), A(0, 2.02, -0.46), A(0, 1.80, -0.86), A(0, 1.40, -1.10), A(0, 0.94, -1.12), A(0, 0.48, -0.98)]
    for s, n in ((1, 'L'), (-1, 'R')):
        fan_ = [t + A(s * x, 0, 0) for t, x in zip(tips, (0.16, 0.34, 0.50, 0.58, 0.56, 0.46, 0.30))]; q = fin([A(0.05 * s, 0.90, 0.56), A(0.06 * s, 0.98, 0.36), A(0.05 * s, 0.82, 0.08), A(0.03 * s, 0.42, -0.12)], fan_, R=k(8, 6), sub=k(4, 2), dip=0.24, bow=A(-0.05 * s, 0.05, 0.10)); q.P = big(q.P); w.grid('crest' + n, q, crw(sk, q.P), 'crest', size=(230, 200), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0))
    root = [crom(BODY, [u])[0] + A(0, 0, -crom(np.array(BD)[:, None], [u])[0][0] * 0.8) * (1 if u < 0.6 else 0.7) for u in (0.24, 0.32, 0.42, 0.52, 0.62)]; tips = [A(0, -0.02, -0.92), A(0, -0.42, -1.36), A(0, -0.96, -1.52), A(0, -1.46, -1.42), A(0, -1.88, -1.22)]
    q = fin(root, tips, R=k(6, 5), sub=k(4, 2), dip=0.22); w.grid('sail', q, line(sk, q.P * A(1, 1, 0.25), ['neck2', 'neck1', 'chest', 'belly', 't1'], 0.2), size=(230, 110), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0))
    r0 = A(0, -2.56, -1.96)
    for s, n in ((1, 'A'), (-1, 'B')):
        m = A(s, 1, 1); tips = [A(0.05, -1.20, -3.10) * m, A(0.42, -1.10, -3.02) * m, A(0.86, -1.22, -2.86) * m, A(1.24, -1.62, -2.62) * m, A(1.30, -2.14, -2.36) * m, A(0.86, -2.46, -2.18) * m]
        q = fin([r0 + A(0, 0.16, -0.20), r0 + A(0.05 * s, 0.06, -0.10), r0 + A(0.07 * s, -0.04, 0.0)], tips, R=k(8, 6), sub=k(4, 2), dip=0.22, bow=A(0.10 * s, -0.10, -0.06)); w.grid('fluke' + n, q, line(sk, q.P, ['t4', 'fluke', 'flukeB'], 0.2), 'fluke', (210, 170), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0))
    q = globe(PEARL, 0.29, k(11, 8), k(16, 12)); w.grid('pearl', q, w.bone(q.P, H), size=(90, 70), mark=(1, 0, 1, 0), ink=0.6)
    w.build(560); return w


def lid(c, r, look, R, C):
    """the upper lid: a cap over the eye that turns down to shut (its bone sits at the eye's middle, its edge ahead when shut)"""
    s = unit(np.cross([0, 1, 0], look)); up = np.cross(look, s); th = np.linspace(-0.12, 1.9, R)[:, None]; ph = np.linspace(0.06, np.pi - 0.06, C)[None]
    d = np.cos(ph)[..., None] * s + np.sin(ph)[..., None] * (np.cos(th)[..., None] * look + np.sin(th)[..., None] * up); return Piece_(c + d * r)


def Piece_(P):
    from mesh import Piece
    return Piece(P, closed=False)


def pw(sk, P):
    s = (P[:, 0] > 0)[:, None]; W = np.zeros((len(P), len(sk.names))); a = ss(0.42, 0.95, np.abs(P[:, 0]))[:, None] * 0.5
    c, l, r = np.eye(len(sk.names))[[sk.index['chest'], sk.index['fin1L'], sk.index['fin1R']]]; return W + c * (1 - a) + np.where(s, l, r) * a


def crw(sk, P):
    P = P.reshape(-1, 3); d = np.linalg.norm(P - A(0, 0.72, 0.30), axis=1); a = ss(0.15, 0.55, d); b = ss(0.7, 1.3, d); low = ss(0.95, 0.35, P[:, 1]) * 0.8
    e = np.eye(len(sk.names)); h = a * (1 - low); return np.outer(1 - h, e[sk.index['head']]) + np.outer(h * (1 - b), e[sk.index['crest1']]) + np.outer(h * b, e[sk.index['crest2']])


# ---- the paint ----------------------------------------------------------------------------------------
MASK, SHADE, BLUSH, GILT, GILT2, INKC, HIDE, HIDE2, NIGHT, ROSE, BELLY = 0xFBF4FB, 0xCDB6EA, 0xF6B9D6, 0xF2BE4E, 0xA2661E, 0x2A1838, 0x7C63C6, 0x46338E, 0x261B52, 0xEE6FB4, 0xF9E3EF


def gilt(c, b, name):
    P, N = c.field_of(b, name); cv = cavity(c.foe.field[name], P, N, 0.028); b.fill(GILT); b.lay(0xFFE9A0, ss(0.25, 0.75, N[:, 1]) * 0.75); b.lay(0xCB8B2E, ss(-0.1, -0.6, N[:, 1]) * 0.7); b.lay(GILT2, ss(0.16, 0.42, cv)); b.lay(0xFFF4C8, ss(-0.18, -0.4, cv) * 0.8); return P, N


def fan(c, b, n, deep, mid, tip, ray, hem=INKC, dots=None, w=0.10):
    """a ray fin: deep at the root, bright at the hem, a pale line down every ray and its own inked edge"""
    v = b.v; f = np.abs(((b.u * (n - 1) + 0.5) % 1) - 0.5) * 2; b.fill(deep); b.lay(mid, ss(0.18, 0.62, v + f * 0.06)); b.lay(tip, ss(0.66, 0.95, v + (1 - f) * 0.10)); b.lay(deep, ss(0.55, 1.0, f) * 0.35 * (1 - ss(0.75, 0.98, v)))
    b.lay(ray, (1 - ss(w * 0.5, w, f * (0.45 + v))) * (1 - ss(0.9, 1.0, v)) * 0.95); b.lay(hem, np.maximum(ss(0.955, 0.985, v), ss(0.985, 0.996, np.abs(b.u * 2 - 1)))); return f


def paint(w, ao, size=2048):
    c = Paint(w, size); BP = lambda p: PEARL + (p - PEARL) / BIG                     # back to the head as sculpted
    # the mask: porcelain, its creases drawn, a gilt tear under each eye
    b = c.on('skull'); P, N = c.field_of(b, 'skull'); f = w.field['skull']; cv = cavity(f, P, N, 0.045); Q = BP(P); q = np.stack([np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]], 1); b.fill(MASK); b.lay(SHADE, ss(0.55, -0.35, N[:, 1]) * 0.55); kb = ss(0.02, -0.02, (Q - A(0, 0.70, 0.45)) @ (rot(-16) @ A(0, -1, 0)) + 0.0) * ss(0.72, 0.60, Q[:, 2]); b.lay(HIDE2, kb); g = np.hypot(((Q[:, 0] * 11 + 0.5 * (np.floor(Q[:, 2] * 13) % 2)) % 1 - 0.5) * 1.4, (Q[:, 2] * 13) % 1 - 0.2); b.lay(HIDE, (1 - ss(0.05, 0.14, np.abs(g - 0.62))) * kb * 0.8); kk = ss(0.14, 0.02, Q[:, 2]) * (1 - kb); b.lay(HIDE, kk)
    b.lay(BLUSH, np.exp(-(((q - A(0.30, 0.33, 0.80)) / A(0.12, 0.09, 0.16)) ** 2).sum(1)) * 0.75); b.lay(BLUSH, np.exp(-(((q - A(0, 0.16, 1.58)) / A(0.12, 0.10, 0.09)) ** 2).sum(1)) * 0.6)
    e = q - EYE; r = np.linalg.norm(e - (e @ LOOK)[:, None] * LOOK, axis=1); b.lay(0x5A3A86, ss(0.24, 0.18, r) * (e @ LOOK > -0.12)); b.lay(INKC, ss(0.196, 0.174, r) * (e @ LOOK > -0.1))
    tear = np.abs(q[:, 0] - (0.285 - 0.34 * (0.42 - q[:, 1]) * (q[:, 1] < 0.42)) + 0.01 * np.sin(q[:, 1] * 40)) ; m = (q[:, 1] < 0.40) & (q[:, 1] > 0.17) & (q[:, 2] > 0.55); tw = 0.012 + 0.022 * ss(0.40, 0.20, q[:, 1]); b.lay(INKC, (1 - ss(tw + 0.004, tw + 0.010, tear)) * m); b.lay(GILT, (1 - ss(tw - 0.004, tw, tear)) * m)
    line_ = np.abs(q[:, 1] - (0.60 - 0.45 * (q[:, 2] - 0.55))) ; b.lay(GILT, (1 - ss(0.007, 0.012, np.abs(q[:, 0] - (0.115 - 0.05 * (Q[:, 2] - 0.9))))) * (Q[:, 2] > 0.98) * (N[:, 1] > 0.1) * 0.9); del line_
    b.lay(0x8A6BBF, ss(0.10, 0.30, cv) * 0.9); b.lay(INKC, ss(0.34, 0.60, cv)); b.lay(0xFFFFFF, ss(-0.14, -0.34, cv) * 0.8); b.lay(INKC, 1 - ss(0.022, 0.030, np.linalg.norm((Q * A(1, 1, 1) - A(0, 0.245, 1.60)) * A(0, 1, 0) + np.stack([q[:, 0] - 0.075, 0 * r, (Q[:, 2] - 1.60) * 0.4], 1), axis=1)))
    segs = cracks(f, [(big((0.16, 0.72, 0.92)), (0.5, -0.4, 0.2)), (big((-0.12, 0.62, 0.95)), (-0.5, -0.5, 0.4)), (big((-0.3, 0.75, 0.6)), (-0.4, -0.5, -0.4))], 4, n=3, length=9, step=0.085); c.wound(b, crack_at(P, segs)); b.done()
    b = c.on('jaw'); P, N = c.field_of(b, 'jaw'); b.fill(MASK); b.lay(SHADE, ss(0.3, -0.5, N[:, 1]) * 0.8); b.lay(0x6A3F78, ss(0.5, 0.8, N[:, 1])); b.done()
    b = c.on('crown'); gilt(c, b, 'crown'); b.done(); b = c.on('claws'); gilt(c, b, 'claws'); b.done()
    b = c.on('gorget'); P, N = c.field_of(b, 'gorget'); cv = cavity(w.field['gorget'], P, N, 0.035); y = P[:, 1]; a = np.arctan2(P[:, 0], P[:, 2] + 0.32); b.fill(MASK); b.lay(SHADE, ss(0.35, -0.2, N[:, 1]) * 0.45)
    for yc in (-0.36, -0.64, -0.94): s_ = y - yc + 0.10 * np.cos(a); b.lay(GILT2, (1 - ss(0.014, 0.022, np.abs(s_ + 0.068)))); b.lay(GILT, (1 - ss(0.018, 0.026, np.abs(s_ + 0.100)))); b.lay(0xC9AEE6, (1 - ss(0.004, 0.008, np.abs(np.abs(((a * 3.2 / np.pi * 2) % 1) - 0.5) - 0.5) * 0.4)) * (s_ > -0.05) * 0.9); b.lay(GILT, (1 - ss(0.020, 0.028, np.hypot((((a * 6.4 / np.pi) % 1) - 0.5) * 0.26, s_ - 0.03))))
    b.lay(INKC, ss(0.20, 0.45, cv)); c.wound(b, crack_at(P, cracks(w.field['gorget'], [((0.3, -0.5, 0.15), (-0.4, -0.6, 0)), ((-0.35, -0.75, 0.2), (0.4, -0.3, 0))], 9, n=3, length=8))); b.done()
    b = c.on('pauldron'); P, N = c.field_of(b, 'pauldron'); q = (np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1) - PA_H) @ PA_R; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 2], q[:, 0]); g = np.cos(a * 9.5); hem = 0.78 * (1 + 0.055 * g) * (1 - 0.16 * (a / 1.4) ** 2); u = r / hem
    b.fill(MASK); b.lay(0xF3B7DC, ss(0.35, 0.8, u) * 0.75); b.lay(0xB48AE0, ss(0.72, 0.98, u) * 0.8); b.lay(0x8A62C4, ss(-0.72, -0.96, g) * ss(0.2, 0.4, u) * 0.95); b.lay(0xFFFFFF, ss(0.7, 0.98, g) * 0.55); b.lay(GILT, ss(0.885, 0.905, u)); b.lay(GILT2, (1 - ss(0.008, 0.016, np.abs(u - 0.885)))); b.lay(GILT, ss(0.21, 0.19, r)); b.lay(GILT2, 1 - ss(0.008, 0.016, np.abs(r - 0.2)))
    c.wound(b, crack_at(P, cracks(w.field['pauldron'], [((0.7, -0.45, -0.1), (0.3, -0.2, -0.6)), ((-0.6, -0.4, -0.2), (-0.4, -0.3, 0.5))], 5, n=3, length=8))); b.lay(0x5A3E90, (N @ PA_R[:, 1] < -0.2) * 0.8); b.done()
    # the long body: night-violet back, drawn scales on the flank, pale scutes down the front
    b = c.on('body'); th = np.abs(((b.u + 0.5) % 1) - 0.5) * 2; v = b.v; b.fill(HIDE); b.lay(HIDE2, ss(0.45, 0.95, th)); b.lay(0x9C82DE, ss(0.50, 0.30, th))
    k = v * 58; row = np.floor(k); fx = ((b.u * 16 + 0.5 * (row % 2)) % 1) - 0.5; sc = np.hypot(fx * 1.5, (k - row) - 0.15); b.lay(HIDE2, (1 - ss(0.05, 0.12, np.abs(sc - 0.72))) * ss(0.36, 0.44, th) * (sc < 1) * 0.75)
    bel = 0.30 - 0.05 * np.cos(v * 30); b.lay(BELLY, ss(bel + 0.015, bel - 0.015, th)); b.lay(0xD9A9D8, ss(0.10, 0.28, th) * (th < bel) * 0.55); s_ = (v * 30 + 0.55 * th) % 1; b.lay(0x8E5FB4, (1 - ss(0.05, 0.10, np.minimum(s_, 1 - s_))) * (th < bel)); b.lay(INKC, (1 - ss(0.008, 0.016, np.abs(th - bel)))); c.wound(b, crack_at(b.P, cracks(limb(BODY, BR, BD, (0, 0, 1)), [((0.3, -1.3, 0.3), (0, -1, 0)), ((-0.3, -1.6, 0.2), (0, 1, 0))], 12, n=3, length=8))); b.done()
    b = c.on('plate'); g = np.cos((b.u - 0.5) * 2 * np.pi * 3.5); b.fill(MASK); b.lay(0xEBB2DC, ss(0.3, 0.9, b.v) * 0.7); b.lay(0x8A62C4, ss(-0.6, -0.95, g) * ss(0.1, 0.3, b.v) * 0.85); b.lay(GILT, ss(0.80, 0.83, b.v)); b.lay(GILT2, 1 - ss(0.012, 0.026, np.abs(b.v - 0.80))); b.lay(INKC, np.maximum(ss(0.955, 0.975, b.v), ss(0.965, 0.985, np.abs(b.u * 2 - 1)))); b.done()
    b = c.on('mantle'); f = fan(c, b, 7, NIGHT, 0x8B4DC0, 0xFF9CCF, 0xFFE3A6); b.lay(GILT, (1 - ss(0.010, 0.016, np.abs(b.v - 0.13)))); y = (b.v - 0.80) * 7; b.lay(0xFFE9F5, (1 - ss(0.10, 0.16, np.hypot((1 - f) * 0.9, y))) * 0.95); b.done()
    b = c.on('veil'); f = fan(c, b, 5, 0x1C1440, 0x2E2266, 0x5A48A6, 0x8C7CD8, w=0.05); gx, gy = b.u * 14, b.v * 12; d = np.hypot((gx + 0.5 * (np.floor(gy) % 2)) % 1 - 0.5, (gy % 1) - 0.5); b.lay(0xD8CCFF, (1 - ss(0.09, 0.15, d)) * (b.v < 0.92) * 0.9); b.lay(GILT, ss(0.055, 0.045, b.v)); b.done()
    b = c.on('crest'); fan(c, b, 7, 0x7A2F92, ROSE, 0xFFD3E6, 0xFFE9B0); b.done(); b = c.on('sail'); fan(c, b, 5, HIDE2, 0xA455C6, 0xFFA8D2, 0xFFE3A6); b.done(); b = c.on('fluke'); fan(c, b, 6, HIDE2, 0xB458C4, 0xFFB4D8, 0xFFE3A6); b.done()
    b = c.on('barb'); b.fill(0xF2D9F0); b.lay(ROSE, ss(0.3, 0.9, b.v)); b.done()
    # the eyes: a wide violet iris under a heavy lid
    b = c.on('eye'); d = unit(b.P - np.where(b.P[:, :1] > 0, big(EYE), big(EYE * A(-1, 1, 1)))); lk = LOOK * A(1, 1, 1); L2 = np.where(b.P[:, :1] > 0, lk, lk * A(-1, 1, 1)); sx = unit(np.cross(np.tile(A(0, 1, 0), (len(d), 1)), L2)); up = np.cross(L2, sx); x, y = (d * sx).sum(1), (d * up).sum(1); fr = (d * L2).sum(1) > 0
    b.fill(0xFFFDFF); b.lay(0xB9A6DC, ss(0.15, 0.55, y)); r = np.hypot(x / 0.62, (y + 0.02) / 0.80); b.lay(0x2E1252, ss(1.0, 0.94, r) * fr); b.lay(0x8B35D0, ss(0.88, 0.80, r) * fr); b.lay(0xF07CE0, ss(0.80, 0.2, np.hypot(x / 0.62, (y + 0.42) / 0.55)) * (r < 0.82) * fr); b.lay(0x180630, ss(0.46, 0.40, np.hypot(x / 0.55, (y + 0.02) / 0.85)) * fr); b.lay(0xFFFFFF, ss(0.20, 0.15, np.hypot(x + 0.20, y - 0.30)) * fr); b.lay(0xFFE3FA, ss(0.11, 0.07, np.hypot(x - 0.20, y + 0.32)) * fr); b.done()
    b = c.on('lid'); b.fill(0xE6CFF2); b.lay(0xA47CCB, ss(0.75, 0.30, b.v)); b.lay(INKC, ss(0.16, 0.12, b.v)); b.lay(GILT, (1 - ss(0.03, 0.05, np.abs(b.v - 0.24)))); b.done()
    b = c.on('pearl'); d = unit(b.P - PEARL); b.fill(0xFFE4F4); b.lay(0xF590DA, ss(0.45, -0.45, d[:, 1])); b.lay(0x9A7CF0, ss(-0.1, -0.85, d[:, 1]) * 0.9); b.lay(INKC, ss(0.02, -0.12, d[:, 2])); b.lay(0xBDF0F4, np.exp(-((d - unit(A(-0.5, -0.1, 0.8))) ** 2).sum(1) * 7) * 0.6); b.lay(0xFFFFFF, ss(0.36, 0.28, np.linalg.norm(d - unit(A(0.35, 0.6, 0.75)), axis=1))); c.glow(b, 0.30 * ss(-0.1, 0.1, d[:, 2])); b.done()
    if ao is not None:
        g = np.repeat(np.repeat(ao, size // ao.shape[0], 0), size // ao.shape[1], 1); m = c.part >= 0; k = 0.3 + 0.7 * ss(0.10, 0.75, g)[..., None]; c.C = np.where(m[..., None], c.C * (np.array([0.50, 0.40, 0.66]) * (1 - k) + k), c.C)
    return c


def texture(w, size=2048, bake=True): return paint(w, w.ao(0.5) if bake else None, size)

CLIPS_REST = 'idle'
REACH = 0.5
