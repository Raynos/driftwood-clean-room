"""angler_clips.py: patience, then all of it at once."""
import fishes as Z
import stalker as T
from anim import Clip, sin
from fishes import G as G0, K_ as K
from angler import KIND

rig = Z.rigger(KIND); SPR = T.lspr(1)
CALM = dict(beat=10, flap=14, lid=34, cross=14, jaw=6); G = K(G0, beat=12, lid=12, jaw=22, flap=16)
CLIPS = Z.common(beat=0.9, guard=G, calm=CALM, down=K(Z.DOWN, lure=40, hook=20)) + [
    # lure: it backs off into the dark, tail up, chin down, shuts its eyes to slits, and holds the lantern out to you as far as it will go
    Clip('atk_lure', 2.5, [(0, G), (0.35, dict(z=-0.14, pitch=20, head=14, jaw=0, lid=56, lure=-30, hook=-14, pec=50, tail=-26, beat=4)), (0.72, dict(z=-0.22, pitch=26, head=18, lid=66, lure=52, hook=-30, tail=-40, pec=64)), (0.80, dict(lure=54)), (1.6, dict(lure=48, jaw=16, lid=50, pitch=18)), (2.2, dict(jaw=50, lid=6, pitch=-4, head=-10, lure=20, hook=0)), (2.4, dict(jaw=64)), (2.5, K(G, z=-0.1, jaw=66, lure=0, tail=0))], base=G, marks=(0.8, 2.4), wave=lambda t: dict(wag=t / 1.0, lureR=22 * sin(t, 0.8)) if t > 0.6 else dict(wag=t)),
    # bite: the head falls open like a chest: lid up over its own back, jaw down past its belly
    Clip('atk_bite', 1.95, [(0, G), (0.30, dict(z=-0.12, pitch=-26, head=-30, jaw=64, pec=60, lid=-20, lure=-60, y=0.05)), (0.65, dict(z=-0.20, pitch=-36, head=-42, jaw=96, pec=80, beat=0, lure=-80, y=0.08)), (0.70, dict(z=-0.21)), (0.79, dict(z=0.34, pitch=4, head=-6, jaw=80, pec=-20, lure=30, y=0)), (0.86, dict(jaw=-6, head=12, lid=60)), (0.95, dict(z=0.32, jaw=0)), (1.4, dict(z=0.10, lid=40, headR=12)), (1.95, K(G, z=0, lure=0, headR=0))], base=G, marks=(0.7, 0.95), wave=lambda t: dict(wag=t / 0.5, roll=2.4 * sin(t, 0.08) if 0.3 < t < 0.7 else 0)),
]
