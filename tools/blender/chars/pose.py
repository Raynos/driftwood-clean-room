"""pose.py: hand-keyed clips, written as key poses and solved onto a Skeleton (rig.py).

A key says what an animator says: where the hips are and how they lean, how the ribs turn against them, where each
hand is and what it points the weapon at, where each foot stands. solve() turns that into one rotation per bone:
feet and hands by closed-form two-bone IK, the wrist from the weapon's direction. Between keys the scalar channels run
on monotone cubics (a held extreme stays held, nothing overshoots by accident) and the arms on quaternion cubics, so
hands travel in arcs. Groups of bones may lag behind the hips by a frame or two (`lag`): that is the overlap.

Angles are degrees. pitch + leans forward, yaw + turns to the body's left, roll + drops its right side.
Hands: a vector from the shoulder in shares of the arm's length, in the body's own axes (x left, y up, z forward);
for the RIGHT hand x is mirrored by nobody: -x is out to its right. Feet: the ball of the foot, x and z in shares
of the leg from under the hip, y in shares of the leg over the ground; pitch + lifts the heel.
"""
import math

import numpy as np

FPS = 30
D = math.pi / 180


# ---- rotations -------------------------------------------------------------------------------------
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def eul(p):
    """yaw, then pitch, then roll (degrees: pitch, yaw, roll)"""
    return ry(p[1] * D) @ rx(p[0] * D) @ rz(p[2] * D)
def unit(v): v = np.asarray(v, float); n = np.linalg.norm(v); return v / n if n > 1e-9 else v


def q_of(m):
    t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3
        s = math.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2; q = [0, 0, 0, 0]
        q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return unit(q)


def m_of(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def frame(d, a):
    """an orthonormal frame with x along d and y as near a as can be"""
    d = unit(d); a = np.asarray(a, float); a = a - d * np.dot(a, d)
    if np.linalg.norm(a) < 1e-6: a = np.cross(d, [0.3, 0.9, 0.1])
    a = unit(a)
    return np.stack([d, a, np.cross(d, a)], 1)


def slerp(a, b, t):
    a, b = np.asarray(a, float), np.asarray(b, float); d = float(np.dot(a, b))
    if d < 0: b, d = -b, -d
    if d > 0.9995: return unit(a + (b - a) * t)
    th = math.acos(d); return (math.sin((1 - t) * th) * a + math.sin(t * th) * b) / math.sin(th)


# ---- curves ----------------------------------------------------------------------------------------
def curve(ts, ys, loop=None):
    """monotone cubic through (ts, ys) (ys may be vectors); `loop`: the period, first key == one period on"""
    ts = np.asarray(ts, float); ys = np.asarray(ys, float)
    if ys.ndim == 1: ys = ys[:, None]
    if len(ts) == 1: return lambda t: ys[0]
    if loop:
        ts = np.concatenate([ts - loop, ts, ts + loop]); ys = np.concatenate([ys, ys, ys])
    h = np.diff(ts); h[h < 1e-6] = 1e-6; dl = np.diff(ys, axis=0) / h[:, None]
    m = np.zeros_like(ys)
    for i in range(1, len(ts) - 1):
        a, b = dl[i - 1], dl[i]; w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
        same = a * b > 0
        with np.errstate(divide='ignore', invalid='ignore'):
            m[i] = np.where(same, (w1 + w2) / (w1 / np.where(same, a, 1) + w2 / np.where(same, b, 1)), 0)

    def f(t):
        t = min(max(t, ts[0]), ts[-1]); i = int(min(max(np.searchsorted(ts, t, 'right') - 1, 0), len(h) - 1))
        s = (t - ts[i]) / h[i]; s2, s3 = s * s, s * s * s
        return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h[i] * m[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h[i] * m[i + 1]
    return f


def qcurve(ts, qs, loop=None):
    """a cubic through unit quaternions: Catmull-Rom tangents, held at the ends"""
    qs = [np.asarray(q, float) for q in qs]
    for i in range(1, len(qs)):
        if np.dot(qs[i], qs[i - 1]) < 0: qs[i] = -qs[i]
    ts = list(ts)
    if len(ts) == 1: return lambda t: qs[0]
    if loop:
        a = [q.copy() for q in qs]; n = len(a)
        c = [q.copy() for q in qs]
        if np.dot(a[-1], qs[0]) < 0: a = [-q for q in a]
        if np.dot(c[0], qs[-1]) < 0: c = [-q for q in c]
        ts = [t - loop for t in ts] + ts + [t + loop for t in ts]; qs = a + qs + c
        del n
    ts = np.array(ts); Q = np.array(qs); h = np.maximum(np.diff(ts), 1e-6)
    m = np.zeros_like(Q)
    for i in range(1, len(ts) - 1):
        a, b = (Q[i] - Q[i - 1]) / h[i - 1], (Q[i + 1] - Q[i]) / h[i]
        t = (a * h[i] + b * h[i - 1]) / (h[i] + h[i - 1])
        # an extreme (the hand turns back) is held, a pass-through keeps its speed but never overshoots
        na, nb = np.linalg.norm(a), np.linalg.norm(b)
        k = max(0.0, float(np.dot(a, b)) / (na * nb + 1e-9)) if na > 1e-6 and nb > 1e-6 else 0.0
        lim = 2.2 * min(na, nb); nt = np.linalg.norm(t)
        m[i] = t * k * (min(1.0, lim / nt) if nt > 1e-9 else 0)

    def f(t):
        t = min(max(t, ts[0]), ts[-1]); i = int(min(max(np.searchsorted(ts, t, 'right') - 1, 0), len(h) - 1))
        s = (t - ts[i]) / h[i]; s2, s3 = s * s, s * s * s
        return unit((2 * s3 - 3 * s2 + 1) * Q[i] + (s3 - 2 * s2 + s) * h[i] * m[i] + (-2 * s3 + 3 * s2) * Q[i + 1] + (s3 - s2) * h[i] * m[i + 1])
    return f


# ---- a key pose ------------------------------------------------------------------------------------
HAND = dict(p=(0.10, -0.94, 0.06), pole=(0.35, -0.2, -1.0), aim=None, up=None, wrist=(0, 0, 0), grip=0.3, thumb=None, point=0.0, splay=0.0, shrug=0.0)
FOOT = dict(p=(0, 0, 0), r=(0, 0, 0), toe=0.0, knee=None)
BASE = dict(body=(0, 0, 0), off=(0, 0, 0), hips=(0, 0, 0), hipsR=(0, 0, 0), spine=(0, 0, 0), head=(0, 0, 0), jaw=0.0,
            lh=dict(HAND), rh=dict(HAND, p=(-0.10, -0.94, 0.06), pole=(-0.35, -0.2, -1.0)), lf=dict(FOOT, p=(0.02, 0, 0)), rf=dict(FOOT, p=(-0.02, 0, 0)),
            two=0.0, twoAt=0.4, twoAim=1.0)


def merge(a, b):
    o = {k: (dict(v) if isinstance(v, dict) else v) for k, v in a.items()}
    for k, v in b.items():
        o[k] = {**(o.get(k) or {}), **v} if isinstance(v, dict) else v
    return o


def pose(base=None, **kw): return merge(base or BASE, kw)


def mirror(p):
    """the same pose on the other side"""
    fl = lambda v: (-v[0], v[1], v[2]); fr = lambda r: (r[0], -r[1], -r[2])
    h = lambda q: {**q, 'p': fl(q['p']), 'pole': fl(q['pole']), 'aim': fl(q['aim']) if q['aim'] is not None else None, 'up': fl(q['up']) if q['up'] is not None else None, 'wrist': fr(q['wrist'])}
    f = lambda q: {**q, 'p': fl(q['p']), 'r': fr(q['r']), 'knee': fl(q['knee']) if q['knee'] is not None else None}
    o = dict(p); o.update(body=fr(p['body']), off=fl(p['off']), hips=fl(p['hips']), hipsR=fr(p['hipsR']), spine=fr(p['spine']), head=fr(p['head']),
                          lh=h(p['rh']), rh=h(p['lh']), lf=f(p['rf']), rf=f(p['lf']))
    return o


# ---- the solver ------------------------------------------------------------------------------------
class Solver:
    def __init__(self, sk):
        self.sk = sk; self.n = sk.anim_n
        I = sk.index; self.I = I
        self.rl = [sk.local(i) for i in range(len(sk.names))]
        self.bones = {}
        for s, S in ((1, 'L'), (-1, 'R')):
            du = unit(sk.at('fore' + S) - sk.at('arm' + S)); df = unit(sk.at('hand' + S) - sk.at('fore' + S))
            a = np.cross(du, [0, 0, 1])                    # the elbow's hinge: + bends the hand forward
            self.bones['arm' + S] = (frame(du, a), frame(df, a), np.linalg.norm(sk.at('fore' + S) - sk.at('arm' + S)), np.linalg.norm(sk.at('hand' + S) - sk.at('fore' + S)))
            dt = unit(sk.at('shin' + S) - sk.at('leg' + S)); ds = unit(sk.at('foot' + S) - sk.at('shin' + S))
            self.bones['leg' + S] = (frame(dt, [1, 0, 0]), frame(ds, [1, 0, 0]), np.linalg.norm(sk.at('shin' + S) - sk.at('leg' + S)), np.linalg.norm(sk.at('foot' + S) - sk.at('shin' + S)))
            self.bones['weapon' + S] = rz(s * sk.arm_out)   # how a held thing lies in the hand at rest

    def two_bone(self, kind, root, target, pole, soft=0.995):
        F1, F2, l1, l2 = self.bones[kind]
        t = target - root; d = np.linalg.norm(t); dmax = (l1 + l2) * soft
        if d > dmax: t = t * dmax / d; d = dmax
        d = max(d, abs(l1 - l2) + 0.02)
        td = unit(t); pole = np.asarray(pole, float)
        pp = pole - td * np.dot(pole, td)
        if np.linalg.norm(pp) < 1e-5: pp = np.cross(td, [1, 0, 0])
        pp = unit(pp)
        ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d); ca = min(1, max(-1, ca)); sa = math.sqrt(1 - ca * ca)
        mid = root + (td * ca + pp * sa) * l1
        n = unit(np.cross(td, -pp)); end = root + td * d
        R1 = frame(mid - root, n) @ F1.T; R2 = frame(end - mid, n) @ F2.T
        return R1, R2, mid, end

    def torso(self, p):
        """world rotations and places of hips, spine, chest, neck, head"""
        sk, b = self.sk, self.sk.b
        B = eul(p['body']); piv = np.array([0, b['pelvis_y'], 0]) * 1.0
        off = np.array(p['off'], float) * sk.leg
        hp = np.array([0, b['pelvis_y'], 0]) + np.array(p['hips'], float) * sk.leg
        W, X = {}, {}
        hipsR = eul(p['hipsR'])
        W['hips'] = B @ hipsR; X['hips'] = B @ (hp - piv) + piv + off
        s = np.array(p['spine'], float)
        W['spine'] = W['hips'] @ eul(s * 0.45); W['chest'] = W['spine'] @ eul(s * 0.55)
        for c, q in (('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest')):
            X[c] = X[q] + W[q] @ self.rl[self.I[c]]
        H = B @ eul(p['head'])                              # the head is posed in the body's own axes, so the eyes stay on their mark
        qn = slerp(q_of(W['chest']), q_of(H), 0.45)
        W['neck'] = m_of(qn); W['head'] = H
        X['head'] = X['neck'] + W['neck'] @ self.rl[self.I['head']]
        return W, X, B

    def arm(self, p, S, W, X, B, target=None, pole=None):
        """an arm's world rotations from the key's own words"""
        sk = self.sk; h = p['lh' if S == 'L' else 'rh']; s = 1 if S == 'L' else -1
        v = np.array(h['p'], float)
        C = B @ m_of(slerp(q_of(np.eye(3)), q_of(B.T @ W['chest']), h.get('follow', 0.0)))
        # the collar bone goes up and forward with the hand
        el = math.atan2(v[1], math.hypot(v[0], v[2]) + 1e-6)
        lift = max(0.0, el + 0.35) * 0.36 + h['shrug'] * D; fw = 0.30 * v[2] - 0.10 * max(0.0, -v[2])
        W['clav' + S] = W['chest'] @ rz(s * lift) @ ry(-s * fw * 0.8)
        X['clav' + S] = X['chest'] + W['chest'] @ self.rl[self.I['clav' + S]]
        sh = X['arm' + S] = X['clav' + S] + W['clav' + S] @ self.rl[self.I['arm' + S]]
        tgt = sh + C @ (v * sk.arm) if target is None else target
        pl = C @ np.array(h['pole'], float) if pole is None else pole
        R1, R2, mid, end = self.two_bone('arm' + S, sh, tgt, pl)
        W['arm' + S], W['fore' + S] = R1, R2; X['fore' + S], X['hand' + S] = mid, end
        return C, unit(end - mid)

    def held(self, S, aim, up, fd):
        """the hand's world rotation that points what it holds along aim; `up` left out: the wrist lies as the forearm asks"""
        z = unit(aim); y = -fd if up is None else np.asarray(up, float)
        y = y - z * np.dot(y, z)
        if np.linalg.norm(y) < 1e-4: y = np.cross(z, [1, 0, 0])
        y = unit(y); M = np.stack([np.cross(y, z), y, z], 1)
        return M @ self.bones['weapon' + S].T

    def hand(self, p, S, W, C, fd):
        h = p['lh' if S == 'L' else 'rh']; s = 1 if S == 'L' else -1
        if h['aim'] is not None:
            return self.held(S, C @ np.array(h['aim'], float), None if h['up'] is None else C @ np.array(h['up'], float), fd)
        # wrist: flex (toward the palm), bend (toward the thumb), twist (thumb in)
        fx, dv, tw = np.array(h['wrist'], float) * D
        L = self.bones['weapon' + S]                       # hanging hand -> rest hand
        return W['fore' + S] @ L @ ry(-s * tw) @ rx(-dv) @ rz(-s * fx) @ L.T

    def fk_arm(self, p, S):
        """the arm's local quaternions for a key"""
        W, X, B = self.torso(p); C, fd = self.arm(p, S, W, X, B)
        W['hand' + S] = self.hand(p, S, W, C, fd)
        return [q_of(W['chest'].T @ W['clav' + S]), q_of(W['clav' + S].T @ W['arm' + S]), q_of(W['arm' + S].T @ W['fore' + S]), q_of(W['fore' + S].T @ W['hand' + S])]

    def leg(self, p, S, W, X, B, off):
        sk, b = self.sk, self.sk.b; f = p['lf' if S == 'L' else 'rf']; s = 1 if S == 'L' else -1
        r = np.array(f['r'], float); R = eul((r[0], r[1], r[2])); P = np.array(f['p'], float) * sk.leg
        rest = np.array([s * b['foot_x'], 0, b['ball_z']]) + P    # the ball's contact on the ground
        ankle = np.array([s * b['foot_x'], b['ankle_y'], b['ankle_z']])
        if r[0] >= 0: piv = np.array([s * b['foot_x'], b['ball_y'], b['ball_z']])
        else: piv = np.array([s * b['foot_x'], 0, b['heel_z']])
        tgt = piv + P + R @ (ankle - piv)
        del rest
        pv = np.array([0, b['pelvis_y'], 0])
        X['leg' + S] = X['hips'] + W['hips'] @ self.rl[self.I['leg' + S]]
        tw = B @ (tgt - pv) + pv + off
        kn = np.array([s * 0.10, 0, 1.0]) if f['knee'] is None else np.array(f['knee'], float)
        kn = ry(r[1] * D * 0.6) @ kn
        # a foot turned up to the sky takes its knee with it: the pole leans off the leg's own line
        R1, R2, mid, end = self.two_bone('leg' + S, X['leg' + S], tw, B @ kn, 0.9985)
        W['leg' + S], W['shin' + S] = R1, R2; X['shin' + S], X['foot' + S] = mid, end
        W['foot' + S] = B @ R
        W['toe' + S] = W['foot' + S] @ rx(-f['toe'] * D)

    def fingers(self, p, S, W):
        h = p['lh' if S == 'L' else 'rh']; s = 1 if S == 'L' else -1
        g = h['grip']; th = g if h['thumb'] is None else h['thumb']; L = self.bones['weapon' + S]
        cur = lambda a: L @ rz(-s * a * D) @ L.T
        gi = g * (1 - h['point'])
        spl = L @ rx(-h['splay'] * 9 * D) @ L.T; spl2 = L @ rx(h['splay'] * 7 * D) @ L.T
        o = {}
        o['indexA' + S] = spl @ cur(8 + 74 * gi); o['indexB' + S] = cur(6 + 96 * gi)
        o['fingersA' + S] = spl2 @ cur(10 + 78 * g); o['fingersB' + S] = cur(8 + 98 * g)
        o['thumbA' + S] = L @ ry(s * (10 - 52 * th) * D) @ rz(-s * (4 + 30 * th) * D) @ L.T
        o['thumbB' + S] = L @ rx(26 * th * D) @ rz(-s * (4 + 34 * th) * D) @ L.T
        return o

    def solve(self, p, arms=None):
        """local quaternions (anim bones) and the hips' place, for one pose; `arms`: the interpolated local quaternions"""
        sk, I = self.sk, self.I
        W, X, B = self.torso(p); off = np.array(p['off'], float) * sk.leg
        for S in 'LR':
            q = arms[S] if arms else self.fk_arm(p, S)
            W['clav' + S] = W['chest'] @ m_of(q[0]); W['arm' + S] = W['clav' + S] @ m_of(q[1]); W['fore' + S] = W['arm' + S] @ m_of(q[2]); W['hand' + S] = W['fore' + S] @ m_of(q[3])
        if p.get('aimR') is not None:
            fd = W['foreR'] @ unit(sk.at('handR') - sk.at('foreR')); W['handR'] = self.held('R', B @ p['aimR'], None, fd)
        def arm_x(S):
            X['clav' + S] = X['chest'] + W['chest'] @ self.rl[I['clav' + S]]; X['arm' + S] = X['clav' + S] + W['clav' + S] @ self.rl[I['arm' + S]]
            X['fore' + S] = X['arm' + S] + W['arm' + S] @ self.rl[I['fore' + S]]; X['hand' + S] = X['fore' + S] + W['fore' + S] @ self.rl[I['hand' + S]]
        arm_x('L'); arm_x('R')
        if p['two'] > 0.001:
            # the left hand on the shaft, `twoAt` arms up it from the right hand's grip
            gr = X['handR'] + W['handR'] @ (sk.grip['R'] - sk.at('handR')); ax = (W['handR'] @ self.bones['weaponR'])[:, 2]
            on = gr + ax * p['twoAt'] * sk.arm; gl = sk.grip['L'] - sk.at('handL')
            h = p['lh']; pole = B @ np.array(h['pole'], float); tgt = on
            fd = unit(on - X['armL'])
            for _ in range(3):
                Rh = self.held('L', ax * p['twoAim'], None, fd); tgt = on - Rh @ gl
                R1, R2, mid, end = self.two_bone('armL', X['armL'], tgt, pole); fd = unit(end - mid)
            Rh = self.held('L', ax * p['twoAim'], None, fd); w = p['two']
            old = [q_of(W['clavL'].T @ W['armL']), q_of(W['armL'].T @ W['foreL']), q_of(W['foreL'].T @ W['handL'])]
            new = [q_of(W['clavL'].T @ R1), q_of(R1.T @ R2), q_of(R2.T @ Rh)]
            m = [m_of(slerp(a, b, w)) for a, b in zip(old, new)]
            W['armL'] = W['clavL'] @ m[0]; W['foreL'] = W['armL'] @ m[1]; W['handL'] = W['foreL'] @ m[2]
            arm_x('L')
        for S in 'LR':
            self.leg(p, S, W, X, B, off)
        W['jaw'] = W['head'] @ rx(p['jaw'] * D)
        L = {}
        for S in 'LR':
            # the forearm's skin takes half of the wrist's twist
            q = q_of(W['fore' + S].T @ W['hand' + S]); ax = unit(sk.at('hand' + S) - sk.at('fore' + S)); tw = np.append(ax * np.dot(q[:3], ax), q[3])
            tw = unit(tw) if np.linalg.norm(tw) > 1e-6 else np.array([0, 0, 0, 1.0])
            an = 2 * math.atan2(float(np.dot(tw[:3], ax)), tw[3]); an = (an + math.pi) % (2 * math.pi) - math.pi
            # past 120 degrees its share fades, to nothing at 180: there the wrist wraps, and a constant share would flip the arm
            an = 0.55 * an if abs(an) < 2.094 else math.copysign(1.1 * (math.pi - abs(an)), an); L['twist' + S] = m_of(np.append(ax * math.sin(an / 2), math.cos(an / 2))); L.update(self.fingers(p, S, W))
        out = np.zeros((self.n, 4)); out[:, 3] = 1
        for i in range(self.n):
            nm = sk.names[i]
            if nm in L: out[i] = q_of(L[nm]); continue
            pr = sk.parent[i]; out[i] = q_of(W[nm] if pr < 0 else W[sk.names[pr]].T @ W[nm])
        return out, X['hips'], (W, X)


# ---- clips -----------------------------------------------------------------------------------------
SCALARS = ['body', 'off', 'hips', 'hipsR', 'spine', 'head', 'jaw', 'two', 'twoAt', 'twoAim']


# how thick he is round a joint (m), for lying on the ground
FLESH = dict(hips=0.115, spine=0.11, chest=0.12, head=0.10, **{b + S: r for S in 'LR' for b, r in dict(arm=0.06, fore=0.045, hand=0.03, leg=0.085, shin=0.055, foot=0.075).items()})


class Clip:
    """keys: [(seconds, pose)]; loop: the first key is played again at `dur`. speed: metres a second the feet cover."""
    def __init__(self, name, keys, dur=None, loop=False, speed=0.0, lag=None, marks=None, post=None, tags=None, feet=None, lock=False):
        self.floor = False        # lift the body wherever a joint would sink into the ground (a fall)
        self.lock = lock          # the weapon's point runs on its own curve (a thrust stays on its line whatever the arm does)
        self.feet = feet or {}
        self.name, self.keys, self.loop, self.speed, self.post = name, keys, loop, speed, post
        self.dur = dur if dur is not None else keys[-1][0]; self.lag = lag or {}; self.marks = marks or {}; self.tags = tags or {}

    def bake(self, sv):
        ts = [k[0] for k in self.keys]; ps = [k[1] for k in self.keys]; lp = self.dur if self.loop else None
        ch = {c: curve(ts, [np.atleast_1d(np.asarray(p[c], float)) for p in ps], lp) for c in SCALARS}
        fk = {f: (self.feet[f] if f in self.feet else [(t, p[f]) for t, p in zip(ts, ps)]) for f in ('lf', 'rf')}
        ft = {f: {c: curve([k[0] for k in fk[f]], [np.atleast_1d(np.asarray(k[1][c], float)) for k in fk[f]], lp) for c in ('p', 'r', 'toe')} for f in fk}
        kn = {f: curve([k[0] for k in fk[f]], [np.array(k[1]['knee'] if k[1]['knee'] is not None else ((0.10 if f == 'lf' else -0.10), 0, 1.0), float) for k in fk[f]], lp) for f in fk}
        fg = {h: {c: curve(ts, [float(p[h][c] if p[h][c] is not None else p[h]['grip']) for p in ps], lp) for c in ('grip', 'thumb', 'point', 'splay')} for h in ('lh', 'rh')}
        pl = curve(ts, [np.array(p['lh']['pole'], float) for p in ps], lp)
        am = curve(ts, [np.array(p['rh']['aim'], float) for p in ps], lp) if self.lock else None
        ak = {S: [sv.fk_arm(p, S) for p in ps] for S in 'LR'}
        aq = {S: [qcurve(ts, [k[j] for k in ak[S]], lp) for j in range(4)] for S in 'LR'}
        n = max(1, int(round(self.dur * FPS))); N = n if self.loop else n + 1
        lag = self.lag

        def T(t, g):
            t = t - lag.get(g, 0.0)
            return t % self.dur if self.loop else min(max(t, 0.0), self.dur)
        Q = np.zeros((N, sv.n, 4)); P = np.zeros((N, 3)); feet = np.zeros((N, 2, 3)); toes = np.zeros((N, 2, 3)); tip = []
        for i in range(N):
            t = min(i / n * self.dur, self.dur)
            p = {c: ch[c](T(t, c if c in lag else 'torso' if c in ('spine',) else c)) for c in SCALARS}
            for c in ('jaw', 'two', 'twoAt', 'twoAim'): p[c] = float(p[c][0])
            for f in ('lf', 'rf'):
                g = {c: ft[f][c](T(t, 'feet')) for c in ft[f]}; p[f] = dict(p=g['p'], r=g['r'], toe=float(g['toe'][0]), knee=kn[f](T(t, 'feet')))
            for h in ('lh', 'rh'):
                p[h] = {c: float(fg[h][c](T(t, 'hand'))[0]) for c in fg[h]}
            p['lh']['pole'] = pl(T(t, 'arm'))
            arms = {S: [aq[S][0](T(t, 'arm')), aq[S][1](T(t, 'arm')), aq[S][2](T(t, 'fore')), aq[S][3](T(t, 'hand'))] for S in 'LR'}
            p['aimR'] = am(T(t, 'hand')) if self.lock else None
            if self.post: self.post(t, p, arms)
            Q[i], P[i], (W, X) = sv.solve(p, arms)
            if self.floor:
                up = max(r - X[b][1] for b, r in FLESH.items())
                if up > 0: P[i, 1] += up; X = {b: x + np.array([0, up, 0]) for b, x in X.items()}
            for j, S in enumerate('LR'):
                sk = sv.sk; feet[i, j] = X['foot' + S] + W['foot' + S] @ (np.array([sk.at('foot' + S)[0], 0, sk.b['heel_z']]) - sk.at('foot' + S))
                toes[i, j] = X['foot' + S] + W['foot' + S] @ (np.array([sk.at('foot' + S)[0], 0, sk.b['ball_z']]) - sk.at('foot' + S))
            tip.append(X['handR'] + W['handR'] @ (sv.sk.grip['R'] - sv.sk.at('handR')) + (W['handR'] @ sv.bones['weaponR'])[:, 2])
        for i in range(1, N):
            for b in range(sv.n):
                if np.dot(Q[i, b], Q[i - 1, b]) < 0: Q[i, b] = -Q[i, b]
        # a foot is down while its lower end is on the ground and moves back as fast as the clip travels
        low = np.minimum(feet[:, :, 1], toes[:, :, 1]); con = low < 0.012
        self.Q, self.P, self.contact, self.low, self.toes, self.heels, self.tip = Q, P, con, low, toes, feet, np.array(tip)
        return self

    def meta(self):
        m = dict(dur=round(self.dur, 4), loop=self.loop, frames=len(self.Q), speed=round(self.speed, 4), **self.tags)
        m['cl'] = ''.join('1' if c else '0' for c in self.contact[:, 0]); m['cr'] = ''.join('1' if c else '0' for c in self.contact[:, 1])
        if self.marks: m['marks'] = self.marks
        return m
