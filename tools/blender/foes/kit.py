"""kit.py: a V3 creature from start to file (lane foes): bones, sculpted parts (sdf.py), lofts and fins (chars/mesh.py),
one atlas, and GLBs the game reads. See docs/v3/handover/foes.md. numpy, and Blender twice in the background
(cutting the sculpt down and unwrapping it; baking occlusion), each kept by a hash of what went in.

Atlas alpha says two things (src/render/foes/foeMat.ts reads it): 0.78 nothing; up to 1 how much it gives off light;
down to 0.56 how soon a wound shows there (the lowest first).
"""
import hashlib
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); CH = os.path.join(HERE, '../chars'); ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
for p in (CH, HERE):
    if p not in sys.path: sys.path.insert(0, p)
import glbchar                                             # noqa: E402
import sdf                                                 # noqa: E402
from mesh import Body, Piece, tube, frames, crom, ss, chain, unit                                              # noqa: E402,F401
from paint import Canvas, rgb                              # noqa: E402,F401

BLENDER = os.environ.get('BLENDER', '/opt/homebrew/bin/blender')
CACHE = os.environ.get('FOE_CACHE', os.path.join(ROOT, 'tmp/foes')); os.makedirs(CACHE, exist_ok=True)
NONE_A = 0.78


def blender(kind, arrays):
    key = hashlib.sha1(b''.join(np.ascontiguousarray(v).tobytes() + k.encode() for k, v in sorted(arrays.items())) + open(HERE + '/cook.py', 'rb').read()).hexdigest()[:14]; f = f'{CACHE}/{kind}-{key}.npz'
    if not os.path.exists(f):
        src = f'{CACHE}/in-{key}.npz'; np.savez(src, mode=kind, **arrays); r = subprocess.run(([ROOT + '/tools/slot.sh'] if kind == 'ao' else []) + [BLENDER, '-b', '--factory-startup', '-P', HERE + '/cook.py', '--', src, f], capture_output=True, text=True); os.remove(src)
        if not os.path.exists(f): raise SystemExit(r.stdout[-3000:] + r.stderr[-3000:])
    return np.load(f)


def pulled(f, h):
    """sdf.mesh, kept: a field is known by what it says at two thousand places in its box"""
    X = f.lo + np.random.default_rng(1).random((2000, 3)) * (f.hi - f.lo); key = hashlib.sha1(np.round(f(X), 6).tobytes() + np.round(np.r_[f.lo, f.hi, h], 6).tobytes()).hexdigest()[:14]; p = f'{CACHE}/mesh-{key}.npz'
    if not os.path.exists(p): P, F = sdf.mesh(f, h); np.savez(p, P=P, F=F)
    d = np.load(p); return d['P'], d['F']


class Rig:
    """bones [(name, parent, (x, y, z))], parents first; every rest turn is none (as chars/rig.py)"""
    def __init__(self, bones):
        self.names = [b[0] for b in bones]; self.index = {n: i for i, n in enumerate(self.names)}; self.parent = [-1 if b[1] is None else self.index[b[1]] for b in bones]
        self.rest = np.array([b[2] for b in bones], float); self.anim_n = len(bones)
    def at(self, n): return self.rest[self.index[n]]
    def local(self, i): p = self.parent[i]; return self.rest[i] - (self.rest[p] if p >= 0 else 0)


def line(sk, P, joints, soft):
    """weights along a chain of bones by which stretch of its line a point is nearest to (for curled bodies, where chain()'s planes would cross)"""
    P = np.asarray(P, float).reshape(-1, 3); J = np.array([sk.at(j) for j in joints]); n = len(J); s = np.zeros(len(P)); best = np.full(len(P), 1e9); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(J, axis=0), axis=1))])
    for i in range(n - 1):
        d = J[i + 1] - J[i]; l2 = d @ d; h = (P - J[i]) @ d / l2; hc = np.clip(h, -9 if i == 0 else 0, 9 if i == n - 2 else 1); q = np.linalg.norm(P - J[i] - hc[:, None] * d, axis=1); m = q < best; best[m] = q[m]; s[m] = (L[i] + np.clip(h, 0 if i else -9, 1 if i < n - 2 else 9) * np.sqrt(l2))[m]
    W = np.zeros((len(P), len(sk.names))); rest = np.ones(len(P))
    for i in range(1, n): t = ss(L[i] - soft, L[i] + soft, s); W[:, sk.index[joints[i - 1]]] += rest * (1 - t); rest = rest * t
    W[:, sk.index[joints[-1]]] += rest; return W


def fitted(wants, size):
    """the charts as large as the atlas can hold, all by the same factor (Body.pack's own way of laying them)"""
    def fits(f):
        k = size / 1024; sky = np.zeros(size, int)
        for _, (w, h) in sorted(wants.items(), key=lambda q: (-q[1][1], -q[1][0])):
            w, h = int(int(w * f) * k), int(int(h * f) * k)
            if w > size or w < 1: return False
            tops = np.lib.stride_tricks.sliding_window_view(sky, w).max(1); x = int(np.argmin(tops)); y = int(tops[x])
            if y + h > size: return False
            sky[x:x + w] = y + h
        return True
    f = max((q for q in np.arange(0.5, 4.0, 0.03) if fits(q)), default=1.0); return {n: (int(w * f), int(h * f)) for n, (w, h) in wants.items()}


def occlusion(b, size, reach, dirs=140, px=420):
    """how open each texel of the atlas is to the sky all round it (1 open), up to `reach` metres: the creature's depth seen from many
    sides, no Blender: a few seconds on one core (the Cycles bake waited for a slot)"""
    from preview import _lib, _p
    S = min(size, 1024); uv = (b.uv * S)[b.idx]; tri = np.ascontiguousarray(np.concatenate([uv, np.zeros(uv.shape[:2] + (1,))], 2).reshape(-1, 9).astype(np.float32)); zb = np.full(S * S, -1.0, np.float32); idb = np.full(S * S, -1, np.int32); ba = np.zeros((S * S, 2), np.float32); _lib.raster(_p(tri), len(tri), S, S, _p(zb), _p(idb), _p(ba), 0)
    h = np.flatnonzero(idb >= 0); t = b.idx[idb[h]]; w = np.stack([1 - ba[h].sum(1), ba[h][:, 0], ba[h][:, 1]], 1)[..., None]; P = (b.pos[t] * w).sum(1); N = unit((b.N[t] * w).sum(1)); C = b.pos.mean(0); R = np.linalg.norm(b.pos - C, axis=1).max() * 1.02; k = px / (2 * R); bias = 2.6 * R * 2 / px; got, tot = np.zeros(len(h)), np.zeros(len(h))
    for i in range(dirs):
        y = 1 - 2 * (i + 0.5) / dirs; a = i * 2.399963; d = np.array([np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y)]); u = unit(np.cross(d, [0.31, 0.2, 0.9])); v = np.cross(d, u); M = np.stack([u, v, d], 1); q = (b.pos - C) @ M; q = np.stack([q[:, 0] * k + px / 2, q[:, 1] * k + px / 2, (q[:, 2] + R) / (2 * R)], 1); tr = np.ascontiguousarray(q[b.idx].reshape(-1, 9).astype(np.float32)); zz = np.full(px * px, -1.0, np.float32); ii = np.full(px * px, -1, np.int32); bb = np.zeros((px * px, 2), np.float32); _lib.raster(_p(tr), len(tr), px, px, _p(zz), _p(ii), _p(bb), 0)
        c = N @ d; m = c > 0.05; g = (P[m] + N[m] * bias * 0.6 - C) @ M; x = np.clip((g[:, 0] * k + px / 2).astype(int), 0, px - 1); yy = np.clip((g[:, 1] * k + px / 2).astype(int), 0, px - 1); up = zz[yy * px + x] * 2 * R - R - g[:, 2]; shut = (up > bias * 0.5) & (up < reach); tot[m] += c[m]; got[m] += c[m] * (1 - shut * (1 - 0.35 * np.clip(up / reach, 0, 1)))
    o = np.ones(S * S, np.float32); o[h] = got / np.maximum(tot, 1e-6); o = o.reshape(S, S); m = (idb >= 0).reshape(S, S)
    for _ in range(6):                                                                                  # past the edges of the charts
        acc = np.zeros_like(o); n = np.zeros_like(o)
        for sh in ((0, 1), (0, -1), (1, 0), (-1, 0)): mm = np.roll(m, sh, (0, 1)); acc += np.roll(o, sh, (0, 1)) * mm; n += mm
        new = ~m & (n > 0); o[new] = (acc / np.maximum(n, 1))[new]; m |= new
    q = o.copy(); [q.__iadd__(np.roll(o, sh, (0, 1))) for sh in ((0, 1), (0, -1), (1, 0), (-1, 0))]; q /= 5; return np.repeat(np.repeat(q, size // S, 0), size // S, 1) if size != S else q


class Foe:
    def __init__(self, name, sk, lod, size=1024):
        self.name, self.sk, self.lod, self.b = name, sk, lod, Body(sk, size); self.size = size; self.blobs = []; self.charts = {}; self.field = {}
    def k(self, desk, phone): return desk if self.lod == 'desktop' else phone

    def blob(self, name, f, W, tris, h, mark=(0, 0, 0, 0), ink=1.0, sym=True, tex=1.0):
        """a sculpted part: its field, its weights W(P) or a bone's name, how many triangles it may keep, and the grid it is pulled from"""
        self.blobs.append(dict(name=name, f=f, W=W, tris=tris, h=h, mark=mark, ink=ink, sym=sym, tex=tex)); self.field[name] = f; return f

    def grid(self, name, piece, W, chart=None, size=(100, 100), **kw):
        """a loft or a fin; `size` its chart in texels of a 1024 atlas"""
        chart = chart or name; self.charts.setdefault(chart, size); self.b.grid(name, piece, W, chart, **kw)

    def bone(self, P, n): W = np.zeros((int(np.prod(np.shape(P)[:-1])), len(self.sk.names))); W[:, self.sk.index[n]] = 1; return W

    def build(self, square=640):
        a = {'n': np.array(len(self.blobs))}
        for i, q in enumerate(self.blobs):
            P, F = pulled(q['f'], q['h']); a.update({f'P{i}': P.astype(np.float32), f'F{i}': F.astype(np.int32), f'want{i}': np.array(q['tris']), f'sym{i}': np.array(q['sym']), f'tex{i}': np.array(q['tex'])})
        if self.blobs:
            c = blender('cut', a); self.charts['sculpt'] = (square, square)
            for i, q in enumerate(self.blobs):
                m = c['part'] == i; F = c['F'][m]; uv = c['uv'][m]; key = np.concatenate([F.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 1e5)], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
                P = sdf.project(q['f'], c['P'][u[:, 0].astype(int)], 3, q['h'] * 0.2); N = sdf.normal(q['f'], P, q['h'] * 0.6); W = self.bone(P, q['W']) if isinstance(q['W'], str) else q['W'](P)
                self.b._push((q['name'], 'sculpt'), P, uv.reshape(-1, 2)[first], W, q['mark'], q['ink'], inv.reshape(-1, 3), 1 + i, N)
        self.b.pack(fitted(self.charts, self.b.size)); self.b.finish(); b = self.b; b.geoN = b.N.copy(); return b

    def ao(self, reach): return occlusion(self.b, self.size, reach)


def attrs(b):
    n8 = lambda n: np.clip(np.round(n * 127), -127, 127).astype(np.int8)
    return dict(POSITION=b.pos, NORMAL=n8(b.N), TEXCOORD_0=np.round(np.clip(b.uv, 0, 1) * 65535).astype(np.uint16), JOINTS_0=b.J, WEIGHTS_0=b.wt, _MARK=np.round(np.clip(b.mark, 0, 1) * 255).astype(np.uint8),
                _HULL=np.concatenate([n8(b.H), np.round(np.clip(b.ink, 0, 1) * 127).astype(np.int8)[:, None]], 1), indices=b.idx.reshape(-1))


class Paint(Canvas):
    """Canvas with an alpha (light and wounds), read from the parts' own fields"""
    def __init__(self, foe, size):
        import ctypes
        from preview import _lib, _p
        b = self.b = foe.b; self.S = S = size; uv = (b.uv * S)[b.idx]; tri = np.ascontiguousarray(np.concatenate([uv, np.zeros(uv.shape[:2] + (1,))], 2).reshape(-1, 9).astype(np.float32)); del ctypes
        zb = np.full(S * S, -1.0, np.float32); idb = np.full(S * S, -1, np.int32); ba = np.zeros((S * S, 2), np.float32); _lib.raster(_p(tri), len(tri), S, S, _p(zb), _p(idb), _p(ba), 0); h = idb >= 0; t = b.idx[idb[h]]; w = np.stack([1 - ba[h].sum(1), ba[h][:, 0], ba[h][:, 1]], 1)[..., None]
        g = lambda X, k: (lambda o: (o.__setitem__(h, (X[t] * w).sum(1)), o.reshape(S, S, k))[1])(np.zeros((S * S, k), np.float32)); self.P, self.N, self.uv = g(b.pos, 3), g(b.geoN, 3), g(b.cuv, 2); self.N /= np.linalg.norm(self.N, axis=2, keepdims=True) + 1e-9
        self.part = np.full(S * S, -1, np.int16); self.part[h] = b.pid[idb[h]]; self.part = self.part.reshape(S, S); self.C = np.zeros((S, S, 3), np.float32); self.names = np.array([p[0] for p in b.parts]); self.chart = np.array([p[1] for p in b.parts])
        r = np.random.default_rng(7); self.lat = [r.random((64, 64)) for _ in range(4)]; self.foe = foe; self.A = np.full((size, size), NONE_A, np.float32)

    def field_of(self, br, name):
        """for the texels of one sculpted part: skin points, normals and how much of a crease (+) or an edge (-) they lie on, at h"""
        f = self.foe.field[name]; P = sdf.project(f, br.P, 2); return P, sdf.normal(f, P)

    def glow(self, br, k): a = self.A[br.m]; self.A[br.m] = np.maximum(a, NONE_A + (1 - NONE_A) * np.clip(k, 0, 1))
    def wound(self, br, k): a = self.A[br.m]; w = np.clip(k, 0, 1); self.A[br.m] = np.where(w > 0.02, np.minimum(a, NONE_A - 0.22 * w), a)

    def save(self, path, q=88, px=None):
        from PIL import Image
        m0 = self.part >= 0; self.bleed(); A = self.A; m = m0
        for _ in range(8):
            acc = np.zeros_like(A); w = np.zeros_like(A)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): mm = np.roll(m, (dy, dx), (0, 1)); acc += np.roll(A, (dy, dx), (0, 1)) * mm; w += mm
            new = ~m & (w > 0); A[new] = (acc / np.maximum(w, 1))[new]; m = m | new
        rgbx = self.half(); a = (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4; im = Image.fromarray(np.dstack([rgbx, np.round(a * 255).astype(np.uint8)]), 'RGBA')
        if px and px != im.width: im = im.resize((px, px), Image.LANCZOS)
        im.save(path, quality=q, method=6, alpha_quality=80, exact=True); return np.asarray(im)


def cracks(f, roots, seed, n=5, step=0.09, turn=0.9, split=0.35, length=9, w0=0.020):
    """wounds: broken lines that run over the skin of `f` from `roots` [(point, direction)] -> segments (a, b, when 0..1, half width)"""
    r = np.random.default_rng(seed); out = []
    def run(p, d, k, left, w):
        for i in range(left):
            d = unit(d + r.normal(0, turn, 3) * 0.55); q = sdf.project(f, (p + d * step * r.uniform(0.6, 1.3))[None], 6)[0]; d = unit(q - p + 1e-9); out.append((p, q, k + i / length * 0.75, w * (1 - i / (left + 1)))); p = q
            if r.random() < split and left - i > 2: run(p, unit(d + r.normal(0, 1, 3)), k + i / length * 0.75, (left - i) // 2, w * 0.6)
    for p, d in roots:
        for _ in range(n): run(sdf.project(f, np.asarray(p, float)[None], 8)[0], unit(np.asarray(d, float) + r.normal(0, 0.8, 3)), 0.0, length, w0)
    return out


def crack_at(P, segs):
    """for points: how soon (1 the first) a crack shows there, 0 none"""
    k = np.zeros(len(P))
    for a, b, t, w in segs:
        d = b - a; h = np.clip((P - a) @ d / (d @ d + 1e-12), 0, 1); q = np.linalg.norm(P - a - h[:, None] * d, axis=1); k = np.maximum(k, np.where(q < w, 1 - 0.85 * min(t, 1), 0))
    return k


def write(foe, out, tex=None):
    os.makedirs(out, exist_ok=True); f = f"{out}/{foe.name}{'.phone' if foe.lod == 'phone' else ''}.glb"; glbchar.write_body(f, foe.sk, [('body', attrs(foe.b))]); b = foe.b
    print(foe.name, foe.lod, len(b.idx), 'triangles', b.n, 'vertices', os.path.getsize(f) // 1024, 'KB', 'atlas used', b.used, '/', b.size); return f


# ---- fins and round things ----------------------------------------------------------------------------
def sheet(S, R, C, us=None):
    """an open sheet from S(u, v) -> points, v the rows (root to tip), u the columns"""
    u = np.linspace(0, 1, C) if us is None else np.asarray(us, float); v = np.linspace(0, 1, R); U, V_ = np.meshgrid(u, v); return Piece(S(U.reshape(-1), V_.reshape(-1)).reshape(R, len(u), 3), closed=False)


def fin(root, tips, R=8, sub=2, dip=0.16, bow=None, lift=0.0):
    """a ray fin: `root` a line the rays leave from, `tips` one point a ray; between rays the hem dips by `dip` of the length.
    `bow` (n, 3) or (3,): how far each ray bows from a straight line at its middle."""
    tips = np.asarray(tips, float); n = len(tips); C = (n - 1) * sub + 1; u = np.linspace(0, 1, C); A0 = crom(root, u); T = crom(tips, u); w = np.abs(((u * (n - 1)) % 1) - 0.5) * 2; w = np.where(np.isclose((u * (n - 1)) % 1, 0) | np.isclose((u * (n - 1)) % 1, 1), 1, w); B = np.zeros_like(T) if bow is None else crom(np.broadcast_to(np.asarray(bow, float), tips.shape), u)
    v = np.linspace(0, 1, R)[:, None, None]; L = (1 - dip * (1 - w ** 1.4))[None, :, None]; vv = v * L; P = A0[None] + (T - A0)[None] * vv + B[None] * 4 * vv * (1 - vv); p = Piece(P, closed=False); p.vv, p.u = vv[..., 0], u; return p


def globe(c, r, R=8, C=12, axis=(0, 0, 1)):
    """a ball with its pole along `axis` (an eye looks down its pole): v 0 at the pole"""
    a = unit(np.asarray(axis, float)); s = unit(np.cross([0, 1, 0], a) if abs(a[1]) < 0.95 else np.array([1.0, 0, 0])); t = np.cross(a, s); th = np.linspace(0.0, np.pi, R)[:, None]; ph = np.arange(C) / C * 2 * np.pi; r = np.broadcast_to(np.asarray(r, float), (3,))
    d = np.cos(th)[..., None] * a + np.sin(th)[..., None] * (np.cos(ph)[None, :, None] * s + np.sin(ph)[None, :, None] * t); return Piece(np.asarray(c) + d * r)
