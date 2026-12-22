"""clips_hero.py: every clip of the hero (V3), keyed by hand in pose.py's words. Run by build.py.

Cheeky and brave: he stands loose, runs hard, and puts his whole back into a swing.
Attack clips carry marks (wind, hit): the end of the wind-up and the end of the strike. The game maps its own
timings (src/game/actions.ts, the combat lane's) onto them, so a retimed move needs no new clip. Each swing of a
chain ends held where the next one starts.
"""
import math

import numpy as np

from pose import BASE, FOOT, Clip, Solver, merge, mirror, pose
from rig import Skeleton

LEG = Skeleton().leg        # strides are in metres, poses in legs

C = []
def clip(*a, **k): c = Clip(*a, **k); C.append(c); return c
def L(**k): return k
def foot(x=0, y=0, z=0, pitch=0, yaw=0, roll=0, toe=0, knee=None): return dict(p=(x, y, z), r=(pitch, yaw, roll), toe=toe, knee=knee)

# ---- standing ------------------------------------------------------------------------------------
STAND = pose(hips=(-0.030, -0.018, 0), hipsR=(0, -4, -3), spine=(1, 5, 4), head=(-2, 4, 2),
             lf=foot(0.05, 0, 0.05, yaw=16), rf=foot(-0.02, 0, -0.03, yaw=-10),
             lh=L(p=(0.13, -0.90, 0.15), pole=(0.5, -0.1, -1), wrist=(10, 0, 10), grip=0.38),
             rh=L(p=(-0.15, -0.915, 0.07), pole=(-0.5, -0.1, -1), wrist=(8, 0, 10), grip=0.34))


def breathe(p, k):
    """k 0 out, 1 in"""
    q = merge(p, {})
    q['spine'] = (p['spine'][0] - 2.4 * k, p['spine'][1], p['spine'][2]); q['head'] = (p['head'][0] + 1.0 * k, p['head'][1], p['head'][2])
    q['hips'] = (p['hips'][0], p['hips'][1] + 0.006 * k, p['hips'][2])
    for h in ('lh', 'rh'): q[h] = dict(p[h], shrug=p[h]['shrug'] + 3.0 * k, p=(p[h]['p'][0] * (1 + 0.10 * k), p[h]['p'][1] + 0.01 * k, p[h]['p'][2]))
    return q


clip('idle', [(0, STAND), (0.7, breathe(STAND, 1)), (1.6, breathe(merge(STAND, L(head=(-2, 7, 2))), 0)), (2.3, breathe(merge(STAND, L(head=(-3, 6, 3))), 1))], 3.2, True, lag=dict(head=0.10, arm=0.08, fore=0.12, hand=0.18))

# he looks about, shifts over to the other leg and back
SH = merge(STAND, L(hips=(0.035, -0.020, 0), hipsR=(0, 3, 3), spine=(1, -4, -4), head=(-1, -28, -2)))
clip('idle_look', [(0, STAND), (0.5, merge(STAND, L(hips=(0, -0.03, 0), head=(2, -4, 0), spine=(2, 0, 0)))), (1.0, SH), (1.9, merge(SH, L(head=(-6, -34, -4), spine=(-1, -8, -4)))),
                   (2.4, merge(SH, L(head=(3, 0, 0)))), (2.9, merge(SH, L(head=(-3, 32, 4), spine=(0, 6, -3)))), (3.7, merge(SH, L(head=(-3, 34, 5), spine=(-1, 7, -3)))), (4.2, merge(STAND, L(hips=(0, -0.028, 0), head=(3, 8, 0)))), (4.8, STAND)], lag=dict(head=0.06, arm=0.1, fore=0.14, hand=0.2))
# hands behind the head, a big stretch up on his toes, and a shake of the shoulders
BH = merge(STAND, L(hips=(0, -0.01, 0.02), hipsR=(-4, 0, 0), spine=(-10, 0, 0), head=(-10, 0, 0), lh=L(p=(0.10, 0.62, -0.16), pole=(1.2, 0.5, 0.2), wrist=(30, 0, 0), grip=0.5), rh=L(p=(-0.10, 0.62, -0.16), pole=(-1.2, 0.5, 0.2), wrist=(30, 0, 0), grip=0.5)))
UP = merge(BH, L(hips=(0, 0.075, 0.01), hipsR=(-6, 0, 0), spine=(-14, 0, 0), head=(-20, 0, 0), lh=L(p=(0.22, 0.95, -0.05), pole=(1.2, 0.2, 0.4), grip=0.9), rh=L(p=(-0.22, 0.95, -0.05), pole=(-1.2, 0.2, 0.4), grip=0.9), lf=foot(0.03, 0, 0.02, 30, 8, toe=30), rf=foot(-0.03, 0, -0.01, 30, -8, toe=30)))
clip('idle_stretch', [(0, STAND), (0.35, merge(STAND, L(hips=(0, -0.05, 0), spine=(8, 0, 0), head=(6, 0, 0), lh=L(p=(0.25, -0.6, 0.45)), rh=L(p=(-0.25, -0.6, 0.45))))), (0.9, UP), (1.7, merge(UP, L(hips=(0, 0.085, 0.012), spine=(-16, 0, 6), head=(-22, 0, 4)))), (2.2, BH), (3.1, merge(BH, L(hipsR=(-4, 0, 3), spine=(-9, 0, -6), head=(-8, 12, -5)))),
                      (3.6, merge(STAND, L(hips=(0, -0.045, 0), spine=(10, 0, 0), head=(8, 0, 0)))), (4.2, STAND)], lag=dict(head=0.05, fore=0.05, hand=0.1))

# in a fight: knees bent, left foot forward, blade up between him and them
READY = pose(hips=(0, -0.105, -0.02), hipsR=(6, -26, 0), spine=(9, -10, 0), head=(2, 0, 0), lf=foot(0.06, 0, 0.30, yaw=8), rf=foot(-0.10, 0, -0.26, 14, -38, toe=14),
             rh=L(p=(-0.18, -0.42, 0.46), pole=(-0.8, -0.8, -0.5), aim=(0.30, 0.52, 0.80), grip=1), lh=L(p=(0.26, -0.40, 0.46), pole=(0.9, -0.7, -0.3), wrist=(-10, 0, 20), grip=0.45))
def bob(p, y, s=0): return merge(p, L(hips=(p['hips'][0], p['hips'][1] + y, p['hips'][2]), spine=(p['spine'][0] + s, p['spine'][1], p['spine'][2])))
clip('ready', [(0, READY), (0.45, bob(READY, -0.022, 2.5)), (0.9, bob(merge(READY, L(hips=(0.01, -0.105, 0.0))), 0.0)), (1.35, bob(merge(READY, L(hips=(0.01, -0.105, 0.0))), -0.022, 2.5))], 1.8, True, lag=dict(head=0.04, arm=0.08, fore=0.12, hand=0.16))

# what the right arm carries when he only walks about (laid over the legs by the right-arm mask)
clip('carry_sword', [(0, pose(STAND, rh=L(p=(-0.26, -0.84, -0.10), pole=(-0.7, 0, -1), aim=(-0.22, -0.42, 0.88), grip=1))), (1.6, pose(STAND, rh=L(p=(-0.27, -0.83, -0.10), pole=(-0.7, 0, -1), aim=(-0.24, -0.38, 0.88), grip=1)))], 3.2, True)
clip('carry_run', [(0, pose(STAND, rh=L(p=(-0.42, -0.62, -0.42), pole=(-0.9, 0.2, -0.6), aim=(-0.50, 0.10, -0.86), grip=1, follow=0.6)))], 0.5, True)
# the anchor lies back over his shoulder
clip('carry_anchor', [(0, pose(STAND, rh=L(p=(-0.12, -0.20, 0.50), pole=(-0.7, -1, 0.1), aim=(-0.10, 0.52, -0.84), grip=1, follow=0.7)))], 0.5, True)
# the trident stands beside him, or swings level at his side when he runs
clip('carry_trident', [(0, pose(STAND, rh=L(p=(-0.42, -0.52, 0.42), pole=(-0.9, -0.5, -0.4), aim=(-0.06, 0.99, 0.06), up=(0.2, 0, -1), grip=1)))], 0.5, True)
clip('carry_trident_run', [(0, pose(STAND, rh=L(p=(-0.24, -0.86, 0.02), pole=(-0.7, 0.2, -1), aim=(0.04, 0.16, 0.98), grip=1, follow=0.4)))], 0.5, True)


# ---- getting about: a gait from its numbers, the poses keyed on them -------------------------------------
def gait(name, speed, cyc, duty, lift, lean, bounce, sink, yaw, arms, back=0.10, kick=60, toeoff=46, reach=0.52, strike=-10, width=0.0, roll=4, over=0.10, head=0, fist=0.7, ground=0.0, tags=None, leg=None, make=None):
    """speed m/s, cyc seconds a cycle, duty the share a foot is down, reach how much of the stance lies ahead of the hip"""
    leg = leg or LEG; Dc = speed * cyc / leg; S = Dc * duty; zc = S * reach; zt = zc - S
    def ft(side, ph):
        k = []
        def add(u, x, y, z, pitch, toe): k.append((((u + ph) % 1.0) * cyc, foot(side * x, y + ground, z, pitch, yaw=side * 5, toe=toe)))
        w = -width
        for q, pi, to in ((0, strike, 0), (0.18, 0, 0), (0.5, 2, 1), (0.78, 18, 17), (1.0, toeoff, toeoff * 0.85)): add(duty * q, w, 0, zc - S * q, pi, to)
        sw = 1 - duty
        add(duty + sw * 0.20, w, lift * 0.55, zt - back, toeoff + kick * 0.42, 10)
        add(duty + sw * 0.45, w, lift, zt * 0.25 + zc * 0.10, kick, 0)
        add(duty + sw * 0.72, w, lift * 0.66, zc * 0.86, kick * 0.22, -4)
        add(duty + sw * 0.90, w, lift * 0.22, zc + over * 0.8, strike * 0.9, -8)
        k.sort(key=lambda e: e[0]); return k
    m = duty * 0.5                                      # the middle of the left foot's stance
    fwd, bk = arms
    def key(u):
        a = math.cos(2 * math.pi * (u - 0.02))          # +1 the left foot strikes, -1 the right
        st = math.cos(4 * math.pi * (u - m))            # +1 at the middle of a stance: the hips are lowest
        side = math.cos(2 * math.pi * (u - m))          # +1 over the left foot
        t = (a + 1) / 2
        rh = [bk[i] + (fwd[i] - bk[i]) * t for i in range(3)]; lh = [bk[i] + (fwd[i] - bk[i]) * (1 - t) for i in range(3)]
        return pose(hips=(side * 0.022, -sink - bounce * st, 0), hipsR=(lean * 0.45 + 2 * st, -yaw * a, roll * side), spine=(lean * 0.55 + 2.5 * st, yaw * 2.1 * a, -roll * 1.2 * side), head=(head + 1.5 * st, yaw * 0.25 * a, 0),
                    rh=L(p=(-rh[0], rh[1], rh[2]), pole=(-0.75, -0.25 - 0.35 * t, -1), grip=fist, wrist=(6, 0, 10), follow=0.75), lh=L(p=(lh[0], lh[1], lh[2]), pole=(0.75, -0.25 - 0.35 * (1 - t), -1), grip=fist, wrist=(6, 0, 10), follow=0.75))
    keys = [(i / 8 * cyc, key(i / 8)) for i in range(8)]
    return (make or clip)(name, keys, cyc, True, speed, lag=dict(torso=0.03 * cyc, head=0.05 * cyc, fore=0.05 * cyc, hand=0.09 * cyc), feet=dict(lf=ft(1, 0.0), rf=ft(-1, 0.5)), tags=dict(gait=True, **(tags or {})))


#            speed cyc   duty  lift  lean bounce sink  yaw  arms forward / back (x out, y, z)
gait('walk', 1.7, 0.90, 0.60, 0.13, 4, 0.014, 0.045, 6, ((0.10, -0.84, 0.34), (0.20, -0.90, -0.24)), back=0.05, kick=38, toeoff=36, reach=0.44, strike=-18, width=0.03, roll=4, over=0.03, fist=0.4)
gait('jog', 3.6, 0.60, 0.40, 0.26, 8, 0.030, 0.070, 9, ((0.02, -0.46, 0.50), (0.24, -0.62, -0.32)), back=0.08, kick=58, toeoff=44, reach=0.42, strike=-10, width=0.045, roll=5, over=0.06)
gait('run', 6.5, 0.50, 0.27, 0.46, 15, 0.040, 0.095, 13, ((-0.04, -0.26, 0.60), (0.26, -0.50, -0.50)), back=0.14, kick=82, toeoff=54, reach=0.37, strike=-8, width=0.07, roll=6, over=0.06, head=-1)
gait('sprint', 9.5, 0.44, 0.21, 0.54, 25, 0.046, 0.110, 16, ((-0.08, -0.12, 0.66), (0.28, -0.40, -0.62)), back=0.18, kick=92, toeoff=60, reach=0.34, strike=-4, width=0.09, roll=6, over=0.08, head=-3, fist=0.85)
gait('wade', 2.6, 0.84, 0.52, 0.36, 9, 0.030, 0.050, 12, ((0.34, -0.30, 0.44), (0.52, -0.42, -0.10)), back=0.04, kick=46, toeoff=30, reach=0.52, strike=-6, width=0.01, roll=7, over=0.02, fist=0.3)

# off the mark: he drops in and drives, head down first
RUN_L = lambda **k: pose(**k)
clip('start', [(0, pose(STAND, hips=(0, -0.06, -0.02))), (0.09, pose(hips=(0, -0.20, 0.10), hipsR=(24, 10, 0), spine=(22, -22, 0), head=(6, 0, 0), lf=foot(0, 0, 0.18, -4), rf=foot(0, 0, -0.42, 48, toe=42),
                                                                 lh=L(p=(0.26, -0.45, -0.60), pole=(0.8, 0.2, -1), grip=0.8), rh=L(p=(0.02, -0.25, 0.64), pole=(-0.8, -0.6, -0.8), grip=0.8))),
               (0.24, pose(hips=(0, -0.12, 0.08), hipsR=(18, -12, 0), spine=(18, 24, 0), head=(2, 0, 0), lf=foot(0, 0, -0.38, 46, toe=40), rf=foot(0, 0.30, 0.34, 20), rh=L(p=(-0.26, -0.45, -0.55), pole=(-0.8, 0.2, -1), grip=0.8), lh=L(p=(-0.02, -0.25, 0.64), pole=(0.8, -0.6, -0.8), grip=0.8))), (0.36, pose(hips=(0, -0.07, 0.03), hipsR=(9, 0, 0), spine=(10, 0, 0)))], lag=dict(head=0.03, hand=0.03))
# the brakes: heels in, hips behind, arms thrown forward, then up onto his feet with a little bounce
clip('stop', [(0, pose(hips=(0, -0.10, 0.0), hipsR=(6, 0, 0), spine=(8, 0, 0), lf=foot(0, 0.05, 0.40, -14), rf=foot(0, 0, -0.20, 20, toe=18))),
              (0.10, pose(hips=(0, -0.21, -0.14), hipsR=(-16, -20, 0), spine=(-4, -14, 0), head=(6, 0, 0), lf=foot(0.05, 0, 0.44, -16, 6), rf=foot(-0.10, 0, -0.16, 6, -34), lh=L(p=(0.42, -0.20, 0.66), pole=(1, -0.6, -0.2), grip=0.1, splay=1), rh=L(p=(-0.72, -0.24, 0.20), pole=(-0.6, -1, -0.4), grip=0.1, splay=1))),
              (0.24, pose(hips=(0, -0.15, -0.06), hipsR=(6, -16, 0), spine=(18, -6, 0), head=(4, 0, 0), lf=foot(0.05, 0, 0.34, 0, 8), rf=foot(-0.09, 0, -0.16, 4, -30), lh=L(p=(0.34, -0.58, 0.40), grip=0.2), rh=L(p=(-0.48, -0.60, 0.10), grip=0.2))),
              (0.42, merge(STAND, L(hips=(-0.01, 0.0, 0), hipsR=(-2, -6, 0), spine=(-2, 2, 0)))), (0.62, STAND)], lag=dict(head=0.02, fore=0.03, hand=0.06))
# about face: he plants, throws his weight round, and is off (the game turns the body; this is the rest of him)
TURN = [(0, pose(hips=(0, -0.12, 0), hipsR=(4, 0, -10), spine=(8, 22, -6), head=(0, 60, 0), lf=foot(0.05, 0, 0.22), rf=foot(-0.1, 0, -0.22, 10), lh=L(p=(0.5, -0.4, 0.4)), rh=L(p=(-0.5, -0.45, -0.3)))),
              (0.10, pose(hips=(0, -0.22, -0.04), hipsR=(12, 0, -14), spine=(14, -20, -8), head=(4, -20, 0), lf=foot(0.02, 0.04, 0.10, 24), rf=foot(-0.22, 0, 0.0, 4), lh=L(p=(0.30, -0.35, 0.60)), rh=L(p=(-0.72, -0.35, -0.2)))),
              (0.22, pose(hips=(0, -0.18, 0.05), hipsR=(18, 0, -5), spine=(16, -10, 0), head=(2, 0, 0), lf=foot(0, 0.18, 0.30, 10), rf=foot(-0.06, 0, -0.32, 40, toe=36), lh=L(p=(0.24, -0.5, -0.45), grip=0.7), rh=L(p=(0.0, -0.3, 0.58), pole=(-0.8, -0.6, -0.8), grip=0.7))),
              (0.34, pose(hips=(0, -0.08, 0.03), hipsR=(10, 0, 0), spine=(10, 0, 0)))]
clip('turn', TURN, lag=dict(arm=0.02, hand=0.05)); clip('turn_r', [(t, mirror(p)) for t, p in TURN], lag=dict(arm=0.02, hand=0.05))

# ---- air -------------------------------------------------------------------------------------------
JUMP = pose(hips=(0, 0.0, 0), hipsR=(6, 10, 0), spine=(-6, -14, 0), head=(-8, 0, 0), lf=foot(0, 0.34, 0.30, 16), rf=foot(0, 0.02, -0.34, 62, toe=20),
            lh=L(p=(0.34, 0.30, 0.55), pole=(0.9, -0.9, 0), grip=0.6), rh=L(p=(-0.42, -0.42, -0.44), pole=(-0.8, 0.3, -1), grip=0.6))
clip('jump', [(0, pose(hips=(0, -0.20, 0), hipsR=(18, 0, 0), spine=(20, 0, 0), head=(-6, 0, 0), lf=foot(0, 0, 0.05), rf=foot(0, 0, -0.10, 22, toe=20), lh=L(p=(0.3, -0.6, -0.5), pole=(0.6, 0.3, -1)), rh=L(p=(-0.3, -0.6, -0.5), pole=(-0.6, 0.3, -1)))),
              (0.07, pose(hips=(0, 0.02, 0.03), hipsR=(8, 6, 0), spine=(-8, -8, 0), head=(-14, 0, 0), lf=foot(0, 0.12, 0.14, 24), rf=foot(0, 0, -0.16, 62, toe=40), lh=L(p=(0.30, 0.50, 0.50), pole=(0.9, -0.9, 0), grip=0.7), rh=L(p=(-0.36, -0.10, 0.30), pole=(-0.8, -0.6, -0.6), grip=0.6))),
              (0.20, JUMP), (0.45, merge(JUMP, L(hipsR=(8, 8, 0), spine=(-2, -10, 0), head=(-2, 0, 0), lf=foot(0, 0.38, 0.24, 22), rf=foot(0, 0.10, -0.32, 60), lh=L(p=(0.52, 0.18, 0.42), pole=(0.9, -0.9, 0)), rh=L(p=(-0.60, -0.18, -0.28), pole=(-0.8, -0.2, -1)))))], lag=dict(head=0.02, fore=0.02, hand=0.04))
TUCK = pose(hips=(0, 0, 0), hipsR=(16, 0, 0), spine=(38, 0, 0), head=(46, 0, 0), lf=foot(-0.02, 0.62, 0.36, 30), rf=foot(0.02, 0.56, 0.28, 30), lh=L(p=(0.10, -0.55, 0.52), pole=(1, -0.2, -0.4), grip=0.5), rh=L(p=(-0.10, -0.55, 0.52), pole=(-1, -0.2, -0.4), grip=0.5))
OPEN = pose(hips=(0, 0, 0), hipsR=(4, 0, 0), spine=(-8, 0, 0), head=(-4, 0, 0), lf=foot(0.02, 0.22, 0.20, 30), rf=foot(-0.02, 0.10, -0.22, 50), lh=L(p=(0.82, 0.20, 0.16), pole=(0.4, -1, -0.4), grip=0.2, splay=0.7), rh=L(p=(-0.82, 0.20, 0.16), pole=(-0.4, -1, -0.4), grip=0.2, splay=0.7))
clip('djump', [(0, merge(JUMP, L(body=(0, 0, 0)))), (0.07, merge(TUCK, L(body=(45, 0, 0), off=(0, 0.10, 0), lh=L(p=(0.2, -0.1, 0.7)), rh=L(p=(-0.2, -0.1, 0.7))))), (0.16, merge(TUCK, L(body=(150, 0, 0), off=(0, 0.14, 0)))), (0.25, merge(TUCK, L(body=(262, 0, 0), off=(0, 0.12, 0)))), (0.34, merge(OPEN, L(body=(338, 0, 0), off=(0, 0.05, 0)))), (0.45, merge(OPEN, L(body=(360, 0, 0))))])
FALL = pose(hips=(0, 0, 0), hipsR=(8, 8, 0), spine=(4, -10, 0), head=(12, 0, 0), lf=foot(0.03, 0.26, 0.22, 22), rf=foot(-0.05, 0.10, -0.26, 44), lh=L(p=(0.80, 0.26, 0.10), pole=(0.3, -1, -0.5), grip=0.15, splay=0.8), rh=L(p=(-0.78, 0.12, 0.20), pole=(-0.3, -1, -0.5), grip=0.15, splay=0.8))
clip('fall', [(0, FALL), (0.18, merge(FALL, L(lf=foot(0.03, 0.22, 0.28, 18), rf=foot(-0.05, 0.15, -0.20, 48), lh=L(p=(0.78, 0.38, 0.06)), rh=L(p=(-0.80, 0.02, 0.24)), spine=(6, -6, 3)))), (0.36, merge(FALL, L(lf=foot(0.03, 0.29, 0.18, 26), rf=foot(-0.05, 0.08, -0.28, 40), lh=L(p=(0.82, 0.16, 0.16)), rh=L(p=(-0.76, 0.26, 0.10)), spine=(3, -13, -3))))], 0.54, True, lag=dict(fore=0.03, hand=0.06))
clip('land', [(0, pose(hips=(0, -0.10, 0), hipsR=(8, 0, 0), spine=(8, 0, 0), lf=foot(0.03, 0, 0.12, 4), rf=foot(-0.03, 0, -0.10, 10, toe=8), lh=L(p=(0.7, 0.0, 0.2), pole=(0.4, -1, -0.4)), rh=L(p=(-0.7, 0.0, 0.2), pole=(-0.4, -1, -0.4)))),
              (0.07, pose(hips=(0, -0.30, -0.04), hipsR=(24, -6, 0), spine=(24, 4, 0), head=(-4, 0, 0), lf=foot(0.05, 0, 0.14, 0, 10), rf=foot(-0.05, 0, -0.12, 16, -14, toe=14), lh=L(p=(0.44, -0.60, 0.30), pole=(1, 0, -0.6), grip=0.3), rh=L(p=(-0.44, -0.60, 0.24), pole=(-1, 0, -0.6), grip=0.3))),
              (0.20, pose(hips=(0, -0.13, 0), hipsR=(8, -4, 0), spine=(10, 4, 0), lf=foot(0.05, 0, 0.12, 0, 12), rf=foot(-0.04, 0, -0.08, 4, -12), lh=L(p=(0.34, -0.80, 0.16)), rh=L(p=(-0.34, -0.80, 0.14)))), (0.36, STAND)], lag=dict(head=0.02, arm=0.02, fore=0.03, hand=0.05))
# a roll over the shoulder: down, round on the pack, up already moving
R0 = pose(hips=(0, -0.26, 0.10), hipsR=(30, 0, 0), spine=(36, 14, 0), head=(20, 0, 0), lf=foot(0, 0, 0.16, 10, toe=8), rf=foot(0, 0, -0.44, 50, toe=44), lh=L(p=(0.14, -0.62, 0.66), pole=(1, 0.2, 0), grip=0.1), rh=L(p=(-0.06, -0.50, 0.74), pole=(-1, 0.2, 0), grip=0.1))
BALL = pose(hips=(0, 0, 0), hipsR=(8, 0, 0), spine=(52, 0, 0), head=(74, 0, 0), lf=foot(-0.03, 0.56, 0.32, 34), rf=foot(0.03, 0.48, 0.24, 34), lh=L(p=(0.14, -0.60, 0.44), pole=(1, 0, -0.4), grip=0.4), rh=L(p=(-0.14, -0.60, 0.44), pole=(-1, 0, -0.4), grip=0.4))
clip('roll', [(0, R0), (0.07, merge(BALL, L(body=(62, 10, 8), off=(0, -0.40, 0.10), head=(60, 0, 0), rf=foot(0, 0.20, -0.10, 60)))), (0.15, merge(BALL, L(body=(140, 6, 10), off=(0, -0.62, 0.12)))), (0.24, merge(BALL, L(body=(236, 0, 6), off=(0, -0.70, 0.06)))),
              (0.32, merge(BALL, L(body=(316, 0, 0), off=(0, -0.52, -0.02), spine=(46, 0, 0), head=(44, 0, 0), lf=foot(0, 0.16, 0.30, 0), rf=foot(0, 0.28, 0.0, 30)))),
              (0.42, pose(body=(360, 0, 0), hips=(0, -0.24, 0.06), hipsR=(24, 0, 0), spine=(24, 10, 0), head=(4, 0, 0), lf=foot(0, 0, 0.22, 0), rf=foot(0, 0, -0.32, 44, toe=40), lh=L(p=(0.3, -0.5, -0.4), pole=(0.8, 0.2, -1), grip=0.6), rh=L(p=(-0.05, -0.35, 0.58), pole=(-0.8, -0.6, -0.8), grip=0.6)))])

# ---- blows taken -----------------------------------------------------------------------------------
# struck in the chest: folded back over his heels, chin up, arms left behind
clip('hurt_a', [(0, pose(READY, rh=L(aim=(0.1, 0.4, 0.9)))), (0.05, pose(hips=(0, -0.10, -0.16), hipsR=(-14, 16, 0), spine=(-24, 18, 8), head=(-26, -14, 8), lf=foot(0.04, 0.05, 0.36, -18), rf=foot(-0.08, 0, -0.30, 6, -26), lh=L(p=(0.56, 0.06, 0.62), pole=(0.6, -1, 0), grip=0.05, splay=1), rh=L(p=(-0.72, 0.02, 0.42), pole=(-0.6, -1, 0), aim=(-0.5, 0.6, 0.6), grip=1))),
                (0.16, pose(hips=(0, -0.17, -0.12), hipsR=(6, 10, 0), spine=(20, 12, 4), head=(18, -6, 4), lf=foot(0.05, 0, 0.26, 0, 6), rf=foot(-0.10, 0, -0.34, 8, -30), lh=L(p=(0.16, -0.40, 0.46), pole=(1, -0.6, -0.2), grip=0.6), rh=L(p=(-0.50, -0.55, 0.28), aim=(-0.3, -0.3, 0.9), grip=1))),
                (0.38, READY)], lag=dict(head=0.02, arm=0.02, fore=0.04, hand=0.05))
# struck from the side: spun half round and doubled over
clip('hurt_b', [(0, pose(READY, rh=L(aim=(0.1, 0.4, 0.9)))), (0.05, pose(hips=(0.10, -0.12, -0.04), hipsR=(0, 34, 12), spine=(10, 40, 16), head=(4, 40, 22), lf=foot(0.16, 0, 0.12, 0, 20), rf=foot(-0.02, 0.10, -0.20, 34, 0), lh=L(p=(0.86, 0.10, -0.10), pole=(0, -1, -0.6), grip=0.05, splay=1), rh=L(p=(-0.10, 0.10, 0.80), pole=(-1, -0.8, 0), aim=(0.4, 0.7, 0.5), grip=1))),
                (0.18, pose(hips=(0.08, -0.24, -0.02), hipsR=(20, 22, 4), spine=(34, 18, 4), head=(26, 10, 6), lf=foot(0.16, 0, 0.18, 0, 16), rf=foot(-0.08, 0, -0.28, 20, -14, toe=18), lh=L(p=(0.0, -0.62, 0.36), pole=(1, 0, -0.2), grip=0.5), rh=L(p=(-0.40, -0.72, 0.30), aim=(-0.2, -0.6, 0.8), grip=1))),
                (0.44, READY)], lag=dict(head=0.02, arm=0.02, fore=0.04, hand=0.05))
clip('stagger', [(0, pose(hips=(0, -0.10, -0.10), hipsR=(-8, 10, 0), spine=(-14, 10, 6), head=(-14, 0, 8))), (0.30, pose(hips=(0.06, -0.20, -0.04), hipsR=(18, -8, 6), spine=(30, -10, 8), head=(24, -8, 8), lf=foot(0.10, 0, 0.18, 0, 14), rf=foot(-0.12, 0, -0.16, 6, -24), lh=L(p=(0.22, -0.72, 0.30), grip=0.4), rh=L(p=(-0.30, -0.78, 0.24), aim=(-0.2, -0.7, 0.6), grip=1))),
                 (0.75, pose(hips=(-0.06, -0.17, 0.02), hipsR=(16, 8, -6), spine=(26, 10, -8), head=(18, 10, -10), lf=foot(0.10, 0, 0.18, 0, 14), rf=foot(-0.12, 0, -0.16, 6, -24), lh=L(p=(0.34, -0.74, 0.22), grip=0.4), rh=L(p=(-0.24, -0.80, 0.26), aim=(-0.2, -0.7, 0.6), grip=1)))], 1.1, True, lag=dict(head=0.08, arm=0.1, hand=0.16))
# knees go, a hand goes out, and he is down on his side
KN = pose(hips=(0, -0.62, -0.06), hipsR=(6, 0, 0), spine=(22, -8, 0), head=(26, -6, 0), lf=foot(0.02, 0.02, -0.46, 82, toe=30), rf=foot(-0.04, 0.02, -0.52, 82, toe=30), lh=L(p=(0.24, -0.86, 0.22), grip=0.3), rh=L(p=(-0.24, -0.86, 0.2), aim=(-0.5, -0.5, 0.6), grip=0.9))
DOWN = pose(body=(8, 0, 84), off=(-0.55, -1.02, 0.0), hipsR=(4, -8, 0), spine=(16, -10, -6), head=(12, -8, 88), lf=foot(-0.02, 0.22, 0.30, 34), rf=foot(0.02, 0.10, 0.02, 44), lh=L(p=(-0.10, -0.52, 0.62), pole=(0.8, -0.4, 0.2), grip=0.25), rh=L(p=(-0.10, 0.30, 0.86), pole=(-0.9, 0.2, 0.6), grip=0.35))
clip('dead', [(0, pose(READY, rh=L(aim=(0.1, 0.4, 0.9)))), (0.10, pose(hips=(0, -0.12, -0.14), hipsR=(-12, 10, 0), spine=(-22, 10, 6), head=(-28, 0, 10), lf=foot(0.04, 0, 0.26, -10), rf=foot(-0.08, 0, -0.26, 8, -20), lh=L(p=(0.7, 0.1, 0.4), pole=(0.6, -1, 0), grip=0.1, splay=1), rh=L(p=(-0.7, 0.0, 0.3), pole=(-0.6, -1, 0), aim=(-0.6, 0.4, 0.5), grip=0.9))),
              (0.42, KN), (0.60, merge(KN, L(hips=(0, -0.63, -0.04), spine=(30, -10, 4), head=(38, -10, 6)))), (0.76, merge(KN, L(body=(6, 0, 30), off=(-0.16, -0.05, 0), spine=(28, -10, 6), head=(30, -10, 24), lh=L(p=(0.10, -0.70, 0.46), grip=0.2)))), (0.90, merge(KN, L(body=(8, 0, 68), off=(-0.42, -0.24, 0), spine=(20, -10, 2), head=(16, -8, 60), lh=L(p=(-0.02, -0.60, 0.58), grip=0.2)))), (1.00, DOWN), (1.08, merge(DOWN, L(off=(-0.55, -0.99, 0), head=(10, -8, 82)))), (1.18, DOWN), (1.35, DOWN)], lag=dict(head=0.04, arm=0.03, fore=0.05, hand=0.07))

# ---- water -----------------------------------------------------------------------------------------
# The root is 1.35 m under the surface when he floats: these lift him so his back, not only his hair, is out.
FL = 0.24
def swimleg(x, z, y, pitch, knee=None): return foot(x, y, z, pitch, knee=knee)
# upright, sculling, chin and shoulders clear
TR = pose(body=(6, 0, 0), off=(0, 0.07, 0), hipsR=(4, 0, 0), spine=(4, 0, 0), head=(-6, 0, 0))
def tr(a, b, y, r):
    return merge(TR, L(off=(0, 0.07 + y, 0), spine=(4, r, 0), hipsR=(4, -r * 0.6, 0), lh=L(p=(0.60 + 0.24 * a, -0.34, 0.46 - 0.10 * a), pole=(0.6, -1, -0.5), wrist=(-20 * a, 0, 60), grip=0.08), rh=L(p=(-0.60 - 0.24 * a, -0.34, 0.46 - 0.10 * a), pole=(-0.6, -1, -0.5), wrist=(-20 * a, 0, 60), grip=0.08),
                       lf=foot(0.05 + 0.03 * b, 0.20 + 0.05 * b, 0.16 * b, 40), rf=foot(-0.05 - 0.03 * b, 0.20 - 0.05 * b, -0.16 * b, 40)))
clip('tread', [(0, tr(1, 1, 0, 4)), (0.35, tr(0, 0, 0.02, 2)), (0.7, tr(-1, -1, 0, -4)), (1.05, tr(0, 0, 0.02, -2))], 1.4, True, lag=dict(fore=0.06, hand=0.12, head=0.08))


def crawl(name, cyc, roll):
    """front crawl: long reach, high elbow out of the water, the body rolling onto each arm, a six-beat kick"""
    B0 = dict(body=(84, 0, 0), off=(0, FL + 0.10, 0), hipsR=(0, 0, 0), spine=(-7, 0, 0), head=(26, 0, 0))
    # an arm's own cycle, in the body's axes with the head as up: reach (1,0), catch, pull under the chest, exit at the hip, over
    path = [(0.00, (0.12, 0.98, 0.04), (0.8, 0.0, -0.3)), (0.16, (0.14, 0.78, 0.44), (1, 0.3, 0.1)), (0.32, (0.04, 0.10, 0.66), (1, 0.3, 0.1)), (0.50, (0.16, -0.80, 0.28), (0.9, 0.2, -0.6)), (0.62, (0.34, -0.72, -0.36), (0.8, 0.2, -1)), (0.78, (0.52, 0.10, -0.44), (0.8, -0.1, -1)), (0.90, (0.30, 0.74, -0.28), (0.9, 0.1, -0.8))]
    def arm(u, s):
        u %= 1.0; ks = path + [(1.0, path[0][1], path[0][2])]
        for (a, p, q), (b, p2, q2) in zip(ks, ks[1:]):
            if a <= u <= b:
                t = (u - a) / (b - a); v = [x + (y - x) * t for x, y in zip(p, p2)]; w = [x + (y - x) * t for x, y in zip(q, q2)]
                return L(p=(s * v[0], v[1], v[2]), pole=(s * w[0], w[1], w[2]), grip=0.05, wrist=(8, 0, 0), thumb=0.1)
    ks = []
    for i in range(12):
        u = i / 12; r = math.sin(2 * math.pi * (u + 0.16))
        breath = max(0.0, math.cos(2 * math.pi * (u - 0.68))) ** 3
        kk = [math.sin(2 * math.pi * (3 * u + o)) for o in (0, 0.5)]
        ks.append((u * cyc, merge(pose(**B0), L(hipsR=(0, 0, 0), body=(84, 0, 0), spine=(-7, roll * 0.5 * r, 0), head=(-34 + 8 * breath, 46 * breath, 0), lh=arm(u, 1), rh=arm(u + 0.5, -1),
                   lf=foot(-0.02, 0.06, 0.02 + 0.15 * kk[0], 66), rf=foot(0.02, 0.06, 0.02 + 0.15 * kk[1], 66)))))
        ks[-1][1]['hipsR'] = (0, roll * r, 0)
    return clip(name, ks, cyc, True, lag=dict(head=0.02), tags=dict(water=True))


crawl('crawl', 0.92, 26); crawl('crawl_fast', 0.66, 30)
# under water: breaststroke with a glide in it
GL = pose(body=(86, 0, 0), hipsR=(0, 0, 0), spine=(-4, 0, 0), head=(-46, 0, 0), lh=L(p=(0.06, 0.98, 0.10), pole=(1, 0, -0.2), wrist=(0, 0, 40), grip=0.03, thumb=0.1), rh=L(p=(-0.06, 0.98, 0.10), pole=(-1, 0, -0.2), wrist=(0, 0, 40), grip=0.03, thumb=0.1), lf=foot(-0.02, 0.02, -0.04, 70), rf=foot(0.02, 0.02, -0.04, 70))
def arms(x, y, z, pole=(1, 0.2, -0.3), tw=30, g=0.05): return dict(lh=L(p=(x, y, z), pole=pole, wrist=(6, 0, tw), grip=g, thumb=0.1), rh=L(p=(-x, y, z), pole=(-pole[0], pole[1], pole[2]), wrist=(6, 0, tw), grip=g, thumb=0.1))
FROG = dict(lf=foot(0.20, 0.42, 0.06, 10, 40, knee=(0.9, 0, 0.7)), rf=foot(-0.20, 0.42, 0.06, 10, -40, knee=(-0.9, 0, 0.7)))
clip('breast', [(0, GL), (0.20, merge(GL, arms(0.62, 0.70, 0.16))), (0.40, merge(GL, L(body=(74, 0, 0), spine=(-12, 0, 0), **arms(0.62, 0.06, 0.40, (1, 0.6, 0)), lf=foot(0.02, 0.10, 0.02, 60), rf=foot(-0.02, 0.10, 0.02, 60)))),
                (0.58, merge(GL, L(body=(72, 0, 0), spine=(-6, 0, 0), **arms(0.10, 0.02, 0.52, (1, -0.6, 0)), **FROG))), (0.74, merge(GL, L(body=(82, 0, 0), **arms(0.06, 0.70, 0.30, (1, -0.4, 0)), lf=foot(0.42, 0.16, 0.04, 26, 40, knee=(0.8, 0, 0.6)), rf=foot(-0.42, 0.16, 0.04, 26, -40, knee=(-0.8, 0, 0.6))))), (0.88, merge(GL, L(body=(88, 0, 0))))], 1.24, True, lag=dict(head=0.05), tags=dict(water=True))
# flat out under water: arms locked ahead, a dolphin wave from the ribs down to the toes
def dolphin(u, amp=1.0):
    s = lambda o: math.sin(2 * math.pi * (u - o)) * amp
    return merge(GL, L(body=(86 + 5 * s(0), 0, 0), off=(0, 0.03 * s(0.1), 0), spine=(-4 - 13 * s(0.0), 0, 0), hipsR=(12 * s(0.16), 0, 0), head=(-42 + 6 * s(0), 0, 0), lf=foot(-0.02, 0.05 + 0.10 * max(0, s(0.30)), -0.02 - 0.26 * s(0.36), 66 + 16 * s(0.45)), rf=foot(0.02, 0.05 + 0.10 * max(0, s(0.30)), -0.02 - 0.26 * s(0.36), 66 + 16 * s(0.45))))
clip('kick', [(i / 8 * 0.60, dolphin(i / 8)) for i in range(8)], 0.60, True, tags=dict(water=True))
# hanging in the water
HV = pose(body=(16, 0, 0), hipsR=(4, 0, 0), spine=(4, 0, 0), head=(-10, 0, 0), lf=foot(0.05, 0.16, 0.08, 48), rf=foot(-0.05, 0.16, -0.20, 48), lh=L(p=(0.62, -0.18, 0.42), pole=(0.5, -1, -0.5), wrist=(0, 0, 50), grip=0.1))
def hv(a, b): return merge(HV, L(off=(0, 0.014 * a, 0), spine=(4, 5 * a, 0), lh=L(p=(0.62 + 0.08 * a, -0.18 - 0.16 * a, 0.42), pole=(0.5, -1, -0.5), wrist=(-14 * b, 0, 50), grip=0.1), rh=L(p=(-0.62 + 0.08 * a, -0.18 + 0.16 * a, 0.42), pole=(-0.5, -1, -0.5), wrist=(14 * b, 0, 50), grip=0.1), lf=foot(0.05, 0.16 + 0.03 * a, 0.14 * a - 0.06, 48), rf=foot(-0.05, 0.16 - 0.03 * a, -0.14 * a - 0.06, 48)))
clip('hover', [(0, hv(1, 0)), (0.45, hv(0, 1)), (0.9, hv(-1, 0)), (1.35, hv(0, -1))], 1.8, True, lag=dict(fore=0.08, hand=0.16, head=0.1), tags=dict(water=True))
# the dash: a corkscrew
clip('swim_dash', [(0, merge(GL, L(body=(70, 0, 0), hipsR=(20, 0, 0), spine=(24, 0, 0), lf=foot(0, 0.40, 0.2, 40), rf=foot(0, 0.40, 0.2, 40), **arms(0.2, 0.1, 0.6, (1, -0.4, 0))))), (0.09, merge(GL, L(body=(88, 0, 0)))), (0.42, merge(GL, L(body=(86, 0, 0))))], tags=dict(water=True, corkscrew=True))
# off the edge and in, hands first
clip('dive_in', [(0, pose(hips=(0, -0.1, 0.05), hipsR=(30, 0, 0), spine=(30, 0, 0), head=(10, 0, 0), **arms(0.1, 0.6, 0.7))), (0.14, merge(GL, L(body=(110, 0, 0), hipsR=(20, 0, 0), spine=(18, 0, 0), head=(-10, 0, 0)))), (0.36, merge(GL, L(body=(136, 0, 0), spine=(-6, 0, 0)))), (0.62, merge(GL, L(body=(96, 0, 0), spine=(-16, 0, 0))))], tags=dict(water=True))
# breaking the surface: a hard kick, chest out, hair thrown back, a breath
clip('surface', [(0, merge(GL, L(body=(30, 0, 0), spine=(-8, 0, 0)))), (0.14, pose(body=(0, 0, 0), off=(0, 0.34, 0), hipsR=(-4, 0, 0), spine=(-20, 0, 0), head=(-30, 0, 0), lf=foot(0, 0.06, -0.16, 66), rf=foot(0, 0.02, -0.04, 66), **arms(0.44, -0.66, 0.10, (0.8, 0.1, -1)))), (0.34, merge(tr(1, 1, 0.05, 0), L(head=(-14, 16, 0)))), (0.60, tr(1, 1, 0, 4))], tags=dict(water=True))
# hands on the edge, a heave, a knee up and he stands
EDGE = 0.10
clip('climb_out', [(0, pose(off=(0, 0, 0), hips=(0, -0.10, -0.30), hipsR=(4, 0, 0), spine=(-4, 0, 0), head=(-20, 0, 0), lf=foot(0, 0.0, -0.30, 50), rf=foot(0, 0.02, -0.34, 50), **arms(0.30, 0.62, 0.62, (1, -0.6, -0.2), 0, 0.5))),
                   (0.26, pose(hips=(0, 0.18, -0.24), hipsR=(18, 0, 0), spine=(20, 0, 0), head=(-6, 0, 0), lf=foot(0, 0.22, -0.30, 60), rf=foot(0, 0.16, -0.36, 60), **arms(0.26, -0.55, 0.50, (1, 0.4, -0.5), 0, 0.3))),
                   (0.46, pose(hips=(0, -0.10, -0.06), hipsR=(34, 0, 0), spine=(30, 0, 0), head=(-4, 0, 0), lf=foot(0.05, 0, 0.18, 0, 14), rf=foot(-0.02, 0.10, -0.46, 70), **arms(0.24, -0.78, 0.42, (1, 0.4, -0.5), 0, 0.3))),
                   (0.66, pose(hips=(0, -0.24, 0.02), hipsR=(18, 0, 0), spine=(20, 0, 0), head=(0, 0, 0), lf=foot(0.05, 0, 0.16, 0, 14), rf=foot(-0.05, 0, -0.12, 20, -12, toe=18), **arms(0.34, -0.80, 0.22, (1, 0, -1), 0, 0.3))), (0.95, STAND)], lag=dict(head=0.04))
# up a wall or a rope of vines, hand over hand
CL = pose(hips=(0, 0, -0.10), hipsR=(4, 0, 0), spine=(-2, 0, 0), head=(-26, 0, 0))
def cl(a): return merge(CL, L(hips=(0.03 * a, 0.02 * abs(a), -0.10), hipsR=(4, 5 * a, 6 * a), spine=(-2, -8 * a, -8 * a), lh=L(p=(0.10, 0.52 - 0.34 * a, 0.52), pole=(1, -0.9, -0.3), wrist=(10, 0, 0), grip=0.8), rh=L(p=(-0.10, 0.52 + 0.34 * a, 0.52), pole=(-1, -0.9, -0.3), wrist=(10, 0, 0), grip=0.8),
                              lf=foot(0.08, 0.26 + 0.18 * a, 0.16, 12, 16, knee=(0.5, 0, 1)), rf=foot(-0.08, 0.26 - 0.18 * a, 0.16, 12, -16, knee=(-0.5, 0, 1))))
clip('climb', [(0, cl(1)), (0.18, cl(0.7)), (0.40, cl(-1)), (0.58, cl(-0.7))], 0.80, True, lag=dict(head=0.05), tags=dict(climb=True))

# ---- rides -----------------------------------------------------------------------------------------
G = pose(body=(68, 0, 0), off=(0, 0.02, 0), hipsR=(6, 0, 0), spine=(-14, 0, 0), head=(-34, 0, 0), lh=L(p=(0.92, 0.20, 0.02), pole=(0.2, -0.6, -1), wrist=(0, 0, 50), grip=0.02, splay=1), rh=L(p=(-0.92, 0.20, 0.02), pole=(-0.2, -0.6, -1), wrist=(0, 0, 50), grip=0.02, splay=1), lf=foot(0.16, 0.18, -0.12, 60), rf=foot(-0.16, 0.12, -0.20, 60))
clip('glide', [(0, G), (0.5, merge(G, L(off=(0, 0.045, 0), lh=L(p=(0.90, 0.28, -0.04)), rh=L(p=(-0.92, 0.14, 0.04)), lf=foot(0.16, 0.12, -0.16, 60), rf=foot(-0.16, 0.18, -0.12, 60)))), (1.0, merge(G, L(off=(0, 0.0, 0), lh=L(p=(0.92, 0.12, 0.05)), rh=L(p=(-0.90, 0.26, -0.04)))))], 1.5, True, lag=dict(fore=0.05, hand=0.12))
UPD = pose(hips=(0, 0, 0), hipsR=(-6, 0, 0), spine=(-14, 0, 0), head=(-26, 0, 0), lh=L(p=(0.60, 0.74, 0.04), pole=(1, -0.6, -0.2), grip=0.05, splay=1), rh=L(p=(-0.60, 0.74, 0.04), pole=(-1, -0.6, -0.2), grip=0.05, splay=1), lf=foot(0.05, 0.16, 0.08, 44), rf=foot(-0.05, 0.26, -0.16, 50))
clip('updraft', [(0, UPD), (0.22, merge(UPD, L(lh=L(p=(0.54, 0.80, -0.04)), rh=L(p=(-0.66, 0.66, 0.10)), lf=foot(0.05, 0.22, 0.02, 44), rf=foot(-0.05, 0.20, -0.10, 50)))), (0.44, merge(UPD, L(lh=L(p=(0.66, 0.66, 0.10)), rh=L(p=(-0.54, 0.80, -0.04)))))], 0.66, True, lag=dict(fore=0.03, hand=0.07))
SIT = pose(off=(0, -0.545, 0), hipsR=(-4, 0, 0), spine=(8, 0, 0), head=(0, 0, 0), lf=foot(0.08, 0.57, 0.62, 0, 10, knee=(0.2, 1, 0.6)), rf=foot(-0.08, 0.57, 0.62, 0, -10, knee=(-0.2, 1, 0.6)), lh=L(p=(0.16, -0.66, 0.50), pole=(1, -0.3, -0.6), grip=0.3), rh=L(p=(-0.16, -0.66, 0.50), pole=(-1, -0.3, -0.6), grip=0.3))
clip('sit', [(0, SIT), (1.6, breathe(SIT, 1))], 3.2, True, lag=dict(head=0.1, hand=0.1))
# at the tiller: right hand back on it, left on the sheet, watching the luff
SAIL = merge(SIT, L(spine=(4, -20, 0), hipsR=(-4, -6, 0), head=(-6, 10, 0), rh=L(p=(-0.52, -0.62, -0.30), pole=(-0.8, 0.4, -0.6), wrist=(0, 0, 30), grip=0.9), lh=L(p=(0.10, -0.20, 0.70), pole=(1, -0.8, 0), grip=0.95)))
clip('sail', [(0, SAIL), (1.2, merge(SAIL, L(spine=(6, -16, 2), head=(-8, 16, 2), lh=L(p=(0.10, -0.26, 0.62))))), (2.4, merge(SAIL, L(spine=(2, -22, -2), head=(-4, 2, -2))))], 3.6, True, lag=dict(head=0.12, arm=0.1))
ZIP = pose(hips=(0, 0, 0), hipsR=(-10, 0, 0), spine=(-6, 0, 0), head=(-8, 0, 0), lh=L(p=(0.03, 0.80, 0.42), pole=(1, -0.5, -0.1), grip=1), rh=L(p=(-0.03, 0.80, 0.42), pole=(-1, -0.5, -0.1), grip=1), lf=foot(0.0, 0.30, 0.34, 20), rf=foot(0.0, 0.16, 0.14, 34))
clip('zip', [(0, ZIP), (0.6, merge(ZIP, L(hipsR=(-14, 4, 0), lf=foot(0, 0.36, 0.40, 18), rf=foot(0, 0.20, 0.20, 30))))], 1.2, True)
GR = pose(body=(46, 0, 0), hipsR=(4, -14, 0), spine=(-12, 20, 0), head=(-34, 0, 0), rh=L(p=(-0.02, 0.98, 0.18), pole=(-1, -0.2, -0.2), grip=1), lh=L(p=(0.34, -0.70, -0.30), pole=(0.8, 0.2, -1), grip=0.7), lf=foot(0, 0.30, 0.10, 44), rf=foot(0, 0.06, -0.26, 60))
clip('grapple', [(0, GR), (0.3, merge(GR, L(lh=L(p=(0.40, -0.62, -0.38)), rf=foot(0, 0.10, -0.32, 60))))], 0.6, True)

# ---- people ----------------------------------------------------------------------------------------
T0 = pose(STAND, lh=L(p=(0.16, -0.46, 0.44), pole=(0.9, -0.7, -0.5), wrist=(-14, 0, 40), grip=0.12), rh=L(p=(-0.18, -0.50, 0.42), pole=(-0.9, -0.7, -0.5), wrist=(-14, 0, 40), grip=0.12))
clip('talk', [(0, merge(STAND, L(rh=L(p=(-0.24, -0.62, 0.34), pole=(-0.9, -0.6, -0.6), wrist=(0, 0, 30), grip=0.25)))), (0.45, merge(T0, L(spine=(4, 4, 2), head=(4, 6, 3), rh=L(p=(-0.34, -0.28, 0.58), wrist=(-24, 0, 70), grip=0.05, splay=0.6)))), (0.85, merge(T0, L(spine=(2, 0, 0), head=(-4, 2, -2), rh=L(p=(-0.36, -0.34, 0.54), wrist=(-20, 0, 70), grip=0.05, splay=0.6)))),
              (1.35, merge(T0, L(spine=(5, -8, -3), head=(3, -6, -5), lh=L(p=(0.40, -0.24, 0.56), wrist=(-24, 0, 70), grip=0.05, splay=0.6), rh=L(p=(-0.40, -0.28, 0.54), wrist=(-24, 0, 70), grip=0.05, splay=0.6)))), (1.9, merge(T0, L(head=(-2, 0, 4)))), (2.5, merge(STAND, L(head=(4, 4, 0), rh=L(p=(-0.24, -0.62, 0.34), pole=(-0.9, -0.6, -0.6), grip=0.3)))),
              (3.0, merge(T0, L(spine=(-3, 6, 3), head=(-6, 8, 6), rh=L(p=(0.06, -0.30, 0.46), pole=(-1, -0.6, -0.2), wrist=(0, 0, 0), grip=0.9, point=1, thumb=0.7)))), (3.5, merge(T0, L(spine=(-3, 6, 3), head=(-4, 8, 7), rh=L(p=(0.06, -0.34, 0.44), pole=(-1, -0.6, -0.2), wrist=(0, 0, 0), grip=0.9, point=1, thumb=0.7))))], 4.2, True, lag=dict(head=0.06, arm=0.04, fore=0.07, hand=0.12))
CH = pose(hips=(0, -0.06, 0), hipsR=(0, 0, 0), spine=(-8, 0, 0), head=(-12, 0, 0), rh=L(p=(-0.18, 0.92, 0.12), pole=(-1, -0.2, 0.3), grip=1), lh=L(p=(0.22, -0.12, 0.52), pole=(0.9, -1, -0.3), grip=1), lf=foot(0.05, 0, 0.03, 4, 10), rf=foot(-0.05, 0, 0.0, 4, -10))
clip('cheer', [(0, merge(CH, L(hips=(0, -0.15, 0), hipsR=(10, 0, 0), spine=(14, -8, 0), head=(6, 0, 0), rh=L(p=(-0.30, -0.10, 0.50), pole=(-0.9, -1, -0.3))))), (0.18, merge(CH, L(hips=(0, 0.16, 0), lf=foot(0.02, 0.24, -0.10, 60), rf=foot(-0.04, 0.14, 0.06, 50)))), (0.34, merge(CH, L(hips=(0, 0.15, 0), lf=foot(0.02, 0.26, -0.14, 60), rf=foot(-0.04, 0.14, 0.04, 50)))), (0.52, merge(CH, L(hips=(0, -0.14, 0), spine=(8, 0, 0)))), (0.70, merge(CH, L(hips=(0, -0.03, 0))))], 0.95, True, lag=dict(head=0.03, hand=0.04))
WK = pose(STAND, hips=(0, -0.10, 0), hipsR=(18, 0, 0), spine=(26, 0, 0), head=(26, 0, 0), lh=L(p=(0.10, -0.55, 0.62), pole=(1, -0.3, -0.4), grip=0.7))
clip('work', [(0, merge(WK, L(rh=L(p=(-0.10, -0.10, 0.56), pole=(-1, -0.4, -0.4), grip=1)))), (0.22, merge(WK, L(spine=(34, 6, 0), rh=L(p=(0.02, -0.52, 0.66), pole=(-1, -0.4, -0.4), grip=1)))), (0.32, merge(WK, L(spine=(32, 5, 0), rh=L(p=(0.02, -0.46, 0.64), pole=(-1, -0.4, -0.4), grip=1))))], 0.7, True, lag=dict(head=0.04))

# ---- guns: up to the eye, both eyes open ---------------------------------------------------------------
AIMP = pose(hips=(0, -0.07, 0), hipsR=(2, -40, 0), spine=(4, -14, 0), head=(2, -4, 4), lf=foot(0.05, 0, 0.26, 0, 4), rf=foot(-0.12, 0, -0.18, 4, -50), rh=L(p=(0.16, 0.14, 0.76), pole=(-1, -0.7, 0), aim=(0.02, 0.02, 1), up=(0, 1, 0), grip=0.95), lh=L(p=(-0.34, 0.02, 0.76), pole=(0.7, -1, 0), grip=0.9), two=1, twoAt=-0.02)
AIML = merge(AIMP, L(rh=L(p=(0.02, -0.02, 0.50)), twoAt=0.62, spine=(4, -18, 0)))
clip('aim_pistol', [(0, AIMP), (1.2, bob(AIMP, -0.006, 0.8))], 2.4, True, lag=dict(arm=0.05)); clip('aim_long', [(0, AIML), (1.2, bob(AIML, -0.006, 0.8))], 2.4, True, lag=dict(arm=0.05))
def kick(b, k): return merge(b, L(spine=(b['spine'][0] - 10 * k, b['spine'][1] - 6 * k, 0), hips=(0, -0.07, -0.05 * k), head=(2 - 5 * k, -4, 4), rh=L(p=(b['rh']['p'][0], b['rh']['p'][1] + 0.10 * k, b['rh']['p'][2] - 0.20 * k), aim=(0.02, 0.02 + 0.42 * k, 1), up=(0, 1, 0))))
clip('shoot_pistol', [(0, AIMP), (0.05, kick(AIMP, 1)), (0.16, kick(AIMP, 0.35)), (0.34, AIMP)], marks=dict(wind=0.01, hit=0.05)); clip('shoot_long', [(0, AIML), (0.05, kick(AIML, 1.25)), (0.2, kick(AIML, 0.4)), (0.42, AIML)], marks=dict(wind=0.01, hit=0.05))

# ---- the sword: three cuts that run into one another ----------------------------------------------------
# lead foot out, back heel up: the lunge every cut lands in
def lunge(z=0.46, back=-0.44, yl=6, yr=-30, h=34): return dict(lf=foot(0.03, 0, z, 0, yl), rf=foot(-0.08, 0, back, h, yr, toe=h * 0.85))
def lunge_r(z=0.46, back=-0.44, h=34): return dict(rf=foot(-0.03, 0, z, 0, -6), lf=foot(0.08, 0, back, h, 28, toe=h * 0.85))
S1W = pose(hips=(-0.03, -0.12, -0.10), hipsR=(0, -38, 0), spine=(-4, -44, -4), head=(4, 6, 0), lf=foot(0.03, 0.05, 0.26, -8, 6), rf=foot(-0.10, 0, -0.30, 6, -40),
           rh=L(p=(-0.62, 0.50, -0.26), pole=(-1, -0.4, -0.2), aim=(-0.20, 0.62, -0.75), grip=1), lh=L(p=(0.05, -0.08, 0.80), pole=(0.8, -1, 0), grip=0.15, splay=0.6))
S1M = pose(hips=(0.0, -0.17, 0.06), hipsR=(10, -4, 0), spine=(12, 6, 0), head=(4, 0, 0), **lunge(0.44, -0.40), rh=L(p=(-0.30, 0.10, 0.92), pole=(-1, -0.8, 0), aim=(-0.62, 0.30, 0.72), grip=1), lh=L(p=(0.50, -0.30, 0.30), pole=(0.8, -0.6, -0.6), grip=0.3))
S1H = pose(hips=(0.03, -0.20, 0.12), hipsR=(14, 22, 0), spine=(18, 40, 4), head=(4, -6, 0), **lunge(), rh=L(p=(0.52, -0.42, 0.52), pole=(-0.8, -0.9, 0.2), aim=(0.88, -0.36, 0.30), grip=1), lh=L(p=(0.46, -0.52, -0.42), pole=(0.7, 0.2, -1), grip=0.6))
S1F = merge(S1H, L(hips=(0.04, -0.21, 0.13), hipsR=(12, 28, 0), spine=(16, 48, 6), rh=L(p=(0.60, -0.26, 0.30), pole=(-0.6, -1, 0.4), aim=(0.74, 0.10, -0.66)), lh=L(p=(0.50, -0.46, -0.50))))
clip('sword_1', [(0, pose(READY)), (0.12, S1W), (0.17, S1M), (0.22, S1H), (0.32, S1F), (0.40, merge(S1F, L(spine=(15, 46, 6)))), (0.62, READY)], marks=dict(wind=0.12, hit=0.22, hold=0.36), lag=dict(torso=0.008, arm=0.012, fore=0.016, hand=0.022))
# the backhand: he steps through on the right foot and it comes round level
S2W = pose(hips=(0.02, -0.17, 0.02), hipsR=(6, 34, 0), spine=(8, 50, 0), head=(4, -4, 0), rf=foot(-0.03, 0.10, 0.10, 10, 0), lf=foot(0.08, 0, -0.10, 12, 28, toe=10), rh=L(p=(0.62, -0.06, 0.20), pole=(-0.5, -1, 0.5), aim=(0.50, 0.14, -0.85), grip=1), lh=L(p=(0.20, -0.30, 0.56), pole=(1, -0.5, -0.2), grip=0.5))
S2M = pose(hips=(0.0, -0.19, 0.10), hipsR=(8, 0, 0), spine=(8, 4, 0), head=(4, 0, 0), **lunge_r(0.42, -0.40), rh=L(p=(0.0, 0.0, 0.94), pole=(-1, -0.8, 0), aim=(0.56, 0.06, 0.82), grip=1), lh=L(p=(0.50, -0.30, 0.10), pole=(0.8, -0.6, -0.6), grip=0.4))
S2H = pose(hips=(-0.03, -0.19, 0.12), hipsR=(8, -26, 0), spine=(4, -42, -4), head=(2, 6, 0), **lunge_r(), rh=L(p=(-0.84, 0.12, 0.40), pole=(-0.5, -1, -0.2), aim=(-0.92, 0.24, 0.28), grip=1), lh=L(p=(0.62, -0.20, -0.36), pole=(0.6, -0.4, -1), grip=0.4))
S2F = merge(S2H, L(hipsR=(6, -32, 0), spine=(-2, -50, -6), rh=L(p=(-0.72, 0.46, -0.08), pole=(-1, -0.6, -0.2), aim=(-0.62, 0.62, -0.48)), lh=L(p=(0.36, -0.10, 0.56), pole=(1, -0.8, 0))))
clip('sword_2', [(0, merge(S1F, L(rf=foot(-0.06, 0.05, -0.20, 30, -10)))), (0.10, S2W), (0.15, S2M), (0.20, S2H), (0.30, S2F), (0.38, merge(S2F, L(spine=(-3, -48, -6)))), (0.62, READY)], marks=dict(wind=0.10, hit=0.20, hold=0.34), lag=dict(torso=0.008, arm=0.012, fore=0.016, hand=0.022))
# and the finisher: off the ground, both hands, everything he has
S3W = pose(hips=(0, 0.22, 0.02), hipsR=(-14, -10, 0), spine=(-22, -10, 0), head=(4, 0, 0), lf=foot(0.02, 0.46, 0.34, 20), rf=foot(-0.04, 0.34, -0.30, 70), rh=L(p=(-0.02, 0.84, -0.30), pole=(-1, 0.2, 0.5), aim=(0.06, 0.05, -1), grip=1), lh=L(p=(0.0, 0.8, -0.2), pole=(1, 0.2, 0.5), grip=1), two=1, twoAt=-0.18)
S3M = pose(hips=(0, 0.05, 0.10), hipsR=(12, 0, 0), spine=(14, 0, 0), head=(8, 0, 0), lf=foot(0.02, 0.10, 0.52, -6), rf=foot(-0.05, 0.10, -0.36, 60), rh=L(p=(0.10, 0.55, 0.76), pole=(-1, -0.2, 0.2), aim=(0.02, 0.72, 0.70), grip=1), lh=L(pole=(1, -0.2, 0.2), grip=1), two=1, twoAt=-0.18)
S3H = pose(hips=(0, -0.36, 0.14), hipsR=(26, 0, 0), spine=(38, 6, 0), head=(-2, 0, 0), **lunge(0.56, -0.58, h=50), rh=L(p=(0.24, -0.52, 0.66), pole=(-1, -0.4, -0.2), aim=(0.06, -0.42, 0.90), grip=1), lh=L(pole=(1, -0.4, -0.2), grip=1), two=1, twoAt=-0.18)
clip('sword_3', [(0, merge(S2F, L(hips=(-0.02, -0.24, 0.02)))), (0.18, S3W), (0.24, S3M), (0.30, S3H), (0.36, merge(S3H, L(hips=(0, -0.38, 0.14), spine=(42, 6, 0)))), (0.52, merge(S3H, L(hips=(0, -0.35, 0.13), spine=(36, 5, 0)))), (0.68, pose(READY, hips=(0, -0.20, 0.04), spine=(16, -6, 0), rh=L(p=(-0.18, -0.60, 0.52), aim=(0.05, -0.1, 1)))), (0.86, READY)], marks=dict(wind=0.18, hit=0.30, hold=0.46), lag=dict(torso=0.008, arm=0.010, fore=0.014, hand=0.020))


def spin(name, turns, wind, act, rec, low):
    """a whirl on the ball of the left foot, the blade at arm's length"""
    W = pose(body=(0, -34, 0), hips=(0, -0.20, 0), hipsR=(8, -20, 0), spine=(10, -44, 0), head=(2, 20, 0), lf=foot(0.05, 0, 0.18, 0, 0), rf=foot(-0.14, 0, -0.18, 12, -30, toe=10), rh=L(p=(-0.60, -0.10, -0.50), pole=(-1, -0.4, 0.2), aim=(-0.4, 0.10, -0.9), grip=1), lh=L(p=(-0.10, -0.10, 0.76), pole=(0.9, -1, 0), grip=0.4))
    M = pose(hips=(0, -0.16 - low, 0), hipsR=(6, 0, -5), spine=(6, 20, -6), head=(0, 24, 0), lf=foot(-0.04, 0, 0.02, 22, toe=20), rf=foot(-0.26, 0.12, -0.10, 34, -30), rh=L(p=(-0.93, -0.10, 0.18), pole=(-0.4, -1, -0.2), aim=(-0.96, 0.02, -0.20), grip=1), lh=L(p=(0.80, 0.0, 0.10), pole=(0.4, -1, -0.4), grip=0.3))
    n = int(turns * 4); ks = [(0, READY), (wind, W)]
    for i in range(1, n): ks.append((wind + act * i / n, merge(M, L(body=(0, 360 * turns * i / n, 0)))))
    E = pose(body=(0, 360 * turns, 0), hips=(0.02, -0.24, 0.04), hipsR=(10, 20, 0), spine=(12, 40, 0), head=(2, 0, 0), **lunge(0.36, -0.40), rh=L(p=(0.50, -0.24, 0.56), pole=(-0.8, -0.9, 0.2), aim=(0.90, -0.05, -0.30), grip=1), lh=L(p=(0.60, -0.30, -0.44), pole=(0.6, 0, -1), grip=0.4))
    ks += [(wind + act, E), (wind + act + rec * 0.4, merge(E, L(spine=(10, 46, 0)))), (wind + act + rec, merge(READY, L(body=(0, 360 * turns, 0))))]
    clip(name, ks, marks=dict(wind=wind, hit=wind + act, hold=wind + act + rec * 0.4), lag=dict(arm=0.012, fore=0.016, hand=0.022))


spin('sword_spin', 1, 0.20, 0.20, 0.40, 0.0); spin('sword_whirl', 2, 0.14, 0.34, 0.36, 0.06)
# the breaking wave: wound right down to the ground, then hauled up and across
WVW = pose(hips=(-0.05, -0.32, -0.06), hipsR=(16, -44, 0), spine=(24, -46, 0), head=(-2, 20, 0), lf=foot(0.05, 0, 0.30, 0, 0), rf=foot(-0.16, 0, -0.30, 14, -46, toe=12), rh=L(p=(-0.60, -0.62, -0.34), pole=(-1, 0.2, -0.3), aim=(-0.55, -0.20, -0.80), grip=1), lh=L(p=(-0.10, -0.40, 0.70), pole=(1, -0.6, 0), grip=0.4))
WVH = pose(hips=(0.03, -0.12, 0.14), hipsR=(-2, 28, 0), spine=(-14, 40, 0), head=(-4, -4, 0), **lunge(0.44, -0.48), rh=L(p=(0.42, 0.62, 0.52), pole=(-0.8, -0.8, 0.4), aim=(0.62, 0.74, 0.20), grip=1), lh=L(p=(0.60, -0.36, -0.44), pole=(0.6, 0, -1), grip=0.4))
clip('sword_wave', [(0, READY), (0.22, WVW), (0.27, pose(WVH, hips=(0, -0.22, 0.06), hipsR=(8, -6, 0), spine=(6, 0, 0), rh=L(p=(-0.20, -0.20, 0.92), pole=(-1, -0.6, 0), aim=(-0.4, -0.1, 0.9)))), (0.33, WVH), (0.50, merge(WVH, L(spine=(-16, 44, 0)))), (0.78, READY)], marks=dict(wind=0.22, hit=0.33, hold=0.48), lag=dict(arm=0.012, fore=0.016, hand=0.022))

# ---- the anchor: it swings him as much as he swings it --------------------------------------------------
TW = dict(two=1, twoAt=0.34)
A1W = pose(hips=(-0.06, -0.18, -0.10), hipsR=(4, -44, 0), spine=(-2, -52, -6), head=(4, 24, 0), lf=foot(0.05, 0.04, 0.24, -10, 0), rf=foot(-0.14, 0, -0.30, 4, -48), rh=L(p=(-0.52, -0.02, -0.40), pole=(-1, -0.6, 0), aim=(-0.62, 0.24, -0.74), grip=1), lh=L(pole=(0.3, -1, 0.3), grip=1), **TW)
A1M = pose(hips=(0, -0.20, 0.0), hipsR=(8, 0, 0), spine=(10, -8, 0), head=(4, 0, 0), **lunge(0.42, -0.34, h=14), rh=L(p=(-0.12, -0.12, 0.82), pole=(-1, -0.8, 0), aim=(-0.46, -0.02, 0.88), grip=1), lh=L(pole=(0.8, -1, 0), grip=1), **TW)
A1H = pose(hips=(0.06, -0.22, 0.08), hipsR=(10, 34, 4), spine=(10, 50, 6), head=(4, -14, 0), **lunge(0.44, -0.40, h=30), rh=L(p=(0.60, -0.12, 0.50), pole=(-0.8, -0.9, 0.2), aim=(0.90, 0.04, 0.42), grip=1), lh=L(pole=(0.4, -0.8, -0.8), grip=1), **TW)
A1F = merge(A1H, L(hips=(0.10, -0.20, 0.06), hipsR=(6, 50, 6), spine=(4, 62, 10), rh=L(p=(0.66, 0.10, 0.22), pole=(-0.6, -1, 0.4), aim=(0.66, 0.40, -0.62)), rf=foot(-0.02, 0.0, -0.30, 46, -4, toe=40)))
clip('anchor_1', [(0, pose(READY, rh=L(p=(-0.16, -0.50, 0.44), aim=(-0.3, 0.1, 0.94)), **TW)), (0.26, A1W), (0.34, A1M), (0.41, A1H), (0.54, A1F), (0.66, merge(A1F, L(spine=(4, 58, 8)))), (0.92, READY)], marks=dict(wind=0.26, hit=0.41, hold=0.62), lag=dict(torso=0.02, arm=0.035, fore=0.04, hand=0.05))
A2W = pose(hips=(0, 0.02, -0.10), hipsR=(-14, 0, 0), spine=(-30, 0, 0), head=(2, 0, 0), lf=foot(0.05, 0.10, 0.30, -10), rf=foot(-0.08, 0, -0.22, 10, -20), rh=L(p=(-0.02, 0.80, -0.30), pole=(-1, 0.2, 0.5), aim=(0, -0.10, -1), grip=1), lh=L(pole=(1, 0.2, 0.5), grip=1), **TW)
A2M = pose(hips=(0, 0.02, 0.04), hipsR=(4, 0, 0), spine=(-4, 0, 0), head=(4, 0, 0), lf=foot(0.04, 0.06, 0.42, -8), rf=foot(-0.08, 0, -0.28, 40, -20, toe=36), rh=L(p=(0.10, 0.72, 0.56), pole=(-1, -0.2, 0.2), aim=(0, 0.86, 0.50), grip=1), lh=L(pole=(1, -0.2, 0.2), grip=1), **TW)
A2H = pose(hips=(0, -0.38, 0.10), hipsR=(30, 0, 0), spine=(46, 0, 0), head=(-6, 0, 0), **lunge(0.46, -0.48, h=46), rh=L(p=(0.22, -0.46, 0.68), pole=(-1, -0.2, 0), aim=(0, -0.46, 0.88), grip=1), lh=L(pole=(1, -0.2, 0), grip=1), **TW)
clip('anchor_2', [(0, merge(A1F, L(hips=(0.06, -0.24, 0)))), (0.32, A2W), (0.38, A2M), (0.44, A2H), (0.50, merge(A2H, L(hips=(0, -0.33, 0.08), spine=(38, 0, 0), rh=L(p=(0.22, -0.38, 0.68), aim=(0, -0.38, 0.92))))), (0.60, A2H), (0.80, A2H), (1.10, READY)], marks=dict(wind=0.32, hit=0.44, hold=0.72), lag=dict(torso=0.015, arm=0.025, fore=0.03, hand=0.036))
AUW = pose(hips=(-0.05, -0.38, -0.06), hipsR=(20, -40, 0), spine=(30, -40, 0), head=(-4, 30, 0), lf=foot(0.05, 0, 0.28), rf=foot(-0.16, 0, -0.28, 10, -46, toe=8), rh=L(p=(-0.44, -0.80, -0.24), pole=(-1, 0.3, -0.3), aim=(-0.4, -0.22, -0.88), grip=1), lh=L(pole=(0.6, -0.6, 0.6), grip=1), **TW)
AUH = pose(hips=(0.02, 0.10, 0.10), hipsR=(-14, 10, 0), spine=(-30, 20, 0), head=(-18, 0, 0), lf=foot(0.03, 0, 0.16, 40, toe=36), rf=foot(-0.05, 0.10, -0.26, 60), rh=L(p=(0.14, 0.86, 0.36), pole=(-1, -0.4, 0.4), aim=(0.10, 0.92, -0.36), grip=1), lh=L(pole=(1, -0.4, 0.4), grip=1), **TW)
clip('anchor_up', [(0, READY), (0.30, AUW), (0.37, pose(AUH, hips=(0, -0.18, 0.06), hipsR=(8, 0, 0), spine=(4, 0, 0), rh=L(p=(-0.06, -0.36, 0.86), aim=(-0.1, -0.1, 0.98)))), (0.44, AUH), (0.58, merge(AUH, L(hips=(0.02, 0.06, 0.06), spine=(-34, 22, 0), rh=L(aim=(0.10, 0.60, -0.80))))), (0.74, merge(AUH, L(hips=(0, -0.14, 0.02), spine=(-14, 14, 0), lf=foot(0.03, 0, 0.18), rf=foot(-0.08, 0, -0.22, 10, -20)))), (1.0, READY)], marks=dict(wind=0.30, hit=0.44, hold=0.70), lag=dict(torso=0.015, arm=0.025, fore=0.03, hand=0.036))
# out of the sky with it
ADW = merge(A2W, L(hips=(0, 0.04, 0), hipsR=(-20, 0, 0), spine=(-34, 0, 0), lf=foot(0.05, 0.50, 0.24, 40), rf=foot(-0.05, 0.42, -0.10, 60)))
clip('anchor_drop', [(0, merge(A2W, L(hips=(0, -0.2, 0), spine=(10, 0, 0)))), (0.35, ADW), (0.45, A2H), (0.60, A2H), (0.95, READY)], marks=dict(wind=0.35, hit=0.45, hold=0.70))

# ---- the trident: long, quick, from the back foot -------------------------------------------------------
TT = dict(two=1, twoAt=0.92)
T1W = pose(hips=(-0.03, -0.16, -0.12), hipsR=(2, -44, 0), spine=(2, -26, 0), head=(4, 4, 0), lf=foot(0.05, 0.03, 0.26, -8, 0), rf=foot(-0.12, 0, -0.30, 4, -50), rh=L(p=(-0.34, -0.34, -0.30), pole=(-1, 0.4, -0.6), aim=(0.06, 0.08, 1), grip=1), lh=L(pole=(0.6, -1, 0), grip=0.9), **TT)
T1H = pose(hips=(0.02, -0.24, 0.18), hipsR=(12, 14, 0), spine=(14, 34, 0), head=(2, -4, 0), **lunge(0.58, -0.56, h=44), rh=L(p=(0.20, 0.02, 0.96), pole=(-1, -0.8, 0), aim=(0.03, 0.02, 1), grip=1), lh=L(p=(0.50, -0.42, -0.54), pole=(0.7, 0.2, -1), grip=0.4), two=0, twoAt=0.6)
clip('trident_1', [(0, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT)), (0.10, T1W), (0.145, merge(T1H, L(hips=(0, -0.20, 0.06), hipsR=(8, -10, 0), spine=(8, 4, 0), rh=L(p=(-0.02, -0.16, 0.50)), two=0.6, lh=L(p=(0.4, -0.2, 0.3))))), (0.19, T1H), (0.26, merge(T1H, L(hips=(0.02, -0.24, 0.20), rh=L(p=(0.20, 0.02, 0.98))))), (0.36, merge(T1W, L(hips=(0, -0.17, 0), **lunge(0.44, -0.40)))), (0.50, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT))], lock=True, marks=dict(wind=0.10, hit=0.19, hold=0.30), lag=dict(torso=0.006, arm=0.010, fore=0.012, hand=0.014))
# the second goes in high, over the guard, off the other foot
T2W = pose(hips=(0.0, -0.12, -0.08), hipsR=(0, -34, 0), spine=(-10, -34, 0), head=(6, 10, 0), rf=foot(-0.04, 0.10, 0.06, 10, -16), lf=foot(0.08, 0, -0.10, 6, 16), rh=L(p=(-0.46, 0.40, -0.40), pole=(-1, -0.3, -0.2), aim=(0.10, -0.12, 1), grip=1), lh=L(p=(0.10, 0.20, 0.80), pole=(0.8, -1, 0), grip=0.3), two=0, twoAt=0.8)
T2H = pose(hips=(0, -0.24, 0.18), hipsR=(16, 6, 0), spine=(24, 28, 0), head=(0, -2, 0), **lunge_r(0.56, -0.56, h=46), rh=L(p=(0.12, 0.16, 0.94), pole=(-1, -0.5, 0), aim=(0.02, -0.14, 1), grip=1), lh=L(p=(0.56, -0.34, -0.50), pole=(0.6, 0.2, -1), grip=0.5), two=0, twoAt=0.8)
clip('trident_2', [(0, merge(T1W, L(hips=(0, -0.17, 0), **lunge(0.40, -0.36)))), (0.10, T2W), (0.19, T2H), (0.27, merge(T2H, L(hips=(0, -0.24, 0.20)))), (0.50, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT))], lock=True, marks=dict(wind=0.10, hit=0.19, hold=0.30), lag=dict(torso=0.006, arm=0.010, fore=0.012, hand=0.014))
T3W = merge(A1W, L(two=1, twoAt=0.55, rh=L(p=(-0.60, 0.10, -0.34), aim=(-0.80, 0.16, -0.56)), hips=(-0.04, -0.14, -0.06)))
T3H = merge(A1H, L(two=1, twoAt=0.55, rh=L(p=(0.52, -0.16, 0.60), aim=(0.96, -0.10, 0.10)), spine=(10, 44, 4)))
clip('trident_3', [(0, T1W), (0.16, T3W), (0.22, merge(A1M, L(two=1, twoAt=0.55))), (0.28, T3H), (0.40, merge(T3H, L(spine=(8, 52, 4), rh=L(aim=(0.80, 0.0, -0.58))))), (0.50, merge(T3H, L(spine=(8, 50, 4), rh=L(aim=(0.82, 0.0, -0.54))))), (0.74, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT))], marks=dict(wind=0.16, hit=0.28, hold=0.44), lag=dict(torso=0.01, arm=0.016, fore=0.02, hand=0.026))
SKW = merge(T1W, L(hips=(-0.04, -0.32, -0.16), hipsR=(14, -48, 0), spine=(12, -30, 0), rf=foot(-0.12, 0, -0.34, 10, -50, toe=8)))
SKH = merge(T1H, L(hips=(0.02, -0.34, 0.26), hipsR=(26, 14, 0), spine=(22, 34, 0), head=(-8, -4, 0), **lunge(0.66, -0.72, h=56)))
clip('trident_skewer', [(0, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT)), (0.20, SKW), (0.28, SKH), (0.36, merge(SKH, L(hips=(0.02, -0.35, 0.29)))), (0.54, merge(SKH, L(hips=(0.02, -0.33, 0.27)))), (0.80, pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT))], lock=True, marks=dict(wind=0.20, hit=0.34, hold=0.50), lag=dict(torso=0.008, arm=0.012, fore=0.014, hand=0.016))
CSW = pose(hips=(0, -0.22, -0.02), hipsR=(10, -14, 0), spine=(22, -10, 0), head=(14, 0, 0), lf=foot(0.08, 0, 0.14, 0, 12), rf=foot(-0.12, 0, -0.14, 0, -24), rh=L(p=(-0.12, -0.24, 0.52), pole=(-1, -0.8, 0), aim=(0.04, 0.96, 0.24), up=(0, 0.2, -1), grip=1), lh=L(p=(0.30, -0.40, 0.40), pole=(1, -0.6, -0.2), grip=0.2, splay=1))
CSH = pose(hips=(0, 0.05, 0.03), hipsR=(-6, 0, 0), spine=(-18, 0, 0), head=(-26, 0, 0), lf=foot(0.08, 0, 0.12, 20, 12, toe=18), rf=foot(-0.12, 0, -0.12, 28, -24, toe=26), rh=L(p=(-0.10, 0.97, 0.08), pole=(-1, -0.4, 0.2), aim=(0, 1, 0.04), up=(0, 0.1, -1), grip=1), lh=L(p=(0.66, -0.46, -0.20), pole=(0.6, -0.2, -1), grip=0.05, splay=1))
clip('trident_cast', [(0, READY), (0.24, CSW), (0.36, CSH), (0.60, merge(CSH, L(hips=(0, 0.04, 0.03), spine=(-20, 0, 0)))), (0.90, READY)], marks=dict(wind=0.24, hit=0.36, hold=0.56), lag=dict(head=0.03, hand=0.01))

# ---- the big moves (feel lane): each weapon ends a fight, answers a miss and comes out swinging in its own way ------
#   sword    ends: sinks with the blade at his left hip as if it were sheathed, draws it up through the foe, and stands
#            tall with it on his shoulder.  answers: slides in on one knee, blade level.  comes out: over the shoulder, a high turn
#   anchor   ends: a hammer-thrower's whole turn, up, and buries it.  answers: leaps turning with it, up under the chin
#            comes out: hauled off his back and down on one knee
#   trident  ends: up with the points down and all his weight on the shaft, a fisherman's strike.  answers: flies at them
#            behind the points.  comes out: a fencer's reach off one leg, then a twirl of the shaft
def turn(p, deg): return merge(p, L(body=(p.get('body', (0, 0, 0))[0], deg, 0)))
FSW = pose(hips=(0.02, -0.40, -0.06), hipsR=(20, 36, 0), spine=(24, 44, 0), head=(-12, -50, 0), rf=foot(-0.05, 0, 0.26, 0, 4), lf=foot(0.12, 0, -0.30, 30, 40, toe=26),
           rh=L(p=(0.56, -0.56, 0.16), pole=(-0.5, -1, 0.5), aim=(0.34, -0.06, -0.94), grip=1), lh=L(p=(-0.02, -0.74, 0.24), pole=(1, -0.2, -0.4), grip=0.8))
FSM = pose(hips=(0.0, -0.34, 0.16), hipsR=(14, 6, 0), spine=(14, 8, 0), head=(0, 0, 0), **lunge_r(0.56, -0.60, h=48), rh=L(p=(0.06, -0.10, 0.97), pole=(-1, -0.8, 0), aim=(0.40, 0.10, 0.91), grip=1), lh=L(p=(0.60, -0.40, -0.20), pole=(0.7, -0.4, -1), grip=0.2, splay=0.6))
FSH = pose(hips=(-0.02, -0.28, 0.22), hipsR=(2, -24, 0), spine=(-10, -40, -4), head=(-4, 10, 0), **lunge_r(0.60, -0.66, h=50), rh=L(p=(-0.60, 0.62, 0.50), pole=(-0.6, -1, -0.2), aim=(-0.52, 0.80, 0.30), grip=1), lh=L(p=(0.74, -0.30, -0.50), pole=(0.6, -0.2, -1), grip=0.1, splay=0.8))
FSR = pose(hips=(0.02, -0.03, 0.02), hipsR=(-2, -20, 3), spine=(-7, -14, 5), head=(-5, 14, -5), rf=foot(-0.04, 0, 0.16, 0, -14), lf=foot(0.08, 0, -0.14, 6, 26), rh=L(p=(-0.16, -0.28, 0.44), pole=(-0.9, -0.9, 0), aim=(-0.10, 0.42, -0.90), grip=1), lh=L(p=(0.24, -0.66, 0.02), pole=(1, 0, -0.7), grip=0.7))
clip('sword_finisher', [(0, READY), (0.22, FSW), (0.28, merge(FSW, L(hips=(0.02, -0.43, -0.07), spine=(27, 48, 0)))), (0.36, FSM), (0.41, FSH), (0.54, merge(FSH, L(hips=(-0.02, -0.25, 0.22), spine=(-14, -44, -4), rh=L(p=(-0.62, 0.70, 0.20), aim=(-0.40, 0.70, -0.60))))), (0.74, FSR), (0.92, merge(FSR, L(spine=(-8, -15, 5)))), (1.14, READY)],
     marks=dict(wind=0.28, hit=0.41, hold=0.92), lag=dict(torso=0.008, arm=0.010, fore=0.014, hand=0.020))
CKW = pose(hips=(-0.04, -0.34, -0.04), hipsR=(12, -40, 0), spine=(18, -44, 0), head=(-4, 40, 0), **lunge(0.30, -0.36, h=40), rh=L(p=(-0.80, -0.20, -0.42), pole=(-1, 0.1, -0.2), aim=(-0.62, 0.04, -0.78), grip=1), lh=L(p=(0.10, -0.20, 0.72), pole=(0.9, -1, 0), grip=0.2))
CKM = pose(hips=(0.0, -0.46, 0.14), hipsR=(6, -4, 0), spine=(10, 4, 0), head=(-4, 0, 0), **lunge(0.52, -0.40, h=70), rh=L(p=(-0.20, -0.12, 0.96), pole=(-1, -0.8, 0), aim=(-0.50, 0.02, 0.86), grip=1), lh=L(p=(0.56, -0.20, 0.10), pole=(0.8, -0.6, -0.6), grip=0.2))
CKH = pose(hips=(0.03, -0.50, 0.20), hipsR=(4, 24, 0), spine=(4, 42, 6), head=(0, -16, 0), **lunge(0.62, -0.34, h=76), rh=L(p=(0.66, -0.12, 0.62), pole=(-0.8, -0.9, 0.2), aim=(0.96, 0.05, 0.10), grip=1), lh=L(p=(0.80, -0.06, -0.44), pole=(0.6, -0.1, -1), grip=0.1, splay=0.8))
clip('sword_counter', [(0, READY), (0.10, CKW), (0.17, CKM), (0.22, CKH), (0.36, merge(CKH, L(hips=(0.03, -0.51, 0.24), spine=(2, 50, 8), rh=L(p=(0.62, 0.06, 0.30), aim=(0.74, 0.24, -0.62))))), (0.46, merge(CKH, L(hips=(0.03, -0.44, 0.20), spine=(4, 48, 6), rh=L(p=(0.60, 0.04, 0.32), aim=(0.74, 0.20, -0.62))))), (0.68, READY)],
     marks=dict(wind=0.10, hit=0.22, hold=0.44), lag=dict(torso=0.008, arm=0.012, fore=0.016, hand=0.022))
DRW = pose(body=(0, -20, 0), hips=(0, -0.08, -0.04), hipsR=(-4, -26, 0), spine=(-12, -34, 0), head=(6, 30, 0), lf=foot(0.05, 0.04, 0.22, 0, 0), rf=foot(-0.10, 0, -0.18, 14, -30, toe=10), rh=L(p=(-0.24, 0.66, -0.42), pole=(-1, 0.4, 0.2), aim=(0.30, 0.30, -0.90), grip=1), lh=L(p=(0.0, -0.10, 0.80), pole=(0.9, -1, 0), grip=0.2, splay=0.6))
DRM = pose(hips=(0, 0.02, 0), hipsR=(0, 0, -6), spine=(-2, 20, -8), head=(4, 24, 0), lf=foot(-0.04, 0.02, 0.02, 34, toe=30), rf=foot(-0.30, 0.24, -0.14, 44, -30), rh=L(p=(-0.88, 0.36, 0.20), pole=(-0.4, -1, -0.2), aim=(-0.92, 0.34, -0.16), grip=1), lh=L(p=(0.86, 0.10, 0.06), pole=(0.4, -1, -0.4), grip=0.1, splay=0.7))
DRE = pose(hips=(0.03, -0.26, 0.06), hipsR=(10, 22, 0), spine=(12, 42, 0), head=(2, -4, 0), **lunge(0.44, -0.46), rh=L(p=(0.56, -0.34, 0.56), pole=(-0.8, -0.9, 0.2), aim=(0.92, -0.22, -0.20), grip=1), lh=L(p=(0.60, -0.30, -0.44), pole=(0.6, 0, -1), grip=0.4))
clip('sword_swap', [(0, READY), (0.12, DRW), (0.18, turn(DRM, 90)), (0.23, turn(DRM, 190)), (0.28, turn(merge(DRM, L(hips=(0, -0.08, 0.02), rh=L(p=(-0.70, 0.10, 0.62), aim=(-0.80, 0.04, 0.55)))), 290)), (0.34, turn(DRE, 360)), (0.48, turn(merge(DRE, L(spine=(10, 47, 0))), 360)), (0.70, turn(READY, 360))],
     marks=dict(wind=0.12, hit=0.34, hold=0.46), lag=dict(arm=0.012, fore=0.016, hand=0.022))

HT = pose(hips=(0.04, -0.22, -0.02), hipsR=(-6, 0, 4), spine=(-10, 0, 4), head=(4, 10, 0), lf=foot(0.02, 0, 0.12, 16, toe=14), rf=foot(-0.10, 0.03, -0.12, 30, -20, toe=20), rh=L(p=(-0.10, -0.06, 0.96), pole=(-1, -0.7, 0), aim=(-0.10, 0.10, 0.99), grip=1), lh=L(pole=(1, -0.7, 0), grip=1), **TW)
AFU = merge(A2W, L(hips=(0, 0.24, 0.0), hipsR=(-18, 0, 0), spine=(-32, 0, 0), head=(8, 0, 0), lf=foot(0.05, 0.50, 0.24, 30), rf=foot(-0.06, 0.40, -0.26, 66)))
AFH = merge(A2H, L(hips=(0, -0.50, 0.14), hipsR=(34, 0, 0), spine=(52, 0, 0), head=(-14, 0, 0), **lunge(0.40, -0.44, h=74), rh=L(p=(0.22, -0.54, 0.64), aim=(0, -0.42, 0.90))))
clip('anchor_finisher', [(0, pose(READY, rh=L(p=(-0.16, -0.50, 0.44), aim=(-0.3, 0.1, 0.94)), **TW)), (0.09, merge(A1W, L(hips=(-0.04, -0.28, -0.08)))), (0.16, turn(HT, 90)), (0.22, turn(HT, 190)), (0.28, turn(HT, 290)), (0.34, turn(merge(HT, L(hips=(0, -0.30, 0), hipsR=(14, 0, 0), spine=(16, 0, 0), rh=L(p=(0.0, -0.40, 0.80), aim=(0, -0.2, 0.98)))), 360)),
                         (0.45, turn(AFU, 360)), (0.51, turn(merge(A2M, L(hips=(0, 0.10, 0.06), lf=foot(0.04, 0.24, 0.40, 0), rf=foot(-0.08, 0.20, -0.30, 60))), 360)), (0.57, turn(AFH, 360)), (0.64, turn(merge(AFH, L(hips=(0, -0.45, 0.12), spine=(46, 0, 0))), 360)), (0.74, turn(AFH, 360)), (0.98, turn(merge(AFH, L(head=(-24, 0, 0))), 360)), (1.32, turn(READY, 360))],
     marks=dict(wind=0.34, hit=0.57, hold=0.96), lag=dict(torso=0.012, arm=0.022, fore=0.026, hand=0.032))
ACW = merge(AUW, L(hips=(-0.05, -0.44, -0.04), spine=(34, -46, 0)))
ACM = pose(hips=(0, -0.02, 0.08), hipsR=(2, 0, 0), spine=(-6, 0, 0), head=(0, 0, 0), lf=foot(0.03, 0.06, 0.18, 44, toe=36), rf=foot(-0.05, 0.10, -0.16, 60), rh=L(p=(-0.02, -0.10, 0.96), pole=(-1, -0.4, 0), aim=(0, 0.20, 0.98), grip=1), lh=L(pole=(1, -0.4, 0), grip=1), **TW)
ACT = merge(AUH, L(hips=(0.02, 0.34, 0.06), hipsR=(-8, 0, 0), spine=(-22, 10, 0), lf=foot(0.03, 0.36, 0.10, 60), rf=foot(-0.05, 0.56, 0.02, 50)))
clip('anchor_counter', [(0, READY), (0.14, ACW), (0.22, ACM), (0.28, turn(ACT, 90)), (0.36, turn(ACT, 230)), (0.44, turn(merge(ACT, L(hips=(0, 0.20, 0.04), rh=L(aim=(0.10, 0.60, -0.80)))), 330)), (0.54, turn(merge(AUH, L(hips=(0, -0.24, 0.02), hipsR=(10, 0, 0), spine=(4, 8, 0), lf=foot(0.05, 0, 0.24), rf=foot(-0.10, 0, -0.26, 16, -26, toe=12), rh=L(p=(0.0, 0.10, 0.60), aim=(0.1, 0.72, -0.60)))), 360)), (0.86, turn(READY, 360))],
     marks=dict(wind=0.14, hit=0.28, hold=0.56), lag=dict(torso=0.012, arm=0.02, fore=0.024, hand=0.03))
ASW = merge(A2W, L(hips=(0.03, -0.02, -0.08), hipsR=(-10, 24, 0), spine=(-22, 30, 0), head=(2, -30, 0), rh=L(p=(0.26, 0.70, -0.30), aim=(0.30, -0.10, -0.94))))
ASM = merge(A2M, L(hipsR=(6, 8, 0), spine=(0, 8, 0), rh=L(p=(0.16, 0.66, 0.62), aim=(0.16, 0.84, 0.50))))
ASH = merge(A2H, L(hips=(-0.03, -0.50, 0.10), hipsR=(24, -20, 0), spine=(38, -22, -4), head=(-10, 20, 0), **lunge(0.44, -0.36, h=78), rh=L(p=(-0.06, -0.60, 0.66), aim=(-0.24, -0.46, 0.84))))
clip('anchor_swap', [(0, READY), (0.20, ASW), (0.27, ASM), (0.33, ASH), (0.40, merge(ASH, L(hips=(-0.03, -0.46, 0.09), spine=(33, -20, -4)))), (0.50, ASH), (0.66, ASH), (0.94, READY)], marks=dict(wind=0.20, hit=0.33, hold=0.58), lag=dict(torso=0.015, arm=0.025, fore=0.03, hand=0.036))

TRI0 = pose(READY, rh=L(p=(-0.22, -0.50, 0.20), aim=(0.08, 0.10, 1)), **TT)
TFC = merge(TRI0, L(hips=(0, -0.38, -0.02), hipsR=(20, 0, 0), spine=(24, 0, 0), head=(-14, 0, 0), rh=L(p=(-0.24, 0.10, 0.36), aim=(0.02, 0.50, 0.86))))
TFU = pose(hips=(0, 0.30, 0.02), hipsR=(-14, 0, 0), spine=(-26, 0, 0), head=(18, 0, 0), lf=foot(0.04, 0.52, 0.14, 50), rf=foot(-0.05, 0.42, -0.24, 72), rh=L(p=(-0.12, 0.92, 0.10), pole=(-1, 0.2, 0.2), aim=(0.02, -0.40, 0.92), grip=1), lh=L(pole=(1, 0, 0.2), grip=1), two=1, twoAt=0.40)
TFM = merge(TFU, L(hips=(0, 0.08, 0.10), hipsR=(10, 0, 0), spine=(10, 0, 0), head=(8, 0, 0), lf=foot(0.04, 0.20, 0.36, 10), rf=foot(-0.06, 0.18, -0.34, 66), rh=L(p=(0.0, 0.50, 0.74), aim=(0.0, -0.62, 0.78))))
TFH = pose(hips=(0, -0.34, 0.20), hipsR=(28, 0, 0), spine=(36, 0, 0), head=(-10, 0, 0), **lunge(0.52, -0.62, h=58), rh=L(p=(0.10, -0.24, 0.78), pole=(-1, -0.2, 0), aim=(0.0, -0.66, 0.75), grip=1), lh=L(pole=(1, -0.2, 0), grip=1), two=1, twoAt=0.40)
def twirl(b, k): return merge(b, L(two=0, twoAt=0.4, lh=L(p=(0.40, -0.40, 0.20), pole=(0.8, -0.6, -0.6), grip=0.4), rh=L(p=(-0.42, -0.20, 0.60), pole=(-1, -0.7, 0), aim=(-0.12, math.sin(math.radians(k)), math.cos(math.radians(k))))))
clip('trident_finisher', [(0, TRI0), (0.14, TFC), (0.30, TFU), (0.37, TFM), (0.42, TFH), (0.49, merge(TFH, L(hips=(0, -0.38, 0.22), spine=(41, 0, 0)))), (0.68, merge(TFH, L(hips=(0, -0.36, 0.20), head=(-20, 0, 0)))), (0.82, merge(TFH, L(hips=(0, -0.20, -0.02), hipsR=(6, -10, 0), spine=(8, -10, 0), rh=L(p=(-0.10, -0.20, 0.50), aim=(0, -0.30, 0.95))))), (1.10, TRI0)],
     lock=True, marks=dict(wind=0.30, hit=0.42, hold=0.70), lag=dict(torso=0.010, arm=0.012, fore=0.014, hand=0.016))
TCW = merge(T1W, L(hips=(-0.03, -0.30, -0.10), hipsR=(12, -44, 0)))
TCH = pose(hips=(0.02, 0.06, 0.24), hipsR=(44, 12, 0), spine=(18, 32, 0), head=(-34, -6, 0), lf=foot(0.03, 0.40, -0.44, 74), rf=foot(-0.05, 0.22, -0.72, 78), rh=L(p=(0.18, 0.34, 0.92), pole=(-1, -0.8, 0), aim=(0.03, 0.02, 1), grip=1), lh=L(p=(0.62, -0.50, -0.50), pole=(0.7, 0.2, -1), grip=0.2, splay=0.6), two=0, twoAt=0.6)
clip('trident_counter', [(0, TRI0), (0.10, TCW), (0.16, merge(TCH, L(hips=(0, -0.10, 0.14), hipsR=(28, -4, 0), spine=(12, 14, 0), rh=L(p=(0.0, -0.05, 0.60))))), (0.21, TCH), (0.30, merge(TCH, L(hips=(0.02, 0.02, 0.26), rh=L(p=(0.18, 0.34, 0.94))))), (0.40, merge(SKH, L(hips=(0.02, -0.36, 0.22)))), (0.66, TRI0)],
     lock=True, marks=dict(wind=0.10, hit=0.21, hold=0.40), lag=dict(torso=0.006, arm=0.010, fore=0.012, hand=0.014))
TSH = pose(hips=(0.02, -0.10, 0.26), hipsR=(40, 16, 0), spine=(12, 34, 0), head=(-24, -8, 0), lf=foot(0.02, 0, 0.30, 0, 4), rf=foot(-0.06, 0.52, -0.80, 86, -10), rh=L(p=(0.18, 0.22, 0.95), pole=(-1, -0.8, 0), aim=(0.02, 0.0, 1), grip=1), lh=L(p=(0.66, -0.20, -0.56), pole=(0.7, 0.2, -1), grip=0.1, splay=0.8), two=0, twoAt=0.6)
TSO = merge(TRI0, L(hips=(0, -0.14, 0.04), spine=(4, 0, 0)))
clip('trident_swap', [(0, READY), (0.11, merge(DRW, L(two=0, twoAt=0.6, rh=L(p=(-0.40, 0.44, -0.40), aim=(0.06, 0.10, 0.99))))), (0.17, merge(TSH, L(hips=(0, -0.12, 0.12), hipsR=(24, 0, 0), rf=foot(-0.06, 0.20, -0.56, 70), rh=L(p=(0.0, 0.10, 0.55))))), (0.23, TSH), (0.36, merge(TSH, L(hips=(0.02, -0.12, 0.28)))),
                      (0.46, twirl(TSO, 60)), (0.52, twirl(TSO, 170)), (0.58, twirl(TSO, 280)), (0.66, twirl(TSO, 360)), (0.80, TRI0)], lock=True, marks=dict(wind=0.11, hit=0.23, hold=0.38), lag=dict(torso=0.006, arm=0.010, fore=0.012, hand=0.014))

# ---- in the story's scenes and in talk (src/render/chars/heroV3.ts `act`) --------------------------------
SK = Skeleton(); SV = Solver(SK)
def hands(p, **at):
    """the same pose with a hand on a place in his own space (m, root at the feet): lh=(x, y, z), rh=..."""
    p = merge(p, {})
    for h, q in at.items():
        S = 'L' if h == 'lh' else 'R'
        for _ in range(8):              # the shoulder rises with the hand, so it is walked in
            W, X, B = SV.torso(p); SV.arm(p, S, W, X, B); v = B.T @ (np.asarray(q, float) - X['arm' + S]) / SK.arm; p[h] = dict(p[h], p=tuple(v), follow=0.0)
    return p
def sob(a, f=5.2):
    """shoulders that shake, laughing or crying: `a` how much at t"""
    def post(t, p, arms):
        k = a(t) * (0.5 + 0.5 * math.sin(t * f * 2 * math.pi)); p['spine'] = np.asarray(p['spine'], float) + np.array([2.4 * k, 0, 0]); p['head'] = np.asarray(p['head'], float) + np.array([-1.6 * k, 0, 0]); p['hips'] = np.asarray(p['hips'], float) + np.array([0, -0.006 * k, 0])
    return post
def open_(s, x, y, z, g=0.05): return L(p=(s * x, y, z), pole=(s * 0.9, -0.7, -0.5), wrist=(-24, 0, 70), grip=g, splay=0.7)
# "You said supper!": it all comes out of both arms at once, and then he has to see to his eyes
PL = pose(STAND, hips=(0, -0.03, 0.05), hipsR=(6, 0, 0), spine=(8, 0, 0), head=(-10, 0, 0), lf=foot(0.05, 0, 0.16, yaw=10), rf=foot(-0.03, 0, -0.08, 6, -14, toe=6), lh=open_(1, 0.52, -0.30, 0.56), rh=open_(-1, 0.52, -0.28, 0.56))
WIPE = hands(merge(PL, L(hips=(0, -0.05, 0.01), spine=(14, -4, 0), head=(16, -6, -4), rh=L(pole=(-1, -0.5, 0.1), wrist=(30, 0, 0), grip=0.8), lh=L(p=(0.16, -0.80, 0.24), pole=(0.6, -0.2, -1), wrist=(0, 0, 0), grip=0.6))), rh=(-0.03, 1.47, 0.20))
clip('plead', [(0, STAND), (0.16, merge(STAND, L(hips=(0, -0.05, 0), spine=(-6, 0, 0), lh=open_(1, 0.24, -0.62, 0.34, 0.3), rh=open_(-1, 0.24, -0.62, 0.34, 0.3)))), (0.42, PL), (0.85, merge(PL, L(head=(-6, 5, 4), lh=open_(1, 0.56, -0.40, 0.50), rh=open_(-1, 0.56, -0.38, 0.50)))), (1.35, merge(PL, L(head=(-8, -4, -3)))),
                (1.95, WIPE), (2.45, hands(merge(WIPE, L(head=(12, 6, 2))), rh=(0.04, 1.47, 0.19))), (2.95, merge(PL, L(spine=(6, 0, 0), head=(-6, 2, 2), lh=open_(1, 0.30, -0.62, 0.40, 0.25), rh=open_(-1, 0.30, -0.60, 0.40, 0.25)))), (3.8, merge(PL, L(spine=(3, 0, 0), head=(-7, 0, 0), lh=open_(1, 0.22, -0.74, 0.30, 0.3), rh=open_(-1, 0.22, -0.74, 0.30, 0.3))))],
     lag=dict(head=0.05, fore=0.03, hand=0.07), post=sob(lambda t: min(1, max(0, (t - 0.9) / 0.5))))
# the crown: both hands up to the rim of it on his toes, his weight under it, and up and off
def rim(y, z, x=0.27, **k): return hands(pose(STAND, **{**dict(hips=(0, -0.01, 0.05), hipsR=(0, 0, 0), spine=(-3, 0, 0), head=(-20, 0, 0), lf=foot(0.03, 0, 0.12, 16, 6, toe=16), rf=foot(-0.03, 0, -0.10, 26, -8, toe=26), lh=L(pole=(1, -0.4, -0.2), wrist=(0, 0, 0), grip=0.6), rh=L(pole=(-1, -0.4, -0.2), wrist=(0, 0, 0), grip=0.6)), **k}), lh=(x, y, z), rh=(-x, y, z))
low = rim(1.72, 0.42, hips=(0, -0.10, 0.03), spine=(6, 0, 0), lf=foot(0.03, 0, 0.14, 0, 6), rf=foot(-0.03, 0, -0.12, 10, -10, toe=10))
clip('take_crown', [(0, merge(STAND, L(lh=open_(1, 0.22, -0.74, 0.30, 0.3), rh=open_(-1, 0.22, -0.74, 0.30, 0.3)))), (0.5, rim(1.50, 0.34, 0.32)), (0.95, rim(1.76, 0.42)), (1.5, low), (2.0, merge(low, L(head=(-24, 4, 3)))), (2.35, low), (2.75, rim(1.90, 0.30, hips=(0, 0.03, 0.02), spine=(-10, 0, 0), head=(-26, 0, 0)))], lag=dict(head=0.05), post=sob(lambda t: 0.8 if 1.0 < t < 2.5 else 0, 7))
# and nothing in his hands: he comes down off his toes and goes to her
clip('to_her', [(0, rim(1.90, 0.30, hips=(0, 0.03, 0.02), spine=(-10, 0, 0), head=(-26, 0, 0))), (0.35, rim(1.45, 0.45, 0.30, hips=(0, -0.04, 0.02), spine=(6, 0, 0), head=(-4, 0, 0))), (0.8, hands(pose(STAND, hips=(0, -0.10, 0.06), hipsR=(8, 0, 0), spine=(14, 0, 0), head=(-6, 0, 0), lf=foot(0.04, 0, 0.18, yaw=8), rf=foot(-0.04, 0, -0.12, 10, -12, toe=10), lh=L(pole=(1, -0.7, -0.2), wrist=(-10, 0, 40), grip=0.15), rh=L(pole=(-1, -0.7, -0.2), wrist=(-10, 0, 40), grip=0.15)), lh=(0.19, 1.24, 0.46), rh=(-0.19, 1.24, 0.46)))], lag=dict(head=0.05))
NEAR = hands(pose(STAND, hips=(0, -0.10, 0.06), hipsR=(8, 0, 0), spine=(14, 0, 0), head=(-6, 0, 0), lf=foot(0.04, 0, 0.18, yaw=8), rf=foot(-0.04, 0, -0.12, 10, -12, toe=10), lh=L(pole=(1, -0.7, -0.2), wrist=(-10, 0, 40), grip=0.15), rh=L(pole=(-1, -0.7, -0.2), wrist=(-10, 0, 40), grip=0.15)), lh=(0.19, 1.24, 0.46), rh=(-0.19, 1.24, 0.46))
clip('by_her', [(0, NEAR), (1.2, breathe(merge(NEAR, L(head=(-3, 3, 4))), 1)), (2.4, breathe(NEAR, 0))], 3.4, True, lag=dict(head=0.1))
# something moves under the floor: he is round and low before he knows it
clip('floor_moves', [(0, STAND), (0.18, pose(READY, rh=L(p=(-0.40, -0.40, 0.30), aim=None, pole=(-0.9, -0.6, -0.6), wrist=(-20, 0, 40), grip=0.1, splay=0.7), lh=L(p=(0.42, -0.36, 0.34), wrist=(-20, 0, 40), grip=0.1, splay=0.7), head=(14, 0, 0))), (1.0, pose(READY, hips=(0.02, -0.13, 0), rh=L(p=(-0.44, -0.40, 0.26), aim=None, pole=(-0.9, -0.6, -0.6), wrist=(-20, 0, 40), grip=0.1, splay=0.7), lh=L(p=(0.46, -0.38, 0.28), wrist=(-20, 0, 40), grip=0.1, splay=0.7), head=(18, -20, 0))), (2.2, pose(READY, hips=(-0.02, -0.12, 0), rh=L(p=(-0.42, -0.42, 0.28), aim=None, pole=(-0.9, -0.6, -0.6), wrist=(-20, 0, 40), grip=0.15, splay=0.6), lh=L(p=(0.44, -0.40, 0.30), wrist=(-20, 0, 40), grip=0.15, splay=0.6), head=(10, 24, 0)))], lag=dict(head=0.0, hand=0.06))
# fists on a wall of water
WL = lambda y, sp, hd, dz=0.0: hands(pose(STAND, hips=(0, -0.05, 0.10), hipsR=(8, 0, 0), spine=(sp, 0, 0), head=(hd, 0, 0), lf=foot(0.04, 0, 0.22, yaw=6), rf=foot(-0.04, 0, -0.26, 26, -10, toe=26), lh=L(pole=(1, -0.8, 0), wrist=(-50, 0, 0), grip=0.05, splay=0.6), rh=L(pole=(-1, -0.8, 0), wrist=(0, 0, 0), grip=0.95)), lh=(0.20, y, 0.50), rh=(-0.20, y + 0.05, 0.50 - dz))
clip('wall', [(0, WL(1.38, 8, -8)), (0.22, WL(1.40, 4, -10, 0.20)), (0.34, WL(1.36, 12, -6)), (0.60, WL(1.40, 5, -10, 0.18)), (0.72, WL(1.36, 12, -6)), (1.5, WL(1.33, 14, 2)), (2.4, WL(1.36, 10, -6))], 3.2, True, lag=dict(head=0.04))
# the floor of the sea: down on a knee with no breath, then with it, and then he sees what is over him
KN = pose(hips=(0, -0.46, 0.02), hipsR=(20, 0, 0), spine=(30, 0, 0), head=(38, 0, 0), lf=foot(0.05, 0, 0.36, 0, 8), rf=foot(-0.05, 0, -0.34, 66, -6, toe=60), lh=L(p=(0.14, -0.62, 0.55), pole=(1, 0, -0.5), wrist=(0, 0, 20), grip=0.3), rh=L(p=(0.10, -0.34, 0.40), pole=(-1, -0.6, 0), wrist=(20, 0, 0), grip=0.15))
UPW = pose(STAND, hips=(0, -0.02, -0.02), hipsR=(-4, 0, 0), spine=(-8, 0, 0), head=(-34, 6, 0), lh=L(p=(0.30, -0.80, 0.18), wrist=(-10, 0, 50), grip=0.1, splay=0.6), rh=L(p=(-0.30, -0.80, 0.16), wrist=(-10, 0, 50), grip=0.1, splay=0.6))
clip('gasp', [(0, KN), (0.5, merge(KN, L(spine=(22, 0, 0), head=(24, 0, 0)))), (0.95, KN), (1.35, merge(KN, L(spine=(14, 0, 0), head=(0, 0, 0)))), (1.9, merge(KN, L(spine=(16, 0, 0), head=(4, -18, 0)))), (2.4, merge(KN, L(spine=(12, 0, 0), head=(-6, 14, 0)))), (3.0, pose(STAND, hips=(0, -0.22, 0.04), hipsR=(18, 0, 0), spine=(18, 0, 0), head=(4, 0, 0), lf=foot(0.05, 0, 0.28, 0, 10), rf=foot(-0.04, 0, -0.16, 30, -8, toe=30))), (3.6, merge(STAND, L(rh=hands(merge(STAND, L(rh=L(pole=(-1, -0.7, 0), grip=0.1))), rh=(0.0, 1.20, 0.17))['rh']))), (4.4, UPW), (5.0, merge(UPW, L(head=(-36, -6, 0))))], lag=dict(head=0.03, hand=0.06), post=sob(lambda t: 1.4 if t < 3 else 0.4, 1.3))
# his sister, at last: arms round her, his cheek on her
HG = hands(pose(STAND, hips=(0, -0.01, 0.03), hipsR=(5, 0, 0), spine=(5, 0, 0), head=(6, -34, -12), lf=foot(0.05, 0, 0.02, 0, 12), rf=foot(-0.05, 0, -0.12, 14, -10, toe=14), lh=L(pole=(1, -0.5, 0), wrist=(40, 0, 0), grip=0.2), rh=L(pole=(-1, -0.5, 0), wrist=(40, 0, 0), grip=0.2)), lh=(-0.03, 1.10, 0.43), rh=(0.05, 1.22, 0.43))
def hg(p, d): return hands(p, lh=(-0.03, 1.10 + d, 0.43), rh=(0.05, 1.22 + d, 0.43))
clip('hug', [(0, HG), (1.2, hg(merge(HG, L(spine=(4, 0, 1), head=(4, -36, -14))), 0.006)), (2.5, hg(merge(HG, L(hips=(-0.010, -0.014, 0.03), spine=(7, 0, -1), head=(8, -32, -11))), -0.004)), (3.7, hg(merge(HG, L(spine=(4, 0, 0))), 0.006))], 5.0, True, lag=dict(head=0.1), post=sob(lambda t: 0.25, 1.0))
# on the log beside somebody (+X, his left, is where she sits): he turns to her and says it, and laughs
SN = merge(SIT, L(spine=(6, 24, 4), hipsR=(-4, 8, 0), head=(-4, 44, 4), lh=L(p=(0.30, -0.44, 0.50), pole=(1, -0.4, -0.5), wrist=(-14, 0, 50), grip=0.12, splay=0.5)))
clip('sit_say', [(0, SN), (0.5, merge(SN, L(spine=(10, 26, 6), head=(0, 46, 8), lh=L(p=(0.42, -0.28, 0.52))))), (1.1, merge(SN, L(spine=(4, 22, 2), head=(-6, 42, 0)))), (1.8, merge(SN, L(spine=(8, 25, 5), head=(-2, 45, 7), lh=L(p=(0.36, -0.34, 0.54)))))], 2.8, True, lag=dict(head=0.05, hand=0.1))
# on the ray's back: down on his haunches, one foot well ahead, both fists on her harness, looking where they go
RD = pose(hips=(0, -0.43, -0.06), hipsR=(30, 0, 0), spine=(18, 0, 0), head=(-38, 0, 0), lf=foot(0.13, 0, 0.26, 0, 14, knee=(0.5, 0.3, 1)), rf=foot(-0.13, 0, -0.30, 42, -12, toe=38, knee=(-0.4, 0, 1)), lh=L(pole=(1, -0.3, -0.5), wrist=(0, 0, 0), grip=0.95), rh=L(pole=(-1, -0.3, -0.5), wrist=(0, 0, 0), grip=0.95))
def rd(p): return hands(p, lh=(0.17, 0.34, 0.62), rh=(-0.17, 0.34, 0.62))
clip('ride', [(0, rd(RD)), (0.9, rd(merge(RD, L(hips=(0, -0.40, -0.04), spine=(14, 0, 0), head=(-36, 0, 0)))))], 1.8, True, lag=dict(head=0.08))
# in talk: yes; and who knows
clip('nod', [(0, STAND), (0.18, merge(STAND, L(head=(-7, 4, 2)))), (0.42, merge(STAND, L(head=(14, 4, 2), spine=(4, 5, 4)))), (0.64, merge(STAND, L(head=(-1, 4, 2)))), (0.86, merge(STAND, L(head=(9, 4, 2), spine=(3, 5, 4)))), (1.2, STAND)], lag=dict(hand=0.1))
SHR = merge(STAND, L(head=(2, -4, 12), spine=(-2, 0, 0), lh=L(p=(0.42, -0.52, 0.44), pole=(0.9, -0.5, -0.7), wrist=(-24, 0, 80), grip=0.05, splay=0.7, shrug=16), rh=L(p=(-0.42, -0.52, 0.44), pole=(-0.9, -0.5, -0.7), wrist=(-24, 0, 80), grip=0.05, splay=0.7, shrug=16)))
clip('shrug', [(0, STAND), (0.30, SHR), (0.85, merge(SHR, L(head=(-2, 4, 9)))), (1.4, STAND)], lag=dict(head=0.04, hand=0.08))

# ---- bare hands and throwing (tricks, tools) ------------------------------------------------------------
clip('punch', [(0, READY), (0.10, pose(READY, hipsR=(4, -40, 0), spine=(4, -30, 0), rh=L(p=(-0.28, -0.24, 0.10), aim=None, grip=1))), (0.17, pose(READY, hips=(0, -0.16, 0.10), hipsR=(10, 10, 0), spine=(12, 36, 0), **lunge(), rh=L(p=(0.24, 0.05, 0.95), pole=(-1, -0.8, 0), aim=None, wrist=(0, 0, 60), grip=1), lh=L(p=(0.16, -0.2, 0.36), pole=(1, -0.8, -0.2), grip=1))), (0.40, READY)], marks=dict(wind=0.10, hit=0.17, hold=0.24))
clip('throw', [(0, STAND), (0.16, pose(hips=(-0.02, -0.12, -0.10), hipsR=(-4, -40, 0), spine=(-12, -40, 0), head=(0, 10, 0), lf=foot(0.03, 0.14, 0.36, -10), rf=foot(-0.10, 0, -0.26, 0, -44), rh=L(p=(-0.50, 0.44, -0.44), pole=(-1, -0.2, 0.1), grip=0.8), lh=L(p=(0.10, 0.10, 0.80), pole=(0.8, -1, 0), grip=0.1))), (0.28, pose(hips=(0.02, -0.18, 0.14), hipsR=(14, 14, 0), spine=(26, 36, 0), head=(0, -4, 0), **lunge(), rh=L(p=(0.24, -0.12, 0.90), pole=(-1, -0.6, 0), grip=0.05), lh=L(p=(0.50, -0.50, -0.30), pole=(0.7, 0.2, -1), grip=0.4))), (0.58, STAND)], marks=dict(wind=0.16, hit=0.28, hold=0.36), lag=dict(torso=0.01, arm=0.02, fore=0.03, hand=0.045))

# ---- in the water with a blade: no ground to push on, so the legs scissor against the cut ----------------
SWB = dict(body=(38, 0, 0), head=(-22, 0, 0))
def scis(k): return dict(lf=foot(0.04, 0.14, 0.34 * k - 0.05, 50), rf=foot(-0.04, 0.14, -0.34 * k - 0.05, 50))
clip('swim_cut_1', [(0, merge(HV, L(rh=L(p=(-0.4, -0.2, 0.4), aim=(0.1, 0.5, 0.8), grip=1)))), (0.12, pose(**SWB, hipsR=(0, -26, 0), spine=(-8, -46, 0), **scis(-1), rh=L(p=(-0.60, 0.56, -0.16), pole=(-1, -0.4, 0), aim=(-0.3, 0.7, -0.6), grip=1), lh=L(p=(0.2, 0.1, 0.78), pole=(0.8, -1, 0), grip=0.1, splay=1))),
                    (0.24, pose(**SWB, hipsR=(6, 26, 0), spine=(20, 46, 0), **scis(1), rh=L(p=(0.50, -0.36, 0.60), pole=(-0.8, -0.9, 0.2), aim=(0.88, -0.30, 0.34), grip=1), lh=L(p=(0.70, -0.20, -0.40), pole=(0.6, 0, -1), grip=0.2))), (0.40, pose(**SWB, hipsR=(6, 32, 0), spine=(18, 52, 0), **scis(0.8), rh=L(p=(0.58, -0.22, 0.36), pole=(-0.6, -1, 0.4), aim=(0.76, 0.06, -0.62), grip=1), lh=L(p=(0.70, -0.20, -0.40), pole=(0.6, 0, -1), grip=0.2))), (0.70, merge(HV, L(rh=L(p=(-0.4, -0.2, 0.4), aim=(0.1, 0.5, 0.8), grip=1))))], marks=dict(wind=0.12, hit=0.24, hold=0.40), tags=dict(water=True))
clip('swim_cut_2', [(0, pose(**SWB, hipsR=(6, 32, 0), spine=(18, 52, 0), **scis(0.8), rh=L(p=(0.58, -0.22, 0.36), pole=(-0.6, -1, 0.4), aim=(0.76, 0.06, -0.62), grip=1))), (0.10, pose(**SWB, hipsR=(6, 34, 0), spine=(12, 54, 0), **scis(1), rh=L(p=(0.60, -0.06, 0.26), pole=(-0.6, -1, 0.4), aim=(0.6, 0.1, -0.8), grip=1), lh=L(p=(0.3, -0.2, 0.5), pole=(1, -0.6, 0), grip=0.3))),
                    (0.22, pose(**SWB, hipsR=(0, -26, 0), spine=(-6, -46, 0), **scis(-1), rh=L(p=(-0.84, 0.14, 0.36), pole=(-0.5, -1, -0.2), aim=(-0.92, 0.26, 0.26), grip=1), lh=L(p=(0.66, 0.0, 0.40), pole=(0.6, -1, 0), grip=0.1, splay=1))), (0.40, pose(**SWB, hipsR=(0, -30, 0), spine=(-8, -50, 0), **scis(-0.8), rh=L(p=(-0.72, 0.42, 0.0), pole=(-1, -0.6, -0.2), aim=(-0.6, 0.6, -0.5), grip=1), lh=L(p=(0.5, 0.0, 0.6), pole=(0.6, -1, 0), grip=0.1))), (0.70, merge(HV, L(rh=L(p=(-0.4, -0.2, 0.4), aim=(0.1, 0.5, 0.8), grip=1))))], marks=dict(wind=0.10, hit=0.22, hold=0.40), tags=dict(water=True))
clip('swim_thrust', [(0, merge(HV, L(rh=L(p=(-0.3, -0.4, 0.2), aim=(0.05, 0.2, 1), grip=1)))), (0.12, pose(body=(54, 0, 0), head=(-36, 0, 0), hipsR=(20, -20, 0), spine=(18, -40, 0), lf=foot(0.03, 0.40, 0.20, 40), rf=foot(-0.03, 0.40, 0.10, 40), rh=L(p=(-0.40, 0.10, -0.30), pole=(-1, 0, -0.6), aim=(0.05, 0.80, 0.60), grip=1), lh=L(p=(0.1, 0.5, 0.7), pole=(0.8, -1, 0), grip=0.3))),
                     (0.22, pose(body=(78, 0, 0), head=(-52, 0, 0), hipsR=(0, 10, 0), spine=(-4, 30, 0), lf=foot(0.02, 0.03, -0.04, 68), rf=foot(-0.02, 0.03, -0.10, 68), rh=L(p=(0.10, 0.94, 0.24), pole=(-1, -0.4, 0.2), aim=(0.02, 0.97, 0.22), grip=1), lh=L(p=(0.40, -0.72, -0.20), pole=(0.7, 0.2, -1), grip=0.2))), (0.36, pose(body=(78, 0, 0), head=(-52, 0, 0), hipsR=(0, 10, 0), spine=(-4, 30, 0), lf=foot(0.02, 0.05, 0.02, 68), rf=foot(-0.02, 0.05, -0.14, 68), rh=L(p=(0.10, 0.94, 0.24), pole=(-1, -0.4, 0.2), aim=(0.02, 0.97, 0.22), grip=1), lh=L(p=(0.40, -0.72, -0.20), pole=(0.7, 0.2, -1), grip=0.2))),
                     (0.66, merge(HV, L(rh=L(p=(-0.3, -0.4, 0.2), aim=(0.05, 0.2, 1), grip=1))))], marks=dict(wind=0.12, hit=0.22, hold=0.36), tags=dict(water=True))


# a pointed foot makes the leg longer: in the air and the water the ball is let down by what the ankle gives it
PT = 0.145
def pointed(f):
    a = math.radians(max(0.0, f['r'][0])); x, y, z = f['p']
    return dict(f, p=(x, y - PT * math.sin(a), z - PT * (1 - math.cos(a))))
for c in C:
    if c.tags.get('water') or c.name in ('glide', 'updraft', 'ride', 'grapple', 'tread'):
        c.keys = [(t, dict(p, lf=pointed(p['lf']), rf=pointed(p['rf']))) for t, p in c.keys]
    if c.name == 'dead': c.floor = True

CLIPS = C
