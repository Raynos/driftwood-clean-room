"""puddlejelly.py: the Puddle Jelly: a pool that got up. It has swallowed half a beach picnic, bubbles and a bottle, and wears the
paper umbrella out of the drink. Bone `sq` is a sign, not a joint: its turn about x, over 90, is how far the body is
stretched (+) or squashed (-) (src/render/foes/view.ts)."""
import numpy as np

import face
from kit import Foe, Rig, Paint, line, tube, ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity, plane

U0, UT = A(-0.17, 0.66, -0.04), rot(-10, 0, 26)
EL, ER = A(0.185, 0.41, 0.375), A(-0.185, 0.41, 0.375)
def bones(): return [('root', None, (0, 0, 0)), ('sq', 'root', (0, 0, 0)), ('b1', 'root', (0, 0.16, 0)), ('b2', 'b1', (0, 0.40, 0)), ('tip', 'b2', (0.02, 0.66, -0.05)), ('tip2', 'tip', (0.05, 0.82, -0.12)), ('umb', 'b2', tuple(U0)), ('lidL', 'b1', tuple(EL)), ('lidR', 'b1', tuple(ER)), ('armL', 'b1', (0.42, 0.28, 0.14)), ('armR', 'b1', (-0.42, 0.28, 0.14))]


def body():
    drops = [ball((np.sin(a) * r, 0.055, np.cos(a) * r), (w, 0.085, w)) for a, r, w in [(0.45, 0.47, .19), (1.25, 0.50, .15), (2.0, 0.47, .20), (2.9, 0.48, .17), (3.7, 0.50, .20), (4.5, 0.48, .15), (5.2, 0.50, .19), (5.95, 0.47, .15)]]
    f = melt(0.10, ball((0, 0.27, 0), (0.47, 0.33, 0.45)), ball((0, 0.50, -0.02), (0.36, 0.27, 0.34)), limb([(0, 0.62, -0.02), (0.02, 0.78, -0.05), (0.06, 0.88, -0.14), (0.05, 0.87, -0.25), (0.03, 0.80, -0.28)], [0.20, 0.115, 0.075, 0.05, 0.035], n=12), *drops)
    arms = melt(0.03, *[limb([(s * 0.36, 0.30, 0.12), (s * 0.52, 0.27, 0.20), (s * 0.60, 0.33, 0.27)], [0.10, 0.075, 0.065], n=6) for s in (1, -1)]); return melt(0.06, f, arms) & plane((0, 0, 0), (0, -1, 0))


def W(sk):
    def w(P):
        P = np.asarray(P).reshape(-1, 3); X = line(sk, P * A(0, 1, 0), ['root', 'b1', 'b2'], 0.12); t = ss(0.64, 0.74, P[:, 1])[:, None]; e = np.eye(len(sk.names)); X = X * (1 - t) + t * e[sk.index['tip']]; t = ss(0.80, 0.88, P[:, 1] + 0.5 * np.maximum(0, -P[:, 2] - 0.14))[:, None] * (P[:, 1] > 0.7)[:, None]; X = X * (1 - t) + t * e[sk.index['tip2']]
        for s, n in ((1, 'armL'), (-1, 'armR')): t = (ss(0.40, 0.50, s * P[:, 0]) * ss(0.13, 0.19, P[:, 1]) * ss(0.46, 0.40, P[:, 1]) * ss(-0.02, 0.08, P[:, 2]))[:, None]; X = X * (1 - t) + t * e[sk.index[n]]
        return X
    return w


def build(lod):
    sk = Rig(bones()); w = Foe('puddlejelly', sk, lod, 512); k = w.k; w.blob('body', body(), W(sk), k(1250, 700), 0.030, sym=False, tex=1.5, mark=(0, 0.35, 0.35, 0))
    for s, n, c in ((1, 'L', EL), (-1, 'R', ER)): face.eye(w, n, s, c, 0.135, (s * 0.16, 0.05, 1), 'b1', 'lid' + n, R=(7, 5), C=(12, 8))
    P = lambda *q: U0 + UT @ A(*q); q = tube([P(0, -0.10, 0), P(0, 0.40, 0)], [0.016, 0.016], C=5, up=(0, 0, 1), R=2); w.grid('stick', q, w.bone(q.P, 'umb'), size=(20, 60), ink=0.7)
    th = np.arange(16) / 16 * 2 * np.pi; R = []
    for y, r, dip in ((0.44, 0.004, 0), (0.385, 0.13, 0), (0.30, 0.27, 0.0), (0.245, 0.335, 0.035)): R.append([P(np.sin(a) * r * (1 - (dip > 0) * 0.07 * (i % 2)), y + dip * (i % 2), np.cos(a) * r * (1 - (dip > 0) * 0.07 * (i % 2))) for i, a in enumerate(th)])
    from mesh import Piece
    q = Piece(np.array(R), closed=True); w.grid('brolly', q, w.bone(q.P, 'umb'), size=(190, 90), mark=(0, 0.08, 0, 0)); w.build(300); return w


TEAL, DEEP, PALE, INKC = 0x35D0C8, 0x1380A8, 0xB8FFEE, 0x0B2A48


def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('body'); P, N = c.field_of(b, 'body'); x, y, z = P.T; f = w.field['body']; cv = cavity(f, P, N, 0.05); up = N[:, 1]; fr = (N[:, 2] > 0)
    wob = 0.03 * np.sin(np.arctan2(x, z) * 5 + 0.6); b.fill(TEAL); b.lay(DEEP, ss(0.30, 0.10, y + wob) * 0.85); b.lay(0x0E6A98, ss(0.13, 0.09, y + wob) * ss(-0.1, -0.5, up)); b.lay(PALE, ss(0.075, 0.055, y + 0.5 * wob)); cap = 0.60 + 0.05 * np.sin(np.arctan2(x, z) * 4) + 0.03 * np.sin(np.arctan2(x, z) * 9 + 1); b.lay(0x7CF0DC, ss(cap - 0.006, cap + 0.006, y)); b.lay(PALE, ss(0.80, 0.83, y))
    # what it has swallowed, seen through it: bubbles, and a bottle at the back
    for bx, by, bz, r in ((0.33, 0.22, 1, .045), (0.40, 0.33, 1, .028), (-0.36, 0.20, 1, .036), (-0.30, 0.13, 1, .022), (0.10, 0.14, 1, .030), (0.26, 0.42, -1, .05), (0.31, 0.30, -1, .03), (-0.30, 0.47, -1, .036)): d = np.hypot(x - bx, y - by); k = (z * bz > 0); b.lay(PALE, (1 - ss(0.005, 0.010, np.abs(d - r))) * k * 0.95); b.lay(0xFFFFFF, (1 - ss(r * 0.25, r * 0.4, np.hypot(x - bx + r * 0.35 * bz, y - by - r * 0.4))) * k)
    u = (x + 0.05) * 0.8 + (y - 0.30) * 0.6; v = -(x + 0.05) * 0.6 + (y - 0.30) * 0.8; bk = z < 0; hw = np.where(v < 0.06, 0.085, np.where(v < 0.12, 0.085 - (v - 0.06) * 0.95, 0.030)); bot = (np.abs(u) < hw) & (v > -0.16) & (v < 0.21) & bk; big = (np.abs(u) < hw + 0.016) & (v > -0.176) & (v < 0.226) & bk
    b.lay(DEEP, big * 1.0); b.lay(0x4FB878, bot * 1.0); b.lay(0xFFE9B0, ((np.abs(u) < 0.045) & (np.abs(v + 0.05) < 0.075) & bk) * 1.0); b.lay(0xC8844A, ((np.abs(u) < 0.034) & (v > 0.165) & (v < 0.215) & bk) * 1.0)
    m = (y - (0.262 + 0.9 * x * x)); w_ = 0.150; b.lay(0x6A1238, ((m < 0) & (y > 0.180 + 2.2 * x * x) & (np.abs(x) < w_)) * fr); b.lay(0xFF7E96, ((y < 0.222 - 0.6 * x * x) & (m < 0) & (y > 0.180 + 2.2 * x * x) & (np.abs(x) < w_)) * fr); b.lay(INKC, (1 - ss(0.005, 0.010, np.abs(m))) * (np.abs(x) < w_ + 0.012) * fr); b.lay(INKC, (1 - ss(0.004, 0.009, np.abs(y - 0.180 - 2.2 * x * x))) * (np.abs(x) < w_ * 0.98) * (m < 0) * fr); b.lay(0xFFFFFF, ((np.abs(x - 0.062) < 0.021) & (m < -0.003) & (m > -0.036)) * fr)
    b.lay(0xFF9AB8, (1 - ss(0.030, 0.052, np.hypot(np.abs(x) - 0.325, (y - 0.295) * 1.4))) * fr * 0.85); L = unit(A(-0.55, 0.62, 0.45)); h = N @ L; b.lay(0xFFFFFF, ss(0.968, 0.975, h) * (y > 0.35) * (y < 0.72)); L2 = unit(A(-0.75, 0.30, 0.5)); b.lay(0xFFFFFF, ss(0.990, 0.994, N @ L2) * (y > 0.25)); b.lay(DEEP, ss(0.3, 0.6, cv) * 0.6); c.glow(b, 0.32 * ss(0.95, 0.4, np.hypot(x, (y - 0.4)) / 0.5)); b.done()
    face.paint_eyes(c, w, 0x7A3AC8, glow=0xFF9AE0, back=TEAL, lidc=0x7CF0DC, lid2=0x1FA6B8, size=0.68)
    b = c.on('stick'); b.fill(0xE8C080); b.done(); b = c.on('brolly'); s = np.floor(b.u * 8 + 0.0) % 2; b.fill(0xFFF4DC); b.lay(0xFF5A5A, (s < 0.5) * 1.0); b.lay(0xFFC23E, ss(0.80, 0.82, b.v)); b.lay(0xFF7EA8, (np.abs(b.v - 0.52) < 0.05) * (s > 0.5)); b.lay(0x7A2440, (1 - ss(0.010, 0.022, np.abs(((b.u * 8 + 0.5) % 1) - 0.5) * 1.0)) * ss(0.02, 0.1, b.v)); b.lay(0x7A2440, ss(0.965, 0.985, b.v)); b.done(); return face.shade(c, ao, (0.42, 0.42, 0.72), 0.5)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.55, 0), span=2.0)
STRIP = dict(at=(0, 0.65, 0.05), span=2.3)
