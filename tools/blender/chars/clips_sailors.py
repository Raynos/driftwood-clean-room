"""clips_sailors.py: the other sailors' clips (V3, lane hero): what every villager has (clips_folk.py), and running, a hand on
the tiller, a rod over the water, two cuts and a knock. src/game/life/sailorView.ts asks for them by these names."""
from clips_cast import PEOPLE, breathe
from clips_folk import CHILD, OLD, person
from clips_hero import S1F, S1H, S1M, S1W, S2F, S2H, S2M, S2W, L, foot, gait
from clips_pirates import FAST
from pose import merge, pose

SEATED = lambda off: pose(off=(0, off, 0), hipsR=(-4, -14, 0), spine=(4, 10, 0), head=(-4, 8, 0), lf=foot(0.05, -off, 0.55, 0, 8, knee=(0.15, 1, 0.6)), rf=foot(-0.05, -off, 0.48, 0, -14, knee=(-0.15, 1, 0.6)))


def moves(run=None):
    def more(P, S):
        c, sk = P.clip, P.sk; off = (0.42 + 0.075 - sk.b['hip_y']) / sk.leg
        # a hand behind on the tiller, the sheet in the other, eyes on the luff; she heels, and they lean out against it
        A = merge(SEATED(off), L(rh=L(p=(-0.46, -0.52, -0.48), pole=(-0.9, 0.2, -0.6), wrist=(0, 0, 0), grip=0.95), lh=L(p=(0.16, -0.36, 0.62), pole=(1, -0.5, -0.2), wrist=(0, 0, 0), grip=0.95))); B = merge(A, L(spine=(-3, 4, -6), head=(-10, 14, 5), rh=L(p=(-0.52, -0.50, -0.40)), lh=L(p=(0.20, -0.30, 0.50))))
        c('sail', [(0, A), (1.3, breathe(B, 1)), (2.6, merge(B, L(head=(-6, -18, 2)))), (3.6, breathe(A, 1))], 4.6, True, lag=dict(head=0.10, arm=0.08, fore=0.10, hand=0.12), tags=dict(seat=0.42))
        r = dict(speed=3.6, cyc=0.60, duty=0.36, lift=0.32, lean=14, bounce=0.036, sink=0.080, yaw=11, arms=((0.24, -0.38, 0.46), (0.44, -0.42, -0.42)), back=0.11, kick=68, toeoff=48, reach=0.42, strike=-8, width=0.0, roll=6, over=0.05, fist=0.8, head=-4); r.update(run or {})
        gait('run', r.pop('speed'), r.pop('cyc'), r.pop('duty'), r.pop('lift'), r.pop('lean'), r.pop('bounce'), r.pop('sink'), r.pop('yaw'), r.pop('arms'), **{k: v for k, v in r.items() if k != 'lift'}, leg=sk.leg, make=c)
        # the rod out over the water: nothing, nothing, a twitch, nothing
        F = merge(S, L(spine=(2, -6, 0), head=(12, 0, 2), rh=L(p=(-0.12, -0.40, 0.52), pole=(-1, -0.2, -0.6), aim=(0.02, 0.30, 0.95), grip=1), lh=L(p=(0.02, -0.46, 0.44), pole=(1, -0.2, -0.6), wrist=(0, 0, 0), grip=0.9))); T = merge(F, L(spine=(-3, -6, 0), head=(16, 0, 0), rh=L(p=(-0.12, -0.32, 0.50), aim=(0.02, 0.48, 0.87))))
        c('fish', [(0, F), (1.7, breathe(F, 1)), (3.2, F), (3.36, T), (3.6, F), (4.8, breathe(F, 1))], 6.2, True, lag=dict(head=0.10, arm=0.05, fore=0.06, hand=0.08))
        R = pose(hips=(0, -0.080, -0.02), hipsR=(2, 28, 0), spine=(6, 8, 0), head=(0, -30, 0), rf=foot(-0.04, 0, 0.28, yaw=-4), lf=foot(0.12, 0, -0.22, 8, 44, toe=8), rh=L(p=(-0.24, -0.34, 0.56), pole=(-1, -0.6, -0.3), aim=(0.10, 0.62, 0.78), grip=1), lh=L(p=(0.34, -0.44, 0.24), pole=(1, 0, -0.8), wrist=(10, 0, 0), grip=0.6))
        c('ready', [(0, R), (0.55, breathe(merge(R, L(hips=(0.012, -0.10, 0))), 1))], 1.1, True, lag=dict(head=0.06, arm=0.06, fore=0.10, hand=0.12))
        for n, (W, M, H, F_) in dict(slash1=(S1W, S1M, S1H, S1F), slash2=(S2W, S2M, S2H, S2F)).items(): c(n, [(0, R), (0.16, W), (0.21, W), (0.25, M), (0.30, H), (0.40, F_), (0.60, R)], marks=dict(wind=0.21, hit=0.33), lag=FAST)
        K = merge(R, L(hips=(0, -0.07, -0.10), hipsR=(-8, 14, 0), spine=(-20, 12, 8), head=(-14, -10, 8), lh=L(p=(0.56, -0.10, 0.40), grip=0.1, splay=0.8), rh=L(p=(-0.52, -0.20, 0.40))))
        c('hurt', [(0, K), (0.14, merge(K, L(spine=(-14, 8, 5)))), (0.5, R), (0.9, R)], 1.0, True, lag=dict(head=0.03, arm=0.04, fore=0.06, hand=0.08))
    return more


person('marlo', 'hip', 'rope', 'leap', gest=1.25, more=moves())
person('kaia', 'hips', 'mend', 'nod', w=0.138, gest=0.85, more=moves(), walk=dict(speed=1.45, lean=1))
person('wim', 'stoop', 'heave', 'laugh', w=0.175, d=0.150, gest=1.1, more=moves(dict(speed=3.2, cyc=0.68, bounce=0.042, width=0.04, roll=9)), walk=dict(speed=1.15, cyc=0.98, roll=8, width=0.05))
person('sunny', 'slack', 'mend', 'nod', w=0.138, gest=0.9, more=moves(), walk=dict(speed=1.1, roll=6))
person('nell', 'perky', 'write', 'clap', w=0.132, gest=1.2, more=moves())
person('bram', 'behind', 'write', 'laugh', seat=0.42, w=0.160, d=0.150, gest=1.35, more=moves(dict(speed=2.6, cyc=0.70, lean=16, kick=46, reach=0.36, lift=0.20)), walk=dict(OLD, speed=1.0))
person('pem', 'perky', 'light', 'leap', seat=0.36, w=0.125, d=0.115, gest=1.2, more=moves(dict(cyc=0.52, speed=3.4)), walk=dict(CHILD, speed=1.3))
person('dax', 'hip', 'write', 'nod', w=0.145, gest=0.9, more=moves(), walk=dict(speed=1.35, roll=7, fist=0.6))
assert PEOPLE['dax']
