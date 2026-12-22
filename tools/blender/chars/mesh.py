"""mesh.py: the sculpting kit for V3 characters (lane hero): lofts, cages with subdivision, curved locks, straps,
smooth normals over welded seams, skin weights by joint, and an atlas whose every chart is a plain (u, v) rectangle,
so paint.py can paint a sleeve as "along" and "around". numpy only.

A Piece is points on a grid (rows x columns) or a quad cage. `Body` gathers pieces into one vertex list.
"""
import math

import numpy as np

V = lambda *a: np.array(a, float)
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
TAU = math.pi * 2


def crom(keys, t):
    """a smooth curve through rows of numbers (Catmull-Rom, chord-length knots, ends held); t 0..1 along it, or an array"""
    K = np.asarray(keys, float); n = len(K)
    if n == 1: return np.repeat(K, len(np.atleast_1d(t)), 0)
    if n == 2: t = np.atleast_1d(t)[:, None]; return K[0] * (1 - t) + K[1] * t
    k = np.linspace(0, 1, n); t = np.clip(np.atleast_1d(np.asarray(t, float)), 0, 1)
    m = np.gradient(K, k, axis=0)
    i = np.clip(np.searchsorted(k, t, 'right') - 1, 0, n - 2); h = k[i + 1] - k[i]; u = ((t - k[i]) / h)[:, None]; h = h[:, None]
    return K[i] * (2 * u ** 3 - 3 * u ** 2 + 1) + m[i] * h * (u ** 3 - 2 * u ** 2 + u) + K[i + 1] * (3 * u ** 2 - 2 * u ** 3) + m[i + 1] * h * (u ** 3 - u ** 2)


def at_y(rows, ys):
    """rows [(y, a, b, ...)] -> the other numbers as smooth functions of y (monotone enough for a silhouette)"""
    rows = np.array(sorted(rows), float); y = rows[:, 0]; out = []
    for c in range(1, rows.shape[1]):
        v = rows[:, c]; d = np.diff(v) / np.diff(y); m = np.zeros(len(y)); m[0], m[-1] = d[0], d[-1]
        for i in range(1, len(y) - 1): m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])
        q = np.clip(ys, y[0], y[-1]); i = np.clip(np.searchsorted(y, q, 'right') - 1, 0, len(y) - 2); h = y[i + 1] - y[i]; u = (q - y[i]) / h
        out.append(v[i] * (2 * u ** 3 - 3 * u ** 2 + 1) + m[i] * h * (u ** 3 - 2 * u ** 2 + u) + v[i + 1] * (3 * u ** 2 - 2 * u ** 3) + m[i + 1] * h * (u ** 3 - u ** 2))
    return out


def around(C, a, bf, bb, n=2.0, phase=0.0, span=TAU):
    """a cross-section: C points from the front, going to his left; half width a, depth to the front bf and back bb, squareness n"""
    th = phase + np.arange(C) / C * span
    s, c = np.sin(th), np.cos(th); e = 2.0 / n
    return np.stack([a * np.sign(s) * np.abs(s) ** e, np.where(c > 0, bf, bb) * np.sign(c) * np.abs(c) ** e], 1)


def frames(P, up):
    """a frame along a path: tangent, side, up' (parallel transported from `up`)"""
    T = unit(np.gradient(P, axis=0)); N = np.zeros_like(P); u = np.asarray(up, float)
    for i in range(len(P)):
        u = u - T[i] * np.dot(u, T[i]); u = u / (np.linalg.norm(u) + 1e-12); N[i] = u
    return T, np.cross(N, T), N


class Piece:
    """a grid of points: rows x columns; `closed` round the columns. uv: v along the rows, u round the columns"""
    def __init__(self, P, closed=True, flip=False, name='', cap0=False, cap1=False):
        self.P = np.asarray(P, float); self.closed, self.flip, self.name = closed, flip, name
        self.cap0, self.cap1 = cap0, cap1; self.W = None; self.mark = None; self.ink = 1.0; self.rect = None; self.N = None; self.vkeys = None; self.group = None

    def tris(self):
        R, C, _ = self.P.shape; cc = C + 1 if self.closed else C
        i = np.arange(R - 1)[:, None] * cc + np.arange(cc - 1)[None]
        a, b, c, d = i, i + 1, i + cc + 1, i + cc
        q = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3)
        return q[:, ::-1] if self.flip else q

    def expand(self, X):
        X = np.asarray(X); return np.concatenate([X, X[:, :1]], 1) if self.closed else X


def tube(path, ra, rb=None, C=10, up=(0, 0, 1), n=2.0, R=None, twist=0.0, name='', t=None, phase=0.0):
    """a limb, a strap, a rope: path [points], ra/rb the half sizes across (side, up) as rows along it"""
    K = np.asarray(path, float); R = R or len(K); t = np.linspace(0, 1, R) if t is None else np.asarray(t, float); R = len(t)
    P = crom(K, t); A = crom(np.atleast_2d(np.asarray(ra, float)).T, t)[:, 0]; B = A if rb is None else crom(np.atleast_2d(np.asarray(rb, float)).T, t)[:, 0]
    T, S, N = frames(P, up); th = phase + np.arange(C) / C * TAU; e = 2.0 / n
    c, s = np.cos(th), np.sin(th); c, s = np.sign(c) * np.abs(c) ** e, np.sign(s) * np.abs(s) ** e
    out = np.zeros((R, C, 3))
    for i in range(R):
        a = twist * t[i]; S2 = S[i] * math.cos(a) + N[i] * math.sin(a); N2 = N[i] * math.cos(a) - S[i] * math.sin(a)
        out[i] = P[i] + np.outer(c * B[i], N2) + np.outer(s * A[i], S2)
    p = Piece(out, name=name); p.path, p.T, p.S, p.up = P, T, S, N
    return p


# ---- cages ------------------------------------------------------------------------------------------
class Cage:
    """a quad cage: vertices, quads, a uv for each corner, any vertex data; Catmull-Clark smooths it"""
    def __init__(self, V_, F_, UV, W): self.V, self.F, self.UV, self.W = np.asarray(V_, float), np.asarray(F_, int), np.asarray(UV, float), np.asarray(W, float)

    def smooth(self, levels=1):
        c = self
        for _ in range(levels): c = c._once()
        return c

    def _once(self):
        Vx, F, UV = np.concatenate([self.V, self.W], 1), self.F, self.UV; nV, nF = len(Vx), len(F)
        fp = Vx[F].mean(1); E = {}; fe = np.zeros((nF, 4), int); el = []; ef = []
        for f in range(nF):
            for k in range(4):
                a, b = F[f][k], F[f][(k + 1) % 4]; key = (min(a, b), max(a, b))
                if key not in E: E[key] = len(el); el.append(key); ef.append([])
                fe[f, k] = E[key]; ef[E[key]].append(f)
        el = np.array(el); nE = len(el); ep = Vx[el].mean(1); bnd = np.array([len(x) == 1 for x in ef])
        for e in range(nE):
            if not bnd[e]: ep[e] = (Vx[el[e]].sum(0) + fp[ef[e]].sum(0)) / (2 + len(ef[e]))
        Q = np.zeros_like(Vx); R_ = np.zeros_like(Vx); cnt = np.zeros(nV); cf = np.zeros(nV)
        for f in range(nF): Q[F[f]] += fp[f]; cf[F[f]] += 1
        mid = Vx[el].mean(1); vb = [[] for _ in range(nV)]
        for e in range(nE):
            for v in el[e]: R_[v] += mid[e]; cnt[v] += 1
            if bnd[e]:
                for v in el[e]: vb[v].append(e)
        nv = Vx.copy()
        for v in range(nV):
            if len(vb[v]) >= 2: nv[v] = Vx[v] * 0.5 + mid[vb[v]].mean(0) * 0.5
            elif cnt[v]: n = cnt[v]; nv[v] = (Q[v] / max(cf[v], 1) + 2 * R_[v] / n + (n - 3) * Vx[v]) / n
        F2 = []; UV2 = []
        for f in range(nF):
            c = UV[f].mean(0); m = [(UV[f][k] + UV[f][(k + 1) % 4]) / 2 for k in range(4)]
            for k in range(4):
                F2.append([F[f][k], nV + fe[f, k], nV + nE + f, nV + fe[f, k - 1]]); UV2.append([UV[f][k], m[k], c, m[k - 1]])
        A = np.concatenate([nv, ep, fp]); return Cage(A[:, :3], F2, UV2, A[:, 3:])


# ---- weights ----------------------------------------------------------------------------------------
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a + 1e-12), 0, 1); return t * t * (3 - 2 * t)


def chain(sk, P, joints, soft):
    """weights along a limb: `joints` bone names from the root down; the change-over at each joint spreads over `soft` m of the limb's line"""
    P = np.asarray(P, float).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); rest = np.ones(len(P))
    for k in range(len(joints) - 1):
        j = sk.at(joints[k + 1]); a = sk.at(joints[k]); d_in = unit(j - a); nxt = joints[k + 2] if k + 2 < len(joints) else None
        d_out = unit(sk.at(nxt) - j) if nxt else d_in; d = unit(d_in + d_out); s = soft[k] if isinstance(soft, (list, tuple)) else soft
        t = ss(-s, s, (P - j) @ d); W[:, sk.index[joints[k]]] += rest * (1 - t); rest = rest * t
    W[:, sk.index[joints[-1]]] += rest
    return W


def solid(sk, P, bone):
    W = np.zeros((int(np.prod(np.shape(P)[:-1])), len(sk.names))); W[:, sk.index[bone]] = 1; return W


# ---- the body ---------------------------------------------------------------------------------------
class Body:
    def __init__(self, sk, size=1024):
        self.sk, self.size = sk, size; self.pos, self.uv, self.w, self.mark, self.ink, self.idx, self.pid, self.gid, self.nor = [], [], [], [], [], [], [], [], []
        self.n = 0; self.parts = []; self.charts = {}

    def _push(self, part, P, uv, W, mark, ink, tris, group, N=None):
        k = len(P); self.pos.append(P); self.uv.append(uv); self.w.append(W); self.mark.append(np.broadcast_to(np.asarray(mark, float), (k, 4)).copy()); self.ink.append(np.broadcast_to(np.asarray(ink, float).reshape(-1), (k,)).copy() if np.ndim(ink) else np.full(k, float(ink)))
        self.idx.append(np.asarray(tris) + self.n); self.pid.append(np.full(len(tris), len(self.parts))); self.gid.append(np.full(k, group)); self.nor.append(np.full((k, 3), np.nan) if N is None else N); self.parts.append(part); self.n += k

    def grid(self, name, p, W, chart, mark=(0, 0, 0, 0), ink=1.0, group=None, u=(0, 1), v=(0, 1), N=None, us=None, vs=None):
        """chart: the atlas chart this piece is painted from; u, v: its share of the chart"""
        P = p.expand(p.P); R, C, _ = P.shape
        if p.closed:                                                       # outside out: by its signed volume
            t = P.reshape(-1, 3)[p.tris()] - P.reshape(-1, 3).mean(0)
            if (np.cross(t[:, 0], t[:, 1]) * t[:, 2]).sum() < 0: p.flip = not p.flip
        uu = np.linspace(u[0], u[1], C) if us is None else np.asarray(us, float); vv = np.linspace(v[0], v[1], R) if vs is None else np.asarray(vs, float)
        uv = np.stack(np.broadcast_arrays(uu[None], vv[:, None]), -1).reshape(-1, 2)
        W = np.asarray(W).reshape(p.P.shape[0], p.P.shape[1], -1); W = p.expand(W).reshape(R * C, -1)
        ink = p.expand(np.broadcast_to(ink, p.P.shape[:2])[..., None]).reshape(-1) if np.ndim(ink) else ink
        N = None if N is None else p.expand(np.asarray(N).reshape(*p.P.shape)).reshape(-1, 3)
        self._push((name, chart), P.reshape(-1, 3), uv, W, mark, ink, p.tris(), group if group is not None else 1000 + len(self.parts), N)

    def cage(self, name, c, chart, mark=(0, 0, 0, 0), ink=1.0, group=None):
        """corner uvs become vertices of their own where a seam runs"""
        key = {}; order = []; F = np.zeros_like(c.F)
        for f in range(len(c.F)):
            for k in range(4):
                q = (int(c.F[f][k]), round(float(c.UV[f][k][0]), 5), round(float(c.UV[f][k][1]), 5))
                if q not in key: key[q] = len(order); order.append(q)
                F[f][k] = key[q]
        vi = np.array([q[0] for q in order]); uv = np.array([[q[1], q[2]] for q in order])
        self._push((name, chart), c.V[vi], uv, c.W[vi], mark, np.asarray(ink)[vi] if np.ndim(ink) else ink, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]), group if group is not None else 1000 + len(self.parts))

    def room(self, wants, top=1.45):
        """the same wants, all of them larger or smaller by one factor, so that they just fill the atlas"""
        for f in np.arange(top, 0.4, -0.02):
            sky = np.zeros(1024, int); ok = True
            for w, h in sorted(((int(w * (f if w * f < 1000 else 1000 / w)), int(h * f)) for w, h in wants.values()), key=lambda q: (-q[1], -q[0])):
                tops = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(np.argmin(tops)); y = int(tops[x]); sky[x:x + w] = y + h; ok = ok and y + h <= 1020
            if ok: return {k: (int(w * (f if w * f < 1000 else 1000 / w)), int(h * f)) for k, (w, h) in wants.items()}
        raise SystemExit('nothing fits')

    def pack(self, wants):
        """wants {chart: (w, h) in texels of a 1024 atlas}: each goes as low as the skyline lets it; every chart's uvs move into its place"""
        k = self.size / 1024; pad = 3; sky = np.zeros(self.size, int)
        for name, (w, h) in sorted(wants.items(), key=lambda q: (-q[1][1], -q[1][0])):
            w, h = int(w * k), int(h * k); tops = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(np.argmin(tops)); y = int(tops[x])
            if y + h > self.size: raise SystemExit(f'atlas is full at {name} ({x}, {y})')
            self.charts[name] = (x, y, w, h); sky[x:x + w] = y + h
        self.used = int(sky.max())
        self.pos, self.uv, self.w, self.mark, self.ink, self.gid, self.nor = (np.concatenate(a) for a in (self.pos, self.uv, self.w, self.mark, self.ink, self.gid, self.nor))
        self.pid = np.concatenate(self.pid); cid = np.zeros(self.n, int); self.idx = np.concatenate(self.idx)
        cid[self.idx.reshape(-1)] = np.repeat(self.pid, 3); self.cuv = self.uv.copy(); self.vchart = [self.parts[c][1] for c in cid]
        R = np.array([self.charts[c] for c in self.vchart], float)
        self.uv = (R[:, :2] + pad + self.uv * (R[:, 2:] - 2 * pad)) / self.size

    def finish(self):
        """drop slivers, weld for smooth normals (inside a group), keep the four strongest bones"""
        P, I = self.pos, self.idx; a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; fn = np.cross(b - a, c - a); ok = np.linalg.norm(fn, axis=1) > 1e-9
        self.idx, self.pid = I[ok], self.pid[ok]; I, fn = self.idx, fn[ok]
        _, key = np.unique(np.concatenate([np.round(P * 20000), self.gid[:, None]], 1), axis=0, return_inverse=True); key = key.reshape(-1)
        N = np.zeros((key.max() + 1, 3)); tri = P[I]; f = unit(fn)
        for k in range(3):
            e1, e2 = unit(tri[:, (k + 1) % 3] - tri[:, k]), unit(tri[:, (k + 2) % 3] - tri[:, k]); ang = np.arccos(np.clip((e1 * e2).sum(1), -1, 1))
            np.add.at(N, key[I[:, k]], f * ang[:, None])
        n = unit(N)[key]; have = ~np.isnan(self.nor[:, 0]); self.geoN = n.copy(); n[have] = unit(self.nor[have]); self.N = n
        # one normal a place for the ink hull, so it never splits at a seam
        _, k2 = np.unique(np.round(P * 20000), axis=0, return_inverse=True); k2 = k2.reshape(-1); H = np.zeros((k2.max() + 1, 3)); np.add.at(H, k2, self.geoN); self.H = unit(H)[k2]
        W = self.w; top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1); w[w < 0.004] = 0; w /= w.sum(1, keepdims=True); self.J, self.wt = top, w; self.J[w == 0] = 0
        return self
