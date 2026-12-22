"""face.py: eyes for small creatures: a ball that looks out along L, painted with a big iris, and an upper lid that is a brow too."""
import numpy as np

from kit import globe, ss, unit
from crabs import lid, INKC
from sdf import A


def eye(w, n, s, c, r, L, bone, lidbone, R=(8, 6), C=(12, 9)):
    """n 'L' or 'R', s its side; the lid is `lidbone`'s"""
    k = w.k; L = unit(A(*L)); q = globe(c, r, k(*R), k(*C), L); w.grid('eye' + n, q, w.bone(q.P, bone), 'eye', (96, 64), ink=0.8, mark=(0, 0.3, 0, 0)); q = lid(np.asarray(c, float), r + 0.02 * r / 0.2 + 0.004, L, k(5, 4), k(11, 8)); w.grid('lid' + n, q, w.bone(q.P, lidbone), 'lid', (60, 40), ink=0.6)
    w.__dict__.setdefault('eyes', {})[n] = (np.asarray(c, float), L, s)


def paint_eyes(c, w, iris, glow=0xFFC26A, back=0xF58A3C, lidc=0xF58A3C, lid2=0xD9542E, white=0xFFFDF8, size=0.62, slit=0.0, inward=0.10, hue=0):
    b = c.on('eye'); left = b.P[:, :1] > 0; (cl, Ll, _), (cr, Lr, _) = w.eyes['L'], w.eyes['R']; Lp = np.where(left, Ll, Lr); d = unit(b.P - np.where(left, cl, cr)); sx = unit(np.cross(np.tile(A(0, 1, 0), (len(d), 1)), Lp)); up = np.cross(Lp, sx); x, y, f = (d * sx).sum(1), (d * up).sum(1), (d * Lp).sum(1); fr = f > 0
    x = x * np.where(left[:, 0], 1, -1) + inward; k = size / 0.62; b.fill(white); b.lay(0xC9BCE0, ss(-0.35, -0.8, y) * 0.8); b.lay(back, ss(-0.35, -0.55, f)); r = np.hypot(x / 0.88, y) / k; b.lay(INKC, ss(0.68, 0.63, r) * fr); b.lay(iris, ss(0.56, 0.51, r) * fr); b.lay(glow, ss(0.55, 0.2, np.hypot(x, y + 0.34 * k) / 0.8 / k) * (r < 0.52) * fr * 0.8)
    q = np.hypot(x / (0.88 - 0.6 * slit), y) / k; b.lay(0x12060F, ss(0.34, 0.29, q) * fr); b.lay(0xFFFFFF, ss(0.20, 0.15, np.hypot(x + 0.20 * k, y - 0.24 * k) / k) * fr); b.lay(0xFFFFFF, ss(0.09, 0.05, np.hypot(x - 0.18 * k, y + 0.24 * k) / k) * fr); b.done()
    b = c.on('lid'); b.fill(lidc); b.lay(lid2, ss(0.55, 1.0, b.v) * 0.45); c.glow(b, 0.45); b.lay(INKC, ss(0.15, 0.09, b.v)); b.done()


def lids(o, g, about, names=('L', 'R')):
    """controls: lid (degrees shut), cross (up for angry)"""
    for s, n in ((1, 'L'), (-1, 'R')): v = lambda q: g(q) + g(q + n); o['lid' + n] = about(A(0, 0, 1), s * v('cross')) @ about(A(1, 0, 0), v('lid'))


def shade(c, ao, tint=(0.52, 0.36, 0.58), k0=0.35):
    if ao is None: return c
    s = c.C.shape[0]; g = np.repeat(np.repeat(ao, s // ao.shape[0], 0), s // ao.shape[1], 1); k = k0 + (1 - k0) * ss(0.10, 0.75, g)[..., None]; face = np.r_[[n.startswith(('eye', 'lid')) for n in c.names], False][c.part]; k = np.where(face[..., None], np.maximum(k, 0.88), k); c.C = np.where((c.part >= 0)[..., None], c.C * (np.array(tint) * (1 - k) + k), c.C); return c
