"""cook.py: run by kit.py inside Blender (blender -b --factory-startup -P cook.py -- in.npz out.npz).
mode 'cut': each sculpted part is cut down to its count of triangles (even left and right), then all are unwrapped into one square.
mode 'ao': bakes ambient occlusion into the whole atlas."""
import math
import sys

import bpy
import numpy as np

src, dst = sys.argv[sys.argv.index('--') + 1:][:2]; d = np.load(src, allow_pickle=False); mode = str(d['mode'])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
z_up = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
y_up = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)


def obj(name, P, F):
    m = bpy.data.meshes.new(name); m.from_pydata(z_up(P).tolist(), [], F.tolist()); m.update(); o = bpy.data.objects.new(name, m); sc.collection.objects.link(o); return o


def only(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


if mode == 'cut':
    obs = []
    for i in range(int(d['n'])):
        P, F, want, sym, tex = d[f'P{i}'], d[f'F{i}'], int(d[f'want{i}']), bool(d[f'sym{i}']), float(d[f'tex{i}']); o = obj(f'p{i}', P, F); only(o); tris = len(F) * (F.shape[1] - 2)
        if want < tris:
            q = o.modifiers.new('d', 'DECIMATE'); q.decimate_type = 'COLLAPSE'; q.ratio = want / tris; q.use_collapse_triangulate = True; q.use_symmetry = sym; q.symmetry_axis = 'X'; bpy.ops.object.modifier_apply(modifier='d')
        else:
            q = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t')
        a = o.data.attributes.new('part', 'INT', 'FACE'); a.data.foreach_set('value', np.full(len(o.data.polygons), i, np.int32)); obs.append((o, tex))
    bpy.ops.object.select_all(action='DESELECT')
    for o, _ in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0][0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; m = o.data
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    part = np.empty(len(m.polygons), np.int32); m.attributes['part'].data.foreach_get('value', part); uv = np.empty(len(m.loops) * 2); L = m.uv_layers.active.data; L.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    uv *= np.array([t for _, t in obs])[np.repeat(part, 3)][:, None]; L.foreach_set('uv', uv.reshape(-1))
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=0.0035); bpy.ops.object.mode_set(mode='OBJECT')
    P = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', P); F = np.empty(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', F); m.uv_layers.active.data.foreach_get('uv', uv_ := np.empty(len(m.loops) * 2)); m.attributes['part'].data.foreach_get('value', part)
    np.savez(dst, P=y_up(P.reshape(-1, 3)), F=F.reshape(-1, 3), uv=uv_.reshape(-1, 3, 2), part=part)
else:
    size = int(d['size']); o = obj('own', d['pos'], d['idx']); m = o.data; uv = m.uv_layers.new(name='uv'); q = d['uv'][d['idx'].reshape(-1)]; uv.data.foreach_set('uv', np.stack([q[:, 0], 1 - q[:, 1]], 1).reshape(-1)); m.shade_smooth()
    img = bpy.data.images.new('ao', size, size, float_buffer=True, is_data=True); mat = bpy.data.materials.new('m'); mat.use_nodes = True; n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mat.node_tree.nodes.active = n; m.materials.append(mat)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = float(d['reach']); only(o)
    bpy.ops.object.bake(type='AO', margin=6, use_clear=True); a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); np.savez(dst, ao=a.reshape(size, size, 4)[::-1, :, 0])
