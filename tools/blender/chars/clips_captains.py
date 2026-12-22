"""clips_captains.py: how Captain Scuttle and Dread Admiral Maw stand, stalk, strike and fall (V3, lane hero).

In pose.py's words, and by clips_pirates.py's rules: an attack is named by its id in src/sim/combat/defs.ts, its marks
are the end of the wind-up and the end of the strike. Scuttle is beaten, not killed: `beaten` puts him on the deck with
his back to the wood (src/render/chars/beaten.ts slides him there), `beaten_idle` keeps him, `beaten_talk` lets him talk.
"""
import math

from clips_cast import PEOPLE, Person
from clips_hero import (A1W, A1H, A1M, A2W, A2M, A2H, AIML, AIMP, CSH, CSW, S1F, S1H, S1M, S1W, S2F, S2H, S2M, S2W, SKH, SKW, T1H, T1W, T3H, T3W,
                        L, breathe, foot, gait, kick)
from clips_pirates import FAST, stand, struck
from pose import merge, pose

SLOW = dict(torso=0.016, arm=0.022, fore=0.032, hand=0.040)


def holding(c, hold):
    """a gait whose right hand keeps to one place"""
    return lambda name, keys, *a, **k: c(name, [(t, merge(p, L(rh=hold))) for t, p in keys], *a, **k)


# ---- Scuttle: chest out, toes out, everything he does is for the gallery
def scuttle():
    P = Person('captain'); c = P.clip
    S = pose(hips=(0.045, -0.016, 0.02), hipsR=(-6, 8, 5), spine=(-8, -4, -6), head=(4, -4, 5), lf=foot(0.05, 0, 0.0, yaw=24), rf=foot(-0.10, 0, 0.10, yaw=-32),
             lh=L(p=(0.40, -0.66, 0.24), pole=(1, -0.1, -0.7), wrist=(-10, 0, 20), grip=0.2), rh=L(p=(-0.36, -0.78, 0.24), pole=(-1, 0, -0.8), aim=(-0.14, -0.56, 0.80), grip=1))
    stand(P, S, 3.6, 28)
    R = pose(hips=(0, -0.110, -0.01), hipsR=(2, 26, 0), spine=(4, 10, 0), head=(2, -8, 0), rf=foot(-0.05, 0, 0.32, yaw=-10), lf=foot(0.14, 0, -0.24, 8, 44, toe=8),
             rh=L(p=(-0.18, -0.20, 0.68), pole=(-1, -0.7, -0.2), aim=(0.14, 0.52, 0.84), grip=1), lh=L(p=(0.60, 0.24, -0.02), pole=(1, -0.5, -0.5), wrist=(-30, 0, 30), grip=0.05))
    snap = lambda x, y, z, g: merge(R, L(hips=(x, -0.110 + y, -0.01 + z), lh=L(p=(0.60 + x, 0.24 - y, -0.02), grip=g), rh=L(p=(-0.18, -0.20 - y, 0.68 + z))))
    c('ready', [(0, R), (0.28, snap(0.0, -0.030, 0.02, 0.6)), (0.42, snap(0.005, -0.015, 0.02, 0.05)), (0.60, snap(0.012, 0.004, 0.03, 0.6)), (0.86, snap(0.0, -0.028, 0.0, 0.05))], 1.16, True, lag=dict(head=0.04, arm=0.06, fore=0.10, hand=0.14))
    gait('walk', 2.0, 0.92, 0.60, 0.13, -4, 0.022, 0.050, 12, ((0.30, -0.70, 0.40), (0.42, -0.74, -0.20)), back=0.05, kick=38, toeoff=36, reach=0.46, strike=-20, width=-0.05, roll=8, over=0.03, fist=0.9, leg=P.sk.leg, make=c)
    gait('run', 4.6, 0.58, 0.35, 0.32, 14, 0.040, 0.100, 14, ((0.24, -0.34, 0.50), (0.48, -0.40, -0.44)), back=0.10, kick=68, toeoff=48, reach=0.40, strike=-8, width=-0.02, roll=8, over=0.06, fist=0.95, head=-4, leg=P.sk.leg, make=c)
    claw = L(lh=L(p=(0.62, 0.10, -0.24), pole=(1, -0.4, -0.6), grip=0.1)); m1 = lambda p: merge(p, claw)
    # three cuts: out, back, and the last over his head from the toes
    OW = pose(hips=(-0.02, 0.02, -0.10), hipsR=(-10, -20, 0), spine=(-22, -24, -6), head=(4, 14, 0), lf=foot(0.05, 0.08, 0.26, -10, 6), rf=foot(-0.08, 0, -0.26, 18, -26, toe=16), rh=L(p=(-0.36, 0.82, -0.20), pole=(-1, 0, 0.2), aim=(-0.20, 0.36, -0.90), grip=1), lh=L(p=(0.34, 0.20, 0.74), pole=(1, -0.6, 0), grip=0.05))
    OM = merge(OW, L(hips=(0, -0.10, 0.10), hipsR=(8, 0, 0), spine=(10, 4, 0), head=(4, 0, 0), lf=foot(0.03, 0.02, 0.46, -6, 6), rh=L(p=(-0.10, 0.44, 0.84), pole=(-1, -0.4, 0), aim=(0.02, 0.76, 0.64)), lh=L(p=(0.50, -0.20, 0.10))))
    OH = merge(OM, L(hips=(0.02, -0.28, 0.16), hipsR=(22, 16, 0), spine=(34, 16, 4), head=(-4, -4, 0), lf=foot(0.04, 0, 0.48, 0, 8), rf=foot(-0.09, 0, -0.44, 36, -24, toe=30), rh=L(p=(0.20, -0.56, 0.66), pole=(-1, -0.7, 0.1), aim=(0.28, -0.56, 0.78)), lh=L(p=(0.56, -0.20, -0.50), pole=(0.7, 0, -1))))
    W1 = m1(merge(S1W, L(spine=(-6, -46, -4))))
    c('sabreFlurry', [(0, R), (0.26, m1(merge(S1W, L(spine=(0, -26, 0), rh=L(p=(-0.60, 0.20, 0.0)))))), (0.58, W1), (0.75, merge(W1, L(hips=(-0.03, -0.14, -0.13), spine=(-10, -50, -5)))), (0.785, m1(S1M)), (0.83, m1(S1H)), (0.90, m1(S1F)), (1.02, m1(S2W)), (1.055, m1(merge(S2W, L(spine=(6, 56, 0))))), (1.09, m1(S2M)), (1.135, m1(S2H)), (1.20, m1(S2F)),
                      (1.33, OW), (1.365, merge(OW, L(hips=(-0.02, 0.03, -0.11)))), (1.40, OM), (1.445, OH), (1.56, merge(OH, L(hips=(0.02, -0.31, 0.15), spine=(38, 18, 4)))), (1.86, merge(OH, L(spine=(32, 14, 4), hips=(0.02, -0.26, 0.12)))), (2.50, R)], marks=dict(wind=0.80, hit=1.70), lag=FAST)
    # a pistol from under the coat: a flourish, a long look down it, and the claw on his hip
    hip = L(lh=L(p=(0.34, -0.52, -0.08), pole=(1, 0, -0.6), grip=0.4)); AP = merge(AIMP, L(hipsR=(0, -44, 0), spine=(-6, -30, 0), head=(0, 26, 6), rh=L(p=(0.06, 0.16, 0.92)), two=0, **hip))
    draw = merge(R, L(hips=(0, -0.09, -0.04), hipsR=(4, -24, 0), spine=(10, -20, 0), head=(6, 12, 0), rh=L(p=(-0.14, -0.66, 0.24), pole=(-1, 0, -0.6), aim=(0.3, -0.8, 0.5)), **hip)); up = merge(AP, L(spine=(-12, -34, 0), rh=L(p=(-0.16, 0.56, 0.62), aim=(0.0, 0.9, 0.44))))
    puff = lambda p, k: merge(p, L(spine=(p['spine'][0] - 14 * k, p['spine'][1] - 8 * k, 0), hips=(0, -0.07, -0.07 * k), head=(-6 * k, 26, 6), rh=L(p=(0.06, 0.16 + 0.26 * k, 0.92 - 0.24 * k), aim=(0.02, 0.02 + 0.9 * k, 1))))
    c('pistolShot', [(0, R), (0.22, draw), (0.46, up), (0.68, AP), (0.99, merge(AP, L(rh=L(p=(0.06, 0.155, 0.90))))), (1.03, puff(AP, 1)), (1.12, puff(AP, 0.6)), (1.28, puff(AP, 0.15)), (1.46, merge(draw, L(spine=(4, -14, 0)))), (1.70, R)], marks=dict(wind=1.0, hit=1.10), lag=FAST)
    AL = merge(AIML, L(hips=(0, -0.16, -0.02), hipsR=(4, -34, 0), spine=(10, -20, 0), head=(4, 14, 4), lf=foot(0.08, 0, 0.32, 0, 6), rf=foot(-0.16, 0, -0.26, 4, -46), rh=L(p=(-0.12, -0.24, 0.52))))
    blast = lambda k: merge(kick(AL, 1.3 * k), L(hips=(0, -0.16 - 0.02 * k, -0.02 - 0.12 * k), rh=L(p=(-0.12, -0.24 + 0.14 * k, 0.52 - 0.24 * k))))
    c('grapeshot', [(0, R), (0.24, merge(draw, L(spine=(18, -16, 0), hips=(0, -0.18, 0)))), (0.52, merge(AL, L(spine=(-4, -24, 0), rh=L(p=(-0.12, 0.05, 0.50), aim=(0, 0.6, 0.8))))), (0.74, AL), (0.99, merge(AL, L(hips=(0, -0.18, 0.0)))), (1.03, blast(1)), (1.14, blast(0.8)), (1.34, blast(0.25)), (1.62, merge(draw, L(spine=(6, -14, 0)))), (2.0, R)], marks=dict(wind=1.0, hit=1.20), lag=FAST)
    # a keg out of nowhere, over his head in the claw's grip, and thrown with both arms and his belly
    KD = pose(hips=(0, -0.30, -0.06), hipsR=(26, 14, 0), spine=(34, 10, 0), head=(-14, 0, 0), lf=foot(0.12, 0, 0.12, 0, 22), rf=foot(-0.12, 0, -0.04, 0, -24), lh=L(p=(0.10, -0.80, 0.40), pole=(1, 0, -0.4), grip=0.2), rh=L(p=(-0.30, -0.70, 0.30), pole=(-1, 0, -0.6), aim=(-0.4, -0.3, 0.8), grip=1))
    KU = pose(hips=(0, 0.0, -0.08), hipsR=(-12, 0, 0), spine=(-26, 0, 0), head=(-2, 0, 0), lf=foot(0.08, 0.08, 0.28, -10, 10), rf=foot(-0.12, 0, -0.22, 12, -26, toe=12), lh=L(p=(0.06, 0.94, -0.10), pole=(1, 0, 0.2), grip=0.1), rh=L(p=(-0.62, 0.10, 0.34), pole=(-1, -0.4, -0.2), aim=(-0.6, 0.5, 0.5), grip=1))
    KT = merge(KU, L(hips=(0, -0.22, 0.16), hipsR=(20, -16, 0), spine=(30, -26, 0), head=(-10, 10, 0), lf=foot(0.05, 0, 0.46, 0, 6), rf=foot(-0.10, 0, -0.40, 34, -20, toe=28), lh=L(p=(0.0, 0.10, 0.96), pole=(1, -0.6, 0), grip=0.05, splay=1), rh=L(p=(-0.60, -0.30, -0.40), pole=(-0.8, 0, -1))))
    c('powderKeg', [(0, R), (0.24, KD), (0.48, merge(KU, L(hips=(0, -0.10, -0.04), spine=(-10, 0, 0), lh=L(p=(0.16, 0.70, 0.30))))), (0.72, KU), (0.77, merge(KU, L(spine=(-30, 0, 0)))), (0.84, KT), (0.96, merge(KT, L(lh=L(p=(0.0, -0.30, 0.90))))), (1.20, merge(KT, L(spine=(34, -28, 0), lh=L(p=(-0.04, -0.50, 0.70))))), (1.90, R)], marks=dict(wind=0.80, hit=1.00), lag=FAST)
    B = pose(hips=(0, -0.26, -0.22), hipsR=(12, -40, 0), spine=(12, -32, 0), head=(-2, 12, 0), lf=foot(0.06, 0, 0.36, -6, 6), rf=foot(-0.14, 0, -0.34, 12, -44, toe=12), rh=L(p=(-0.50, -0.20, -0.34), pole=(-1, 0.4, -0.6), aim=(0.12, 0.08, 0.98), grip=1), lh=L(p=(0.20, 0.10, 0.86), pole=(1, -0.8, 0), wrist=(-20, 0, 0), grip=0.05))
    F = pose(hips=(0, -0.20, 0.24), hipsR=(26, 26, 0), spine=(24, 26, 0), head=(-10, -4, 0), lf=foot(0.02, 0.10, 0.62, -14), rf=foot(-0.04, 0.08, -0.66, 62, toe=40), rh=L(p=(-0.04, 0.0, 0.98), pole=(-1, -0.7, 0), aim=(0.04, 0.0, 1.0), grip=1), lh=L(p=(0.66, 0.10, -0.60), pole=(0.6, 0.2, -1), grip=0.1))
    E = merge(F, L(hips=(0, -0.30, 0.16), hipsR=(18, 20, 0), spine=(24, 18, 4), head=(-4, 0, 0), lf=foot(0.06, 0, 0.52, 0, 8), rf=foot(-0.10, 0, -0.44, 34, -20, toe=28), rh=L(p=(-0.10, -0.20, 0.88), aim=(0.05, -0.16, 0.95))))
    c('lunge', [(0, R), (0.34, merge(B, L(hips=(0, -0.20, -0.16)))), (0.62, B), (0.68, merge(B, L(hips=(0, -0.28, -0.24)))), (0.76, F), (0.96, merge(F, L(hips=(0, -0.22, 0.24)))), (1.08, E), (1.30, merge(E, L(spine=(30, 14, 6), hips=(0, -0.33, 0.12)))), (1.85, R)], marks=dict(wind=0.70, hit=1.05), lag=FAST, lock=False)
    # two fingers in his teeth, then the claw to the sky: get up here
    WB = merge(S, L(hips=(0, -0.03, -0.04), hipsR=(-6, 0, 0), spine=(-16, 0, 0), head=(-8, 0, 0), rh=L(p=(0.30, 0.10, 0.34), pole=(-1, -0.6, 0), aim=None, wrist=(-10, 0, 40), grip=0.5), **hip)); WC = merge(WB, L(hips=(0, -0.06, 0), spine=(6, 0, 0), head=(4, 0, 0)))
    WU = merge(R, L(hips=(0, 0.01, 0), hipsR=(-6, -6, 0), spine=(-16, -8, -4), head=(-20, 0, 0), lh=L(p=(0.24, 0.96, 0.10), pole=(1, 0, 0), grip=0.05), rh=L(p=(-0.62, -0.30, 0.30), aim=(-0.6, -0.2, 0.7))))
    c('whistle', [(0, R), (0.28, WC), (0.44, WB), (0.98, merge(WB, L(spine=(-20, 0, 0), head=(-12, 0, 0)))), (1.18, WU), (1.27, merge(WU, L(lh=L(grip=0.9)))), (1.36, merge(WU, L(lh=L(grip=0.05)))), (1.45, merge(WU, L(lh=L(grip=0.9)))), (1.56, merge(WU, L(lh=L(grip=0.05)))), (2.1, R)], marks=dict(wind=1.20, hit=1.50), lag=FAST)
    struck(P, R)
    # ---- beaten: knocked off his feet, a skid on the seat of his breeches, the wood stops him, and there he stays
    b = P.sk.b; flr = (0.105 - b['hip_y']) / P.sk.leg
    sit = lambda y=0.0, **k: merge(pose(off=(0, flr + y, 0), hipsR=(-16, 0, 2), spine=(12, 4, -4), head=(14, -6, 6), lf=foot(0.16, -flr - y, 0.92, -52, 22, knee=(0.4, 1, 0.3)), rf=foot(-0.10, -flr - y, 0.56, 0, -12, knee=(-0.4, 1, 0.3)),
                                    lh=L(p=(0.30, -0.78, 0.12), pole=(1, 0, -0.8), wrist=(0, 0, 0), grip=0.35), rh=L(p=(-0.20, -0.34, 0.66), pole=(-1, -0.4, 0), aim=None, wrist=(30, 0, 0), grip=0.25)), k)
    K = sit(); fly = merge(sit(0.30), L(hipsR=(-24, 0, 0), spine=(34, 0, 0), head=(20, 0, 0), lf=foot(0.14, 0.34, 0.86, -40, 14), rf=foot(-0.14, 0.26, 0.80, -36, -14), lh=L(p=(0.66, 0.20, 0.60), pole=(0.8, -0.6, 0), grip=0.05), rh=L(p=(-0.66, 0.24, 0.56), pole=(-0.8, -0.6, 0), grip=0.1)))
    skid = merge(sit(-0.01), L(hipsR=(-10, 0, 0), spine=(30, 0, 0), head=(8, 0, 0), lf=foot(0.16, -flr + 0.10, 0.96, -60, 16), rf=foot(-0.16, -flr + 0.06, 0.94, -56, -16), lh=L(p=(0.62, -0.50, 0.40), pole=(0.8, 0, -0.8)), rh=L(p=(-0.62, -0.46, 0.42), pole=(-0.8, 0, -0.8))))
    slam = merge(sit(), L(hipsR=(-24, 0, 0), spine=(-10, 0, 0), head=(-26, 0, 0), lf=foot(0.16, -flr + 0.05, 0.94, -58, 20), rf=foot(-0.14, -flr, 0.82, -50, -16), lh=L(p=(0.66, -0.50, 0.10)), rh=L(p=(-0.60, -0.50, 0.14), pole=(-1, 0, -0.8))))
    c('beaten', [(0, R), (0.07, merge(R, L(hips=(0, -0.12, -0.16), hipsR=(-16, 10, 0), spine=(-26, 10, 6), head=(-26, 0, 8), lh=L(p=(0.70, 0.30, 0.50)), rh=L(p=(-0.70, 0.30, 0.50), aim=None)))), (0.30, fly), (0.46, skid), (0.86, skid), (0.98, slam), (1.12, merge(slam, L(spine=(6, 0, -6), head=(18, 0, 10)))), (1.50, sit(0, spine=(20, 0, -8), head=(30, 0, 12), rh=L(p=(-0.44, -0.62, 0.30)))), (2.1, sit(0, spine=(16, 2, -6), head=(24, -4, 8))), (2.8, K)], lag=dict(head=0.03, arm=0.03, fore=0.05, hand=0.07), tags=dict(seat=0.02))
    pant = lambda p, k: merge(p, L(spine=(p['spine'][0] - 5 * k, p['spine'][1], p['spine'][2]), head=(p['head'][0] - 3 * k, p['head'][1], p['head'][2]), rh=L(p=(p['rh']['p'][0], p['rh']['p'][1] + 0.03 * k, p['rh']['p'][2]))))
    c('beaten_idle', [(0, K), (0.55, pant(K, 1)), (1.15, K), (1.70, pant(K, 1)), (2.30, pant(merge(K, L(head=(18, -2, 9))), 0)), (2.9, pant(K, 0.9))], 3.5, True, lag=dict(head=0.08, arm=0.08, fore=0.12, hand=0.16), tags=dict(seat=0.02))
    T0 = sit(0, spine=(8, 0, -3), head=(-4, 0, 4)); g = lambda x, y, z, hx, hy, sy=0, w=(-20, 0, 40): merge(T0, L(spine=(8, sy, -3), head=(hx, hy, 4), rh=L(p=(x, y, z), pole=(-1, -0.6, -0.2), wrist=w, grip=0.1, splay=0.5)))
    c('beaten_talk', [(0, T0), (0.6, g(-0.34, -0.20, 0.62, -8, 4, 3)), (1.1, g(-0.40, -0.30, 0.56, -2, 0, 0)), (1.8, g(-0.14, -0.34, 0.52, 6, -4, -4, (10, 0, 0))), (2.6, g(-0.52, -0.16, 0.50, -8, 6, 4)), (3.2, g(-0.44, -0.40, 0.48, 2, 0, 0)), (4.0, T0)], 4.8, True, lag=dict(head=0.05, arm=0.08, fore=0.12, hand=0.18), tags=dict(seat=0.02))
    return P


# ---- Maw: he has all the time there is. Nothing is quick until the moment it lands
def maw():
    P = Person('admiral'); c = P.clip
    PLANT = L(p=(-0.46, -0.46, 0.40), pole=(-1, -0.4, -0.5), aim=(-0.05, 0.995, 0.05), up=(0.2, 0, -1), grip=1)
    S = pose(hips=(0.02, -0.012, 0), hipsR=(0, 4, 2), spine=(-4, -2, -2), head=(8, -2, 0), lf=foot(0.10, 0, 0.03, yaw=18), rf=foot(-0.12, 0, -0.02, yaw=-22), lh=L(p=(0.34, -0.82, 0.10), pole=(1, 0, -0.9), wrist=(4, 0, 8), grip=0.6), rh=PLANT)
    stand(P, S, 5.0, 22)
    R = pose(hips=(0, -0.120, 0), hipsR=(4, -22, 0), spine=(8, -8, 0), head=(6, 6, 0), lf=foot(0.14, 0, 0.28, yaw=10), rf=foot(-0.18, 0, -0.24, 4, -40, toe=4),
             rh=L(p=(-0.42, -0.34, 0.16), pole=(-1, 0.1, -0.7), aim=(0.16, 0.16, 0.97), grip=1), lh=L(p=(0.36, -0.10, 0.70), pole=(1, -0.7, 0), wrist=(-24, 0, 10), grip=0.2, splay=0.7))
    dip = lambda x, y, s: merge(R, L(hips=(x, -0.120 + y, 0), spine=(8 + s, -8, x * 40), lh=L(p=(0.36, -0.10 + y * 2, 0.70))))
    c('ready', [(0, R), (0.5, dip(0.015, -0.025, 2)), (1.0, dip(0.022, 0, 0)), (1.5, dip(-0.004, -0.025, 2))], 2.0, True, lag=dict(head=0.08, arm=0.10, fore=0.16, hand=0.20))
    gait('walk', 2.0, 1.10, 0.62, 0.11, 3, 0.020, 0.045, 6, ((0.24, -0.80, 0.26), (0.32, -0.84, -0.16)), back=0.05, kick=34, toeoff=34, reach=0.46, strike=-16, width=-0.04, roll=5, over=0.03, fist=0.8, head=4, leg=P.sk.leg, make=holding(c, dict(PLANT, p=(-0.40, -0.50, 0.34), aim=(-0.10, 0.96, 0.26))))
    gait('run', 4.4, 0.72, 0.38, 0.28, 16, 0.036, 0.095, 10, ((0.26, -0.40, 0.42), (0.46, -0.50, -0.36)), back=0.10, kick=62, toeoff=48, reach=0.40, strike=-8, width=-0.02, roll=6, over=0.06, fist=0.9, head=-2, leg=P.sk.leg, make=holding(c, L(p=(-0.34, -0.72, 0.02), pole=(-0.8, 0.2, -1), aim=(0.06, 0.16, 0.98), grip=1, follow=0.4)))
    # the thrust: he turns the whole of himself sideways, waits, and is simply there
    one = lambda p, **k: merge(p, L(two=0, **k)); fore = L(p=(0.06, -0.26, 0.64), pole=(0.6, -1, 0), grip=0.9)      # (one-handed and with no lag: a wrist that trails the arm swings the shaft up on its way)
    SK, TH, SH = one(SKW, lh=fore), one(T1H), one(SKH)
    c('tridentThrust', [(0, R), (0.34, merge(SK, L(hips=(-0.04, -0.20, -0.12), spine=(4, -26, 0)))), (0.62, SK), (0.755, merge(SK, L(hips=(-0.04, -0.34, -0.19)))), (0.785, merge(TH, L(hips=(-0.01, -0.31, 0.02), rh=L(p=(-0.04, -0.17, 0.42))))), (0.815, merge(TH, L(hips=(0.01, -0.28, 0.16)))), (0.86, SH), (1.10, merge(SH, L(hips=(0.02, -0.36, 0.28)))), (1.40, merge(TH, L(hips=(0.02, -0.26, 0.12)))), (1.90, R)], marks=dict(wind=0.80, hit=1.10), lag=dict(torso=0, arm=0, fore=0, hand=0), lock=False)
    # the sweep: from behind his own back, all the way round
    c('tridentSweep', [(0, R), (0.36, merge(T3W, L(spine=(4, -36, -4), hips=(-0.02, -0.14, -0.04)))), (0.70, T3W), (0.86, merge(T3W, L(spine=(-4, -60, -6), hips=(-0.07, -0.20, -0.10)))), (0.94, merge(A1M, L(two=1, twoAt=0.55))), (1.04, T3H), (1.20, merge(T3H, L(spine=(10, 56, 5), rh=L(aim=(0.80, 0.0, -0.58))))), (1.50, merge(T3H, L(spine=(14, 54, 5), hips=(0.06, -0.26, 0.08), rh=L(aim=(0.72, 0.0, -0.66))))), (2.15, R)], marks=dict(wind=0.90, hit=1.25), lag=FAST)
    # the ring: the butt of the trident driven into the floor from as high as he can reach, and held there while the sea runs out
    RW = merge(CSH, L(hips=(0, 0.04, -0.06), spine=(-22, 0, 0), head=(-14, 0, 0), rh=L(p=(-0.10, 0.92, 0.10), aim=(0, 1, 0.06)), lh=L(p=(0.20, 0.86, 0.14), pole=(1, -0.2, 0.2), grip=0.9)))
    RH = pose(hips=(0, -0.36, 0.04), hipsR=(28, 0, 0), spine=(30, 0, 0), head=(-14, 0, 0), lf=foot(0.16, 0, 0.26, 0, 16), rf=foot(-0.18, 0, -0.34, 30, -26, toe=26), rh=L(p=(-0.08, -0.40, 0.74), pole=(-1, -0.4, 0), aim=(0, 1, 0.02), up=(0, 0.2, -1), grip=1), lh=L(p=(0.14, -0.20, 0.72), pole=(1, -0.4, 0), grip=0.9))
    c('tidalRing', [(0, R), (0.40, merge(CSW, L(hips=(0, -0.26, -0.02)))), (0.86, RW), (1.10, merge(RW, L(hips=(0, 0.05, -0.08), spine=(-26, 0, 0)))), (1.20, RH), (1.36, merge(RH, L(hips=(0, -0.39, 0.04), spine=(34, 0, 0)))), (2.0, merge(RH, L(hips=(0, -0.35, 0.04), spine=(24, 0, 0), head=(-20, 0, 0)))), (2.8, merge(RH, L(hips=(0, -0.33, 0.03), spine=(20, 0, 0), head=(-20, 0, 0)))), (3.8, R)], marks=dict(wind=1.20, hit=2.80), lag=SLOW)
    # up out of the floor: the free hand drags the water up by its hair
    lift = lambda y, sx, hx, hy, g=0.1: merge(S, L(hips=(0, hy, 0), hipsR=(0, 0, 0), spine=(sx, 0, 0), head=(hx, 0, 0), lf=foot(0.16, 0, 0.12, 0, 18), rf=foot(-0.18, 0, -0.14, 0, -26), lh=L(p=(0.30, y, 0.62), pole=(1, -0.6, -0.1), wrist=(40, 0, 0), grip=g, splay=1)))
    c('waterspouts', [(0, R), (0.36, lift(-0.80, 24, 10, -0.26, 0.05)), (0.76, lift(-0.72, 28, 6, -0.30, 0.7)), (0.92, lift(-0.70, 28, 4, -0.31, 0.95)), (1.06, lift(0.60, -14, -16, 0.02, 0.95)), (1.30, lift(0.74, -18, -20, 0.03, 0.05)), (1.60, lift(0.66, -14, -16, 0.0, 0.1)), (2.10, R)], marks=dict(wind=1.0, hit=1.30), lag=FAST)
    # the sky answers the trident
    c('lightning', [(0, R), (0.34, CSW), (0.62, CSH), (0.92, merge(CSH, L(hips=(0, 0.06, 0.03), spine=(-22, 0, 0)))), (1.02, merge(RH, L(hips=(0, -0.20, 0.10), hipsR=(14, -10, 0), spine=(18, -14, 0), head=(-6, 8, 0), rh=L(p=(-0.10, 0.10, 0.90), aim=(0.04, 0.04, 1), up=(0, 1, 0)), lh=L(p=(0.60, -0.30, -0.36), pole=(0.7, 0, -1), grip=0.3)))), (1.22, merge(RH, L(hips=(0, -0.22, 0.10), hipsR=(14, -10, 0), spine=(20, -14, 0), head=(-6, 8, 0), rh=L(p=(-0.10, 0.02, 0.90), aim=(0.04, -0.06, 1), up=(0, 1, 0)), lh=L(p=(0.60, -0.36, -0.36), pole=(0.7, 0, -1), grip=0.3)))), (2.0, R)], marks=dict(wind=1.0, hit=1.20), lag=FAST)
    # two raps of the butt on the stones, and an arm for his men to come under
    tap = lambda y, k: merge(S, L(hips=(0, -0.02 - 0.03 * k, 0), spine=(2 + 6 * k, 0, 0), head=(4, 0, 0), rh=dict(PLANT, p=(-0.44, -0.46 + y, 0.44)))); call = merge(tap(0, 0), L(spine=(-12, 14, 0), hipsR=(-4, 10, 0), head=(-10, 4, 0), lh=L(p=(0.80, 0.50, 0.20), pole=(0.6, -0.8, -0.4), wrist=(-10, 0, 0), grip=0.05, splay=1)))
    c('muster', [(0, R), (0.26, tap(0.26, 0)), (0.38, tap(-0.06, 1)), (0.62, tap(0.28, 0)), (0.76, tap(-0.06, 1)), (1.00, merge(call, L(lh=L(p=(0.50, -0.30, 0.50))))), (1.18, call), (1.52, merge(call, L(spine=(-14, 16, 0)))), (2.1, R)], marks=dict(wind=1.20, hit=1.50), lag=FAST)
    # the pull: the trident's points out, and he hauls the sea in on them hand over hand; the sweep comes next
    MO = merge(T1W, L(hips=(0, -0.22, 0.04), hipsR=(8, -20, 0), spine=(8, -10, 0), rh=L(p=(-0.06, 0.06, 0.86), aim=(0.0, 0.12, 1)), two=0, lh=L(p=(0.24, 0.20, 0.92), pole=(1, -0.7, 0), wrist=(-40, 0, 0), grip=0.05, splay=1)))
    MI = merge(MO, L(hips=(0, -0.28, -0.14), hipsR=(-2, -34, 0), spine=(-14, -26, 0), head=(6, 12, 0), rh=L(p=(-0.36, 0.0, 0.34), aim=(0.06, 0.22, 1)), lh=L(p=(0.34, -0.06, 0.38), wrist=(-10, 0, 0), grip=0.95)))
    c('maelstrom', [(0, R), (0.36, merge(MO, L(hips=(0, -0.14, -0.06), spine=(-8, -24, 0), rh=L(p=(-0.40, 0.10, 0.10))))), (0.80, MO), (0.92, MO), (1.24, MI), (1.44, merge(MO, L(hips=(0, -0.24, 0.0)))), (1.78, MI), (1.96, merge(MO, L(hips=(0, -0.24, -0.02)))), (2.28, merge(MI, L(hips=(-0.03, -0.28, -0.12)))), (2.40, merge(T3W, L(spine=(2, -44, -4))))], marks=dict(wind=0.90, hit=2.30), lag=SLOW)
    struck(P, R); return P


PEOPLE.update(captain=scuttle, admiral=maw)
del A1W, A1H, A2W, A2M, A2H, math
