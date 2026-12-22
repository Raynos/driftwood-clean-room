"""puffer_clips.py: `puff` is how much bigger the whole fish is (view.ts scales by it), `spike` how far its spines stand up."""
import fishes as Z
from anim import Clip, sin
from fishes import K_ as K
from puffer import KIND

rig = Z.rigger(KIND); SPR = Z.SPR
CALM = dict(beat=20, flap=30, lid=16, cross=-14, jaw=0); G = dict(beat=20, flap=36, lid=0, cross=-6, spike=0.35, puff=0.03, pec=10)
DOWN = dict(roll=170, beat=6, lid=30, lidR=-20, cross=-20, puff=-0.08, pec=40, y=0.06, jaw=20)
CLIPS = Z.common(beat=0.5, calm=CALM, guard=G, down=DOWN) + [
    # burst: a gulp; a bigger gulp; it is twice the fish it was, cheeks full, eyes shut tight, every spine on end, quaking; pop. Then all the air comes out of it
    Clip('atk_burst', 3.35, [(0, G), (0.18, dict(puff=-0.04, head=14, lid=30)), (0.34, dict(puff=0.18, spike=0.7, head=-8, lid=-20)), (0.46, dict(puff=0.15)), (0.66, dict(puff=0.36, spike=1.0, pec=50, lid=-30)), (0.78, dict(puff=0.33)), (1.05, dict(puff=0.56, spike=1.1, pec=70, lid=84, beat=0, flap=0, tail=-20)), (1.20, dict(puff=0.60)), (1.26, dict(puff=0.78, lid=-30, spike=1.15)), (1.36, dict(puff=-0.10, spike=0.1, pec=0, tail=0, roll=0)), (1.6, dict(puff=0.02, roll=300, lid=40, z=-0.25)), (2.1, dict(puff=-0.04, roll=360, z=-0.10, lid=56, cross=-24, jaw=20)), (2.9, dict(lid=40)), (3.35, K(G, roll=360, z=0, jaw=0))], base=G, marks=(1.2, 1.36), wave=lambda t: dict(wag=t / 0.25, roll=(3 + 6 * max(0, t - 0.7)) * sin(t, 0.07) if 0.3 < t < 1.2 else 0)),
]
