"""
stone.py (lane K2): dressed stone, faceted rock, crystal and bone for the Dry Deep and the islands.

Built on lib/kit.py's Piece; nothing here changes kit.py or bake.py. Everything that is a shape a painter
would draw lives here:

  carve(bm, cuts)            boolean bites out of a closed bmesh: chips (lit as fresh edges) and cracks
                             (dark slots), the kind of every face kept through Blender's exact solver
  block(P, w, d, h, ...)     a dressed block: jittered corners, a chamfer, chipped edges, a crack, faces
                             nobody sees (into the hill, under the ground) dropped
  rock_hull(rng, ...)        a faceted rock body: the convex hull of a few points with flat cleavage planes
  bedded(P, body, ...)       that body cut into dipping beds and jointed blocks (bible 5.7), each chamfered
  crystal(P, ...)            a hexagonal crystal with a pointed termination
  helix_band(P, ...)         a ribbon wound round a shaft (carved spiral)

The game axis convention is kit.py's: Blender Z up, the piece's front (game +Z) is Blender -Y.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from . import bake
from .kit import PAL, M, V

# --------------------------------------------------------------------------------------------- palette
# (base colours as sRGB hex; '_alt' / '_dark' come from bake.colour_of's suffix rule when not named here)
PAL.update({
    # the Throne's pale lavender stone, its chips fresher, its cracks and joints deep
    'tstone': 0xc6c8e6, 'tstone_alt': 0xb4b8da, 'tstone_chip': 0xdcdcf2, 'tstone_dark': 0x6e7098,
    # the amphitheatre's tier stone: a step darker and bluer, so the pale treads and pillars stand on it
    'tier': 0x9ea4cc, 'tier_alt': 0x8c92be, 'tier_chip': 0xc0c4e2, 'tier_dark': 0x585c86,
    'gold': 0xe2b65c, 'gold_dark': 0xa8803a,
    'moss': 0x4fa890, 'moss_alt': 0x6cc0a0,
    'bone': 0xf0ead8, 'bone_alt': 0xe2dac4, 'bone_chip': 0xfff8ea, 'bone_dark': 0x9a9284,
    'crystal': 0xd8ccff, 'crystal_alt': 0xb8a8f4, 'crystal_tip': 0xf4f0ff,
    # rocks are baked near white: the game tints them per instance (scatter) or per site
    'rockw': 0xe4e4ea, 'rockw_alt': 0xd2d2dc, 'rockw_chip': 0xf4f4f8, 'rockw_dark': 0x8a8a9a,
    'sandstone': 0xd8c6a4, 'sandstone_alt': 0xc8b490, 'sandstone_chip': 0xeadcc0, 'sandstone_dark': 0x8a7458,
    'ptile': 0x46649e, 'ptile_alt': 0x3a5690, 'ptile_dark': 0x2a3c6a, 'ptile_ridge': 0x5a7ab4,
    'timber': 0x9a7252, 'timber_alt': 0x8a6446, 'timber_dark': 0x5a3e2a,
})
# the painted tile each of these wears in the game (bake.TILE_OF is matched by prefix, first wins)
for pre, tile in (('tstone', 'rock'), ('tier', 'rock'), ('rockw', 'rock'), ('sandstone', 'paving'),
                  ('ptile', 'shingles'), ('timber', 'planks')):
    if (pre, tile) not in bake.TILE_OF:
        bake.TILE_OF.insert(0, (pre, tile))

# face kinds through a carve: 0 a face of the body, 1 its chamfer (lit), 2 a chip (lit, fresher), 3 a crack (dark)
FLAT, BEV, CHIP, CRACK = 0, 1, 2, 3


def mats(base):
    """the four materials of a carved body, by face kind"""
    return [base, base, base + '_chip' if base + '_chip' in PAL else base + '_alt', base + '_dark']


# --------------------------------------------------------------------------------------------- booleans
def _material(name):
    m = bpy.data.materials.get(name)
    return m if m is not None else bpy.data.materials.new(name)


def _obj(bm, name, kind=None):
    me = bpy.data.meshes.new(name)
    if kind is not None:
        for f in bm.faces:
            f.material_index = 0
    bm.to_mesh(me)
    if kind is None:
        for k in range(4):
            me.materials.append(_material(f'k2_kind{k}'))
    else:
        me.materials.append(_material(f'k2_kind{kind}'))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def carve(bm, cuts):
    """subtract each cutter (bmesh, kind) from the closed bmesh `bm` (its faces' material_index holding their
    kind); returns a new bmesh whose faces' material_index is the kind they came from"""
    if not cuts:
        return bm
    base = _obj(bm, 'k2_base')
    bm.free()
    coll = bpy.data.collections.new('k2_cut')
    bpy.context.scene.collection.children.link(coll)
    objs = []
    for cbm, kind in cuts:
        o = _obj(cbm, 'k2_cutter', kind)
        cbm.free()
        bpy.context.scene.collection.objects.unlink(o)
        coll.objects.link(o)
        objs.append(o)
    mod = base.modifiers.new('cut', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.operand_type = 'COLLECTION'
    mod.collection = coll
    mod.solver = 'EXACT'
    mod.material_mode = 'TRANSFER'
    dg = bpy.context.evaluated_depsgraph_get()
    ev = base.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    names = [m.name if m else '' for m in me.materials]
    out = bmesh.new()
    out.from_mesh(me)
    for f in out.faces:
        nm = names[f.material_index] if f.material_index < len(names) else 'k2_kind0'
        f.material_index = int(nm[-1]) if nm.startswith('k2_kind') else 0
    for o in objs + [base]:
        me_o = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me_o)
    bpy.data.meshes.remove(me)
    bpy.data.collections.remove(coll)
    return out


def hull(points):
    """the convex hull of points as a closed bmesh, coplanar triangles merged into flat facets"""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in points]
    r = bmesh.ops.convex_hull(bm, input=vs, use_existing_faces=False)
    bmesh.ops.delete(bm, geom=list(set(r['geom_interior']) | set(r['geom_unused'])), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def chunk(rng, r, at, stretch=(1, 1, 1), n=7):
    """a small irregular convex lump (a cutter for a chip, or a pebble of rubble) of radius about r"""
    pts = []
    for _ in range(n):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        k = r * (0.7 + 0.3 * rng.random())
        pts.append(Vector(at) + Vector((d.x * k * stretch[0], d.y * k * stretch[1], d.z * k * stretch[2])))
    return hull(pts)


def wedge(a, b, depth, width, normal):
    """a thin knife from a to b along a face whose outward normal is `normal`: `width` wide at the face,
    closing to an edge `depth` inside it (a crack's cutter)"""
    a, b, n = Vector(a), Vector(b), Vector(normal).normalized()
    t = (b - a).normalized()
    s = t.cross(n).normalized() * (width / 2)
    out = n * 0.05
    pts = [a + s + out, a - s + out, b + s + out, b - s + out, a - n * depth, b - n * depth,
           a - n * depth * 0.6 - t * 0.05, b - n * depth * 0.6 + t * 0.05]
    return hull(pts)


# --------------------------------------------------------------------------------------------- blocks
def box_bm(w, d, h, jitter=0.0, rng=None, taper=0.0):
    """a box centred on the origin, its corners pushed about by up to `jitter` (hand dressed), its top
    narrowed by `taper` (a battered face)"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    for v in bm.verts:
        if taper and v.co.z > 0:
            v.co.x *= 1 - taper
            v.co.y *= 1 - taper
        if jitter and rng is not None:
            v.co += Vector(((rng.random() - 0.5) * jitter, (rng.random() - 0.5) * jitter, (rng.random() - 0.5) * jitter * 0.5))
    return bm


def chamfer(P, bm, off, seg=1, min_angle=25, lod_keep=False):
    """chamfer every edge sharper than min_angle; the chamfer faces take kind BEV. The phone drops chamfers
    under P.lod_bevel unless lod_keep."""
    if off < 0.004 or (P.lod and not lod_keep and off < P.lod_bevel):
        return bm
    es = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(min_angle)]
    if not es:
        return bm
    r = bmesh.ops.bevel(bm, geom=es, offset=off, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    for f in r['faces']:
        f.material_index = BEV
    return bm


def edge_chips(P, rng, w, d, h, n, size, faces=('front', 'top'), corner=0.35):
    """cutters biting chips out of the edges of a w x d x h box centred on the origin: edges between the
    named faces (front = -Y, top = +Z, back, bottom, left, right), a share of them at corners"""
    fx = {'front': (1, -1), 'back': (1, 1), 'left': (0, -1), 'right': (0, 1), 'top': (2, 1), 'bottom': (2, -1)}
    half = (w / 2, d / 2, h / 2)
    edges = []
    names = list(faces)
    for i in range(len(names)):
        for j in range(len(names)):
            a, b = fx[names[i]], fx[names[j]]
            if a[0] >= b[0]:
                continue
            edges.append((a, b))
    if names == ['front'] or len(edges) == 0:
        edges = [((1, -1), (0, -1)), ((1, -1), (0, 1)), ((1, -1), (2, 1)), ((1, -1), (2, -1))]
    out = []
    for _ in range(n):
        (ax1, s1), (ax2, s2) = edges[rng.randrange(len(edges))]
        free = 3 - ax1 - ax2
        c = [0.0, 0.0, 0.0]
        c[ax1] = s1 * half[ax1]
        c[ax2] = s2 * half[ax2]
        t = rng.choice((-1, 1)) * (0.75 + 0.25 * rng.random()) if rng.random() < corner else rng.uniform(-0.8, 0.8)
        c[free] = t * half[free]
        r = size * (0.55 + 0.9 * rng.random())
        st = [1.0, 1.0, 1.0]
        st[free] = 1.3 + rng.random()
        out.append((chunk(rng, r, c, st), CHIP))
    return out


def face_cracks(rng, w, d, h, n, face='front', depth=0.12, width=0.035):
    """cracks across a face of the box: a kinked line of two or three wedges from an edge into the face"""
    out = []
    for _ in range(n):
        if face == 'front':
            y = -d / 2
            x0 = rng.uniform(-w * 0.4, w * 0.4)
            z0 = h / 2 if rng.random() < 0.6 else -h / 2
            p = Vector((x0, y, z0))
            nrm = Vector((0, -1, 0))
            pts = [p]
            for k in range(rng.randint(2, 3)):
                p = p + Vector((rng.uniform(-0.25, 0.25) * h, 0, -math.copysign(1, z0) * rng.uniform(0.18, 0.35) * h))
                pts.append(p)
        else:  # top
            z = h / 2
            x0 = rng.uniform(-w * 0.4, w * 0.4)
            p = Vector((x0, -d / 2, z))
            nrm = Vector((0, 0, 1))
            pts = [p]
            for k in range(rng.randint(2, 3)):
                p = p + Vector((rng.uniform(-0.2, 0.2) * d, rng.uniform(0.2, 0.35) * d, 0))
                pts.append(p)
        for a, b in zip(pts, pts[1:]):
            out.append((wedge(a, b, depth, width * (0.7 + 0.6 * rng.random()), nrm), CRACK))
    return out


def drop_faces(bm, keep):
    """delete faces for which keep(face_centre, normal) is false (faces into the hill or the ground)"""
    gone = [f for f in bm.faces if not keep(f.calc_center_median(), f.normal)]
    if gone:
        bmesh.ops.delete(bm, geom=gone, context='FACES')
    return bm


def clean(bm):
    """drop what a boolean can leave behind: zero-area faces, edges of no length, a face that repeats a vertex"""
    bmesh.ops.dissolve_degenerate(bm, dist=2e-4, edges=bm.edges[:])
    bm.verts.index_update()
    seen, bad = set(), []
    for f in bm.faces:
        key = frozenset(v.index for v in f.verts)
        if len(key) < len(f.verts) or f.calc_area() < 1e-8 or key in seen:
            bad.append(f)
        seen.add(key)
    if bad:
        bmesh.ops.delete(bm, geom=bad, context='FACES')
    return bm


def add_carved(P, bm, mat, m=None, glow=0.0):
    """append a carved bmesh to the piece: faces by kind -> materials, chamfers and chips lit"""
    clean(bm)
    lay = bm.faces.layers.int.get('mat') or bm.faces.layers.int.new('mat')
    bev = []
    for f in bm.faces:
        k = min(3, max(0, f.material_index))
        f[lay] = k
        if k in (BEV, CHIP):
            bev.append(f)
    return P.add_bm(bm, m, mats(mat), glow, bev)


def block(P, w, d, h, at=(0, 0, 0), rot=(0, 0, 0), m=None, mat='tstone', chamfer_w=0.05, jitter=0.05, chips=2, chip=0.12,
          cracks=0, chip_faces=('front', 'top'), hide=('back', 'bottom'), taper=0.0):
    """a dressed stone block w x d x h centred at `at`: jittered, chamfered, chipped, maybe cracked. The
    phone keeps the chamfer only on big blocks and half the chips, never the cracks."""
    rng = P.rng
    bm = box_bm(w, d, h, jitter, rng, taper)
    for f in bm.faces:
        f.material_index = FLAT
    chamfer(P, bm, chamfer_w, 1, lod_keep=min(w, d, h) > 0.9)
    cuts = edge_chips(P, rng, w, d, h, chips if not P.lod else chips // 2, chip, chip_faces)
    if cracks and not P.lod:
        cuts += face_cracks(rng, w, d, h, cracks, 'front' if rng.random() < 0.7 else 'top')
    bm = carve(bm, cuts)
    if hide:
        lim = {'back': lambda c, n: not (n.y > 0.7 and c.y > d / 2 - 0.1), 'bottom': lambda c, n: not (n.z < -0.7 and c.z < -h / 2 + 0.1),
               'left': lambda c, n: not (n.x < -0.7 and c.x < -w / 2 + 0.1), 'right': lambda c, n: not (n.x > 0.7 and c.x > w / 2 - 0.1)}
        drop_faces(bm, lambda c, n: all(lim[k](c, n) for k in hide))
    return add_carved(P, bm, mat, m if m is not None else M(at, rot))


# --------------------------------------------------------------------------------------------- rock
def rock_hull(rng, size=(1.0, 1.0, 1.0), n=11, cuts=3, flat_base=True, top_flat=0.0):
    """a faceted rock body: the hull of n points on a squashed ellipsoid, then `cuts` cleavage planes that
    flatten a side each (projecting the points beyond them onto the plane, so each cut is one clean facet).
    The base sits at z = 0. Returns a list of points (hull them with hull())."""
    sx, sy, sz = size
    pts = []
    for i in range(n):
        a = 2 * math.pi * (i + rng.random() * 0.7) / n
        el = rng.uniform(-0.25, 1.1)
        r = rng.uniform(0.78, 1.0)
        c = math.cos(el)
        pts.append(Vector((math.cos(a) * c * r * sx / 2, math.sin(a) * c * r * sy / 2, (0.5 + 0.5 * math.sin(el)) * sz * rng.uniform(0.85, 1.0))))
    # the crown: a point or two high and off centre, so the top is a ridge, not a dome
    pts.append(Vector((rng.uniform(-0.2, 0.2) * sx, rng.uniform(-0.2, 0.2) * sy, sz)))
    for _ in range(cuts):
        a = rng.uniform(0, 2 * math.pi)
        tilt = rng.uniform(0.15, 0.9)
        nrm = Vector((math.cos(a) * math.sin(tilt), math.sin(a) * math.sin(tilt), math.cos(tilt))).normalized()
        cen = Vector((0, 0, sz * 0.45))
        reach = max(abs(p.dot(nrm) - cen.dot(nrm)) for p in pts)
        off = reach * rng.uniform(0.62, 0.82)
        pts = [p - nrm * ((p - cen).dot(nrm) - off) if (p - cen).dot(nrm) > off else p for p in pts]
    if top_flat:
        zt = sz * (1 - top_flat)
        pts = [Vector((p.x, p.y, min(p.z, zt))) for p in pts]
    if flat_base:
        pts = [Vector((p.x, p.y, max(p.z, 0.0))) for p in pts]
        # a ring on the ground so the foot is as wide as the body (no tucked-under ball)
        for i in range(6):
            a = 2 * math.pi * (i + 0.5) / 6
            pts.append(Vector((math.cos(a) * sx * 0.42, math.sin(a) * sy * 0.42, 0.0)))
    return pts


def slab_of(points_bm_fn, z0, z1, dip):
    """a copy of a body (from a fresh bmesh factory) between two dipping planes, its cut faces filled"""
    bm = points_bm_fn()
    nrm = Vector((math.sin(dip[0]), math.sin(dip[1]), 1)).normalized()
    for z, clear_outer in ((z1, True), (z0, False)):
        if z is None:
            continue
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=(0, 0, z), plane_no=nrm, clear_outer=clear_outer, clear_inner=not clear_outer)
        edges = [e for e in bm.edges if e.is_boundary]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def split_bm(bm, co, no, gap):
    """split a closed bmesh along a plane into two closed halves pulled `gap` apart (a joint)"""
    halves = []
    for keep_outer in (False, True):
        b = bm.copy()
        geom = b.verts[:] + b.edges[:] + b.faces[:]
        bmesh.ops.bisect_plane(b, geom=geom, dist=1e-5, plane_co=co, plane_no=no, clear_outer=not keep_outer, clear_inner=keep_outer)
        edges = [e for e in b.edges if e.is_boundary]
        if edges:
            bmesh.ops.holes_fill(b, edges=edges, sides=0)
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        shift = Vector(no).normalized() * (gap / 2) * (1 if keep_outer else -1)
        bmesh.ops.translate(b, vec=shift, verts=b.verts)
        if len(b.faces) >= 4:
            halves.append(b)
        else:
            b.free()
    bm.free()
    return halves


def bedded(P, pts, beds=(0.45,), dip=(0.06, 0.03), joints=1, mat='rockw', chamfer_w=0.04, m=None, chips=0, chip=0.08,
           cracks=0, gap=0.03, drift=0.04, moss=0.0):
    """a rock body (rock_hull points) cut into beds at the given height fractions (dipping), each bed split
    by `joints` vertical joints into blocks pulled a hair apart and set a little off true; every block
    chamfered (lit), chipped and maybe cracked. moss: share of up-facing faces on the top bed that are moss."""
    rng = P.rng
    zmax = max(p.z for p in pts)
    fresh = lambda: hull(pts)
    levels = [None] + [zmax * b for b in beds] + [None]
    for i in range(len(levels) - 1):
        bm = slab_of(fresh, levels[i], levels[i + 1], dip)
        if len(bm.faces) < 4:
            bm.free()
            continue
        parts = [bm]
        for _ in range(joints if not P.lod else min(joints, 1)):
            nxt = []
            for b in parts:
                b.verts.ensure_lookup_table()
                c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts))
                a = rng.uniform(0, math.pi)
                nxt += split_bm(b, c + Vector((rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), 0)) * zmax,
                                (math.cos(a), math.sin(a), rng.uniform(-0.15, 0.15)), gap)
            parts = nxt
        for b in parts:
            # each block set a little off true: shrunk toward its own centre, nudged, so the beds step
            b.verts.ensure_lookup_table()
            c = sum((v.co for v in b.verts), Vector()) / max(1, len(b.verts))
            k = rng.uniform(0.95, 1.0)
            sh = Vector((rng.uniform(-1, 1) * drift, rng.uniform(-1, 1) * drift, 0)) * zmax
            for v in b.verts:
                v.co = c + (v.co - c) * k + sh
            for f in b.faces:
                f.material_index = FLAT
            chamfer(P, b, chamfer_w * zmax, 1, lod_keep=zmax > 1.5)
            cuts = []
            if chips:
                bb = [max(v.co[a] for v in b.verts) - min(v.co[a] for v in b.verts) for a in range(3)]
                cen = [(max(v.co[a] for v in b.verts) + min(v.co[a] for v in b.verts)) / 2 for a in range(3)]
                for cbm, kind in edge_chips(P, rng, bb[0], bb[1], bb[2], chips if not P.lod else chips // 2, chip * zmax, ('front', 'top', 'left', 'right', 'back')):
                    bmesh.ops.translate(cbm, vec=cen, verts=cbm.verts)
                    cuts.append((cbm, kind))
            b = carve(b, cuts)
            lay = b.faces.layers.int.new('mat')
            bev = []
            top = i == len(levels) - 2
            names = mats(mat) + ['moss', 'moss_alt']
            for f in b.faces:
                k = min(3, max(0, f.material_index))
                if moss and top and f.normal.z > 0.75 and rng.random() < moss:
                    k = 4 + (rng.random() < 0.4)
                f[lay] = k
                if k in (BEV, CHIP):
                    bev.append(f)
            b = drop_faces(b, lambda c, n: not (n.z < -0.9 and c.z < 0.02))
            clean(b)
            P.add_bm(b, m, names, 0.0, [f for f in bev if f.is_valid])
    return P


# --------------------------------------------------------------------------------------------- crystal & spiral
def crystal(P, base, tip, r, sides=6, mat='crystal', glow=0.0, point=0.3):
    """a crystal prism from `base` to `tip`: `sides`-sided, its last `point` of length a pyramid; facets
    alternate tone so the faces read"""
    base, tip = Vector(base), Vector(tip)
    L = (tip - base).length
    bm = bmesh.new()
    rings = []
    for z, rr in ((-0.1 * L, r * 0.92), ((1 - point) * L, r)):
        rings.append([bm.verts.new((rr * math.cos(2 * math.pi * k / sides), rr * math.sin(2 * math.pi * k / sides), z)) for k in range(sides)])
    apex = bm.verts.new((r * 0.08, 0, L))
    lay = bm.faces.layers.int.new('mat')
    for k in range(sides):
        l = (k + 1) % sides
        f = bm.faces.new((rings[0][k], rings[0][l], rings[1][l], rings[1][k]))
        f[lay] = k % 2
        f = bm.faces.new((rings[1][k], rings[1][l], apex))
        f[lay] = 2
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from .kit import along
    bev = [f for f in bm.faces if f[lay] == 2]
    return P.add_bm(bm, along(base, tip), [mat, mat + '_alt', mat + '_tip'], glow, bev)


def helix_band(P, r, z0, z1, turns, w, t, mat='gold', phase=0.0, n_per_turn=None, m=None):
    """a flat ribbon wound round the Z axis at radius r from z0 to z1: w wide (up the shaft), t proud"""
    n_per_turn = n_per_turn or (10 if P.lod else 20)
    n = max(4, int(n_per_turn * turns))
    pts, nrm = [], []
    for i in range(n + 1):
        u = i / n
        a = phase + 2 * math.pi * turns * u
        pts.append(Vector((r * math.cos(a), r * math.sin(a), z0 + (z1 - z0) * u)))
        nrm.append(Vector((math.cos(a), math.sin(a), 0)))
    if m is not None:
        R = m.to_3x3()
        pts = [m @ p for p in pts]
        nrm = [R @ v for v in nrm]
    return P.timber(pts, w, t, lambda i: nrm[i], mat=mat, chamfer=min(w, t) * 0.3)


# --------------------------------------------------------------------------------------------- polar masonry
bake.TILES.setdefault('deepstone', 16)
bake.TILES.setdefault('cliff', 7)


def polar(r, a, z=0.0):
    """a point r from the piece's axis at angle a from its front (-Y, the game's +Z), turning toward +X"""
    return Vector((r * math.sin(a), -r * math.cos(a), z))


def prism_bm(corners):
    """a closed six-faced solid from 8 corners: [bottom 4 (front-left, front-right, back-right, back-left), top 4]"""
    bm = bmesh.new()
    v = [bm.verts.new(c) for c in corners]
    for idx in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in idx])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def inset_flats(bm, th, min_area=1.2):
    """inset every big flat face by th: a ring of vertices inside its border, so the baked occlusion and the
    grime can fall off from the joints toward the middle of the stone"""
    fs = [f for f in bm.faces if f.material_index == FLAT and f.calc_area() > min_area]
    if fs:
        bmesh.ops.inset_individual(bm, faces=fs, thickness=th, depth=0.0, use_even_offset=True)
    return bm


def sector_block(P, r0, r1, a0, a1, z0, z1, mat='tier', chamfer_w=0.06, jitter=0.04, chips=0, chip=0.14, cracks=0,
                 hide=('back', 'bottom'), inset=0.0, lean=0.0, lod_keep=True, crack_depth=0.14):
    """a fitted block of a round wall: between radii r0 (its face, toward the axis) and r1, angles a0..a1,
    heights z0..z1. Chamfered (lit), its face-and-top edges chipped, its face cracked; `lean` tips the top of
    the face back (a battered wall). Faces nobody sees are dropped."""
    rng = P.rng
    j = lambda: (rng.random() - 0.5) * jitter
    c = []
    for z, top in ((z0, False), (z1, True)):
        rf = r0 + (lean if top else 0.0)
        for r, a in ((rf, a0), (rf, a1), (r1, a1), (r1, a0)):
            p = polar(r + (j() if r is rf else 0.0), a, z + (j() * 0.6 if top else 0.0))
            c.append(p)
    bm = prism_bm(c)
    for f in bm.faces:
        f.material_index = FLAT
    w = (a1 - a0) * r0
    small = min(w, r1 - r0, z1 - z0)
    chamfer(P, bm, min(chamfer_w, small * 0.25), 1, lod_keep=lod_keep)
    if inset and not P.lod:
        inset_flats(bm, min(inset, small * 0.2))
    am = (a0 + a1) / 2
    cuts = []
    nchips = chips if not P.lod else 0
    for _ in range(nchips):
        t = rng.random()
        k = rng.random()
        if k < 0.6:      # the top edge of the face
            at = polar(r0 + lean, a0 + (a1 - a0) * t, z1)
            st = (1.5, 1.0, 0.8)
        elif k < 0.85:   # an upright edge of the face
            at = polar(r0 + lean * t, a0 if rng.random() < 0.5 else a1, z0 + (z1 - z0) * (0.3 + 0.7 * t))
            st = (0.9, 1.0, 1.6)
        else:            # a corner of the top
            at = polar(r0 + lean, a0 if rng.random() < 0.5 else a1, z1)
            st = (1.3, 1.3, 1.1)
        cb = chunk(rng, chip * (0.6 + 0.9 * rng.random()), (0, 0, 0), st)
        bmesh.ops.rotate(cb, cent=(0, 0, 0), matrix=Matrix.Rotation(am, 3, 'Z'), verts=cb.verts)
        bmesh.ops.translate(cb, vec=at, verts=cb.verts)
        cuts.append((cb, CHIP))
    if cracks and not P.lod:
        nrm = -polar(1.0, am)
        for _ in range(cracks):
            a = a0 + (a1 - a0) * rng.uniform(0.2, 0.8)
            z = z1
            pts = [polar(r0 + lean, a, z)]
            for _k in range(rng.randint(2, 3)):
                a += rng.uniform(-0.3, 0.3) * (z1 - z0) / r0
                z -= rng.uniform(0.22, 0.4) * (z1 - z0)
                pts.append(polar(r0 + lean * (z - z0) / (z1 - z0), a, max(z, z0 + 0.05)))
            for p, q in zip(pts, pts[1:]):
                cuts.append((wedge(p, q, crack_depth, 0.05 * (0.7 + 0.6 * rng.random()), nrm), CRACK))
    bm = carve(bm, cuts)

    def keep(cen, n):
        rad = math.hypot(cen.x, cen.y)
        u = Vector((cen.x, cen.y, 0)) / max(rad, 1e-6)
        if 'back' in hide and n.dot(u) > 0.6 and rad > r1 - 0.12:
            return False
        if 'bottom' in hide and n.z < -0.6 and cen.z < z0 + 0.12:
            return False
        if 'top' in hide and n.z > 0.6 and cen.z > z1 - 0.12:
            return False
        if 'sides' in hide:
            t = Vector((-u.y, u.x, 0))
            ang = math.atan2(cen.x, -cen.y)
            if abs(n.dot(t)) > 0.6 and (abs(ang - a0) * rad < 0.12 or abs(ang - a1) * rad < 0.12):
                return False
        return True
    drop_faces(bm, keep)
    return add_carved(P, bm, mat)


def moss_pad(P, at, r, mat='moss', normal=(0, 0, 1), thick=0.035):
    """a low irregular pad of moss lying on a face at `at`"""
    rng = P.rng
    n = 7 if not P.lod else 5
    pts = []
    for i in range(n):
        a = 2 * math.pi * (i + rng.random() * 0.6) / n
        k = r * rng.uniform(0.55, 1.0)
        pts.append(Vector((math.cos(a) * k, math.sin(a) * k, 0.0)))
        pts.append(Vector((math.cos(a) * k * 0.6, math.sin(a) * k * 0.6, thick * rng.uniform(0.7, 1.2))))
    bm = hull(pts)
    drop_faces(bm, lambda c, nn: nn.z > -0.5)
    from .kit import along
    m = along(Vector(at), Vector(at) + Vector(normal))
    return P.add_bm(bm, m, mat if rng.random() < 0.6 else mat + '_alt')


def rubble(P, at, r, mat='tier', n=8, chamfer_w=0.03, stretch=(1.3, 1.0, 0.7)):
    """a broken stone lying at `at` (its lowest point about on the ground)"""
    rng = P.rng
    bm = chunk(rng, r, (0, 0, 0), stretch, n=n)
    bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rng.uniform(0, 6.283), 3, 'Z'), verts=bm.verts)
    zmin = min(v.co.z for v in bm.verts)
    bmesh.ops.translate(bm, vec=Vector(at) - Vector((0, 0, zmin + r * 0.12)), verts=bm.verts)
    for f in bm.faces:
        f.material_index = FLAT
    chamfer(P, bm, chamfer_w)
    return add_carved(P, bm, mat)


# --------------------------------------------------------------------------------------------- sculpted forms
def meta_mesh(balls, res=0.25, threshold=0.6):
    """the union of soft ellipsoids as a closed bmesh: balls are (centre, radii, rotation euler or None, sign)
    with sign -1 carving (an eye socket). Blender's metaballs; the surface is smooth and organic."""
    mb = bpy.data.metaballs.new('k2_meta')
    mb.resolution = res
    mb.render_resolution = res
    mb.threshold = threshold
    for cen, rad, rot, sign in balls:
        e = mb.elements.new(type='ELLIPSOID')
        e.co = cen
        rad = [x * 0.873 for x in rad]      # (a lone ball's surface stands 1.145 radii out at this threshold)
        m = max(rad)
        e.radius = m * 2.0
        e.size_x, e.size_y, e.size_z = rad[0] / m, rad[1] / m, rad[2] / m
        if rot:
            from mathutils import Euler
            e.rotation = Euler(rot, 'XYZ').to_quaternion()
        e.use_negative = sign < 0
        e.stiffness = 2.0
    o = bpy.data.objects.new('k2_meta', mb)
    bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bpy.data.objects.remove(o)
    bpy.data.metaballs.remove(mb)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=res * 0.05)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def decimate_bm(bm, ratio=None, planar=None):
    """decimate a bmesh through a mesh object (collapse to `ratio`, then merge facets flatter than `planar` degrees)"""
    me = bpy.data.meshes.new('k2_dec')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('k2_dec', me)
    bpy.context.scene.collection.objects.link(o)
    if ratio is not None and ratio < 1:
        bake.apply_mod(o, 'DECIMATE', decimate_type='COLLAPSE', ratio=ratio)
    if planar:
        bake.apply_mod(o, 'DECIMATE', decimate_type='DISSOLVE', angle_limit=math.radians(planar))
    out = bmesh.new()
    out.from_mesh(o.data)
    me2 = o.data
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(me2)
    return out


def taper_tube(P, pts, radii, n=8, mat='bone', ridge=0.0, closed=True, flat=1.0, m=None, mat_fn=None):
    """a bent, tapering horn or bone through points (Catmull-Rom smoothed) with a radius per point; `flat`
    squashes the section; `ridge` raises every other side (a keeled, faceted horn)"""
    from .kit import catmull
    Ps = [Vector(p) for p in pts]
    sub = 3 if not P.lod else 2
    S = catmull(Ps, sub)
    R = []
    for i in range(len(Ps) - 1):
        for k in range(sub):
            R.append(radii[i] + (radii[i + 1] - radii[i]) * k / sub)
    R.append(radii[-1])
    bm = bmesh.new()
    rings = []
    prev = None
    for i, p in enumerate(S):
        t = (S[min(i + 1, len(S) - 1)] - S[max(i - 1, 0)]).normalized()
        if prev is None:
            prev = t.orthogonal().normalized()
        nrm = (prev - t * prev.dot(t)).normalized()
        prev = nrm
        bn = t.cross(nrm)
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            rr = R[i] * (1 + (ridge if k % 2 == 0 else 0.0))
            ring.append(bm.verts.new(p + nrm * math.cos(a) * rr + bn * math.sin(a) * rr * flat))
        rings.append(ring)
    lay = bm.faces.layers.int.new('mat')
    for i, (A, B) in enumerate(zip(rings, rings[1:])):
        for k in range(n):
            l = (k + 1) % n
            f = bm.faces.new((A[k], A[l], B[l], B[k]))
            f[lay] = mat_fn(i / max(1, len(rings) - 2), k) if mat_fn else 0
    if closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    names = [mat, mat + '_alt', mat + '_dark', mat + '_chip']
    return P.add_bm(bm, m, names)
