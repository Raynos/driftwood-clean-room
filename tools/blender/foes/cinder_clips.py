"""cinder_clips.py: hot feet: it hops from one to the other even standing still."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR, common, K
from cinder import KIND

rig = C.rigger(KIND)
G = dict(upL=30, outL=10, wristL=16, gripL=26, upR=10, outR=20, gripR=16, lid=4, cross=-24, y=0.04, pitch=-3, eyes=4)
CLIPS = common(guard=G, w=0.7, walk=0.5) + [
    # glob: nose down in the sand, tail up, the chimney trained on you; it shakes; it coughs
    Clip('atk_glob', 1.6, [(0, G), (0.28, dict(pitch=30, y=-0.10, z=-0.12, up=-30, out=36, grip=4, eyes=-40, wide=0.12)), (0.75, dict(pitch=52, y=0.02, z=-0.20, up=-56, out=44, eyes=-56, lid=-14)), (0.80, dict(pitch=54)), (0.86, dict(pitch=6, z=-0.46, y=-0.24, lid=70)), (0.98, dict(pitch=18, z=-0.38)), (1.6, K(G, z=0, wide=0))], base=G, marks=(0.8, 0.92), wave=lambda t: dict(roll=5 * sin(t, 0.08)) if 0.3 < t < 0.8 else {}),
    # pinch: the big claw goes straight up over its head, open; then down like a stamp
    Clip('atk_pinch', 1.4, [(0, G), (0.28, dict(upL=84, outL=-10, wristL=24, gripL=44, pitch=-20, y=0.16, z=-0.14, roll=8)), (0.53, dict(upL=104, wristL=34, gripL=54, pitch=-28, y=0.22, z=-0.22, roll=12, lid=-20)), (0.62, dict(upL=-22, wristL=-20, pitch=16, y=-0.12, z=0.40, roll=-6, gripL=40)), (0.68, dict(gripL=-26)), (0.80, dict(z=0.38)), (1.1, dict(z=0.08, pitch=2, upL=6)), (1.4, K(G, z=0, roll=0))], base=G, marks=(0.55, 0.80)),
]
