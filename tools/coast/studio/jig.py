"""Shared build dimensions and surfacing tools for the Formula 77 single-seater."""

from math import copysign
import json
from pathlib import Path
from types import SimpleNamespace
import sys
from shape import *
from finish import *


jig = json.loads(
    Path(sys.argv[sys.argv.index("--spec") + 1]).read_text(), object_hook=lambda d: SimpleNamespace(**d)
)
CAR = jig.car
FRONT, REAR = jig.front, jig.rear
HUB = V(jig.rim)
HEAD = V(jig.helmet)
MIRROR_BASE = V(jig.mirror)


def signpow(v, n):
    return copysign(abs(v) ** n, v)


def functions(rows):
    d, *columns = zip(*rows)
    return tuple(profile(*zip(d, c)) for c in columns)


def detail(rows, n=3):
    return [x for a, b in zip(rows, rows[1:]) for x in seq(n, a[0], b[0])[:-1]] + [rows[-1][0]]


def cut_stations(name, mat, p, rows, count=32, refine=2, cap=False, **kw):
    """Loft section rings in +Y, sine to the right, cosine up."""
    ys = detail(rows, refine)
    angles = seq(count, 0, tau)
    out = surface(name, mat, p, angles, ys, loop_u=True, **kw)
    if cap:
        for end, z in ((ys[-1], 1), (ys[0], -1)):
            ring = [p(a, end) for a in angles[:-1]]
            if z < 0:
                ring.reverse()
            patch(name + " bulkhead", mat, ring, [tuple(range(count))], [Y * z] * count)
    return out


def section(rows, n=0.69):
    w, base, top = functions(rows)

    def at(a, y):
        h, l = top(y), base(y)
        return V((w(y) * signpow(sin(a), n), y, (l + h) * 0.5 + signpow(cos(a), n) * (h - l) * 0.5))

    return at


def run(name, mat, points, r=0.003, n=6, steps=4, closed=False, **kw):
    return tube(name, mat, curve(points, steps, closed), r, n, closed, **kw)


def stitch(name, mat, path, gap=0.007, length=0.004, r=0.00049, n=4):
    start = 0
    for a, b in zip(path, path[1:]):
        a, b = V(a), V(b)
        seg = b - a
        while start < seg.length:
            p = a + seg.normalized() * start
            cylinder(name, mat, p, p + seg.normalized() * length, r, n, closed=False)
            start += gap
        start -= seg.length


def button(name, p, axis, size=0.008, mat=TI, slot=True):
    v = unit(axis)
    p = V(p)
    cylinder(
        name + " ferrule", BLACK, p - v * size * 0.15, p + v * size * 0.19, size * 1.17, 10, closed=False
    )
    cylinder(name, mat, p, p + v * size * 0.31, size, 10, closed=False)
    circle(name, mat, p + v * size * 0.31, v, size)
    if slot:
        circle(name + " socket", SEAL, p + v * size * 0.37, v, size * 0.5, 6)


def rib(name, mat, a, b, depth=0.023, thick=0.011, n=10, guide=Y, **kw):
    a, b = V(a), V(b)
    u = unit(b - a)
    h = unit(u.cross(guide))
    x = h.cross(u)

    def at(angle, t):
        return a + (b - a) * t + depth * x * cos(angle) + thick * h * sin(angle) * (0.81 + 0.19 * cos(angle))

    return surface(name, mat, at, seq(n, 0, tau), 1, loop_u=True, **kw)


def polygon(name, mat, points, axis):
    p = list(map(V, points))
    normal = sum((a.cross(b) for a, b in zip(p, p[1:] + p[:1])), V((0, 0, 0)))
    if normal.dot(axis) < 0:
        p.reverse()
    return patch(name, mat, p, [tuple(range(len(p)))], [axis] * len(p))


def roll_plate(name, mat, outline, axis, width, r=0.002, steps=2):
    """Thin plate with radiused edge on both sides. Planar concave outline."""
    n = unit(axis)
    contour = list(map(V, outline))
    if (contour[0] - contour[-1]).length < 1e-6:
        contour.pop()
    v = sum((a.cross(b) for a, b in zip(contour, contour[1:] + contour[:1])), V((0, 0, 0)))
    if v.dot(n) < 0:
        contour.reverse()
    r = min(width * 0.49, r)
    # Centre the bevel inside the edge curve.
    count = len(contour)
    edge = []
    for j, a in enumerate(contour):
        h = unit(a - contour[j - 1])
        k = unit(contour[(j + 1) % count] - a)
        edge.append(unit(h + k).cross(n))
    for sign in (-1, 1):
        cap = [p + sign * 0.5 * width * n - e * r for p, e in zip(contour, edge)]
        polygon(name, mat, cap, sign * n)
    samples = seq(steps, -pi / 2, 0) + seq(steps, 0, pi / 2)
    indices = list(range(len(samples)))

    def at(j, i):
        a = samples[i]
        return (
            contour[j]
            + r * (cos(a) - 1) * edge[j]
            + n * ((width * 0.5 - r) * (-1 if i <= steps else 1) + r * sin(a))
        )

    return surface(
        name + " rolled edge",
        mat,
        at,
        list(range(count + 1)),
        indices,
        norm=lambda j, i: cos(samples[i]) * edge[j] + sin(samples[i]) * n,
        loop_u=True,
    )


def strip(name, mat, path, out, width, depth=0):
    """A flush coachline, with arbitrary normals and variable width."""
    points = list(map(V, path))
    normals = [unit(out(j, p) if callable(out) else out) for j, p in enumerate(points)]

    def at(j, i):
        p = points[j]
        d = unit(points[min(j + 1, len(points) - 1)] - points[max(0, j - 1)])
        w = width(j, p) if callable(width) else width
        return p + normals[j] * depth + unit(normals[j].cross(d)) * ((i - 0.5) * w)

    return surface(name, mat, at, list(range(len(points))), 1, norm=lambda j, v: normals[j], occlude=False)


def angle(a, p):
    # A superellipse can cover a quarter of a flank in a single angular
    # step. Interpolate in polar space, then map back to its parameter.
    if a == 0 or a == pi or a == tau:
        return a
    r = atan2(signpow(sin(a), p), signpow(cos(a), p))
    return r + tau if r < 0 else r


def ringline(name, rows, point, bands, steps=3, chart=None, exponent=1):
    """Colour breaks sharing an edge and the same highlight normal."""
    ys = detail(rows, steps)

    def ring_normal(a, y):
        return unit(
            (point(a + 0.0007, y) - point(a - 0.0007, y)).cross(point(a, y + 0.0003) - point(a, y - 0.0003))
        )

    a0 = lambda y: 0
    for mat, a1, n in bands:
        hi = a1 if callable(a1) else lambda y: a1

        def theta(t, y):
            lo, top = a0(y), hi(y)
            if exponent == 1:
                return mix(lo, top, t)
            if t == 0:
                return lo
            if t == 1:
                return top
            return angle(mix(angle(lo, exponent), angle(top, exponent), t), 1 / exponent)

        surface(
            name,
            mat,
            lambda t, y: point(theta(t, y), y),
            n,
            ys,
            norm=lambda t, y: ring_normal(theta(t, y), y),
            uv=(lambda t, y: chart(theta(t, y), y)) if chart else None,
        )
        a0 = hi if callable(a1) else lambda y, val=a1: val
