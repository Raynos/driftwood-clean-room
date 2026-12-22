"""tyrant_clips.py: Cindermaw is a mountain with a temper: slow to lean, and nothing stops the lean once it starts."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR as S0, common, K
from tyrant import KIND

rig = C.rigger(KIND)
SPR = S0 + [(['mount'], 240, 9)]
CALM = dict(up=-4, out=8, grip=6, lid=26, cross=-18)
G = dict(up=26, out=20, wrist=12, grip=24, lid=10, cross=-28, y=0.04, pitch=-3, eyes=4)
SORE = K(G, roll=-8, y=-0.12, upR=-22, upL=6, lidR=36, lid=14, mountR=-6, gripL=14)
LIMP = dict(y=-0.46, pitch=14, roll=-6, up=-20, out=46, grip=36, lid=8, lidL=40, eyes=8, splay=30, wide=0.20, mount=10, mountR=8)
base = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=1.6, walk=0.80) if c.name not in ('idle2', 'death')]
hard = lambda t, k=1.0: dict(roll=1.8 * k * sin(t, 0.09), mountR=2.6 * k * sin(t, 0.07))
CLIPS = base + [
    # the crater hiccups; it holds a claw over it, ashamed
    Clip('idle2', 3.2, [(0, CALM), (0.5, dict(y=-0.10, eyes=10)), (0.62, dict(y=0.16, mount=-9, lid=-30, eyes=-24)), (0.8, dict(y=0, mount=4)), (1.2, dict(upL=96, outL=-10, wristL=30, eyes=-14, lid=10)), (2.2, dict(upL=96, outL=-10, lid=30, yaw=8)), (2.7, dict(upL=0, outL=0, wristL=0, yaw=0, eyes=0, mount=0)), (3.2, CALM)], base=CALM),
    # a hill in the caldera; it splits its grin, and stands
    Clip('enter', 2.0, [(0, dict(y=-0.78, up=-24, out=-30, lid=92, wide=-0.2, eyes=-60)), (0.40, dict(y=-0.76, lid=92, eyes=-60)), (0.62, dict(lid=20, eyes=0)), (0.95, dict(y=-0.62, lid=0)), (1.20, dict(y=0.34, pitch=-22, up=88, out=44, grip=50, wide=0.10, lid=-20, eyes=-14, mount=-8)), (1.65, dict(y=0.30, up=92, out=48, grip=54)), (2.0, K(G, wide=0, mount=0))], base=G, wave=lambda t: hard(t, 1.4) if 0.65 < t < 0.95 or 1.25 < t < 1.6 else {}),
    Clip('idleH', 2.4, [(0, SORE), (1.2, dict(roll=-4))], loop=True, base=SORE, wave=lambda t: dict(y=0.06 * sin(t, 1.2), up=5 * sin(t, 1.2), mountR=4 * sin(t, 0.3) * max(0, sin(t, 2.4)))),
    Clip('moveH', 0.96, [(0, K(SORE, pitch=6))], loop=True, base=K(SORE, pitch=6), wave=lambda t: dict(gait=t / 0.96, stepZ=0.26, step=0.18, y=0.07 * sin(t, 0.48), roll=6 * sin(t, 0.96), mountR=6 * sin(t, 0.96, 0.2))),
    # claw: one claw hauled out wide and low behind it, the mountain leaning away; then a scythe of hot rock
    Clip('atk_claw', 1.9, [(0, G), (0.36, dict(yaw=-34, roll=-12, upR=6, outR=78, gripR=44, upL=36, outL=-10, y=-0.10)), (0.85, dict(yaw=-52, roll=-20, upR=2, outR=100, cockR=26, gripR=56, y=-0.20, eyes=10)), (0.97, dict(yaw=28, roll=8, outR=0, upR=14, z=0.42, y=0.04, mountR=10)), (1.10, dict(yaw=52, outR=-36, cockR=-26, gripR=-10, roll=12)), (1.45, dict(yaw=36, z=0.12, mountR=0)), (1.9, K(G, yaw=0, roll=0, z=0, cockR=0))], base=G, marks=(0.85, 1.10), wave=lambda t: hard(t, 0.7) if 0.45 < t < 0.85 else {}),
    # volley: it digs in both claws, puts its head down, and points the crater at you like a gun
    Clip('atk_volley', 2.0, [(0, G), (0.35, dict(pitch=26, y=-0.12, z=-0.16, up=-30, out=34, grip=0, eyes=-34, wide=0.16, lid=14)), (0.95, dict(pitch=46, y=-0.04, z=-0.30, up=-52, out=40, eyes=-52, lid=-6, mount=8)), (1.00, dict(pitch=47)), (1.05, dict(pitch=10, z=-0.52, y=-0.24, mount=-20)), (1.20, dict(pitch=22, z=-0.44, mount=6)), (1.6, dict(pitch=8, z=-0.10, up=-10, mount=0)), (2.0, K(G, wide=0, z=0))], base=G, marks=(1.0, 1.2), wave=lambda t: hard(t, 1.6 * min(1, t)) if 0.4 < t < 1.0 else dict(z=-0.10 * max(0, sin(t, 0.07))) if 1.0 <= t < 1.2 else {}),
    # eruption: straight up on its hind legs, both claws at the sky like a man lifting a car, belly bare; then all of it down
    Clip('atk_eruption', 3.6, [(0, G), (0.50, dict(pitch=-24, y=0.24, up=80, out=44, grip=40, eyes=-10)), (1.20, dict(pitch=-40, y=0.56, z=-0.30, up=112, out=34, wrist=30, grip=54, lid=-16, eyes=-22, mount=-8)), (1.31, dict(pitch=18, y=-0.52, z=0.16, up=-34, out=22, wrist=-20, grip=0, wide=0.22, lid=60, mount=14)), (1.45, dict(pitch=8, y=-0.40, mount=-10)), (1.60, dict(pitch=12, y=-0.48, mount=4)), (2.40, dict(pitch=10, y=-0.44, lid=20, mount=0)), (3.0, dict(pitch=6, y=-0.26, up=-14)), (3.6, K(G, wide=0, z=0))], base=G, marks=(1.2, 2.4), wave=lambda t: hard(t, 1.4) if 0.6 < t < 1.2 else dict(hard(t, 2.4 * (2.4 - t))) if 1.35 < t < 2.4 else {}),
    # ram: a bull with a mountain on. It backs up, folds both claws before its face for a prow, paws the floor, and goes
    Clip('atk_ram', 3.5, [(0, G), (0.40, dict(z=-0.44, y=-0.16, pitch=8, up=54, out=-34, wrist=30, grip=0, lid=30, mount=8)), (0.95, dict(z=-0.72, y=-0.28, pitch=16, up=66, out=-46, wrist=44, lid=44, eyes=-20, wide=0.14, mount=14)), (1.10, dict(z=-0.76)), (1.22, dict(z=0.34, y=-0.08, pitch=24, mount=-12, wide=0)), (2.30, dict(z=0.34, pitch=22, mount=-8)), (2.40, dict(z=0.10, pitch=-14, y=0.10, mount=12)), (2.70, dict(pitch=6, y=-0.14, up=20, out=10, wrist=10, lid=20, mount=0)), (3.5, K(G, z=0, wide=0))], base=G, marks=(1.1, 2.4), wave=lambda t: dict(hard(t, 0.8), gait=t / 0.34, step=0.10, stepZ=0.10) if 0.45 < t < 1.1 else dict(gait=t / 0.30, step=0.18, stepZ=0.34, y=0.05 * sin(t, 0.15), roll=4 * sin(t, 0.30)) if 1.1 <= t < 2.35 else {}),
    # the mountain answers: arms wide, both claws driven into the floor to the elbow, its back to the sky; it heaves, and the floor comes up
    Clip('atk_mountain', 2.45, [(0, G), (0.30, dict(up=70, out=74, grip=44, pitch=-14, y=0.20)), (0.50, dict(up=-44, out=92, wrist=-26, grip=0, pitch=-6, y=-0.46, wide=0.26, lid=50)), (1.10, dict(up=-50, out=96, pitch=-16, y=-0.54, mount=-16, lid=64, eyes=16)), (1.20, dict(y=-0.56)), (1.32, dict(up=24, out=70, wrist=20, pitch=-26, y=0.26, mount=18, lid=-20, eyes=-24)), (1.45, dict(y=0.18, mount=-10)), (1.80, dict(pitch=6, y=-0.16, up=6, out=30, mount=4, lid=20)), (2.45, K(G, wide=0, z=0))], base=G, marks=(1.2, 1.45), wave=lambda t: hard(t, 2.0 * min(1, t)) if 0.5 < t < 1.2 else {}),
    # it runs dry: the claws drop, the mountain tips, and it kneels round its own fire
    Clip('death', 2.5, [(0, G), (0.12, dict(pitch=-28, y=0.36, up=96, out=50, grip=54, lid=-30, eyes=-30, mount=-14)), (0.60, dict(pitch=-20, y=0.26, roll=8, up=84, lid=10)), (0.95, dict(pitch=10, y=-0.36, roll=-6, up=-16, out=60, mount=16, wide=0.24, lid=30)), (1.10, dict(y=-0.26, mount=4)), (1.30, dict(y=-0.50, pitch=14, roll=-9)), (1.8, dict(lid=70, up=-24, out=30, grip=6, mountR=-10)), (2.5, dict(y=-0.62, pitch=16, roll=-11, lid=95, eyes=30, splay=26, out=20, mountR=-14, mount=14, wide=0.30))], base=G, wave=lambda t: hard(t, 1.5) if 0.15 < t < 0.75 else {}),
]
