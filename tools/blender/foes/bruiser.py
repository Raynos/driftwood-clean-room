"""bruiser.py: the Barnacle Bruiser: a boxer from the wreck's bilge, slate blue, with a reef of barnacles for a hat and
two claws like cupboard doors, which it keeps shut."""
import numpy as np

import crabs as C
from kit import ss, unit, fin
from sdf import A, F, ball, limb, melt, carve, cavity

CONES = [((0.02, 1.18, -0.20), (0.05, 1, -0.10), .27), ((-0.36, 1.10, -0.16), (-0.5, 1, 0.0), .20), ((0.38, 1.10, -0.12), (0.5, 1, 0.05), .22), ((-0.16, 1.14, -0.52), (-0.2, 1, -0.6), .19), ((0.24, 1.10, -0.54), (0.3, 1, -0.6), .17), ((-0.62, 0.96, -0.30), (-0.8, 0.8, -0.2), .15), ((0.66, 0.96, -0.30), (0.8, 0.8, -0.2), .14), ((-0.12, 1.20, 0.14), (-0.2, 1, 0.3), .13), ((0.20, 1.20, 0.12), (0.2, 1, 0.35), .11), ((-0.52, 1.08, 0.16), (-0.6, 0.9, 0.3), .10), ((0.56, 1.06, 0.18), (0.6, 0.9, 0.3), .10)]


def seats():
    """each cone where it sits on the shell: (foot, way up, width)"""
    from sdf import project, normal
    f = C.shell(KIND); out = []
    for p, n, w in CONES: q = project(f, (A(*p) + A(0, KIND.high + 0.25, 0))[None], 10); m = normal(f, q)[0]; out.append((q[0], unit(m + 0.5 * unit(A(*n))), w * 1.22))
    return out


def reef(S):
    fs = []
    for q, n, w in seats(): fs.append(carve(limb([(q - n * w * 0.5) * S, (q + n * w * 0.5) * S, (q + n * w * 1.35) * S], [w * 1.20 * S, w * 0.95 * S, w * 0.62 * S], n=5), limb([(q + n * w * 0.75) * S, (q + n * w * 1.9) * S], [w * 0.20 * S, w * 0.62 * S], n=4), 0.02 * S))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def extra(w, k, p, S):
    w.blob('reef', reef(S), 'root', k(340, 300), 0.030 * S, sym=False, tex=1.2)
    for i in range(3):                                                                            # the little combs that sweep for supper
        q, n, r = seats()[i]; o = (q + n * r * 0.95) * S; t = unit(np.cross(n, A(0, 0, 1))); g = fin([o - t * r * 0.22 * S, o + t * r * 0.22 * S], [o + (t * x * r + n * r * y + A(0, 0, 0.35 * r)) * S for x, y in ((-0.95, 0.75), (-0.4, 1.15), (0.4, 1.15), (0.95, 0.75))], R=3, sub=2, dip=0.3); w.grid(f'comb{i}', g, w.bone(g.P, f'comb{i}'), 'comb', (60, 40), ink=0, us=g.u, vs=np.linspace(0, 1, 3), mark=(0, 0.6, 0, 0))


def xbones(p): S = KIND.size; return [(f'comb{i}', 'root', tuple(seats()[i][0] * S)) for i in range(3)]


def dress(c, w):
    S = KIND.size; b = c.on('reef'); P, N = c.field_of(b, 'reef'); cv = cavity(w.field['reef'], P, N, 0.03 * S); b.fill(0xF4E8F2); b.lay(0xBBA6DC, ss(0.25, -0.4, N[:, 1])); best = np.full(len(P), 1e9); u = np.zeros(len(P)); inn = np.zeros(len(P))
    for q, n, r in seats(): q = q * S; d = P - q; h = d @ n; rr = np.linalg.norm(d - h[:, None] * n, axis=1); k = rr / r; m = k < best; e = unit(np.cross(n, A(0.3, 0.1, 1))); f = np.cross(n, e); u = np.where(m, np.arctan2(d @ e, d @ f), u); inn = np.where(m, ((N @ n > 0.0) & ((d - h[:, None] * n) * N).sum(1).__lt__(0) & (h > r * S * 0.6)) * 1.0, inn); best = np.minimum(best, k)
    b.lay(0x9C84C8, (np.abs(((u * 7 / (2 * np.pi)) % 1) - 0.5) < 0.09) * (1 - inn) * 0.9); b.lay(0x3A1E58, inn); b.lay(0x3A1E58, ss(0.25, 0.5, cv) * 0.7); b.done()
    b = c.on('comb'); b.fill(0xFF8A5C); b.lay(0xFFD08A, ss(0.4, 0.9, b.v)); b.lay(0xB83A4A, (1 - ss(0.05, 0.14, np.abs(((b.u * 3 + 0.5) % 1) - 0.5))) * 0.8); b.lay(C.INKC, np.maximum(ss(0.88, 0.94, b.v), ss(0.93, 0.97, np.abs(b.u * 2 - 1)))); b.done()


def more(o, g, t):
    for i in range(3): o[f'comb{i}'] = (g('comb') * (1 - 0.2 * i), 0, g('combR'))


KIND = C.Kind('bruiser', size=0.82, cl=1.60, cr=1.72, stalk=0.26, er=0.20, thick=1.25, high=0.06, mouth='scowl', mark='plain', tris=0.62, square=300, atlas=512, extra=extra, dress=dress, bones=xbones, more=more,
              shell=0x4C5FC0, shell2=0x2E3A8C, shell3=0x9CC0FF, belly=0xFFE4C4, claw=0x7C9CF0, claw2=0x3C50B0, tip=0xFFF1DC, legc=0x4A62BE, legc2=0x2A367E, iris=0xF0A020)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.3
VIEW = dict(at=(0, 0.70, 0.1), span=3.9)
STRIP = dict(at=(0, 0.75, 0.2), span=4.4)
