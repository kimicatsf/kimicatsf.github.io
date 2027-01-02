"""Set a still of the garage kitten among the physical room furnishings.

All positions and depth rays, including the curved ears, tail, paws and
whiskers, go through the same mesh as the furniture. The eyes use the
arched aperture from coast/pit/kitten.mjs projected in head coordinates.
"""

import struct
from pathlib import Path
from subprocess import check_output

import bpy
import numpy as np
import room

HERE = Path(__file__).resolve().parent
SKIN = HERE.parents[2] / "coast/media/pit/hide.webp"


def expression(index):
    # Left/right offset of the gaze, elevation and open fraction.
    dx, dy, lid = {
        0: (0.05, 0.04, 1),
        8: (-0.064, -0.152, 0.94),
        9: (0.054, 0.021, 1),
        11: (0, 0, 0),
        12: (-0.107, -0.117, 1),
        13: (0.11, 0.098, 0.885),
        14: (0.086, -0.055, 1),
        15: (0, 0, 0),
    }[index]
    w, h = 640, 256
    x = ((np.arange(w) + 0.5) / w - 0.5)[None, :] * 8
    y = ((np.arange(h) + 0.5) / h - 0.5)[:, None] * 3.2
    a = np.abs(x) - 21.64 / 11.21
    lift = 0.192 * a - 0.034 * a * a
    if lid:
        rise = y - 0.046 * np.sqrt(np.maximum(0, 1 - a * a))
        edge = np.hypot(a, rise / (lid * 0.937)) - 1
    else:
        edge = np.hypot(np.maximum(0, np.abs(a) - 0.974), y + 0.133 - 0.221 * a * a)
    rgba = np.empty((h, w, 4), dtype=np.float32)

    def put(mask, hex_value):
        rgba[mask, :3] = room.rgb(hex_value)

    rgba[:, :, :3] = room.rgb("2b1d16")
    if lid:
        s, t = np.sign(x) * a - dx, y + lift - dy
        dist = np.hypot(s * 1.04, t * 0.97)
        ring = (edge < -0.077) & (dist < 0.965)
        put(ring, "a5cfbd")
        put(ring & (dist > 0.84), "719b8a")
        put(ring & (t < -0.64) & (dist <= 0.84), "d4ebc5")
        put(ring & (np.hypot(s * 1.102, t - 0.155) < 0.735), "1b1311")
        put(
            ring
            & (
                (np.hypot(s + 0.249, t - 0.339) < 0.216)
                | (np.hypot(s - 0.087, t - 0.052) < 0.087)
            ),
            "fff6e5",
        )
    rgba[:, :, 3] = np.clip((0.132 - edge) * 45, 0, 1)
    img = bpy.data.images.new(
        "The two glints", width=w, height=h, alpha=True, float_buffer=True
    )
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    return img


def coat(index):
    k = room.material("Snow Bengal", "e0c49e", 0.733)
    tree = room.mats[k].node_tree
    shader = next(p for p in tree.nodes if p.type == "BSDF_PRINCIPLED")
    shader.inputs["Sheen Weight"].default_value = 0.157
    shader.inputs["Specular IOR Level"].default_value = 0.176

    def texture(src, key):
        u = tree.nodes.new("ShaderNodeUVMap")
        u.uv_map = key
        t = tree.nodes.new("ShaderNodeTexImage")
        t.image = src
        t.extension = "CLIP"
        tree.links.new(u.outputs["UV"], t.inputs["Vector"])
        return t

    skin = texture(bpy.data.images.load(str(SKIN), check_existing=True), "Coat")
    iris = texture(expression(index), "Gaze")
    both = tree.nodes.new("ShaderNodeMixRGB")
    tree.links.new(iris.outputs["Alpha"], both.inputs[0])
    tree.links.new(skin.outputs["Color"], both.inputs[1])
    tree.links.new(iris.outputs["Color"], both.inputs[2])
    # The shelf sits just below a very bright shop window. Keep the
    # lighter ground of the coat within the range of the ceiling paint.
    light = tree.nodes.new("ShaderNodeVectorMath")
    light.operation = "SCALE"
    light.inputs["Scale"].default_value = {0: 0.55, 9: 0.61, 12: 0.58, 14: 0.62}.get(
        index, 0.678
    )
    tree.links.new(both.outputs["Color"], light.inputs[0])
    tree.links.new(light.outputs["Vector"], shader.inputs["Base Color"])
    return k


def visitor(index, x, y, z, mm):
    raw = check_output(["node", str(HERE / "pose.mjs"), str(index)])
    key, n, k, width = struct.unpack_from("<4I", raw)
    if key != 0x314C4C53 or width != 8 or len(raw) != 16 + 32 * n + 4 * k:
        raise ValueError("Invalid window pose")
    data = np.frombuffer(raw, "<f4", n * width, offset=16).reshape(-1, width)
    idx = np.frombuffer(raw, "<u4", k, offset=16 + 32 * n).reshape(-1, 3)
    base = len(room.positions)
    data = data.copy()
    resting_tail(data, index)
    points = data[:, :3] * mm + (x, y, z)
    tiles = np.full(17, coat(index), dtype=np.int32)
    tiles[3] = room.material("Nose", "ee96a0", 0.35)
    tiles[4] = room.material("Crease", "733929", 0.68)
    tiles[5] = room.material("Smile", "4f2d23", 0.7)
    tiles[6:10] = room.material("Whiskers", "fff3de", 0.603)
    tiles[15] = room.material("Pads", "ce817a", 0.453)
    tags = data[:, 5].astype("i")
    if np.any(np.ptp(tags[idx], axis=1) != 0):
        raise ValueError("Mixed material on triangle")
    room.sitter.update(start=len(room.faces), origin=(x, y, z), size=mm)
    room.positions.extend(map(tuple, points.tolist()))
    room.faces.extend(map(tuple, (idx + base).tolist()))
    room.colors.extend(tiles[tags[idx[:, 0]]].tolist())
    room.smooth.extend([True] * len(idx))
    u = data[:, 6:8] / (8, 3.2) + 0.5
    uv = np.concatenate((data[:, 3:5], u), axis=1)
    room.maps.append((base, uv))
    room.sitter["end"] = len(room.faces)


def set_maps(mesh):
    if not room.maps:
        return
    ids = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get("vertex_index", ids)
    for j, key in enumerate(("Coat", "Gaze")):
        layer = mesh.uv_layers.new(name=key, do_init=False)
        uv = np.zeros((len(mesh.vertices), 2), np.float32)
        for a, coords in room.maps:
            uv[a : a + len(coords)] = coords[:, 2 * j : 2 * j + 2]
        layer.uv.foreach_set("vector", uv[ids].ravel())


# Keep the hook and stripes, even in repose. Points are in the local
# table plane. The two curved forepaws lie at y=-110 with z near zero.
NAPS = {
    0: [
        (24, 135, 34),
        (72, 103, 47),
        (119, 78, 42),
        (152, 29, 24),
        (145, -23, 12),
        (118, -31, 10),
    ],
    8: [
        (4, 130, 34),
        (44, 136, 61),
        (88, 114, 79),
        (111, 63, 69),
        (108, 26, 57),
        (93, 12, 40),
    ],
    11: [
        (4, 129, 34),
        (73, 97, 28),
        (90, 47, 13),
        (85, -19, 12),
        (111, -58, 10),
        (137, -47, 9),
    ],
    12: [
        (0, 138, 24),
        (-64, 133, 45),
        (-109, 110, 105),
        (-152, 98, 129),
        (-175, 63, 106),
        (-173, 51, 81),
    ],
    13: [
        (18, 121, 33),
        (65, 110, 34),
        (90, 46, 19),
        (108, -17, 13),
        (121, -70, 12),
        (141, -78, 11),
    ],
    15: [
        (-19, 146, 33),
        (-74, 105, 31),
        (-94, 57, 14),
        (-97, 2, 12),
        (-123, -40, 11),
        (-148, -21, 9),
    ],
}


def resting_tail(verts, index):
    # Parallel transport the original sections down a cubic centreline.
    # Parameterise by distance so a tight corner never bunches the bands.
    if index not in NAPS:
        return
    guide = np.asarray(NAPS[index], np.float64)
    tangent = np.gradient(guide, axis=0)
    t = np.linspace(0, 1, 96, endpoint=False)[None, :, None]
    a, b = guide[:-1, None], guide[1:, None]
    u, w = tangent[:-1, None], tangent[1:, None]
    points = (
        (1 - 3 * t * t + 2 * t**3) * a
        + (3 * t * t - 2 * t**3) * b
        + t * (1 - t) ** 2 * u
        - (t * t - t**3) * w
    ).reshape(-1, 3)

    def distance(p):
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        return d / d[-1]

    where = verts[:, 5] == 16
    tail = verts[where]
    along = 1 - tail[:, 4]
    _, section = np.unique(along, return_inverse=True)
    nt = section.max() + 1
    center = np.stack(
        [np.bincount(section, weights=x) / np.bincount(section) for x in tail[:, :3].T],
        axis=1,
    )
    tip = distance(center)
    base = distance(points)
    path = np.stack([np.interp(tip, base, x) for x in points.T], axis=1)

    def unit(a):
        return a / np.linalg.norm(a, axis=-1, keepdims=True).clip(0.000001)

    tangent = unit(np.gradient(path, axis=0))
    n = np.empty((nt, 3))
    axis = np.array([0, 0, 1.0])
    for i, d in enumerate(tangent):
        axis = unit(axis - np.dot(axis, d) * d)
        n[i] = axis
    v = np.cross(tangent, n)
    a = (tail[:, 3:4] * 2048 - 1352.5) * (np.pi * 2 / 319)
    r = np.linalg.norm(tail[:, :3] - center[section], axis=1, keepdims=True)
    verts[where, :3] = path[section] + r * (
        np.cos(a) * n[section] + np.sin(a) * v[section]
    )


def framed_art(x, y, z, w, h, tile):
    # Drawn by posters.mjs. Read the actual cell dimensions and keep a
    # one-pixel border so the framed prints never sample their neighbours.
    frame = room.material("Blackened oak", "352720", 0.427)
    mat = room.material("Ivory board", "e2d9bd")
    room.box(frame, x, y, z, w, 0.081, h)
    room.box(mat, x, y - 0.044, z, w - 0.069, 0.021, h - 0.069)
    stock = bpy.data.images.load(
        str(SKIN.parent.parent / "letterpress.webp"), check_existing=True
    )
    row_count = stock.size[1] * 4 / stock.size[0]
    base = room.material("Screenprint", "fff3dc", 0.773)
    tree = room.mats[base].node_tree
    shader = next(p for p in tree.nodes if p.type == "BSDF_PRINCIPLED")
    if not shader.inputs["Base Color"].is_linked:
        uv = tree.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "Coat"
        img = tree.nodes.new("ShaderNodeTexImage")
        img.image = stock
        tree.links.new(uv.outputs["UV"], img.inputs["Vector"])
        tree.links.new(img.outputs["Color"], shader.inputs["Base Color"])
    coords = np.array(((0, 0), (1, 0), (1, 1), (0, 1)))
    pts = [
        (x + (s - 0.5) * (w - 0.193), y - 0.058, z + (t - 0.5) * (h - 0.193))
        for s, t in coords
    ]
    st = coords * 0.99 + 0.005
    st[:, 0] = (tile % 4 + st[:, 0]) / 4
    st[:, 1] = 1 - ((tile // 4) + 1 - st[:, 1]) / row_count
    room.maps.append((len(room.positions), np.column_stack((st, np.zeros_like(st)))))
    room.add(pts, [(0, 1, 2, 3)], base)
