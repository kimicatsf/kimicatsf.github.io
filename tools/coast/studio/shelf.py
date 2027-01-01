"""Hand-painted dash ornament. Model the clay casting in millimetres.
The upper part rocks on the collar. Its centre of rotation is also
defined in coast/core/bobble.mjs in exported vehicle coordinates.
"""

from jig import *
from controls import transfer, NUMBER77
from porcelain import face, EYES

BASE = V(jig.charm)
HINGE = V((0, 0, 66))


def plinth():
    # The rubber wedge conforms to the rake of the flocked shelf.
    cylinder("Foot", SEAL, (0, 0, -12), (0, 0, 10), 38, 24, 1.2)
    cylinder("Gold edge", HONEY, (0, 0, 9), (0, 0, 13), 38.4, 28, 1.2)
    cylinder("Lacquer", GLAZE, (0, 0, 10.8), (0, 0, 16), 37.8, 32, 2)
    cylinder("Velvet", JADE, (0, 0, 15), (0, 0, 17.6), 35.6, 28, 1.1)
    # Small haunches and a pair of paws planted on the velvet.
    ellipsoid("Chest", PORCELAIN, (0, 3, 39), (22.8, 19.8, 24), 24, 12)
    ellipsoid("Bib", SNOW, (0, -8, 37), (16, 10.2, 18.5), 16, 9)
    for s in (-1, 1):
        ellipsoid("Back foot", FAWN, (s * 19, 3, 27), (11.2, 12, 11.5), 14, 9)
        ellipsoid(
            "Foreleg",
            PORCELAIN,
            (s * 12, -9, 38),
            (7.5, 9, 16),
            14,
            10,
            rotation=Matrix.Rotation(-0.21, 3, "X"),
        )
        for r in (30, 35):
            tube(
                "Tabby cuff",
                FAWN,
                curve(
                    [
                        (s * 18, -10, r - 2),
                        (s * 16.8, -16, r),
                        (s * 13.2, -18.4, r + 1),
                        (s * 9, -17, r + 1.8),
                    ],
                    3,
                ),
                1.3,
                6,
            )
        ellipsoid("Mitten", SNOW, (s * 11.6, -16, 22.5), (9.6, 10.4, 7.25), 16, 9)
        for j in (-1, 1):
            tube(
                "Toe seam",
                FAWN,
                curve(
                    [
                        (s * 11.6 + 3 * j, -25.1, 19.4),
                        (s * 11.6 + 3 * j, -25.93, 22),
                        (s * 11.6 + 3 * j, -25.21, 24.6),
                        (s * 11.6 + 3 * j, -23.68, 26),
                    ],
                    2,
                ),
                0.47,
                5,
            )
    # Between the rear paws, curl the ringed tail around the right haunch.
    path = curve(
        [
            (0, 14, 24),
            (12, 19, 25),
            (25, 15, 25),
            (31, 0, 24),
            (31, -8, 27),
            (27, -11, 34),
            (27, -9, 41),
            (30, -5, 44),
        ],
        3,
    )
    shank = tube("Tail", PORCELAIN, path, 5, 12)
    bands = {CHESTNUT: [], FAWN: [], PORCELAIN: []}
    for i, f in enumerate(shank.faces):
        row = i // 12
        mat = CHESTNUT if row in (8, 13, 17) else FAWN if row >= 19 else PORCELAIN
        bands[mat].append(f)
    shank.faces = bands[PORCELAIN]
    for mat in (CHESTNUT, FAWN):
        patch("Tail ring", mat, shank.vertices, bands[mat], shank.normals)
    ellipsoid("Tail tip", FAWN, path[-1], (5, 5, 5), 12, 6)
    # Two sevens on the little medallion.
    cylinder("Band edge", GLAZE, (0, 1, 51), (0, 1, 60), 20.25, 22, 2)
    cylinder("Ribbon", JADE, (0, 1, 51.7), (0, 1, 59.3), 20.56, 24, 1.1)
    tube("Bail", HONEY, [(2.2 * cos(a), -20, 52 + 3.7 * sin(a)) for a in seq(16, 0, tau)[:-1]], 0.9, 6, True)
    cylinder("Tag", HONEY, (0, -20, 44.5), (0, -23, 44.5), 8.5, 20, 1)
    circle("Inset", GLAZE, (0, -23.17, 44.5), -Y, 7, 22)
    transfer("Birthday", NUMBER77, (0, -23.53, 44.5), 11.5, 6.5)
    cylinder("Swivel", SEAL, (0, 0, 57), (0, 0, 72), 8, 12)
    tube("Spring", TI, [(9 * cos(a), 9 * sin(a), 59 + 0.39 * a) for a in seq(64, 0, tau * 5)], 1.14, 6)


def lucky():
    start = len(parts)
    batch("Lucky")
    plinth()
    batch("Kitten")
    face()
    yaw = Matrix.Rotation(-0.67, 3, "Z")
    tilt = Matrix.Rotation(-0.42, 3, "X") @ Matrix.Rotation(-0.261, 3, "Y")
    pivot = V((0, 0, EYES))
    for piece in parts[start:]:
        if piece.group == "Kitten":
            piece.vertices = [pivot + tilt @ (p - pivot) for p in piece.vertices]
            piece.normals = [tilt @ n for n in piece.normals]
        piece.vertices = [BASE + 0.001 * jig.charmScale * (yaw @ p) for p in piece.vertices]
        piece.normals = [yaw @ n for n in piece.normals]
    batch("Body")


def build():
    lucky()
