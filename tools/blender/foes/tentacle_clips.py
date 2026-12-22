"""tentacle_clips.py: an arm of Old Hunger. y -3.4 .. 0: how much of it is up out of the floor."""
import math

import numpy as np

import tentacle as M
from anim import Clip, sin

N = M.N


def rig(c, t):
    """bends are totals (degrees), shared among the stretches that stand clear of the floor; `lay` folds it over just above the floor"""
    g = lambda k: c.get(k, 0.0); y = g('y'); h = np.arange(N) * M.STEP + y; v = np.clip(h / max(0.6, M.LEN + y), 0, 1); up = np.clip(h / M.STEP + 1, 0, 1)
    f = lambda w: w * up / max((w * up).sum(), 1e-6); lay, base, mid, tip = f(np.exp(-((h - 0.02) / 0.36) ** 2)), f(np.clip(1 - v * 2.4, 0, 1)), f(np.exp(-((v - 0.45) / 0.22) ** 2)), f(np.clip((v - 0.5) / 0.5, 0, 1)); o = {'at': (g('x'), y, g('z')), 'root': (0, g('yaw'), 0)}
    for i in range(N): o[f'a{i}'] = (g('lay') * lay[i] + g('base') * base[i] + g('mid') * mid[i] + g('tip') * tip[i] + up[i] * g('wv') * math.sin(6.283 * (g('ph') - v[i] * 1.1)) * (0.25 + v[i]), 0, up[i] * (g('side') * (0.2 + v[i]) + g('sway') * math.sin(6.283 * (g('ph') - v[i] * 0.9 + 0.2)) * (0.2 + v[i])))
    return o


SPR = [([f'a{i}' for i in range(7, N)], 120, 10)]
IDLE = dict(y=-2.9, base=-10, mid=-26, tip=150)
FLAT = dict(y=-0.95, base=0, mid=0, tip=-6, lay=96)
LIMP = dict(y=-2.4, lay=66, mid=60, tip=30, side=6)
K = lambda b, **k: dict(b, **k)
CLIPS = [
    Clip('idle', 4.0, [(0, IDLE), (2.0, dict(tip=176, mid=-36))], loop=True, base=IDLE, wave=lambda t: dict(ph=t / 4, wv=7, sway=8, yaw=6 * sin(t, 4))),
    Clip('guard', 2.4, [(0, K(IDLE, y=-2.7))], loop=True, base=K(IDLE, y=-2.7), wave=lambda t: dict(ph=t / 2.4, wv=8, sway=9)),
    Clip('rise', 1.8, [(0, dict(y=-4, base=0, mid=0, tip=20)), (0.5, dict(y=-1.6, mid=-30, tip=-20)), (0.95, dict(y=-2.0, tip=90)), (1.8, IDLE)], base=IDLE, wave=lambda t: dict(ph=t / 0.7, sway=8 * max(0, 1 - t / 1.8), wv=7)),
    # up like a mast, leaning away, its club cocked over; then a felled tree
    Clip('atk_tentacleSlam', 2.5, [(0, IDLE), (0.55, dict(y=-1.5, base=-22, mid=-24, tip=96)), (0.95, dict(y=-0.8, base=-34, mid=-26, tip=120)), (1.2, dict(y=-0.7, base=-38, mid=-28, tip=126, lay=0)), (1.29, dict(y=-0.85, base=0, mid=20, tip=-60, lay=40)), (1.38, dict(FLAT)), (1.48, dict(y=-0.85, lay=88, tip=-14, mid=8)), (1.60, dict(FLAT, mid=0)), (1.95, dict(FLAT)), (2.5, dict(IDLE, lay=0))], base=IDLE, marks=(1.2, 1.5), wave=lambda t: dict(ph=t / 0.14, sway=1.5) if 0.8 < t < 1.2 else {}),
    # low and hooked to one side; then round like a scythe
    Clip('atk_tentacleSweep', 2.4, [(0, IDLE), (0.5, dict(y=-2.7, yaw=66, lay=50, base=0, mid=0, tip=-40, side=-8)), (1.0, dict(y=-2.8, yaw=88, lay=78, mid=0, tip=-60, side=-16)), (1.12, dict(yaw=44, lay=90, tip=-8, side=13)), (1.40, dict(yaw=-70, lay=92, tip=-6, side=16)), (1.6, dict(yaw=-84, side=4)), (2.0, dict(yaw=-40, y=-2.9, lay=30, tip=60, side=0)), (2.4, dict(IDLE, yaw=0, lay=0))], base=IDLE, marks=(1.0, 1.4)),
    Clip('stagger', 2.4, [(0, LIMP)], loop=True, base=LIMP, wave=lambda t: dict(ph=t / 2.4, wv=3, sway=3, y=0.05 * sin(t, 2.4))),
    # cut: straight up in one shock, then down into the floor as if a hand let go
    Clip('death', 2.0, [(0, IDLE), (0.12, dict(y=-1.6, base=-20, mid=-40, tip=-60)), (0.45, dict(y=-1.5, base=-26, mid=-46, tip=-30)), (0.8, dict(y=-2.0, base=0, mid=60, tip=90, side=8)), (1.3, dict(y=-3.0, mid=90, tip=90, side=14)), (2.0, dict(y=-4.0, mid=80, tip=90))], base=IDLE, wave=lambda t: dict(ph=t / 0.12, sway=6, wv=5) if t < 0.5 else {}),
    Clip('flinchF', 0.5, [(0, dict(y=-2.7, wv=0)), (0.07, dict(wv=14, y=-2.55)), (0.22, dict(wv=-6, y=-2.74)), (0.5, dict(wv=0, y=-2.7))], add=True, loose=0.6),
]
