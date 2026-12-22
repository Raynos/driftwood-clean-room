"""cast.py: everybody but Kit (V3, lane hero). A figure is Kit's drawing (hero_sculpt.py) worn by another body: the same head,
hands, cloth and boots, carried to that person's heights, widths and limb lengths, with the garments that differ written new.

Numbers are in the drawing's own space (rig.py DRAFT_BODY); `fit` carries them to the body as worn. The paint reads the
drawing's space too (Body.draft), so a seam painted at a height stays on its seam whatever the proportions.
"""
import math

import numpy as np

import hero_sculpt as H
from hero_sculpt import CLOTH, GOLD, HAIR, SKIN, Hero, at_y, hp, loft_y, rbox, rx, ry, rz, torso_r
from mesh import Cage, Piece, TAU, V, around, chain, crom, solid, ss, tube, unit
from rig import DRAFT_BODY as D
from rig import Skeleton

ARMS = {'arm', 'slv', 'band', 'cuff', 'palm', 'index', 'fingers', 'thumb', 'bangle', 'claw'}
LEGS = {'leg', 'boot', 'sole', 'top', 'hem', 'foot', 'toe', 'sandal'}
HEADS = {'head', 'ear', 'scalp', 'lock', 'bun', 'flower', 'hat', 'tuft', 'beard', 'tash', 'nose', 'cap', 'fin'}


class Figure(Hero):
    ARMPIT = 0.036
    PARTS = 'head hair neck shirt collar arms hands legs boots belt'
    # heights as drawn -> as worn; how wide (x, z) the trunk is at a drawn height
    FIT_Y = H.FIT_Y; GIRTH = [(0, 1, 1), (2, 1, 1)]
    # the head: size, and its width and depth over that; the chin as worn
    HEAD, CHIN = (1.12, 1.0, 1.0), 1.414
    # shoulder x, y; upper arm, forearm (m); how thick; the hand's size
    ARM = (0.132, 1.322, 0.243, 0.214, 1.0, 1.0)
    # hip x, foot x; how thick the leg; the foot's size
    LEG = (0.088, 0.100, 1.0, 1.0)
    # how far the collar moves up from where it is drawn: it does not stretch
    COLLAR = 0.062
    # springs: name, parent, place as drawn, which part's fit carries it ('raw': as worn)
    EXTRA = []
    # where the face is drawn (charMat.ts FacePlace)
    FACE = dict(eye=(0.0400, 1.5275, 0.0300, 0.0290), mouth=(1.4645, 0.0335), brow=0.0405, iris=(0x34160c, 0xb5662a), line=0x34180f)

    @classmethod
    def fy(cls, y): return np.interp(y, [a for a, _ in cls.FIT_Y], [b for _, b in cls.FIT_Y])

    @classmethod
    def body(cls):
        f = lambda k: float(cls.fy(D[k])); k = cls.HEAD[0]; sx, sy, up, fo, _, hand = cls.ARM; hx, fx, _, ft = cls.LEG
        return dict(D, hip_y=f('hip_y'), hip_x=hx, knee_y=f('knee_y'), foot_x=fx, ankle_y=D['ankle_y'] * ft, ankle_z=D['ankle_z'] * ft, ball_y=D['ball_y'] * ft, ball_z=D['ball_z'] * ft, heel_z=D['heel_z'] * ft,
                    pelvis_y=f('pelvis_y'), spine_y=f('spine_y'), chest_y=f('chest_y'), neck_y=f('neck_y'), head_y=cls.CHIN - 0.010 * k, crown_y=cls.CHIN + 0.266 * k, clav_x=D['clav_x'] * sx / D['shoulder_x'], clav_y=sy + 0.010, shoulder_x=sx, shoulder_y=sy, upper=up, fore=fo, palm=D['palm'] * hand)

    def skeleton(self, draft=False):
        if draft: return Skeleton(D, [(n, p, q) for n, p, q, _ in self.EXTRA])
        return Skeleton(self.body(), [(n, p, self.fit(np.array([q]), k)[0]) for n, p, q, k in self.EXTRA])

    def face(self):
        """the drawn face's place, for the shader; it goes in the GLB's extras"""
        return dict(self.FACE, plaster=None, fit=(1.424, self.CHIN, self.HEAD[0]))

    # ---- the drawing onto the body
    def fit(self, P, name, arm=None):
        P = np.array(P, float); part = name.rstrip('0123456789LR')
        if part == 'raw' or part in getattr(self, 'RAW', ()): return P
        if part == 'collar': q = self.fit_trunk(P); q[..., 1] = P[..., 1] + self.COLLAR; return q
        if part in HEADS: k, x, z = self.HEAD; return np.stack([P[..., 0] * k * x, self.CHIN + (P[..., 1] - 1.424) * k, P[..., 2] * k * z], -1)
        if part in ARMS: return self.fit_arm(P)
        if part in LEGS: return self.fit_leg(P)
        q = self.fit_trunk(P)
        if part == 'trousers': t = ss(0.815, 0.735, P[..., 1])[..., None]; return q * (1 - t) + self.fit_leg(P) * t
        return q if arm is None else q * (1 - arm[..., None]) + self.fit_arm(P) * arm[..., None]

    def fit_trunk(self, P):
        g = np.array(self.GIRTH); y = P[..., 1]; return np.stack([P[..., 0] * np.interp(y, g[:, 0], g[:, 1]), self.fy(y), P[..., 2] * np.interp(y, g[:, 0], g[:, 2])], -1)

    def fit_arm(self, P):
        sx, sy, up, fo, thick, hand = self.ARM; s = np.where(P[..., 0] < 0, -1.0, 1.0); t = math.radians(D['arm_out']); d = np.stack([s * math.sin(t), np.full(s.shape, -math.cos(t)), 0 * s], -1)
        v = P - np.stack([s * D['shoulder_x'], np.full(s.shape, D['shoulder_y']), np.full(s.shape, D['shoulder_z'])], -1); a = (v * d).sum(-1); r = v - d * a[..., None]
        U, F = D['upper'], D['fore']; b = np.interp(a, [-1, 0, U, U + F, U + F + 1], [-1, 0, up, up + fo, up + fo + hand]); k = np.interp(a, [U + F - 0.03, U + F + 0.02], [thick, hand])
        return np.stack([s * sx, np.full(s.shape, sy), np.full(s.shape, D['shoulder_z'])], -1) + d * b[..., None] + r * k[..., None]

    def fit_leg(self, P):
        hx, fx, thick, ft = self.LEG; y = P[..., 1]; s = np.where(P[..., 0] < 0, -1.0, 1.0); u = np.clip((D['hip_y'] - y) / (D['hip_y'] - D['ankle_y']), 0, 1); c0 = D['hip_x'] + (D['foot_x'] - D['hip_x']) * u; c1 = hx + (fx - hx) * u
        k = np.interp(y, [0.16, 0.24], [ft, thick]); return np.stack([s * (c1 + (P[..., 0] * s - c0) * k), self.fy(y), P[..., 2] * k], -1)

    # ---- garments several of them wear
    def trousers(self, rows, cuff_y=None, swell=1.0):
        """long trousers: rows (y, half width, front, back) down each leg, from the crotch"""
        sk, b = self.sk, self.b; top = [(0.810, 0, -0.004, 0.150, 0.106, 0.112), (0.850, 0, -0.004, 0.147, 0.104, 0.114), (0.905, 0, -0.003, 0.139, 0.102, 0.110), (0.950, 0, -0.001, 0.129, 0.098, 0.099), (0.988, 0, 0.0, 0.122, 0.092, 0.090)]; ys = [0.988, 0.950, 0.905, 0.852]
        P = loft_y(top, ys, 16, 2.2); Vx = [q for r in P for q in r]; F, UV = [], []; idx = np.arange(len(ys) * 16).reshape(len(ys), 16); n = 3 + len(rows)
        for i in range(3):
            for j in range(16): k = (j + 1) % 16; F.append([idx[i, j], idx[i + 1, j], idx[i + 1, k], idx[i, k]]); a, c, u0, u1 = i / n, (i + 1) / n, j / 16, (j + 1) / 16; UV.append([(u0, a), (u0, c), (u1, c), (u1, a)])
        m = [len(Vx), len(Vx) + 1, len(Vx) + 2]; Vx += [V(0, 0.800, -0.062), V(0, 0.785, 0.0), V(0, 0.800, 0.058)]
        for s in (1, -1):
            prev = [idx[-1, (s * j) % 16] for j in range(9)] + m
            for r, (y, a, bf, bb) in enumerate(rows):
                cur = []; u = (D['hip_y'] - y) / (D['hip_y'] - D['ankle_y']); cx = D['hip_x'] + (D['foot_x'] - D['hip_x']) * u - 0.010 * ss(0.62, 0.78, y); cz = np.interp(y, [0.09, 0.40, 0.468, 0.60, 0.80], [-0.014, 0.0, 0.004, 0.003, -0.002])
                for j in range(12): t = math.radians(90 + (j - 4) * 30); cur.append(len(Vx)); sn, cs = math.sin(t), math.cos(t); Vx.append(V(s * (cx + a * math.copysign(abs(sn) ** 0.92, sn)), y, cz + (bf if cs > 0 else bb) * math.copysign(abs(cs) ** 0.92, cs)))
                for j in range(12):
                    k = (j + 1) % 12; a_, c = (3 + r) / n, (4 + r) / n; ub = 0.0 if s > 0 else 0.5; u0, u1 = ub + 0.5 * j / 12, ub + 0.5 * (j + 1) / 12; q = [prev[j], cur[j], cur[k], prev[k]]; uv = [(u0, a_), (u0, c), (u1, c), (u1, a_)]
                    F.append(q if s > 0 else q[::-1]); UV.append(uv if s > 0 else uv[::-1])
                prev = cur
        c = Cage(np.array(Vx), F, UV, np.zeros((len(Vx), 1))).smooth(1); c.W = self.trouser_w(c.V); b.cage('trousers', c, 'trousers', CLOTH, group=6)

    def trouser_w(self, P):
        sk = self.sk; P = np.asarray(P).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); side = ss(-0.022, 0.022, P[:, 0]); k = ss(0.915, 0.790, P[:, 1]); sh = ss(D['knee_y'] + 0.045, D['knee_y'] - 0.045, P[:, 1])
        W[:, sk.index['hips']] = 1 - k; W[:, sk.index['legL']] = k * side * (1 - sh); W[:, sk.index['legR']] = k * (1 - side) * (1 - sh); W[:, sk.index['shinL']] = k * side * sh; W[:, sk.index['shinR']] = k * (1 - side) * sh; return W

    def hems(self, prof, bone=None, chart='hem', mark=CLOTH):
        """a turned-up band round each leg: profile [(y, radius)] from the inside up, over and down"""
        prof = prof if self.hi else [prof[k] for k in range(len(prof)) if k % 2 == 0 or k == len(prof) - 1]; C = self.r(12, 20)
        for s, S in ((1, 'L'), (-1, 'R')):
            P = np.array([[V(s * (0.0965 + r * math.sin(t)), y, -0.001 + r * 1.04 * math.cos(t)) for t in np.arange(C) / C * TAU] for y, r in prof]); self.b.grid('hem' + S, Piece(P, flip=True), self.trouser_w(P), chart, mark, group=46 if s > 0 else 47)

    def skirt_w(self, P):
        """cloth over two legs: each side goes with its own thigh, the middle with both, the hem half with the shins"""
        sk = self.sk; P = np.asarray(P, float).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); side = ss(-0.10, 0.10, P[:, 0]); k = ss(0.93, 0.66, P[:, 1]) * 0.82; sh = ss(0.56, 0.38, P[:, 1]) * 0.42
        W[:, sk.index['hips']] = 1 - k
        for S, s in (('L', side), ('R', 1 - side)): W[:, sk.index['leg' + S]] = k * s * (1 - sh); W[:, sk.index['shin' + S]] = k * s * sh
        return W

    def buckle(self, o=V(0.0, 0.971, 0.1085), size=1.0):
        sk, b = self.sk, self.b; w, h, r = 0.034 * size, 0.0255 * size, 0.0058; path = np.array([o + V(x, y, 0) for x, y in ((w, 0), (w, h), (0, h), (-w, h), (-w, 0), (-w, -h), (0, -h), (w, -h))]); K = []
        for k in range(8): p = path[k]; out = unit(p - o) * V(1, 1, 0); cr = 1.35 if k % 2 else 1.0; K.append([p + out * r * cr, p + V(0, 0, r * 1.1), p - out * r * cr, p - V(0, 0, r)])
        G = np.array(K).transpose(1, 0, 2); G = np.concatenate([G, G[:1]]); b.grid('buckle', Piece(G, flip=False), solid(sk, G, 'hips'), 'gold', GOLD, group=51, v=(0.62, 0.8))
        p = rbox(o + V(0.0, 0, 0.001), (0.0052, 0.024 * size, 0.0042), None, 3, 6, 0.3, 'low'); b.grid('tongue', p, solid(sk, p.P, 'hips'), 'gold', GOLD, group=52, u=(0, 0.2), v=(0.82, 0.98))

    def strap_belt(self, prof=((0.990, -0.002), (0.992, 0.0060), (0.988, 0.0085), (0.955, 0.0095), (0.951, 0.0070), (0.952, -0.002)), a=0.1245, f=0.0950, bk=0.0940):
        C = self.r(16, 28); prof = prof if self.hi else [prof[k] for k in (0, 1, len(prof) - 2, len(prof) - 1)]
        P = np.array([[[(a + g) * math.sin(t), y, (f if math.cos(t) > 0 else bk) * math.cos(t) + g * math.cos(t)] for t in np.arange(C) / C * TAU] for y, g in prof]); self.b.grid('belt', Piece(P, flip=True), solid(self.sk, P, 'hips'), 'belt', CLOTH, group=50)

    def shins(self):
        Hero.legs(self); b = self.b                          # no line where the shin goes into the foot's own top
        for i, (n, _) in enumerate(b.parts):
            if n in ('legL', 'legR'): b.ink[i] = ss(0.25, 0.32, b.pos[i][:, 1])

    def bare(self):
        """a bare foot with five toes"""
        sk, b = self.sk, self.b; C = self.r(12, 18); con = [(0.016, 0.118, -0.066, 0.0400), (0.030, 0.122, -0.072, 0.0440), (0.046, 0.108, -0.071, 0.0430), (0.062, 0.080, -0.068, 0.0400), (0.085, 0.044, -0.062, 0.0360), (0.120, 0.022, -0.054, 0.0330), (0.170, 0.021, -0.050, 0.0325), (0.216, 0.016, -0.047, 0.0305), (0.246, 0.008, -0.040, 0.0260)]
        for s, S in ((1, 'L'), (-1, 'R')):
            P = []
            for y, f, bk, a in con: cz = 0.026 if y < 0.07 else -0.010; q = around(C, a, f - cz, cz - bk, 2.3 if y < 0.07 else 2.0); P.append(np.stack([s * 0.100 + q[:, 0], np.full(C, y), cz + q[:, 1]], 1))
            P = np.array(P); b.grid('foot' + S, Piece(P), self.boot_w(P, S), 'foot', SKIN, group=42 if s > 0 else 43, ink=ss(0.24, 0.19, P[..., 1]))
            for i, (x, z, r) in enumerate(((-0.026, 0.128, 0.0135), (-0.007, 0.132, 0.0100), (0.009, 0.128, 0.0092), (0.022, 0.121, 0.0085), (0.033, 0.112, 0.0078))):
                p = tube([V(s * (0.100 + x * 0.9), 0.030, z - 0.030), V(s * (0.100 + x), 0.030, z - 0.008), V(s * (0.100 + x), 0.027, z + r * 0.7), V(s * (0.100 + x), 0.026, z + r * 1.15)], [r * 0.95, r, r * 0.9, r * 0.25], C=self.r(5, 7), up=(0, 1, 0)); b.grid(f'toe{i}{S}', p, self.boot_w(p.P, S), 'foot', SKIN, group=(170 if s > 0 else 180) + i, u=(0.1 * i, 0.1 * i + 0.09), v=(0.02, 0.1))

    def cap(self, low, bulk=((0, 1.17), (0.35, 1.17), (0.75, 1.12), (0.93, 1.05), (1, 0.95))):
        """the hair's own bulk over the skull: `low` [(azimuth, elevation)] is the hairline"""
        C = self.r(16, 24); R = self.r(6, 8); az = np.arange(C) / C * 360 - 180; lo = np.interp(az, [a for a, _ in low], [e for _, e in low]); ks = np.linspace(0.02, 1, R); bk = np.interp(ks, [a for a, _ in bulk], [e for _, e in bulk])
        P = np.array([[hp(a, 90 - (90 - l) * r, k) for a, l in zip(az, lo)] for r, k in zip(ks, bk)]); self.b.grid('scalp', Piece(P, flip=True), solid(self.sk, P, 'head'), 'scalp', HAIR, group=3, N=unit((P - H.HC) / H.HR))

    def only(self, method, drop):
        """run one of Kit's garments and leave out the pieces named"""
        g = self.b.grid
        def pick(name, *a, **k): return None if name.startswith(drop) else g(name, *a, **k)
        self.b.grid = pick; method(); del self.b.grid


# ---------------------------------------------------------------------------------------------------------- Marin
class Marin(Figure):
    """22, Kit's sister (docs/v3/art/cast/marin.jpg): 6.6 heads, his hair and eyes, the same red neckerchief, now round her tail of hair"""
    PARTS = 'head hair pony neck shirt collar arms hands slacks legs boots waist'
    FIT_Y = [(-1, -1), (0.11, 0.11), (0.307, 0.252), (0.468, 0.552), (0.845, 1.030), (0.971, 1.194), (1.12, 1.326), (1.165, 1.366), (1.33, 1.500), (1.424, 1.545), (3, 3.12)]
    GIRTH = [(0.80, 1.04, 1.0), (0.86, 1.04, 1.02), (0.92, 0.96, 0.96), (0.971, 0.83, 0.90), (1.05, 0.83, 0.88), (1.11, 0.94, 0.95), (1.165, 1.0, 1.02), (1.22, 1.0, 1.02), (1.32, 0.95, 0.95)]
    HEAD, CHIN = (1.10, 0.97, 1.0), 1.535
    ARM = (0.130, 1.460, 0.262, 0.226, 0.94, 0.98); LEG = (0.094, 0.108, 0.94, 0.97)
    COLLAR = 0.166
    RAW = ('pony', 'tie', 'knot', 'tailA', 'tailB')
    PONY = [V(0.046, 1.600, -0.100), V(0.088, 1.556, -0.090), V(0.122, 1.538, -0.030), V(0.132, 1.502, 0.050), V(0.120, 1.420, 0.112), V(0.098, 1.335, 0.136), V(0.120, 1.262, 0.146)]
    EXTRA = [('hairF', 'head', hp(-8, 58, 1.10), 'head'), ('hairT', 'head', hp(40, 72, 1.05), 'head'), ('hairL', 'head', hp(88, 38, 1.02), 'head'), ('hairR', 'head', hp(-86, 38, 1.02), 'head'), ('hairB', 'head', hp(170, 12, 1.02), 'head'),
             ('pony1', 'chest', PONY[3], 'raw'), ('pony2', 'pony1', PONY[4], 'raw'), ('pony3', 'pony2', PONY[5], 'raw'),
             ('scarfA1', 'pony1', V(0.150, 1.512, 0.062), 'raw'), ('scarfA2', 'scarfA1', V(0.196, 1.500, 0.070), 'raw'), ('scarfB1', 'pony1', V(0.146, 1.500, 0.070), 'raw'), ('scarfB2', 'scarfB1', V(0.170, 1.450, 0.092), 'raw')]
    FACE = dict(eye=(0.0385, 1.5270, 0.0290, 0.0245), mouth=(1.4640, 0.0340), brow=0.0370, iris=(0x34160c, 0xb5662a), line=0x34180f)

    def hair(self):
        self.cap([(-180, -36), (-150, -34), (-118, -20), (-96, 4), (-76, 14), (-52, 26), (-28, 34), (0, 33), (28, 29), (52, 20), (76, 14), (96, 4), (118, -20), (150, -34), (180, -36)])
        L = self.lock; R = self.r(8, 12); big = dict(wide=0.30, sharp=1.25, k0=0.5, rows=R); fly = dict(wide=0.25, sharp=1.1, k0=0.3, rows=self.r(6, 9))
        # the fringe parts over her right brow: a broad sweep to each side of the face, one loose lock down the middle
        L([(-28, 78, 1.06), (4, 66, 1.33), (38, 46, 1.38), (64, 24, 1.36), (82, 4, 1.40), (92, -4, 1.74)], 0.062, 0.030, 'hairF', name='lock', **big)
        L([(-30, 76, 1.06), (-54, 56, 1.31), (-74, 32, 1.36), (-88, 8, 1.36), (-98, -10, 1.50), (-108, -10, 1.86)], 0.056, 0.028, 'hairR', name='lock', **big)
        L([(-28, 74, 1.07), (-8, 50, 1.32), (9, 27, 1.28), (15, 6, 1.16), (7, -11, 1.09)], 0.030, 0.016, 'hairF', name='lock', **big)
        L([(-24, 74, 1.05), (12, 54, 1.24), (34, 34, 1.27), (50, 14, 1.22), (58, -4, 1.18)], 0.040, 0.018, 'hairF', name='lock', **big)
        L([(-32, 72, 1.05), (-42, 48, 1.25), (-54, 26, 1.26), (-64, 6, 1.20), (-70, -8, 1.18)], 0.034, 0.016, 'hairF', name='lock', **big)
        L([(-14, 80, 1.08), (26, 70, 1.38), (56, 50, 1.46), (78, 38, 1.60), (90, 38, 2.02)], 0.052, 0.026, 'hairL', name='lock', **big)
        L([(-44, 62, 1.05), (-66, 40, 1.27), (-82, 14, 1.30), (-88, -10, 1.27), (-92, -30, 1.46)], 0.036, 0.018, 'hairR', name='lock', **big)
        L([(50, 52, 1.05), (72, 28, 1.29), (84, 4, 1.29), (90, -18, 1.27), (94, -34, 1.50)], 0.034, 0.018, 'hairL', name='lock', **big)
        # drawn back over the skull to the tie behind her left ear
        for p, w, bone in (([(-14, 78, 1.08), (150, 76, 1.32), (164, 44, 1.36), (160, 10, 1.29), (152, -20, 1.18), (146, -40, 1.12)], 0.060, 'hairT'), ([(-60, 66, 1.05), (-118, 60, 1.31), (-160, 32, 1.35), (178, 2, 1.28), (160, -24, 1.17), (148, -42, 1.12)], 0.058, 'hairB'),
                           ([(44, 68, 1.05), (94, 54, 1.31), (122, 28, 1.35), (138, 2, 1.27), (146, -22, 1.17), (147, -40, 1.12)], 0.054, 'hairB'), ([(-84, 46, 1.03), (-116, 30, 1.27), (-142, 8, 1.29), (-168, -14, 1.21), (168, -32, 1.12), (152, -44, 1.12)], 0.050, 'hairB'), ([(76, 40, 1.02), (102, 22, 1.24), (120, 2, 1.25), (134, -20, 1.17), (144, -40, 1.12)], 0.042, 'hairB')):
            L(p, w, 0.040, bone, name='lock', rows=R, wide=0.45, sharp=2.2, k0=0.9)
        # what will not stay tied: long curls thrown out at the crown and the sides, wisps before the ears
        L([(-4, 76, 1.14), (-20, 84, 1.44), (-70, 84, 1.70), (-74, 66, 1.86), (-66, 56, 1.78)], 0.026, 0.016, 'hairT', name='lock', **fly)
        L([(20, 74, 1.12), (66, 74, 1.42), (88, 62, 1.68), (90, 50, 1.98), (84, 48, 2.24)], 0.038, 0.020, 'hairT', name='lock', **fly)
        L([(66, 40, 1.10), (94, 28, 1.42), (102, 16, 1.72), (102, 18, 2.14)], 0.040, 0.020, 'hairL', name='lock', **fly)
        L([(82, 12, 1.06), (102, -4, 1.36), (108, -16, 1.62), (106, -14, 1.98)], 0.032, 0.017, 'hairL', name='lock', **fly)
        L([(-62, 50, 1.10), (-88, 44, 1.42), (-98, 36, 1.70), (-96, 42, 2.10)], 0.040, 0.021, 'hairR', name='lock', **fly)
        L([(-86, 18, 1.06), (-106, 6, 1.38), (-112, -4, 1.64), (-110, 0, 1.98)], 0.034, 0.018, 'hairR', name='lock', **fly)
        L([(-140, 40, 1.10), (-142, 22, 1.42), (-136, 12, 1.70), (-128, 14, 1.96)], 0.032, 0.017, 'hairB', name='lock', **fly)
        for s in (1, -1): L([(s * 72, 26, 1.00), (s * 78, 4, 1.14), (s * 78, -18, 1.13), (s * 72, -40, 1.20)], 0.016, 0.010, 'hairL' if s > 0 else 'hairR', name='lock', rows=self.r(5, 8))

    def pony(self):
        """the tail of hair: over her left shoulder and down the front, the neckerchief knotted round it"""
        sk, b = self.sk, self.b; R = self.r(12, 20); t = np.linspace(0, 1, R); C = self.r(8, 12)
        for n, (off, w, tw) in enumerate(((V(0, 0, 0), 1.0, 1.1), (V(0.012, 0.004, 0.008), 0.62, 2.4))):
            path = [p + off * k for p, k in zip(self.PONY, (0, 0.6, 1, 0.4, 2.2, 2.6, 0.6))]; p = tube(path, np.array([0.032, 0.046, 0.044, 0.023, 0.040, 0.036, 0.002]) * w, np.array([0.028, 0.034, 0.030, 0.021, 0.034, 0.030, 0.002]) * w, C=C, up=(1, 0, 0.2), n=1.8, R=R, twist=tw)
            W = np.zeros((R * C, len(sk.names))); u = np.repeat(t, C); h = ss(0.34, 0.10, u) * 0.85; a, c = ss(0.58, 0.72, u), ss(0.76, 0.92, u); W[:, sk.index['head']] = h; ch = (1 - h) * ss(0.52, 0.40, u); W[:, sk.index['chest']] = ch; k = 1 - h - ch
            W[:, sk.index['pony1']] = k * (1 - a); W[:, sk.index['pony2']] = k * a * (1 - c); W[:, sk.index['pony3']] = k * a * c; b.grid(f'pony{n}', p, W, 'pony', HAIR, group=95 + n, u=(0.5 * n, 0.5 * n + 0.49))
        o = self.PONY[3]; d = unit(self.PONY[4] - self.PONY[2]); g = self.ring(o, d, [(-0.017, 0.022), (-0.015, 0.030), (0.0, 0.034), (0.015, 0.031), (0.018, 0.022)], self.r(8, 14)); b.grid('tie', g, solid(sk, g.P, 'pony1'), 'scarf', CLOTH, group=10, v=(0, 0.42))
        k = rbox(o + V(0.022, 0.004, 0.026), (0.0165, 0.0170, 0.0150), rz(-24) @ ry(35), 2.4, self.r(8, 10), 0.7, 'low'); b.grid('knot', k, solid(sk, k.P, 'pony1'), 'scarf', CLOTH, group=11, u=(0, 0.2), v=(0.45, 0.6))
        o = o + V(0.026, 0.004, 0.028)
        for nm, path, w, bones, v0 in (('tailA', [o, o + V(0.044, 0.010, 0.006), o + V(0.096, -0.016, 0.010), o + V(0.134, -0.066, 0.012)], [0.009, 0.028, 0.031, 0.002], ['scarfA1', 'scarfA2'], 0.62), ('tailB', [o, o + V(0.018, -0.034, 0.018), o + V(0.040, -0.082, 0.026), o + V(0.044, -0.132, 0.022)], [0.009, 0.022, 0.024, 0.002], ['scarfB1', 'scarfB2'], 0.82)):
            Rr = self.r(6, 10); p = tube(path, w, [0.007, 0.0045, 0.004, 0.0012], C=self.r(4, 6), up=(0.1, 0.4, 1), R=Rr, n=1.7, twist=-0.3); W = chain(sk, p.P, bones, 0.025); W0 = ss(0.0, 0.2, np.repeat(np.linspace(0, 1, Rr), p.P.shape[1])); W = W * W0[:, None]; W[:, sk.index['pony1']] += 1 - W0; b.grid(nm, p, W, 'scarf', CLOTH, group=12 if nm == 'tailA' else 13, v=(v0, v0 + 0.17))

    def fit(self, P, name, arm=None):
        q = super().fit(P, name, arm)
        if name in ('shirt', 'neck'):      # a woman's chest under a loose shirt: two soft rounds, not a shelf
            P = np.asarray(P); a = (1 - arm) if arm is not None else 1.0; r = np.hypot((np.abs(P[..., 0]) - 0.052) / 0.050, (P[..., 1] - 1.176) / 0.046); q[..., 2] += 0.020 * np.exp(-r * r) * (P[..., 2] > 0) * a
        return q

    def arms(self): self.only(super().arms, 'bandL')
    def slacks(self):
        self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0860, 0.090, 0.092), (0.600, 0.0820, 0.085, 0.084), (0.525, 0.0810, 0.084, 0.082), (0.472, 0.0940, 0.096, 0.098), (0.438, 0.0800, 0.082, 0.084), (0.430, 0.0700, 0.072, 0.074)])
        self.hems([(0.398, 0.0640), (0.396, 0.0800), (0.400, 0.0870), (0.424, 0.0885), (0.448, 0.0880), (0.4535, 0.0830), (0.448, 0.0700)])
    def waist(self): self.strap_belt(); self.buckle()
    def charts(self):
        c = {k: v for k, v in H.CHARTS.items() if k not in ('shorts', 'pack', 'pouch', 'roll', 'strap', 'rope')}; c.update(trousers=(420, 330), hem=(200, 50), pony=(200, 210)); return c


# ------------------------------------------------------------------------------------------------------ Nana Koa
class Nana(Figure):
    """68, who keeps the camp fed (docs/v3/art/cast/nana.jpg): five heads, short, round and sturdy; coral dress, apron, a hibiscus"""
    PARTS = 'head hair flower neck bodice arms hands skirt apron sash shells ladle legs sandals'
    FIT_Y = [(-1, -1), (0.09, 0.085), (0.307, 0.245), (0.468, 0.372), (0.845, 0.690), (0.971, 0.836), (1.12, 0.990), (1.165, 1.034), (1.262, 1.122), (1.33, 1.166), (1.424, 1.182), (3, 2.76)]
    GIRTH = [(0.0, 1.0, 1.0), (0.40, 1.0, 1.0), (0.971, 1.34, 1.42), (1.02, 1.42, 1.50), (1.12, 1.50, 1.56), (1.20, 1.42, 1.46), (1.27, 1.26, 1.20), (1.32, 1.08, 1.05), (2, 1, 1)]
    HEAD, CHIN = (1.19, 1.10, 1.03), 1.166
    ARM = (0.162, 1.112, 0.208, 0.182, 1.55, 1.12); LEG = (0.100, 0.138, 1.38, 1.32)
    EXTRA = [('hairF', 'head', hp(-8, 58, 1.10), 'head'), ('hairT', 'head', hp(180, 62, 1.35), 'head'), ('hairL', 'head', hp(88, 20, 1.02), 'head'), ('hairR', 'head', hp(-86, 20, 1.02), 'head'),
             ('rope1', 'hips', V(-0.100, 0.950, 0.150), 'x'), ('rope2', 'rope1', V(-0.104, 0.860, 0.165), 'x'), ('pouch', 'hips', V(0.112, 0.965, 0.120), 'x')]
    FACE = dict(eye=(0.0400, 1.5235, 0.0250, 0.0200), mouth=(1.4600, 0.0400), brow=0.0370, iris=(0x2a120a, 0x7a4420), line=0x3a1a10, brows=0x7d7078)

    def fit(self, P, name, arm=None):
        q = super().fit(P, name, arm); P = np.asarray(P)
        if name == 'head':      # full cheeks, a soft second chin, a broad low nose
            y, ax, z = P[..., 1], np.abs(P[..., 0]), P[..., 2]; f = ss(-0.02, 0.06, z); k = np.exp(-((y - 1.476) / 0.032) ** 2); q[..., 0] *= 1 + 0.150 * k; q[..., 2] += 0.006 * f * k * ss(0.01, 0.04, ax)
            q[..., 0] *= 1 + 0.35 * np.exp(-((y - 1.432) / 0.014) ** 2) * ss(0.0, 0.02, ax); q[..., 2] += 0.007 * np.exp(-((y - 1.500) / 0.010) ** 2) * np.exp(-(ax / 0.016) ** 2) * (z > 0.05)
        return q

    def hair(self):
        """silver, swept up and back in thick soft rolls into one big bun; a curl loose before each ear"""
        self.cap([(-180, -22), (-150, -24), (-118, -14), (-96, 2), (-76, 12), (-52, 32), (-28, 44), (0, 46), (28, 44), (52, 32), (76, 12), (96, 2), (118, -14), (150, -24), (180, -22)], ((0, 1.10), (0.35, 1.10), (0.75, 1.08), (0.93, 1.03), (1, 0.95)))
        L = self.lock; R = self.r(8, 12); roll = dict(wide=0.45, sharp=2.6, k0=0.95, rows=R)
        # rolls from the hairline over the head to the bun
        for a, w in ((-70, 0.046), (-42, 0.046), (-14, 0.044), (16, 0.046), (46, 0.046), (72, 0.046)):
            e0 = 26 if abs(a) > 60 else 34 if abs(a) > 30 else 40; L([(a * 0.9, e0, 1.00), (a * 1.02, e0 + 9, 1.25), (a * 1.10, e0 + 24, 1.33), (a * 1.15, 74, 1.30), (180 + a * 0.4, 74, 1.24)], w, 0.044, 'hairF', name='lock', **roll)
        for s in (1, -1):
            L([(s * 78, 8, 1.03), (s * 96, 22, 1.22), (s * 116, 38, 1.28), (s * 140, 52, 1.26), (s * 165, 60, 1.20)], 0.050, 0.032, 'hairF', name='lock', **roll); L([(s * 104, -12, 1.02), (s * 124, 6, 1.20), (s * 142, 24, 1.26), (s * 160, 42, 1.22), (s * 175, 54, 1.16)], 0.050, 0.030, 'hairF', name='lock', **roll); L([(s * 150, -26, 1.00), (s * 158, -8, 1.17), (s * 166, 14, 1.24), (s * 172, 34, 1.20), (s * 178, 50, 1.14)], 0.046, 0.028, 'hairF', name='lock', **roll)
            # from a parting over her left brow, two waves lie along the temple and go back over the ear
            L([(14 + s * 4, 52, 1.10), (14 + s * 24, 48, 1.30), (s * 48 + 6, 34, 1.24), (s * 62, 18, 1.20), (s * 76, 4, 1.24), (s * 92, -2, 1.24)], 0.036, 0.026, 'hairF', name='lock', rows=self.r(8, 12), wide=0.4, sharp=1.9, k0=0.9)
            L([(14 + s * 2, 56, 1.12), (14 + s * 30, 58, 1.36), (s * 62, 44, 1.33), (s * 82, 26, 1.30), (s * 104, 14, 1.26)], 0.044, 0.032, 'hairF', name='lock', rows=self.r(8, 12), wide=0.4, sharp=2.0, k0=0.9)
            # the loose curl: out, down, and up at its tip
            L([(s * 66, 24, 1.02), (s * 80, 8, 1.22), (s * 86, -14, 1.27), (s * 82, -34, 1.30), (s * 90, -40, 1.46), (s * 98, -33, 1.52)], 0.021, 0.014, 'hairL' if s > 0 else 'hairR', name='lock', rows=self.r(7, 11), wide=0.3, sharp=1.6, k0=0.3)
            L([(s * 88, 4, 1.02), (s * 100, -14, 1.20), (s * 104, -34, 1.24), (s * 112, -44, 1.36), (s * 118, -40, 1.44)], 0.017, 0.011, 'hairL' if s > 0 else 'hairR', name='lock', rows=self.r(6, 9), wide=0.3, sharp=1.6, k0=0.3)
        # the bun: a round core with thick rolls wound over it, high at the back
        sk, b = self.sk, self.b; o = V(0.0, 1.718, -0.072); C, Rr = self.r(12, 18), self.r(7, 10); r = V(0.092, 0.080, 0.090); th = np.linspace(0.02, math.pi - 0.02, Rr); P = np.array([[o + r * V(math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a)) for a in np.arange(C) / C * TAU] for t in th])
        W = lambda P_: solid(sk, P_, 'head') * 0.35 + solid(sk, P_, 'hairT') * 0.65; b.grid('bun', Piece(P, flip=True), W(P), 'scalp', HAIR, group=4, N=unit((P - o) / r))
        for i in range(6):
            a0 = i * 60 + 10; pts = [o + r * 1.02 * V(math.sin(t) * math.sin(math.radians(a0 + d)), math.cos(t), math.sin(t) * math.cos(math.radians(a0 + d))) for t, d in ((0.16, 0), (0.62, 26), (1.15, 58), (1.75, 86), (2.35, 104))]; p = tube(pts, [0.016, 0.034, 0.041, 0.036, 0.016], [0.009, 0.018, 0.021, 0.018, 0.008], C=self.r(6, 8), up=(math.sin(math.radians(a0)), 0.4, math.cos(math.radians(a0))), R=self.r(6, 9), n=1.8)
            c = p.path[:, None]; b.grid(f'bunroll{i}'.replace('bunroll', 'bun'), p, W(p.P), 'hair', HAIR, group=80 + i, u=(i / 6 + 0.004, (i + 1) / 6 - 0.004), v=(0.25, 0.98), N=unit(unit(p.P - c) * 0.6 + unit((p.P - o) / r) * 0.5))

    def flower(self):
        """the hibiscus over her right ear: five petals, a long yellow stamen"""
        sk, b = self.sk, self.b; o = hp(-66, 27, 1.56); n = unit(V(-0.72, 0.16, 0.68)); u = unit(np.cross([0, 1, 0], n)); v = np.cross(n, u)
        for i in range(5):
            a = i * TAU / 5 + 0.3; d = u * math.cos(a) + v * math.sin(a); s = np.cross(n, d); t = np.linspace(0, 1, self.r(4, 6)); G = []
            for q in t: w = 0.036 * (0.22 + 0.95 * math.sin(math.pi * min(1, q * 0.80 + 0.06)) ** 0.8); c = o + d * (0.006 + 0.062 * q) + n * (0.016 * math.sin(q * 2.6) - 0.006 * q * q); G.append([c + s * w * k + n * (0.007 * (1 - abs(k)) * -1 + 0.004 * math.sin(k * 5 + i)) for k in np.linspace(-1, 1, self.r(3, 5))])
            G = np.array(G); p = Piece(G, closed=False); q = np.cross(G[1, 1] - G[0, 1], G[0, 2] - G[0, 1]); p.flip = bool(np.dot(q, n) > 0); b.grid(f'flower{i}', p, solid(sk, G, 'head'), 'petal', CLOTH, group=130 + i)
            G2 = G - n * 0.003; p = Piece(G2, closed=False, flip=not p.flip); b.grid(f'flower{i + 5}', p, solid(sk, G2, 'head'), 'petal', CLOTH, group=140 + i)
        p = tube([o, o + n * 0.030 + v * 0.008, o + n * 0.056 + v * 0.026, o + n * 0.066 + v * 0.034], [0.0045, 0.0040, 0.0075, 0.0030], C=self.r(5, 6), up=u); b.grid('flower10', p, solid(sk, p.P, 'head'), 'gold', CLOTH, group=150, u=(0.3, 0.5), v=(0.82, 0.98))

    def bodice(self): self.shirt()
    def legs(self): self.shins()
    def arms(self):
        self.only(super().arms, 'bandR')                 # one bangle, of wood
        for i, (n, _) in enumerate(self.b.parts):
            if n == 'bandL': self.b.mark[i][:] = CLOTH

    def skirt(self):
        """a wrapped dress from the waist to the calf: a full bell, one edge of the wrap down her left front"""
        rows = [(0.985, 0.118, 0.098, 0.098), (0.950, 0.130, 0.110, 0.110), (0.880, 0.164, 0.138, 0.146), (0.780, 0.196, 0.162, 0.174), (0.640, 0.226, 0.184, 0.196), (0.500, 0.254, 0.206, 0.214), (0.405, 0.274, 0.222, 0.228), (0.398, 0.266, 0.214, 0.220), (0.430, 0.248, 0.198, 0.204)]
        C = self.r(20, 34); ys = [r[0] for r in rows]; P = np.array([[V(*(lambda q: (q[0], y, q[1]))(around(C, a * (1 + 0.012 * math.sin(j * 1.7)) , f, bk, 2.12)[j])) for j in range(C)] for y, a, f, bk in rows]); wave_ = ss(0.95, 0.45, np.array(ys))[:, None] * np.sin(np.arange(C) / C * TAU * 9 + 0.6)[None] * 0.0065; P[..., 0] *= 1 + wave_ * 1.6; P[..., 2] *= 1 + wave_ * 1.6
        p = Piece(P, flip=False); self.b.grid('dress', p, self.skirt_w(P), 'dress', CLOTH, group=6, vs=[0, 0.06, 0.18, 0.36, 0.58, 0.80, 0.95, 0.965, 1.0])

    def on_skirt(self, x, y, g=0.004):
        """a place on the front of the dress over x"""
        T = np.array([(0.398, 0.274, 0.222), (0.500, 0.254, 0.206), (0.640, 0.226, 0.184), (0.780, 0.196, 0.162), (0.880, 0.164, 0.138), (0.950, 0.130, 0.110), (0.990, 0.118, 0.098)]); a, f = np.interp(y, T[:, 0], T[:, 1]) * 1.012, np.interp(y, T[:, 0], T[:, 2]) * 1.012; return V(x, y, (f + g) * max(0.0, 1 - min(1, abs(x) / (a + g)) ** 2.12) ** (1 / 2.12))

    def apron(self):
        """cream, tied behind in a bow, one big pocket"""
        sk, b = self.sk, self.b; n, R = self.r(7, 11), self.r(6, 9); ys = np.linspace(0.965, 0.470, R); G = []
        for i, y in enumerate(ys): h = 0.112 + 0.050 * i / (R - 1); G.append([self.on_skirt(h * k, y - 0.012 * (abs(k) < 0.8) * (i == R - 1), 0.0065 + 0.0025 * math.sin(k * 7) * i / R) for k in np.linspace(-1, 1, n)])
        G = np.array(G); p = Piece(G, closed=False); q = np.cross(G[1, 2] - G[0, 2], G[0, 3] - G[0, 2]); p.flip = bool(q[2] > 0); b.grid('apron', p, self.skirt_w(G), 'apron', CLOTH, group=7)
        o = V(0, 0.948, -0.122)
        for s in (1, -1):
            path = [o, o + V(s * 0.036, 0.022, -0.016), o + V(s * 0.072, 0.012, -0.014), o + V(s * 0.040, -0.012, -0.018), o]; t = tube(path, [0.008, 0.017, 0.019, 0.016, 0.008], 0.0035, C=4, up=(0, 0.2, -1), R=self.r(6, 9), n=1.4); b.grid('bow' + 'LR'[s < 0], t, solid(sk, t.P, 'hips'), 'tie', CLOTH, group=20 + (s > 0), u=(0, 1), v=(0.0, 0.45))
            path = [o + V(s * 0.006, -0.004, -0.004), o + V(s * 0.026, -0.080, -0.026), o + V(s * 0.040, -0.180, -0.044)]; t = tube(path, [0.009, 0.019, 0.026], 0.0030, C=4, up=(0, 0.2, -1), R=self.r(4, 6), n=1.4); b.grid('bowtail' + 'LR'[s < 0], t, self.skirt_w(t.P), 'tie', CLOTH, group=22 + (s > 0), v=(0.5, 1.0))
        k = rbox(o + V(0, 0, -0.008), (0.013, 0.014, 0.010), None, 2.6, 8, 0.6, 'low'); b.grid('bowknot', k, solid(sk, k.P, 'hips'), 'tie', CLOTH, group=24, u=(0, 0.3), v=(0, 0.2))

    def sash(self):
        """a belt of plaited palm, knotted on her right, two tasselled ends"""
        sk, b = self.sk, self.b; self.strap_belt(((0.996, -0.004), (0.997, 0.008), (0.988, 0.0125), (0.955, 0.0125), (0.946, 0.008), (0.947, -0.004)), 0.1225, 0.1025, 0.1025)
        o = V(-0.086, 0.970, 0.096); k = rbox(o, (0.021, 0.022, 0.017), ry(-38), 2.4, self.r(8, 10), 0.7, 'low'); b.grid('knot', k, solid(sk, k.P, 'hips'), 'belt', CLOTH, group=54, u=(0, 0.12), v=(0.2, 0.7))
        for i, (dx, l) in enumerate(((0.010, 0.115), (-0.016, 0.092))):
            path = [o + V(dx, -0.008, 0.012), self.on_skirt(o[0] + dx * 1.4, 0.970 - l * 0.55, 0.016), self.on_skirt(o[0] + dx * 1.7, 0.970 - l, 0.015), self.on_skirt(o[0] + dx * 1.7, 0.970 - l - 0.040, 0.014)]; p = tube(path, [0.010, 0.0105, 0.012, 0.017], [0.006, 0.006, 0.007, 0.010], C=self.r(5, 7), up=(0, 0, 1), R=self.r(5, 8)); y = p.P.reshape(-1, 3)[:, 1]; k1, k2 = ss(0.955, 0.915, y), ss(0.895, 0.850, y); W = np.zeros((len(y), len(sk.names))); W[:, sk.index['hips']] = 1 - k1; W[:, sk.index['rope1']] = k1 * (1 - k2); W[:, sk.index['rope2']] = k1 * k2; b.grid(f'cord{i}', p, W, 'rope', CLOTH, group=55 + i, v=(0, 1))

    def shells(self):
        """cowries on a cord round her neck, the biggest in the middle"""
        sk, b = self.sk, self.b; n = self.r(12, 20); y = lambda a: 1.302 - 0.066 * math.cos(a) ** 2 * (math.cos(a) > 0) - 0.004; P = [torso_r(a, y(a), 0.010) for a in np.arange(n) / n * TAU]
        G = np.array([[p + V(0, 0.0035 * math.cos(t), 0) + unit(p * V(1, 0, 1)) * 0.0035 * math.sin(t) for p in P] for t in np.linspace(0, TAU, 5)]); b.grid('cord9', Piece(G), solid(sk, G, 'chest'), 'strap', CLOTH, group=57, ink=0.6)
        for i, d in enumerate((0, 24, -24, 46, -46) if self.hi else (0, 26, -26)):
            a = math.radians(d); q = torso_r(a, y(a) - 0.006, 0.016); k = 1.5 if d == 0 else 1.0; s = rbox(q, (0.0115 * k, 0.0125 * k, 0.0080 * k), ry(d), 2.1, self.r(6, 9), 0.75, 'low'); b.grid(f'shell{i}', s, solid(sk, s.P, 'chest'), 'shell', CLOTH, group=160 + i)

    def ladle(self):
        """a wooden ladle through the belt on her left"""
        sk, b = self.sk, self.b; X = 0.104; f = lambda x, y, g: self.on_skirt(x, y, g); W = lambda P: solid(sk, P, 'pouch') * 0.7 + solid(sk, P, 'hips') * 0.3; p = tube([f(X - 0.012, 1.000, 0.022), f(X, 0.950, 0.024), f(X + 0.012, 0.880, 0.024), f(X + 0.020, 0.815, 0.026)], [0.0095, 0.0075, 0.0070, 0.0085], 0.0058, C=self.r(6, 8), up=(0, 0, 1), R=self.r(4, 7)); b.grid('ladle0', p, W(p.P), 'wood', CLOTH, group=58)
        # the bowl: its hollow to the front, its back to the dress
        o = f(X + 0.026, 0.778, 0.030); r = 0.036; C = self.r(9, 14); an = np.arange(C) / C * TAU; ring = lambda q, z: [o + V(q * math.sin(a), q * math.cos(a), z) for a in an]
        P = np.array([ring(r * math.sin(t), r * 0.62 * math.cos(t)) for t in (3.10, 2.85, 2.4, 1.95, 1.571)] + [ring(r * q, z) for q, z in ((0.82, 0.0), (0.55, -0.013), (0.02, -0.017))]); b.grid('ladle1', Piece(P), W(P), 'wood', CLOTH, group=59)

    def sandals(self):
        """her feet are bare in them"""
        self.bare(); sk, b = self.sk, self.b; C = self.r(12, 18)
        for s, S in ((1, 'L'), (-1, 'R')):
            P = []
            for y, k in ((0.000, 0.95), (0.004, 1.0), (0.015, 1.0), (0.018, 0.93)): q = around(C, 0.0545 * k, 0.120 * k, 0.108 * k, 2.5); P.append(np.stack([s * 0.100 + q[:, 0], np.full(C, y), 0.028 + q[:, 1]], 1))
            P = np.array([np.broadcast_to(V(s * 0.1, 0.0, 0.028), (C, 3))] + P + [np.broadcast_to(V(s * 0.1, 0.018, 0.028), (C, 3))]); b.grid('sole' + S, Piece(P), self.boot_w(P, S), 'sole', CLOTH, group=44 if s > 0 else 45)
            for i, (z0, z1, y, w) in enumerate(((0.074, 0.060, 0.064, 0.013), (0.030, 0.014, 0.094, 0.012))):
                path = [V(s * 0.100 - 0.050, 0.014, z0), V(s * 0.100 - 0.044, y * 0.72, (z0 + z1) / 2), V(s * 0.100, y + 0.006, z1), V(s * 0.100 + 0.044, y * 0.72, (z0 + z1) / 2), V(s * 0.100 + 0.050, 0.014, z0)]; p = tube(path, w, 0.0042, C=4, up=(-1, 0.2, 0), R=self.r(6, 10), n=1.3); b.grid(f'sandal{i}{S}', p, self.boot_w(p.P, S), 'strap', CLOTH, group=(190 if s > 0 else 194) + i, v=(0.1, 0.9))

    def charts(self):
        c = {k: v for k, v in H.CHARTS.items() if k in ('head', 'shirt', 'hair', 'scalp', 'neck', 'leg', 'arm', 'hand', 'sleeve', 'gold', 'ear', 'belt', 'strap', 'sole', 'rope')}; c.update(hair=(320, 230), dress=(620, 260), apron=(260, 260), tie=(120, 80), petal=(70, 70), shell=(50, 50), wood=(110, 130), foot=(150, 100)); return c


# ------------------------------------------------------------------------------------------------------------ Pip
class Pip(Figure):
    """9 and three quarters, to be a pirate (docs/v3/art/cast/pip.jpg): a paper hat folded from a map, a shirt two sizes up, a wooden sword"""
    PARTS = 'head locks hat neck shirt tails collar kerchief arms hands shorts legs bare waist sword'
    FIT_Y = [(-1, -1), (0.09, 0.076), (0.225, 0.165), (0.468, 0.325), (0.606, 0.394), (0.845, 0.600), (0.971, 0.726), (1.12, 0.850), (1.322, 0.978), (1.36, 1.002), (1.424, 1.046), (3, 2.622)]
    GIRTH = [(0.0, 0.9, 0.9), (0.60, 0.98, 0.98), (0.971, 1.0, 1.02), (1.12, 1.0, 1.02), (1.21, 0.98, 1.0), (1.27, 1.00, 0.98), (1.32, 0.94, 0.92), (2, 0.9, 0.9)]
    HEAD, CHIN = (1.02, 1.05, 1.0), 1.044
    ARM = (0.112, 0.966, 0.188, 0.170, 0.86, 0.90); LEG = (0.072, 0.094, 0.84, 0.86); COLLAR = -0.335; RAW = ('toy',)
    EXTRA = [('hairF', 'head', hp(8, 40, 1.10), 'head'), ('hairT', 'head', V(0.020, 1.690, 0.040), 'head'), ('hairL', 'head', hp(90, 10, 1.05), 'head'), ('hairR', 'head', hp(-90, 10, 1.05), 'head'), ('hairB', 'head', hp(180, 0, 1.05), 'head'),
             ('scarfA1', 'chest', V(-0.012, 1.200, 0.112), 'x'), ('scarfB1', 'chest', V(0.012, 1.200, 0.112), 'x'), ('toy', 'hips', V(0.112, 0.735, 0.085), 'raw')]
    FACE = dict(eye=(0.0410, 1.5240, 0.0305, 0.0300), mouth=(1.4630, 0.0370), brow=0.0420, iris=(0x1d3a14, 0x7ba63c), line=0x4a2010, brows=0x9a4418, mark='gap')

    def arms(self): self.only(super().arms, 'band')
    def legs(self): self.shins()

    def locks(self):
        """ginger, all ends, thrown out under the brim of the hat"""
        self.cap([(-180, -30), (-150, -28), (-118, -16), (-96, 4), (-76, 10), (-52, 26), (-28, 38), (0, 42), (28, 38), (52, 26), (76, 10), (96, 4), (118, -16), (150, -28), (180, -30)], ((0, 0.98), (0.35, 1.0), (0.6, 1.06), (0.93, 1.05), (1, 0.95)))
        L = self.lock; R = self.r(7, 10); k = dict(wide=0.28, sharp=1.15, k0=0.4, rows=R)
        for pts, w, t, b in (([(-20, 50, 1.00), (-14, 38, 1.14), (-3, 20, 1.20), (3, 2, 1.09)], 0.040, 0.018, 'hairF'), ([(4, 50, 1.00), (16, 38, 1.15), (32, 21, 1.22), (46, 4, 1.20)], 0.046, 0.019, 'hairF'), ([(-32, 50, 1.00), (-38, 36, 1.15), (-46, 18, 1.21), (-60, 2, 1.22)], 0.044, 0.018, 'hairF'), ([(38, 48, 1.00), (54, 28, 1.17), (66, 6, 1.24), (84, -6, 1.50)], 0.042, 0.019, 'hairL')):
            L(pts, w, t, b, name='lockF', **k)
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            for a, e0, e1, e2, r2, w in ((66, 24, -2, -16, 1.90, 0.044), (84, 22, -10, -26, 2.10, 0.050), (102, 20, -18, -36, 1.98, 0.046), (120, 16, -26, -44, 1.80, 0.044), (76, 16, -20, -42, 1.52, 0.030)): L([(s * a, e0, 1.00), (s * (a + 4), (e0 + e1) / 2 + 2, 1.16), (s * (a + 8), e1, 1.30), (s * (a + 12), e2 - 4, 1.62), (s * (a + 14), e2 + 10 * (r2 > 1.6), r2)], w, w * 0.48, S, name='lockS', **k)
        for a, e, r, w in ((134, -28, 1.55, 0.038), (152, -36, 1.46, 0.038), (170, -40, 1.42, 0.038), (-172, -38, 1.48, 0.038), (-154, -36, 1.46, 0.038), (-136, -28, 1.55, 0.038)): L([(a, 4, 0.96), (a + 3, -9, 1.10), (a + 5, -22, 1.25), (a + 10, e - 6, r + 0.12)], w * 1.15, 0.021, 'hairB', name='lockB', **k)
        # the tuft that comes up through the hat
        for i, (path, w) in enumerate((([V(0.020, 1.690, 0.080), V(0.038, 1.760, 0.086), V(0.080, 1.806, 0.074), V(0.132, 1.800, 0.060), V(0.174, 1.755, 0.052)], 0.021), ([V(0.026, 1.690, 0.072), V(0.056, 1.735, 0.064), V(0.104, 1.758, 0.050), V(0.156, 1.716, 0.042)], 0.017))):
            t = tube(path, [w * 0.7, w, w * 0.9, w * 0.55, 0.001][:len(path) - 1] + [0.001], [w * 0.5, w * 0.6, w * 0.5, w * 0.3, 0.001][:len(path) - 1] + [0.001], C=6, up=(0, 0, 1), R=R, n=1.7); m = np.repeat(np.linspace(0, 1, R), 6); W = solid(self.sk, t.P, 'head') * (1 - m[:, None]) + solid(self.sk, t.P, 'hairT') * m[:, None]; self.b.grid(f'tuft{i}', t, W, 'hair', HAIR, group=90 + i, u=(i / 6 + 0.004, (i + 1) / 6 - 0.004), v=(0.2, 0.98))

    def hat(self):
        """a sheet of paper folded into a crown with two peaks, its brim turned up before and behind; every face flat, every fold sharp"""
        R, F, L, B, A, A2 = V(-0.196, 1.560, -0.004), V(0.012, 1.650, 0.158), V(0.192, 1.566, -0.004), V(0.0, 1.590, -0.176), V(-0.066, 1.812, 0.002), V(0.088, 1.742, 0.0); lo = V(0, -0.010, 0)
        n, m = self.r(3, 6), self.r(3, 5); sk, b = self.sk, self.b; c = V(0, 1.62, 0); seq = [0]
        def face(q, off=0.0, v=(0, 1), u=(0, 1), side=1):
            """a flat face with corners q (bottom left, bottom right, top right, top left as seen from outside)"""
            s_, t = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); G = (q[0] * ((1 - s_) * (1 - t))[..., None] + q[1] * (s_ * (1 - t))[..., None] + q[2] * (s_ * t)[..., None] + q[3] * ((1 - s_) * t)[..., None]); N = unit(np.cross(q[1] - q[0], (q[2] + q[3]) / 2 - q[0])); mid = np.mean(q, 0) - c
            if np.dot(N, mid) < 0: N = -N
            crease = 0.0016 * np.sin(s_ * 9 + t * 5 + seq[0]) * (s_ * (1 - s_) * t * (1 - t) * 16); G = G + N * (off + crease)[..., None]; p = Piece(G, closed=False); g = np.cross(G[0, 1] - G[0, 0], G[1, 0] - G[0, 0]) + np.cross(G[-1, -1] - G[-1, -2], G[-1, -1] - G[-2, -1]); p.flip = bool(np.dot(g, N) * side < 0); b.grid(f'hat{seq[0]}', p, solid(sk, G, 'head'), 'paper', CLOTH, group=200 + seq[0], u=u, v=v); seq[0] += 1
        for k, q in enumerate(([R, F, A, A], [F, L, A2, A2], [F, A2, A, A], [L, B, A2, A2], [B, R, A, A], [B, A2, A, A])): face(q, u=((k % 3) / 3 + 0.01, (k % 3 + 1) / 3 - 0.01), v=(0.02 + 0.28 * (k // 3), 0.27 + 0.28 * (k // 3)))
        # the brim: a band folded up all round, out to a point at each side
        wl, wr, tl, tr = V(0.190, 1.516, 0.0), V(-0.194, 1.510, 0.0), V(0.236, 1.602, 0.0), V(-0.240, 1.594, 0.0); f0, f1, b0, b1 = V(0.008, 1.632, 0.156), V(0.014, 1.708, 0.170), V(0, 1.528, -0.180), V(0, 1.650, -0.196)
        for k, q in enumerate(([wr, f0, f1, tr], [f0, wl, tl, f1], [wl, b0, b1, tl], [b0, wr, tr, b1])):
            u = ((k % 2) / 2 + 0.01, (k % 2 + 1) / 2 - 0.01); v = (0.60 + 0.20 * (k // 2), 0.785 + 0.20 * (k // 2)); face(q, 0.0022, v, u); face(q, -0.0022, v, u, -1)

    def tails(self):
        """the shirt hangs out under the belt, split at the front"""
        C = self.r(18, 30); rows = [(0.965, 0.1235, 0.0960), (0.930, 0.138, 0.108), (0.880, 0.154, 0.120), (0.838, 0.163, 0.127), (0.822, 0.166, 0.129), (0.820, 0.160, 0.124), (0.850, 0.152, 0.117)]; P = []
        for i, (y, a, f) in enumerate(rows): q = around(C, a, f, f * 1.02, 2.15); k = np.exp(-(q[:, 0] / 0.022) ** 2) * (q[:, 1] > 0) * ss(0.92, 0.82, y); wv = 0.004 * np.sin(np.arange(C) / C * TAU * 7) * ss(0.95, 0.83, y); P.append(np.stack([q[:, 0] * (1 + wv * 6), y + 0.032 * k, q[:, 1] * (1 + wv * 8)], 1))
        P = np.array(P); self.b.grid('tails', Piece(P), self.trouser_w(P), 'tails', CLOTH, group=8 + 200)

    def kerchief(self):
        """yellow, rolled under the collar, knotted at the breastbone, its corner down his back"""
        sk, b = self.sk, self.b; n = self.r(14, 24); a = np.arange(n) / n * TAU; y = np.interp(np.degrees(a), [0, 25, 60, 100, 180, 260, 300, 335, 360], [1.212, 1.262, 1.300, 1.314, 1.318, 1.314, 1.300, 1.262, 1.212]); G = []
        for th, y_ in zip(a, y):
            o = unit(V(math.sin(th), 0.35, math.cos(th))); c = torso_r(th, min(y_, 1.312), 0.0085); c[1] = y_; dn = unit(V(0, -1, 0) + o * 0.35); h = 0.014; G.append([c + dn * h, c + dn * h * 0.45 + o * 0.0105, c + o * 0.009, c - dn * h * 0.55 + o * 0.0105, c - dn * h, c - o * 0.006])
        G = np.array(G).transpose(1, 0, 2); G = np.concatenate([G, G[:1]]); p = Piece(G); b.grid('kerchief', p, solid(sk, G, 'chest'), 'scarf', CLOTH, group=10, v=(0.0, 0.42))
        o = V(0, 1.212, 0.116); k = rbox(o, (0.0190, 0.0200, 0.0150), None, 2.4, self.r(8, 10), 0.7, 'low'); b.grid('knot', k, solid(sk, k.P, 'chest'), 'scarf', CLOTH, group=11, u=(0.0, 0.2), v=(0.45, 0.6))
        for s, S, v0 in ((-1, 'A', 0.62), (1, 'B', 0.82)):
            t = tube([o + V(s * 0.006, -0.010, 0.002), o + V(s * 0.020, -0.050, 0.010), o + V(s * 0.030, -0.092, 0.008), o + V(s * 0.026, -0.138, 0.002)], [0.009, 0.0225, 0.0240, 0.0020], [0.005, 0.0045, 0.0035, 0.001], C=self.r(4, 6), up=(0, 0, 1), R=self.r(5, 8), n=1.6); m = np.repeat(ss(0, 0.4, np.linspace(0, 1, t.P.shape[0])), t.P.shape[1])[:, None]; b.grid('tail' + S, t, solid(sk, t.P, 'chest') * (1 - m) + solid(sk, t.P, f'scarf{S}1') * m, 'scarf', CLOTH, group=12 + (s > 0), v=(v0, v0 + 0.17))
        nn, R = self.r(5, 9), self.r(4, 6); G = np.array([[torso_r(math.pi + q * 1.22 * (1 - t), 1.306 - 0.175 * t, 0.0065 + 0.004 * (1 - abs(q))) for q in np.linspace(-1, 1, nn)] for t in np.linspace(0, 1, R)]); p = Piece(G, closed=False); g = np.cross(G[0, nn // 2 + 1] - G[0, nn // 2], G[1, nn // 2] - G[0, nn // 2]); p.flip = bool(g[2] > 0); b.grid('corner', p, solid(sk, G, 'chest'), 'scarf', CLOTH, group=14 + 200, u=(0.25, 1), v=(0.45, 0.6))

    def waist(self): self.strap_belt(((0.998, -0.002), (1.001, 0.0070), (0.996, 0.0105), (0.944, 0.0105), (0.939, 0.0070), (0.942, -0.002)), 0.1300, 0.1010, 0.1010); self.buckle(V(-0.006, 0.971, 0.1180), 1.30)

    def sword(self):
        """two bits of driftwood and a peg, through the belt at his left (places as worn)"""
        sk, b = self.sk, self.b; o = V(0.108, 0.722, 0.108); d = unit(V(0.30, -0.95, 0.03)); f = unit(V(0.30, 0.06, 0.95)); f = unit(f - d * np.dot(f, d)); s = np.cross(d, f); W = lambda P: solid(sk, P, 'toy') * 0.8 + solid(sk, P, 'hips') * 0.2; at = lambda a, q, h: o + d * a + s * q + f * h
        T = [(0.014, 0.0215), (0.10, 0.0235), (0.215, 0.0255), (0.245, 0.0140), (0.262, 0.0010)]; P = np.array([[at(a, w * x, h) for x, h in ((0, 0.0075), (0.85, 0.0055), (1, 0), (0.85, -0.0055), (0, -0.0075), (-0.85, -0.0055), (-1, 0), (-0.85, 0.0055))] for a, w in [(0.013, 0.001)] + T]); b.grid('toy0', Piece(P), W(P), 'wood', CLOTH, group=61, v=(0.0, 0.6))
        M = np.stack([s, -d, f], 1); p = rbox(at(0.0, 0, 0), (0.046, 0.0125, 0.0125), M, 4.0, self.r(8, 10), 0.35, 'low'); b.grid('toy1', p, W(p.P), 'wood', CLOTH, group=62, v=(0.62, 0.78))
        t = tube([at(-0.008, 0, 0), at(-0.045, 0, 0), at(-0.082, 0, 0)], [0.0110, 0.0098, 0.0110], C=self.r(6, 8), up=f, R=self.r(3, 5)); b.grid('toy2', t, W(t.P), 'wood', CLOTH, group=63, v=(0.80, 0.90)); p = rbox(at(-0.092, 0, 0), (0.0165, 0.0165, 0.0130), M, 2.2, self.r(7, 9), 0.7, 'low'); b.grid('toy3', p, W(p.P), 'wood', CLOTH, group=64, v=(0.92, 1.0))

    def charts(self):
        c = {k: v for k, v in H.CHARTS.items() if k in ('head', 'shirt', 'shorts', 'hair', 'scalp', 'neck', 'leg', 'arm', 'hand', 'sleeve', 'collar', 'scarf', 'belt', 'gold', 'ear')}; c.update(shirt=(560, 220), shorts=(380, 240), paper=(380, 290), tails=(340, 80), wood=(130, 130), foot=(140, 90), hair=(280, 200)); return c


# ---------------------------------------------------------------------------------------------------- Keeper Fitch
class Fitch(Figure):
    """71, to be left alone (docs/v3/art/cast/fitch.jpg): long, stooped, a keeper's coat over a roll-neck, a beard, a lantern and his keys"""
    PARTS = 'head nose hair beard cap neck roll shirt slv collar lapels skirts arms hands breeches boots waist lamp keys'
    FIT_Y = [(-1, -1), (0.09, 0.095), (0.30, 0.385), (0.468, 0.545), (0.845, 0.985), (0.971, 1.148), (1.12, 1.318), (1.322, 1.488), (1.36, 1.512), (1.424, 1.556), (3, 3.132)]
    GIRTH = [(0.0, 1.22, 1.16), (0.60, 1.22, 1.16), (0.971, 1.22, 1.20), (1.12, 1.30, 1.28), (1.21, 1.32, 1.26), (1.27, 1.34, 1.18), (1.32, 1.30, 1.10), (2, 1.2, 1.1)]
    HEAD, CHIN = (1.04, 0.95, 1.02), 1.552
    ARM = (0.176, 1.478, 0.282, 0.250, 1.18, 1.16); LEG = (0.092, 0.112, 1.16, 1.14); COLLAR = 0.150; RAW = ('lamp', 'keys')
    EXTRA = [('beard', 'head', V(0, 1.425, 0.070), 'head'), ('hairL', 'head', hp(100, 0, 1.02), 'head'), ('hairR', 'head', hp(-100, 0, 1.02), 'head'), ('hairB', 'head', hp(180, -8, 1.02), 'head'), ('lamp', 'hips', V(0.128, 1.118, 0.128), 'raw'), ('keys', 'hips', V(-0.078, 1.118, 0.146), 'raw')]
    FACE = dict(eye=(0.0385, 1.5290, 0.0230, 0.0132), mouth=(1.4600, 0.0330), brow=0.0290, iris=(0x22343e, 0x8fb2be), line=0x3a2018, brows=0xe9e2d8)

    def fit(self, P, name, arm=None):
        q = super().fit(P, name, arm); P = np.asarray(P)
        if name == 'head':      # hollow cheeks, a long jaw
            y, ax, z = P[..., 1], np.abs(P[..., 0]), P[..., 2]; q[..., 0] *= 1 - 0.085 * np.exp(-((y - 1.478) / 0.022) ** 2) * ss(0.02, 0.05, ax); q[..., 1] += 0.0 * z
        return q

    def nose(self):
        """long, and bent where a door once hit it"""
        p = tube([V(0, 1.541, 0.086), V(0, 1.526, 0.104), V(0, 1.508, 0.124), V(0, 1.487, 0.137), V(0, 1.4745, 0.128), V(0, 1.4760, 0.096)], [0.0066, 0.0092, 0.0104, 0.0150, 0.0160, 0.0110], [0.0066, 0.0100, 0.0104, 0.0092, 0.0070, 0.0044], C=self.r(7, 10), up=(0, 0, 1), R=self.r(7, 11), n=2.1); self.b.grid('nose', p, solid(self.sk, p.P, 'head'), 'nose', SKIN, group=70, ink=0.55)

    def hair(self):
        self.cap_(); L = self.lock; k = dict(rows=self.r(6, 9), wide=0.3, sharp=1.2, k0=0.4)
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            for a, e0, e1, e2, r2, w in ((72, 14, -8, -26, 1.34, 0.026), (92, 14, -8, -14, 1.72, 0.036), (108, 10, -16, -26, 1.66, 0.036), (126, 6, -22, -34, 1.56, 0.034), (84, 4, -20, -40, 1.40, 0.026)): L([(s * a, e0, 0.98), (s * (a + 4), (e0 + e1) / 2, 1.16), (s * (a + 8), e1, 1.27), (s * (a + 13), e2, 1.45), (s * (a + 14), e2 + 7, r2)], w, w * 0.5, S, name='lock', **k)
        for a in (146, 164, 182, 200, 216): L([(a, 6, 0.98), (a + 3, -10, 1.16), (a + 5, -26, 1.25), (a + 9, -40, 1.42)], 0.036, 0.018, 'hairB', name='lock', **k)

    def cap_(self): Figure.cap(self, [(-180, -26), (-150, -24), (-118, -12), (-96, 6), (-76, 16), (-52, 36), (0, 48), (52, 36), (76, 16), (96, 6), (118, -12), (150, -24), (180, -26)], ((0, 1.02), (0.5, 1.04), (0.93, 1.04), (1, 0.95)))

    def beard(self):
        """a beard cut with a knife, a moustache that hides what he thinks"""
        L = self.lock; k = dict(rows=self.r(6, 9), wide=0.42, sharp=1.5, k0=0.35)
        for a, r2 in ((-84, 1.32), (84, 1.32), (-66, 1.50), (66, 1.50), (-46, 1.68), (46, 1.68), (-27, 1.82), (27, 1.82), (-9, 1.94), (10, 1.90)):
            e0 = float(np.interp(abs(a), [0, 26, 46, 66, 84], [-50, -47, -38, -22, -4])); e2 = float(np.interp(abs(a), [0, 40, 84], [-60, -58, -46])); L([(a, e0, 0.98), (a * 0.99, e0 - 3, 1.16), (a * 0.94, (e0 + e2) / 2 - 1, 1.34), (a * 0.84, e2, r2 * 0.88), (a * 0.74, e2 - 1, r2)], 0.034, 0.024, 'beard', name='beard', **k)
        for s in (1, -1): L([(s * 0, -36, 1.00), (s * 12, -39, 1.150), (s * 28, -43, 1.20), (s * 42, -50, 1.22), (s * 50, -58, 1.28)], 0.0200, 0.0170, 'beard', name='tash', rows=self.r(6, 9), wide=0.35, sharp=1.8, k0=0.9)

    def cap(self):
        """a knitted cap, its edge turned up, the slack of it fallen back"""
        C = self.r(16, 26); az = np.arange(C) / C * 360 - 180; tilt = np.cos(np.radians(az)); rows = [(24, 1.10), (23, 1.20), (28, 1.262), (38, 1.268), (43, 1.225), (45, 1.150), (54, 1.205), (66, 1.235), (78, 1.245), (89.5, 1.240)]; rows = rows if self.hi else [rows[k] for k in (0, 2, 3, 5, 6, 8, 9)]
        P = np.array([[hp(a, e - 5 + 4 * t * (90 - e) / 66, r) + V(0, -0.010, -0.034) * float(ss(50, 80, e)) * 0.9 for a, t in zip(az, tilt)] for e, r in rows]); self.b.grid('cap', Piece(P, flip=True), solid(self.sk, P, 'head'), 'knit', CLOTH, group=71)

    def roll(self):
        """the roll of the jumper's neck"""
        C = self.r(12, 20); rows = [(1.318, 0.056), (1.316, 0.070), (1.330, 0.0755), (1.352, 0.0730), (1.374, 0.0680), (1.382, 0.0600), (1.374, 0.0500)]; P = np.array([[V(r * math.sin(t), y + 0.010 * -math.cos(t), -0.008 + r * 0.98 * math.cos(t)) for t in np.arange(C) / C * TAU] for y, r in rows]); self.b.grid('roll', Piece(P, flip=True), chain(self.sk, P, ['chest', 'neck'], 0.03), 'rib', CLOTH, group=72)

    def shirt(self): self.only(super().shirt, 'cuff')
    def slv(self):
        """the coat's own sleeves, to the wrist, with wide turned cuffs"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(0.128, 0.0520), (0.150, 0.0585), (0.185, 0.0575), (0.222, 0.0555), (0.250, 0.0570), (0.285, 0.0560), (0.330, 0.0535), (0.372, 0.0515)]; prof = prof if self.hi else prof[::2] + prof[-1:]
            p = self.ring(sh, d, prof, self.r(10, 16)); b.grid('slv' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05]), 'slv', CLOTH, group=7 if s > 0 else 8)
            prof = [(0.350, 0.0500), (0.352, 0.0640), (0.360, 0.0665), (0.425, 0.0655), (0.432, 0.0610), (0.424, 0.0440)]; p = self.ring(sh, d, prof, self.r(10, 18)); b.grid('cuff' + S, p, chain(sk, p.P, ['fore' + S, 'twist' + S], 0.04), 'sleeve', CLOTH, group=73 if s > 0 else 74)

    def collar(self):
        """turned up against forty years of wind: twice the height of a shirt's"""
        Figure.collar(self); b = self.b; P = b.pos[-1].reshape(7, -1, 3); base = P[0]; b.pos[-1] = (base + (P - base) * np.array([1.55, 1.70, 1.70])).reshape(-1, 3)

    def lapels(self):
        sk, b = self.sk, self.b
        for s in (1, -1):
            pts = [V(s * 0.040, 1.262, 0), V(s * 0.066, 1.212, 0), V(s * 0.062, 1.150, 0), V(s * 0.046, 1.080, 0), V(s * 0.040, 1.030, 0)]; path = [H.torso_at(q[0], q[1], True, 0.0085) for q in pts]; n = unit(V(s * 0.35, 0.05, 1)); p = tube(path, [0.013, 0.036, 0.029, 0.014, 0.002], [0.003, 0.0045, 0.0045, 0.004, 0.001], C=6, up=n, R=self.r(6, 10), n=1.3); b.grid('lapel' + 'LR'[s < 0], p, solid(sk, p.P, 'chest') * 0.75 + solid(sk, p.P, 'spine') * 0.25, 'lapel', CLOTH, group=75 + (s > 0))

    def skirts(self):
        """the coat below the belt, open at the front: one sheet with an inside, wrapped round him"""
        rows = [(0.990, 0.122, 0.098, 0.098, 0.52), (0.950, 0.132, 0.106, 0.108, 0.53), (0.880, 0.147, 0.116, 0.126, 0.54), (0.780, 0.162, 0.126, 0.142, 0.52), (0.660, 0.178, 0.136, 0.156, 0.50), (0.540, 0.192, 0.145, 0.168, 0.48), (0.478, 0.199, 0.150, 0.174, 0.47)]; n = self.r(13, 23); P = []
        def arc(y, a, f, bk, g, d):
            t = np.linspace(g, TAU - g, n); e = 2 / 2.15; w = 1 + 0.030 * np.sin(t * 8 + 0.5) * float(ss(0.93, 0.5, y)); s_, c = np.sin(t), np.cos(t); return np.stack([(a * w - d) * np.sign(s_) * np.abs(s_) ** e, np.full(n, y), (np.where(c > 0, f, bk) * w - d) * np.sign(c) * np.abs(c) ** e], 1)
        for y, a, f, bk, g in rows: P.append(np.concatenate([arc(y, a, f, bk, g, 0.0), arc(y, a, f, bk, g + 0.012, 0.0085)[::-1]]))
        y, a, f, bk, g = rows[-1]; P.append(np.concatenate([arc(y - 0.004, a, f, bk, g, 0.003), arc(y - 0.004, a, f, bk, g + 0.012, 0.0055)[::-1]])); P = np.array(P); us = np.concatenate([np.linspace(0, 0.80, n), np.linspace(0.81, 0.99, n), [1.0]]); self.b.grid('coat', Piece(P), self.skirt_w(P), 'coat', CLOTH, group=77, us=us, vs=[0, 0.08, 0.21, 0.40, 0.62, 0.85, 0.97, 1.0])

    def arms(self): self.only(super().arms, 'band')
    def breeches(self): self.trousers([(0.765, 0.0780, 0.086, 0.094), (0.690, 0.0760, 0.082, 0.086), (0.600, 0.0740, 0.080, 0.078), (0.500, 0.0740, 0.080, 0.076), (0.410, 0.0790, 0.086, 0.086), (0.340, 0.0830, 0.090, 0.090), (0.296, 0.0660, 0.070, 0.074), (0.270, 0.0500, 0.052, 0.058)])
    def waist(self): self.strap_belt(a=0.1290, f=0.1030, bk=0.1030); self.buckle(V(0.0, 0.971, 0.1165))

    def lamp(self):
        """the keeper's lantern on his belt (places as worn)"""
        sk, b = self.sk, self.b; o = V(0.128, 0.988, 0.166); C = self.r(8, 14); W = lambda P: solid(sk, P, 'lamp'); th = np.arange(C) / C * TAU; turn = lambda prof: np.array([[o + V(r * math.sin(t), y, r * math.cos(t)) for t in th] for y, r in prof])
        turn = (lambda f: lambda prof: o + V(0, 0.02, 0) + (f(prof) - o) * 1.25 - V(0, 0.02, 0) * 1.25)(turn); P = turn([(-0.058, 0.001), (-0.058, 0.0310), (-0.046, 0.0310), (-0.042, 0.0250), (-0.034, 0.0215), (-0.034, 0.001)]); b.grid('lamp0', Piece(P), W(P), 'gold', GOLD, group=78, v=(0.0, 0.3)); P = turn([(-0.036, 0.0185), (0.0, 0.0215), (0.030, 0.0185)]); b.grid('lamp1', Piece(P), W(P), 'glass', (0, 1, 0, 1), group=79, ink=0.0)
        P = turn([(0.026, 0.001), (0.026, 0.0215), (0.032, 0.0290), (0.040, 0.0280), (0.052, 0.0160), (0.066, 0.0120), (0.070, 0.0060), (0.071, 0.001)]); b.grid('lamp2', Piece(P), W(P), 'gold', GOLD, group=80, v=(0.3, 0.6))
        for i in range(4): a = i * TAU / 4 + 0.78; q = V(math.sin(a), 0, math.cos(a)) * 0.0269; p = tube([o + q + V(0, -0.055, 0), o + q + V(0, 0.033, 0)], 0.0027, C=4, up=(1, 0, 0.3)); b.grid(f'lamp{i + 3}', p, W(p.P), 'gold', GOLD, group=81 + i, v=(0.3, 0.4))
        self.hoop('lamp8', o + V(0, 0.092, -0.006), 0.022, 0.0032, 'lamp', 86)

    def hoop(self, name, o, r, t, bone, group, n=(0.25, 0, 1)):
        n = unit(V(*n)); u = unit(np.cross([0, 1, 0], n)); v = np.cross(n, u); C = self.r(8, 14); G = np.array([[o + (u * math.sin(a) + v * math.cos(a)) * (r + t * math.cos(q)) + n * t * math.sin(q) for a in np.arange(C) / C * TAU] for q in np.linspace(0, TAU, 5)]); self.b.grid(name, Piece(G), solid(self.sk, G, bone), 'gold', GOLD, group=group, v=(0.6, 0.8))

    def keys(self):
        o = V(-0.078, 1.070, 0.164); self.hoop('keys0', o, 0.0240, 0.0032, 'keys', 87); b, sk = self.b, self.sk
        for i, (x, l) in enumerate(((-0.014, 0.074), (0.002, 0.086), (0.016, 0.066))):
            q = o + V(x * 0.6, -0.024, 0.004 * i); e = q + V(x * 0.9, -l, 0.004); d = unit(e - q); self.hoop(f'keys{i * 3 + 1}', q + d * 0.010, 0.0085, 0.0026, 'keys', 88 + i * 3, (0.2 - 0.2 * i, 0, 1)); p = tube([q + d * 0.018, e], 0.0030, C=5, up=(0, 0, 1)); b.grid(f'keys{i * 3 + 2}', p, solid(sk, p.P, 'keys'), 'gold', GOLD, group=89 + i * 3, v=(0.8, 0.9)); p = rbox(e + V(0.007, 0.008, 0), (0.0075, 0.0085, 0.0022), None, 4, 6, 0.2, 'low'); b.grid(f'keys{i * 3 + 3}', p, solid(sk, p.P, 'keys'), 'gold', GOLD, group=90 + i * 3, v=(0.9, 1.0))

    def charts(self):
        c = {k: v for k, v in H.CHARTS.items() if k in ('head', 'hair', 'scalp', 'neck', 'arm', 'hand', 'sleeve', 'collar', 'belt', 'gold', 'ear', 'boot', 'boottop', 'sole')}; c.update(shirt=(560, 220), hair=(260, 190), neck=(120, 60), arm=(60, 60), knit=(330, 90), rib=(260, 60), slv=(160, 130), lapel=(80, 130), coat=(560, 230), trousers=(300, 210), nose=(70, 70), glass=(50, 40), gold=(120, 80), collar=(300, 70)); return c


CAST = dict(marin=Marin, nana=Nana, pip=Pip, fitch=Fitch)
