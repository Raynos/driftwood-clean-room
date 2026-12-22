"""rig.py: the character skeleton (V3, lane hero). One set of bone names for the whole cast; a body is a few numbers.

Axes are the game's: +Y up, +Z the way the body faces, +X its LEFT. Every bone's rest rotation is the identity,
so a pose is one rotation per bone in its parent's frame, and a clip solved for one body can be solved again for
another (pose.py works in shares of the leg and the arm, not in metres).
The rest pose is an A: arms down and out by `arm_out` degrees, feet flat, looking ahead.
"""
import math

import numpy as np

V = lambda *a: np.array(a, dtype=np.float64)

# the body the sculpt's numbers are written against (hero_sculpt.py `fit` carries them to HERO_BODY)
DRAFT_BODY = dict(
    hip_y=0.845, hip_x=0.088, knee_y=0.468, ankle_y=0.088, ankle_z=-0.018, ball_y=0.026, ball_z=0.092, heel_z=-0.075, foot_x=0.100,
    pelvis_y=0.885, spine_y=0.985, chest_y=1.120, neck_y=1.322, head_y=1.414, head_z=0.004, crown_y=1.690,
    clav_x=0.030, clav_y=1.272, shoulder_x=0.132, shoulder_y=1.262, shoulder_z=-0.014,
    upper=0.243, fore=0.214, palm=0.078, finger=0.070, arm_out=42.0,
)
HERO_BODY = dict(DRAFT_BODY, hip_y=0.930, knee_y=0.508, pelvis_y=0.972, spine_y=1.068, chest_y=1.192, neck_y=1.368, head_y=1.404, crown_y=1.712, clav_y=1.332, shoulder_y=1.322)


class Skeleton:
    def __init__(self, body=None, extra=()):
        self.b = b = dict(HERO_BODY, **(body or {}))
        self.names, self.parent, self.pos = [], [], []
        add = self._add
        add('hips', None, V(0, b['pelvis_y'], 0))
        add('spine', 'hips', V(0, b['spine_y'], -0.004))
        add('chest', 'spine', V(0, b['chest_y'], -0.010))
        add('neck', 'chest', V(0, b['neck_y'], -0.020))
        add('head', 'neck', V(0, b['head_y'], b['head_z'] - 0.012))
        add('jaw', 'head', V(0, b['head_y'] + 0.045, b['head_z'] + 0.010))
        t = math.radians(b['arm_out'])
        self.arm_out = t
        for s, S in ((1, 'L'), (-1, 'R')):
            d = V(s * math.sin(t), -math.cos(t), 0)          # down the arm
            inw = V(-s * math.cos(t), -math.sin(t), 0)       # the way the palm faces
            fwd = V(0, 0, 1)
            add('clav' + S, 'chest', V(s * b['clav_x'], b['clav_y'], 0.012))
            sh = V(s * b['shoulder_x'], b['shoulder_y'], b['shoulder_z'])
            el = sh + d * b['upper']; wr = el + d * b['fore']
            add('arm' + S, 'clav' + S, sh)
            add('fore' + S, 'arm' + S, el)
            add('twist' + S, 'fore' + S, el + d * b['fore'] * 0.55)
            add('hand' + S, 'fore' + S, wr)
            k = b['palm'] / 0.078
            add('thumbA' + S, 'hand' + S, wr + (d * 0.020 + fwd * 0.024 + inw * 0.010) * k)
            add('thumbB' + S, 'thumbA' + S, wr + (d * 0.044 + fwd * 0.046 + inw * 0.018) * k)
            add('indexA' + S, 'hand' + S, wr + (d * 0.080 + fwd * 0.020) * k)
            add('indexB' + S, 'indexA' + S, wr + (d * 0.110 + fwd * 0.021 + inw * 0.004) * k)
            add('fingersA' + S, 'hand' + S, wr + (d * 0.079 - fwd * 0.010) * k)
            add('fingersB' + S, 'fingersA' + S, wr + (d * 0.109 - fwd * 0.011 + inw * 0.004) * k)
            # the grip: the middle of a closed fist, +Z out of the thumb side, +Y back up the arm
            self.grip = getattr(self, 'grip', {})
            self.grip[S] = wr + (d * 0.082 + inw * 0.026 + fwd * 0.006) * k
        for s, S in ((1, 'L'), (-1, 'R')):
            add('leg' + S, 'hips', V(s * b['hip_x'], b['hip_y'], 0))
            add('shin' + S, 'leg' + S, V(s * (b['hip_x'] + b['foot_x']) * 0.5, b['knee_y'], 0.010))
            add('foot' + S, 'shin' + S, V(s * b['foot_x'], b['ankle_y'], b['ankle_z']))
            add('toe' + S, 'foot' + S, V(s * b['foot_x'], b['ball_y'], b['ball_z']))
        self.anim_n = len(self.names)          # what the clips drive; the rest swing on springs in the game
        for n, p, pos in extra:
            add(n, p, np.asarray(pos, float))
        self.index = {n: i for i, n in enumerate(self.names)}
        self.rest = np.array(self.pos)
        self.thigh = np.linalg.norm(self.at('shinL') - self.at('legL'))
        self.shin = np.linalg.norm(self.at('footL') - self.at('shinL'))
        self.leg = self.thigh + self.shin
        self.arm = b['upper'] + b['fore']

    def _add(self, name, parent, pos):
        self.names.append(name); self.parent.append(-1 if parent is None else self.names.index(parent)); self.pos.append(np.asarray(pos, float))

    def at(self, name):
        return self.rest[self.names.index(name)] if hasattr(self, 'rest') else self.pos[self.names.index(name)]

    def local(self, i):
        p = self.parent[i]
        return self.rest[i] - (self.rest[p] if p >= 0 else 0)
