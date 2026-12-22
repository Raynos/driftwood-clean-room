"""greatmaw.py: the Greatmaw, the Vine That Walks: king of Mossback by appetite: a trap you could stable a pony in, a crown of
flame-coloured petals, moss for a beard, two thorned vines for arms and roots it has started using as feet."""
import numpy as np

import plants as V
from anim import about
from kit import line, tube, sheet, fin, ss, unit
from sdf import A, ball, limb, melt, cavity

S = 2.05; NA = 5; H = 1.36              # H: how much more head than its size asks for: it is a mouth first
ARM = [A(0.24, 0.30, 0.04), A(0.62, 0.62, 0.02), A(0.98, 0.72, 0.14), A(1.24, 0.52, 0.34), A(1.36, 0.22, 0.56), A(1.42, 0.10, 0.80)]
def abones(K):
    b = [('crown', 'head', K.hinge), ('beard', 'jaw', K.C - A(0, K.trap[1] * 0.9, 0)), ('tongue', 'jaw', K.C - A(0, 0.06, 0.10) * K.S), ('tongue2', 'tongue', K.C + A(0, -0.05, 0.22) * K.S)]
    for s, n in ((1, 'L'), (-1, 'R')):
        for i in range(NA): b.append((f'a{n}{i}', 'root' if i == 0 else f'a{n}{i - 1}', ARM[i] * A(s, 1, 1) * K.S))
    return b


def extra(w, k):
    K = w.K; w.blob('moss', melt(0.06 * S, *[ball(K.C + A(x, -K.trap[1] / S * 0.92 - y, z) * S, A(0.10, 0.09, 0.10) * S) for x, y, z in ((0, 0.02, 0.10), (0.13, 0.0, 0.0), (-0.13, 0.0, 0.0), (0, 0.0, -0.14))], *[limb([K.C + A(x, -K.trap[1] / S * 0.92 - 0.04, z) * S, K.C + A(x * 1.2, -K.trap[1] / S * 0.92 - l, z + 0.04) * S], [0.050 * S, 0.006 * S], n=4) for x, z, l in ((0, 0.12, 0.36), (0.09, 0.05, 0.28), (-0.09, 0.05, 0.28), (0.16, -0.05, 0.20), (-0.16, -0.05, 0.20))]), 'beard', k(240, 130), 0.035 * S, sym=False, tex=0.8)
    w.blob('roots', melt(0.04 * S, *[limb([A(np.sin(a) * 0.14, 0.14, np.cos(a) * 0.14) * S, A(np.sin(a) * 0.34, 0.17, np.cos(a) * 0.34) * S, A(np.sin(a + 0.2) * 0.56, 0.02, np.cos(a + 0.2) * 0.56) * S], [0.085 * S, 0.060 * S, 0.018 * S], n=7) for a in (0.5, 1.7, 2.7, 3.7, 4.8, 5.8)]), 'root', k(300, 160), 0.035 * S, sym=False, tex=0.8)
    n = 11; an = np.linspace(-2.45, 2.45, n); R0 = 0.13 * H; root = [K.hinge + A(np.sin(t) * R0, np.cos(t) * R0, -0.03) * S for t in an]; tips = [K.hinge + A(np.sin(t) * H * (0.60 if i % 2 else 0.50), np.cos(t) * H * (0.60 if i % 2 else 0.50), -0.24) * S for i, t in enumerate(an)]; q = fin(root, tips, R=k(6, 4), sub=2, dip=0.42, bow=A(0, 0, 0.05) * S); w.grid('crown', q, w.bone(q.P, 'crown'), size=(260, 110), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    b = K.C + A(0, -0.10, -0.12) * S
    def T_(u, v): e = u * 2 - 1; q = 0.11 * (1 - 0.35 * v ** 3) * np.minimum(1, (1.02 - v) * 7) ** 0.5; return b + A(1, 0, 0) * (e * q * S * H)[:, None] + A(0, 0, 1) * (0.44 * v * S * H)[:, None] + A(0, 1, 0) * ((0.07 * np.sin(v * 3) + 0.03 * np.abs(e) - 0.10 * v ** 4) * S)[:, None]
    q = sheet(T_, k(9, 6), 5); w.grid('tongue', q, line(w.sk, q.P, ['tongue', 'tongue2'], 0.08), size=(60, 110), ink=0.5)
    for s, n in ((1, 'L'), (-1, 'R')):
        J = [p * A(s, 1, 1) * S for p in ARM]; js = [f'a{n}{i}' for i in range(NA)]; q = tube(J, [0.075 * S, 0.066 * S, 0.056 * S, 0.048 * S, 0.044 * S, 0.030 * S], C=k(8, 6), R=k(22, 14), up=(0, 0.2, 1)); w.grid('arm' + n, q, line(w.sk, q.P, js, 0.07 * S), 'arm', (60, 200))
        e, p = J[-1], J[-2]; c = e + unit(e - p) * 0.06 * S; fs = [ball(c, 0.105 * S)] + [limb([c, c + unit(A(*d)) * 0.21 * S], [0.050 * S, 0.004 * S], n=4) for d in ((0, 1, 0), (1, .2, 0), (-1, .2, 0), (0, .1, 1), (0, -1, .1), (.7, .7, .7), (-.7, .7, .7), (.6, -.5, .7), (-.6, -.5, .7))]; w.blob('club' + n, melt(0.03 * S, *fs), js[-1], k(210, 110), 0.020 * S, sym=False, tex=0.7)
        for i, t in enumerate((0.8, 1.5, 2.2, 2.9, 3.6)): j = int(t); p = J[j] + (J[j + 1] - J[j]) * (t - j); d = unit(A(0.3 * s * (-1) ** i, 1, 0.5 * (-1) ** i)); q = tube([p, p + d * 0.09 * S, p + d * 0.17 * S], [0.030 * S, 0.018 * S, 0.002 * S], C=k(5, 4), R=3, up=(0.3, 0.1, 1)); w.grid(f'thorn{n}{i}', q, w.bone(q.P, js[j]), 'lash', ink=0.7)


def dress(c, w):
    b = c.on('moss'); Q, N = c.field_of(b, 'moss'); b.fill(0x8CC63A); b.lay(0xD8EE6A, ss(0.35, 0.7, N[:, 1])); b.lay(0x3E7A34, ss(0.0, -0.5, N[:, 1])); b.lay(0x3E7A34, ss(0.2, 0.45, cavity(w.field['moss'], Q, N, 0.05))); b.done(); b = c.on('roots'); Q, N = c.field_of(b, 'roots'); b.fill(0x8A5A4A); b.lay(0x5A345A, ss(0.2, -0.3, N[:, 1])); b.lay(0xC08A5A, ss(0.6, 0.85, N[:, 1])); r = np.hypot(Q[:, 0], Q[:, 2]); b.lay(0x5A345A, (np.abs(((r * 9) % 1) - 0.5) < 0.10) * 0.7); b.done()
    b = c.on('crown'); u, v = b.u, b.v; f = np.abs(((u * 10 + 0.5) % 1) - 0.5) * 2; b.fill(0xFF9A2E); b.lay(0xFFD84A, ss(0.55, 0.62, v)); b.lay(0xE83A4E, ss(0.36, 0.28, v)); b.lay(0x8A1E5A, ss(0.14, 0.06, v)); b.lay(0xE8562E, ss(0.80, 0.95, f)); b.lay(V.INK, np.maximum(ss(0.95, 0.98, v), ss(0.985, 0.995, np.abs(u * 2 - 1)))); b.done()
    b = c.on('tongue'); e = np.abs(b.u * 2 - 1); b.fill(0xFF7AA8); b.lay(0xD83A7A, 1 - ss(0.06, 0.16, e)); b.lay(0xFFB0C8, ss(0.6, 0.75, e)); b.done()
    b = c.on('arm'); b.fill(0x5CB43E); b.lay(0x2E8048, (np.abs(((b.v * 13) % 1) - 0.5) < 0.12) * 0.9); b.lay(0xB8E04A, (1 - ss(0.05, 0.09, np.abs(b.u - 0.25)))); b.lay(0x2E8048, ss(0.14, 0.10, np.abs(b.u - 0.75))); b.done()
    for n in 'LR': b = c.on('club' + n); Q, N = c.field_of(b, 'club' + n); C0 = KIND_C(n); r = np.linalg.norm(Q - C0, axis=1) / S; b.fill(0xE8437E); b.lay(0x9A2468, ss(0.1, -0.4, N[:, 1])); b.lay(0xFFF0D0, ss(0.120, 0.135, r)); b.done()


def KIND_C(n): e, p = ARM[-1], ARM[-2]; return (e + unit(e - p) * 0.06) * A(1 if n == 'L' else -1, 1, 1) * S


def more(o, g, t):
    import math
    o['crown'] = (g('crown'), 0, 0); o['beard'] = (g('beard'), 0, 0); o['tongue'] = (g('tongue'), g('tongueY'), 0); o['tongue2'] = (g('tongue') * 0.6, g('tongueY'), 0)
    for s, n in ((1, 'L'), (-1, 'R')):
        v = lambda q: g(q) + g(q + n)
        for i in range(NA):
            w = g('writhe') * math.sin(6.283 * (g('ph') * 2 - i * 0.18 + (0.3 if s < 0 else 0))); o[f'a{n}{i}'] = about((0, 0, 1), s * (v('arm') * (1 if i == 0 else 0) + v('curl') + w)) @ about((0, 1, 0), -s * (v('armY') * (1 if i == 0 else 0) + v('hook'))) @ about((1, 0, 0), -(v('armX') if i == 0 else v('bend')))


KIND = V.Kind('greatmaw', S=S, trap=A(0.43, 0.27, 0.46) * S * H / 1.72, teeth=9, tooth=0.165, leaves=7, leaf=0.72, wide=0.21, thick=1.45, bulb=A(0.34, 0.25, 0.34) * S / 1.72, eye=(A(0.215, 0.290, 0.06) * S * H / 1.72, 0.150 * S * H / 1.72), bones=abones, extra=extra, dress=dress, more=more, tris=2.0, square=520, atlas=1024, head=0xD8326E, head2=0x7A1E5E, iris=0xFFC21E)
def bones(): return V.bones(KIND)
def build(lod): return V.build(KIND, lod)
def paint(w, ao, size=2048): return V.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 512; REACH = 0.4
VIEW = dict(at=(0, 1.75, 0.2), span=6.4)
STRIP = dict(at=(0, 1.85, 0.5), span=8.0)
