"""preview.py: looks at a creature without a browser (lane foes): posed, toon-lit and inked in numpy and a page of C,
so a sculpt or a clip is seen a second after it changes. The game's own light is the judge in the end (lab.ts, ingame.mjs)."""
import ctypes
import os
import subprocess

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); _so = os.path.join(HERE, '../../../tmp/foes/raster.so')
if not os.path.exists(_so) or os.path.getmtime(_so) < os.path.getmtime(HERE + '/raster.c'): os.makedirs(os.path.dirname(_so), exist_ok=True); subprocess.run(['cc', '-O2', '-shared', '-fPIC', '-o', _so, HERE + '/raster.c'], check=True)
_lib = ctypes.CDLL(_so); _p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
SUN = np.array([0.42, 0.72, 0.56]); SUN /= np.linalg.norm(SUN); INK = np.array([0.09, 0.05, 0.12])


def mats(sk, Q=None, P=None):
    """world turn and place of each bone; Q (n, 4) xyzw, P where the root is"""
    n = len(sk.names); R = np.zeros((n, 3, 3)); T = np.zeros((n, 3))
    for i in range(n):
        if Q is None: r = np.eye(3)
        else: x, y, z, w = Q[i]; r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        p = sk.parent[i]
        if p < 0: R[i] = r; T[i] = sk.rest[i] if P is None else P
        else: R[i] = R[p] @ r; T[i] = T[p] + R[p] @ (sk.rest[i] - sk.rest[p])
    return R, T


def skin(b, sk, Q=None, P=None):
    R, T = mats(sk, Q, P); V = np.zeros_like(b.pos); N = np.zeros_like(b.pos)
    for k in range(4): j = b.J[:, k]; w = b.wt[:, k:k + 1]; V += w * (np.einsum('nij,nj->ni', R[j], b.pos - sk.rest[j]) + T[j]); N += w * np.einsum('nij,nj->ni', R[j], b.N)
    return V, N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)


def draw(b, sk, tex, Q=None, P=None, yaw=-35, pitch=8, at=(0, 0, 0), span=6.0, W=480, H=480, bg=(0.56, 0.66, 0.74), black=False, hurt=0.0, ss=2, floor=None, flat=None):
    """`tex` uint8 (S, S, 4) or None; `span` metres from top to bottom; long lens"""
    W2, H2 = W * ss, H * ss; V, N = skin(b, sk, Q, P); a, c = np.radians(yaw), np.radians(pitch); fw = np.array([np.sin(a) * np.cos(c), np.sin(c), np.cos(a) * np.cos(c)]); rt = np.array([np.cos(a), 0, -np.sin(a)]); up = np.cross(fw, rt); k = H2 / span; at = np.asarray(at, float)
    D = V - at; z = D @ fw; far = span * 4.5; pk = far / (far - z); s = np.stack([W2 / 2 + D @ rt * k * pk, H2 / 2 - D @ up * k * pk, z], 1).astype(np.float32); tri = s[b.idx].reshape(-1, 9); tri = np.ascontiguousarray(tri)
    zb = np.full(W2 * H2, -1e9, np.float32); idb = np.full(W2 * H2, -1, np.int32); ba = np.zeros((W2 * H2, 2), np.float32); _lib.raster(_p(tri), len(tri), W2, H2, _p(zb), _p(idb), _p(ba), 0)
    img = np.empty((W2 * H2, 3)); g = np.linspace(1.06, 0.9, H2).repeat(W2)[:, None]; img[:] = np.asarray(bg) * g; hit = idb >= 0; t = b.idx[idb[hit]]; w = np.stack([1 - ba[hit].sum(1), ba[hit][:, 0], ba[hit][:, 1]], 1)
    if floor is not None:                                                  # a dark round under it, where a floor would be
        yy, xx = np.mgrid[0:H2, 0:W2]; del yy, xx
    if black: img[hit] = 0.04
    else:
        n = (N[t] * w[..., None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; back = (n @ fw) < -0.05; n[back] *= -1; ndl = n @ SUN; al = np.full(len(t), 0.78)
        if tex is None: col = np.full((len(t), 3), 0.8) if flat is None else flat[b.pid[idb[hit]]]
        else:
            S = tex.shape[0]; uv = (b.uv[t] * w[..., None]).sum(1); x, y = np.clip(uv[:, 0] * S - 0.5, 0, S - 1.001), np.clip(uv[:, 1] * S - 0.5, 0, S - 1.001); xi, yi = x.astype(int), y.astype(int); fx, fy = (x - xi)[:, None], (y - yi)[:, None]; T_ = tex.astype(float) / 255
            px = (T_[yi, xi] * (1 - fx) + T_[yi, xi + 1] * fx) * (1 - fy) + (T_[yi + 1, xi] * (1 - fx) + T_[yi + 1, xi + 1] * fx) * fy; col, al = px[:, :3], px[:, 3]
        wd = np.clip((0.78 - al) / 0.22, 0, 1); wk = np.clip((wd - (1 - hurt)) * 9, 0, 1)[:, None] * (wd > 0.03)[:, None] * (hurt > 0); col = col * (1 - wk) + np.array([1.0, 0.45, 0.62]) * wk
        lit = np.clip((ndl - 0.0) / 0.07 + 0.5, 0, 1)[:, None]; lin = col ** 2.2; sh = lin * np.array([0.40, 0.36, 0.60]) + np.array([0.012, 0.008, 0.03]); li = lin * (0.92 + 0.16 * np.clip(n[:, 1:2], 0, 1)) * np.array([1.06, 1.0, 0.92]); o = sh * (1 - lit) + li * lit
        rim = np.clip((1 - np.abs(n @ fw) - 0.72) / 0.12, 0, 1)[:, None] * np.clip(n[:, 1:2] + 0.4, 0, 1); o = o + rim * lin * 0.5; gl = np.clip((al - 0.78) / 0.22, 0, 1)[:, None]; gl = np.where(gl > 0.04, gl, 0); o = o * (1 - gl) + lin * 1.7 * gl; img[hit] = np.clip(o, 0, 1.2) ** (1 / 2.2)
        zz = np.where(zb < -1e8, -far, zb).reshape(H2, W2); e = np.zeros((H2, W2), bool); th = span * 0.028; r = max(1, ss)
        for dy, dx in ((0, r), (r, 0), (0, -r), (-r, 0)): e |= (np.roll(zz, (dy, dx), (0, 1)) - zz) < -th
        e |= np.roll(e, 1, 0) | np.roll(e, 1, 1); img[e.reshape(-1)] = INK
    im = np.clip(img.reshape(H2, W2, 3), 0, 1); im = im.reshape(H, ss, W, ss, 3).mean((1, 3)); return (im * 255 + 0.5).astype(np.uint8)


def qmul(a, b): x, y, z, w = a; X, Y, Z, W = b; return np.array([w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z])


def sheet(cells, cols, path, labels=None):
    from PIL import Image, ImageDraw
    h, w = cells[0].shape[:2]; rows = -(-len(cells) // cols); S = np.full((rows * h, cols * w, 3), 255, np.uint8)
    for i, c in enumerate(cells): r, q = divmod(i, cols); S[r * h:(r + 1) * h, q * w:(q + 1) * w] = c
    im = Image.fromarray(S)
    if labels:
        d = ImageDraw.Draw(im)
        for i, l in enumerate(labels): r, q = divmod(i, cols); d.text((q * w + 6, r * h + 4), l, fill=(10, 20, 40))
    im.save(path, quality=90)
