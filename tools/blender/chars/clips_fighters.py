"""clips_fighters.py: how the rest of Kit's enemies stand, stalk, strike and fall (V3, lane hero): the powder monkey, the
gull corsair, the marine, the sentinel and the golem. See clips_pirates.py for what an attack's `marks` mean.
"""
import math

from clips_cast import PEOPLE, Person
from clips_hero import S1F, S1H, S1M, S1W, S2F, S2H, S2M, S2W, L, foot, gait
from clips_pirates import FAST, stand, struck
from pose import merge, pose


def add(p, **k):
    """a pose with something added to its angles and places"""
    q = dict(p)
    for n, v in k.items(): q[n] = tuple(a + b for a, b in zip(p.get(n, (0, 0, 0)), v))
    return q


def bob(c, R, dur, x=0.02, y=-0.030, s=3, **lag):
    """on his toes, waiting: his weight goes from one foot to the other"""
    d = lambda i, j, k: add(R, hips=(x * i, y * j, 0), spine=(s * k, 0, 0)); c('ready', [(0, R), (dur * 0.25, d(1, 1, 1)), (dur * 0.5, d(1.4, 0, 0)), (dur * 0.75, d(-0.4, 1, 1))], dur, True, lag=dict(dict(head=0.05, arm=0.07, fore=0.11, hand=0.15), **lag))


# ---- the powder monkey: he never stands still, and everything is funny
def gunner():
    P = Person('gunner'); c = P.clip
    S = pose(hips=(0.036, -0.030, 0), hipsR=(2, 8, 6), spine=(6, -4, -9), head=(-4, -4, 10), lf=foot(0.04, 0, 0.02, yaw=22), rf=foot(-0.08, 0, 0.08, yaw=-30),
             lh=L(p=(0.34, -0.66, 0.26), pole=(1, 0, -0.6), wrist=(10, 0, 10), grip=0.5), rh=L(p=(-0.26, -0.50, 0.50), pole=(-1, -0.2, -0.6), aim=(-0.10, 0.80, 0.60), grip=1))
    stand(P, S, 2.4, 44)
    R = pose(hips=(0, -0.130, -0.02), hipsR=(4, -34, 0), spine=(12, 6, 0), head=(-2, 22, -4), lf=foot(0.08, 0, 0.28, yaw=0), rf=foot(-0.14, 0, -0.24, 14, -52, toe=14),
             rh=L(p=(-0.26, -0.16, 0.66), pole=(-1, -0.6, -0.2), aim=(0.04, 0.10, 1), grip=1), lh=L(p=(0.36, -0.30, 0.52), pole=(1, -0.5, -0.4), wrist=(-20, 0, 0), grip=0.2, splay=0.6))
    bob(c, R, 0.86, 0.028, -0.045, 5)
    gait('walk', 2.0, 0.66, 0.58, 0.17, 8, 0.030, 0.050, 12, ((0.22, -0.66, 0.44), (0.36, -0.72, -0.30)), back=0.05, kick=46, toeoff=38, reach=0.52, strike=-14, width=-0.03, roll=9, over=0.04, fist=0.8, leg=P.sk.leg, make=c)
    gait('run', 4.2, 0.46, 0.34, 0.36, 20, 0.050, 0.110, 14, ((0.30, -0.20, 0.52), (0.50, -0.30, -0.48)), back=0.12, kick=84, toeoff=52, reach=0.44, strike=-6, width=-0.02, roll=9, over=0.06, fist=0.9, head=-6, leg=P.sk.leg, make=c)
    # one eye shut, the tongue out, the off hand under the barrel; then it kicks him half round
    A = pose(hips=(0, -0.110, -0.04), hipsR=(0, -58, 0), spine=(-4, -14, -4), head=(6, 66, -10), lf=foot(0.04, 0, 0.30, yaw=-6), rf=foot(-0.12, 0, -0.26, 0, -74), rh=L(p=(0.16, 0.10, 0.94), pole=(-1, -0.7, 0), aim=(0.0, 0.02, 1), grip=1), lh=L(p=(0.02, -0.12, 0.62), pole=(0.8, -1, 0), wrist=(0, 0, 0), grip=0.6))
    B = merge(A, L(hips=(0, -0.140, -0.14), hipsR=(-10, -74, 0), spine=(-22, -20, 6), head=(-10, 70, 8), rh=L(p=(-0.14, 0.58, 0.66), pole=(-1, -0.6, 0), aim=(-0.10, 0.86, 0.44)), lh=L(p=(0.52, 0.20, 0.36), pole=(1, -0.6, 0), grip=0.1, splay=0.9), lf=foot(0.05, 0.10, 0.36, -18)))
    c('pistol', [(0, R), (0.20, merge(R, L(rh=L(p=(-0.34, 0.14, 0.44), aim=(-0.05, 0.90, 0.40)), spine=(4, 0, 0)))), (0.42, add(A, spine=(-5, 0, 0))), (0.60, A), (0.98, add(A, hips=(0, -0.008, -0.01))), (1.03, B), (1.16, add(B, spine=(3, 0, 0))), (1.44, merge(R, L(spine=(4, 10, 0), rh=L(p=(-0.30, 0.10, 0.52), aim=(0, 0.8, 0.6))))), (1.80, R)], marks=dict(wind=1.0, hit=1.10), lag=FAST)
    # a bomb off the belt, kissed, and over the top
    G = pose(hips=(0, -0.150, -0.02), hipsR=(8, -20, 0), spine=(18, -20, 0), head=(10, 0, 0), lf=foot(0.10, 0, 0.24, yaw=8), rf=foot(-0.14, 0, -0.18, 6, -40), rh=L(p=(0.08, -0.46, 0.40), pole=(-1, -0.4, -0.2), grip=0.6), lh=L(p=(0.40, -0.40, 0.40), pole=(1, -0.4, -0.4), grip=0.3))
    K = merge(G, L(spine=(-4, -4, 0), head=(4, 4, 0), hips=(0, -0.10, 0), rh=L(p=(0.10, 0.26, 0.36), pole=(-1, -0.6, 0), grip=0.75))); W = pose(hips=(0, -0.110, -0.16), hipsR=(-10, -46, 0), spine=(-22, -34, -8), head=(4, 56, 0), lf=foot(0.06, 0.18, 0.36, -10), rf=foot(-0.10, 0, -0.26, 6, -60), rh=L(p=(-0.56, 0.46, -0.44), pole=(-1, 0.2, -0.4), grip=0.8), lh=L(p=(0.30, 0.30, 0.76), pole=(1, -0.6, 0), grip=0.05, splay=0.8))
    T = pose(hips=(0, -0.150, 0.20), hipsR=(18, 30, 0), spine=(30, 24, 6), head=(-14, -24, 0), lf=foot(0.04, 0, 0.46, 0, 4), rf=foot(-0.08, 0.02, -0.40, 40, -20, toe=30), rh=L(p=(0.10, 0.06, 0.94), pole=(-1, -0.4, 0), grip=0.05, splay=0.9), lh=L(p=(0.50, -0.30, -0.44), pole=(0.8, 0, -1), grip=0.4))
    c('bomb', [(0, R), (0.18, G), (0.36, K), (0.56, W), (0.67, add(W, spine=(-5, -5, 0))), (0.73, T), (0.86, merge(T, L(spine=(38, 34, 6), rh=L(p=(0.34, -0.50, 0.60))))), (1.10, merge(R, L(hips=(0, -0.05, 0), spine=(-6, 0, 0), head=(-12, 10, 0), lh=L(p=(0.40, 0.66, 0.24)), rh=L(p=(-0.40, 0.66, 0.24), aim=None, grip=0.9)))), (1.65, R)], marks=dict(wind=0.70, hit=0.85), lag=FAST)
    struck(P, R); return P


# ---- the gull corsair: a duellist's manners and a docker's shoulders
def corsair():
    P = Person('corsair'); c = P.clip
    S = pose(hips=(0.040, -0.014, 0), hipsR=(-4, 12, 5), spine=(-6, -6, -6), head=(-8, -8, 5), lf=foot(0.03, 0, 0.0, yaw=16), rf=foot(-0.08, 0, 0.12, yaw=-26), lh=L(pole=(1, 0.1, -0.55), wrist=(34, 0, -20), grip=0.45), rh=L(p=(-0.34, -0.80, 0.18), pole=(-0.9, 0, -1), aim=(-0.14, -0.64, 0.76), grip=1))
    S = P.hands(S, lh=(0.150, P.sk.b['pelvis_y'] + 0.020, 0.030)); stand(P, S, 4.2, 26)
    R = pose(hips=(0, -0.110, -0.02), hipsR=(2, 30, 0), spine=(4, 10, 0), head=(2, -20, 4), rf=foot(-0.04, 0, 0.32, yaw=-4), lf=foot(0.14, 0, -0.26, 8, 46, toe=8), rh=L(p=(-0.14, -0.24, 0.70), pole=(-1, -0.8, -0.2), aim=(0.12, 0.46, 0.88), grip=1), lh=L(p=(0.34, -0.40, -0.36), pole=(1, 0, -0.8), wrist=(20, 0, 0), grip=0.5))
    bob(c, R, 1.30, 0.014, -0.026, 2)
    gait('walk', 1.8, 0.98, 0.61, 0.12, -1, 0.014, 0.040, 8, ((0.20, -0.82, 0.30), (0.28, -0.86, -0.20)), back=0.05, kick=36, toeoff=36, reach=0.45, strike=-18, width=0.03, roll=6, over=0.03, fist=1.0, head=-4, leg=P.sk.leg, make=c)
    gait('run', 4.0, 0.62, 0.36, 0.32, 16, 0.036, 0.095, 12, ((0.26, -0.36, 0.46), (0.48, -0.40, -0.46)), back=0.11, kick=68, toeoff=48, reach=0.40, strike=-8, width=0.02, roll=7, over=0.06, fist=1.0, head=-3, leg=P.sk.leg, make=c)
    c('slash', [(0, R), (0.24, merge(S1W, L(spine=(2, -30, 0)))), (0.42, S1W), (0.51, add(S1W, spine=(-3, -8, -2))), (0.555, S1M), (0.60, S1H), (0.74, S1F), (0.90, add(S1F, spine=(4, 6, 0))), (1.30, R)], marks=dict(wind=0.55, hit=0.75), lag=FAST)
    # the guard breaker: up on his toes with both hands on it, a breath held there, and all of it down
    U = pose(hips=(0, 0.02, -0.06), hipsR=(-10, -14, 0), spine=(-24, -10, 0), head=(10, 8, 0), lf=foot(0.06, 0.05, 0.26, -10, 6), rf=foot(-0.10, 0, -0.26, 26, -30, toe=24), rh=L(p=(-0.06, 0.92, -0.06), pole=(-1, 0, 0.1), aim=(0.06, 0.40, -0.92), grip=1), lh=L(p=(0.20, 0.88, 0.02), pole=(1, 0, 0.1), grip=0.9), two=1)
    M = merge(U, L(hips=(0, -0.10, 0.14), hipsR=(12, 0, 0), spine=(14, 0, 0), head=(-2, 0, 0), lf=foot(0.04, 0.02, 0.50, -4, 4), rh=L(p=(0.0, 0.34, 0.90), pole=(-1, -0.4, 0), aim=(0, 0.70, 0.72)), lh=L(p=(0.10, 0.30, 0.86), pole=(1, -0.4, 0))))
    D = merge(M, L(hips=(0, -0.34, 0.20), hipsR=(30, 8, 0), spine=(38, 6, 0), head=(-18, 0, 0), lf=foot(0.04, 0, 0.52, 0, 6), rf=foot(-0.10, 0, -0.44, 40, -24, toe=34), rh=L(p=(0.06, -0.58, 0.72), aim=(0, -0.34, 0.94)), lh=L(p=(0.14, -0.54, 0.66))))
    c('overhead', [(0, R), (0.30, merge(U, L(hips=(0, -0.12, -0.04), spine=(-6, -20, 0), rh=L(p=(-0.40, 0.30, 0.10), aim=(-0.10, 0.90, -0.30))))), (0.62, U), (0.94, add(U, hips=(0, 0.02, -0.03), spine=(-4, 0, 0))), (1.03, M), (1.08, D), (1.20, add(D, hips=(0, -0.02, 0), spine=(3, 0, 0))), (1.56, add(D, hips=(0, 0.03, -0.02), spine=(-5, 0, 0))), (2.10, R)], marks=dict(wind=1.0, hit=1.20), lag=FAST)
    # the feathers come at you first
    C = pose(hips=(0, -0.24, -0.20), hipsR=(12, -30, 0), spine=(20, -20, 6), head=(-10, 34, 0), lf=foot(0.08, 0, 0.32, 0, 0), rf=foot(-0.12, 0, -0.34, 20, -40, toe=20), lh=L(p=(0.14, -0.30, 0.52), pole=(1, -0.6, 0.2), wrist=(0, 0, 0), grip=1), rh=L(p=(-0.40, -0.40, -0.50), pole=(-1, 0.2, -0.6), aim=(-0.10, 0.10, -0.95), grip=1))
    F = merge(C, L(hips=(0, -0.20, 0.24), hipsR=(26, -58, 0), spine=(18, -22, 14), head=(-10, 66, -8), lf=foot(0.02, 0.10, 0.58, -10, -20), rf=foot(-0.06, 0.06, -0.62, 58, -30, toe=40), lh=L(p=(-0.04, -0.22, 0.44))))
    F2 = merge(F, L(lf=foot(0.0, 0.0, 0.10, 20, -20, toe=20), rf=foot(-0.06, 0.16, 0.36, -4, -20)))
    c('shoulder', [(0, R), (0.36, add(C, hips=(0, 0.05, 0.04))), (0.60, C), (0.68, add(C, hips=(0, -0.03, -0.03))), (0.78, F), (0.93, F2), (1.10, F), (1.22, merge(F, L(hips=(0, -0.28, 0.10), hipsR=(10, -30, 0), spine=(2, -14, 6), lf=foot(0.06, 0, 0.56, -10), rf=foot(-0.10, 0, -0.30, 24, -36, toe=24)))), (2.0, R)], marks=dict(wind=0.70, hit=1.20), lag=FAST, lock=False)
    struck(P, R); return P


# ---- the marine: drill. The same three moves as the man beside him, on the same foot
def marine():
    P = Person('marine'); c = P.clip
    PLANT = L(p=(-0.44, -0.42, 0.40), pole=(-1, -0.4, -0.5), aim=(-0.03, 0.998, 0.04), up=(0.2, 0, -1), grip=1)
    S = pose(hips=(0, -0.010, 0), hipsR=(0, 0, 0), spine=(-3, 0, 0), head=(4, 0, 0), lf=foot(0.05, 0, 0.02, yaw=16), rf=foot(-0.05, 0, 0.0, yaw=-16), lh=L(p=(0.30, -0.86, 0.08), pole=(1, 0, -0.9), wrist=(4, 0, 6), grip=0.8), rh=PLANT); stand(P, S, 5.2, 34)
    R = pose(hips=(0, -0.150, -0.01), hipsR=(6, -36, 0), spine=(8, -10, 0), head=(0, 34, 0), lf=foot(0.10, 0, 0.30, yaw=2), rf=foot(-0.16, 0, -0.26, 6, -52, toe=6), rh=L(p=(-0.34, -0.36, 0.10), pole=(-1, 0.1, -0.7), aim=(0.20, 0.10, 0.97), grip=1), lh=L(p=(0.16, -0.24, 0.62), pole=(1, -0.8, 0), grip=0.9), two=1, twoAt=0.55)
    bob(c, R, 1.6, 0.008, -0.022, 1.5)
    port = L(p=(-0.36, -0.52, 0.30), pole=(-1, -0.2, -0.6), aim=(-0.06, 0.96, 0.26), grip=1); low = L(p=(-0.34, -0.60, 0.10), pole=(-0.9, 0.1, -0.8), aim=(0.10, 0.26, 0.96), grip=1)
    held = lambda h: (lambda n, keys, *a, **k: c(n, [(t, merge(q, L(rh=h))) for t, q in keys], *a, **k))
    gait('walk', 1.6, 0.96, 0.62, 0.13, 2, 0.014, 0.040, 6, ((0.20, -0.80, 0.34), (0.28, -0.86, -0.20)), back=0.05, kick=34, toeoff=32, reach=0.45, strike=-18, width=0.0, roll=4, over=0.03, fist=0.9, leg=P.sk.leg, make=held(port))
    gait('run', 3.8, 0.60, 0.38, 0.28, 14, 0.034, 0.090, 9, ((0.24, -0.40, 0.46), (0.42, -0.46, -0.36)), back=0.10, kick=62, toeoff=46, reach=0.40, strike=-8, width=0.0, roll=5, over=0.06, fist=0.95, head=-3, leg=P.sk.leg, make=held(low))
    W = merge(R, L(hips=(0, -0.18, -0.16), hipsR=(2, -58, 0), spine=(-2, -24, 0), head=(2, 74, 0), rh=L(p=(-0.44, -0.20, -0.30), aim=(0.10, 0.06, 1)), lh=L(p=(0.10, -0.10, 0.60)))); T = pose(hips=(0, -0.24, 0.22), hipsR=(16, 14, 0), spine=(20, 20, 0), head=(-8, -20, 0), lf=foot(0.04, 0, 0.56, 0, 4), rf=foot(-0.10, 0, -0.44, 34, -30, toe=30), rh=L(p=(0.0, -0.06, 0.94), pole=(-1, -0.8, 0), aim=(0.03, 0.0, 1), grip=1), lh=L(p=(0.40, -0.50, -0.10), pole=(1, 0, -0.8), grip=0.6), two=0)
    c('thrust', [(0, R), (0.34, add(W, hips=(0, 0.03, 0.05), spine=(0, 8, 0))), (0.60, W), (0.77, add(W, hips=(0, -0.03, -0.03))), (0.835, merge(T, L(rh=L(p=(-0.12, -0.10, 0.60)), hips=(0, -0.22, 0.08)))), (0.875, T), (1.06, add(T, hips=(0, -0.01, 0.01))), (1.30, merge(R, L(hips=(0, -0.17, 0.06)))), (1.75, R)], marks=dict(wind=0.80, hit=1.05), lag=dict(head=0.01, arm=0.0, fore=0.0, hand=0.0))
    # the shaft across his chest, both hands, all his iron behind it
    Q = merge(R, L(hips=(0, -0.20, -0.14), hipsR=(6, -20, 0), spine=(10, -12, 0), head=(0, 24, 0), rh=L(p=(-0.30, -0.10, 0.34), pole=(-1, -0.4, -0.3), aim=(0.96, 0.24, 0.10)), lh=L(p=(0.30, 0.0, 0.34), pole=(1, -0.4, -0.3)))); H = merge(Q, L(hips=(0, -0.18, 0.22), hipsR=(20, 0, 0), spine=(14, 0, 0), head=(4, 0, 0), lf=foot(0.08, 0, 0.52, 0, 6), rf=foot(-0.12, 0, -0.38, 32, -30, toe=28), rh=L(p=(-0.24, 0.10, 0.88), pole=(-1, -0.4, 0), aim=(0.98, 0.16, 0.06)), lh=L(p=(0.24, 0.16, 0.88), pole=(1, -0.4, 0))))
    c('bash', [(0, R), (0.30, add(Q, hips=(0, 0.03, 0.05))), (0.50, Q), (0.57, add(Q, hips=(0, -0.02, -0.03))), (0.64, H), (0.80, add(H, spine=(4, 0, 0))), (1.0, add(H, hips=(0, 0.0, -0.10), spine=(-6, 0, 0))), (1.40, R)], marks=dict(wind=0.60, hit=0.80), lag=FAST)
    struck(P, R); return P


# ---- the sentinel: he hangs in the water, and the water does what he wants
def sentinel():
    P = Person('sentinel'); c = P.clip; AIR = 0.16
    f = lambda x, z, y=0.0, p=40, yaw=0: foot(x, AIR + y - 0.10, z, p, yaw, toe=-6)
    S = pose(off=(0, AIR, 0), hipsR=(4, 6, 0), spine=(-4, -4, 0), head=(8, -2, 0), lf=f(0.02, 0.06, 0.03, 34, 10), rf=f(-0.02, -0.14, 0.08, 56, -10), lh=L(p=(0.36, -0.72, 0.22), pole=(1, 0, -0.8), wrist=(10, 0, 10), grip=0.3, splay=0.4), rh=L(p=(-0.40, -0.40, 0.36), pole=(-1, -0.4, -0.5), aim=(-0.08, 0.96, 0.22), up=(0.2, 0, -1), grip=1))
    def hang(p, a, y=0.030, k=1.0):                     # long slow scissors of the fins
        q = math.sin(a - 0.7); return merge(p, L(off=(0.010 * math.sin(a), AIR + p['off'][1] - AIR + y * math.sin(a), p['off'][2]), spine=(p['spine'][0] + 2.5 * math.cos(a), p['spine'][1], p['spine'][2] + 2 * math.sin(a)), lf=f(0.02, 0.0 + 0.13 * k * q, 0.05, 42 - 18 * q, 8), rf=f(-0.02, 0.0 - 0.13 * k * q, 0.05, 42 + 18 * q, -8)))
    lp = lambda p, n=4, **k: [hang(p, i / n * 2 * math.pi, **k) for i in range(n)]
    c('idle', [(i * 0.95, q) for i, q in enumerate(lp(S))], 3.8, True, lag=dict(head=0.2, arm=0.16, fore=0.24, hand=0.3)); lk = lambda y: merge(S, L(head=(6, y, 2), spine=(-4, y * 0.4, 0)))
    c('idle_look', [(0, hang(S, 0)), (0.9, hang(lk(-34), 1.4)), (2.1, hang(lk(-38), 3.1)), (3.1, hang(lk(0), 4.7)), (3.9, hang(lk(34), 6.0)), (5.1, hang(lk(36), 7.8)), (6.1, hang(S, 2 * math.pi))], lag=dict(head=0.1, arm=0.14, fore=0.2, hand=0.3))
    G = merge(S, L(hipsR=(34, 0, 0), spine=(10, 0, 0), head=(-24, 0, 0), lh=L(p=(0.34, -0.66, -0.30), pole=(0.8, 0, -1)), rh=L(p=(-0.34, -0.60, 0.18), pole=(-0.9, 0.1, -0.8), aim=(0.06, 0.16, 0.98), up=(0, 1, 0))))
    c('walk', [(i * 0.35, q) for i, q in enumerate(lp(G, y=0.020, k=1.3))], 1.4, True, speed=1.8, lag=dict(head=0.10, arm=0.10, fore=0.16, hand=0.2), tags=dict(gait=True))
    Z = merge(G, L(hipsR=(62, 0, 0), spine=(14, 0, 0), head=(-52, 0, 0), lh=L(p=(0.28, -0.72, -0.44), pole=(0.8, 0, -1)), rh=L(p=(-0.26, -0.50, 0.40), aim=(0.06, 0.30, 0.95))))
    c('run', [(i * 0.17, q) for i, q in enumerate(lp(Z, y=0.024, k=1.5))], 0.68, True, speed=3.6, lag=dict(head=0.05, arm=0.06, fore=0.10, hand=0.14), tags=dict(gait=True))
    R = merge(S, L(hipsR=(10, -34, 0), spine=(4, -10, 0), head=(0, 38, 0), rh=L(p=(-0.38, -0.24, 0.10), pole=(-1, 0.1, -0.7), aim=(0.20, 0.06, 0.97), up=(0, 1, 0)), lh=L(p=(0.20, -0.08, 0.72), pole=(1, -0.8, 0), wrist=(-20, 0, 0), grip=0.15, splay=0.7)))
    c('ready', [(i * 0.45, q) for i, q in enumerate(lp(R, y=0.026, k=0.9))], 1.8, True, lag=dict(head=0.10, arm=0.10, fore=0.16, hand=0.2))
    legs = lambda lx, ly, lz, rx_, ry_, rz_, p=50: L(lf=f(lx, lz, ly, p, 6), rf=f(rx_, rz_, ry_, p + 14, -8))
    W = merge(merge(R, legs(0.02, 0.10, 0.18, -0.04, 0.02, -0.26)), L(off=(0, AIR + 0.05, -0.14), hipsR=(-4, -60, 0), spine=(-6, -26, 0), head=(4, 78, 0), rh=L(p=(-0.44, -0.04, -0.34), aim=(0.10, 0.04, 1)), lh=L(p=(0.16, 0.04, 0.84))))
    T = merge(merge(R, legs(0.0, 0.02, -0.30, -0.02, 0.10, -0.48, 74)), L(off=(0, AIR, 0.26), hipsR=(40, 18, 0), spine=(16, 22, 0), head=(-34, -26, 0), rh=L(p=(0.02, 0.02, 0.96), pole=(-1, -0.7, 0), aim=(0.02, 0.0, 1)), lh=L(p=(0.52, -0.36, -0.44), pole=(0.7, 0, -1), grip=0.4)))
    c('thrust', [(0, R), (0.36, add(W, off=(0, -0.02, 0.05), spine=(0, 8, 0))), (0.60, W), (0.77, add(W, off=(0, 0.01, -0.04))), (0.835, merge(T, L(rh=L(p=(-0.12, -0.06, 0.60)), off=(0, AIR, 0.10)))), (0.875, T), (1.08, add(T, off=(0, 0, 0.02))), (1.75, R)], marks=dict(wind=0.80, hit=1.05), lag=dict(head=0.01, arm=0.0, fore=0.0, hand=0.0))
    # once round, the spear at arm's length, the cloak a moment behind it
    C = merge(R, L(off=(0, AIR - 0.02, 0), hipsR=(6, -40, 0), spine=(4, -40, 0), head=(0, 60, 0), rh=L(p=(0.34, -0.10, 0.60), pole=(-1, -0.6, 0), aim=(0.96, 0.02, 0.10), up=(0, 1, 0)), lh=L(p=(0.60, 0.05, 0.40), pole=(1, -0.4, -0.3), grip=0.5))); O = merge(merge(R, legs(0.06, 0.04, 0.16, -0.06, 0.04, -0.20, 60)), L(hipsR=(0, 0, 0), spine=(4, 30, 0), head=(0, 10, 0), rh=L(p=(-0.86, 0.02, 0.10), pole=(-0.4, -0.8, -0.4), aim=(-0.97, 0.02, -0.10), up=(0, 1, 0)), lh=L(p=(0.84, 0.10, 0.10), pole=(0.4, -0.8, -0.4), grip=0.1, splay=0.7)))
    turn = lambda a, y=0.0: merge(O, L(body=(0, a, 0), off=(0, AIR + 0.05 + y, 0)))
    c('spin', [(0, R), (0.40, C), (0.72, add(C, spine=(0, -10, 0), off=(0, -0.02, 0))), (0.86, add(C, spine=(0, -14, 0), off=(0, -0.03, 0))), (0.95, turn(50)), (1.06, turn(140, 0.03)), (1.17, turn(230, 0.03)), (1.28, turn(310)), (1.42, turn(360)), (1.60, merge(R, L(body=(0, 366, 0), spine=(6, 14, 0)))), (2.2, merge(R, L(body=(0, 360, 0))))], marks=dict(wind=0.90, hit=1.40), lag=dict(head=0.02, arm=0.01, fore=0.02, hand=0.02))
    # the javelin: back over the shoulder, the free hand along the line of it, and all of him goes after it
    J = merge(W, L(off=(0, AIR + 0.12, -0.12), hipsR=(-14, -50, 0), spine=(-20, -30, -4), head=(12, 74, 0), rh=L(p=(-0.42, 0.50, -0.30), pole=(-1, -0.1, 0.1), aim=(0.06, 0.02, 1)), lh=L(p=(0.10, 0.20, 0.94), pole=(1, -0.6, 0), grip=0.05, splay=0.9)))
    N = merge(T, L(off=(0, AIR + 0.04, 0.22), hipsR=(34, 26, 0), spine=(26, 26, 6), head=(-34, -34, 0), rh=L(p=(0.10, 0.26, 0.90), pole=(-1, -0.4, 0), aim=(0.0, -0.10, 1), grip=0.15)))
    c('spear', [(0, R), (0.40, add(J, off=(0, -0.03, 0.04), spine=(6, 8, 0))), (0.66, J), (0.91, add(J, off=(0, 0.02, -0.04), spine=(-4, -4, 0))), (0.965, N), (1.08, merge(N, L(rh=L(p=(0.36, -0.36, 0.74)), spine=(34, 34, 6)))), (1.40, merge(R, L(off=(0, AIR, 0.06)))), (1.85, R)], marks=dict(wind=0.95, hit=1.05), lag=dict(head=0.02, arm=0.0, fore=0.01, hand=0.02))
    back = lambda k, y, z: merge(R, L(off=(0, AIR + 0.05 * k, -0.18 * k), hipsR=(-18 * k, y, 0), spine=(-26 * k, y, z), head=(-22 * k, -y, z), rh=L(p=(-0.70, 0.0, 0.40), aim=(-0.4, 0.8, 0.4)), lh=L(p=(0.72, 0.20, 0.40), grip=0.05, splay=1), lf=f(0.0, 0.26 * k, 0.10, 20), rf=f(0, 0.14 * k, 0.12, 34)))
    c('hurt_a', [(0, R), (0.05, back(1, 14, 8)), (0.20, back(0.5, 8, 4)), (0.50, R)], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07)); c('hurt_b', [(0, R), (0.05, back(0.6, -44, -16)), (0.22, back(0.4, -26, -8)), (0.54, R)], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07))
    D_ = merge(S, L(hipsR=(18, 0, 0), spine=(26, 0, 0), head=(30, 0, 0), rh=L(p=(-0.24, -0.80, 0.24), aim=(-0.2, -0.6, 0.76)), lh=L(p=(0.24, -0.88, 0.20), grip=0.2)))
    c('stagger', [(i * 0.32, q) for i, q in enumerate(lp(D_, y=0.04))], 1.28, True, lag=dict(head=0.12, arm=0.12, fore=0.18, hand=0.24))
    lie = lambda b, y, z: merge(back(1, 0, 6), L(body=(b, 8, 10), off=(0, y, z), hipsR=(-10, 0, 0), spine=(-14, 0, 6), head=(-30, 0, 10), lh=L(p=(0.80, 0.36, 0.20)), rh=L(p=(-0.80, 0.30, 0.24), aim=None, grip=0.2), lf=f(0.08, 0.14, 0.30, 40), rf=f(-0.06, 0.06, 0.18, 60)))
    c('dead', [(0, R), (0.05, back(1.2, 0, 8)), (0.24, lie(-34, 0.10, -0.24)), (0.55, lie(-62, -0.14, -0.40)), (1.0, lie(-78, -0.42, -0.52))], lag=dict(head=0.04, arm=0.04, fore=0.07, hand=0.1))
    return P


# ---- the golem: half a ton of reef. It starts slowly, and then it does not stop
def golem():
    P = Person('golem'); c = P.clip
    arm = lambda s, x, y, z, g=0.85, pole=None: L(p=(s * x, y, z), pole=pole or (s * 1, 0.1, -0.7), wrist=(0, 0, 0), aim=None, grip=g)
    S = pose(hips=(0, -0.050, 0), hipsR=(4, 0, 0), spine=(8, 0, 0), head=(-2, 0, 0), lf=foot(0.06, 0, 0.05, yaw=14), rf=foot(-0.06, 0, -0.03, yaw=-14), lh=arm(1, 0.44, -0.80, 0.20), rh=arm(-1, 0.44, -0.80, 0.20)); stand(P, S, 5.6, 22)
    R = add(merge(S, L(lh=arm(1, 0.56, -0.62, 0.42), rh=arm(-1, 0.56, -0.62, 0.42), lf=foot(0.10, 0, 0.12, yaw=14), rf=foot(-0.10, 0, -0.10, yaw=-18))), hips=(0, -0.09, 0), spine=(10, 0, 0), head=(-10, 0, 0)); bob(c, R, 2.4, 0.035, -0.030, 3, head=0.1, arm=0.14, fore=0.2, hand=0.24)
    gait('walk', 1.1, 1.50, 0.68, 0.10, 10, 0.020, 0.090, 12, ((0.46, -0.70, 0.40), (0.54, -0.78, -0.16)), back=0.03, kick=22, toeoff=18, reach=0.42, strike=-6, width=0.10, roll=11, over=0.06, fist=0.9, head=-6, leg=P.sk.leg, make=c)
    gait('run', 2.0, 1.00, 0.60, 0.16, 18, 0.034, 0.110, 15, ((0.50, -0.50, 0.56), (0.60, -0.66, -0.24)), back=0.05, kick=34, toeoff=26, reach=0.42, strike=-4, width=0.10, roll=12, over=0.07, fist=1.0, head=-10, leg=P.sk.leg, make=c)
    # both fists up past the coral, a lean back, and the floor
    U = merge(R, L(hips=(0, -0.02, -0.10), hipsR=(-8, 0, 0), spine=(-26, 0, 0), head=(8, 0, 0), lh=arm(1, 0.30, 0.84, 0.16, 1, (1, 0, 0.2)), rh=arm(-1, 0.30, 0.84, 0.16, 1, (-1, 0, 0.2)))); M = merge(U, L(hips=(0, -0.12, 0.06), spine=(16, 0, 0), lh=arm(1, 0.20, 0.36, 0.88, 1, (1, -0.4, 0)), rh=arm(-1, 0.20, 0.36, 0.88, 1, (-1, -0.4, 0))))
    D = merge(U, L(hips=(0, -0.40, 0.06), hipsR=(34, 0, 0), spine=(44, 0, 0), head=(-34, 0, 0), lf=foot(0.16, 0, 0.20, 0, 20), rf=foot(-0.16, 0, -0.16, 10, -24, toe=10), lh=arm(1, 0.16, -0.66, 0.64, 1, (1, 0, -0.2)), rh=arm(-1, 0.16, -0.66, 0.64, 1, (-1, 0, -0.2))))
    c('slam', [(0, R), (0.30, add(R, hips=(0, -0.10, 0), spine=(14, 0, 0))), (0.80, U), (1.10, add(U, hips=(0, 0.02, -0.03), spine=(-5, 0, 0))), (1.18, M), (1.235, D), (1.36, add(D, hips=(0, 0.03, 0), spine=(-3, 0, 0))), (1.50, add(D, hips=(0, -0.02, 0), spine=(2, 0, 0))), (2.20, add(D, hips=(0, 0.02, 0), spine=(-4, 0, 0))), (2.85, add(R, spine=(8, 0, 0))), (3.40, R)], marks=dict(wind=1.20, hit=2.20), lag=dict(head=0.02, arm=0.01, fore=0.02, hand=0.03))
    # one arm, all the way across, and the rest of it has to follow
    W = merge(R, L(hips=(-0.06, -0.16, -0.06), hipsR=(6, -40, 0), spine=(4, -48, -8), head=(0, 54, 0), rh=arm(-1, 0.86, 0.04, -0.36, 1, (-0.4, -0.6, -0.8)), lh=arm(1, 0.30, -0.40, 0.70, 1, (1, -0.5, 0)))); X = merge(R, L(hips=(0, -0.18, 0.08), hipsR=(12, 0, 0), spine=(14, 0, 0), head=(-4, 0, 0), rh=arm(-1, 0.34, -0.10, 0.92, 1, (-1, -0.4, 0)), lh=arm(1, 0.64, -0.40, 0.10, 1)))
    Y = merge(R, L(hips=(0.08, -0.20, 0.10), hipsR=(12, 40, 0), spine=(16, 48, 8), head=(-4, -44, 0), rh=arm(1, 0.52, -0.16, 0.74, 1, (-1, -0.8, 0.2)), lh=arm(1, 0.70, -0.40, -0.40, 1, (0.6, 0, -1)), rf=foot(-0.10, 0, -0.14, 24, -4, toe=20)))
    c('sweep', [(0, R), (0.50, add(W, spine=(4, 14, 0), hips=(0.03, 0.02, 0))), (0.76, W), (0.95, add(W, spine=(-2, -8, -2))), (1.04, X), (1.14, Y), (1.32, add(Y, spine=(2, 10, 2))), (1.65, add(Y, spine=(4, 6, 2), hips=(0, -0.02, 0))), (2.30, R)], marks=dict(wind=1.0, hit=1.30), lag=dict(head=0.02, arm=0.01, fore=0.03, hand=0.04))
    h = lambda y, z, k: add(merge(R, L(lh=arm(1, 0.72, -0.30, 0.50), rh=arm(-1, 0.72, -0.30, 0.50))), hipsR=(-6 * k, y, 0), spine=(-20 * k, y, z), head=(-8 * k, -y, z), hips=(0, -0.02, -0.08 * k))
    c('hurt_a', [(0, R), (0.07, h(8, 6, 1)), (0.24, h(4, 2, 0.4)), (0.56, R)], lag=dict(head=0.03, arm=0.05, fore=0.08, hand=0.1)); c('hurt_b', [(0, R), (0.07, h(-22, -9, 0.7)), (0.26, h(-12, -4, 0.3)), (0.60, R)], lag=dict(head=0.03, arm=0.05, fore=0.08, hand=0.1))
    G = add(merge(R, L(lh=arm(1, 0.34, -0.82, 0.36, 0.4), rh=arm(-1, 0.34, -0.82, 0.36, 0.4))), spine=(18, 0, 0), head=(16, 0, 0)); c('stagger', [(0, add(G, hips=(0.06, -0.04, 0), spine=(0, 6, 8))), (0.35, add(G, spine=(-4, 0, 0))), (0.70, add(G, hips=(-0.06, -0.04, 0), spine=(0, -6, -8))), (1.05, add(G, spine=(-4, 0, 0)))], 1.4, True, lag=dict(head=0.1, arm=0.12, fore=0.16, hand=0.2))
    # what held it together goes out: its knees first, then the rest, straight down
    K = merge(R, L(hips=(0, -0.44, -0.10), hipsR=(10, 0, 0), spine=(34, 0, 4), head=(26, 0, 8), lh=arm(1, 0.50, -0.74, 0.34, 0.3), rh=arm(-1, 0.50, -0.74, 0.34, 0.3), lf=foot(0.14, 0, 0.16, 0, 24), rf=foot(-0.14, 0, -0.10, 16, -28, toe=14))); E = add(K, hips=(0, -0.20, -0.04), spine=(22, 0, 4), head=(8, 0, 6))
    c('dead', [(0, R), (0.06, h(6, 6, 1.1)), (0.22, add(R, hips=(0, -0.10, 0), spine=(-6, 0, 4))), (0.42, K), (0.50, add(K, hips=(0, 0.02, 0))), (0.68, E), (1.0, add(E, spine=(3, 0, 1)))], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07))
    return P


PEOPLE.update(gunner=gunner, corsair=corsair, marine=marine, sentinel=sentinel, golem=golem)
del S2F, S2H, S2M, S2W
