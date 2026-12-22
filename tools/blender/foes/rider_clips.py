"""rider_clips.py: three attacks, three shapes in the sky: an arrowhead, a cross, a fist."""
import birds as B
from anim import Clip, sin
from birds import G as G0, DART, K_ as K
from rider import KIND

rig = B.rigger(KIND); SPR = B.SPR + [([f's1{n}', f's2{n}', f's3{n}'], 30, 5) for n in 'LR']
G = K(G0, beat=0.8, neck=10)
SORE = K(G, beat=1.0, roll=10, wingL=-16, bendL=-14, neck=16, head=4, lidL=30, jaw=16, legL=-40, crest=-10)
PERCH = dict(beat=0, y=0.0, pitch=-26, sweep=58, fold=22, tipf=16, wing=-24, bend=-10, leg=26, foot=0, neck=6, head=20, tail=-8, lid=26, cross=22, crest=-14, str=-10)
CALL = dict(beat=0, y=0.10, pitch=-40, wing=36, bend=12, leg=20, foot=0, neck=-24, head=-16, jaw=44, crest=60, lid=0, cross=34, tail=-20, str=0)
CLIPS = [c for c in B.common(w=2, beat=0.72, guard=G) if c.name != 'stagger'] + [
    Clip('sp_perch', 3.2, [(0, PERCH), (0.9, dict(headY=30)), (1.3, dict(headY=30)), (1.8, dict(headY=-34)), (2.6, dict(headY=-34, headR=10)), (3.0, dict(headY=0, headR=0))], loop=True, base=PERCH, wave=lambda t: dict(y=0.012 * sin(t, 1.6), str=4 * sin(t, 1.6), lid=70 * max(0, 1 - abs(t - 1.55) / 0.09))),
    Clip('sp_lift', 1.4, [(0, PERCH), (0.25, dict(y=-0.08, wing=-20, neck=20)), (0.50, CALL), (1.05, dict(jaw=48, wing=40)), (1.4, K(G, y=0.1, sweep=0, fold=0, tipf=0, bend=0, tail=0, str=0))], base=PERCH, wave=lambda t: dict(flap=t / 0.72, headR=3 * sin(t, 0.08) if 0.5 < t < 1.05 else 0)),
    Clip('enter', 2.0, [(0, PERCH), (0.35, dict(headY=0, neck=16)), (0.75, CALL), (1.55, dict(jaw=50, wing=42)), (2.0, K(G, y=0, sweep=0, fold=0, tipf=0, bend=0, tail=0, str=0))], base=PERCH, wave=lambda t: dict(flap=t / 0.72, headR=3 * sin(t, 0.08) if 0.7 < t < 1.55 else 0)),
    Clip('idleH', 1.44, [(0, SORE)], loop=True, base=SORE, wave=lambda t: dict(flap=t / 0.72, roll=8 * sin(t, 1.44), neck=5 * sin(t, 0.72), jaw=8 * sin(t, 0.72), legL=12 * sin(t, 0.72))),
    Clip('moveH', 1.30, [(0, K(SORE, pitch=4))], loop=True, base=K(SORE, pitch=4), wave=lambda t: dict(flap=t / 0.65, roll=9 * sin(t, 1.30), neck=4 * sin(t, 0.65))),
    # struck out of the storm: one wing gone dead, feet kicking, the mane blown flat
    Clip('stagger', 1.2, [(0, K(B.LIMP, beat=0.6, wingR=-40, bendR=-20, neck=-20))], loop=True, base=K(B.LIMP, beat=0.6, wingR=-40, bendR=-20, neck=-20), wave=lambda t: dict(flap=t / 0.4, roll=16 * sin(t, 1.2), headR=12 * sin(t, 0.6), legL=22 * sin(t, 0.4), legR=22 * sin(t, 0.6))),
    Clip('fall', 0.8, [(0, G), (0.08, dict(beat=0, z=-0.24, pitch=-64, wing=64, bend=24, leg=-70, jaw=50, crest=60, neck=-30, lid=-20)), (0.28, dict(z=-0.34, pitch=-40, roll=60, wing=30, y=-0.10)), (0.5, dict(pitch=-20, roll=-30, y=-0.24)), (0.8, K(B.LIMP, beat=0.6, wingR=-40, bendR=-20, z=-0.2, bend=0))], base=G, wave=lambda t: dict(flap=t / 0.4)),
    # dive: up on its tail, wings snapped shut above it into one tall blade, head down along it, looking at you; then the arrow
    Clip('atk_stormDive', 2.6, [(0, G), (0.35, dict(beat=0.1, y=0.24, z=-0.16, pitch=-34, wing=66, bend=10, neck=34, head=20, leg=-30, foot=-20, tail=-10, jaw=0, crest=-20)), (0.92, dict(beat=0, y=0.40, z=-0.26, pitch=-40, wing=84, bend=6, neck=44, head=30, leg=-44, str=20, lid=22, cross=36)), (1.00, dict(y=0.42)), (1.12, K(DART, pitch=6, y=0, z=0.12, lid=10, str=0)), (2.0, K(DART, pitch=4, y=0, z=0.12, str=0)), (2.18, dict(pitch=-44, sweep=0, fold=0, tipf=0, wing=44, bend=14, leg=-30, foot=-20, tail=-30, neck=16, head=0)), (2.4, dict(beat=0.8, wing=16)), (2.6, K(G, bend=0, z=0, tail=0))], base=G, marks=(1.0, 2.0), wave=lambda t: dict(flap=t / 0.72, wingL=2 * sin(t, 0.08), wingR=2 * sin(t, 0.08, 0.5)) if t < 1.0 else dict(flap=t / 0.72, roll=10 * sin(t, 0.5)) if 1.1 < t < 2.0 else dict(flap=t / 0.72)),
    # bolts: it hangs upright in the air, wings straight out like a cross, head thrown back, and screams for it
    Clip('atk_bolts', 2.1, [(0, G), (0.35, dict(beat=0.1, pitch=-66, wing=4, bend=0, y=0.10, neck=-20, head=-20, leg=36, foot=30, jaw=30, crest=60, tail=30, sweep=-10)), (1.02, dict(beat=0, pitch=-80, wing=0, sweep=-14, y=0.18, neck=-34, head=-34, jaw=56, crest=80, tail=44, lid=40)), (1.10, dict(jaw=58)), (1.18, dict(pitch=-40, neck=34, head=24, wing=-30, bend=-14, jaw=10, y=-0.04, lid=0)), (1.32, dict(wing=-34)), (1.7, dict(beat=0.6, wing=10, neck=16)), (2.1, K(G, sweep=0, bend=0, tail=0, jaw=0))], base=G, marks=(1.1, 1.3), wave=lambda t: dict(flap=t / 0.72, wingL=3 * sin(t, 0.06), wingR=3 * sin(t, 0.06, 0.5), roll=2 * sin(t, 0.09)) if 0.4 < t < 1.1 else dict(flap=t / 0.72)),
    # gale: it hugs the whole wind into its chest, a ball with a beak; and lets go of all of it
    Clip('atk_gale', 3.6, [(0, G), (0.40, dict(beat=0, pitch=14, wing=-46, bend=-44, sweep=-30, fold=-14, neck=40, head=34, leg=70, foot=60, tail=50, crest=-30, y=-0.04, lid=60)), (1.12, dict(pitch=22, wing=-58, bend=-60, sweep=-36, fold=-22, neck=54, head=40, tail=66, y=-0.10, lid=76)), (1.20, dict(y=-0.12)), (1.32, dict(pitch=-34, wing=40, bend=16, sweep=0, fold=0, neck=-20, head=-10, tail=-20, jaw=56, crest=70, y=0.14, lid=-10, leg=0, foot=0)), (1.55, dict(beat=1.5, wing=14, bend=0)), (2.60, dict(beat=1.5, jaw=50)), (3.0, dict(beat=0.8, jaw=0, pitch=-10)), (3.6, K(G, tail=0, y=0))], base=G, marks=(1.2, 2.6), wave=lambda t: dict(flap=t / 0.72, roll=3 * sin(t, 0.09)) if 0.4 < t < 1.2 else dict(flap=t / 0.35) if t > 1.4 else dict(flap=t / 0.72)),
]
