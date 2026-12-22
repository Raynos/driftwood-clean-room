"""crab_clips.py: what every crab does. Distances are in shell half-widths."""
from anim import Clip, sin

K = lambda b, **k: dict(b, **k)
CALM = dict(up=0, grip=8, lid=-30, cross=0)
GUARD = dict(up=34, out=6, wrist=16, grip=26, lid=-6, cross=-16, y=0.05, pitch=-4, eyes=6)
LIMP = dict(y=-0.30, pitch=5, up=-14, out=26, wrist=-22, grip=4, lid=8, lidL=34, eyes=8, splay=38, wide=0.10, jaw=20)


def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.22 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


def common(calm=CALM, guard=GUARD, limp=LIMP, w=1.0, walk=0.60, speed=3.2):
    """`w` weight: the heavier the slower it breathes and bobs"""
    T = 1.0 + 0.8 * w; lazy = lambda t, T: dict(y=0.035 * sin(t, T), up=4 * sin(t, T, 0.1), eyes=4 * sin(t, T, 0.3), splay=3 * sin(t, T))
    run = lambda sx, sz: (lambda t: dict(gait=t / walk, stepX=sx, stepZ=sz, step=0.26, y=0.05 * sin(t, walk / 2), roll=4 * sin(t, walk), up=9 * sin(t, walk), eyes=7 * sin(t, walk / 2, 0.2), splay=4 * sin(t, walk)))
    return [
        Clip('idle', 2 * T, [(0, calm), (T * 0.8, dict(yaw=5, splay=6)), (T * 1.4, dict(yaw=-4))], loop=True, base=calm, wave=lambda t: K(lazy(t, T), gripL=16 * max(0, sin(t, T)) ** 6, gripR=16 * max(0, sin(t, T, 0.5)) ** 6, lid=0)),
        # it washes one eye with a claw, blinks, and looks about for whoever saw
        Clip('idle2', 3.0, [(0, calm), (0.45, dict(upL=62, outL=-34, wristL=42, gripL=2, eyesL=16, splayL=-20, lidL=70, yaw=6)), (1.35, dict(upL=62, outL=-34, lidL=70, eyesL=16, splayL=-20)), (1.7, dict(upL=0, outL=0, wristL=0, eyesL=0, splayL=0, lidL=0, yaw=0)), (2.05, dict(yaw=26, splay=12, eyes=-6, y=0.10)), (2.45, dict(yaw=-24, y=0.10)), (3.0, K(calm, yaw=0, splay=0, eyes=0, y=0))], base=calm, wave=lambda t: dict(upL=8 * sin(t, 0.28)) if 0.45 < t < 1.35 else {}),
        Clip('guard', T, [(0, guard), (T * 0.5, dict(roll=3, gripL=16)), (T * 0.75, dict(roll=-3, gripR=16))], loop=True, base=guard, wave=lambda t: K(lazy(t, T), y=0.05 * sin(t, T / 2))),
        Clip('move', walk, [(0, K(guard, pitch=6))], loop=True, base=K(guard, pitch=6), wave=run(0, 0.30)),
        Clip('side', walk, [(0, K(guard, roll=-6))], loop=True, base=K(guard, roll=-6), wave=run(0.34, 0)),
        Clip('stagger', 1.8, [(0, limp)], loop=True, base=limp, wave=lambda t: dict(roll=7 * sin(t, 1.8), yaw=5 * sin(t, 1.8, 0.25), y=0.03 * sin(t, 0.9), eyesL=20 * sin(t, 0.9), eyesR=20 * sin(t, 0.9, 0.5), splayL=16 * sin(t, 0.9, 0.25), splayR=16 * sin(t, 0.9, 0.75))),
        Clip('reel', 0.9, [(0, K(limp, y=-0.14)), (0.45, dict(roll=8))], loop=True, base=K(limp, y=-0.14), wave=lambda t: dict(eyes=14 * sin(t, 0.45), up=8 * sin(t, 0.45), roll=6 * sin(t, 0.9))),
        # broken: the blow lifts it off its feet and drops it flat, legs out
        Clip('fall', 0.75, [(0, guard), (0.07, dict(y=0.34, pitch=-30, z=-0.20, up=96, out=60, grip=50, eyes=-30, lid=-40, air=0.6)), (0.22, dict(y=0.30, pitch=-26, z=-0.34)), (0.38, dict(y=-0.50, pitch=14, up=-24, out=64, air=0, wide=0.34, eyes=40, lid=80)), (0.50, dict(y=-0.26, pitch=2, wide=0.24, eyes=0)), (0.75, K(limp, z=-0.30, air=0))], base=guard, wave=lambda t: dict(kick=t / 0.3)),
        # on its back: legs at the sky, claws beating the sand
        Clip('flipped', 0.9, [(0, dict(roll=178, y=-0.10, air=1, up=20, out=40, grip=24, lid=-40, eyes=-24))], loop=True, base=dict(roll=178, y=-0.10, air=1, up=20, out=40, grip=24, lid=-40, eyes=-24), wave=lambda t: dict(kick=t / 0.45, roll=9 * sin(t, 0.9), upL=34 * sin(t, 0.45), upR=34 * sin(t, 0.45, 0.5), splay=10 * sin(t, 0.45), pitch=5 * sin(t, 0.45))),
        # knocked up off its feet, over, down on its back, and the legs fold one after another
        Clip('death', 1.7, [(0, guard), (0.08, dict(y=0.25, pitch=-24, up=70, out=40, grip=44, lid=-40, air=0.5)), (0.30, dict(y=0.55, roll=110, air=1)), (0.52, dict(y=-0.10, roll=182, up=30, out=50)), (0.66, dict(y=0.10, roll=176)), (0.80, dict(y=-0.10, roll=180, lid=10)), (1.25, dict(up=60, out=-20, grip=0, lid=95, eyes=30)), (1.7, dict(up=66, out=-26, lid=98))], base=guard, wave=lambda t: dict(kick=t / 0.3 if t < 1.0 else 1.0 / 0.3 + (1 - (1 - min(1, (t - 1) / 0.6)) ** 2) * 0.3)),
        flinch('F', z=-0.14, pitch=-14, eyes=-26, up=22, lid=66, grip=20), flinch('B', z=0.14, pitch=13, eyes=24, lid=50, up=-12), flinch('L', x=-0.14, roll=13, splay=14, eyesL=20, lid=66, upL=26, outL=24), flinch('R', x=0.14, roll=-13, splay=14, eyesR=20, lid=66, upR=26, outR=24),
    ]


SPR = [(['stalkL', 'lidL'], 260, 13), (['stalkR', 'lidR'], 260, 13)]
