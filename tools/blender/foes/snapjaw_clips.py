"""snapjaw_clips.py: all teeth, no plan."""
import fishes as Z
from anim import Clip, sin
from fishes import G, K_ as K
from snapjaw import KIND

rig = Z.rigger(KIND); SPR = Z.SPR
CLIPS = Z.common(beat=0.36) + [
    # bite: it bends itself double, mouth opening until there is more mouth than fish; and is let go
    Clip('atk_bite', 1.1, [(0, G), (0.20, dict(z=-0.22, curl=60, pitch=-14, head=-26, jaw=50, pec=60, lid=-10)), (0.46, dict(z=-0.34, curl=80, pitch=-20, head=-34, jaw=76, pec=80, beat=0)), (0.50, dict(z=-0.36)), (0.58, dict(z=0.10, curl=0, pitch=0, head=-10, jaw=70, pec=-20, tail=0)), (0.76, dict(jaw=66)), (0.80, dict(jaw=-6, head=10, lid=30)), (0.90, dict(headR=20, jaw=2)), (1.1, K(G, z=0, headR=0))], base=G, marks=(0.5, 0.8), wave=lambda t: dict(wag=t / 0.18, roll=4 * sin(t, 0.07) if 0.15 < t < 0.5 else 0)),
    Z.breach(0.8, 0.55, 0.4),
]
