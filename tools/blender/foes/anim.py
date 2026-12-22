"""anim.py: hand-keyed clips for creatures (V3, lane foes). A creature's rig function turns named controls (how far the
mantle is open, how the neck bows) into one turn a bone; a clip is keys of those controls. A control is keyed only where a
key names it. Each may lag (the overlap), a wave may lie over them (breath, a swimmer's beat), and what is loose
(fins, veils, tails) is swung by springs as the clip is baked, so it drags, overshoots and settles.
Strikes carry marks: the end of the wind-up and of the blow. The game stretches each stretch to the sim's own times."""
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../chars'))
from pose import FPS, curve, eul, m_of, q_of               # noqa: E402,F401

TAU = math.pi * 2
sin = lambda t, T=1.0, p=0.0: math.sin(TAU * (t / T + p))


def about(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); s, c = math.sin(math.radians(deg)), math.cos(math.radians(deg)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K


def arc(a, b):
    """the shortest turn that carries direction a to b"""
    a, b = a / (np.linalg.norm(a) + 1e-12), b / (np.linalg.norm(b) + 1e-12); v = np.cross(a, b); c = float(a @ b)
    if c < -0.9999: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def puffed(V, sk, Q):
    """the view a puffed-up creature is seen by (bone `puff`, see view.ts)"""
    if 'puff' not in sk.index: return V
    k = 1 + 4 / np.pi * np.arcsin(np.clip(np.asarray(Q[sk.index['puff']])[0], -1, 1)); return dict(V, at=tuple(np.asarray(V['at'], float) / k), span=V['span'] / k)


class Clip:
    def __init__(self, name, dur, keys, loop=False, marks=None, lag=None, wave=None, base=None, loose=1.0, speed=0.0, add=False):
        """keys [(t, {control: value})]; `base` the controls it rests in; `add`: laid over whatever else plays (a flinch): its first pose is nothing"""
        self.name, self.dur, self.keys, self.loop, self.marks, self.lag, self.wave, self.base, self.loose, self.speed, self.add = name, dur, keys, loop, marks, lag or {}, wave, base or {}, loose, speed, add

    def curves(self):
        names = set(self.base) | {k for _, d in self.keys for k in d}; out = {}
        for n in names:
            ks = [(t, d[n]) for t, d in self.keys if n in d]; b = self.base.get(n, 0.0)
            if not ks: ks = [(0.0, b)]
            elif not self.loop and ks[0][0] > 1e-6: ks = [(0.0, b)] + ks
            if self.marks and self.marks[0] > 0.1 and len(ks) > 1 and ks[0][0] < 1e-6 and ks[1][0] > self.marks[0] + 1e-3: ks = [ks[0], (self.marks[0] - 0.02, ks[0][1])] + ks[1:]    # what only the blow moves does not creep there all through the wind-up
            out[n] = curve([t for t, _ in ks], [float(v) for _, v in ks], self.dur if self.loop else None)
        return out

    def bake(self, sk, rig, springs=()):
        """springs [(bones root to tip, stiffness, damping[, how far it hangs straight down 0..1])]"""
        N = max(2, round(self.dur * FPS)) + (0 if self.loop else 1); cv = self.curves(); n = len(sk.names); self.N = N
        def at(t):
            c = {k: float(np.ravel(f((t - self.lag.get(k, 0)) % self.dur if self.loop else max(0.0, t - self.lag.get(k, 0))))[0]) for k, f in cv.items()}
            if self.wave:
                for k, v in self.wave(t).items(): c[k] = c.get(k, 0.0) + v
            return rig(c, t)
        L = np.zeros((N, n, 3, 3)); T = np.zeros((N, 3))
        for i in range(N):
            p = at(i * self.dur / N if self.loop else i / FPS); off = p.pop('at', (0, 0, 0)); L[i] = np.eye(3); T[i] = sk.rest[0] + np.asarray(off, float)
            for b, r in p.items(): L[i, sk.index[b]] = r if np.ndim(r) == 2 else eul(r)
        if springs and self.loose > 0: self._swing(sk, L, T, springs)
        self.Q = np.zeros((N, n, 4)); self.P = T
        for i in range(N):
            for b in range(n):
                q = np.asarray(q_of(L[i, b]), float)
                if i and np.dot(q, self.Q[i - 1, b]) < 0: q = -q
                self.Q[i, b] = q
        if self.add:                                                       # what it adds to its own first pose
            for b in range(n): m0 = m_of(self.Q[0, b]).T; self.Q[:, b] = [q_of(m0 @ m_of(q)) for q in self.Q[:, b]]
            self.P = T - T[0]
        return self

    def _swing(self, sk, L, T, springs):
        N = len(L); dt = self.dur / N if self.loop else 1 / FPS; sub = 3; order = [(b, ch, i) for ch in springs for i, b in enumerate(ch[0])]; idx = [sk.index[b] for b, _, _ in order]; rank = np.argsort(idx); tips = {}
        for ch in springs:
            js = [sk.index[b] for b in ch[0]]
            for a, b in zip(js, js[1:]): tips[a] = sk.rest[b] - sk.rest[a]
            tips[js[-1]] = tips.get(js[-1], (sk.rest[js[-1]] - sk.rest[js[-2]]) if len(js) > 1 else np.array([0, -0.3, 0.0]))
        S, V = {}, {}; runs = 3 if self.loop else 1; out = L.copy()
        for run in range(runs):
            for i in range(N if self.loop else N):
                R = np.zeros((len(sk.names), 3, 3)); X = np.zeros((len(sk.names), 3)); spr = {sk.index[order[r][0]]: order[r][1] for r in rank}
                for b in range(len(sk.names)):
                    p = sk.parent[b]; Rp = np.eye(3) if p < 0 else R[p]; X[b] = T[i] if p < 0 else X[p] + Rp @ (sk.rest[b] - sk.rest[p]); G = Rp @ L[i, b]
                    if b in spr:
                        _, k, c, *hg = spr[b]; hg = hg[0] if hg else 0.0; ln = np.linalg.norm(tips[b]); aim = G @ tips[b]; aim = aim * (1 - hg) + np.array([0, -ln * hg, 0]); goal = X[b] + aim / (np.linalg.norm(aim) + 1e-9) * ln
                        if b not in S: S[b], V[b] = goal.copy(), np.zeros(3)
                        for _ in range(sub):
                            h = dt / sub; V[b] = (V[b] + (goal - S[b]) * k * h) / (1 + c * h); S[b] = S[b] + V[b] * h
                        d = S[b] - X[b]; S[b] = X[b] + d / (np.linalg.norm(d) + 1e-9) * ln; w = arc(G @ tips[b], S[b] - X[b])
                        if self.loose < 1: w = m_of(_nl(q_of(np.eye(3)), q_of(w), self.loose))
                        G = w @ G; out[i, b] = Rp.T @ G
                    R[b] = G
        L[:] = out

    def meta(self):
        m = dict(dur=round(self.dur, 4), loop=self.loop, frames=self.N, speed=self.speed, cl='', cr='')
        if self.marks: m['marks'] = dict(wind=self.marks[0], hit=self.marks[1])
        if self.add: m['add'] = True
        return m


def _nl(a, b, t):
    a, b = np.asarray(a), np.asarray(b)
    if a @ b < 0: b = -b
    q = a + (b - a) * t; return q / np.linalg.norm(q)
