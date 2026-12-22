"""clips_pirates.py: how the people Kit fights stand, stalk, strike and fall (V3, lane hero). In pose.py's words.

An attack is named by its id in src/sim/combat/defs.ts and keyed at that attack's own seconds. `marks`: wind, the end of
the wind-up, which is where the first blow lands; hit, the end of the strike. src/render/chars/foe.ts holds the clip to
the fight's clock between them, so a retimed attack still lands where its danger shape says.
"""
import math

from clips_cast import PEOPLE, Person
from clips_hero import S1F, S1H, S1M, S1W, S2F, S2H, S2M, S2W, L, breathe, foot, gait
from pose import merge, mirror, pose

FAST = dict(torso=0.010, arm=0.014, fore=0.020, hand=0.026)


def stand(P, S, dur=3.6, looks=30):
    """nobody to fight: he waits, and looks about"""
    c = P.clip; nod = lambda p, x, y, z=0: merge(p, L(head=(p['head'][0] + x, p['head'][1] + y, p['head'][2] + z)))
    c('idle', [(0, S), (dur * 0.25, breathe(S, 1)), (dur * 0.5, breathe(nod(S, 0, 4), 0)), (dur * 0.75, breathe(nod(S, -1, 2), 1))], dur, True, lag=dict(head=0.12, arm=0.10, fore=0.14, hand=0.2))
    O = merge(S, L(hips=(-S['hips'][0], S['hips'][1], 0), hipsR=(S['hipsR'][0], -S['hipsR'][1], -S['hipsR'][2])))
    c('idle_look', [(0, S), (0.7, nod(O, 0, -looks, -2)), (1.9, breathe(nod(O, -4, -looks - 6, -3), 1)), (2.6, nod(O, 3, 0)), (3.2, nod(O, -3, looks, 3)), (4.2, breathe(nod(O, -2, looks + 4, 4), 1)), (5.0, S)], lag=dict(head=0.0, arm=0.12, fore=0.16, hand=0.22))


def struck(P, R, dual=False):
    """hit in front, hit from the side, dazed, and felled: on his back inside 0.6 s, for the fight clears him away at 0.75"""
    c = P.clip; w = lambda p, **k: merge(merge(R, p), k)
    c('hurt_a', [(0, R), (0.05, w(L(hips=(0, -0.10, -0.16), hipsR=(-14, 16, 0), spine=(-24, 18, 8), head=(-26, -14, 8), lf=foot(0.04, 0.05, 0.36, -18), rf=foot(-0.08, 0, -0.30, 6, -26), lh=L(p=(0.56, 0.06, 0.62), pole=(0.6, -1, 0), grip=0.9 if dual else 0.05, splay=0 if dual else 1), rh=L(p=(-0.72, 0.02, 0.42), pole=(-0.6, -1, 0), aim=(-0.5, 0.6, 0.6), grip=1)))),
                 (0.17, w(L(hips=(0, -0.17, -0.12), hipsR=(6, 10, 0), spine=(20, 12, 4), head=(18, -6, 4), lf=foot(0.05, 0, 0.26, 0, 6), rf=foot(-0.10, 0, -0.34, 8, -30), lh=L(p=(0.16, -0.40, 0.46), pole=(1, -0.6, -0.2)), rh=L(p=(-0.50, -0.55, 0.28), aim=(-0.3, -0.3, 0.9), grip=1)))), (0.42, R)], lag=dict(head=0.02, arm=0.02, fore=0.04, hand=0.05))
    c('hurt_b', [(0, R), (0.05, w(L(hips=(0.10, -0.12, -0.04), hipsR=(0, 34, 12), spine=(10, 40, 16), head=(4, 40, 22), lf=foot(0.16, 0, 0.12, 0, 20), rf=foot(-0.02, 0.10, -0.20, 34, 0), lh=L(p=(0.86, 0.10, -0.10), pole=(0, -1, -0.6)), rh=L(p=(-0.10, 0.10, 0.80), pole=(-1, -0.8, 0), aim=(0.4, 0.7, 0.5), grip=1)))),
                 (0.19, w(L(hips=(0.08, -0.24, -0.02), hipsR=(20, 22, 4), spine=(34, 18, 4), head=(26, 10, 6), lf=foot(0.16, 0, 0.18, 0, 16), rf=foot(-0.08, 0, -0.28, 20, -14, toe=18), lh=L(p=(0.0, -0.62, 0.36), pole=(1, 0, -0.2)), rh=L(p=(-0.40, -0.72, 0.30), aim=(-0.2, -0.6, 0.8), grip=1)))), (0.46, R)], lag=dict(head=0.02, arm=0.02, fore=0.04, hand=0.05))
    feet = L(lf=foot(0.12, 0, 0.18, 0, 14), rf=foot(-0.14, 0, -0.16, 6, -24)); hang = L(lh=L(p=(0.24, -0.80, 0.26), pole=(0.6, 0, -1), aim=(0.2, -0.7, 0.6) if dual else None, grip=0.9 if dual else 0.3), rh=L(p=(-0.28, -0.82, 0.24), aim=(-0.2, -0.7, 0.6), grip=1))
    sway = lambda s, y, x, z: merge(merge(pose(hips=(0.07 * s, y, 0.02 * s), hipsR=(17, 8 * s, 6 * s), spine=(x, 10 * s, 9 * s), head=(z, 10 * s, 12 * s)), feet), hang)
    c('stagger', [(0, sway(1, -0.20, 30, 24)), (0.30, sway(0.1, -0.15, 22, 10)), (0.60, sway(-1, -0.19, 28, 20)), (0.90, sway(-0.1, -0.15, 20, 8))], 1.2, True, lag=dict(head=0.09, arm=0.1, fore=0.14, hand=0.18))
    fling = L(lh=L(p=(0.62, 0.40, 0.42), pole=(0.6, -0.6, -0.6), aim=None, grip=0.1, splay=1), rh=L(p=(-0.66, 0.34, 0.40), pole=(-0.6, -0.6, -0.6), aim=(-0.6, 0.5, 0.4), grip=0.9))
    flat = L(lh=L(p=(0.86, 0.22, -0.10), pole=(0.2, 0.2, -1), aim=None, grip=0.25), rh=L(p=(-0.80, 0.40, -0.10), pole=(-0.2, 0.2, -1), aim=(-0.7, 0.7, 0.05), grip=0.6))
    fall = lambda b, y, z, *q: merge(merge(pose(body=(b, 6, 0), off=(0, y, z)), q[0]), q[1])
    k = c('dead', [(0, R), (0.05, w(merge(L(hips=(0, -0.08, -0.14), hipsR=(-14, 10, 0), spine=(-26, 10, 6), head=(-20, 0, 10), lf=foot(0.04, 0.04, 0.30, -14), rf=foot(-0.08, 0, -0.26, 8, -20)), fling))),
                   (0.22, fall(-42, 0.03, -0.34, fling, L(spine=(4, 0, 4), head=(-24, 0, 6), lf=foot(0.06, 0.16, 0.42, -16, 10), rf=foot(-0.06, 0.02, 0.26, -4, -10)))),
                   (0.38, fall(-84, -0.84, -0.62, merge(fling, L(lh=L(p=(0.80, 0.40, 0.10)), rh=L(p=(-0.80, 0.44, 0.10)))), L(spine=(12, 0, 2), head=(-62, 0, 4), lf=foot(0.08, 0.22, 0.46, 10, 14), rf=foot(-0.08, 0.06, 0.30, 16, -14)))),
                   (0.46, fall(-90, -0.92, -0.66, flat, L(spine=(-4, 0, 0), head=(-96, 0, 4), lf=foot(0.10, 0.12, 0.26, 24, 24), rf=foot(-0.10, 0.02, 0.10, 34, -24)))),
                   (0.54, fall(-88, -0.89, -0.67, flat, L(spine=(5, 0, 0), head=(-82, 6, 6), lf=foot(0.10, 0.20, 0.30, 24, 24), rf=foot(-0.10, 0.04, 0.12, 34, -24)))),
                   (0.66, fall(-90, -0.93, -0.67, flat, L(spine=(0, 0, 0), head=(-90, 16, 10), lf=foot(0.12, 0.08, 0.14, 34, 30), rf=foot(-0.12, 0.02, 0.04, 40, -30)))),
                   (1.0, fall(-90, -0.93, -0.67, flat, L(spine=(0, 0, 0), head=(-90, 18, 10), lf=foot(0.12, 0.08, 0.14, 34, 32), rf=foot(-0.12, 0.02, 0.04, 40, -32))))], lag=dict(head=0.02, arm=0.02, fore=0.03, hand=0.04)); k.floor = True


# ---- the deckhand: a brawler. Low, wide and loud; his whole back goes into a blow
def deckhand():
    P = Person('deckhand'); c = P.clip
    S = pose(hips=(0.030, -0.030, 0), hipsR=(4, 6, 3), spine=(14, -4, -4), head=(-6, -2, 3), lf=foot(0.07, 0, 0.05, yaw=20), rf=foot(-0.09, 0, -0.02, yaw=-26),
             lh=L(p=(0.34, -0.84, 0.16), pole=(0.9, 0, -1), wrist=(6, 0, 6), grip=0.65), rh=L(p=(-0.34, -0.80, 0.20), pole=(-0.9, 0, -1), aim=(-0.10, -0.42, 0.90), grip=1))
    stand(P, S, 3.2)
    R = pose(hips=(0, -0.150, 0.0), hipsR=(8, -24, 0), spine=(20, -8, 0), head=(-2, 4, 0), lf=foot(0.12, 0, 0.30, yaw=10), rf=foot(-0.16, 0, -0.24, 10, -42, toe=10),
             rh=L(p=(-0.44, -0.22, 0.38), pole=(-1, -0.5, -0.5), aim=(0.10, 0.80, 0.55), grip=1), lh=L(p=(0.40, -0.34, 0.50), pole=(1, -0.6, -0.3), wrist=(-14, 0, 24), grip=0.55))
    dip = lambda x, y, s: merge(R, L(hips=(x, -0.150 + y, 0.01), spine=(20 + s, -8, x * 60)))
    c('ready', [(0, R), (0.32, dip(0.030, -0.035, 4)), (0.64, dip(0.045, 0.0, 0)), (0.96, dip(-0.010, -0.035, 4))], 1.28, True, lag=dict(head=0.05, arm=0.08, fore=0.12, hand=0.16))
    gait('walk', 1.8, 0.86, 0.60, 0.12, 9, 0.020, 0.060, 9, ((0.22, -0.78, 0.36), (0.34, -0.82, -0.18)), back=0.05, kick=36, toeoff=34, reach=0.46, strike=-14, width=-0.05, roll=8, over=0.03, fist=0.8, leg=P.sk.leg, make=c)
    gait('run', 4.4, 0.58, 0.36, 0.30, 17, 0.040, 0.100, 14, ((0.16, -0.30, 0.56), (0.42, -0.46, -0.36)), back=0.10, kick=66, toeoff=48, reach=0.40, strike=-8, width=-0.02, roll=9, over=0.06, fist=0.95, head=-3, leg=P.sk.leg, make=c)
    # two great swings, there and back
    big = lambda p, x, **k: merge(merge(p, L(hips=(p['hips'][0], p['hips'][1] - 0.03, p['hips'][2]), spine=(p['spine'][0] + x, p['spine'][1], p['spine'][2]))), k)
    W = big(S1W, 0, hips=(-0.05, -0.16, -0.14), spine=(-8, -54, -8), lh=L(p=(0.34, 0.10, 0.74), pole=(1, -0.8, 0), grip=0.1, splay=0.9))
    c('combo', [(0, R), (0.24, merge(W, L(spine=(4, -36, -4), rh=L(p=(-0.60, 0.10, -0.10))))), (0.46, W), (0.54, merge(W, L(hips=(-0.05, -0.17, -0.16)))), (0.585, big(S1M, 4)), (0.63, big(S1H, 6)), (0.71, big(S1F, 6)),
                (0.80, big(S2W, 6)), (0.86, merge(big(S2W, 6), L(spine=(12, 58, 0)))), (0.895, big(S2M, 6)), (0.935, big(S2H, 6)), (1.04, big(S2F, 6)), (1.24, merge(big(S2F, 8), L(hips=(-0.02, -0.24, 0.12)))), (1.80, R)], marks=dict(wind=0.60, hit=1.20), lag=FAST)
    # a run-up from nothing: he sits right back on it, then goes flat out behind the point
    B = pose(hips=(0, -0.27, -0.22), hipsR=(14, -40, 0), spine=(18, -30, 0), head=(-4, 8, 0), lf=foot(0.06, 0, 0.36, -6, 6), rf=foot(-0.14, 0, -0.34, 12, -44, toe=12), rh=L(p=(-0.50, -0.36, -0.30), pole=(-1, 0.4, -0.6), aim=(0.12, 0.10, 0.98), grip=1), lh=L(p=(0.16, -0.06, 0.84), pole=(1, -0.8, 0), wrist=(-20, 0, 0), grip=0.1, splay=0.8))
    F = pose(hips=(0, -0.20, 0.24), hipsR=(28, 26, 0), spine=(26, 26, 0), head=(-10, -4, 0), lf=foot(0.02, 0.10, 0.62, -14), rf=foot(-0.04, 0.08, -0.66, 62, toe=40), rh=L(p=(-0.04, -0.02, 0.98), pole=(-1, -0.7, 0), aim=(0.04, 0.0, 1.0), grip=1), lh=L(p=(0.60, -0.10, -0.62), pole=(0.6, 0.2, -1), grip=0.5))
    E = merge(F, L(hips=(0, -0.30, 0.16), hipsR=(18, 20, 0), spine=(26, 18, 4), head=(-4, 0, 0), lf=foot(0.06, 0, 0.52, 0, 8), rf=foot(-0.10, 0, -0.44, 34, -20, toe=28), rh=L(p=(-0.10, -0.24, 0.86), aim=(0.05, -0.20, 0.95))))
    c('lunge', [(0, R), (0.34, merge(B, L(hips=(0, -0.22, -0.16)))), (0.62, B), (0.68, merge(B, L(hips=(0, -0.28, -0.24)))), (0.76, F), (0.94, merge(F, L(hips=(0, -0.22, 0.24)))), (1.06, E), (1.26, merge(E, L(spine=(32, 14, 6), hips=(0, -0.33, 0.12)))), (1.70, R)], marks=dict(wind=0.70, hit=1.00), lag=FAST, lock=False)
    struck(P, R); return P


# ---- the cutthroat: a fencer with a blade in each hand. Side on, upright, light on his feet
def cutthroat():
    P = Person('cutthroat'); c = P.clip
    S = pose(hips=(0.050, -0.018, 0), hipsR=(-2, 10, 5), spine=(-2, -6, -7), head=(2, -6, 6), lf=foot(0.02, 0, 0.0, yaw=16), rf=foot(-0.07, 0, 0.13, yaw=-26),
             lh=L(p=(0.30, -0.84, 0.10), pole=(0.9, 0, -1), aim=(0.16, -0.62, 0.76), grip=1), rh=L(p=(-0.28, -0.84, 0.18), pole=(-0.9, 0, -1), aim=(-0.10, -0.62, 0.78), grip=1))
    stand(P, S, 4.0, 24)
    R = pose(hips=(0, -0.105, -0.03), hipsR=(2, 34, 0), spine=(4, 12, 0), head=(4, -10, 0), rf=foot(-0.02, 0, 0.32, yaw=-4), lf=foot(0.12, 0, -0.26, 12, 44, toe=12),
             rh=L(p=(-0.12, -0.26, 0.66), pole=(-0.9, -0.8, -0.2), aim=(0.16, 0.40, 0.90), grip=1), lh=L(p=(0.52, 0.16, -0.06), pole=(1, -0.2, -0.5), aim=(-0.20, 0.72, 0.66), grip=1))
    t = lambda x, y, z: merge(R, L(hips=(x, -0.105 + y, -0.03 + z), rh=L(p=(-0.12 + x, -0.26 - y, 0.66 + z))))
    c('ready', [(0, R), (0.26, t(0.0, -0.030, 0.035)), (0.52, t(0.012, 0.004, 0.05)), (0.78, t(0.0, -0.030, 0.015))], 1.04, True, lag=dict(head=0.04, arm=0.06, fore=0.10, hand=0.14))
    gait('walk', 2.0, 0.92, 0.60, 0.12, 2, 0.016, 0.045, 8, ((0.18, -0.84, 0.30), (0.26, -0.88, -0.20)), back=0.05, kick=38, toeoff=36, reach=0.45, strike=-18, width=0.04, roll=5, over=0.03, fist=1.0, leg=P.sk.leg, make=c)
    gait('run', 5.0, 0.54, 0.33, 0.36, 20, 0.034, 0.100, 11, ((0.26, -0.40, 0.44), (0.48, -0.36, -0.52)), back=0.12, kick=74, toeoff=50, reach=0.39, strike=-8, width=0.05, roll=5, over=0.06, fist=1.0, head=-3, leg=P.sk.leg, make=c)
    keep = L(lh=L(p=(0.50, -0.02, -0.20), pole=(1, -0.2, -0.6), aim=(-0.10, 0.80, 0.40), grip=1)); m1 = lambda p: merge(p, keep); M = lambda p: merge(mirror(p), L(rh=L(p=(-0.50, -0.10, -0.22), pole=(-1, -0.2, -0.6), aim=(0.10, 0.70, 0.55), grip=1)))
    W1 = m1(merge(S1W, L(spine=(-2, -46, -4))))
    # the last one takes both: blades high and wide, then down across each other
    XW = pose(hips=(0, 0.02, -0.04), hipsR=(-8, 0, 0), spine=(-20, 0, 0), head=(6, 0, 0), lf=foot(0.05, 0.06, 0.20, -8, 8), rf=foot(-0.06, 0, -0.28, 26, -16, toe=22), rh=L(p=(-0.52, 0.74, -0.10), pole=(-1, 0, -0.4), aim=(-0.30, 0.60, -0.74), grip=1), lh=L(p=(0.52, 0.74, -0.10), pole=(1, 0, -0.4), aim=(0.30, 0.60, -0.74), grip=1))
    XM = merge(XW, L(hips=(0, -0.12, 0.10), hipsR=(10, 0, 0), spine=(14, 0, 0), head=(2, 0, 0), lf=foot(0.03, 0.02, 0.46, -6, 6), rh=L(p=(-0.20, 0.24, 0.90), pole=(-1, -0.6, 0), aim=(0.10, 0.62, 0.78)), lh=L(p=(0.20, 0.24, 0.90), pole=(1, -0.6, 0), aim=(-0.10, 0.62, 0.78))))
    XH = merge(XM, L(hips=(0, -0.24, 0.16), hipsR=(18, 0, 0), spine=(30, 0, 0), head=(-4, 0, 0), lf=foot(0.03, 0, 0.48, 0, 6), rf=foot(-0.08, 0, -0.44, 36, -20, toe=30), rh=L(p=(0.22, -0.52, 0.60), pole=(-1, -0.7, 0), aim=(0.62, -0.50, 0.60)), lh=L(p=(-0.22, -0.46, 0.70), pole=(1, -0.7, 0), aim=(-0.62, -0.50, 0.60))))
    XF = merge(XH, L(hips=(0, -0.26, 0.15), spine=(34, 0, 0), rh=L(p=(0.46, -0.58, 0.40), aim=(0.84, -0.40, 0.10)), lh=L(p=(-0.46, -0.54, 0.46), aim=(-0.84, -0.40, 0.10))))
    c('flurry', [(0, R), (0.24, merge(W1, L(spine=(2, -30, 0)))), (0.46, W1), (0.55, merge(W1, L(hips=(-0.03, -0.14, -0.13)))), (0.585, m1(S1M)), (0.63, m1(S1H)), (0.70, m1(S1F)),
                 (0.81, M(S1W)), (0.855, M(S1W)), (0.89, M(S1M)), (0.935, M(S1H)), (1.00, M(S1F)), (1.12, XW), (1.165, merge(XW, L(hips=(0, 0.03, -0.05)))), (1.20, XM), (1.245, XH), (1.34, XF), (1.60, merge(XF, L(spine=(36, 0, 0), hips=(0, -0.27, 0.15)))), (2.30, R)], marks=dict(wind=0.60, hit=1.50), lag=FAST)
    c('slash', [(0, R), (0.20, m1(merge(S2W, L(spine=(6, 36, 0))))), (0.40, m1(S2W)), (0.455, m1(merge(S2W, L(spine=(6, 58, 0))))), (0.49, m1(S2M)), (0.535, m1(S2H)), (0.66, m1(S2F)), (0.80, m1(merge(S2F, L(spine=(-4, -48, -6))))), (1.20, R)], marks=dict(wind=0.50, hit=0.70), lag=FAST)
    struck(P, R, True); return P


# ---- the lost sailor: nothing under his feet. He hangs in the air, led by the lantern
def ghost():
    P = Person('ghost'); c = P.clip; AIR = 0.09
    f = lambda x, z, y=0.0, p=46, yaw=0: foot(x, AIR + y, z, p, yaw, toe=-10)
    S = pose(off=(0, AIR, 0), hipsR=(2, 0, 2), spine=(8, 0, -3), head=(14, 0, 8), lf=f(-0.02, -0.05, 0.01, 50, 6), rf=f(0.02, -0.16, 0.05, 60, -6),
             lh=L(p=(0.22, -0.90, 0.06), pole=(0.7, 0, -1), wrist=(14, 0, 0), grip=0.2, splay=0.4), rh=L(p=(-0.14, -0.44, 0.60), pole=(-0.9, -0.7, -0.3), wrist=(0, 0, 0), grip=0.95))
    def hang(p, a, y=0.025, sw=3): return merge(p, L(off=(0.012 * math.sin(a), AIR + y * math.sin(a), 0), hipsR=(p['hipsR'][0], 0, p['hipsR'][2] + sw * 0.6 * math.cos(a)), spine=(p['spine'][0] + 2 * math.cos(a), p['spine'][1], p['spine'][2] - sw * math.cos(a)), lf=f(-0.02, -0.05 - 0.03 * math.cos(a - 0.8), 0.01, 50 + 5 * math.cos(a - 0.8), 6), rf=f(0.02, -0.16 - 0.04 * math.cos(a - 1.2), 0.05, 60 + 6 * math.cos(a - 1.2), -6)))
    lp = lambda p, **k: [hang(p, i / 4 * 2 * math.pi, **k) for i in range(4)]
    a = lp(S); c('idle', [(i * 1.1, q) for i, q in enumerate(a)], 4.4, True, lag=dict(head=0.2, arm=0.16, fore=0.24, hand=0.32))
    lift = lambda y, h, z=0: merge(S, L(head=(6, y, 6), spine=(4, y * 0.35, -3), rh=L(p=(-0.14 + y * 0.004, h, 0.62))))
    c('idle_look', [(0, hang(S, 0)), (0.9, lift(-34, -0.10)), (2.2, lift(-38, -0.06)), (3.2, lift(0, -0.24)), (4.0, lift(30, -0.10)), (5.2, lift(34, -0.08)), (6.2, hang(S, 0))], lag=dict(head=0.1, arm=0.14, fore=0.2, hand=0.3))
    G = merge(S, L(hipsR=(16, 0, 0), spine=(12, 0, 0), head=(8, 0, 6), rh=L(p=(-0.12, -0.24, 0.80)), lh=L(p=(0.30, -0.74, -0.34), pole=(0.6, 0, -1))))
    c('walk', [(i * 0.8, q) for i, q in enumerate(lp(G, y=0.035, sw=5))], 3.2, True, speed=1.0, lag=dict(head=0.16, arm=0.14, fore=0.22, hand=0.3), tags=dict(gait=True))
    # he has seen you: the head comes up, the free hand reaches
    R = merge(S, L(hipsR=(8, 0, 0), spine=(14, -6, 0), head=(-2, 4, -8), rh=L(p=(-0.28, -0.08, 0.66)), lh=L(p=(0.16, -0.12, 0.84), pole=(0.9, -0.8, 0), wrist=(-26, 0, 0), grip=0.12, splay=0.9)))
    c('ready', [(i * 0.55, q) for i, q in enumerate(lp(R, y=0.030, sw=5))], 2.2, True, lag=dict(head=0.12, arm=0.12, fore=0.18, hand=0.26))
    # the lantern goes up and back over his shoulder, hangs there, and comes down and across like a ball on a chain
    W = merge(R, L(off=(0, AIR + 0.10, -0.08), hipsR=(-10, -22, 0), spine=(-16, -30, -6), head=(0, 6, 0), rh=L(p=(-0.44, 0.84, -0.22), pole=(-1, 0, 0.2)), lh=L(p=(0.20, 0.02, 0.84))))
    M = merge(W, L(off=(0, AIR + 0.02, 0.14), hipsR=(14, 0, 0), spine=(16, 4, 0), rh=L(p=(-0.12, 0.34, 0.92), pole=(-1, -0.4, 0)), lh=L(p=(0.50, -0.30, 0.30))))
    H = merge(M, L(off=(0, AIR - 0.05, 0.20), hipsR=(20, 22, 0), spine=(34, 26, 4), head=(-4, -4, 0), rh=L(p=(0.34, -0.60, 0.66), pole=(-0.8, -0.8, 0.2)), lh=L(p=(0.56, -0.30, -0.46), pole=(0.7, 0, -1))))
    T_ = merge(H, L(hipsR=(18, 30, 0), spine=(36, 38, 8), rh=L(p=(0.60, -0.50, 0.30))))
    c('lantern', [(0, R), (0.32, merge(W, L(rh=L(p=(-0.46, 0.50, 0.10)), spine=(-6, -18, -4)))), (0.56, W), (0.68, merge(W, L(off=(0, AIR + 0.12, -0.11), spine=(-20, -34, -7)))), (0.735, M), (0.79, H), (0.90, T_), (1.15, merge(T_, L(spine=(38, 34, 8)))), (1.80, R)], marks=dict(wind=0.75, hit=1.00), lag=FAST)
    back = lambda k, y, z: merge(R, L(off=(0, AIR + 0.04 * k, -0.16 * k), hipsR=(-14 * k, y, 0), spine=(-26 * k, y, z), head=(-24 * k, -y, z), rh=L(p=(-0.60, -0.10, 0.50)), lh=L(p=(0.70, 0.10, 0.40), grip=0.05, splay=1), lf=f(0.0, 0.16 * k, 0.04, 30), rf=f(0, 0.06 * k, 0.08, 40)))
    c('hurt_a', [(0, R), (0.06, back(1, 14, 8)), (0.22, back(0.5, 8, 4)), (0.55, R)], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07))
    c('hurt_b', [(0, R), (0.06, back(0.6, -40, -16)), (0.24, back(0.4, -24, -8)), (0.60, R)], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07))
    D_ = merge(S, L(hipsR=(14, 0, 0), spine=(30, 0, 0), head=(36, 0, 0), rh=L(p=(-0.18, -0.84, 0.26)), lh=L(p=(0.18, -0.92, 0.18), grip=0.2)))
    c('stagger', [(i * 0.35, q) for i, q in enumerate(lp(D_, y=0.04, sw=9))], 1.4, True, lag=dict(head=0.12, arm=0.12, fore=0.18, hand=0.24))
    # let go at last: he opens like a sail, looks up, and is lifted out of himself
    O = merge(S, L(off=(0, AIR + 0.10, -0.06), hipsR=(-8, 0, 0), spine=(-26, 0, 0), head=(-38, 0, 0), rh=L(p=(-0.72, -0.20, 0.20), grip=0.6), lh=L(p=(0.72, -0.16, 0.20), pole=(0.6, -0.4, -1), wrist=(0, 0, 0), grip=0.05, splay=1), lf=f(0, -0.06, 0.0, 60), rf=f(0, -0.14, 0.06, 66)))
    c('dead', [(0, R), (0.06, back(1, 0, 0)), (0.24, merge(O, L(spine=(-18, 0, 0)))), (0.50, merge(O, L(off=(0, AIR + 0.22, -0.08)))), (1.0, merge(O, L(off=(0, AIR + 0.50, -0.10), spine=(-32, 0, 0), head=(-46, 0, 0))))], lag=dict(head=0.05, arm=0.04, fore=0.08, hand=0.12))
    return P


PEOPLE.update(deckhand=deckhand, cutthroat=cutthroat, ghost=ghost)
