"""
bake.py: a kit piece (lib/kit.py) -> triangles with corner normals, a base colour and a bake per corner.

    triangulate -> normals (bevels shade round, flats stay flat) -> Cycles occlusion into a corner colour
    attribute (with the ground under it when it stands) -> colour (palette, per-board tone drift, end
    grain, grime toward the ground) -> welded arrays in game axes (x, z up -> y, -y front -> +z)

Per vertex the game gets COLOR_0 (the base colour, linear) and _BAKE (occlusion 0..1, the bevel flag
that src/render/kit paints as a light edge, glow, and the painted tile the material wears: (TILE + 1 + 32 if the game tints it) / 64). The look is tuned in the game, not here.
"""
import math
import random

import bpy
import numpy as np

from .kit import PAL, build_object


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.use_denoising = False
    sc.cycles.seed = 7
    sc.render.threads_mode = 'AUTO'
    sc.render.bake.target = 'VERTEX_COLORS'
    sc.render.bake.use_clear = True
    return sc


def lin(hexc):
    c = [((hexc >> 16) & 255) / 255, ((hexc >> 8) & 255) / 255, (hexc & 255) / 255]
    return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c])


def colour_of(name):
    """palette colour of a material name; '_alt' is a sibling board's tone, '_b' a rope strand, '_dark' a deeper tone"""
    if name in PAL:
        return lin(PAL[name])
    for suf, k in (('_alt', np.array([0.9, 0.86, 0.82])), ('_b', np.array([0.78, 0.74, 0.7])), ('_dark', np.array([0.72, 0.66, 0.6]))):
        if name.endswith(suf):
            return colour_of(name[: -len(suf)]) * k
    raise KeyError(f'no palette colour for material "{name}"')


# the painted tile a material wears in the game (src/render/tiles.ts TILE, + 1; 0 = none)
TILES = {'planks': 8, 'thatch': 9, 'shingles': 10, 'paving': 11, 'rock': 6, 'bark': 13, 'sailcloth': 14, 'rope': 15, 'mushcap': 12}
TILE_OF = [
    ('roof', 'shingles'), ('paint', 'planks'), ('stripe', 'sailcloth'), ('paving', 'paving'),
    ('thatch', 'thatch'), ('rope', 'rope'), ('bark', 'bark'), ('stone', 'rock'),
    ('wood', 'planks'), ('door', 'planks'), ('drift', 'planks'),
    ('canvas', 'sailcloth'), ('sack', 'sailcloth'),
    ('mcap', 'mushcap'), ('timber', 'planks'), ('hull', 'planks'), ('sail', 'sailcloth'),
]


# materials the game tints per placement (KitPlace.tint): a house's roof and shutters, a stall's stripes.
# They are baked near white; the game multiplies them by the colour the site code gives.
TINTED = ('roof', 'paint', 'stripe', 'mcap', 'rtile')  # (rtile: a pan-tile roof, its form in geometry, no painted tile)


def tile_of(name):
    """the tile id, plus 32 when the material is tinted in the game"""
    tint = 32 if name.startswith(TINTED) else 0
    for pre, t in TILE_OF:
        if name.startswith(pre):
            return TILES[t] + tint
    return tint


def only(obj):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_mod(obj, kind, **kw):
    only(obj)
    m = obj.modifiers.new(kind.lower(), kind)
    for k, v in kw.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier=m.name)


def normals(obj, angle=52.0):
    me = obj.data
    only(obj)
    bpy.ops.object.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    apply_mod(obj, 'WEIGHTED_NORMAL', mode='FACE_AREA', weight=60, keep_sharp=True)


def _ao_material(dist, samples):
    mat = bpy.data.materials.new('k_ao')
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = samples
    ao.inputs['Distance'].default_value = dist
    nt.links.new(ao.outputs['AO'], em.inputs['Color'])
    nt.links.new(em.outputs[0], out.inputs[0])
    return mat


def occlusion(obj, dist, floor=True, samples=16, spp=48):
    """Cycles ambient occlusion into a corner colour attribute: 0 buried, 1 open"""
    sc = bpy.context.scene
    me = obj.data
    ca = me.color_attributes.new('k_ao', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = ca
    mat = _ao_material(dist, samples)
    me.materials.clear()
    me.materials.append(mat)
    ground = None
    if floor:
        gm = bpy.data.meshes.new('k_floor')
        s = 40.0
        gm.from_pydata([(-s, -s, -0.002), (s, -s, -0.002), (s, s, -0.002), (-s, s, -0.002)], [], [(0, 1, 2, 3)])
        ground = bpy.data.objects.new('k_floor', gm)
        sc.collection.objects.link(ground)
        gm.materials.append(mat)
    sc.cycles.samples = spp
    only(obj)
    bpy.ops.object.bake(type='EMIT')
    raw = np.empty(len(ca.data) * 4, dtype=np.float32)
    ca.data.foreach_get('color', raw)
    if ground is not None:
        bpy.data.objects.remove(ground)
    me.materials.clear()
    return raw.reshape(-1, 4)[:, 0].astype(np.float64)


# ---------------------------------------------------------------- the baked atlas (hero pieces)
# A piece with P.atlas = True is also unwrapped and baked into a square image: R occlusion at the piece's
# ao_dist, G the inside occlusion of a thin shell (1 - G lights the convex edges), B a broad occlusion
# (three times ao_dist). The game samples it per pixel (src/render/kit/atlas.ts), so a broad wall carries its
# shading across it instead of only at its corners. Size: ATLAS_SIZE by level.
ATLAS_SIZE = {0: 512, 1: 256}


def unwrap(obj, margin=0.004, angle=66.0):
    """smart-project the piece into one square, islands packed with a small margin"""
    only(obj)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(obj.data.loops) * 2, dtype=np.float32)
    obj.data.uv_layers.active.data.foreach_get('uv', uv)
    return uv.reshape(-1, 2).astype(np.float64)


def atlas_bake(obj, size, ao_dist, floor=True, edge_dist=0.035, spp=64, margin=4):
    """bake (occlusion, thin-shell occlusion, broad occlusion) into a size x size float image; rows bottom first"""
    sc = bpy.context.scene
    mat = bpy.data.materials.new('k_atlas')
    mat.use_nodes = True
    nt = mat.node_tree
    N = nt.nodes
    for n in list(N):
        N.remove(n)
    out = N.new('ShaderNodeOutputMaterial')
    em = N.new('ShaderNodeEmission')
    nt.links.new(em.outputs[0], out.inputs[0])

    def ao_node(dist, inside=False):
        a = N.new('ShaderNodeAmbientOcclusion')
        a.samples = 16
        a.inside = inside
        a.only_local = inside
        a.inputs['Distance'].default_value = dist
        return a
    comb = N.new('ShaderNodeCombineXYZ')
    nt.links.new(ao_node(ao_dist).outputs['AO'], comb.inputs[0])
    nt.links.new(ao_node(edge_dist, True).outputs['AO'], comb.inputs[1])
    nt.links.new(ao_node(ao_dist * 3).outputs['AO'], comb.inputs[2])
    nt.links.new(comb.outputs[0], em.inputs[0])
    img = bpy.data.images.new('k_atlas', size, size, alpha=False, float_buffer=True, is_data=True)
    tex = N.new('ShaderNodeTexImage')
    tex.image = img
    N.active = tex
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    ground = None
    if floor:
        gm = bpy.data.meshes.new('k_floor')
        s = 40.0
        gm.from_pydata([(-s, -s, -0.002), (s, -s, -0.002), (s, s, -0.002), (-s, s, -0.002)], [], [(0, 1, 2, 3)])
        ground = bpy.data.objects.new('k_floor', gm)
        sc.collection.objects.link(ground)
    sc.render.bake.target = 'IMAGE_TEXTURES'
    sc.render.bake.use_clear = True
    sc.render.bake.margin_type = 'EXTEND'
    sc.render.bake.margin = margin
    sc.cycles.samples = spp
    only(obj)
    bpy.ops.object.bake(type='EMIT')
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    if ground is not None:
        bpy.data.objects.remove(ground)
    bpy.data.images.remove(img)
    obj.data.materials.clear()
    sc.render.bake.target = 'VERTEX_COLORS'
    return px.reshape(size, size, 4)[:, :, :3].copy()


def save_atlas(cells, path):
    """stack square cells (rows bottom first) into one image, cell 0 at the bottom, and save it (.webp/.png)"""
    S = cells[0].shape[0]
    stack = np.concatenate(cells, axis=0)
    img = bpy.data.images.new('k_atlas_out', S, S * len(cells), alpha=True, float_buffer=False, is_data=True)
    rgba = np.ones((S * len(cells), S, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(stack, 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = 'WEBP' if path.endswith('.webp') else 'PNG'
    sc = bpy.context.scene
    sc.render.image_settings.quality = 92
    img.save()
    bpy.data.images.remove(img)


def piece_arrays(P, jit=0.06):
    """build, triangulate, normal, bake and colour one piece; returns welded arrays in game axes"""
    obj = build_object(P)
    apply_mod(obj, 'TRIANGULATE', quad_method='SHORTEST_DIAGONAL', ngon_method='BEAUTY')
    normals(obj)
    ao = occlusion(obj, P.ao_dist, P.floor)
    atlas = getattr(P, 'atlas', False)
    if atlas:
        uv = unwrap(obj)
        px = atlas_bake(obj, ATLAS_SIZE[1 if P.lod else 0], P.ao_dist, P.floor)
    me = obj.data
    nl = len(me.loops)
    nf = len(me.polygons)
    lv = np.empty(nl, dtype=np.int64)
    me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    cn = np.empty(nl * 3)
    me.corner_normals.foreach_get('vector', cn)
    cn = cn.reshape(-1, 3)
    lp = np.empty(nf, dtype=np.int64)
    me.polygons.foreach_get('loop_start', lp)
    tot = np.empty(nf, dtype=np.int64)
    me.polygons.foreach_get('loop_total', tot)
    if (tot != 3).any():
        raise RuntimeError(f'{P.name}: not all triangles after triangulate')

    def fa(name, typ=np.int64):
        a = np.empty(nf, dtype=np.float64 if typ is float else np.int64)
        me.attributes[name].data.foreach_get('value', a)
        return a
    fmat, fisl, fbev, fend, fglow = fa('k_mat'), fa('k_isl'), fa('k_bev'), fa('k_end'), fa('k_glow', float)

    rnd = random.Random(sum(map(ord, P.name)))
    tone = {}
    pal = [colour_of(n) for n in P.mats]
    tiles = [tile_of(n) for n in P.mats]
    zmin = co[:, 2].min()
    corners = []
    for f in range(nf):
        t = tone.get(fisl[f])
        if t is None:
            k = 1 + (rnd.random() - 0.5) * 2 * jit
            w = (rnd.random() - 0.5) * jit
            t = np.array([k * (1 + w), k, k * (1 - w)])
            tone[fisl[f]] = t
        base = pal[fmat[f]] * (t if fglow[f] == 0 else 1)
        if fend[f]:
            base = base * np.array([0.8, 0.72, 0.64])
        for c in range(3):
            li = lp[f] + c
            p = co[lv[li]]
            col = base.copy()
            if P.grime and fglow[f] == 0:
                h = p[2] - zmin
                g = max(0.0, 1 - h / P.grime[0]) ** 1.5 * P.grime[1]
                col = col * (1 - g * np.array([0.9, 1.0, 1.1]))
            # (u, v, 1) where the atlas shades the corner; a glowing face keeps its own light
            at = (float(uv[li][0]), float(uv[li][1]), 1.0 if fglow[f] == 0 else 0.0) if atlas else None
            corners.append((p, cn[li], np.clip(col, 0, 1), (ao[li], float(fbev[f]), float(fglow[f]), tiles[fmat[f]] / 64.0), at))
    paint = getattr(P, 'paint', None)
    if paint:
        # a piece may colour itself by place: fn(points, normals, colours, material names) -> colours, game axes, one row
        # a corner (lane homes: moss and tide marks on a sculpted form, which has no boards to tell apart)
        gp = np.array([(c[0][0], c[0][2], -c[0][1]) for c in corners])
        gn = np.array([(c[1][0], c[1][2], -c[1][1]) for c in corners])
        names = np.array([P.mats[fmat[f]] for f in range(nf) for _ in range(3)])
        cc = np.clip(paint(gp, gn, np.array([c[2] for c in corners]), names), 0, 1)
        corners = [(c[0], c[1], cc[i] if c[3][2] == 0 else c[2], c[3], c[4]) for i, c in enumerate(corners)]
    bpy.data.objects.remove(obj)
    # weld corners that agree (quantised), so the GLB is indexed
    key_of = {}
    pos, nor, col, bake, idx, kit = [], [], [], [], [], []
    for p, n, c, b, at in corners:
        g = (p[0], p[2], -p[1])
        gn = (n[0], n[2], -n[1])
        k = (round(g[0] * 2000), round(g[1] * 2000), round(g[2] * 2000), round(gn[0] * 100), round(gn[1] * 100), round(gn[2] * 100),
             round(c[0] * 255), round(c[1] * 255), round(c[2] * 255), round(b[0] * 64), int(b[1]), round(b[2] * 16), round(b[3] * 64))
        if at is not None:
            k = k + (round(at[0] * 8192), round(at[1] * 8192), int(at[2]))
        i = key_of.get(k)
        if i is None:
            i = len(pos)
            key_of[k] = i
            pos.append(g); nor.append(gn); col.append(c); bake.append(b)
            if at is not None:
                kit.append(at)
        idx.append(i)
    P_ = np.array(pos, dtype=np.float32)
    extra = {'_ATLAS': np.array(kit, dtype=np.float32), 'atlas_px': px} if atlas else {}
    return {**extra,
        'POSITION': P_, 'NORMAL': np.array(nor, dtype=np.float32), 'COLOR_0': np.array(col, dtype=np.float32),
        '_BAKE': np.array(bake, dtype=np.float32), 'indices': np.array(idx, dtype=np.uint32),
        'tris': len(idx) // 3, 'size': [round(float(x), 3) for x in (P_.max(axis=0) - P_.min(axis=0))],
    }
