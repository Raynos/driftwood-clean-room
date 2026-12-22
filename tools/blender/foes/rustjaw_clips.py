"""rustjaw_clips.py: Rustjaw moves like a man carrying a wardrobe, and knows how to drop it on you."""
import crabs as C
from anim import Clip, sin
from crab_clips import SPR as S0, common, K
from rustjaw import KIND

rig = C.rigger(KIND)
SPR = S0 + [(['chain'], 60, 5, 0.6)]
CALM = dict(upR=-6, outR=10, gripR=6, upL=4, lid=24, cross=-16)
G = dict(upR=18, outR=16, wristR=12, gripR=24, upL=30, outL=14, wristL=10, gripL=18, lid=8, cross=-26, y=0.04, pitch=-3, eyes=4, jaw=10)
SORE = K(G, roll=-8, y=-0.10, upR=-4, upL=14, lidR=40, lid=16, jaw=24, bellR=9)
LIMP = dict(y=-0.36, pitch=9, roll=7, upR=-12, outR=40, gripR=34, upL=-14, outL=34, lid=6, lidL=38, eyes=6, splay=38, jaw=46, bell=0.10, bellR=-16, wide=0.16)
SHUT = dict(y=-0.62, bell=1, wide=-0.42, upR=-4, outR=-46, cockR=-40, gripR=-14, upL=-10, outL=-40, eyes=-85, lid=30, cross=-20, jaw=0, z=-0.05)
base = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=1.5, walk=0.74) if c.name not in ('idle2', 'death')]
hard = lambda t: K(dict(roll=1.8 * sin(t, 0.09)))
CLIPS = base + [
    # he raps the bell with the small claw and listens to it
    Clip('idle2', 3.6, [(0, CALM), (0.6, dict(upL=80, outL=26, wristL=40, eyes=-12, yaw=8)), (0.75, dict(upL=66, outL=14, wristL=60)), (0.83, dict(upL=80, bellR=5)), (0.98, dict(upL=66)), (1.08, dict(upL=80, bellR=-4)), (1.4, dict(bellR=0, lid=60, splay=10, roll=8)), (2.4, dict(lid=62, roll=8)), (2.8, dict(upL=4, outL=0, wristL=0, lid=20, roll=0, yaw=0, splay=0, eyes=0)), (3.6, CALM)], base=CALM),
    # a bell on the floor of the hold; it shivers; a claw comes out; it stands up
    Clip('enter', 2.0, [(0, SHUT), (0.45, SHUT), (0.70, dict(y=-0.50, bell=0.84, eyes=0, lid=6)), (0.95, dict(y=-0.52, bell=0.86, cockR=-20, outR=-10)), (1.15, dict(y=0.24, bell=-0.10, pitch=-18, wide=0.08, upR=74, outR=22, cockR=0, gripR=46, upL=66, outL=30, gripL=40, jaw=54, lid=-16, eyes=-10)), (1.60, dict(y=0.20, upR=78, jaw=58)), (1.72, dict(jaw=-4)), (2.0, K(G, wide=0, bell=0))], base=SHUT, wave=lambda t: dict(bellR=5 * sin(t, 0.09)) if 0.2 < t < 0.5 else dict(roll=1.6 * sin(t, 0.1)) if 1.2 < t < 1.6 else {}),
    Clip('idleH', 2.2, [(0, SORE), (1.1, dict(roll=-5))], loop=True, base=SORE, wave=lambda t: dict(y=0.05 * sin(t, 1.1), upR=5 * sin(t, 1.1), jaw=8 * sin(t, 1.1), bellR=3 * sin(t, 2.2))),
    Clip('moveH', 0.9, [(0, K(SORE, pitch=5))], loop=True, base=K(SORE, pitch=5), wave=lambda t: dict(gait=t / 0.9, stepZ=0.26, step=0.18, y=0.06 * sin(t, 0.45), roll=6 * sin(t, 0.9), bellR=5 * sin(t, 0.9, 0.2))),
    # the sweep: he turns his back on you to load it
    Clip('atk_clawSweep', 2.1, [(0, G), (0.40, dict(yaw=-44, roll=-8, upR=20, outR=70, gripR=40, y=-0.06)), (0.90, dict(yaw=-66, roll=-12, upR=24, outR=92, cockR=24, gripR=52, y=-0.12, jaw=34)), (1.04, dict(yaw=20, outR=20, upR=4, roll=4, z=0.30, y=0.02)), (1.20, dict(yaw=62, outR=-30, cockR=-26, gripR=10, roll=10, jaw=50)), (1.55, dict(yaw=46, z=0.1, jaw=20)), (2.1, K(G, yaw=0, roll=0, z=0, cockR=0))], base=G, marks=(0.9, 1.2), wave=lambda t: hard(t) if 0.55 < t < 0.9 else {}),
    # the bell: up on his hind legs with it held over him by both claws; then he rings the floor
    Clip('atk_bellSlam', 3.5, [(0, G), (0.55, dict(pitch=-20, y=0.30, bell=0.30, upR=84, outR=30, upL=84, outL=30, gripR=40, gripL=40, eyes=-10)), (1.20, dict(pitch=-34, y=0.62, z=-0.24, bell=0.42, upR=104, upL=104, jaw=44, lid=-14)), (1.30, dict(pitch=4, y=-0.62, z=0.0, bell=1.0, wide=0.06, upR=0, upL=0, outR=40, outL=40, jaw=0, lid=60, eyes=-85)), (1.42, dict(y=-0.52, bell=0.93)), (1.55, dict(y=-0.62, bell=1.0)), (2.40, dict(y=-0.60, bell=1.0, lid=30)), (2.75, dict(y=-0.20, bell=0.3, eyes=0)), (3.5, K(G, wide=0, bell=0, z=0, bellR=0))], base=G, marks=(1.2, 2.4), wave=lambda t: hard(t) if 0.7 < t < 1.2 else dict(bellR=7 * (2.4 - t) * sin(t, 0.16)) if 1.3 < t < 2.4 else {}),
    # the spin: into the bell, a slow wind the wrong way, then a top
    Clip('atk_shellSpin', 3.6, [(0, G), (0.35, dict(y=-0.40, bell=0.75, eyes=-60, wide=-0.2, outR=-20, upR=0, upL=0, outL=-30, yaw=0)), (0.62, K(SHUT, yaw=20)), (1.0, K(SHUT, yaw=86, cockR=-46)), (1.15, dict(yaw=20, y=-0.42, roll=8)), (2.40, dict(yaw=-1420, y=-0.42, roll=8)), (2.75, dict(yaw=-1690, y=-0.30, bell=0.5, wide=0.1, outR=40, upR=0, roll=-8, lid=40, eyes=20)), (3.1, dict(yaw=-1800, roll=10, y=-0.2, bell=0)), (3.6, K(G, yaw=-1800, roll=0, z=0, wide=0, cockR=0, outL=14))], base=G, marks=(1.0, 2.4), wave=lambda t: dict(roll=6 * sin(t, 0.35), pitch=6 * sin(t, 0.35, 0.25)) if 1.1 < t < 2.5 else {}),
    # barnacles: the small claw goes back over his shoulder, wrenches, and throws overarm
    Clip('atk_barnacles', 1.9, [(0, G), (0.32, dict(upL=112, outL=30, wristL=50, gripL=30, yaw=16, pitch=-22, y=0.24, upR=-26, outR=62, eyes=-18, splayL=14)), (0.45, dict(gripL=-16, bellR=-8)), (0.62, dict(upL=104, outL=48, bellR=6, yaw=24)), (0.90, dict(upL=92, outL=64, wristL=54, pitch=-34, y=0.36, upR=-34, outR=84, yaw=30, bellR=0)), (1.02, dict(upL=-14, outL=-10, wristL=-24, gripL=40, pitch=12, yaw=-20, z=0.18, y=-0.05, outR=10, upR=30)), (1.10, dict(upL=-20)), (1.5, dict(yaw=-6, z=0.05)), (1.9, K(G, yaw=0, z=0))], base=G, marks=(0.9, 1.1)),
    # the haul: the chain whirled at his side, thrown; then hand over hand, and you with it
    Clip('atk_haul', 2.1, [(0, G), (0.30, dict(upL=56, outL=70, gripL=-10, yaw=22, roll=6, upR=-6)), (0.80, dict(upL=66, outL=84, yaw=32, roll=8, pitch=-8)), (0.92, dict(upL=0, outL=-16, wristL=-10, yaw=-24, z=0.40, pitch=10, gripL=30, chain=-100)), (1.05, dict(gripL=-10)), (1.30, dict(yaw=18, z=-0.20, pitch=-14, outL=16, upL=24, chain=-90)), (1.48, dict(yaw=-14, z=0.10, pitch=2, upL=0, outL=-10)), (1.74, dict(yaw=24, z=-0.28, pitch=-16, outL=26, upL=30)), (1.88, dict(yaw=-8, z=0, pitch=0)), (2.0, dict(yaw=20, z=-0.2, pitch=-10)), (2.1, K(G, outR=60, yaw=-30, z=0, chain=0))], base=G, marks=(0.8, 2.0), wave=lambda t: dict(chain=t * 900 % 360 if False else 60 * sin(t, 0.26), chainR=60 * sin(t, 0.26, 0.25), upL=9 * sin(t, 0.26)) if 0.25 < t < 0.82 else {}),
    Clip('tuck', 2.4, [(0, SHUT)], loop=True, base=SHUT, wave=lambda t: dict(bellR=1.6 * sin(t, 1.2), y=0.02 * sin(t, 2.4), bell=-0.05 * max(0, sin(t, 2.4)) ** 4, gripR=8 * max(0, sin(t, 2.4)) ** 4)),
    # the bell slides off its hook, tolls once, and comes down over him for good; one claw is left outside
    Clip('death', 2.5, [(0, G), (0.12, dict(pitch=-24, y=0.24, upR=80, upL=80, outR=30, outL=30, jaw=60, lid=-20)), (0.55, dict(pitch=-16, y=0.10, roll=12, upR=50, upL=40, lid=20)), (0.95, dict(pitch=8, y=-0.30, roll=-6, wide=0.2, upR=-10, upL=-10, outR=40, outL=30, jaw=40, lid=50, bell=0.2)), (1.20, dict(bell=0.45, bellR=14)), (1.42, dict(y=-0.60, bell=1.04, eyes=-85, bellR=0, pitch=0, roll=0, wide=-0.3, lid=90, outL=-30)), (1.55, dict(bell=0.95, bellR=-7)), (1.70, dict(bell=1.0, bellR=4)), (1.85, dict(bellR=-2, upR=-2, gripR=30)), (2.1, dict(bellR=0, gripR=-10)), (2.5, dict(upR=-8, gripR=-14, y=-0.64))], base=G),
]
