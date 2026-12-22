"""crawler_clips.py: a miner: it digs, it heaves, it spits on its hands."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR, common, K
from crawler import KIND

rig = C.rigger(KIND)
G = dict(up=18, out=24, wrist=14, grip=20, lid=12, cross=-24, y=0.02, pitch=4, eyes=4)
DUG = dict(y=-1.70, pitch=38, up=-20, out=-10, wide=-0.3, grip=0)
CLIPS = common(guard=G, w=0.9, walk=0.56) + [
    # acid: it sits back like a dog, throat full, horn at the sky; then the whole head comes down
    Clip('atk_acid', 1.4, [(0, G), (0.25, dict(pitch=-30, y=0.02, z=-0.20, up=-20, out=30, eyes=20, lid=-10)), (0.65, dict(pitch=-48, y=0.08, z=-0.34, up=-34, out=20, jaw=30, eyes=34)), (0.70, dict(pitch=-50)), (0.77, dict(pitch=24, y=-0.06, z=0.26, up=10, out=56, eyes=-10, lid=60)), (0.88, dict(pitch=18, z=0.20)), (1.4, K(G, z=0, jaw=0))], base=G, marks=(0.7, 0.8), wave=lambda t: dict(y=0.03 * sin(t, 0.09), roll=2 * sin(t, 0.13)) if 0.3 < t < 0.7 else {}),
    # erupt: under the ground; the horn, a shudder; then all of it up out of the hole, shovels first
    Clip('atk_erupt', 1.95, [(0, DUG), (0.30, dict(y=-1.40, pitch=10)), (0.75, dict(y=-1.24, pitch=-6)), (0.80, dict(y=-1.30)), (0.90, dict(y=0.72, pitch=-34, up=112, out=26, grip=40, wide=0, air=1, lid=-20)), (1.05, dict(y=0.80, pitch=-20, up=100, out=50)), (1.25, dict(y=-0.24, pitch=10, air=0, wide=0.2, up=-10, out=50, lid=40)), (1.95, K(G, wide=0))], base=DUG, marks=(0.8, 1.05), wave=lambda t: dict(roll=7 * sin(t, 0.10), kick=t / 0.2) if t < 0.8 else dict(kick=t / 0.2)),
    # pinch: both shovels thrown wide like a man about to hug; clapped shut
    Clip('atk_pinch', 1.4, [(0, G), (0.28, dict(up=26, out=70, cock=16, grip=46, pitch=-8, z=-0.14, y=0.08)), (0.53, dict(up=30, out=92, cock=30, grip=54, pitch=-14, z=-0.22, y=0.12, lid=-10)), (0.62, dict(up=0, out=-34, cock=-24, grip=20, pitch=10, z=0.36, y=-0.04)), (0.80, dict(out=-30, z=0.32)), (1.1, dict(out=10, z=0.08)), (1.4, K(G, z=0, cock=0))], base=G, marks=(0.55, 0.80)),
    # down it goes: horn in, shovels going like a dog at a bone
    Clip('sp_burrow', 0.66, [(0, G), (0.12, dict(pitch=34, y=0.10, up=10, out=20)), (0.60, DUG), (0.66, DUG)], base=G, wave=lambda t: dict(upL=50 * sin(t, 0.14), upR=50 * sin(t, 0.14, 0.5), roll=6 * sin(t, 0.14)) if t < 0.6 else {}),
]
