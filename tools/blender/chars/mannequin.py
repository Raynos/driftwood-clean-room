"""mannequin.py: the plain figure that proves the path: capsules on the hero's skeleton, one bone each."""
import math

import numpy as np

from pose import frame


def capsule(a, b, r0, r1, seg=10, rings=3, squash=1.0):
    a, b = np.asarray(a, float), np.asarray(b, float); M = frame(b - a, [0, 0, 1]); L = np.linalg.norm(b - a)
    P, N, I = [], [], []
    prof = [(-r0 * math.cos(t), r0 * math.sin(t), -math.cos(t), math.sin(t)) for t in np.linspace(0, math.pi / 2, rings + 1)] + [(L + r1 * math.sin(t), r1 * math.cos(t), math.sin(t), math.cos(t)) for t in np.linspace(0, math.pi / 2, rings + 1)]
    for x, r, nx, nr in prof:
        for k in range(seg):
            t = 2 * math.pi * k / seg; c, s = math.cos(t), math.sin(t)
            P.append(a + M @ [x, c * r, s * r * squash]); N.append(M @ [nx, nr * c, nr * s])
    for i in range(len(prof) - 1):
        for k in range(seg):
            q = [i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k]
            I += [q[0], q[1], q[2], q[0], q[2], q[3]]
    return np.array(P), np.array(N), np.array(I)


def build(sk):
    at = sk.at; parts = []
    def add(bone, cap, col): parts.append((sk.index[bone], *cap, col))
    skin, shirt, teal, brown, red, hair = (0.86, 0.5, 0.3), (0.9, 0.82, 0.65), (0.05, 0.28, 0.32), (0.22, 0.08, 0.03), (0.75, 0.05, 0.04), (0.3, 0.08, 0.03)
    add('hips', capsule(at('hips') + [-.05, -.02, 0], at('hips') + [.05, -.02, 0], .095, .095), teal)
    add('spine', capsule(at('spine'), at('chest'), .095, .105), shirt); add('chest', capsule(at('chest') + [0, .03, 0], at('chest') + [0, .12, 0], .12, .10), shirt)
    add('neck', capsule(at('neck'), at('head'), .042, .042), skin)
    h = at('head'); add('head', capsule(h + [0, .10, .015], h + [0, .16, .0], .115, .115), skin); add('head', capsule(h + [0, .03, .06], h + [0, .06, .05], .05, .07), skin)
    add('head', capsule(h + [0, .12, .12], h + [0, .115, .145], .012, .008), red)
    add('head', capsule(h + [0, .2, -.03], h + [0, .30, -.05], .1, .01), hair)
    for S in 'LR':
        add('arm' + S, capsule(at('arm' + S), at('fore' + S), .045, .038), shirt); add('fore' + S, capsule(at('fore' + S), at('hand' + S), .036, .028), skin)
        d = at('hand' + S) - at('fore' + S); d /= np.linalg.norm(d)
        add('hand' + S, capsule(at('hand' + S) + d * .02, at('hand' + S) + d * .07, .024, .03), skin)
        for f in ('index', 'fingers', 'thumb'):
            A, B = at(f + 'A' + S), at(f + 'B' + S); w = .017 if f == 'fingers' else .01
            add(f + 'A' + S, capsule(A, B, w, w * .95, 6, 2), skin); add(f + 'B' + S, capsule(B, B + (B - A) * .9, w * .9, w * .8, 6, 2), red if f == 'index' else skin)
        add('leg' + S, capsule(at('leg' + S), at('shin' + S), .075, .055), teal); add('shin' + S, capsule(at('shin' + S), at('foot' + S), .05, .04), skin)
        f = at('foot' + S); add('foot' + S, capsule([f[0], .045, -.045], [f[0], .04, .08], .045, .04), brown); add('toe' + S, capsule([f[0], .035, .1], [f[0], .032, .135], .035, .032), brown)
    P = np.concatenate([p[1] for p in parts]); N = np.concatenate([p[2] for p in parts]); C = np.concatenate([np.tile(p[4], (len(p[1]), 1)) for p in parts]); o = 0; I = []
    for p in parts: I.append(p[3] + o); o += len(p[1])
    J = np.concatenate([np.tile([p[0], 0, 0, 0], (len(p[1]), 1)) for p in parts]); W = np.tile([1.0, 0, 0, 0], (len(P), 1))
    return dict(POSITION=P, NORMAL=N, COLOR_0=C, JOINTS_0=J, WEIGHTS_0=W, indices=np.concatenate(I))
