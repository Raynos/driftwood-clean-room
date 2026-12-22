"""pincer_clips.py: Old Pincer: everything he does starts with dragging the fist somewhere."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR as S0, common, K
from pincer import KIND

rig = C.rigger(KIND)
SPR = S0 + [(['beard1', 'beard2'], 90, 7)]
CALM = dict(upR=-8, outR=6, gripR=6, upL=10, lid=26, cross=-14, roll=-3)
G = dict(upR=16, outR=12, wristR=14, gripR=22, upL=40, wristL=16, gripL=22, lid=12, cross=-24, y=0.05, pitch=-3, eyes=5)
SORE = K(G, roll=-9, y=-0.10, upR=-6, upL=22, lidL=44, lid=14, crown=-16, jaw=10)
LIMP = dict(y=-0.40, pitch=10, roll=-8, upR=-14, outR=34, gripR=30, upL=-12, outL=30, lid=8, lidL=36, eyes=8, splay=36, crown=26, wide=0.14)
base = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=1.2, walk=0.62) if c.name != 'idle2']
CLIPS = base + [
    # he polishes his crown straight; it slides back
    Clip('idle2', 3.4, [(0, CALM), (0.5, dict(upL=92, outL=-26, wristL=20, gripL=30, eyes=-10, splay=8)), (0.9, dict(gripL=6, crown=14)), (1.6, dict(crown=16, upL=92)), (2.0, dict(upL=10, outL=0, wristL=0, eyes=0, splay=0)), (2.3, dict(crown=16, lid=40)), (2.55, dict(crown=-6, lid=-6, eyes=-12)), (2.75, dict(crown=2)), (3.4, K(CALM, crown=0, eyes=0, gripL=0))], base=CALM),
    # up out of the pool, crown first; the fist comes down like a gavel; and he glares
    Clip('enter', 2.0, [(0, dict(y=-1.1, lid=80, upR=-20, upL=0)), (0.55, dict(y=0.05, lid=60, pitch=-6)), (0.85, dict(upR=66, outR=20, gripR=40, pitch=-16, lid=-10, y=0.14)), (1.05, dict(upR=70)), (1.17, dict(upR=-16, gripR=-10, pitch=10, y=-0.16, crown=12, lid=24)), (1.4, dict(y=0, crown=-4, pitch=4)), (2.0, K(G, crown=0))], base=G),
    Clip('idleH', 2.0, [(0, SORE), (1.0, dict(roll=-6))], loop=True, base=SORE, wave=lambda t: dict(y=0.05 * sin(t, 1.0), upR=5 * sin(t, 1.0), eyes=5 * sin(t, 1.0, 0.2))),
    Clip('moveH', 0.8, [(0, K(SORE, pitch=5))], loop=True, base=K(SORE, pitch=5), wave=lambda t: dict(gait=t / 0.8, stepZ=0.28, step=0.2, y=0.06 * sin(t, 0.4), roll=6 * sin(t, 0.8), upR=5 * sin(t, 0.4))),
    # crush: the fist swung wide out to his side, mouth of it open; then clapped shut across you
    Clip('atk_crush', 1.9, [(0, G), (0.40, dict(yaw=-26, roll=-9, upR=26, outR=66, wristR=10, gripR=40, upL=20, x=-0.10, lid=4)), (0.85, dict(yaw=-38, roll=-13, upR=32, outR=88, cockR=20, gripR=54, x=-0.16, y=-0.10, eyes=12)), (0.97, dict(yaw=30, roll=6, upR=6, outR=-34, cockR=-20, gripR=50, z=0.34, x=0, y=0.02)), (1.03, dict(gripR=-24, yaw=34)), (1.10, dict(outR=-38)), (1.45, dict(yaw=22, gripR=-10, z=0.12)), (1.9, K(G, yaw=0, roll=0, z=0, cockR=0))], base=G, marks=(0.85, 1.10), wave=lambda t: dict(roll=1.6 * sin(t, 0.09)) if 0.5 < t < 0.85 else {}),
    # slam: he goes up on his back legs with the fist straight over his crown; the whole crab comes down on it
    Clip('atk_slam', 2.25, [(0, G), (0.45, dict(pitch=-22, y=0.22, upR=88, outR=-6, wristR=22, gripR=-14, upL=60, outL=30)), (1.0, dict(pitch=-32, y=0.42, z=-0.20, upR=112, outR=-14, wristR=34, gripR=-22, eyes=-14, upL=66)), (1.11, dict(pitch=20, y=-0.34, z=0.26, upR=-26, wristR=-26, outR=-10, upL=-10, lid=34, crown=18)), (1.25, dict(y=-0.30, crown=-6)), (1.6, dict(pitch=12, y=-0.16, upR=-20, crown=0)), (2.25, K(G, z=0, outL=0))], base=G, marks=(1.0, 1.25), wave=lambda t: dict(roll=2 * sin(t, 0.10)) if 0.6 < t < 1.0 else {}),
    # scuttle: down behind the fist like a man behind a door, legs drumming; then the door runs at you
    Clip('atk_scuttle', 2.3, [(0, G), (0.35, dict(y=-0.24, pitch=8, z=-0.34, upR=20, outR=-30, wristR=6, gripR=-16, upL=-6, wide=0.10, lid=36)), (0.80, dict(y=-0.30, z=-0.52, pitch=10, outR=-38, cockR=-24)), (0.88, dict(y=-0.05, z=0.12, pitch=14)), (1.40, dict(y=-0.05, z=0.16, pitch=14)), (1.55, dict(pitch=-12, z=0, upR=4, outR=20)), (2.3, K(G, wide=0, cockR=0))], base=G, marks=(0.8, 1.4), wave=lambda t: dict(gait=t / (0.16 if t < 1.4 else 0.6), step=0.12 if t < 0.8 else 0.26, stepZ=0.0 if t < 0.8 else 0.34, roll=3 * sin(t, 0.16)) if 0.3 < t < 1.5 else {}),
]
