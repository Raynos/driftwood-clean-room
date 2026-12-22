"""skink_clips.py: `ruff` 0 folded back along the neck, 1 open."""
import beasts as B
from anim import Clip, sin, about
from beasts import K_ as K
import skink as M


def more(o, g, t):
    for s, n in ((1, 'L'), (-1, 'R')): o['ruff' + n] = about((0, 1, 0), s * 66 * (1 - g('ruff'))) @ about((0, 0, 1), -s * 10 * (1 - g('ruff')))
    o['leaf'] = (g('leaf'), 0, g('leafR'))


rig = B.rigger(M.P, 1.0, 3, more, bend=(-1, 1)); SPR = [(['leaf'], 60, 5)]
CALM = dict(lid=16, cross=0, wagA=9, tail=6); G = dict(y=-0.05, pitch=-4, neck=-6, head=6, lid=4, cross=24, ruff=0.55, jaw=8, wagA=12, tail=14, wide=0.03)
CLIPS = [c for c in B.common(CALM, G, trot=0.36) if c.name != 'sp_dazed'] + [c for c in B.common(CALM, G) if c.name == 'sp_dazed'] + [
    # a fly; the tongue; a very pleased blink
    Clip('idle2', 2.2, [(0, CALM), (0.4, dict(headY=24, head=-14, headR=-14)), (0.9, dict(headY=26, head=-16)), (0.98, dict(jaw=40, head=-24, z=0.04)), (1.08, dict(jaw=-2, z=0)), (1.5, dict(lid=60, headY=0, head=4, jaw=6)), (2.2, CALM)], base=CALM, wave=lambda t: dict(wag=t / 1.0, jaw=6 * sin(t, 0.18) if 1.1 < t < 1.7 else 0)),
    # pounce: flat as a rug, legs out, ruff clapped shut, only its bottom wriggling; then it is a star in the sky
    Clip('atk_pounce', 1.65, [(0, G), (0.20, dict(y=-0.22, pitch=0, neck=6, head=-4, tail=-6, ruff=0, lid=-10, z=-0.10, wide=0.16, reachF=0.10)), (0.56, dict(y=-0.25, pitch=-3, z=-0.20, tail=-8, wide=0.24, reachF=0.18, reachB=-0.10)), (0.60, dict(z=-0.21)), (0.68, dict(y=0.16, pitch=-30, z=0, air=1, airz=0.10, tail=-20, ruff=1, jaw=44, wide=0.10, head=0, neck=0, reachF=0, reachB=0)), (0.85, dict(pitch=0)), (1.00, dict(pitch=24, y=0.02)), (1.05, dict(y=-0.16, air=0, pitch=4, jaw=0)), (1.3, dict(y=-0.10, ruff=0.8)), (1.65, K(G, z=0, arch=0))], base=G, marks=(0.6, 1.05), wave=lambda t: dict(yaw=7 * sin(t, 0.15), tailY=26 * sin(t, 0.15, 0.2), wag=t / 0.15) if 0.2 < t < 0.6 else dict(wag=t / 0.6)),
    # tail: it looks back over its shoulder at you and lifts the leaf; the whole back half goes round
    Clip('atk_tail', 1.15, [(0, G), (0.18, dict(yaw=-24, twist=-34, neckY=-40, headY=-30, tailY=70, tail=36, y=0.02, ruff=0.2)), (0.42, dict(yaw=-34, twist=-40, neckY=-48, headY=-36, tailY=110, tail=60, y=0.05, roll=-10)), (0.45, dict(yaw=-35)), (0.56, dict(yaw=200, twist=20, neckY=10, headY=0, tailY=-70, tail=-14, y=-0.06, roll=8)), (0.65, dict(yaw=250, tailY=-90)), (0.85, dict(yaw=340, tailY=-20, twist=0)), (1.15, K(G, yaw=360, tailY=0, neckY=0, twist=0, roll=0))], base=G, marks=(0.45, 0.65), wave=lambda t: dict(gait=t / 0.2, step=0.08 if t > 0.45 else 0, wag=t / 0.6)),
    # bite: up on its hind legs, ruff flung open round a mouth you could post a parcel in
    Clip('atk_bite', 1.2, [(0, G), (0.18, dict(pitch=-36, y=0.10, z=-0.10, air=0, liftF=0.26, ruff=1.1, jaw=40, neck=10, head=10, lid=-14)), (0.46, dict(pitch=-48, y=0.14, z=-0.16, liftF=0.34, wideF=0.14, jaw=54, neck=16)), (0.50, dict(z=-0.17)), (0.58, dict(pitch=10, y=-0.08, z=0.26, liftF=0, jaw=46, neck=-6, head=-6)), (0.63, dict(jaw=-4)), (0.70, dict(z=0.24, headR=16)), (0.9, dict(z=0.08, headR=0)), (1.2, K(G, z=0, wideF=0))], base=G, marks=(0.5, 0.7), wave=lambda t: dict(ruff=0.10 * sin(t, 0.06) if 0.2 < t < 0.5 else 0, wag=t / 0.4)),
    B.charge(G, 0.8, 0.7, 0.7),
]
