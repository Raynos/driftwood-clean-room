"""clips_folk.py: how the villagers stand, walk, work, cheer and sit (V3, lane hero), each on their own bones.

A person here is a way of standing, a trade, and a page of numbers; the clips are made from those by the same few hands
(`stand`, `trade`, `glad`), so two people who both keep a stall still do it at their own height and their own pace.
"""
import math

import numpy as np

from clips_cast import PEOPLE, Person
from clips_hero import L, breathe, foot
from pose import merge, pose

WALK = dict(speed=1.35, cyc=0.98, duty=0.61, lift=0.11, lean=3, bounce=0.012, sink=0.028, yaw=7, arms=((0.10, -0.86, 0.30), (0.17, -0.91, -0.22)), back=0.05, kick=34, toeoff=34, reach=0.46, strike=-16, width=0.02, roll=4, over=0.03, fist=0.4)


def stand(P, how, w=0.140, d=0.120):
    """`w` how far out the hip is, `d` how far forward the belly (m)"""
    b = P.sk.b; py, cy = b['pelvis_y'], b['chest_y']; two = L(lf=foot(0.02, 0, 0.02, yaw=16), rf=foot(-0.02, 0, 0.0, yaw=-18))
    low = lambda s, x=0.24, y=-0.90, z=0.10, g=0.4: L(p=(s * x, y, z), pole=(s * 0.8, 0, -1), wrist=(6, 0, s * 8), grip=g)
    lean = pose(hips=(0.045, -0.016, 0), hipsR=(0, 5, 5), spine=(2, -4, -7), head=(2, -3, 5), lf=foot(0.0, 0, -0.01, yaw=10), rf=foot(-0.06, 0, 0.12, yaw=-22))
    if how == 'hip':          # a hand on the hip and the weight on one leg
        return P.hands(merge(lean, L(lh=low(1, 0.20), rh=L(p=(-0.24, -0.62, 0.02), pole=(-1, 0.1, -0.55), wrist=(34, 0, 20), grip=0.45))), rh=(-w + 0.005, py + 0.020, 0.040))
    if how == 'hips':         # both of them: this had better be good
        return P.hands(merge(pose(hips=(0, -0.016, 0), hipsR=(-2, 0, 0), spine=(-3, 0, 0), head=(3, 0, 0), **two), L(lh=L(pole=(1, 0.1, -0.55), wrist=(34, 0, -20), grip=0.45), rh=L(pole=(-1, 0.1, -0.55), wrist=(34, 0, 20), grip=0.45))), lh=(w - 0.005, py + 0.020, 0.035), rh=(-w + 0.005, py + 0.020, 0.035))
    if how == 'folded':       # hands together in front
        return P.hands(merge(pose(hips=(0, -0.020, 0), hipsR=(-2, 0, 0), spine=(-2, 0, 0), head=(4, 0, 0), **two), L(lh=L(pole=(1, -0.1, -0.5), wrist=(24, 0, 10), grip=0.35), rh=L(pole=(-1, -0.1, -0.5), wrist=(24, 0, 10), grip=0.35))), lh=(0.055, py + 0.030, d + 0.050), rh=(-0.050, py + 0.050, d + 0.066))
    if how == 'behind':       # straight as a mast, hands behind the back
        return P.hands(merge(pose(hips=(0, -0.010, 0), hipsR=(-3, 0, 0), spine=(-4, 0, 0), head=(2, 0, 0), lf=foot(0.03, 0, 0.02, yaw=14), rf=foot(-0.03, 0, 0, yaw=-14)), L(lh=L(pole=(1, 0.1, -0.2), wrist=(0, 0, 0), grip=0.5), rh=L(pole=(-1, 0.1, -0.2), wrist=(0, 0, 0), grip=0.5))), lh=(0.045, py + 0.050, -d - 0.045), rh=(-0.035, py + 0.070, -d - 0.060))
    if how == 'stoop':        # shoulders forward, arms hung before him
        return pose(hips=(0, -0.024, -0.010), hipsR=(4, 0, 0), spine=(18, 0, 0), head=(-8, 0, 0), **two, lh=low(1, 0.26, -0.90, 0.20), rh=low(-1, 0.26, -0.90, 0.22))
    if how == 'slack':        # asleep on his feet: all on one hip, the head going
        return merge(lean, L(spine=(9, -4, -8), head=(12, -4, 8), lh=low(1, 0.20, -0.93, 0.12, 0.3), rh=low(-1, 0.22, -0.92, 0.14, 0.3)))
    if how == 'shy':          # knees together, hands to the chest
        return P.hands(merge(pose(hips=(0, -0.026, 0), hipsR=(2, 0, 0), spine=(8, 0, 0), head=(6, 0, 5), lf=foot(-0.015, 0, 0.02, yaw=-4), rf=foot(0.015, 0, -0.01, yaw=6)), L(lh=L(pole=(1, -0.6, -0.4), wrist=(20, 0, 0), grip=0.6), rh=L(pole=(-1, -0.6, -0.4), wrist=(20, 0, 0), grip=0.6))), lh=(0.030, cy - 0.020, d + 0.045), rh=(-0.030, cy - 0.005, d + 0.050))
    if how == 'perky':        # up on the balls of the feet, elbows out
        return pose(hips=(0, -0.022, 0.01), hipsR=(2, 0, 0), spine=(-4, 0, 0), head=(-4, 0, -4), lf=foot(0.05, 0, 0.04, yaw=20), rf=foot(-0.05, 0, -0.01, yaw=-20), lh=low(1, 0.36, -0.80, 0.16, 0.6), rh=low(-1, 0.36, -0.80, 0.18, 0.6))
    return pose(hips=(0.012, -0.018, 0), hipsR=(0, 2, 1), spine=(1, -2, -1), head=(2, -1, 1), **two, lh=low(1), rh=low(-1))


def trade(P, S, kind, w=0.140, d=0.120):
    """what they do all day, as one loop called `work`"""
    b = P.sk.b; cy, py = b['chest_y'], b['pelvis_y']; k = P.sk.arm / 0.50; c = P.clip; fore = L(lh=L(pole=(1, -0.45, -0.3), wrist=(10, 0, 0), grip=0.5), rh=L(pole=(-1, -0.45, -0.3), wrist=(10, 0, 0), grip=0.75)); B = lambda **q: merge(merge(S, fore), L(**q)); H = P.hands
    if kind == 'paint':       # head on one side; dab, dab, a long stroke, and back to see
        A = lambda x, y, z, t=0: H(B(spine=(2, -6, 0), head=(4, -4, 9 + t), hipsR=(0, -8, 3)), lh=(0.13, cy - 0.10, 0.27 * k), rh=(x, cy + y, z * k))
        return c('work', [(0, A(-0.02, 0.08, 0.40)), (0.30, A(-0.02, 0.08, 0.45)), (0.55, A(0.02, 0.10, 0.40)), (0.85, A(0.02, 0.10, 0.45)), (1.5, A(-0.12, 0.02, 0.45)), (2.0, A(-0.16, -0.10, 0.30, 4)), (3.1, breathe(A(-0.15, -0.09, 0.29, 6), 1))], 3.8, True, lag=dict(head=0.12, hand=0.05))
    if kind == 'hammer':      # the left holds it still, the right means it
        A = lambda y, z, s: H(B(spine=(20 + s, -8, 0), head=(6, 4, 0), hipsR=(6, -6, 0), hips=(0, -0.05, 0)), lh=(0.10, py + 0.06, 0.36 * k), rh=(-0.04, py + y, z * k))
        return c('work', [(0, A(0.12, 0.40, 2)), (0.16, A(0.46, 0.18, -8)), (0.30, A(0.44, 0.17, -8)), (0.42, A(0.12, 0.40, 3)), (0.50, A(0.15, 0.39, 1))], 0.86, True, lag=dict(head=0.03))
    if kind == 'counter':     # both hands at a board, one doing, one keeping
        A = lambda x, y, z, q=0: H(B(spine=(14, q, 0), head=(16, -q, 0), hipsR=(4, 0, 0)), lh=(0.12, py + 0.11, 0.33 * k + d * 0.3), rh=(x, py + 0.13 + y, z * k + d * 0.3))
        return c('work', [(0, A(-0.05, 0.07, 0.34)), (0.22, A(-0.02, 0, 0.30)), (0.45, A(-0.03, 0.07, 0.35)), (0.67, A(0.0, 0, 0.31)), (0.95, A(-0.16, 0.03, 0.30, -10)), (1.35, A(-0.20, 0.04, 0.28, -14)), (1.75, A(-0.08, 0.10, 0.32))], 2.0, True, lag=dict(head=0.08))
    if kind == 'heave':       # down, a grip, up against the chest, and down again
        A = lambda y, z, s, h: H(B(spine=(s, 0, 0), head=(-s * 0.35, 0, 0), hips=(0, h, -0.05), hipsR=(8, 0, 0)), lh=(0.15, y, z * k), rh=(-0.15, y, z * k))
        return c('work', [(0, breathe(S, 1)), (0.7, A(py - 0.42, 0.36, 44, -0.20)), (1.1, A(py - 0.42, 0.36, 46, -0.22)), (1.8, A(py + 0.08, 0.32, -4, -0.05)), (2.6, A(py + 0.10, 0.32, -7, -0.03)), (3.3, A(py - 0.40, 0.38, 42, -0.18)), (4.0, merge(S, L(spine=(-6, 0, 0), head=(-6, 0, 6))))], 5.0, True, lag=dict(head=0.10))
    if kind == 'mend':        # a net across the hands: through, over, pull tight
        A = lambda x, y, z, t=0: H(B(spine=(8, 0, 0), head=(18, 4, t)), lh=(0.09, cy - 0.14, 0.31 * k + d * 0.3), rh=(x, cy - 0.12 + y, z * k + d * 0.3))
        return c('work', [(0, A(-0.02, 0, 0.32)), (0.45, A(0.05, 0.05, 0.36)), (0.85, A(0.02, 0.09, 0.32)), (1.35, A(-0.22, 0.04, 0.30, -4)), (1.75, A(-0.20, 0.02, 0.30, -4))], 2.3, True, lag=dict(head=0.12))
    if kind == 'write':       # a line, a line, look up at the world, disagree with it
        A = lambda x, z, h=(22, -4, 0): H(B(spine=(9, -4, 0), head=h), lh=(0.11, cy - 0.17, 0.30 * k), rh=(x, cy - 0.12, z * k))
        return c('work', [(0, A(-0.06, 0.32)), (0.4, A(0.0, 0.32)), (0.8, A(0.05, 0.31)), (1.05, A(-0.05, 0.29)), (1.45, A(0.01, 0.29)), (1.8, A(0.05, 0.28)), (2.4, A(0.02, 0.26, (-6, 20, 3))), (3.2, A(0.02, 0.26, (-5, 24, 5)))], 4.0, True, lag=dict(head=0.05))
    if kind == 'stir':        # round and round, a hand on the hip
        A = lambda a: H(B(hipsR=(8, -6, 0), spine=(10, -6, 0), head=(20, -4, 0), rh=L(pole=(-1, -0.2, -0.4), wrist=(10, 0, 0), grip=0.9), lh=L(pole=(1, 0.1, -0.5), wrist=(34, 0, 20), grip=0.45)), lh=(w - 0.005, py + 0.020, 0.030), rh=(-0.09 + 0.07 * math.cos(a), py + 0.10, 0.34 * k + d * 0.3 + 0.06 * math.sin(a)))
        return c('work', [(i / 8 * 2.4, A(i / 8 * 2 * math.pi)) for i in range(8)], 2.4, True, lag=dict(head=0.1))
    if kind == 'rope':        # hand over hand, down out of the dark
        A = lambda l, r, s: H(B(spine=(s, 0, 0), head=(-14 + s * 0.3, 0, 0), hips=(0, -0.03 - s * 0.003, 0)), lh=(0.03, l, 0.26 * k), rh=(-0.03, r, 0.29 * k))
        return c('work', [(0, A(cy + 0.32, cy - 0.10, -4)), (0.6, A(cy - 0.06, cy + 0.02, 10)), (0.95, A(cy - 0.10, cy + 0.32, -4)), (1.55, A(cy + 0.02, cy - 0.06, 10))], 1.9, True, lag=dict(head=0.08))
    # 'light': a lamp at eye height: one hand steadies it, the other turns the wick up
    A = lambda a, z=0.0: H(B(spine=(-5, 0, 0), head=(-4, -4 + 5 * a, 3 * a), rh=L(pole=(-1, -0.5, -0.3), wrist=(0, 0, -20 + 34 * a), grip=0.6)), lh=(0.10, cy + 0.08, 0.37 * k), rh=(-0.07, cy + 0.15 + 0.015 * a, 0.38 * k + z))
    return c('work', [(0, A(0)), (0.5, A(1)), (1.0, A(0.1)), (1.5, A(1)), (2.3, A(1, -0.03))], 3.0, True, lag=dict(head=0.1))


def glad(P, S, how, d=0.120):
    """how they are pleased, as one loop called `cheer`"""
    cy = P.sk.b['chest_y']; c = P.clip; arm = lambda s, x, y, z=0.12, g=0.7: L(p=(s * x, y, z), pole=(s, 0, -0.4), wrist=(0, 0, 0), grip=g)
    if how == 'leap':
        U = merge(S, L(spine=(-10, 0, 0), head=(-14, 0, 0), lh=arm(1, 0.46, 0.76), rh=arm(-1, 0.46, 0.76))); hop = lambda y, up=0, s=-10: merge(U, L(hips=(0, y, 0), spine=(s, 0, 0), **(L(lf=foot(0.05, up, 0.02, 24), rf=foot(-0.05, up, -0.03, 24)) if up else {})))
        return c('cheer', [(0, hop(-0.11, 0, 8)), (0.16, hop(0.02)), (0.30, hop(0.13, 0.12)), (0.46, hop(0)), (0.62, hop(-0.11, 0, 8))], 0.78, True, lag=dict(head=0.03, hand=0.04))
    if how == 'clap':
        A = lambda x, y=0.0, s=-3: P.hands(merge(S, L(spine=(s, 0, 0), head=(-5, 0, 3), lh=L(pole=(1, -0.6, -0.3), wrist=(0, 0, 40), grip=0.05), rh=L(pole=(-1, -0.6, -0.3), wrist=(0, 0, -40), grip=0.05))), lh=(x, cy + 0.03 + y, d + 0.17), rh=(-x, cy + 0.03 + y, d + 0.17))
        return c('cheer', [(0, A(0.022)), (0.13, A(0.105, 0.02)), (0.27, A(0.022, 0.01)), (0.40, A(0.110, 0.03, -5))], 0.54, True, lag=dict(head=0.04))
    if how == 'laugh':
        La = P.hands(merge(S, L(spine=(-10, 0, 2), head=(-16, 0, 4), rh=L(pole=(-1, -0.6, -0.2), wrist=(20, 0, 0), grip=0.2))), rh=(-0.02, cy + 0.02, d + 0.075)); D = lambda s, h: merge(La, L(hips=(0, -0.045, 0), spine=(s, 0, 1), head=(h, 0, 3)))
        return c('cheer', [(0, La), (0.18, D(-4, -10)), (0.36, La), (0.54, D(-5, -12)), (0.72, La)], 0.9, True, lag=dict(head=0.03, hand=0.04))
    if how == 'arm':          # one fist, up
        U = lambda y, h=0.0: merge(S, L(hips=(0, h, 0), spine=(-6, -6, 0), head=(-8, 4, 0), rh=arm(-1, 0.30, y, 0.16, 1.0)))
        return c('cheer', [(0, U(0.56, -0.05)), (0.20, U(0.86, 0.0)), (0.42, U(0.60, -0.05)), (0.62, U(0.86, 0.0))], 0.86, True, lag=dict(head=0.04, hand=0.03))
    N = merge(S, L(spine=(S['spine'][0] - 5, 0, 0), head=(4, 0, 0)))       # 'nod': that will do
    return c('cheer', [(0, N), (0.35, merge(N, L(head=(15, 0, 2)))), (0.75, N), (1.05, merge(N, L(head=(12, 0, 2))))], 1.7, True, lag=dict(head=0.0))


KNEES = L(spine=(14, 0, 0), head=(-2, 0, 0), lh=L(p=(0.10, -0.66, 0.54), pole=(1, -0.2, -0.5), wrist=(18, 0, 0), grip=0.35), rh=L(p=(-0.10, -0.66, 0.54), pole=(-1, -0.2, -0.5), wrist=(18, 0, 0), grip=0.35))


def person(who, how='easy', work='light', cheer='clap', seat=0.44, w=0.140, d=0.120, sway=1.0, gest=1.0, walk=None, tilt=None, more=None):
    def make():
        P = Person(who); S = stand(P, how, w, d); S = merge(S, tilt) if tilt else S; P.common(S, dict(WALK, **(walk or {})), sway, gest); trade(P, S, work, w, d); glad(P, S, cheer, d); P.sits('sit', seat, KNEES, dur=4.8); more and more(P, S); return P
    PEOPLE[who] = make


OLD = dict(speed=0.75, cyc=0.92, duty=0.66, lift=0.07, lean=9, bounce=0.008, reach=0.36, kick=20, toeoff=20, strike=-8, arms=((0.20, -0.84, 0.28), (0.26, -0.86, -0.06)))
HEAVY = dict(speed=1.15, cyc=0.98, duty=0.63, lift=0.10, roll=8, width=0.05, bounce=0.014, arms=((0.26, -0.80, 0.28), (0.34, -0.84, -0.18)))
CHILD = dict(speed=1.35, cyc=0.62, duty=0.58, lift=0.16, lean=6, bounce=0.026, yaw=10, arms=((0.24, -0.72, 0.40), (0.34, -0.78, -0.26)), kick=44, reach=0.60, strike=-12)

person('juno', 'hip', 'paint', 'clap', sway=1.1, gest=1.15, tilt=L(head=(-2, -4, 9)), walk=dict(speed=1.2, cyc=1.10, roll=6))
person('odessa', 'behind', 'write', 'nod', gest=0.8, walk=dict(speed=1.5, cyc=0.98, lean=1, bounce=0.008))
person('tully', 'hips', 'hammer', 'arm', w=0.165, d=0.135, gest=1.1, walk=dict(speed=1.5, width=0.04, fist=0.6))
person('marisol', 'hips', 'counter', 'laugh', seat=0.42, w=0.158, d=0.135, gest=1.25, walk=dict(speed=1.2, cyc=0.90, roll=7, reach=0.40))
person('rook', 'slack', 'heave', 'nod', w=0.150, gest=0.6, walk=dict(speed=1.05, cyc=1.16, lean=8, lift=0.07, bounce=0.016))
person('ines', 'behind', 'write', 'nod', w=0.145, gest=0.85, walk=dict(speed=1.2, lean=2, bounce=0.008))
person('barnaby', 'hips', 'stir', 'laugh', seat=0.42, w=0.190, d=0.205, gest=1.15, walk=HEAVY)
person('quill', 'stoop', 'write', 'nod', w=0.125, d=0.110, gest=1.0, tilt=L(spine=(10, 0, 0)), walk=dict(speed=1.45, cyc=0.86, lean=7))
person('margo', 'hips', 'rope', 'arm', seat=0.40, w=0.160, d=0.140, gest=1.0, tilt=L(spine=(4, 0, 0)), walk=dict(OLD, speed=0.95, lean=6, roll=7))
person('wren', 'folded', 'stir', 'clap', seat=0.32, w=0.125, d=0.135, gest=0.9, tilt=L(spine=(12, 0, 0), head=(-6, 0, 3)), walk=dict(OLD, speed=0.62, cyc=0.80))
person('teo', 'perky', 'mend', 'leap', seat=0.28, w=0.110, d=0.100, gest=1.35, walk=CHILD)
person('hollis', 'folded', 'mend', 'nod', w=0.145, d=0.155, gest=0.7, tilt=L(spine=(7, 0, 0), head=(8, 0, 4)), walk=dict(speed=1.05, cyc=1.10, lean=6, lift=0.08))
person('gus', 'perky', 'mend', 'leap', w=0.125, d=0.110, gest=1.4, tilt=L(spine=(12, 0, 0), head=(-10, 4, -8)), walk=dict(speed=1.25, cyc=0.72, lift=0.17, lean=12, width=0.06, bounce=0.022))

# ---- Lanternroot
person('mote', 'perky', 'write', 'leap', seat=0.30, w=0.115, d=0.115, gest=1.4, tilt=L(spine=(9, 0, 0), head=(-10, 0, 5)), walk=dict(CHILD, speed=1.25, lean=9))
person('flicker', 'hip', 'light', 'clap', seat=0.42, w=0.135, d=0.120, gest=1.1, walk=dict(speed=1.25, roll=6, reach=0.40, arms=((0.18, -0.84, 0.28), (0.24, -0.88, -0.20))))
person('wick', 'hips', 'heave', 'laugh', w=0.170, d=0.150, gest=1.35, walk=dict(HEAVY, speed=1.4))
person('dim', 'shy', 'light', 'nod', seat=0.28, w=0.115, d=0.120, gest=0.55, walk=dict(CHILD, speed=0.95, lift=0.09, bounce=0.012, yaw=5, arms=((0.18, -0.80, 0.22), (0.22, -0.84, -0.12))))
person('brakka', 'hips', 'hammer', 'arm', seat=0.46, w=0.205, d=0.165, gest=1.2, tilt=L(head=(3, 0, 0)), walk=dict(HEAVY, speed=1.3, roll=9))

# ---- the new land
person('dorrit', 'hips', 'counter', 'laugh', seat=0.42, w=0.150, d=0.130, gest=1.25, walk=dict(speed=1.5, cyc=0.84, roll=6))
person('caskie', 'stoop', 'stir', 'nod', w=0.140, d=0.125, gest=0.7, tilt=L(spine=(6, 0, 0), head=(-4, 0, 3)), walk=dict(OLD, speed=0.80))
person('clover', 'slack', 'counter', 'clap', w=0.135, d=0.120, gest=0.9, walk=dict(speed=1.05, cyc=1.12, roll=5))
person('hob', 'folded', 'hammer', 'nod', w=0.165, d=0.145, gest=0.7, walk=dict(HEAVY, speed=1.1))
person('sela', 'hip', 'mend', 'nod', w=0.132, gest=0.8, walk=dict(speed=1.05, cyc=1.10, roll=6))
person('minnow', 'perky', 'mend', 'arm', seat=0.28, w=0.110, d=0.100, gest=0.9, walk=CHILD)
person('osk', 'hips', 'heave', 'laugh', seat=0.44, w=0.190, d=0.205, gest=1.4, walk=HEAVY)
person('tansy', 'hips', 'hammer', 'arm', w=0.150, d=0.130, gest=1.15, walk=dict(speed=1.4, bounce=0.016))
person('pell', 'shy', 'rope', 'nod', w=0.130, gest=0.7, tilt=L(head=(-4, 6, 5)), walk=dict(speed=1.15, lean=5))
