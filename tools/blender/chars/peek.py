"""peek.py: a quick look at a body while it is being sculpted, in numpy: no browser, no Blender, no queue (V3, lane hero).

Toon light in two steps, the ink hull, the painted atlas; the drawn face is only marked (its eyes and mouth are the shader's,
charMat.ts), so judge a face in the lab (strip.mjs) and everything else here first.
"""
import math

import numpy as np

SUN = np.array([0.42, 0.72, 0.56]); SUN = SUN / np.linalg.norm(SUN)


def raster(P, I, w, h, back=False):
    """triangles in screen space (x right, y down, z toward the eye) -> per pixel: triangle (-1 none), its barycentrics"""
    T = P[I]; e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    # (screen y points down, so a triangle facing the eye winds the other way)
    ok = np.where((det > 1e-9) if back else (det < -1e-9))[0]; lo = np.floor(T[ok][:, :, :2].min(1) - 0.5).astype(int); hi = np.ceil(T[ok][:, :, :2].max(1) + 0.5).astype(int); size = (hi - lo).max(1) + 1
    pix, dep, tri, bar = [], [], [], []
    for s in (3, 5, 8, 14, 26, 50, 100, 200, 400):
        c = ok[(size <= s) & (size > {3: 0, 5: 3, 8: 5, 14: 8, 26: 14, 50: 26, 100: 50, 200: 100, 400: 200}[s])]
        if not len(c): continue
        L = np.floor(T[c][:, :, :2].min(1) - 0.5).astype(int); g = np.stack(np.meshgrid(np.arange(s), np.arange(s)), -1).reshape(-1, 2)
        for k in range(0, len(c), max(1, 4000000 // (s * s))):
            q = c[k:k + max(1, 4000000 // (s * s))]; l = L[k:k + len(q)]; X = l[:, None] + g[None]; d = X + 0.5 - T[q, 0, None, :2]
            w1 = (d[..., 0] * e2[q, None, 1] - d[..., 1] * e2[q, None, 0]) / det[q, None]; w2 = (e1[q, None, 0] * d[..., 1] - e1[q, None, 1] * d[..., 0]) / det[q, None]; w0 = 1 - w1 - w2
            m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4) & (X[..., 0] >= 0) & (X[..., 1] >= 0) & (X[..., 0] < w) & (X[..., 1] < h)
            t = np.broadcast_to(q[:, None], m.shape)[m]; b = np.stack([w0[m], w1[m], w2[m]], 1); pix.append(X[m][:, 1] * w + X[m][:, 0]); dep.append((P[I[t], 2] * b).sum(1)); tri.append(t); bar.append(b)
    out = np.full(w * h, -1); B = np.zeros((w * h, 3)); Z = np.full(w * h, -1e9)
    if pix:
        pix, dep, tri, bar = (np.concatenate(a) for a in (pix, dep, tri, bar)); o = np.argsort(dep, kind='stable'); out[pix[o]] = tri[o]; B[pix[o]] = bar[o]; Z[pix[o]] = dep[o]
    return out, B, Z


def view(b, img, yaw, w=380, h=820, top=1.95, tall=2.0, x0=0.0, pitch=4.0, idx=None, face=None):
    """one picture (h, w, 3) floats. `img` the atlas or None; `face` (eye x, y, half w, half h, mouth y, chin drawn, chin worn, k)"""
    S = 2; W, H = w * S, h * S; a, t = math.radians(yaw), math.radians(pitch); k = H / tall
    R = np.array([[math.cos(a), 0, -math.sin(a)], [-math.sin(a) * math.sin(t), math.cos(t), -math.cos(a) * math.sin(t)], [math.sin(a) * math.cos(t), math.sin(t), math.cos(a) * math.cos(t)]])
    I = b.idx if idx is None else idx
    def scr(P): Q = P @ R.T; return np.stack([(Q[:, 0] - x0) * k + W / 2, (top - Q[:, 1]) * k, Q[:, 2] * k], 1)
    f, B, Z = raster(scr(b.pos), I, W, H); g, B2, Z2 = raster(scr(b.pos + b.H * b.ink[:, None] * 0.0034), I, W, H, back=True)
    out = np.tile(np.array([0.72, 0.78, 0.83]), (W * H, 1)); px = np.array([0.5, 0.5, 0.5])
    def tex(tri, bar):
        if img is None: return np.tile(px, (len(tri), 1))
        uv = (b.uv[I[tri]] * bar[..., None]).sum(1); n = len(img); return (img[np.clip((uv[:, 1] * n).astype(int), 0, n - 1), np.clip((uv[:, 0] * n).astype(int), 0, n - 1)] / 255.0) ** 2.2
    m = f >= 0; c = tex(f[m], B[m]); N = (b.N[I[f[m]]] * B[m][..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    mk = (b.mark[I[f[m]]] * B[m][..., None]).sum(1); fN = np.array([0, 0.26, 0.97]); sun = SUN @ R * 1.0; lit = N @ (R.T @ np.array([-0.35, 0.62, 0.70])); lf = float(fN @ (R.T @ np.array([-0.35, 0.62, 0.70]))); lit = lit * (1 - mk[:, 0]) + (lf + 0.2) * mk[:, 0]; del sun
    s = np.clip((lit - 0.10) / 0.07, 0, 1)[:, None]; col = c * (np.array([0.56, 0.50, 0.66]) * (1 - s) + np.array([1.04, 1.0, 0.95]) * s) * (0.92 + 0.10 * np.clip(N @ (R.T @ np.array([0, 1.0, 0])), 0, 1)[:, None])
    if face is not None:
        P = (b.pos[I[f[m]]] * B[m][..., None]).sum(1); ex, ey, ew, eh, my, c0, c1, hk = face; q = np.stack([np.abs(P[:, 0]) / hk, (P[:, 1] - c1) / hk + c0], 1); on = (mk[:, 0] > 0.5) & (P[:, 2] > 0.03)
        e = np.hypot((q[:, 0] - ex) / ew, (q[:, 1] - ey) / eh); col[on & (e < 1)] = [0.95, 0.93, 0.9]; col[on & (e < 0.62)] = [0.10, 0.04, 0.02]; col[on & (np.abs(q[:, 1] - ey - eh * 0.95) < 0.0035) & (q[:, 0] > ex - ew) & (q[:, 0] < ex + ew * 1.1)] = [0.05, 0.02, 0.02]
        col[on & (np.abs(q[:, 1] - my - q[:, 0] * 0.10) < 0.0013) & (q[:, 0] < 0.021)] = [0.12, 0.04, 0.03]; col[on & (np.abs(q[:, 1] - ey - eh * 1.42) < 0.0035) & (q[:, 0] > ex - ew * 0.8) & (q[:, 0] < ex + ew)] = [0.10, 0.04, 0.02]
    out[m] = np.clip(col, 0, 1) ** (1 / 2.2)
    ink = (g >= 0) & (Z2 > Z); out[ink] = np.clip(tex(g[ink], B2[ink]) * 0.16, 0, 1) ** (1 / 2.2); out = out.reshape(H, W, 3); return (out[::2, ::2] + out[1::2, ::2] + out[::2, 1::2] + out[1::2, 1::2]) / 4


def sheet(b, img, path, yaws=(0, -35, -90, 180), ref=None, crop=None, face=None, **k):
    """several turns side by side, the painted sheet's own figures over them when `ref` is given"""
    from PIL import Image
    im = np.concatenate([view(b, img, y, face=face, **k) for y in yaws], 1); im = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8))
    if ref:
        r = Image.open(ref).convert('RGB'); r = r.crop(crop) if crop else r; r = r.resize((int(r.width * im.height / r.height), im.height), Image.LANCZOS); o = Image.new('RGB', (r.width + im.width, im.height)); o.paste(r, (0, 0)); o.paste(im, (r.width, 0)); im = o
    im.save(path, quality=88)
