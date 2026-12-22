"""pincer.py: Old Pincer, Terror of the Tidepool: a small king with one enormous fist. A gilt crown worn at a slant, brows of
barnacle, a beard of weed, an old scar through one eye, and a right claw he can hardly lift."""
import numpy as np

import crabs as C
from kit import ss, unit, fin, line, crom
from sdf import A, F, ball, limb, melt, carve, rot, cavity

CC, CM = A(0.16, 1.50, 0.02), rot(-6, 8, -13)


def crown(S):
    c = CC * S; band = F(lambda P: (lambda q: S * np.maximum(np.abs(np.hypot(q[:, 0], q[:, 2]) - 0.33 - q[:, 1] * 0.16) - 0.035, np.abs(q[:, 1]) - 0.075) - 0.012 * S)((P - c) @ CM / S), c - 0.75 * S, c + 0.75 * S); fs = [band]
    for i in range(5): a = i / 5 * 2 * np.pi; o = lambda r, y: c + CM @ A(np.sin(a) * r, y, np.cos(a) * r) * S; fs += [limb([o(0.34, 0.04), o(0.38, 0.20), o(0.41, 0.36)], [0.085 * S, 0.06 * S, 0.014 * S], n=4), ball(o(0.415, 0.385), 0.050 * S)]
    return melt(0.03 * S, *fs)


def brows(S):
    r = np.random.default_rng(5); fs = []
    for s in (1, -1):
        for i in range(4): e = C.place(KIND)['eye' + ('L' if s > 0 else 'R')]; th = (i - 1.5) * 0.56; q = e + A(s * th, 0.80 + 0.22 * th, 0.62 - 0.25 * abs(th)) * KIND.er * 1.12 * S; w = (0.070 + 0.022 * r.random()) * S; d = unit(q - e); fs.append(carve(limb([q - d * w * 0.8, q + d * w * 1.2], [w * 1.25, w * 0.7], n=3), ball(q + d * w * 1.7, w * 0.6), 0.02 * S))
    for p, n in ((A(-0.70, 1.02, -0.30), A(-0.7, 0.7, -0.2)), (A(-0.56, 1.13, -0.42), A(-0.5, 0.8, -0.3)), (A(-0.80, 0.93, -0.12), A(-0.8, 0.5, 0))): n = unit(n); w = 0.10 * S; q = p * S; fs.append(carve(limb([q - n * w * 0.6, q + n * w * 1.2], [w * 1.2, w * 0.7], n=3), ball(q + n * w * 1.7, w * 0.6), 0.02 * S))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def rope(S, at, k):
    c = at + A(0, 0.02, 0.10) * k * S; return F(lambda P: (lambda q: np.hypot(np.hypot(q[:, 0], q[:, 1]) - 0.235 * k * S, np.maximum(np.abs(q[:, 2]) - 0.045 * k * S, 0)) - (0.032 + 0.006 * np.cos(np.arctan2(q[:, 1], q[:, 0]) * 14 + q[:, 2] * 60 / S)) * k * S)(P - c), c - 0.34 * k * S, c + 0.34 * k * S)


def xbones(p): S = KIND.size; return [('beard1', 'root', tuple(A(0, 0.52, 0.72) * S)), ('beard2', 'beard1', tuple(A(0, 0.32, 0.80) * S)), ('crown', 'root', tuple(CC * S))]


def extra(w, k, p, S):
    w.blob('crown', crown(S), 'crown', k(420, 220), 0.026 * S, sym=False, mark=(0, 0, 0, 1), tex=1.0); w.blob('brows', brows(S), lambda P: np.where((P[:, 1] < 1.32 * S)[:, None], w.bone(P, 'root'), np.where((P[:, 0] > 0)[:, None], w.bone(P, 'lidL'), w.bone(P, 'lidR'))), k(380, 190), 0.026 * S, sym=False, tex=0.9); w.blob('rope', rope(S, p['palmR'], KIND.cr), 'palmR', k(200, 110), 0.030 * S, sym=False, tex=0.8)
    q = fin([A(0.34, 0.52, 0.66) * S, A(0.12, 0.48, 0.77) * S, A(-0.12, 0.48, 0.77) * S, A(-0.34, 0.52, 0.66) * S], [A(0.40, 0.22, 0.70) * S, A(0.24, 0.06, 0.82) * S, A(0.06, 0.12, 0.88) * S, A(-0.10, -0.0, 0.88) * S, A(-0.26, 0.12, 0.82) * S, A(-0.42, 0.24, 0.70) * S], R=k(6, 4), sub=k(3, 2), dip=0.3, bow=A(0, 0, 0.05 * S)); w.grid('beard', q, line(w.sk, q.P, ['root', 'beard1', 'beard2'], 0.05 * S), size=(110, 80), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.6, 0, 0))


def dress(c, w):
    S = KIND.size; b = c.on('crown'); P, N = c.field_of(b, 'crown'); cv = cavity(w.field['crown'], P, N, 0.03 * S); q = (P - CC * S) @ CM / S; b.fill(0xF6C24A); b.lay(0xFFEBA0, ss(0.2, 0.7, N[:, 1]) * 0.8); b.lay(0xB06A22, ss(-0.1, -0.6, N[:, 1]) * 0.7); b.lay(0x8A4A1E, ss(0.2, 0.45, cv)); a = np.arctan2(q[:, 0], q[:, 2]); g = np.hypot((((a / (2 * np.pi) * 5) % 1) - 0.5) * 0.42 * 1.0, q[:, 1]); b.lay(0x5A1626, 1 - ss(0.062, 0.070, g)); b.lay(0xFF4E6E, 1 - ss(0.046, 0.054, g)); b.lay(0xFFD0D8, 1 - ss(0.016, 0.024, np.hypot(g, 0) + 0 * a)); b.done()
    b = c.on('brows'); P, N = c.field_of(b, 'brows'); cv = cavity(w.field['brows'], P, N, 0.03 * S); b.fill(0xF2E6F6); b.lay(0xB49AD6, ss(0.2, -0.5, N[:, 1])); b.lay(0x2A1550, ss(0.30, 0.50, cv)); b.done()
    b = c.on('rope'); P, N = c.field_of(b, 'rope'); q = P - (w.p['palmR'] + A(0, 0.02, 0.10) * KIND.cr * S); a = np.arctan2(q[:, 1], q[:, 0]); g = np.cos(a * 14 + q[:, 2] * 60 / S); b.fill(0xE8C888); b.lay(0x8A5E3A, ss(-0.3, -0.85, g)); b.done()
    b = c.on('beard'); v = b.v; f = np.abs(((b.u * 5 + 0.5) % 1) - 0.5) * 2; b.fill(0x1F6E5E); b.lay(0x3FA86E, ss(0.2, 0.7, v)); b.lay(0xA8E070, ss(0.75, 1.0, v)); b.lay(0x124A46, (1 - ss(0.06, 0.14, f)) * 0.9); b.lay(C.INKC, np.maximum(ss(0.93, 0.98, v), ss(0.97, 0.99, np.abs(b.u * 2 - 1)))); b.done()
    b = c.on('shell'); P = b.P / S; a = P[:, 0] * 0.9 - (P[:, 2] - 0.3) * 0.5; d = np.abs(a - 0.50); b.lay(0xFFC8A8, (1 - ss(0.018, 0.034, d)) * (P[:, 1] > 0.95) * (P[:, 2] > -0.1) * (P[:, 2] < 0.65) * 0.95); b.done()


def more(o, g, t):
    o['beard1'] = (g('beard') + g('pitch') * -0.5, 0, 0); o['beard2'] = (g('beard'), 0, 0); o['crown'] = (g('crown') * 0.6, 0, g('crown'))


KIND = C.Kind('pincer', size=1.0, cl=0.95, cr=2.15, stalk=0.34, er=0.215, thick=1.15, high=0.10, mouth='scowl', mark='plain', wounds=1, tris=1.45, square=360, atlas=1024, extra=extra, dress=dress, bones=xbones, more=more,
              shell=0xE8403A, shell2=0xA8203C, shell3=0xFF8A5C, belly=0xFFDCB0, claw=0xF4553E, claw2=0xA81E3E, tip=0xFFE9CC, legc=0xD8383A, legc2=0x8A1A38, iris=0xD88A1A)
CC = CC + A(0, KIND.high - 0.02, 0)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 512; REACH = 0.4
VIEW = dict(at=(-0.2, 0.9, 0.2), span=5.2)
STRIP = dict(at=(-0.2, 0.95, 0.3), span=5.8)
