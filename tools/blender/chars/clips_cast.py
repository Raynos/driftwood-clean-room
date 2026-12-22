"""clips_cast.py: how the cast stand, talk, walk and sit, each on their own bones (V3, lane hero). In pose.py's words.

`people(who)` returns that person's clips. Everybody has idle, idle_look, talk, talk_b, walk and sit, written round the way
that person stands; the scenes a person has to themselves come after. The game's folk driver (src/render/chars/folk.ts) plays them.
"""
import math

import numpy as np

import glbchar
from cast import CAST
from clips_hero import L, breathe, foot, gait
from pose import Clip, Solver, merge, pose
from rig import Skeleton


class Person:
    def __init__(self, who):
        self.sk = Skeleton(CAST[who].body()); self.sv = Solver(self.sk); self.C = []

    def clip(self, *a, **k): c = Clip(*a, **k); self.C.append(c); return c

    def hands(self, p, **at):
        """the same pose with a hand on a place in the body's own space (m, root at the feet): lh=(x, y, z), rh=..."""
        p = merge(p, {})
        for h, q in at.items():
            S = 'L' if h == 'lh' else 'R'
            for _ in range(8):          # the shoulder rises with the hand, so it is walked in
                W, X, B = self.sv.torso(p); self.sv.arm(p, S, W, X, B); v = B.T @ (np.asarray(q, float) - X['arm' + S]) / self.sk.arm; p[h] = dict(p[h], p=tuple(v), follow=0.0)
        return p

    # ---- what everybody does, round the way they stand
    def common(self, S, walk, sway=1.0, gest=1.0):
        self.S = S; c = self.clip; B = lambda p, k: breathe(p, k * sway)
        nod = lambda p, x, y, z=0: merge(p, L(head=(p['head'][0] + x, p['head'][1] + y, p['head'][2] + z)))
        c('idle', [(0, S), (1.0, B(S, 1)), (2.1, B(nod(S, 0, 3), 0)), (3.1, B(nod(S, -1, 2), 1))], 4.2, True, lag=dict(head=0.12, arm=0.10, fore=0.14, hand=0.2))
        O = merge(S, L(hips=(-S['hips'][0], S['hips'][1], 0), hipsR=(S['hipsR'][0], -S['hipsR'][1], -S['hipsR'][2]), spine=(S['spine'][0], -S['spine'][1], -S['spine'][2])))
        c('idle_look', [(0, S), (0.8, nod(O, 0, -26, -2)), (2.0, B(nod(O, -4, -32, -3), 1)), (2.7, nod(O, 3, 0)), (3.4, nod(O, -3, 26, 3)), (4.4, B(nod(O, -2, 30, 4), 1)), (5.2, S)], lag=dict(head=0.0, arm=0.12, fore=0.16, hand=0.22))
        up = lambda s, x, y, z, w=60, g=0.1: L(p=(s * x, y * gest - 0.5 * (1 - gest), z), pole=(s * 0.9, -0.7, -0.5), wrist=(-20, 0, w), grip=g, splay=0.5)
        G = lambda p, **k: merge(p, k)
        c('talk', [(0, S), (0.5, G(nod(S, 4, 4, 3), rh=up(-1, 0.34, -0.34, 0.55))), (0.95, G(nod(S, -3, 0, -2), rh=up(-1, 0.38, -0.40, 0.50))), (1.5, G(nod(S, 3, -6, -4), rh=up(-1, 0.42, -0.30, 0.52), lh=up(1, 0.40, -0.30, 0.54))), (2.1, G(nod(S, -2, 2, 3), rh=up(-1, 0.36, -0.42, 0.48), lh=up(1, 0.36, -0.42, 0.48))), (2.9, nod(S, 3, 4)), (3.5, B(nod(S, -1, 0, 2), 1))], 4.4, True, lag=dict(head=0.07, arm=0.05, fore=0.09, hand=0.14))
        gait('walk', leg=self.sk.leg, make=c, **walk)

    def sits(self, name, seat, S, dur=4.6, feet=None, **k):
        """seated with the underside of the thighs `seat` m over the feet"""
        off = (seat + 0.075 - self.sk.b['hip_y']) / self.sk.leg; p = pose(off=(0, off, 0), hipsR=(-4, 0, 0), spine=(8, 0, 0), lf=foot(0.05, -off, 0.55, 0, 8, knee=(0.15, 1, 0.6)), rf=foot(-0.05, -off, 0.55, 0, -8, knee=(-0.15, 1, 0.6))); p = merge(p, S)
        for f, d in (feet or {}).items(): x, y, z = p[f]['p']; p[f] = dict(p[f], p=(x + d[0], y + d[1], z + d[2]), r=(d[3] if len(d) > 3 else p[f]['r'][0], *p[f]['r'][1:]))
        self.clip(name, [(0, p), (dur * 0.25, breathe(p, 1)), (dur * 0.5, breathe(merge(p, L(head=(p['head'][0] + 1, p['head'][1] + 4, p['head'][2]))), 0)), (dur * 0.75, breathe(p, 1))], dur, True, lag=dict(head=0.1, arm=0.08, hand=0.14), tags=dict(seat=seat), **k)
        if name != 'sit': return p
        # down onto it: a foot out, then the other, her weight forward over them, a hand on each knee, and a sigh at the bottom
        S0 = self.S; mid = lambda a, b_, q: {f: dict(b_[f], p=tuple(np.asarray(a[f]['p'], float) * (1 - q) + np.asarray(b_[f]['p'], float) * q)) for f in ('lf', 'rf')}; up = lambda f, h: dict(f, p=(f['p'][0], f['p'][1] + h, f['p'][2])); ground = lambda q, f: dict(q, p=(q['p'][0], f, q['p'][2]))
        fl, fr = ground(p['lf'], S0['lf']['p'][1]), ground(p['rf'], S0['rf']['p'][1]); d = off * self.sk.leg; at = lambda k_, lean, **q: merge(S0, dict(dict(off=(0, off * k_, 0), hipsR=(10 * (1 - k_) + 2, 0, 0), spine=(lean, 0, 0), head=(-lean * 0.45, 0, 0)), **q))
        low = lambda f, k_: dict(f, p=(f['p'][0], f['p'][1] - off * k_, f['p'][2])); knees = dict(lh=dict(p['lh']), rh=dict(p['rh'])); del d, mid
        A = at(0.08, 14, lf=low(S0['lf'], 0.08), rf=up(low(fr, 0.08), 0.08), hips=(0, 0, 0.05)); B_ = at(0.30, 30, lf=up(low(fl, 0.30), 0.06), rf=low(fr, 0.30), hips=(0, 0, 0.10)); C_ = at(0.62, 38, lf=low(fl, 0.55), rf=low(fr, 0.55), **knees); D_ = merge(p, L(spine=(p['spine'][0] + 10, p['spine'][1], p['spine'][2]))); E_ = merge(p, L(spine=(p['spine'][0] - 5, p['spine'][1], p['spine'][2])))
        self.clip('sit_down', [(0, S0), (0.28, A), (0.62, B_), (0.98, C_), (1.42, D_), (1.80, E_), (2.2, p)], lag=dict(head=0.06, arm=0.05, hand=0.1), tags=dict(seat=seat))
        self.clip('stand_up', [(0, p), (0.35, D_), (0.72, C_), (1.10, B_), (1.40, A), (1.75, S0)], lag=dict(head=0.05, arm=0.05, hand=0.1)); return p


def shake(k, f=7.0):
    """a body at the end of its strength: arms and knees tremble"""
    def post(t, p, arms):
        a = math.sin(t * f * 2 * math.pi) * 0.6 + math.sin(t * (f * 1.6) * 2 * math.pi + 1) * 0.4; q = k(t) if callable(k) else k
        p['hips'] = np.asarray(p['hips'], float) + np.array([0.0020, 0.0030, 0]) * a * q; p['spine'] = np.asarray(p['spine'], float) + np.array([0.5, 0, 0.7]) * a * q; p['head'] = np.asarray(p['head'], float) + np.array([0.6, 0.3, 0.8]) * a * q
        for f_, s in (('lf', 1), ('rf', -1)): p[f_]['knee'] = np.asarray(p[f_]['knee'], float) + np.array([0.05 * a * s * q, 0, 0])
    return post


def marin():
    P = Person('marin'); b = P.sk.b; c = P.clip; hy = b['head_y']; crown = hy + 0.225          # where the Tide Crown's band sits: round the top of her head
    # she stands with a hand on her hip and all her weight on one leg: it has been a long year
    S = pose(hips=(0.045, -0.016, 0), hipsR=(0, 5, 5), spine=(3, -4, -7), head=(2, -3, 5), lf=foot(0.0, 0, -0.01, yaw=10), rf=foot(-0.06, 0, 0.12, yaw=-22),
             lh=L(p=(0.16, -0.90, 0.10), pole=(0.5, -0.1, -1), wrist=(8, 0, 10), grip=0.35), rh=L(p=(-0.24, -0.62, 0.02), pole=(-1, 0.1, -0.55), wrist=(34, 0, 20), grip=0.45))
    S = P.hands(S, rh=(-0.125, b['pelvis_y'] + 0.020, 0.045))
    P.common(S, dict(speed=1.5, cyc=1.02, duty=0.61, lift=0.11, lean=3, bounce=0.012, sink=0.030, yaw=7, arms=((0.08, -0.86, 0.30), (0.17, -0.91, -0.22)), back=0.05, kick=34, toeoff=34, reach=0.45, strike=-16, width=0.05, roll=5, over=0.03, fist=0.35))
    # ---- on the Throne: a seat made for somebody larger, her feet off the floor, the crown held round her head by its sides
    SEAT = 0.50; TH = L(hipsR=(-8, 0, 0), spine=(4, 0, 0), head=(10, 0, 3), lh=L(pole=(1, -0.25, -0.1), wrist=(0, 0, 0), grip=0.62), rh=L(pole=(-1, -0.25, -0.1), wrist=(0, 0, 0), grip=0.62))
    off = (SEAT + 0.075 - b['hip_y']) / P.sk.leg; base = pose(off=(0, off, 0), lf=foot(0.02, -off - 0.02, 0.44, 24, 6, knee=(0.12, 1, 0.6)), rf=foot(-0.03, -off + 0.03, 0.40, 34, -4, knee=(-0.12, 1, 0.6)))
    grab = lambda p, y, z, x=0.300: P.hands(p, lh=(x, y, z), rh=(-x, y, z))
    sink = off * P.sk.leg; z0 = 0.02; T0 = grab(merge(base, TH), crown + sink, z0); T1 = grab(merge(base, merge(dict(TH), L(spine=(0, 0, 0), head=(5, 0, 1)))), crown + sink + 0.012, z0); T2 = grab(merge(base, merge(dict(TH), L(spine=(8, 0, 2), head=(16, 4, 6)))), crown + sink - 0.022, z0 + 0.02)
    c('throne', [(0, T0), (1.3, T1), (2.8, T0), (4.1, T2), (4.9, T1)], 6.0, True, lag=dict(head=0.08), post=shake(0.45), tags=dict(seat=SEAT))
    # the weight comes off: her arms stay up a moment with nothing in them, then all of her folds
    BW = merge(base, L(hipsR=(-2, 0, 0), spine=(44, 4, 5), head=(48, 6, 8), lh=L(p=(-0.02, -0.72, 0.52), pole=(1, -0.2, -0.3), wrist=(20, 0, 0), grip=0.25), rh=L(p=(0.06, -0.76, 0.46), pole=(-1, -0.2, -0.3), wrist=(26, 0, 0), grip=0.22)))
    c('slump', [(0, T0), (0.35, grab(merge(T0, L(spine=(-4, 0, 0), head=(-8, 0, 0))), crown + sink + 0.05, z0)), (0.8, merge(T0, L(spine=(6, 0, -2), head=(4, 0, -4), lh=L(p=(0.42, -0.05, 0.42), wrist=(20, 0, 0), grip=0.2), rh=L(p=(-0.40, -0.10, 0.44), wrist=(20, 0, 0), grip=0.2)))), (1.45, merge(BW, L(spine=(50, 4, 6), head=(56, 6, 9)))), (2.0, BW)], lag=dict(head=0.10, hand=0.12), tags=dict(seat=SEAT))
    c('bowed', [(0, BW), (1.3, breathe(merge(BW, L(spine=(40, 4, 5), head=(44, 6, 8))), 1)), (2.6, BW), (3.8, breathe(merge(BW, L(spine=(41, 3, 4), head=(46, 2, 6))), 1))], 5.0, True, lag=dict(head=0.12, hand=0.1), tags=dict(seat=SEAT))
    # up onto her own legs, the crown in both hands all the way: a push that fails half way, then up, shaking
    stand = pose(hips=(0, -0.045, 0), hipsR=(6, 0, 0), spine=(4, 0, 0), head=(-6, 0, 0), lf=foot(0.10, 0, 0.10, 0, 12), rf=foot(-0.10, 0, -0.10, 0, -14))
    ST = lambda y, z: grab(merge(stand, L(lh=L(pole=(1, -0.5, 0.2), wrist=(0, 0, 0), grip=0.62), rh=L(pole=(-1, -0.5, 0.2), wrist=(0, 0, 0), grip=0.62))), hy + y, z, 0.30)
    feet = L(lf=foot(0.05, 0, 0.16, 0, 8), rf=foot(-0.05, 0, 0.02, 10, -8, toe=8)); hy_ = b['pelvis_y']; arms = L(lh=L(pole=(1, -0.4, -0.2), wrist=(0, 0, 0), grip=0.62), rh=L(pole=(-1, -0.4, -0.2), wrist=(0, 0, 0), grip=0.62))
    # the crown goes up from below her chin to over her head in one push, so her face is seen on the way
    lap = lambda p, y, z: grab(merge(p, arms), y, z, 0.30); half = lambda y, s_, q=0.0: lap(merge(pose(hips=(0, y, -0.10), hipsR=(20, 0, 0), spine=(s_, 0, q), head=(-6, 0, -q), **feet), {}), hy_ + y * P.sk.leg - 0.10, 0.36)
    c('rise', [(0, BW), (0.55, lap(merge(base, L(spine=(22, 0, 0), head=(4, 0, 0))), hy_ + sink + 0.03, 0.44)), (1.0, half(-0.36, 24)), (1.35, half(-0.26, 18, 3)), (1.65, half(-0.33, 24, -2)), (2.2, half(-0.12, 12, 4)), (2.62, half(-0.10, 14, -2)), (2.86, merge(ST(0.06, 0.40), L(hips=(-0.02, -0.08, 0), spine=(2, 0, 3)))), (3.3, ST(0.42, 0.10))], lag=dict(head=0.05), post=shake(lambda t: 1.4 if t > 0.9 else 0.2))
    c('hold', [(0, ST(0.42, 0.10)), (1.1, merge(ST(0.445, 0.08), L(hips=(0.012, -0.035, 0), spine=(0, 0, 2), head=(-10, 0, 0)))), (2.3, merge(ST(0.385, 0.12), L(hips=(-0.010, -0.075, 0), spine=(8, 0, -2), head=(-2, 0, -4)))), (3.2, ST(0.43, 0.09))], 4.2, True, lag=dict(head=0.06), post=shake(1.0))
    # Kit, at last: he comes up to her chin; one arm round his back, one hand on his hair, her cheek down on it
    H0 = pose(hips=(0, -0.045, 0.04), hipsR=(6, 6, 0), spine=(14, 4, 0), head=(20, 14, 12), lf=foot(0.03, 0, 0.14, 0, 8), rf=foot(-0.06, 0, -0.08, 8, -12, toe=6), lh=L(pole=(1, -0.5, 0.0), wrist=(40, 0, 0), grip=0.25), rh=L(pole=(-1, -0.7, 0.0), wrist=(40, 0, 0), grip=0.2)); hold = lambda p, d=0.0: P.hands(p, lh=(-0.06, 1.20 + d, 0.42 - d), rh=(0.02, 1.46 + d, 0.43 - d))
    c('hug_in', [(0, S), (0.30, merge(S, L(hips=(0, -0.03, 0.06), spine=(6, 0, 0), lh=L(p=(0.62, -0.10, 0.62), pole=(1, -0.6, 0), grip=0.05, wrist=(0, 0, 0), splay=0.8), rh=L(p=(-0.60, 0.0, 0.62), pole=(-1, -0.6, 0), grip=0.05, wrist=(0, 0, 0), splay=0.8)))), (0.75, hold(merge(H0, L(spine=(18, 4, 0), hips=(0, -0.06, 0.07))), -0.02)), (1.15, hold(H0))], lag=dict(head=0.06, hand=0.04))
    c('hug', [(0, hold(H0)), (1.2, hold(merge(H0, L(spine=(12, 6, 2), head=(19, 16, 14))), 0.006)), (2.5, hold(merge(H0, L(hips=(0.012, -0.045, 0.04), spine=(16, 2, -2), head=(22, 12, 11))), -0.004)), (3.7, hold(merge(H0, L(spine=(12, 5, 1))), 0.006))], 5.0, True, lag=dict(head=0.10))
    # by the fire, on purpose: elbows on her knees, hands loose, then she leans back and looks at the lamp
    P.sits('sit', 0.44, L(spine=(20, 4, 0), head=(-2, 6, 4), lh=L(p=(0.02, -0.58, 0.62), pole=(1, -0.2, -0.4), wrist=(20, 0, 0), grip=0.35), rh=L(p=(-0.02, -0.62, 0.56), pole=(-1, -0.2, -0.4), wrist=(20, 0, 0), grip=0.35)), dur=5.2, feet=dict(lf=(0.06, 0, -0.04), rf=(-0.06, 0, 0.10)))
    return P


def nana():
    P = Person('nana'); c = P.clip
    # square on her feet, hands folded over the apron: nobody has ever moved her from a kitchen
    S = pose(hips=(0, -0.020, 0), hipsR=(-2, 0, 0), spine=(-3, 0, 0), head=(4, 0, 0), lf=foot(0.02, 0, 0.02, yaw=20), rf=foot(-0.02, 0, 0.0, yaw=-20)); by = P.sk.b['pelvis_y'] + 0.045
    S = P.hands(merge(S, L(lh=L(pole=(1, -0.1, -0.5), wrist=(24, 0, 10), grip=0.35), rh=L(pole=(-1, -0.1, -0.5), wrist=(24, 0, 10), grip=0.35))), lh=(0.075, by, 0.245), rh=(-0.070, by + 0.022, 0.262))
    P.common(S, dict(speed=1.0, cyc=0.84, duty=0.62, lift=0.10, lean=3, bounce=0.012, sink=0.030, yaw=6, arms=((0.20, -0.80, 0.30), (0.30, -0.84, -0.16)), back=0.03, kick=26, toeoff=26, reach=0.48, strike=-10, width=0.0, roll=8, over=0.02, fist=0.4), gest=0.9)
    # over the pot: one hand on her hip, the other stirs
    st = lambda a: P.hands(merge(S, L(hipsR=(8, -6, 0), spine=(10, -6, 0), head=(20, -4, 0), lh=L(p=(0.30, -0.56, 0.02), pole=(1, 0.1, -0.5), wrist=(34, 0, 20), grip=0.45), rh=L(pole=(-1, -0.2, -0.4), wrist=(10, 0, 0), grip=0.9))), rh=(-0.10 + 0.07 * math.cos(a), 0.86, 0.36 + 0.06 * math.sin(a)))
    c('work', [(i / 8 * 2.4, st(i / 8 * 2 * math.pi)) for i in range(8)], 2.4, True, lag=dict(head=0.1))
    # laughing: her whole front shakes, one hand to her chest
    La = P.hands(merge(S, L(spine=(-10, 0, 2), head=(-16, 0, 4), rh=L(pole=(-1, -0.6, -0.2), wrist=(20, 0, 0), grip=0.2))), rh=(-0.02, P.sk.b['chest_y'] + 0.06, 0.24))
    c('cheer', [(0, La), (0.18, merge(La, L(hips=(0, -0.045, 0), spine=(-4, 0, 1), head=(-10, 0, 2)))), (0.36, La), (0.54, merge(La, L(hips=(0, -0.045, 0), spine=(-5, 0, 3), head=(-12, 0, 6)))), (0.72, La)], 0.9, True, lag=dict(head=0.03, hand=0.04))
    # the plate, held out: eat first
    of = P.hands(merge(S, L(hipsR=(6, 0, 0), spine=(6, 0, 0), head=(2, 0, 3), lh=L(pole=(1, -0.8, -0.2), wrist=(-30, 0, 60), grip=0.15), rh=L(pole=(-1, -0.8, -0.2), wrist=(-30, 0, 60), grip=0.15))), lh=(0.11, 0.90, 0.42), rh=(-0.11, 0.90, 0.42))
    c('offer', [(0, of), (1.3, breathe(of, 1)), (2.6, merge(of, L(head=(6, 0, -3))))], 3.8, True, lag=dict(head=0.1))
    P.sits('sit', 0.42, L(spine=(8, 0, 0), head=(2, 0, 0), lh=L(p=(0.10, -0.72, 0.50), pole=(1, -0.2, -0.5), wrist=(20, 0, 0), grip=0.3), rh=L(p=(-0.10, -0.72, 0.50), pole=(-1, -0.2, -0.5), wrist=(20, 0, 0), grip=0.3)))
    return P


def pip():
    P = Person('pip'); c = P.clip; b = P.sk.b
    # a captain: chest out, a fist on his hip, the other by the sword
    S = pose(hips=(0, -0.012, 0), hipsR=(-4, 0, 0), spine=(-6, 0, 0), head=(-2, 0, -3), lf=foot(0.05, 0, 0.03, yaw=22), rf=foot(-0.05, 0, 0.0, yaw=-22), lh=L(p=(0.34, -0.80, 0.10), pole=(0.8, 0, -1), wrist=(0, 0, 10), grip=0.5), rh=L(p=(-0.42, -0.52, 0.10), pole=(-1, 0.1, -0.5), wrist=(20, 0, -20), grip=0.9))
    P.common(S, dict(speed=1.35, cyc=0.58, duty=0.58, lift=0.17, lean=6, bounce=0.028, sink=0.030, yaw=10, arms=((0.24, -0.72, 0.44), (0.36, -0.78, -0.26)), back=0.05, kick=44, toeoff=34, reach=0.62, strike=-12, width=0.01, roll=4, over=0.03, fist=0.7), gest=1.35)
    # both arms up and off the ground: he saw it, it was enormous
    U = merge(S, L(spine=(-10, 0, 0), head=(-14, 0, 0), lh=L(p=(0.46, 0.76, 0.12), pole=(1, 0, -0.4), wrist=(0, 0, 0), grip=0.8), rh=L(p=(-0.46, 0.76, 0.12), pole=(-1, 0, -0.4), wrist=(0, 0, 0), grip=0.8)))
    c('cheer', [(0, merge(U, L(hips=(0, -0.11, 0), spine=(8, 0, 0)))), (0.16, merge(U, L(hips=(0, 0.02, 0)))), (0.30, merge(U, L(hips=(0, 0.13, 0), lf=foot(0.05, 0.12, 0.02, 24), rf=foot(-0.05, 0.12, -0.03, 24)))), (0.46, merge(U, L(hips=(0, 0.0, 0)))), (0.62, merge(U, L(hips=(0, -0.11, 0), spine=(8, 0, 0))))], 0.78, True, lag=dict(head=0.03, hand=0.04))
    P.sits('sit', 0.28, L(spine=(10, 0, 0), head=(-4, 0, 0), lh=L(p=(0.12, -0.70, 0.48), pole=(1, -0.2, -0.5), wrist=(20, 0, 0), grip=0.5), rh=L(p=(-0.12, -0.70, 0.48), pole=(-1, -0.2, -0.5), wrist=(20, 0, 0), grip=0.5)))
    return P


def fitch():
    P = Person('fitch'); c = P.clip; b = P.sk.b
    # bent at the shoulders, neck out like a heron, long arms hung before him
    S = pose(hips=(0, -0.026, -0.012), hipsR=(4, 0, 0), spine=(25, 0, 0), head=(-12, 0, 0), lf=foot(0.03, 0, 0.03, yaw=16), rf=foot(-0.03, 0, 0.0, yaw=-18), lh=L(p=(0.27, -0.90, 0.20), pole=(0.9, 0, -1), wrist=(4, 0, 6), grip=0.4), rh=L(p=(-0.27, -0.90, 0.22), pole=(-0.9, 0, -1), wrist=(4, 0, -6), grip=0.4))
    P.common(S, dict(speed=1.05, cyc=0.98, duty=0.64, lift=0.10, lean=9, bounce=0.014, sink=0.034, yaw=5, arms=((0.18, -0.90, 0.30), (0.24, -0.92, -0.04)), back=0.02, kick=24, toeoff=24, reach=0.50, strike=-10, width=0.0, roll=3, over=0.02, fist=0.4), gest=0.6)
    # at a lamp: the left hand steadies it, the right turns the wick up, and he looks along his nose at it
    y = b['chest_y'] + 0.10; W = lambda a, t: P.hands(merge(S, L(spine=(-7, 0, 0), head=(2, -4 + 5 * a, 3 * a), lh=L(pole=(1, -0.5, -0.3), wrist=(0, 0, 30), grip=0.4), rh=L(pole=(-1, -0.5, -0.3), wrist=(0, 0, -20 + 34 * a), grip=0.6))), lh=(0.10, y - 0.06, 0.40), rh=(-0.07, y + 0.03 + 0.015 * a, 0.41 + t))
    c('work', [(0, W(0, 0)), (0.5, W(1, 0)), (1.0, W(0.1, 0)), (1.5, W(1, 0)), (2.3, W(1, -0.03))], 3.0, True, lag=dict(head=0.1))
    # as near to cheering as he goes: one fist, not high, and down again
    U = merge(S, L(spine=(-8, 0, 0), head=(4, 0, 0), rh=L(p=(-0.36, 0.10, 0.34), pole=(-1, -0.4, -0.4), wrist=(0, 0, 0), grip=1.0)))
    c('cheer', [(0, U), (0.22, merge(U, L(rh=L(p=(-0.36, 0.34, 0.30)), head=(-4, 0, 0)))), (0.48, U), (0.70, merge(U, L(rh=L(p=(-0.36, 0.30, 0.30)))))], 1.0, True, lag=dict(head=0.05, hand=0.04))
    P.sits('sit', 0.44, L(spine=(20, 0, 0), head=(-6, 0, 0), lh=L(p=(0.10, -0.66, 0.56), pole=(1, -0.2, -0.5), wrist=(16, 0, 0), grip=0.4), rh=L(p=(-0.10, -0.66, 0.56), pole=(-1, -0.2, -0.5), wrist=(16, 0, 0), grip=0.4)))
    return P


PEOPLE = dict(marin=marin, nana=nana, pip=pip, fitch=fitch)


def write(who, path):
    P = PEOPLE[who](); glbchar.write_clips(path, P.sk, [c.bake(P.sv) for c in P.C]); import os; print(len(P.C), 'clips', os.path.getsize(path) // 1024, 'KB'); return P
