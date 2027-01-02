"""Render the visitor in room light. Off-camera props still cast shadows."""

import json
from math import radians, sin, cos
import bpy
from mathutils import Vector, Matrix
import room

YAW_STEP = 30
RISE_STEP = 22


def portraits(stem):
    subject = room.sitter
    if not subject:
        return
    size = subject["size"]
    center = Vector(subject["origin"]) + Vector((0, 33, 76)) * size
    extent = 390 * size
    (stem.with_suffix(".seat")).write_text(json.dumps([*center, extent]))
    scene = bpy.context.scene
    cam = scene.camera
    scene.render.use_persistent_data = True
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = extent
    scene.render.pixel_aspect_x = 1
    scene.render.pixel_aspect_y = 1
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = 160
    scene.render.image_settings.color_mode = "RGBA"
    scene.cycles.samples = 36
    scene.cycles.use_denoising = False
    for obj in scene.objects:
        if obj.type == "MESH":
            obj.visible_camera = obj == subject["actor"]
    for j in range(15):
        a = radians((j % 5 - 2) * YAW_STEP)
        b = radians((j // 5 - 1) * RISE_STEP)
        right = Vector((cos(a), sin(a), 0))
        front = Vector((sin(a) * cos(b), -cos(a) * cos(b), sin(b)))
        up = front.cross(right)
        cam.matrix_world = (
            Matrix.Translation(center + front * 2)
            @ Matrix((right, up, front)).transposed().to_4x4()
        )
        scene.render.filepath = str(stem.with_name(f"{stem.name}-{j}.png"))
        bpy.ops.render.render(write_still=True)
