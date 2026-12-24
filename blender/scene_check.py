"""Checks a scene before rendering it. A render takes minutes, this takes a second.

  - Do two pieces cut through each other? (a card sunk into the table, a page through its cover)
  - Is the subject inside the picture, and how much room is left on each side?

A "piece" is everything below an empty that carries the property "piece": the pages of one booklet may touch, two booklets may not.
"""
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils.bvhtree import BVHTree


def _piece_of(obj):
    found = None
    while obj:
        if "piece" in obj:
            found = obj
        if not obj.parent:
            break
        obj = obj.parent
    return (found or obj).name


def _world_mesh(obj, depsgraph):
    """Vertices in world space, modifiers applied."""
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    vertices = [obj.matrix_world @ v.co for v in mesh.vertices]
    faces = [tuple(p.vertices) for p in mesh.polygons]
    evaluated.to_mesh_clear()
    return vertices, faces


def check(scene=None):
    """→ {"overlaps": [(faces, piece, piece)], "frame": (left, top, right, bottom)}, the frame in shares of the picture."""
    scene = scene or bpy.context.scene
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pieces = {}
    for obj in scene.objects:
        if obj.type in ("MESH", "CURVE") and "background" not in obj and not obj.hide_render:
            vertices, faces = _world_mesh(obj, depsgraph)
            all_vertices, all_faces = pieces.setdefault(_piece_of(obj), ([], []))
            start = len(all_vertices)
            all_vertices += vertices
            all_faces += [tuple(i + start for i in face) for face in faces]

    trees = {name: BVHTree.FromPolygons(v, f, epsilon=0.0) for name, (v, f) in pieces.items()}
    names = list(trees)
    overlaps = [(len(hit), a, b) for i, a in enumerate(names) for b in names[i + 1:] if (hit := trees[a].overlap(trees[b]))]

    seen = [world_to_camera_view(scene, scene.camera, v) for vertices, _ in pieces.values() for v in vertices]
    frame = (min(p.x for p in seen), 1 - max(p.y for p in seen), max(p.x for p in seen), 1 - min(p.y for p in seen))
    return {"overlaps": sorted(overlaps, reverse=True), "frame": tuple(round(x, 3) for x in frame)}


def problems(result):
    found = [f"{a} cuts through {b} ({faces} faces)" for faces, a, b in result["overlaps"]]
    left, top, right, bottom = result["frame"]
    if min(left, top) < 0 or max(right, bottom) > 1:
        found.append(f"the subject leaves the picture: {result['frame']}")
    return found
