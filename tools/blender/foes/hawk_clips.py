"""hawk_clips.py: one trick, done at a frightening speed."""
import birds as B
from anim import Clip, sin
from birds import G, DART, K_ as K
from hawk import KIND

rig = B.rigger(KIND); SPR = B.SPR
CLIPS = B.common(beat=0.46) + [
    # strafe: it stops dead in the air, stood on its tail, wings straight up and shaking sparks; then it is a thrown knife; then it hauls out
    Clip('atk_strafe', 2.4, [(0, G), (0.26, dict(beat=0.2, pitch=-50, wing=50, bend=14, y=0.24, z=-0.20, leg=-34, foot=-10, neck=30, head=16, tail=-30, crest=50, jaw=30)), (0.74, dict(beat=0, pitch=-62, wing=70, bend=16, y=0.36, z=-0.30, neck=36, head=22, tail=-40, lid=16, jaw=36)), (0.80, dict(y=0.38)), (0.90, K(DART, pitch=8, y=0, z=0.1, jaw=10)), (1.90, K(DART, pitch=4, y=0, z=0.1, jaw=10)), (2.04, dict(pitch=-42, sweep=0, fold=0, tipf=0, wing=44, bend=12, leg=-20, foot=-10, tail=-30, neck=18, head=0, crest=30)), (2.2, dict(beat=1.0, wing=14)), (2.4, K(G, bend=0, z=0, y=0, tail=0, jaw=0))], base=G, marks=(0.8, 1.9), wave=lambda t: dict(flap=t / 0.46, wingL=3 * sin(t, 0.07), wingR=3 * sin(t, 0.07, 0.5)) if t < 0.8 else dict(flap=t / 0.46, roll=16 * sin(t, 0.55)) if 0.95 < t < 1.9 else dict(flap=t / 0.46)),
]
