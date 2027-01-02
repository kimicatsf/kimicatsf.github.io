"""Kimi in fired porcelain, in millimetres.

Use the actual curves of his two irises, four glints, nose and six freckles.
Each layer is a separate raised glaze over the sculpted brow and muzzle.
"""

from math import asin, exp
import re
from xml.etree import ElementTree as xml
from jig import *
from controls import print_layer, SIGIL

EYES = 100
paths = [
    e.get("d")
    for e in xml.parse(Path(__file__).parents[3] / "assets/kimi-primary-color.svg").getroot()
    if e.get("d")
]


def curve_from_mark(path_id, segments):
    path = paths[path_id - 1]
    if set(re.findall("[a-zA-Z]", path)) != {"M", "C", "Z"}:
        raise ValueError(f"Reregister Kimi outline {path_id} after changing the primary artwork.")
    numbers = list(map(float, re.findall(r"-?\d+\.?\d*", path)))
    anchors = [
        V(((x - 187) * 0.147, 0, 103.45 + (78 - y) * 0.149)) for x, y in zip(numbers[::2], numbers[1::2])
    ]
    out = []
    for i in range(0, len(anchors) - 1, 3):
        a, b, c, d = anchors[i : i + 4]
        for t in seq(segments)[:-1]:
            u = 1 - t
            out.append(a * (u * u * u) + 3 * u * t * (b * u + c * t) + d * t * t * t)
    return out


def skull(a, b):
    # Wide at the temples and upper cheek, then a rounded chin.
    r = cos(b)
    z = EYES + 31.5 * sin(b)
    x = radius(z) * r * sin(a)
    y = -32.5 * r * cos(a)
    y -= lift(x, z) * smooth(0.51, 0.066, abs(a) / pi)
    return V((x, y, z))


def radius(z):
    return 41.87 - 6.44 * smooth(98, 75, z) - 2.88 * smooth(110, 129, z)


def lift(x, z):
    # Puffed whisker pads feather into the bridge, which is left open.
    def bump(x0, z0, u, v):
        return exp(-(((abs(x) - x0) / u) ** 2) - ((z - z0) / v) ** 2)

    return (
        5.46 * bump(0.17, 92, 6.3, 10.2)
        + 7.79 * bump(7.35, 85.6, 10.8, 7.94)
        + 6.41 * bump(1, 78.8, 11.71, 6.98)
        + 1.48 * bump(17.7, 103.6, 9.9, 9.4)
    )


def spot(x, z, d=0):
    b = asin(clamp((z - EYES) / 31.5, -0.999, 0.999))
    a = asin(clamp(x / (radius(z) * cos(b)), -0.999, 0.999))
    p = skull(a, b)
    p.y -= d
    return p


def bead(path_id, mat, detail=4, rings=3, ds=0, profile=0, edge=1):
    points = curve_from_mark(path_id, detail)
    middle = sum(points, V((0, 0, 0))) / len(points)

    def surface_at(i, t):
        x, _, z = mix(middle, points[i], t * edge)
        bulge = 0
        if path_id <= 10:
            # Matched glass lens, pearl glints. The pupil touches the rim.
            bulge = 2.077 * exp(-((abs(x) - 17.83) ** 2 + (z - 103) ** 2) / 70.7)
        elif path_id in (12, 16):
            bulge = 2.396 * exp(-(x * x + (z - 91) ** 2) / 25)
        return spot(x, z, bulge + ds + profile * (1 - t * t))

    surface(
        "Hand inlay",
        mat,
        surface_at,
        list(range(len(points) + 1)),
        seq(rings, 0.0001, 1),
        loop_u=True,
        face=-Y,
        occlude=False,
    )


def glaze():
    for s in (0, 5):
        bead(s + 1, GLAZE, 7, 5, 0.18)
        bead(s + 2, JADE, 7, 5, 0.413)
        bead(s + 3, GLAZE, 6, 5, 0.641)
        bead(s + 4, SNOW, 4, 3, 0.879, 0.371)
        bead(s + 5, SNOW, 3, 2, 0.894, 0.188)
    for i in range(17, 23):
        bead(i, CHESTNUT, 3, 2, 0.378, 0.126, 1.27)
    # Soft pink heart traced with sable. Two short strokes beneath.
    bead(12, GLAZE, 4, 5, 0.44, 0.17, 1.117)
    bead(12, BLUSH, 5, 5, 0.704, 0.214)
    bead(16, SNOW, 3, 2, 1.137, 0.085)
    for s in [-1, 1]:
        p = [
            spot(x * s, z, 0.977 + 2.34 * exp(-(x * x + (z - 91) ** 2) / 25))
            for x, z in [(5.1, 90.56), (4.47, 90.54), (3.94, 90.3), (3.21, 89.6)]
        ]
        tube("Nostril", GLAZE, curve(p, 3), 0.201, 5)

        # The mouth sits against the pads, with two separate whisker
        # strokes on each. These are not extra dots on the bridge.
        def line(name, mat, points, w):
            path = curve([spot(x * s, z, 0.253) for x, z in points], 3)
            profileTube(
                name,
                mat,
                [(p, w * (0.58 + 0.42 * sin(pi * j / (len(path) - 1)))) for j, p in enumerate(path)],
                7,
            )
            ellipsoid("Stroke tip", mat, path[-1], (w * 0.67,) * 3, 8, 5)

        line("Smile", GLAZE, [(0, 84.96), (1.9, 83.4), (3.89, 82.87), (5.3, 83), (6.12, 83.62)], 0.562)
        line(
            "Whisker",
            GLAZE,
            [(10.61, 87.2), (14.27, 87.93), (17.42, 88.03), (20.02, 87.81), (22.91, 87.15)],
            0.398,
        )
        line(
            "Whisker",
            GLAZE,
            [(10.92, 85.03), (14.1, 84.86), (16.54, 84.31), (18.5, 83.56), (20.5, 82.69)],
            0.367,
        )
    tube(
        "Philtrum", GLAZE, curve([spot(0, 86.78, 2.01), spot(0, 86, 0.48), spot(0, 84.91, 0.21)], 4), 0.54, 6
    )


def paint(s):
    # Register the joined stroke with the cheek, outside the eye.
    def flank(u, v):
        a = 0.822 + 1.057 * u
        b = 0.16 - 0.642 * v + 0.255 * u
        return skull(s * a, b) + V((s * sin(a) * 0.71, -cos(a) * 0.71, 0.3 * sin(b)))

    print_layer("Joined stripes", SIGIL, flank, s * X, 22, 10, UNDERGLAZE)
    for i in (0, 1):
        a0 = 2.097 + 0.124 * i

        def line(a, v):
            f = (a - a0) / (4.36 - a0)
            x = 0.106 + 0.26 * i - 0.076 * f
            x += 0.118 * sin(4.92 * f + i * 0.43) * f + 0.071 * (v * 2 - 1) * max(0, sin(pi * f)) ** 0.671
            ang = atan2(sin(x), cos(x) * sin(a))
            b = asin(-cos(x) * cos(a))
            return skull(s * ang, b) * 1.008 - Z * 0.8

        surface("Taper", FAWN if i else CHESTNUT, line, seq(30, a0, 4.36), 3, face=Z, occlude=False)
    # Warm rosettes with a slightly darker open centre.
    for a, b, k in [
        (0.805, 0.519, 0.11),
        (0.933, 0.369, 0.072),
        (1.81, 0.61, 0.135),
        (2.217, 0.321, 0.084),
        (2.17, 0.576, 0.09),
        (2.416, -0.37, 0.125),
        (2.66, -0.074, 0.143),
        (2.022, -0.515, 0.07),
    ]:
        for mat, scale, delta in [(FAWN, 1, 0.36), (CHESTNUT, 0.56, 0.55)]:

            def blot(t, r):
                m = k * r * scale * (0.997 + 0.113 * cos(3 * t))
                u = s * (a + m * cos(t))
                v = b + 0.77 * m * sin(t) + (1 - scale) * 0.048
                p = skull(u, v)
                return p + delta * unit(p - Z * EYES)

            mid = blot(0, 0)
            surface(
                "Dapple",
                mat,
                blot,
                seq(16, 0, tau),
                seq(2, 0.003, 1),
                loop_u=True,
                face=mid - Z * EYES,
                occlude=False,
            )


def rounded_ear(s):
    outline = curve(
        [
            (16, -4, 124),
            (22, -9, 131),
            (30, -12, 138),
            (37, -13, 141),
            (41, -12, 137),
            (41, -10, 128),
            (40, -8, 118),
            (36, -6, 110),
            (28, -8, 112),
            (23, -7, 117),
        ],
        3,
        True,
    )
    centre = V((32, -10, 125))

    def shell(name, mat, values):
        def point(i, j):
            r, h = values[j]
            p = mix(centre, outline[i], r) + h * Y
            p.x *= s
            return p

        surface(
            name,
            mat,
            point,
            list(range(len(outline) + 1)),
            list(range(len(values))),
            loop_u=True,
            flip=s == 1,
        )

    shell(
        "Outer ear", FAWN, [(0.001, 16), (0.63, 13), (0.88, 9.7), (1.04, 4.4), (1.066, 0.73), (0.98, -1.92)]
    )
    shell("Ear rim", PORCELAIN, [(0.98, -1.92), (0.89, -3.21), (0.771, -3.51), (0.67, -3.11), (0.59, -1.85)])
    shell("Inner ear", BLUSH, [(0.59, -1.85), (0.521, 0.1), (0.376, 1.38), (0.002, 1.69)])


def face():
    grid = seq(60, -pi, pi)
    heights = seq(18, -0.955, 0.484)
    v = seq(7, -pi / 2, -0.955)[:-1] + heights + seq(12, 0.484, pi / 2)[1:]
    surface("Porcelain", PORCELAIN, skull, grid, v, loop_u=True, face=-Y)
    glaze()
    for s in (-1, 1):
        paint(s)
        rounded_ear(s)
