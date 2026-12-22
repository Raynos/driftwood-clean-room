"""sandcrab_clips.py: quick, cocky, a boxer: two jabs for a pinch."""
import crabs as C
from anim import Clip
from crab_clips import GUARD, SPR, common, K
from sandcrab import KIND

rig = C.rigger(KIND)
G = K(GUARD, up=44, wrist=20)
CLIPS = common(guard=G, w=0.4, walk=0.42) + [
    # one claw goes up and out over its shoulder, wide open, and is held there (drawn back it was hidden by the shell); then jab, jab
    Clip('atk_pinch', 1.4, [(0, G), (0.24, dict(z=-0.14, y=0.08, pitch=-16, yaw=-4, roll=-12, upR=6, outR=54, gripR=48, wristR=20, upL=-34, outL=-24, lid=10, cross=-26, eyes=10)), (0.50, dict(z=-0.22, y=0.12, yaw=-6, roll=-18, pitch=-16, upR=-6, outR=72, gripR=60)), (0.58, dict(z=0.42, y=0.02, pitch=9, roll=0, yaw=26, upR=-26, outR=-26, wristR=-14, gripR=42)), (0.64, dict(gripR=-28)), (0.72, dict(z=0.10, yaw=22, upL=16, outL=44, gripL=36, upR=0, outR=6)), (0.79, dict(z=0.50, yaw=-24, upL=-40, outL=-30, wristL=-14, gripL=36)), (0.86, dict(gripL=-28)), (0.92, dict(z=0.42)), (1.15, dict(z=0.05, yaw=0, upL=0, outL=0, gripL=0, gripR=0, upR=0, outR=0, wristL=0, wristR=0)), (1.4, K(G, z=0))], base=G, marks=(0.5, 0.9)),
    Clip('sp_rout', 0.36, [(0, dict(up=78, out=20, grip=40, lid=-46, eyes=-20, pitch=-8))], loop=True, base=dict(up=78, out=20, grip=40, lid=-46, eyes=-20, pitch=-8), wave=lambda t: dict(gait=t / 0.36, stepZ=0.32, step=0.3, up=14 * __import__('math').sin(t / 0.18 * 6.283), roll=6 * __import__('math').sin(t / 0.36 * 6.283))),
]
