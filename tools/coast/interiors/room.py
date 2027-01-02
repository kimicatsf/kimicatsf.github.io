"""Small batch modeller for the shop and apartment light bakes.

Right-handed coordinates in metres. The opening lies on y=0. A local
horizontal image axis points along X and heights increase along Z.
"""

from math import sin, cos, pi, tau, radians
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from random import Random
import bpy

W, D, H = 4.8, 5.2, 4.0
eye = Vector((0, -W / 2, H / 2))
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
positions, faces, colors, mats, smooth = [], [], [], [], []
maps = []
stops = []
slides = {}


def plane(j):
    """Group whole props to preserve silhouettes. -1 is the furnished shell."""
    stops.append((len(faces), j))


sitter = {}
bank = {}
rng = Random()
uniform, choice = rng.uniform, rng.choice


def reset(index):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for values in (
        positions,
        faces,
        colors,
        mats,
        smooth,
        maps,
        bank,
        sitter,
        stops,
        slides,
    ):
        values.clear()
    rng.seed(77157 + index * 37)


def rgb(hexcode):
    values = bytes.fromhex(hexcode)
    return tuple((x / 255.0) ** 2.2 for x in values)


def material(label, color, rough=0.71, metal=0.0, glow=0.0):
    key = (color, rough, metal, glow)
    if key in bank:
        return bank[key]
    index = len(mats)
    item = bpy.data.materials.new(label)
    item.use_nodes = True
    shader = next(p for p in item.node_tree.nodes if p.type == "BSDF_PRINCIPLED")
    set_value = lambda name, value: setattr(shader.inputs[name], "default_value", value)
    set_value("Base Color", (*rgb(color), 1))
    set_value("Roughness", rough)
    set_value("Metallic", metal)
    if glow:
        set_value("Emission Color", (*rgb(color), 1))
        set_value("Emission Strength", glow)
    mats.append(item)
    bank[key] = index
    return index


def add(pts, polygons, color, soft=False):
    base = len(positions)
    positions.extend([tuple(p) for p in pts])
    for f in polygons:
        faces.append(tuple(i + base for i in f))
        colors.append(color)
        smooth.append(soft)


def block(color, center, size, rotation=None):
    u, v, w = [a * 0.5 for a in size]
    c = Vector(center)
    axes = [X, Y, Z] if rotation is None else [rotation @ a for a in (X, Y, Z)]
    points = [
        c
        + axes[0] * (u if k & 1 else -u)
        + axes[1] * (v if k & 2 else -v)
        + axes[2] * (w if k & 4 else -w)
        for k in range(8)
    ]
    add(
        points,
        [
            (0, 4, 6, 2),
            (5, 1, 3, 7),
            (0, 1, 5, 4),
            (6, 7, 3, 2),
            (1, 0, 2, 3),
            (4, 5, 7, 6),
        ],
        color,
    )


def box(color, x, y, z, width, depth, height, yaw=0):
    rot = Matrix.Rotation(yaw, 3, "Z") if yaw else None
    block(color, (x, y, z), (width, depth, height), rot)


def rod(color, a, b, r, n=9, end=None, closed=True):
    a, b = Vector(a), Vector(b)
    u = (b - a).normalized()
    v = u.cross(X if abs(u.x) < 0.87 else Y).normalized()
    w = u.cross(v)
    directions = [v * cos(i * tau / n) + w * sin(i * tau / n) for i in range(n)]
    pts = [a + f * r for f in directions] + [
        b + f * (r if end is None else end) for f in directions
    ]
    rings = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)]
    add(pts, rings, color, True)
    if closed:
        add(pts, [tuple(reversed(range(n))), tuple(range(n, 2 * n))], color)


def vase(color, x, y, z, sections, n=14):
    points = []
    for h, r in sections:
        for j in range(n):
            a = tau * j / n
            points.append((x + r * cos(a), y + r * sin(a), z + h))
    strips = []
    for k in range(len(sections) - 1):
        for i in range(n):
            a = k * n + i
            b = k * n + (i + 1) % n
            strips.append((a, b, b + n, a + n))
    add(points, strips, color, True)
    add(
        points,
        [tuple(reversed(range(n))), tuple(range(len(points) - n, len(points)))],
        color,
    )


def sphere(color, x, y, z, r, spread=(1, 1, 1), n=10, m=6):
    points = []
    for k in range(m + 1):
        a = pi * (0.996 * k / m - 0.498)
        for j in range(n):
            b = tau * j / n
            points.append(
                (
                    x + r * spread[0] * cos(b) * cos(a),
                    y + r * spread[1] * sin(b) * cos(a),
                    z + r * spread[2] * sin(a),
                )
            )
    rings = []
    for k in range(m):
        for j in range(n):
            a, b = k * n + j, k * n + (j + 1) % n
            rings.append((a, b, b + n, a + n))
    add(points, rings, color, True)


def light(x, y, z, power, color="ffdda6", size=0.25, aim=None, height=None):
    mode = "AREA" if aim else "POINT"
    lamp = bpy.data.lights.new("Key" if aim else "Shade", mode)
    obj = bpy.data.objects.new("Light", lamp)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, y, z)
    lamp.energy = power
    lamp.color = rgb(color)
    if aim:
        obj.rotation_euler = (
            (Vector(aim) - obj.location).to_track_quat("-Z", "Y").to_euler()
        )
        lamp.shape = "RECTANGLE"
        lamp.size = size
        lamp.size_y = height or size
    else:
        lamp.shadow_soft_size = size


def mesh_and_depth(size, path):
    # First hit in room space. Save true depth along the optical axis
    # separately from the beauty render so RGB never needs a second pass.
    from window import set_maps

    groups = [-1] * len(faces)
    for (offset, layer), (end, _) in zip(stops, stops[1:] + [(len(faces), 0)]):
        groups[offset:end] = [layer] * (end - offset)
    if sitter:
        a, b = sitter["start"], sitter["end"]
        groups[a:b] = [4] * (b - a)
    from collections import defaultdict

    sections = defaultdict(list)
    for i, j in enumerate(groups):
        sections[j].append(i)
    for j, indices in sorted(sections.items()):
        name = "Window seat" if j == 4 else "Room" if j == -1 else f"Furniture {j}"
        mesh = bpy.data.meshes.new(name)
        parts = [faces[k] for k in indices]
        mesh.from_pydata(positions, [], parts)
        for item in mats:
            mesh.materials.append(item)
        mesh.polygons.foreach_set("material_index", [colors[k] for k in indices])
        mesh.polygons.foreach_set("use_smooth", [smooth[k] for k in indices])
        set_maps(mesh)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.visible_camera = j == -1
        if j == 4:
            sitter["actor"] = obj
        elif j == -1:
            tree = BVHTree.FromPolygons(positions, parts, all_triangles=False)
        else:
            slides[j] = obj
    depth = bytearray(size * size)
    for j in range(size):
        z = (0.5 - (j + 0.5) / size) * H
        for i in range(size):
            x = ((i + 0.5) / size - 0.5) * W
            p, _, _, _ = tree.ray_cast(eye, Vector((x, W * 0.5, z)))
            d = max(0, min(D, p.y if p else D))
            depth[j * size + i] = round(56 + 199 * d / D)
    path.write_bytes(depth)


def render(size, samples, path):
    scene = bpy.context.scene
    camera = bpy.data.cameras.new("Window lens")
    camera.sensor_fit = "HORIZONTAL"
    camera.sensor_width = 36
    camera.lens = 18
    lens = bpy.data.objects.new("Eye", camera)
    scene.collection.objects.link(lens)
    lens.location = eye
    lens.rotation_euler[0] = pi * 0.5
    scene.camera = lens
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.pixel_aspect_x = W / H
    scene.render.pixel_aspect_y = 1
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 6
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.021
    scene.cycles.use_denoising = True
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -0.36
    scene.world = bpy.data.worlds.new("Courtyard")
    scene.world.color = (0.21, 0.28, 0.39)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def furniture(index, stem):
    """Keep the same bounce light and cast shadows for hidden props."""
    scene = bpy.context.scene
    cam = scene.camera
    scene.render.use_persistent_data = True
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = W
    for j in range(4):
        path = stem.with_name(f"{stem.name}-props{j}.png")
        if j not in slides:
            path.unlink(missing_ok=True)
            continue
        for obj in scene.objects:
            if obj.type == "MESH":
                obj.visible_camera = slides[j] == obj
        if j == 0 and index in (9, 12, 14):
            # Spare space over the pot plants holds a projection looking
            # straight down at the redwood sill, including contact shadows.
            cam.rotation_euler[0] = 0.0
            cam.location = (0, -0.5, 2.12)
            scene.render.filepath = str(stem.with_name(f"{stem.name}-sill.png"))
            bpy.ops.render.render(write_still=True)
            cam.rotation_euler[0] = pi * 0.5
            cam.location = eye
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
