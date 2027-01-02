"""Smooth parametric surfaces for Kimi. Units are millimetres.
X points to the viewer's right, Y up, Z out of the screen.
The origin is between the eyes, level with the skull's transverse axis.
"""

import gzip
import struct
from dataclasses import dataclass

import numpy as np
from scipy.interpolate import CubicSpline

PI = np.pi
TAU = PI * 2


def unit(p):
    return p / np.maximum(np.linalg.norm(p, axis=-1, keepdims=True), 1e-12)


def stack(*items):
    return np.stack(np.broadcast_arrays(*items), axis=-1)


def sat(x):
    return np.clip(x, 0.0, 1.0)


def smooth(a, b, x):
    t = sat((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def blend(a, b, t):
    return a + (b - a) * t


def bump(q, r):
    return np.exp(-((q / r) ** 2))


def dome(x, y, w, h):
    return np.exp(-((x / w) ** 2) - (y / h) ** 2)


def curve(table):
    a = np.array(table, dtype=float)
    return CubicSpline(
        a[:, 0], a[:, 1:] if a.shape[1] > 2 else a[:, 1], bc_type="natural"
    )


def spline(points):
    a = np.array(points, dtype=float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=-1))]
    return CubicSpline(s / s[-1], a, bc_type="natural")


def quantize(x, fac, lo, hi):
    return np.rint(np.clip(x * fac, lo, hi))


def octahedral(n):
    n = n / np.maximum(1e-10, np.abs(n).sum(axis=-1, keepdims=True))
    xy = n[:, :2]
    reflected = (1 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1, -1)
    return np.where(n[:, 2:] >= 0, xy, reflected)


def encode(x, dtype):
    # Each column is stored as small signed deltas, least significant
    # bytes together. Wrap in the target integer type on both sides.
    channel = x.astype(dtype)
    steps = np.diff(channel, axis=0, prepend=np.zeros_like(channel[:1]))
    return (
        np.ascontiguousarray(steps.T)
        .view("u1")
        .reshape(channel.shape[1], -1, steps.itemsize)
        .transpose(0, 2, 1)
        .tobytes()
    )


@dataclass
class Surface:
    vertices: np.ndarray
    faces: np.ndarray


class Mesh:
    def __init__(self, scale=1.0):
        self.sheets = []
        self.scale = scale

    def grid(
        self,
        u,
        v,
        patch,
        tag,
        bone=0,
        *,
        wrap=False,
        reverse=False,
        detail=1,
        cut=None,
        blend_to=None,
        uv=None,
        groom=None,
    ):
        across = max(round(u * detail * self.scale), 3)
        up = max(round(v * detail * self.scale), 2)
        sx, sy = np.meshgrid(np.linspace(0, 1, across + 1), np.linspace(0, 1, up + 1))
        p = patch(sx, sy)
        du = np.gradient(p, axis=1, edge_order=2)
        dv = np.gradient(p, axis=0, edge_order=2)
        if wrap:
            du[:, 0] = du[:, -1] = (p[:, 1] - p[:, -2]) / 2
        n = np.cross(du, dv)
        n = unit(-n if reverse else n)
        tx, ty = (sx, sy) if uv is None else uv(sx, sy)
        index = np.arange(p.shape[0] * p.shape[1], dtype="i4").reshape(sx.shape)
        aa, ab, ba, bb = index[:-1, :-1], index[:-1, 1:], index[1:, :-1], index[1:, 1:]
        faces = np.stack((aa, ab, ba, ba, ab, bb), axis=2)
        if cut is not None:
            faces = faces[
                cut((sx[1:, 1:] + sx[:-1, :-1]) / 2, (sy[1:, 1:] + sy[:-1, :-1]) / 2)
            ]
        faces = faces.reshape(-1, 3)
        if reverse:
            faces = faces[:, ::-1]
        j, weight = (bone, 0) if blend_to is None else blend_to(sx, sy)
        aux = stack(tx, ty, tag, bone, j, weight)
        # Authored comb direction in the surface frame. Each vertex
        # carries the resting root-to-tip vector for the longer fur.
        hair = np.zeros_like(p)
        if groom is not None:
            u_dir, v_dir, length, rise = groom(tx, ty, p)
            flow = unit(u_dir[..., None] * unit(du) + v_dir[..., None] * unit(dv))
            hair = flow * length[..., None] + n * rise[..., None]
        rows = np.concatenate((p, n, aux, hair), axis=2).reshape(-1, 15)
        if cut is not None:
            live, remap = np.unique(faces.ravel(), return_inverse=True)
            rows = rows[live]
            faces = remap.reshape(-1, 3)
        self.sheets.append(Surface(rows, faces))

    def visibility(self, x, triangles, rays):
        # Reuse the track baker for crevices and soft contacts. Convert
        # millimetres to a hemisphere with a falloff near 12 mm.
        import os
        import subprocess
        import tempfile
        from pathlib import Path

        visible = np.full(len(x), 255, dtype="u1")
        if rays == 0:
            return visible
        with tempfile.TemporaryDirectory() as folder:
            program = os.environ.get("VISIBILITY")
            if not program:
                program = str(Path(folder) / "bake")
                src = (
                    Path(__file__).resolve().parent.parent / "scene" / "visibility.cpp"
                )
                subprocess.run(
                    [
                        os.environ.get("CXX", "c++"),
                        "-std=c++20",
                        "-O3",
                        "-pthread",
                        str(src),
                        "-o",
                        program,
                    ],
                    check=True,
                )
            clusters = np.where(x[:, 9] < 3, 0, x[:, 9])
            for bone in np.unique(clusters):
                live = (clusters == bone) & ((x[:, 8] < 6) | (x[:, 8] > 9))
                faces = triangles[live[triangles[:, 0]]]
                if not len(faces):
                    continue
                p = x[:, :3] * 0.174
                sample = np.c_[p[live], x[live, 3:6]]
                data = (
                    struct.pack("<III", len(p), len(faces), len(sample))
                    + p.astype("<f4").tobytes()
                    + faces.astype("<u4").tobytes()
                    + sample.astype("<f4").tobytes()
                )
                result = subprocess.run(
                    [program, str(rays)], input=data, stdout=subprocess.PIPE, check=True
                )
                visible[live] = np.frombuffer(result.stdout, "u1")
        return visible

    def output(self, rects, size, rays=0):
        base = 0
        locations = []
        for s in self.sheets:
            locations.append(base)
            base += len(s.vertices)
        x = np.vstack([s.vertices for s in self.sheets])
        idx = np.concatenate(
            [s.faces + k for k, s in zip(locations, self.sheets, strict=True)]
        ).reshape(-1, 1)
        assert np.isfinite(x).all()
        assert np.max(np.abs(x[:, :3])) < 511.99
        assert np.min(np.linalg.norm(x[:, 3:6], axis=-1)) > 0.99
        for piece, (u, v, w, h) in rects.items():
            live = x[:, 8] == piece
            # Inset a half texel to avoid rounding into a neighbour.
            x[live, 6:8] = ((u + 0.5, v + 0.5) + x[live, 6:8] * (w - 1, h - 1)) / size
        normals = octahedral(x[:, 3:6])
        head = struct.pack("<4sII", b"KIM3", len(x), idx.size)
        words = np.c_[
            quantize(x[:, :3], 64, -32767, 32767),
            quantize(normals, 8191, -8191, 8191),
            quantize(x[:, 6:8], 32767, 0, 32767),
        ]
        style = np.c_[
            x[:, 8:11],
            quantize(x[:, 11], 255, 0, 255),
            quantize(x[:, 12:15], 12, -127, 127) + 128,
            self.visibility(x, idx.reshape(-1, 3), rays),
        ]
        data = (
            head
            + encode(words, "<i2")
            + encode(style, "u1")
            + encode(idx, "<u2" if len(x) <= 65535 else "<u4")
        )
        result = gzip.compress(data, compresslevel=7, mtime=0)
        print(f"{len(x)} vertices, {idx.size // 3} triangles, {len(result)} bytes")
        return result

    def strand(
        self,
        path,
        radius,
        tag,
        bone=0,
        *,
        edges=8,
        steps=24,
        depth=1.0,
        grad=None,
        uv=None,
    ):
        # Parallel-transport frame along a bend. The sweep parameter is
        # shared across the section for width, colour and bone weighting.
        def patch(u, v):
            s = v[:, 0]
            centres = path(s)
            along = unit(np.gradient(centres, axis=0))
            start = np.array(
                [0.0, 0.0, 1.0] if abs(along[0, 2]) < 0.91 else [0.0, 1.0, 0.0]
            )
            axis = np.empty_like(along)
            for k, w in enumerate(along):
                start = unit(start - np.dot(start, w) * w)
                axis[k] = start
            other = np.cross(along, axis)
            r = radius(v) if callable(radius) else radius
            return (
                centres[:, None, :]
                + (r * np.cos(u * TAU) * depth)[..., None] * axis[:, None, :]
                + (r * np.sin(u * TAU))[..., None] * other[:, None, :]
            )

        self.grid(edges, steps, patch, tag, bone, wrap=True, blend_to=grad, uv=uv)

    def ribbon(self, path, tag, bone=0, steps=26, blend_to=None):
        # Tangent instead of normal. The renderer expands the ribbon
        # perpendicular to the eye ray so its apparent width stays stable.
        across = np.linspace(0, 1, max(4, round(steps * self.scale)) + 1)
        p = path(across)
        d = unit(np.gradient(p, axis=0))
        aux = stack(across * 0, across, tag, bone, bone, 0)
        if blend_to is not None:
            aux[:, 4:6] = blend_to
        v = np.concatenate((p, d, aux, p * 0), axis=1)
        v = np.repeat(v, 2, axis=0)
        v[1::2, 6] = 1
        index = np.arange(len(p) - 1)[:, None] * 2 + [0, 1, 2, 2, 1, 3]
        self.sheets.append(Surface(v, index.reshape(-1, 3)))
