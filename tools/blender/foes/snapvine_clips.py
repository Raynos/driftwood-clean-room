"""snapvine_clips.py: a snake's manners and a salad's prospects."""
import plants as V
from anim import Clip, sin
from plants import K_ as K
from snapvine import KIND

rig = V.rigger(KIND); SPR = V.SPR
CALM = dict(lean=6, lid=24, jaw=8, cross=6, head=6); G = dict(lean=-14, bow=8, head=2, jaw=20, lid=2, cross=30, leaf=8)
CLIPS = V.common(CALM, G) + [
    # spit: it swallows, all the way down; leans back with its cheeks shut and its nose up; ptoo
    Clip('atk_spit', 1.4, [(0, G), (0.20, dict(lean=40, bow=26, head=20, jaw=0, lid=40, leaf=-6)), (0.62, dict(lean=-74, bow=-14, head=-34, jaw=-4, lid=66, cross=36, leaf=26)), (0.70, dict(lean=-78)), (0.76, dict(lean=54, bow=0, head=-26, gape=84, lid=-14)), (0.84, dict(lean=40, gape=70)), (1.1, dict(lean=10, gape=20, head=0)), (1.4, K(G, gape=0))], base=G, marks=(0.7, 0.8), wave=lambda t: dict(headR=7 * sin(t, 0.12) if 0.2 < t < 0.7 else 0)),
    # bite: the neck folds into a spring and the trap opens flat like a book
    Clip('atk_bite', 1.45, [(0, G), (0.22, dict(coil=0.42, lean=-30, head=-20, gape=80, lid=-16, leaf=20)), (0.50, dict(coil=0.55, lean=-46, head=-24, gape=128, leaf=30)), (0.55, dict(coil=0.56)), (0.64, dict(coil=0, lean=118, bow=0, head=0, gape=90, leaf=-10)), (0.72, dict(gape=0, jaw=-2)), (0.76, dict(lean=112, headR=20)), (1.0, dict(lean=70, headR=-10, jaw=10)), (1.45, K(G, headR=0))], base=G, marks=(0.55, 0.75), wave=lambda t: dict(side=4 * sin(t, 0.08) if 0.2 < t < 0.55 else 0)),
    # tangle: nose to the ground, every leaf standing on end; it heaves at its own roots; they come up where you are
    Clip('atk_tangle', 1.95, [(0, G), (0.30, dict(lean=66, bow=30, head=34, jaw=0, lid=50, leaf=60, turn=0)), (0.85, dict(lean=88, bow=36, head=44, lid=70, leaf=86, small=60)), (1.0, dict(lean=90, y=0)), (1.08, dict(lean=-40, bow=-10, head=-40, gape=60, leaf=-30, y=0.08, lid=-10)), (1.25, dict(lean=-34, y=0, gape=50)), (1.95, K(G, gape=0, small=0))], base=G, marks=(1.0, 1.25), wave=lambda t: dict(turn=30 * sin(t, 0.28) if 0.3 < t < 1.0 else 0, rust=8 if 0.3 < t < 1.0 else 0, ph=t)),
]
