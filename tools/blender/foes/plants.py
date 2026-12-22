"""plants.py: things that are rooted and hungry (V3, lane foes): a stalk out of a bulb, a trap for a head, leaves at the foot. The
stalk is a neck: it rears, lunges and coils itself down among its leaves. Origin: on the ground at the root; ahead is +Z."""
import math

import numpy as np

import face
from anim import Clip, about, sin
from kit import Foe, Rig, Paint, line, tube, sheet, fin, globe, ss, unit
from sdf import A, F, ball, limb, melt, carve, both, plane, rot, cavity

INK = 0x1E1238


class Kind:
    def __init__(self, name, **k):
        self.name = name; self.S = 1.0; self.trap = A(0.30, 0.20, 0.36); self.teeth = 7; self.tooth = 0.13; self.leaves = 6; self.leaf = 0.52; self.wide = 0.15; self.thick = 1.0; self.eye = (A(0.15, 0.17, 0.06), 0.085); self.bulb = A(0.24, 0.20, 0.24); self.bones = self.extra = self.dress = self.more = None; self.tris = 1.0; self.square = 330; self.atlas = 512; self.spots = 0xFFD23A
        self.stalk, self.stalk2, self.head, self.head2, self.gum, self.gum2, self.leafc, self.leaf2, self.leaf3 = 0x7CC83E, 0x2E8A48, 0xE8437E, 0x9A2468, 0xFFB03A, 0xE8563A, 0x3FA84A, 0x1F6E4A, 0xC8EA5A; self.iris = 0xFFD23A; self.dusk = (0.42, 0.36, 0.66); self.__dict__.update(k)
        self.J = [A(*p) * self.S for p in ((0, 0.20, 0), (0, 0.47, -0.10), (0, 0.76, -0.11), (0, 1.02, -0.01), (0, 1.20, 0.10))]; self.hinge = self.J[4] + A(0, 0.03, 0.05) * self.S; self.trap = A(*self.trap); self.C = self.hinge + A(0, 0, self.trap[2] * 0.86)
    def ang(self, i): return (i + 0.5) / self.leaves * 2 * np.pi


NECK = ['v0', 'v1', 'v2', 'v3', 'head']
def bones(K):
    b = [('root', None, (0, 0, 0)), ('v0', 'root', K.J[0]), ('v1', 'v0', K.J[1]), ('v2', 'v1', K.J[2]), ('v3', 'v2', K.J[3]), ('head', 'v3', K.J[4]), ('jaw', 'head', K.hinge), ('lidL', 'head', K.C + K.eye[0]), ('lidR', 'head', K.C + K.eye[0] * A(-1, 1, 1))]
    for i in range(K.leaves): a = K.ang(i); b += [(f'l{i}', 'root', A(np.sin(a), 0, np.cos(a)) * K.bulb[0] * 0.75 + A(0, 0.06 * K.S, 0))]
    for i in range(2): b.append((f'n{i}', f'v{i + 1}', K.J[i + 1]))
    return [(n, p, tuple(q)) for n, p, q in b] + (K.bones(K) if K.bones else [])


def lobe(K, up):
    """half of the trap: a thick dish"""
    s = 1 if up else -1; r = K.trap; t = 0.045 * K.S; d = carve(ball(K.C, r), ball(K.C - A(0, s * 0.02, 0) * K.S, r - t), 0.012 * K.S); d = carve(d, flat(K, s), 0.012 * K.S)
    return melt(0.02 * K.S, d, limb([K.hinge - A(0, 0, 0.05) * K.S, K.hinge + A(0, s * r[1] * 0.45, 0.06 * K.S)], [0.085 * K.S * K.thick, 0.075 * K.S], n=4))


def flat(K, s):
    """all that lies on the other half's side"""
    return F(lambda P: s * (P[:, 1] - K.C[1]) - 0.004 * K.S, K.C - 9, K.C + 9)


def build(K, lod):
    sk = Rig(bones(K)); w = Foe(K.name, sk, lod, K.atlas); w.K = K; k = w.k; S = K.S; T = lambda d, m: k(int(d * K.tris), int(m * K.tris)); n = 10
    w.blob('bulb', melt(0.05 * S, ball((0, 0.13 * S, 0), K.bulb), limb([(0, 0.2 * S, 0), (0, 0.36 * S, -0.05 * S)], [0.15 * S, 0.10 * S], n=3)), 'root', T(190, 100), 0.035 * S, sym=False, tex=0.8)
    w.blob('stalk', limb([K.J[0], K.J[1], K.J[2], K.J[3], K.J[4]], [0.100 * S * K.thick, 0.080 * S * K.thick, 0.070 * S * K.thick, 0.066 * S * K.thick, 0.080 * S * K.thick], n=24), lambda P: line(sk, P, NECK, 0.07 * S), T(330, 190), 0.024 * S, tex=0.9)
    w.blob('upper', lobe(K, True), 'head', T(560, 300), 0.022 * S, tex=1.5); w.blob('lower', lobe(K, False), 'jaw', T(430, 230), 0.022 * S, tex=1.2)
    for up in (1, 0):                                                                                # lashes: they lace together when it shuts
        s = 1 if up else -1; m = K.teeth - (0 if up else 1)
        for i in range(m):
            a = (i - (m - 1) / 2) / K.teeth * 3.5; o = A(np.sin(a), 0, np.cos(a)); p = K.C + o * (K.trap - 0.03 * S) * A(1, 0, 1); L = K.tooth * S * (1.15 if abs(a) < 0.9 else 0.85); q = tube([p + A(0, s * 0.02 * S, 0), p + o * L * 0.42 - A(0, s * L * 0.35, 0), p + o * L * 0.34 - A(0, s * L, 0)], [0.030 * S, 0.021 * S, 0.003 * S], C=k(5, 4), R=k(5, 3), up=(0.1, 0.3, 1)); w.grid(f'lash{up}{i}', q, w.bone(q.P, 'head' if up else 'jaw'), 'lash', (24, 50), ink=0.7)
    for s, nm in ((1, 'L'), (-1, 'R')): face.eye(w, nm, s, K.C + K.eye[0] * A(s, 1, 1), K.eye[1], (s * 0.42, 0.10, 0.90), 'head', 'lid' + nm, R=(7, 5), C=(11, 8))
    def lf(i, L, wd, up=0.30, y=0.06, w0=None):
        a = K.ang(i); o, t = A(np.sin(a), 0, np.cos(a)), A(np.cos(a), 0, -np.sin(a)); b = o * K.bulb[0] * 0.75 + A(0, y * S, 0)
        def S_(u, v): e = u * 2 - 1; q = wd * np.maximum(0.05, np.sin(np.pi * np.clip(0.10 + 0.90 * v, 0, 1)) ** 0.75); h = L * (up * np.sin(v * 2.3) * 1.25); return b + o * (L * v)[:, None] + t * (e * q)[:, None] + A(0, 1, 0) * (h + 0.30 * q * np.abs(e))[:, None]
        return sheet(S_, k(7, 5), 5)
    for i in range(K.leaves): q = lf(i, K.leaf * S * (1.0 if i % 2 else 0.86), K.wide * S); w.grid(f'leaf{i}', q, w.bone(q.P, f'l{i}'), 'leaf', (80, 130), ink=0, mark=(0, 0.15, 0, 0))
    for i in range(2):
        s = 1 if i else -1; b = K.J[i + 1]
        def S_(u, v): e = u * 2 - 1; q = 0.085 * S * np.maximum(0.05, np.sin(np.pi * np.clip(0.06 + 0.94 * v, 0, 1)) ** 0.8); return b + A(s, 0.0, 0.25) * (0.34 * S * v)[:, None] + A(-0.2 * s, 0, 1) * (e * q)[:, None] + A(0, 1, 0) * (0.16 * S * np.sin(v * 2.4) + 0.4 * q * np.abs(e))[:, None]
        q = sheet(S_, k(6, 4), 5); w.grid(f'small{i}', q, w.bone(q.P, f'n{i}'), 'leaf', ink=0, mark=(0, 0.15, 0, 0))
    if K.extra: K.extra(w, k)
    w.build(K.square); return w


def paint(w, ao, size=2048):
    K = w.K; S = K.S; c = Paint(w, size); b = c.on('bulb'); Q, N = c.field_of(b, 'bulb'); a = np.arctan2(Q[:, 0], Q[:, 2]); b.fill(K.stalk2); b.lay(K.stalk, ss(0.30, 0.20, np.abs(((a * 8 / 6.2832) % 1) - 0.5)) * ss(0.02 * S, 0.12 * S, Q[:, 1])); b.lay(0x4A3260, ss(0.07 * S, 0.02 * S, Q[:, 1])); b.done()
    b = c.on('stalk'); Q, N = c.field_of(b, 'stalk'); y = Q[:, 1] / S; b.fill(K.stalk); b.lay(K.leaf3, ss(0.25, 0.55, N[:, 2])); b.lay(K.stalk2, ss(0.1, -0.35, N[:, 2])); b.lay(K.stalk2, (1 - ss(0.05, 0.10, np.abs(((y * 6.5 + 0.10 * np.abs(N[:, 0])) % 1) - 0.5))) * 0.9); b.done()
    for part, s in (('upper', 1), ('lower', -1)):
        b = c.on(part); Q, N = c.field_of(b, part); d = (Q - K.C) / K.trap; r = np.linalg.norm(d, axis=1); x, y, z = ((Q - K.C) / S).T; ins = (r < 0.93) & (z > -0.26 * K.trap[2] / S * 2.6); inn = ss(0.945, 0.925, r) * (z > -0.27)
        b.fill(K.head); b.lay(K.head2, ss(0.55, 0.9, np.abs(d[:, 1])) if s > 0 else ss(0.25, 0.75, np.abs(d[:, 1]))); f = np.arctan2(d[:, 0], d[:, 2] + 1.0)
        if s > 0:
            for px, pz, pr in ((0.0, -0.10, .055), (0.13, -0.20, .045), (-0.13, -0.20, .045), (0.21, 0.02, .035), (-0.21, 0.02, .035), (0, 0.16, .03)): b.lay(K.spots, (1 - ss(pr, pr + 0.010, np.hypot(x - px, z - pz))) * (r > 0.95)); b.lay(K.head2, (1 - ss(pr * 0.45, pr * 0.45 + 0.010, np.hypot(x - px, z - pz))) * (r > 0.95))
        b.lay(K.stalk, ss(-0.27, -0.31, z)); b.lay(K.leaf3, (np.abs(d[:, 1]) < 0.17) * (r > 0.95) * (z > -0.27)); b.lay(INK, (1 - ss(0.010, 0.022, np.abs(np.abs(d[:, 1]) - 0.18))) * (r > 0.95) * (z > -0.27) * 0.8); b.lay(K.gum, inn); v = np.abs(((f * 7) % 1) - 0.5); b.lay(K.gum2, inn * (1 - ss(0.06, 0.12, v)) * 0.9); b.lay(K.gum2, inn * ss(0.75, 0.35, np.hypot(d[:, 0], d[:, 2] + 0.5))); b.lay(0x5A1238, inn * ss(0.42, 0.22, np.hypot(d[:, 0], d[:, 2] + 0.75))); b.lay(INK, 0 * r); b.done()
    b = c.on('lash'); b.fill(0xFFF8E4); b.lay(K.leaf3, ss(0.45, 0.1, b.v)); b.done()
    b = c.on('leaf'); u, v = b.u, b.v; e = np.abs(u * 2 - 1); b.fill(K.leafc); b.lay(K.leaf2, ss(0.4, 0.0, v)); b.lay(K.leaf3, 1 - ss(0.05, 0.12, e)); b.lay(K.leaf2, (1 - ss(0.04, 0.10, np.abs(((v * 6 - e * 0.9) % 1) - 0.5))) * 0.75); b.lay(K.leaf3, ss(0.74, 0.80, e)); b.lay(INK, np.maximum(ss(0.92, 0.965, e), ss(0.97, 0.99, v))); b.done()
    if K.dress: K.dress(c, w)
    face.paint_eyes(c, w, K.iris, glow=0xFFF6B0, back=K.head, lidc=K.leafc, lid2=K.leaf2, size=0.70, slit=0.6); return face.shade(c, ao, K.dusk, 0.5)


# ---- the controls -------------------------------------------------------------------------------------
def rigger(K):
    def rig(c, t):
        g = lambda k: c.get(k, 0.0); co = g('coil'); l = g('lean'); r = g('side'); y = g('turn'); o = {'at': (0, g('y') * K.S, 0), 'root': (0, g('yaw'), g('tip'))}; b = g('bow'); W = lambda i: g('sway') * math.sin(6.283 * (g('ph') - i * 0.16))
        for i, (cc, bb, s) in enumerate(zip((-62, 128, -136, 104), (1.0, 0.4, -0.5, -0.9), (0.30, 0.28, 0.24, 0.18))): o[f'v{i}'] = (cc * co + l * s + b * bb, y * s, r * s + W(i))
        o['head'] = (g('head') - 34 * co - l * 0.72, g('headY') + y * 0.0, g('headR') - r * 0.6); o['jaw'] = (g('jaw'), 0, 0)
        if g('gape'): o['head'] = (o['head'][0] - g('gape') * 0.5, *o['head'][1:]); o['jaw'] = (g('jaw') + g('gape'), 0, 0)
        for i in range(K.leaves): a = K.ang(i); o[f'l{i}'] = about((math.cos(a), 0, -math.sin(a)), -(g('leaf') + g('rust') * math.sin(6.283 * (g('ph') * 2 + i * 0.37))))
        for i in range(2): o[f'n{i}'] = (0, 0, (1 if i else -1) * g('small'))
        face.lids(o, g, about)
        if K.more: K.more(o, g, t)
        return o
    return rig


K_ = lambda b, **k: dict(b, **k)
SPR = [(['n0'], 60, 5), (['n1'], 60, 5)]
def flinch(n, **k): return Clip('flinch' + n, 0.45, [(0, {q: 0 for q in k}), (0.07, k), (0.20, {q: v * -0.35 for q, v in k.items()}), (0.45, {q: 0 for q in k})], add=True, loose=0.7)


def common(calm, guard, T=1.0, k=1.0, up=0, limp={}):
    # up: how much less far a big head lies down (it would go into the ground); limp: its arms when they fall
    down = dict(lean=108 - up, bow=10, head=22, jaw=30, lid=40, lidR=-30, cross=-20, headR=24, leaf=-14, small=-50, side=16, **limp)
    return [
        Clip('idle', 4.0 * T, [(0, calm), (1.6 * T, dict(headY=20)), (3.0 * T, dict(headY=-14))], loop=True, base=calm, wave=lambda t: dict(ph=t / (4.0 * T), sway=5, jaw=5 * sin(t, 2.0 * T), lid=70 * max(0, 1 - abs(t - 2.4 * T) / 0.09))),
        Clip('guard', 1.4 * T, [(0, guard)], loop=True, base=guard, wave=lambda t: dict(ph=t / (1.4 * T), sway=8, gape=8 * sin(t, 0.7 * T), lean=5 * sin(t, 0.7 * T, 0.2), headR=6 * sin(t, 1.4 * T, 0.3))),
        Clip('move', 1.4 * T, [(0, guard)], loop=True, base=guard, wave=lambda t: dict(ph=t / (1.4 * T), sway=10)),        # (it is rooted: never shown, but every foe has one)
        # laid out along the ground, tongue in the dust
        Clip('stagger', 1.8 * T, [(0, down)], loop=True, base=down, wave=lambda t: dict(ph=t / (1.8 * T), sway=4, headR=12 * sin(t, 1.8 * T), head=6 * sin(t, 0.9 * T), jaw=8 * sin(t, 0.9 * T))),
        Clip('fall', 0.8 * T, [(0, guard), (0.09 * T, dict(lean=-70, head=-50, gape=60, lid=-30, leaf=40)), (0.28 * T, dict(lean=-50, side=30)), (0.52 * T, dict(lean=120 - up, gape=20, bow=12)), (0.62 * T, dict(lean=98 - up)), (0.8 * T, K_(down, gape=0))], base=guard),
        # down among its own leaves, and the leaves shut over it: only the eyes
        Clip('sp_duck', 1.2, [(0, K_(guard, coil=1, leaf=54, lid=34, jaw=0, cross=30, gape=0, lean=0, small=60, head=0))], loop=True, base=K_(guard, coil=1, leaf=54, lid=34, jaw=0, cross=30, gape=0, lean=0, small=60, head=0), wave=lambda t: dict(ph=t / 1.2, sway=1.5, headY=14 * sin(t, 1.2), rust=2)),
        Clip('death', 1.4 * T, [(0, guard), (0.08 * T, dict(lean=-60, head=-60, gape=70, lid=-30, leaf=30)), (0.30 * T, dict(lean=-20, side=50, turn=60)), (0.65 * T, dict(lean=118 - up, side=20, gape=20, leaf=-20, **limp)), (0.80 * T, dict(lean=102 - up, lid=70)), (1.4 * T, dict(lean=114 - up, bow=14, lid=92, gape=0, jaw=14, leaf=-24, small=-60, head=34))], base=guard),
        flinch('F', lean=-40 * k, head=-26 * k, lid=60, gape=20, leaf=14), flinch('B', lean=40 * k, head=16, lid=50, leaf=14), flinch('L', side=44 * k, headR=20, lid=60, leaf=14), flinch('R', side=-44 * k, headR=-20, lid=60, leaf=14),
    ]
