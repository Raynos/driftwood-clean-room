"""hunger_clips.py: how Old Hunger moves (V3, lane foes). It has all the weight in the sea: nothing starts fast but the bite.
Three sets: `wall_` and its blows for the face in the wall of water (the tentacles are tentacle.py's), the swimmer's, and the
stranded one's, whose sewn eye is held where the sim keeps the part the hero hits (`pin`)."""
import math

import numpy as np

import hunger as M
from anim import Clip, sin
from pose import eul
from sdf import A

SP = ['b1', 'b2', 'b3', 'b4', 'b5', 'tail']
HEAD = A(0, 0.05, -0.60)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); o = {'root': (g('pitch'), g('yaw'), g('roll'))}; hd = (g('head'), g('headY'), g('headR')); o['head'] = hd; o['jaw'] = (g('jaw'), g('jawY'), g('jawR'))
    o['lidU'] = (-78 * g('eye') + g('squint') * 30, 0, 0); o['lidD'] = (46 * g('eye') - g('squint') * 14, 0, 0); o['eye'] = (g('lookP'), g('lookY'), 0); o['throat'] = (max(0, g('jaw')) * 0.8, 0, g('spin'))
    for i, b in enumerate(SP): o[b] = (g('hump') / 6 + g('beatP') * math.sin(6.283 * (g('wag') - i * 0.12)) * (0.3 + i / 6), g('curl') / 6 + g('beat') * math.sin(6.283 * (g('wag') - i * 0.13)) * (0.25 + i / 6), 0)
    for i in range(1, 6): o[f'lure{i}'] = (g('lure') * (0.5 if i == 1 else 0.3) if i < 5 else 0, 0, g('lureR') * 0.3)
    for s, S in ((1, 'L'), (-1, 'R')): u = g('fins') + g('fins' + S); o['pec1' + S] = (g('row') * 0.6, -s * g('sweep') * 0.6, s * u * 0.6); o['pec2' + S] = (g('row') * 0.4, -s * g('sweep') * 0.4, s * u * 0.35); o['pec3' + S] = (g('row') * 0.4, 0, s * u * 0.25)
    o['mast'] = (0, 0, 0); at = A(g('x'), g('y'), g('z')); p = g('pin')
    if p > 0: at = at * (1 - p) + p * (A(g('x'), 0.08 + g('y'), g('z')) - eul(o['root']) @ (HEAD + eul(hd) @ (M.EYE - HEAD)))
    o['at'] = tuple(at); return o


SPR = [(['lure2', 'lure3', 'lure4', 'lure5'], 60, 5, 0.12), (['b4', 'b5', 'tail'], 40, 7)] + [(['pec2' + s, 'pec3' + s], 55, 7) for s in 'LR']

SLEEP = dict(jaw=6, fins=-14, head=8, lure=16)
WALL = dict(jaw=16, head=-4, fins=6, lure=-16)
SWIM = dict(y=1.75, jaw=12, head=0, fins=4)
STRAND = dict(pin=1, eye=0.86, jaw=20, headR=0, curl=96, fins=-10, lure=-14, lureR=100, pitch=4, squint=0.15)
DOWN = dict(pin=1, eye=1.0, jaw=54, jawR=9, curl=70, fins=-34, lure=6, lureR=135, pitch=12, headR=20, head=6, lookP=16, squint=-0.1, y=-0.25)
WDOWN = dict(jaw=58, jawR=8, head=24, headR=20, fins=-30, lure=60, lureR=50, y=-0.9, z=0.4)
K = lambda b, **k: dict(b, **k)


def sea(T, k=1.0): return lambda t: dict(wag=t / T, beat=11 * k, row=8 * k * sin(t, T, 0.2), fins=7 * k * sin(t, T), jaw=3 * k * sin(t, T, 0.3), spin=360 * t / T, lure=5 * k * sin(t, T, 0.1))
def gasp(T, k=1.0): return lambda t: dict(y=0.05 * k * sin(t, T), jaw=9 * k * sin(t, T, 0.1), wag=t / T, beat=5 * k, fins=8 * k * sin(t, T, 0.4), headR=1.5 * sin(t, T, 0.2), lookY=9 * sin(t, T, 0.6), spin=360 * t / T, lure=4 * k * sin(t, T))
def shake(a, b, T=0.10, k=1.0, **more): return lambda t: dict({'headR': 1.8 * k * sin(t, T), 'jaw': 3 * k * sin(t, T * 0.9)}, spin=720 * t) if a < t < b else dict(spin=720 * t)
def flinch(n, **k): return Clip('flinch' + n, 0.5, [(0, {q: 0 for q in k}), (0.07, k), (0.22, {q: v * -0.2 for q, v in k.items()}), (0.5, {q: 0 for q in k})], add=True, loose=0.6)


CLIPS = [
    Clip('idle', 6.0, [(0, SLEEP)], loop=True, base=SLEEP, wave=lambda t: dict(wag=t / 6, beat=9, row=9 * sin(t, 6.0), fins=9 * sin(t, 6.0, 0.2), y=0.12 * sin(t, 6.0), jaw=5 * sin(t, 6.0), spin=60 * t)),
    # ---- the face in the wall
    Clip('wall', 4.0, [(0, WALL), (1.6, dict(headY=8, jaw=22)), (2.9, dict(headY=-7, jaw=12))], loop=True, base=WALL, wave=lambda t: dict(headR=3 * sin(t, 4.0), jaw=4 * sin(t, 2.0), fins=8 * sin(t, 4.0), spin=90 * t, lure=6 * sin(t, 4.0, 0.2), wag=t / 4, beat=6)),
    Clip('enter', 4.0, [(0, dict(jaw=0, head=16, z=-1.2, lure=30, fins=-20)), (1.4, dict(jaw=4, head=12, z=-0.6)), (2.3, dict(jaw=2, head=18, z=-0.3, lure=20)), (2.75, dict(jaw=62, head=-22, z=0.8, fins=40, lure=-30)), (3.4, dict(jaw=66, head=-24, z=0.8, fins=44)), (4.0, WALL)], base=WALL, wave=lambda t: K(dict(spin=90 * t), **({'headR': 2.4 * sin(t, 0.12), 'jaw': 4 * sin(t, 0.09)} if 2.7 < t < 3.45 else {}))),
    # slam: it rears back with its jaw shut and its lamp up, and snaps down as the arm falls
    Clip('atk_tentacleSlam', 2.5, [(0, WALL), (0.9, dict(head=-30, jaw=2, y=0.55, z=-0.5, fins=44, lure=-36)), (1.2, dict(head=-34, jaw=0, y=0.65, z=-0.55, fins=50)), (1.36, dict(head=20, jaw=46, y=-0.45, z=0.7, fins=-24, lure=30)), (1.5, dict(head=16, jaw=52)), (2.5, K(WALL, y=0, z=0))], base=WALL, marks=(1.2, 1.5), wave=shake(0.6, 1.2)),
    # sweep: it turns its whole face away, jaw slung to one side, and swings it across
    Clip('atk_tentacleSweep', 2.4, [(0, WALL), (0.75, dict(headY=40, headR=-16, jaw=30, jawY=12, x=0.5, lureR=40)), (1.0, dict(headY=46, headR=-20, jaw=34)), (1.4, dict(headY=-42, headR=18, jaw=50, jawY=-12, x=-0.6, lureR=-50)), (1.7, dict(headY=-36, jaw=30)), (2.4, K(WALL, headY=0, headR=0, jawY=0, x=0, lureR=0))], base=WALL, marks=(1.0, 1.4), wave=shake(0.5, 1.0, k=0.6)),
    Clip('staggerW', 2.4, [(0, WDOWN), (1.2, dict(headR=15, jaw=64))], loop=True, base=WDOWN, wave=lambda t: dict(jaw=6 * sin(t, 1.2), y=0.08 * sin(t, 2.4), spin=50 * t, lure=6 * sin(t, 2.4))),
    Clip('staggerS', 2.4, [(0, K(WDOWN, y=1.5, z=0, roll=24, curl=50)), (1.2, dict(headR=14, jaw=64))], loop=True, base=K(WDOWN, y=1.5, z=0, roll=24, curl=50), wave=lambda t: dict(jaw=6 * sin(t, 1.2), y=0.16 * sin(t, 2.4), roll=6 * sin(t, 2.4, 0.2), spin=50 * t, wag=t / 2.4, beat=6)),
    # ---- the swimmer
    Clip('move', 2.4, [(0, SWIM), (1.2, dict(headY=3))], loop=True, base=SWIM, wave=sea(2.4, 1.0)),
    # charge: it coils its tail under and drops its jaw to the hinge; then it is only a mouth
    Clip('atk_charge', 4.1, [(0, SWIM), (0.7, dict(z=-1.5, head=-12, jaw=20, curl=70, fins=46, sweep=-20, hump=-20, lure=-24)), (1.1, dict(z=-2.0, head=-16, jaw=62, curl=84, fins=54, lure=-34)), (1.26, dict(z=0.8, head=8, jaw=72, curl=0, hump=0, fins=-52, sweep=46, lure=50)), (2.7, dict(z=0.8, head=6, jaw=74, fins=-50, sweep=46)), (2.85, dict(jaw=-2, head=14, z=0.5)), (3.3, dict(jaw=26, head=-6, fins=36, sweep=0, z=0)), (4.1, SWIM)], base=SWIM, marks=(1.1, 2.72), wave=lambda t: K(dict(spin=720 * t), **({'wag': t / 0.5, 'beat': 15} if 1.2 < t < 2.8 else {'headR': 2 * sin(t, 0.1)} if 0.7 < t < 1.1 else {}))),
    # ink: cheeks full, chin on its chest, then spat
    Clip('atk_ink', 2.0, [(0, SWIM), (0.42, dict(pitch=36, head=14, jaw=-3, y=2.3, z=-0.6, fins=54, hump=-46, lure=34)), (0.9, dict(pitch=44, head=20, jaw=-4, y=2.5, z=-0.9, fins=64, hump=-60)), (1.0, dict(pitch=-14, head=-20, jaw=62, y=1.9, z=0.7, fins=-30, hump=10, lure=-24)), (1.2, dict(pitch=-10, head=-16, jaw=54)), (2.0, K(SWIM, pitch=0, hump=0, z=0))], base=SWIM, marks=(0.9, 1.2), wave=shake(0.4, 0.9, k=0.7)),
    # whirl: on its tail like a bell, mouth to the ceiling, drinking
    Clip('atk_whirl', 5.7, [(0, SWIM), (0.8, dict(pitch=-34, head=-20, jaw=50, fins=60, curl=30, lure=-30, y=1.4)), (1.2, dict(pitch=-52, head=-24, jaw=70, fins=74, curl=60)), (4.7, dict(pitch=-52, head=-24, jaw=72, fins=74, curl=60)), (5.0, dict(jaw=0, pitch=-30, head=0, fins=20)), (5.7, K(SWIM, pitch=0, curl=0))], base=SWIM, marks=(1.2, 4.7), wave=lambda t: dict(spin=1080 * t, fins=10 * sin(t, 0.6), roll=9 * sin(t, 1.2), jaw=4 * sin(t, 0.3)) if 0.8 < t < 4.8 else dict(spin=1080 * t)),
    # ---- the change from one to the next (3 s): out through the wall with its mouth wide; then falling out of its own sea
    Clip('sp_flood', 3.0, [(0, K(SWIM, jaw=70, head=-30, z=-2.4, fins=60)), (0.8, dict(jaw=76, head=-20, z=0.8, fins=-30, sweep=40)), (1.7, dict(jaw=60, head=6, z=0.4)), (3.0, K(SWIM, z=0, sweep=0))], base=SWIM, wave=sea(1.0, 1.4)),
    Clip('sp_strand', 3.0, [(0, dict(pin=1, y=3.0, jaw=60, head=-26, pitch=-20, fins=60, eye=0, curl=0)), (0.55, dict(y=-0.35, jaw=30, head=14, pitch=12, fins=-40, headR=14)), (0.80, dict(y=0.35, jaw=44, headR=-8, pitch=0)), (1.05, dict(y=-0.10, jaw=8, headR=6, fins=-20, eye=0)), (1.7, dict(eye=0.0, jaw=4, squint=0.4, headR=2, y=0)), (2.05, dict(eye=1.1, squint=0, jaw=50, head=-8)), (2.5, dict(eye=1.05, jaw=54, head=-8)), (3.0, STRAND)], base=STRAND, wave=lambda t: K(dict(spin=240 * t), **({'headR': 2 * sin(t, 0.09), 'jaw': 4 * sin(t, 0.1)} if 2.0 < t < 2.55 else {}))),
    # ---- stranded
    Clip('guard', 2.6, [(0, STRAND), (1.3, dict(headY=4)), (2.0, dict(headY=-3))], loop=True, base=STRAND, wave=gasp(2.6)),
    Clip('idleH', 2.0, [(0, K(STRAND, eye=0.66, jaw=32, headR=9, lure=6, lureR=120, jawR=5)), (1.0, dict(headR=6))], loop=True, base=K(STRAND, eye=0.66, jaw=32, headR=9, lure=6, lureR=120, jawR=5), wave=gasp(2.0, 1.4)),
    # bite: the head drags back and up with the jaw on its hinge; the snap
    Clip('atk_bite', 2.3, [(0, STRAND), (0.45, dict(z=-1.1, y=0.7, head=-14, headR=-44, roll=-14, jaw=56, fins=34, eye=1.05, lure=0)), (1.0, dict(z=-1.5, y=0.95, head=-20, headR=-56, roll=-20, jaw=76, fins=48, squint=0.3)), (1.10, dict(z=1.3, y=-0.1, head=12, headR=-20, roll=0, jaw=60, fins=-20, lure=0)), (1.18, dict(jaw=-3, z=1.4, head=14, headR=0)), (1.34, dict(jaw=-2, z=1.2)), (1.7, dict(z=0.3, jaw=14, head=4)), (2.3, K(STRAND, z=0, y=0, head=0))], base=STRAND, marks=(1.0, 1.3), wave=shake(0.5, 1.0)),
    # the ring: up on its fins, and all its weight down
    Clip('atk_tidalRing', 4.2, [(0, STRAND), (0.7, dict(y=1.3, head=-10, pitch=-16, fins=-62, jaw=10, eye=0.5, lure=10)), (1.2, dict(y=1.75, head=-14, pitch=-22, fins=-74, jaw=6, eye=0.3)), (1.32, dict(y=-0.45, head=10, pitch=8, fins=40, jaw=50, eye=1.0, lure=10)), (1.55, dict(y=0.12, pitch=2, jaw=40)), (1.8, dict(y=-0.08)), (3.2, dict(y=0, pitch=4, jaw=34, fins=10, head=4)), (4.2, STRAND)], base=STRAND, marks=(1.2, 3.2), wave=shake(0.7, 1.2, k=0.8)),
    # the rain: it calls its arms: lamp straight up, head shaking no
    Clip('atk_tentacleRain', 2.4, [(0, STRAND), (0.45, dict(lure=-70, head=4, pitch=14, jaw=4, eye=1.1, headY=0, fins=84, hump=-36)), (1.1, dict(lure=-84, head=6, pitch=18, jaw=2, eye=1.15, fins=100, hump=-48)), (1.25, dict(lure=10, lureR=140, head=-6, pitch=0, jaw=44, fins=-20, hump=0)), (1.5, dict(lure=4, jaw=36)), (2.4, STRAND)], base=STRAND, marks=(1.1, 1.4), wave=lambda t: K(dict(spin=240 * t), **({'headY': 11 * sin(t, 0.34), 'lureR': 26 * sin(t, 0.34, 0.2)} if 0.4 < t < 1.12 else {}))),
    Clip('atk_call', 2.1, [(0, STRAND), (0.10, dict(head=8, jaw=4, eye=0.3, y=-0.15)), (0.42, dict(head=-30, pitch=-14, jaw=70, eye=1.1, y=0.9, fins=52, lure=26)), (1.2, dict(head=-36, pitch=-18, jaw=84, y=1.15, fins=64, lure=30)), (1.5, dict(head=-34, jaw=80, y=1.0)), (2.1, STRAND)], base=STRAND, marks=(1.2, 1.5), wave=shake(0.4, 1.5)),
    # broken: the eye flies open, the whole head is thrown up off the floor, and comes down on its chin like a ship
    Clip('fall', 1.1, [(0, STRAND), (0.10, dict(head=-34, jaw=78, eye=1.3, fins=60, y=1.0, lure=-40, lureR=-30, squint=-0.4)), (0.32, dict(head=-28, headR=-16, y=1.2, jaw=66, lookP=-30)), (0.56, dict(head=18, y=-0.75, jaw=24, headR=24, fins=-50, lureR=120, eye=0.7)), (0.72, dict(y=0.0, jaw=60, eye=1.0)), (1.1, DOWN)], base=STRAND),
    Clip('stagger', 2.2, [(0, DOWN), (1.1, dict(headR=16, jaw=60, lookP=24)), (1.6, dict(lookY=-14))], loop=True, base=DOWN, wave=lambda t: dict(jaw=6 * sin(t, 1.1), y=0.05 * sin(t, 2.2), lookY=16 * sin(t, 2.2), spin=120 / 2.2 * t, lureR=10 * sin(t, 2.2))),
    # its eye finds the lamp, the lamp goes out, the lid comes down
    Clip('death', 2.5, [(0, STRAND), (0.15, dict(head=-22, jaw=70, eye=1.2, fins=50, y=0.6, lure=-20)), (0.6, dict(head=-26, jaw=60, eye=1.1, fins=30, y=0.6)), (0.95, dict(lookP=-24, eye=0.9, jaw=40, lure=0)), (1.45, dict(head=14, headR=22, jaw=30, y=-0.45, fins=-40, lure=10, lureR=140, eye=0.6, lookP=-10)), (1.65, dict(y=-0.30, jaw=38)), (1.85, dict(y=-0.48, jaw=30)), (2.35, dict(eye=0.0, jaw=26, fins=-46, y=-0.60, lure=14, lureR=160)), (2.5, dict(eye=-0.02, y=-0.62))], base=STRAND),
    flinch('F', z=-0.20, head=-9, jaw=16, squint=1.1), flinch('B', z=0.14, head=8, jaw=10), flinch('L', x=-0.16, headR=9, headY=-8, jaw=12, squint=1.1, jawR=5), flinch('R', x=0.16, headR=-9, headY=8, jaw=12, squint=1.1, jawR=-5),
]
