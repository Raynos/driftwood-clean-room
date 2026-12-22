"""sdf.py: sculpting in numbers (V3, lane foes). A form is a signed distance field built from rounded solids that melt
into each other; `mesh` pulls a surface out of it, `project` puts any point back on it, `normal` and `cavity` read it.
Normals and drawn creases come from the field, not from the mesh, so a body cut down to a few thousand triangles still
takes one clean shadow line. numpy only. Points are (n, 3); every field is f(P) -> metres, minus inside.
"""
import math

import numpy as np

A = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
D = math.pi / 180


def rot(p=0, y=0, r=0):
    """yaw, then pitch, then roll, degrees (pitch + tips the front down)"""
    c, s = math.cos(p * D), math.sin(p * D); X = A([1, 0, 0], [0, c, -s], [0, s, c])
    c, s = math.cos(y * D), math.sin(y * D); Y = A([c, 0, s], [0, 1, 0], [-s, 0, c])
    c, s = math.cos(r * D), math.sin(r * D); Z = A([c, -s, 0], [s, c, 0], [0, 0, 1])
    return Y @ X @ Z


class F:
    """a field with the box it lives in"""
    def __init__(self, f, lo, hi): self.f, self.lo, self.hi = f, np.asarray(lo, float), np.asarray(hi, float)
    def __call__(self, P): return self.f(np.asarray(P, float).reshape(-1, 3))
    def __or__(self, o): return F(lambda P: np.minimum(self.f(P), o.f(P)), np.minimum(self.lo, o.lo), np.maximum(self.hi, o.hi))
    def __sub__(self, o): return F(lambda P: np.maximum(self.f(P), -o.f(P)), self.lo, self.hi)
    def __and__(self, o): return F(lambda P: np.maximum(self.f(P), o.f(P)), np.maximum(self.lo, o.lo), np.minimum(self.hi, o.hi))
    def grow(self, k, pad=None): p = abs(k) if pad is None else pad; return F(lambda P: self.f(P) - k, self.lo - p, self.hi + p)
    def bump(self, g, pad=0.0):
        """raised by g(P) metres (a displacement: scales, folds, plates)"""
        return F(lambda P: self.f(P) - g(P), self.lo - pad, self.hi + pad)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25


def melt(k, *fs):
    """fields melted together over k metres"""
    def f(P):
        d = fs[0].f(P)
        for g in fs[1:]: d = smin(d, g.f(P), k)
        return d
    return F(f, np.min([g.lo for g in fs], 0) - k * 0.25, np.max([g.hi for g in fs], 0) + k * 0.25)


def carve(a, b, k):
    """b cut out of a with a rounded lip k wide"""
    return F(lambda P: -smin(-a.f(P), b.f(P), k), a.lo, a.hi)


def both(f):
    """the +x half and its mirror"""
    m = A(-1, 1, 1); lo, hi = np.minimum(f.lo, f.hi * m), np.maximum(f.hi, f.lo * m)
    return F(lambda P: f.f(np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], 1)), np.minimum(lo, f.lo), np.maximum(hi, f.hi))


def ball(c, r, R=None):
    """an ellipsoid: centre, radii, turn"""
    c = np.asarray(c, float); r = np.broadcast_to(np.asarray(r, float), (3,)).copy(); M = np.eye(3) if R is None else R; e = float(r.max())
    def f(P):
        q = (P - c) @ M; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
        return np.where(k0 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
    return F(f, c - e, c + e)


def box(c, h, r=0.0, R=None):
    """a box with rounded edges: centre, half sizes"""
    c, h = np.asarray(c, float), np.asarray(h, float); M = np.eye(3) if R is None else R; e = float(np.linalg.norm(h))
    def f(P):
        q = np.abs((P - c) @ M) - (h - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return F(f, c - e, c + e)


def crom(K, t):
    K = np.asarray(K, float); n = len(K); t = np.clip(np.asarray(t, float), 0, 1) * (n - 1)
    if n < 3: i = np.zeros(len(t), int); u = t[:, None]; return K[i] * (1 - u) + K[i + 1] * u
    m = np.gradient(K, axis=0); i = np.clip(t.astype(int), 0, n - 2); u = (t - i)[:, None]
    return K[i] * (2 * u ** 3 - 3 * u ** 2 + 1) + m[i] * (u ** 3 - 2 * u ** 2 + u) + K[i + 1] * (3 * u ** 2 - 2 * u ** 3) + m[i + 1] * (u ** 3 - u ** 2)


def limb(path, ra, rb=None, up=(0, 1, 0), n=18):
    """a limb, horn or neck along a smooth path: half sizes ra across and rb along `up`, as rows along it"""
    t = np.linspace(0, 1, n); Q = crom(path, t); ra = np.atleast_1d(np.asarray(ra, float)); a = crom(ra[:, None], t)[:, 0] if len(ra) > 1 else np.full(n, ra[0])
    rb = a if rb is None else (crom(np.atleast_1d(np.asarray(rb, float))[:, None], t)[:, 0] if len(np.atleast_1d(rb)) > 1 else np.full(n, float(np.atleast_1d(rb)[0])))
    a, b = np.maximum(a, 1e-4), np.maximum(rb, 1e-4); round_ = np.allclose(a, b); T = unit(np.gradient(Q, axis=0)); u = np.asarray(up, float); N = np.zeros_like(Q)
    for i in range(n): u = u - T[i] * (u @ T[i]); u = u / (np.linalg.norm(u) + 1e-12); N[i] = u
    S = np.cross(N, T); e = float(max(a.max(), b.max()))
    def f(P):
        best = np.full(len(P), 1e9)
        for i in range(n - 1):
            d = Q[i + 1] - Q[i]; L2 = d @ d + 1e-12; h = np.clip((P - Q[i]) @ d / L2, 0, 1); q = P - Q[i] - h[:, None] * d; A_ = a[i] + (a[i + 1] - a[i]) * h
            if round_: v = np.linalg.norm(q, axis=1) - A_
            else:
                B_ = b[i] + (b[i + 1] - b[i]) * h; s = q @ S[i]; w = q @ N[i]; z = q @ T[i]; k0 = np.sqrt((s / A_) ** 2 + (w / B_) ** 2 + (z / np.minimum(A_, B_)) ** 2); k1 = np.sqrt((s / A_ ** 2) ** 2 + (w / B_ ** 2) ** 2 + (z / np.minimum(A_, B_) ** 2) ** 2)
                v = np.where(k0 < 1e-6, -np.minimum(A_, B_), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
            best = np.minimum(best, v)
        return best
    return F(f, Q.min(0) - e, Q.max(0) + e)


def plane(p, n):
    """everything behind a plane"""
    p, n = np.asarray(p, float), unit(np.asarray(n, float)); return F(lambda P: (P - p) @ n, A(-1e3, -1e3, -1e3), A(1e3, 1e3, 1e3))


def shell(f, t): return F(lambda P: np.abs(f.f(P)) - t, f.lo - t, f.hi + t)


# ---- reading a field --------------------------------------------------------------------------------
def normal(f, P, e=0.004):
    P = np.asarray(P, float); g = np.zeros_like(P)
    for k in range(3): d = np.zeros(3); d[k] = e; g[:, k] = f(P + d) - f(P - d)
    return unit(g)


def project(f, P, it=4, e=0.003):
    P = np.array(P, float)
    for _ in range(it):
        d = f(P); g = np.zeros_like(P)
        for k in range(3): h = np.zeros(3); h[k] = e; g[:, k] = (f(P + h) - f(P - h)) / (2 * e)
        P = P - g * (np.clip(d, -0.2, 0.2) / np.maximum((g * g).sum(1), 0.15))[:, None]
    return P


def cavity(f, P, N, h):
    """+ in a crease, - on an edge: how the field over the skin at h differs from open ground"""
    return 1 - f(P + N * h) / h


def openness(f, P, N, steps=(0.05, 0.1, 0.2, 0.4)):
    o = np.zeros(len(P)); w = 0
    for i, h in enumerate(steps): k = 0.75 ** i; o += k * np.clip(f(P + N * h) / h, 0, 1); w += k
    return o / w


# ---- a surface --------------------------------------------------------------------------------------
def mesh(f, h, pad=None):
    """surface nets on a grid of h, evaluated in full only near the skin -> points, quads (outside out)"""
    pad = h * 2 if pad is None else pad; lo = f.lo - pad; n = np.maximum(np.ceil((f.hi - f.lo + 2 * pad) / h).astype(int) + 1, 5); B = 4
    n = (np.ceil((n - 1) / B).astype(int)) * B + 1; cn = (n - 1) // B + 1
    ax = [lo[k] + np.arange(cn[k]) * h * B for k in range(3)]; C = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); dc = f(C).reshape(cn)
    near = np.abs(dc) < h * B * 2.2; pads = near.copy()
    for k in range(3): pads |= np.roll(near, 1, k) | np.roll(near, -1, k)
    G = np.kron(np.where(dc > 0, 1.0, -1.0), np.ones((B, B, B)))[:n[0], :n[1], :n[2]] * h * 9; M = np.kron(pads, np.ones((B, B, B), bool))[:n[0], :n[1], :n[2]]
    I = np.argwhere(M); G[M] = f(lo + I * h)
    s = G < 0; c = s[:-1, :-1, :-1].astype(np.int8)
    acc = np.zeros(tuple(n - 1) + (3,)); cnt = np.zeros(tuple(n - 1)); base = np.stack(np.meshgrid(*[np.arange(m - 1) for m in n], indexing='ij'), -1).astype(float)
    for k in range(3):
        a, b = [(k + 1) % 3, (k + 2) % 3]
        for u in (0, 1):
            for v in (0, 1):
                sl0 = [None] * 3; sl0[k] = slice(0, n[k] - 1); sl0[a] = slice(u, n[a] - 1 + u); sl0[b] = slice(v, n[b] - 1 + v); sl1 = list(sl0); sl1[k] = slice(1, n[k])
                g0, g1 = G[tuple(sl0)], G[tuple(sl1)]; x = (g0 < 0) != (g1 < 0); t = np.where(x, g0 / np.where(x, g0 - g1, 1), 0); p = np.zeros(acc.shape); p[..., k] = t; p[..., a] = u; p[..., b] = v
                acc += p * x[..., None]; cnt += x
    del c
    act = cnt > 0; idx = np.full(act.shape, -1); idx[act] = np.arange(act.sum()); P = lo + (base[act] + acc[act] / cnt[act][:, None]) * h; quads = []
    for k in range(3):
        a, b = (k + 1) % 3, (k + 2) % 3; sl0 = [slice(1, m - 1) for m in n]; sl0[k] = slice(0, n[k] - 1); sl1 = list(sl0); sl1[k] = slice(1, n[k]); g0, g1 = s[tuple(sl0)], s[tuple(sl1)]; x = np.argwhere(g0 != g1)
        if not len(x): continue
        o = np.zeros(3, int); o[a] = o[b] = 1; e = x + o; ins = g0[tuple(x.T)]; da = np.eye(3, dtype=int)[a]; db = np.eye(3, dtype=int)[b]
        q = np.stack([idx[tuple((e - da - db).T)], idx[tuple((e - db).T)], idx[tuple(e.T)], idx[tuple((e - da).T)]], 1); q[~ins] = q[~ins][:, ::-1]; quads.append(q)
    return project(f, P, 2, h * 0.2), np.concatenate(quads)
