"""reefeel.py: the Reef Eel: a ribbon eel, royal blue and gold, with a grin too long for its head and two leaf-shaped
nostrils it is vain about. Origin: the middle of its body; ahead is +Z."""
import numpy as np

import face
from kit import Foe, Rig, Paint, line, tube, fin, sheet, ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity, carve

Z = [0.86, 0.62, 0.34, 0.0, -0.36, -0.72, -1.06, -1.38, -1.66]; HZ = 0.86                      # head, neck joints, middle, tail joints
FR = ['root', 'f1', 'f2', 'head']; BK = ['root', 't1', 't2', 't3', 't4', 't5']
ZR = np.array([-1.86, -1.5, -1.0, -0.4, 0.2, 0.6, 0.95]); RW = np.array([0.010, 0.042, 0.075, 0.105, 0.112, 0.092, 0.085]); RH = np.array([0.024, 0.068, 0.108, 0.145, 0.152, 0.122, 0.105])
HC, HK = A(0, 0.0, 0.88), 1.34                                                              # the head is sculpted small and worn large
def up_(p): return HC + (A(*p) - HC) * HK
def big(f): return F(lambda P: f.f((P - HC) / HK + HC) * HK, HC + (f.lo - HC) * HK, HC + (f.hi - HC) * HK)
EL, ER = up_((0.115, 0.115, 0.985)), up_((-0.115, 0.115, 0.985))
def bones():
    b = [('root', None, (0, 0, 0)), ('f1', 'root', (0, 0, Z[2])), ('f2', 'f1', (0, 0, Z[1])), ('head', 'f2', (0, 0, HZ)), ('jaw', 'head', tuple(up_((0, -0.035, 0.93))))]
    for i in range(5): b.append((f't{i + 1}', 'root' if i == 0 else f't{i}', (0, 0, Z[4 + i])))
    return b + [('nosL', 'head', tuple(up_((0.045, 0.085, 1.36)))), ('nosR', 'head', tuple(up_((-0.045, 0.085, 1.36)))), ('lidL', 'head', tuple(EL)), ('lidR', 'head', tuple(ER))]


def W(sk):
    J = ['t5', 't4', 't3', 't2', 't1', 'root', 'f1', 'f2', 'head']; X = np.array([-1.66, -1.38, -1.06, -0.72, -0.36, Z[2], Z[1], HZ])                       # the joint each bone gives way to the next at
    def w(P):
        z = np.asarray(P).reshape(-1, 3)[:, 2]; e = np.eye(len(sk.names)); o = np.outer(np.ones(len(z)), e[sk.index[J[0]]])
        for j, x in zip(J[1:], X): t = ss(x - 0.09, x + 0.09, z)[:, None]; o = o * (1 - t) + t * e[sk.index[j]]
        return o
    return w


def head():
    up = melt(0.05, ball((0, 0.03, 0.93), (0.135, 0.135, 0.17)), limb([(0, 0.045, 0.95), (0, 0.055, 1.15), (0, 0.055, 1.33), (0, 0.040, 1.40)], [0.115, 0.088, 0.070, 0.035], [0.085, 0.056, 0.044, 0.026], n=14)); brow = melt(0.02, *[limb([(s * 0.05, 0.16, 1.07), (s * 0.115, 0.175, 0.99), (s * 0.15, 0.165, 0.88)], [0.022, 0.034, 0.010], n=6) for s in (1, -1)])
    t = [limb([(s * 0.060 * (1 - 0.2 * i / 4), 0.02, z), (s * 0.066 * (1 - 0.2 * i / 4), -0.055 - 0.028 * (i in (0, 3)), z + 0.012)], [0.020, 0.003], n=3) for s in (1, -1) for i, z in enumerate((1.34, 1.25, 1.17, 1.09, 1.02))]; return melt(0.008, melt(0.03, up, brow), *t)


def jaw():
    j = limb([(0, -0.055, 0.90), (0, -0.065, 1.10), (0, -0.060, 1.28), (0, -0.040, 1.35)], [0.105, 0.080, 0.062, 0.025], [0.044, 0.032, 0.028, 0.020], n=12); t = [limb([(s * 0.056 * (1 - 0.2 * i / 3), -0.045, z), (s * 0.060 * (1 - 0.2 * i / 3), 0.028 + 0.030 * (i == 0), z + 0.010)], [0.018, 0.003], n=3) for s in (1, -1) for i, z in enumerate((1.29, 1.21, 1.13, 1.05))]; return melt(0.008, j, *t)


def build(lod):
    sk = Rig(bones()); w = Foe('reefeel', sk, lod, 512); k = w.k; X = W(sk); z = np.linspace(-1.86, 0.96, 24); r = lambda t, Y: np.interp(t, ZR, Y); q = tube([A(0, 0, t) for t in z], r(z, RW), r(z, RH), C=k(10, 7), up=(0, 1, 0), R=k(26, 18)); w.grid('skin', q, X(q.P), size=(150, 420), mark=(0, 0, 0.35, 0))
    w.blob('head', big(head()), 'head', k(620, 330), 0.022, tex=1.5, mark=(0, 0, 0.2, 0)); w.blob('jaw', big(jaw()), 'jaw', k(260, 150), 0.020, tex=1.1)
    for s, n, c in ((1, 'L', EL), (-1, 'R', ER)):
        face.eye(w, n, s, c, 0.062 * HK * 1.1, (s * 0.80, 0.10, 0.6), 'head', 'lid' + n, R=(6, 5), C=(10, 8)); o = up_((s * 0.045, 0.085, 1.36))
        q = fin([o + A(-s * 0.01, 0, 0), o + A(s * 0.02, 0, 0)], [o + A(s * x, y, 0.03 + zz) for x, y, zz in ((-0.05, 0.11, 0.06), (0.01, 0.20, 0.10), (0.09, 0.18, 0.09), (0.12, 0.09, 0.05))], R=k(4, 3), sub=2, dip=0.12); w.grid('nos' + n, q, w.bone(q.P, 'nos' + n), 'nos', (60, 60), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    n = k(41, 27)
    for nm, sg, z0, z1, hh in (('fin0', 1, 0.72, -1.94, 0.155), ('fin1', -1, -0.25, -1.94, 0.115)):
        def S_(u, v, sg=sg, z0=z0, z1=z1, hh=hh): t = z0 + (z1 - z0) * u; env = np.minimum(1, np.minimum(u * 9, 1.0)) * (1 + 0.25 * np.cos(u * 2 * np.pi * 9)); lean = -0.10 * v; return np.stack([0.022 * np.sin(u * 2 * np.pi * 9) * v, sg * (np.interp(t, ZR, RH) * 0.86 + hh * env * v), t + lean], 1)
        q = sheet(S_, 3, n); w.grid(nm, q, X(q.P), 'fin', (400, 50), ink=0, mark=(0, 0.12, 0, 0))
    w.build(300); return w


BLUE, DEEP, SKY, GOLD, INKC = 0x2E5CE6, 0x1B2C96, 0x7FB4FF, 0xFFC928, 0x140F3A


def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('skin'); x, y, z = b.P.T; h = np.interp(z, ZR, RH); n = y / np.maximum(h, 0.01); b.fill(BLUE); b.lay(DEEP, ss(0.45, 0.75, n)); wv = 0.12 * np.sin(z * 15); b.lay(SKY, ss(-0.42, -0.48, n + wv)); b.lay(0xE2F0FF, ss(-0.70, -0.76, n + wv * 0.6)); b.lay(GOLD, (1 - ss(0.10, 0.14, np.abs(n - 0.10 - 0.16 * np.sin(z * 15 + 1.2)))) * ss(0.80, 0.7, z)); d = np.hypot((((z * 5) % 1) - 0.5) / 5, (n - 0.55) * h); b.lay(SKY, 1 - ss(0.016, 0.022, d)); b.done()
    b = c.on('head'); P, N = c.field_of(b, 'head'); x, y, z = ((P - HC) / HK + HC).T; b.fill(BLUE); b.lay(DEEP, ss(0.2, 0.7, N[:, 1]) * ss(1.02, 0.95, z)); b.lay(GOLD, ss(1.06, 1.08, z + 0.03 * np.sin(x * 40)) * (y > 0.02)); b.lay(0xFFE88A, ss(1.06, 1.08, z) * ss(0.4, 0.8, N[:, 1])); b.lay(GOLD, ss(0.148, 0.158, y) * (z < 1.08)); gum = (N[:, 1] < -0.3) & (z > 0.98); b.lay(0xB0285E, gum * 1.0); tooth = ((y < 0.004) & (z > 0.99)) * 1.0; b.lay(0xFFFFFF, tooth); b.lay(INKC, (1 - ss(0.003, 0.007, np.abs(y - 0.010))) * (z > 0.98) * (np.abs(N[:, 1]) < 0.75)); b.lay(SKY, ss(-0.02, -0.06, y) * (z < 0.97)); b.done()
    b = c.on('jaw'); P, N = c.field_of(b, 'jaw'); x, y, z = ((P - HC) / HK + HC).T; b.fill(GOLD); b.lay(0xE8881E, ss(-0.2, -0.7, N[:, 1])); b.lay(0xB0285E, (N[:, 1] > 0.4) * 1.0); b.lay(0xFF7E9E, (N[:, 1] > 0.6) * (np.abs(x) < 0.035)); b.lay(0xFFFFFF, (y > -0.022) * (z > 1.02)); b.done()
    b = c.on('nos'); b.fill(GOLD); b.lay(0xFFF0A0, ss(0.5, 0.9, b.v)); b.lay(0xE8781E, (1 - ss(0.08, 0.14, np.abs(((b.u * 3 + 0.5) % 1) - 0.5))) * 0.6); b.lay(INKC, np.maximum(ss(0.90, 0.95, b.v), ss(0.92, 0.97, np.abs(b.u * 2 - 1)))); b.done()
    b = c.on('fin'); b.fill(GOLD); b.lay(0xFFF0A0, ss(0.45, 0.8, b.v)); b.lay(0xF08A1E, ss(0.35, 0.0, b.v)); b.lay(0xE8781E, (1 - ss(0.06, 0.14, np.abs(((b.u * 27) % 1) - 0.5))) * 0.55); b.lay(INKC, ss(0.90, 0.94, b.v)); b.done()
    face.paint_eyes(c, w, 0xFF7A1E, glow=0xFFE26A, back=BLUE, lidc=GOLD, lid2=0xE8881E, size=0.68, slit=0.7); return face.shade(c, ao, (0.40, 0.38, 0.74), 0.55)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.0, -0.2), span=4.0)
STRIP = dict(at=(0, 0.0, -0.2), span=4.2)
