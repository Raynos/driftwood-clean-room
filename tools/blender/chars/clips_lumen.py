"""clips_lumen.py: how Elder Lumen stands and speaks (V3, lane hero): the staff is planted, and everything turns about it."""
from clips_cast import PEOPLE, Person
from clips_hero import L, breathe, foot, gait
from pose import merge, pose


def lumen():
    P = Person('lumen'); c = P.clip; b = P.sk.b; H = 1.165                 # the wrist's height with the foot of the staff on the ground
    rod = dict(pole=(-1, -0.25, -0.35), aim=(0.0, 1.0, 0.0), grip=1.0); at = lambda p, x=-0.345, y=H, z=0.190, **k: P.hands(merge(p, L(rh=L(**dict(rod, **k)))), rh=(x, y, z))
    S0 = pose(hips=(-0.030, -0.014, 0), hipsR=(0, -6, -3), spine=(5, 4, 3), head=(2, 0, -3), lf=foot(0.02, 0, 0.09, yaw=16), rf=foot(-0.01, 0, -0.02, yaw=-14), lh=L(p=(0.20, -0.92, 0.12), pole=(0.8, 0, -1), wrist=(6, 0, 8), grip=0.3)); S = at(S0)
    nod = lambda x, y, z=0, **k: at(merge(S0, L(head=(2 + x, y, z - 3), **k))); br = lambda p, k: at(breathe(p, k)); lag = dict(head=0.12, arm=0.05, fore=0.05, hand=0.05)
    c('idle', [(0, S), (1.3, br(S0, 1)), (2.6, br(nod(0, 4), 0)), (3.9, br(nod(-1, 2), 1))], 5.2, True, lag=lag, lock=True)
    # up at the sea that is their sky, then at who has come
    up = lambda x, y: at(merge(S0, L(spine=(-3, 4 + y * 0.1, 2), head=(-24 + x, y, -5), hips=(-0.020, -0.012, -0.01))))
    c('idle_look', [(0, S), (1.1, up(4, -14)), (2.4, up(0, -20)), (3.8, up(0, 16)), (4.9, up(5, 12)), (6.2, S)], lag=lag, lock=True)
    # the left hand does the talking: open, slow, palm up, as if there were a small flame on it
    g = lambda h, x, y, z, w=(-30, 0, 70), a=0.12, **k: at(merge(S0, L(head=h, lh=L(p=(x, y, z), pole=(0.9, -0.8, -0.4), wrist=w, grip=a, splay=0.6), **k)))
    c('talk', [(0, S), (0.65, g((5, 2, 0), 0.30, -0.42, 0.52)), (1.35, g((0, -4, -6), 0.36, -0.34, 0.54, a=0.05)), (2.1, g((4, 5, 1), 0.20, -0.38, 0.60)), (2.9, g((-3, 0, -5), 0.42, -0.30, 0.46, a=0.05, spine=(1, 6, 3))), (3.7, g((6, 2, -2), 0.26, -0.56, 0.44)), (4.5, br(nod(3, 3), 1))], 5.6, True, lag=dict(head=0.08, arm=0.05, fore=0.09, hand=0.12), lock=True)
    # the light goes up, and everybody's with it
    Up = lambda y, z, s: at(merge(S0, L(spine=(-8, 4, 2), head=(-16, 0, -4), hips=(-0.01, s, 0.01), lh=L(p=(0.52, 0.22, 0.30), pole=(1, -0.5, -0.4), wrist=(-10, 0, 40), grip=0.05, splay=0.9))), y=y, z=z)
    c('cheer', [(0, Up(H + 0.20, 0.27, -0.02)), (0.45, Up(H + 0.27, 0.28, -0.005)), (0.95, Up(H + 0.21, 0.27, -0.025)), (1.45, Up(H + 0.27, 0.27, -0.005))], 1.9, True, lag=dict(head=0.06, arm=0.04, fore=0.06, hand=0.06), lock=True)
    # small steps under a long robe, the staff carried just clear of the ground
    carry = lambda name, keys, *a, **k: c(name, [(t, at(merge(p, L(rh=L(follow=0.0))), y=H + 0.045, z=0.20 + 0.10 * p['rh']['p'][2])) for t, p in keys], *a, lock=True, **k)
    gait('walk', 0.95, 1.08, 0.64, 0.07, 4, 0.010, 0.026, 4, ((0.16, -0.88, 0.26), (0.24, -0.92, -0.10)), back=0.02, kick=20, toeoff=22, reach=0.50, strike=-9, width=0.0, roll=3, over=0.02, fist=0.3, leg=P.sk.leg, make=carry)
    return P


PEOPLE.update(lumen=lumen)
