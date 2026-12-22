"""mother_clips.py: she is kind, and slow, and glad you came; then she is none of those."""
import crabs as C
import stalker as T
from anim import Clip, sin
from crab_clips import SPR as S0, common, K
from mother import KIND

rig = C.rigger(KIND)
SPR = S0 + T.lspr(5) + [(['veil1', 'veil2'], 40, 6), (['eggs'], 50, 5)]
CALM = dict(up=20, out=-20, wrist=-20, grip=4, lid=40, cross=4, y=-0.10)
G = dict(up=40, out=16, wrist=-6, grip=20, lid=16, cross=-20, y=0.05, pitch=0, jaw=0)
SORE = K(G, roll=-7, y=-0.16, upR=0, outR=30, lid=8, cross=-30, jaw=22, fanl=-10, lure=16)
LIMP = dict(y=-0.70, pitch=16, up=-28, out=54, wrist=-10, grip=30, lid=14, lidL=36, wide=0.16, jaw=44, lure=44, hook=26, fanl=16)
base = [c for c in common(calm=CALM, guard=G, limp=LIMP, w=1.5, walk=0.80) if c.name != 'idle2']
CLIPS = base + [
    # she counts her eggs, and hushes them
    Clip('idle2', 3.4, [(0, CALM), (0.6, dict(pitch=16, y=0.06, up=-30, out=-26, wrist=10, lid=70)), (2.4, dict(pitch=18, y=0.06, up=-34, lid=70, yaw=6)), (3.4, K(CALM, pitch=0, yaw=0))], base=CALM, wave=lambda t: dict(eggs=10 * sin(t, 0.9), eggsR=8 * sin(t, 0.9, 0.25), wristL=8 * sin(t, 0.9), wristR=8 * sin(t, 0.9, 0.5)) if 0.5 < t < 2.6 else {}),
    # folded shut like a flower with her lights out before her; she rises, opens, and the coronet fans
    Clip('enter', 2.0, [(0, dict(y=-0.86, wide=-0.34, up=60, out=-40, wrist=-60, lid=92, lure=66, hook=20, fanl=-40, pitch=20)), (0.45, dict(y=-0.80, lid=92, lure=60)), (1.15, dict(y=0.36, wide=0, up=70, out=70, wrist=10, grip=40, lid=30, lure=-22, hook=-10, fanl=30, pitch=-16)), (1.35, dict(lid=-10, jaw=0)), (1.50, dict(jaw=70, pitch=-6)), (1.75, dict(jaw=64)), (2.0, K(G, lure=0, hook=0, fanl=0))], base=G),
    Clip('idleH', 2.2, [(0, SORE), (1.1, dict(roll=-3))], loop=True, base=SORE, wave=lambda t: dict(y=0.06 * sin(t, 1.1), up=6 * sin(t, 1.1), jaw=9 * sin(t, 0.55), lureR=6 * sin(t, 0.55))),
    Clip('moveH', 0.84, [(0, K(SORE, pitch=8))], loop=True, base=K(SORE, pitch=8), wave=lambda t: dict(gait=t / 0.84, stepZ=0.34, step=0.24, y=0.06 * sin(t, 0.42), roll=6 * sin(t, 0.84), jaw=8 * sin(t, 0.42))),
    # lure: up on the tips of her legs, thin as a candle, arms open wide, all five lights spread: come here, dear
    Clip('atk_lure', 2.8, [(0, G), (0.40, dict(y=0.44, wide=-0.24, up=50, out=70, wrist=20, grip=50, pitch=-10, lure=-26, hook=-14, fanl=26, lid=30, cross=10)), (0.90, dict(y=0.66, wide=-0.36, up=56, out=96, wrist=26, grip=56, pitch=-14, lure=-34, fanl=40, lid=40)), (1.10, dict(pitch=2, up=36, out=80, lure=24, hook=20)), (1.9, dict(y=0.60, out=50, lure=30, pitch=6)), (2.70, dict(y=0.40, out=10, lure=20, pitch=0, wide=-0.2)), (2.8, K(G, wide=0, lure=0, fanl=0, hook=0))], base=G, marks=(0.9, 2.7), wave=lambda t: dict(lureR=16 * sin(t, 0.9), roll=5 * sin(t, 0.9, 0.2), gripL=20 * sin(t, 0.45), gripR=20 * sin(t, 0.45, 0.5)) if t > 0.8 and t < 2.7 else {}),
    # bite: the face goes back and down behind her hands, and opens, and opens
    Clip('atk_bite', 1.9, [(0, G), (0.30, dict(z=-0.36, y=-0.24, pitch=-20, up=64, out=64, wrist=20, grip=46, jaw=60, lid=-10, lure=-40)), (0.60, dict(z=-0.48, y=-0.34, pitch=-32, up=78, out=80, jaw=96, lid=-30, eyes=-10, lure=-50)), (0.65, dict(z=-0.50)), (0.74, dict(z=0.62, y=-0.06, pitch=20, up=10, out=-20, jaw=84, lure=30)), (0.80, dict(jaw=-6, lid=60)), (0.90, dict(z=0.58)), (1.35, dict(z=0.20, pitch=8, lid=30)), (1.9, K(G, z=0, lure=0))], base=G, marks=(0.65, 0.90), wave=lambda t: dict(roll=2.4 * sin(t, 0.08)) if 0.3 < t < 0.65 else {}),
    # web: a kiss gathered in both hands, held at her lips; and blown
    Clip('atk_web', 1.6, [(0, G), (0.30, dict(up=52, out=-52, wrist=-56, grip=-4, pitch=14, y=-0.20, lid=70, lure=36, fanl=-30, z=-0.10)), (0.75, dict(up=60, out=-60, wrist=-66, pitch=22, y=-0.34, lid=80, lure=46, fanl=-44, z=-0.18)), (0.80, dict(pitch=23)), (0.88, dict(up=40, out=84, wrist=20, grip=50, pitch=-18, y=0.16, z=0.14, lid=0, jaw=30, lure=-30, fanl=36)), (1.0, dict(out=90)), (1.6, K(G, z=0, jaw=0, lure=0, fanl=0))], base=G, marks=(0.8, 0.92), wave=lambda t: dict(roll=4 * sin(t, 0.3)) if 0.2 < t < 0.8 else {}),
    # leap: she lies flat down in her own legs, lights out behind; then she is above you
    Clip('atk_leap', 2.25, [(0, G), (0.35, dict(y=-0.80, pitch=-4, wide=0.20, up=30, out=100, lure=-70, lid=-10)), (0.80, dict(y=-1.06, pitch=-8, wide=0.32, up=40, out=110, lure=-84, jaw=20)), (0.85, dict(y=-1.08)), (0.96, dict(y=0.60, pitch=-34, air=0.8, wide=0, up=112, out=40, jaw=70, lure=30)), (1.20, dict(y=0.70, pitch=4, air=0.9, up=114)), (1.36, dict(y=-0.40, pitch=26, air=0, up=-20, out=16, wide=0.24, jaw=0, lid=40, lure=50)), (1.40, dict(y=-0.52)), (1.75, dict(y=-0.36, pitch=14)), (2.25, K(G, wide=0, lure=0))], base=G, marks=(0.85, 1.40), wave=lambda t: dict(roll=2 * sin(t, 0.08), kick=t / 0.34) if 0.4 < t < 0.85 else dict(kick=t / 0.34)),
    # the lights go out one by one; she sits down among her legs, and folds her hands
    Clip('death', 2.5, [(0, G), (0.12, dict(pitch=-30, y=0.40, up=100, out=60, jaw=90, lid=-30, lure=-60, fanl=40)), (0.60, dict(pitch=-20, y=0.20, roll=10, up=70, jaw=70)), (1.00, dict(pitch=10, y=-0.60, roll=-4, up=10, out=50, wide=0.2, jaw=20, lure=40, fanl=0)), (1.12, dict(y=-0.50)), (1.5, dict(y=-0.80, up=30, out=-20, wrist=-30, lid=50, lure=70, hook=30, jaw=0)), (2.0, dict(wide=-0.2, lid=80, up=40, out=-40, wrist=-50)), (2.5, dict(y=-1.02, pitch=20, roll=-8, lid=95, lure=90, hook=40, fanl=-20))], base=G),
]
