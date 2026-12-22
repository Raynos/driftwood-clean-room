"""kelp_clips.py: upright it is a plant; lying along the water it is a snake."""
import fishes as Z
from anim import Clip, sin
from fishes import G as G0, K_ as K
from kelp import KIND, LEAF

rig = Z.rigger(KIND); SPR = [([f'l{i}'], 50, 5) for i in range(len(LEAF))]
WEED = dict(pitch=-84, y=-0.10, beat=7, head=44, lid=88, jaw=0, leaf=-10, tail=-10, pec=-30)
G = K(G0, beat=16, ess=9, head=2, neck=0, leaf=10, jaw=12)
CLIPS = [c for c in Z.common(beat=0.7, guard=G, calm=K(Z.CALM, beat=16)) if c.name != 'idle'] + [
    Clip('idle', 4.8, [(0, WEED), (3.0, WEED), (3.2, dict(lid=30, headY=0)), (3.6, dict(lid=30, headY=26)), (4.0, dict(lid=30, headY=-20)), (4.3, dict(lid=88, headY=0))], loop=True, base=WEED, wave=lambda t: dict(wag=t / 2.4, roll=5 * sin(t, 4.8), yaw=8 * sin(t, 4.8, 0.2))),
    # lash: head laid right back over its tail, the tail up over its head like a scorpion's; then it cracks
    Clip('atk_lash', 1.35, [(0, G), (0.22, dict(z=-0.10, pitch=-30, tail=-120, head=-30, ess=0, jaw=40, lid=-10, leaf=40, beat=4)), (0.50, dict(z=-0.16, pitch=-44, tail=-190, head=-40, jaw=54, y=0.05)), (0.55, dict(z=-0.17)), (0.64, dict(z=0.34, pitch=30, tail=30, head=-20, jaw=50, y=0, leaf=-40)), (0.75, dict(z=0.36, tail=60, jaw=0)), (1.0, dict(z=0.14, pitch=10, tail=10)), (1.35, K(G, z=0, pitch=0, tail=0))], base=G, marks=(0.55, 0.75), wave=lambda t: dict(wag=t / 0.4, roll=2.4 * sin(t, 0.08) if 0.2 < t < 0.55 else 0)),
    # coil: it bites its own tail, very slowly, a wreath with eyes, turning; then the wreath shuts, three times
    Clip('atk_coil', 2.9, [(0, G), (0.40, dict(ring=230, curl=30, headY=-50, ess=0, beat=0, jaw=8, lid=30, leaf=40, roll=0, pec=30)), (0.90, dict(ring=310, curl=40, headY=-66, yaw=-40, lid=20, leaf=60)), (1.05, dict(ring=430, headY=-80, yaw=140, jaw=30, leaf=-30)), (1.3, dict(ring=330, yaw=220)), (1.45, dict(ring=430, yaw=380)), (1.7, dict(ring=330, yaw=460)), (1.85, dict(ring=430, yaw=620)), (2.1, dict(ring=300, yaw=690)), (2.9, K(G, ring=0, curl=0, headY=0, yaw=720))], base=G, marks=(0.9, 2.1), wave=lambda t: dict(wag=t / 0.7)),
]
