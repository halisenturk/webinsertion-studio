"""Paper mock-ups in Blender, built by code. One unit = 100 mm, so an A4 page is 2.10 x 2.97.

Real dimensions are the whole point: a business card next to a brochure has the right size without anybody judging by eye.
Part of a larger library (screens, signs, shop fronts); this excerpt is enough for flat prints and open booklets.
"""
import math

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

BACKDROP = "#dedfe1"


# ---------- scene and materials ----------
def reset(width=1600, height=1000):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = "Standard"   # print colours must stay the colours of the print
    scene.render.resolution_x, scene.render.resolution_y = width, height
    return scene


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def linear(hex_colour):
    """sRGB "#rrggbb" to the linear values Blender works with."""
    raw = [int(hex_colour.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in raw] + [1]


def colour(hex_colour, rough=0.6):
    material = bpy.data.materials.new("colour " + hex_colour)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = linear(hex_colour)
    shader.inputs["Roughness"].default_value = rough
    return material


def print_of(path, rough=0.42, coat=0.12):
    """A printed page: the image, with a light varnish."""
    material = bpy.data.materials.new("print")
    material.use_nodes = True
    tree, shader = material.node_tree, material.node_tree.nodes["Principled BSDF"]
    image = tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(path, check_existing=True)
    image.interpolation, image.extension = "Cubic", "EXTEND"
    tree.links.new(image.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Coat Weight"].default_value = coat
    return material


# ---------- objects ----------
def piece(name, location=(0, 0, 0), turn=0.0):
    """An empty that groups the parts of one object. scene_check.py treats everything below it as one piece."""
    root = link(bpy.data.objects.new(name, None))
    root.location, root.rotation_euler[2] = location, math.radians(turn)
    root["piece"] = 1
    return root


def sheet(width, height, front, back, curve=lambda u, v: 0.0, columns=60, rows=12):
    """A flexible sheet. curve(u, v) gives the height of the paper, u and v from 0 to 1."""
    mesh = bmesh.new()
    grid = [[mesh.verts.new((width * (i / columns - 0.5), height * (j / rows - 0.5), curve(i / columns, j / rows)))
             for j in range(rows + 1)] for i in range(columns + 1)]
    uv = mesh.loops.layers.uv.new()
    for i in range(columns):
        for j in range(rows):
            corners = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            face = mesh.faces.new([grid[a][b] for a, b in corners])
            face.smooth = True
            for loop, (a, b) in zip(face.loops, corners):
                loop[uv].uv = (a / columns, b / rows)
    data = bpy.data.meshes.new("sheet")
    mesh.to_mesh(data)
    mesh.free()

    root = link(bpy.data.objects.new("sheet", None))
    top = link(bpy.data.objects.new("front", data))
    under = link(bpy.data.objects.new("back", data.copy()))
    top.data.materials.append(front)
    under.data.materials.append(back)
    under.data.flip_normals()
    for loop in under.data.uv_layers[0].data:          # seen from behind, the page must not be mirrored
        loop.uv = (1 - loop.uv[0], loop.uv[1])
    top.parent = under.parent = root
    top.location.z = 0.0025
    return root


def page_curve(u, hump=0.085):
    """An open booklet: the paper rises steeply out of the fold, then comes down slowly to the edge."""
    return hump * (1 - math.exp(-u * 15)) * (1 - 0.72 * u) * 1.15


def open_booklet(left, right, width=2.10, height=2.97, layers=3, location=(0, 0, 0), turn=0.0):
    root, white = piece("booklet", location, turn), colour("#f1f1ef", 0.7)
    for layer in range(layers):
        extra = 0.006 * layer                          # lower pages stick out a little, as in a real stapled booklet
        for side, page in ((-1, left), (1, right)):
            paper = sheet(width + extra, height, page if layer == 0 else white, white,
                          lambda u, v, side=side: page_curve(1 - u if side < 0 else u) + 0.002 * math.sin(v * 3.1))
            paper.location = (side * (width + extra) / 2, 0, 0.004 * (layers - layer))
            paper.parent = root
    return root


def card(front, width=0.85, height=0.55, thickness=0.004, location=(0, 0, 0), turn=0.0):
    """85 x 55 mm, the usual European business card."""
    root = piece("card", location, turn)
    bpy.ops.mesh.primitive_cube_add(size=1)
    body = bpy.context.object
    body.scale, body.location, body.parent = (width, height, thickness), (0, 0, thickness / 2), root
    body.data.materials.append(front)
    return root


# ---------- light, background, camera ----------
def backdrop(depth=11, radius=9):
    """A seamless studio background: the floor turns softly into the wall."""
    steps = 40
    profile = [(-120, 0), (depth, 0)]
    profile += [(depth + radius * math.sin(a), radius - radius * math.cos(a)) for a in (math.pi / 2 * i / steps for i in range(1, steps + 1))]
    profile.append((depth + radius, 120))
    data = bpy.data.meshes.new("backdrop")
    data.from_pydata([(x, y, z) for y, z in profile for x in (-160, 160)], [],
                     [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(profile) - 1)])
    for face in data.polygons:
        face.use_smooth = True
    data.materials.append(colour(BACKDROP, 0.85))
    obj = link(bpy.data.objects.new("backdrop", data))
    obj["background"] = 1                              # ignored by fit() and scene_check.py
    return obj


def area_light(location, size, power, target=(0, 0, 0)):
    light = bpy.data.lights.new("area", "AREA")
    light.size, light.energy = size, power
    obj = link(bpy.data.objects.new("area", light))
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()


def studio():
    """The same light for every print: one large soft source from the upper left, a weak one opposite."""
    backdrop()
    world = bpy.data.worlds.new("world")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    area_light((-9, 8, 11), 5, 2300)
    area_light((9, -3, 9), 9, 460)


def camera(elevation=48, turn=-18, distance=14, lens=85):
    data = bpy.data.cameras.new("camera")
    data.lens, data.clip_end = lens, 2000
    obj = link(bpy.data.objects.new("camera", data))
    e, a = math.radians(elevation), math.radians(turn)
    obj.location = distance * Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e)))
    obj.rotation_euler = (-obj.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj
    return obj


def fit(margin=0.09, rounds=7):
    """Moves the camera until the subject is centred with the wanted margin. No framing by hand, whatever the object."""
    scene, layer = bpy.context.scene, bpy.context.view_layer
    layer.update()
    points = [o.matrix_world @ Vector(corner) for o in scene.objects
              if o.type == "MESH" and "background" not in o for corner in o.bound_box]
    view, aspect = scene.camera, scene.render.resolution_x / scene.render.resolution_y
    for _ in range(rounds):                            # perspective is not linear: repeat until it settles
        layer.update()
        seen = [world_to_camera_view(scene, view, p) for p in points]
        x0, x1 = min(p.x for p in seen), max(p.x for p in seen)
        y0, y1 = min(p.y for p in seen), max(p.y for p in seen)
        depth = sum(p.z for p in seen) / len(seen)
        zoom = max(x1 - x0, y1 - y0) / (1 - 2 * margin)
        frame = depth * view.data.sensor_width / view.data.lens
        move = Vector((((x0 + x1) / 2 - 0.5) * frame, ((y0 + y1) / 2 - 0.5) * frame / aspect, (zoom - 1) * depth))
        view.location += view.matrix_world.to_quaternion() @ move


def render(path, samples=96):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
