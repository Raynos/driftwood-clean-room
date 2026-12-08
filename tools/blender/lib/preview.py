"""
preview.py: a contact sheet of a set's pieces as the game will colour them (base x occlusion, light bevels,
glow), rendered with Workbench from a three-quarter view. For looking at, not shipped.
"""
import math

import bpy
import numpy as np
from mathutils import Vector


def final_colour(a):
    """the same sum src/render/kit/pieces.ts makes (kept roughly in step by hand)"""
    c = a['COLOR_0'].astype(np.float64)
    ao, bev, glow = a['_BAKE'][:, 0:1], a['_BAKE'][:, 1:2], a['_BAKE'][:, 2:3]
    c = c * (0.38 + 0.62 * ao) * np.array([0.92, 0.95, 1.0]) ** (1 - ao)
    c = c * (1 + 0.28 * bev) + 0.02 * bev
    c = np.where(glow > 0, a['COLOR_0'].astype(np.float64) * (1 + glow * 1.55), c)
    return np.clip(c, 0, 1)


def render(rows, path, cols=None):
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    n = len(rows)
    cols = cols or max(1, math.ceil(math.sqrt(n * 1.6)))
    sizes = [max(a['size'][0], a['size'][2], a['size'][1] * 0.7) for _, a in rows]
    cell = max(2.0, float(np.percentile(sizes, 75)) * 1.15)
    order = sorted(range(n), key=lambda i: -sizes[i])
    rows = [rows[i] for i in order]
    sizes = [sizes[i] for i in order]
    for i, (name, a) in enumerate(rows):
        P = a['POSITION'].astype(np.float64)
        B = np.stack([P[:, 0], -P[:, 2], P[:, 1]], axis=1)
        k = min(1.0, cell * 0.9 / max(sizes[i], 1e-3))
        B = B * k
        tri = a['indices'].reshape(-1, 3)
        me = bpy.data.meshes.new(name)
        me.from_pydata(B.tolist(), [], tri.tolist())
        col = final_colour(a)
        ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        rgba = np.ones((len(col), 4))
        rgba[:, :3] = col
        ca.data.foreach_set('color', rgba.ravel().astype(np.float32))
        me.color_attributes.active_color = ca
        # (custom normals from the arrays crash Blender 5.2 on welded soups: the preview shades by angle)
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(52))
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        r, c = divmod(i, cols)
        o.location = (c * cell, r * cell, 0)
    rowsN = math.ceil(n / cols)
    cx, cy = (cols - 1) * cell / 2, (rowsN - 1) * cell / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(cols, rowsN * 1.6) * cell * 1.08
    d = Vector((0.0, -1.0, 0.0))
    d.rotate(__import__('mathutils').Euler((0, 0, math.radians(-30))))
    pos = Vector((cx, cy, 0)) - d * 60 + Vector((0, 0, 45))
    cam.location = pos
    cam.rotation_euler = (Vector((cx, cy, 0.5)) - pos).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'VERTEX'
    sh.show_shadows = True
    sh.show_cavity = False
    sc.display.shadow_shift = 0.1
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1150
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
