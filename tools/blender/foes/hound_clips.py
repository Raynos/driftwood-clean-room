"""hound_clips.py: it is still, under everything, a dog."""
import beasts as B
from anim import Clip, sin
from beasts import K_ as K
import hound as M


def more(o, g, t): o['mane'] = (g('mane'), 0, 0); o['tag'] = (g('tag'), 0, 0)


rig = B.rigger(M.P, 1.0, 3, more, bend=(-1, 1)); SPR = [(['mane'], 70, 6), (['tag'], 60, 4)]
CALM = dict(lid=20, cross=0, wagA=5, neck=10); G = dict(y=-0.09, pitch=5, neck=26, head=-14, lid=6, cross=30, jaw=12, tail=16, wagA=3, wide=0.03)
CLIPS = B.common(CALM, G, trot=0.42) + [
    # a good scratch behind an ear it has not got
    Clip('idle2', 2.6, [(0, CALM), (0.4, dict(pitch=-24, y=-0.14, roll=-10, headR=28, neckY=20, liftBL=0.50, reachBL=0.34)), (1.7, dict(pitch=-24, y=-0.14, headR=28, liftBL=0.50)), (2.0, dict(liftBL=0, reachBL=0, headR=0, neckY=0)), (2.6, K(CALM, pitch=0, y=0, roll=0))], base=CALM, wave=lambda t: dict(liftBL=0.09 * sin(t, 0.13), jaw=10, lid=40, wag=t / 0.3) if 0.4 < t < 1.7 else dict(wag=t)),
    # lunge: it sits back on its haunches till it is all shoulder, teeth bare, trembling
    Clip('atk_lunge', 1.45, [(0, G), (0.20, dict(z=-0.20, y=-0.20, pitch=-16, neck=34, head=-24, jaw=30, tail=-30, lid=-8, mane=-20)), (0.50, dict(z=-0.32, y=-0.27, pitch=-22, neck=44, head=-26, jaw=44, wideF=0.08, reachF=0.12)), (0.55, dict(z=-0.33)), (0.64, dict(z=0.24, y=0.06, pitch=-4, neck=10, head=-6, jaw=50, air=0.9, airz=0.10, mane=40, reachF=0)), (0.80, dict(z=0.24, jaw=52)), (0.85, dict(jaw=-4, air=0, y=-0.08)), (1.05, dict(headR=18, z=0.1)), (1.45, K(G, z=0, headR=0, wideF=0, mane=0))], base=G, marks=(0.55, 0.85), wave=lambda t: dict(roll=2.6 * sin(t, 0.07) if 0.2 < t < 0.55 else 0, wag=t / 0.3)),
    # howl: sat down, nose at the sky, the fire in it standing straight up
    Clip('atk_howl', 1.6, [(0, G), (0.25, dict(pitch=-26, y=-0.12, neck=-20, head=-20, jaw=6, tail=-30, lid=60)), (0.60, dict(pitch=-32, y=-0.10, neck=-40, head=-44, jaw=36, mane=-40, lid=80)), (1.15, dict(pitch=-32, neck=-42, head=-46, jaw=42)), (1.6, K(G, mane=0))], base=G, marks=(1.0, 1.2), wave=lambda t: dict(jaw=5 * sin(t, 0.12), headR=3 * sin(t, 0.2)) if 0.5 < t < 1.2 else {}),
    B.charge(G, 0.8, 0.7, 0.7),
]
