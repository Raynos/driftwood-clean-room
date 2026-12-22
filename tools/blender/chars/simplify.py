"""simplify.py: the far model of a character: a second, shorter index list over the same vertices (V3, lane hero).

Edges fold onto one of their own ends (quadric error, Garland and Heckbert), so no vertex is made or moved: the far model
costs its indices and nothing else, and wears the same paint, bones and face. A vertex on a paint seam only slides along it.
"""
import heapq

import numpy as np


def far(b, target):
    """the index list of about `target` triangles for a mesh.Body"""
    P = b.pos; I = [tuple(int(x) for x in t) for t in b.idx]
    _, W = np.unique(np.concatenate([np.round(P * 20000), b.gid[:, None]], 1), axis=0, return_inverse=True); W = W.reshape(-1); n = int(W.max()) + 1
    at = np.zeros((n, 3)); at[W] = P; bone = np.zeros((n, int(b.J.max()) + 1))
    for k in range(b.J.shape[1]): bone[W, b.J[:, k]] = np.maximum(bone[W, b.J[:, k]], b.wt[:, k])
    ring = [set() for _ in range(n)]; Q = np.zeros((n, 4, 4)); edges = {}
    for t, (x, y, z) in enumerate(I):
        a, c, d = W[x], W[y], W[z]
        if a == c or c == d or a == d: I[t] = None; continue
        m = np.cross(at[c] - at[a], at[d] - at[a]); area = np.linalg.norm(m)
        if area < 1e-12: I[t] = None; continue
        m = m / area; q = np.append(m, -m @ at[a]); K = np.outer(q, q) * area
        for v in (a, c, d): ring[v].add(t); Q[v] += K
        for u, v in ((a, c), (c, d), (d, a)): edges.setdefault((min(u, v), max(u, v)), []).append((t, m))
    # an open edge (a hem, a collar's rim) holds its line
    rim = np.zeros(n, bool); part = np.zeros(n, int); part[W] = b.gid
    for (u, v), ts in edges.items():
        if len(ts) == 1: rim[u] = rim[v] = True; e = at[v] - at[u]; m = np.cross(e, ts[0][1]); l = np.linalg.norm(m); m = m / (l + 1e-12); q = np.append(m, -m @ at[u]); K = np.outer(q, q) * l * 6; Q[u] += K; Q[v] += K
    # cloth laid over cloth (an apron) sinks into what is under it if it is cut coarsely: a piece with an open edge is held closer
    thin = np.where(np.isin(part, np.unique(part[rim])), 12.0, 1.0); alive = sum(t is not None for t in I); heap = []; ver = np.zeros(n, int); gone = np.zeros(n, bool)

    def cost(u, v):
        h = np.append(at[v], 1.0); return float(h @ (Q[u] + Q[v]) @ h) * thin[u] + 2e-7 * float(np.abs(bone[u] - bone[v]).sum()) + 1e-6 * float(((at[u] - at[v]) ** 2).sum())

    def push(u, v): heapq.heappush(heap, (cost(u, v), int(u), int(v), int(ver[u]), int(ver[v])))
    for u, v in edges: push(u, v); push(v, u)
    while alive > target and heap:
        _, u, v, a, c = heapq.heappop(heap)
        if gone[u] or gone[v] or ver[u] != a or ver[v] != c: continue
        # each of u's paint corners needs one of v's to go to, across a triangle they share
        to = {}
        for t in ring[u]:
            mine = next(x for x in I[t] if W[x] == u); his = next((x for x in I[t] if W[x] == v), None)
            if his is not None: to[mine] = his
        bad = False; keep = []
        for t in ring[u]:
            T = I[t]
            if any(W[x] == v for x in T): continue
            mine = next(x for x in T if W[x] == u)
            if mine not in to: bad = True; break
            q0 = [at[W[x]] for x in T]; q1 = [at[v] if W[x] == u else at[W[x]] for x in T]; m0, m1 = np.cross(q0[1] - q0[0], q0[2] - q0[0]), np.cross(q1[1] - q1[0], q1[2] - q1[0]); l = np.linalg.norm(m0) * np.linalg.norm(m1)
            if l < 1e-16 or m0 @ m1 < 0.25 * l: bad = True; break
            keep.append((t, tuple(to[x] if x == mine else x for x in T)))
        if bad: continue
        near = set()
        for t in list(ring[u]):
            if any(W[x] == v for x in I[t]):
                for x in I[t]: ring[W[x]].discard(t)
                I[t] = None; alive -= 1
        for t, T in keep: I[t] = T; ring[v].add(t)
        gone[u] = True; ring[u] = set(); Q[v] += Q[u]; ver[v] += 1
        for t in ring[v]: near.update(int(W[x]) for x in I[t])
        near.discard(v)
        for w in near: push(v, w); push(w, v)
    return np.array([t for t in I if t is not None])
