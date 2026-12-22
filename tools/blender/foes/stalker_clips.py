"""stalker_clips.py: it moves like something being lowered on strings."""
import crabs as C
import stalker as T
from anim import Clip, sin
from crab_clips import SPR, common, K

rig = C.rigger(T.KIND)
SPR = SPR + T.lspr(1)
CALM = dict(up=16, out=-16, wrist=-24, grip=0, lid=30, cross=-6, y=-0.16)
G = dict(up=34, out=6, wrist=-10, grip=10, lid=8, cross=-26, y=0.04, pitch=2, eyes=0)
LIMP = dict(y=-0.62, pitch=12, up=-26, out=50, wrist=-20, lid=10, lidL=40, splay=10, wide=0.16, jaw=26, lure=40, hook=30)
CLIPS = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=0.9, walk=0.62) if c.name not in ('idle2',)] + [
    # it cleans its scythes, one on the other, and looks at you round them
    Clip('idle2', 3.0, [(0, CALM), (0.5, dict(up=46, out=-34, yaw=10)), (2.3, dict(up=46, out=-34, lid=4, yaw=-8)), (3.0, K(CALM, yaw=0))], base=CALM, wave=lambda t: dict(wristL=16 * sin(t, 0.7), wristR=-16 * sin(t, 0.7), lureR=14 * sin(t, 1.4)) if 0.4 < t < 2.4 else {}),
    # web: it folds itself up small and tall, head down between its knees, the lure drawn right back; then spits
    Clip('atk_web', 1.45, [(0, G), (0.28, dict(y=0.34, pitch=-30, z=-0.24, up=-10, out=-30, wrist=-60, wide=-0.30, lure=-60, jaw=34, eyes=20)), (0.70, dict(y=0.50, pitch=-46, z=-0.40, up=-20, out=-36, wrist=-70, wide=-0.36, lure=-80, jaw=50, lid=-10)), (0.75, dict(pitch=-47)), (0.82, dict(y=-0.10, pitch=26, z=0.24, up=10, out=60, wrist=0, wide=0.05, lure=40, jaw=60, lid=50)), (0.92, dict(pitch=22)), (1.45, K(G, z=0, jaw=0, lure=0, wide=0))], base=G, marks=(0.75, 0.85), wave=lambda t: dict(roll=3 * sin(t, 0.10)) if 0.35 < t < 0.75 else {}),
    # leap: down on its belly, every knee above its head; then gone, all legs in, both scythes over you
    Clip('atk_leap', 2.1, [(0, G), (0.35, dict(y=-0.70, pitch=-6, z=-0.16, wide=0.22, up=60, out=60, lid=-14)), (0.75, dict(y=-0.92, pitch=-10, z=-0.24, wide=0.34, up=74, out=74, wrist=20)), (0.80, dict(y=-0.94)), (0.90, dict(y=0.50, pitch=-30, z=0, wide=0, air=0.8, up=112, out=30, wrist=30)), (1.12, dict(y=0.60, pitch=6, air=0.9, up=110)), (1.27, dict(y=-0.30, pitch=26, air=0, up=-24, out=10, wrist=-26, wide=0.20, lid=30)), (1.32, dict(y=-0.44)), (1.6, dict(y=-0.30, pitch=14)), (2.1, K(G, wide=0))], base=G, marks=(0.8, 1.3), wave=lambda t: dict(roll=2 * sin(t, 0.08), kick=t / 0.3) if 0.4 < t < 0.8 else dict(kick=t / 0.3)),
    # stab: one scythe goes up and back over its shoulder, long and still, like a pen about to write; then down
    Clip('atk_stab', 1.35, [(0, G), (0.26, dict(upR=100, outR=30, wristR=40, yaw=-18, roll=-10, y=0.18, z=-0.16, upL=-10, outL=-20)), (0.52, dict(upR=124, outR=36, wristR=58, yaw=-26, roll=-14, y=0.28, z=-0.24)), (0.62, dict(upR=-16, outR=-16, wristR=-14, yaw=16, roll=6, y=-0.16, z=0.44, pitch=14)), (0.75, dict(upR=-20, z=0.40)), (1.0, dict(z=0.10, yaw=4)), (1.35, K(G, yaw=0, roll=0, z=0))], base=G, marks=(0.55, 0.75)),
]
