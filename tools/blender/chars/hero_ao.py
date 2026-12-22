"""hero_ao.py: bakes ambient occlusion into a character's atlas (run by hero_build.py: blender -b --factory-startup -P hero_ao.py -- in.npz out.npy).

Only parts marked `own` receive the bake (mirror twins share a chart); everything casts.
"""
import sys

import bpy
import numpy as np

src, dst = sys.argv[sys.argv.index('--') + 1:][:2]; d = np.load(src); size = int(d['size'])
bpy.ops.wm.read_factory_settings(use_empty=True)
z_up = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)


def obj(name, faces):
    m = bpy.data.meshes.new(name); m.from_pydata(z_up(d['pos']).tolist(), [], faces.tolist()); m.update(); uv = m.uv_layers.new(name='uv'); q = d['uv'][faces.reshape(-1)]; q = np.stack([q[:, 0], 1 - q[:, 1]], 1)
    uv.data.foreach_set('uv', q.reshape(-1)); m.shade_smooth(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o


own = obj('own', d['idx'][d['own']])
if (~d['own']).any(): obj('rest', d['idx'][~d['own']])
bpy.ops.mesh.primitive_plane_add(size=6)
img = bpy.data.images.new('ao', size, size, float_buffer=True, is_data=True); mat = bpy.data.materials.new('m'); mat.use_nodes = True; n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mat.node_tree.nodes.active = n; own.data.materials.append(mat)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 64; s.render.threads_mode = 'FIXED'; s.render.threads = 6
w = bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = 0.16
bpy.ops.object.select_all(action='DESELECT'); own.select_set(True); bpy.context.view_layer.objects.active = own
bpy.ops.object.bake(type='AO', margin=8, use_clear=True)
a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, 0]; np.save(dst, a); print('ao', a.min(), a.mean(), a.max())
