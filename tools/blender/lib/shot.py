"""
shot.py (lane K2): look at built kit pieces one by one, as the game will colour them. Reads a GLB that
lib/glb.py wrote (before meshopt), and renders each named piece alone from a three-quarter view (or `--az`),
fitted to its bounds, to <out>/<piece>.png. For looking at, not shipped.

    blender -b --factory-startup -noaudio -P tools/blender/lib/shot.py -- <set.glb> <out dir> [--only=a,b] [--az=35] [--el=22] [--res=900] [--bg=0.05,0.09,0.2]
"""
import json
import math
import os
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector


def read_glb(path):
    buf = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', buf, 12)[0]
    doc = json.loads(buf[20:20 + jlen])
    bin0 = 20 + jlen + 8
    out = {}

    def acc(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
        arr = np.frombuffer(buf, dtype=dt, count=a['count'] * width, offset=bin0 + v.get('byteOffset', 0))
        return arr.reshape(-1, width) if width > 1 else arr

    for node in doc['nodes']:
        prim = doc['meshes'][node['mesh']]['primitives'][0]
        at = prim['attributes']
        out[node['name']] = {'P': acc(at['POSITION']).astype(np.float64), 'C': acc(at['COLOR_0']).astype(np.float64),
                             'B': acc(at['_BAKE']).astype(np.float64), 'I': acc(prim['indices']).astype(np.int64)}
    return out


def final_colour(a):
    """the sum src/render/kit/pieces.ts finish() makes"""
    c = a['C']
    ao, bev, glow = a['B'][:, 0:1], a['B'][:, 1:2], a['B'][:, 2:3]
    k = 0.42 + 0.58 * ao
    c = c * k * (1 - (1 - ao) * (1 - np.array([0.86, 0.9, 1.0])))
    c = c * (1 + 0.26 * bev) + 0.015 * bev
    c = np.where(glow > 0.001, np.clip(0.7 + c * 0.6, 0, 1), c)
    return np.clip(c, 0, 1)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    src, out = argv[0], argv[1]
    opts = {a[2:].split('=', 1)[0]: a.split('=', 1)[1] for a in argv[2:] if a.startswith('--') and '=' in a}
    only = set(opts['only'].split(',')) if opts.get('only') else None
    az, el, res = float(opts.get('az', 35)), float(opts.get('el', 22)), int(opts.get('res', 900))
    bg = [float(x) for x in opts.get('bg', '0.035,0.06,0.16').split(',')]
    os.makedirs(out, exist_ok=True)
    pieces = read_glb(src)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'VERTEX'
    sh.show_shadows = True
    sh.show_cavity = False
    sh.show_object_outline = False
    sc.display.shadow_shift = 0.1
    sc.display.render_aa = '8'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.color = bg
    sc.world = w
    sc.render.image_settings.file_format = 'PNG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.lens = 60
    cam.data.sensor_fit = 'AUTO'
    cam.data.clip_end = 2000
    for name, a in pieces.items():
        if only and name not in only:
            continue
        P = a['P']
        B = np.stack([P[:, 0], -P[:, 2], P[:, 1]], axis=1)
        me = bpy.data.meshes.new(name)
        me.from_pydata(B.tolist(), [], a['I'].reshape(-1, 3).tolist())
        col = final_colour(a)
        ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT')
        rgba = np.ones((len(col), 4))
        rgba[:, :3] = col
        ca.data.foreach_set('color', rgba.ravel().astype(np.float32))
        me.color_attributes.active_color = ca
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(52))
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        lo, hi = B.min(axis=0), B.max(axis=0)
        cen = Vector((lo + hi) / 2)
        size = hi - lo
        wide = max(float(size[0]), float(size[1]))
        tall = float(size[2]) + wide * 0.35
        asp = max(0.45, min(2.2, wide / max(tall, 1e-3)))
        sc.render.resolution_x = int(res * (asp if asp > 1 else 1))
        sc.render.resolution_y = int(res / (asp if asp < 1 else 1))
        # fit the bounding sphere in the narrow side of the frame (sensor 36 mm on the long side)
        rad = float(np.linalg.norm(size)) / 2
        half_long = math.atan(18 / cam.data.lens)
        half_short = math.atan(math.tan(half_long) * min(asp, 1 / asp))
        fit = max(wide / 2 / math.tan(half_long if asp >= 1 else half_short), tall / 2 / math.tan(half_short if asp >= 1 else half_long))
        a_, e_ = math.radians(az), math.radians(el)
        d = Vector((math.sin(a_) * math.cos(e_), -math.cos(a_) * math.cos(e_), math.sin(e_)))
        cam.location = cen + d * (fit * 1.12 + rad * 0.5)
        cam.rotation_euler = (cen - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(me)
        print('[shot]', sc.render.filepath, flush=True)


main()
