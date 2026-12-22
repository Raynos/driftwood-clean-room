"""shark_clips.py: it never hurries until it does."""
import fishes as Z
from anim import Clip, sin
from fishes import G as G0, K_ as K
from shark import KIND

rig = Z.rigger(KIND); SPR = Z.SPR
G = K(G0, beat=14, jaw=8, pec=0, flap=6)
CLIPS = Z.common(beat=0.85, guard=G, calm=dict(beat=12, flap=5, lid=16, cross=16)) + [
    # charge: it stops, bows its head, arches its back, and shows you the fin; the tail winds right round; then the whole length of it goes by
    Clip('atk_charge', 2.85, [(0, G), (0.35, dict(z=-0.10, pitch=20, head=22, y=0.06, ess=22, beat=4, pec=-44, jaw=0, lid=16, tail=-30)), (0.82, dict(z=-0.17, pitch=28, head=30, y=0.09, ess=34, beat=0, pec=-60, tail=-50, cross=44)), (0.90, dict(z=-0.18)), (1.02, dict(z=0.03, pitch=0, head=-14, y=0, ess=0, jaw=44, pec=20, beat=20, tail=0)), (1.60, dict(jaw=50, z=0.04)), (1.68, dict(jaw=-2, head=6)), (2.0, dict(curl=30, roll=26, z=0)), (2.85, K(G, z=0, curl=0, roll=0))], base=G, marks=(0.9, 1.65), wave=lambda t: dict(wag=t / 0.4, roll=1.6 * sin(t, 0.10) if 0.4 < t < 0.9 else 0)),
    # bite: the snout goes up like a lid, all the teeth come out from under it
    Clip('atk_bite', 1.4, [(0, G), (0.25, dict(z=-0.08, pitch=-26, head=-26, jaw=46, pec=30, curl=20, lid=-6)), (0.55, dict(z=-0.13, pitch=-38, head=-36, jaw=66, pec=50, curl=30)), (0.60, dict(z=-0.135)), (0.68, dict(z=0.12, pitch=6, head=8, jaw=56, curl=-10)), (0.75, dict(jaw=-4)), (0.80, dict(headR=26, headY=20)), (0.95, dict(headR=-20, headY=-16)), (1.4, K(G, z=0, headR=0, headY=0, curl=0))], base=G, marks=(0.6, 0.8), wave=lambda t: dict(wag=t / 0.5, roll=2 * sin(t, 0.08) if 0.2 < t < 0.6 else 0)),
    Z.breach(0.9, 0.6, 0.4, G),
]
