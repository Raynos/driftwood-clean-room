"""bruiser_clips.py: the Bruiser fights from behind its own doors; you hit it when they are open."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR, common, K
from bruiser import KIND

rig = C.rigger(KIND)
CALM = dict(upR=-6, outR=2, gripR=4, upL=-4, outL=2, gripL=6, lid=24, cross=-14, comb=0)
G = dict(up=20, out=-26, cock=-16, wrist=10, grip=2, lid=14, cross=-26, y=-0.02, pitch=4, eyes=0)
LIMP = dict(y=-0.36, pitch=9, roll=-7, up=-14, out=44, grip=34, lid=6, lidL=36, eyes=8, splay=36, wide=0.14, comb=60)
CLIPS = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=1.1, walk=0.70) if c.name != 'idle2'] + [
    # it fishes: the combs sweep, it chews
    Clip('idle2', 3.0, [(0, CALM), (0.5, dict(comb=-30, lid=60, pitch=-5)), (2.4, dict(lid=60, pitch=-5)), (3.0, K(CALM, pitch=0))], base=CALM, wave=lambda t: dict(comb=34 * sin(t, 0.6), jaw=10 * max(0, sin(t, 0.3)), combR=12 * sin(t, 0.6, 0.25)) if 0.4 < t < 2.5 else {}),
    # slam: both doors thrown open and up over its hat, belly bare; then both come down together
    Clip('atk_slam', 2.35, [(0, G), (0.40, dict(pitch=-18, y=0.16, up=84, out=26, cock=10, wrist=20, grip=-10)), (1.08, dict(pitch=-30, y=0.34, z=-0.20, up=112, out=14, cock=0, wrist=32, grip=-16, eyes=-14, lid=-4)), (1.20, dict(pitch=18, y=-0.30, z=0.26, up=-26, out=-12, wrist=-24, lid=50, comb=60)), (1.35, dict(y=-0.24, comb=-20)), (1.75, dict(pitch=10, y=-0.14, up=-18, out=0, comb=0)), (2.35, K(G, z=0))], base=G, marks=(1.1, 1.35), wave=lambda t: dict(roll=2 * sin(t, 0.10)) if 0.6 < t < 1.08 else {}),
    # pinch: the left door swings wide open, and shut on you
    Clip('atk_pinch', 1.4, [(0, G), (0.30, dict(yaw=26, roll=7, upL=16, outL=60, cockL=18, gripL=44, z=-0.12)), (0.55, dict(yaw=34, roll=10, outL=76, gripL=52, z=-0.18, lid=2)), (0.64, dict(yaw=-24, roll=-4, outL=-34, cockL=-20, z=0.30, gripL=46)), (0.70, dict(gripL=-22)), (0.80, dict(outL=-36)), (1.05, dict(yaw=-14, z=0.08)), (1.4, K(G, yaw=0, roll=0, z=0))], base=G, marks=(0.55, 0.80)),
]
