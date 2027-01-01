"""Staggered mixed-surface tyres, split-spoke rims and inboard calipers."""

from jig import *

O = (0, 0, 0)


def radial(r, angle, x):
    return V((x, r * cos(angle), r * sin(angle)))


def ring(name, mat, r, x, g, n=64, m=5):
    lathe(name, mat, O, X, [(r + g * cos(t), x + g * sin(t)) for t in seq(m, 0, tau)], n)


def tire(ax):
    half = ax.width * 0.5
    r = ax.free
    # A shallow crown flowing into the rounded shoulder. Channels are
    # cut into the casing instead of popping outside its free radius.
    wall = [
        (0.17, -0.834),
        (0.18, -0.927),
        (0.197, -0.973),
        (0.222, -0.987),
        (r - 0.055, -1),
        (r - 0.036, -0.985),
        (r - 0.021, -0.95),
        (r - 0.01, -0.895),
        (r - 0.0045, -0.812),
        (r - 0.003, -0.754),
    ]
    groove = []
    for x in [-0.443, 0, 0.443]:
        g = 0.0046 / half
        h = r - 0.0035 * x * x
        groove.extend(
            [
                (h, x - g * 1.15),
                (h - 0.00089, x - g),
                (h - 0.0059, x - g * 0.652),
                (h - 0.0059, x + g * 0.652),
                (h - 0.00089, x + g),
                (h, x + g * 1.15),
            ]
        )
    lathe(
        "K-14 casing",
        TIRE,
        O,
        X,
        [(h, half * t) for h, t in wall + groove + [(h, -t) for h, t in wall[::-1]]],
        64,
    )
    ring("Bead protector", TIRE, 0.193, half * 0.965, 0.00231, 64, 4)
    ring("Mould line", TIRE, r - 0.033, half * 0.982, 0.00173, 64, 4)
    ring("Component trace", MINT, 0.201, half * 0.979, 0.00195, 72, 4)
    # Asymmetric edge sipes break up the moving silhouette. More subtle
    # at speed once the rolling shutter integrates several orientations.
    for j in range(34):
        for side in (-1, 1):
            t = (j + 0.218 * side) * tau / 34

            def mark(u, v):
                z = 0.492 + 0.259 * v
                return radial(
                    r + 0.00065 - 0.00357 * z * z, t + 0.033 * v * side + 0.0048 * (u - 0.5), half * side * z
                )

            surface("Sipe", SEAL, mark, 1, 3, face=radial(1, t, 0), occlude=False)
    for i in range(14):
        p = radial(r - 0.032, (i + 0.5) * tau / 14, half * 0.984)
        circle("Depth gauge", BLACK, p + 0.0017 * X, X, 0.0026, 5)


def spoke(ax, angle, arm, style=0):
    # Relief tapers to a Y joint. Keep the number and toe of each fork
    # distinct on the rivals. The six-fork version follows the brand car.
    h = ax.width * 0.5 - 0.013
    if arm == 0:
        stations = [
            (0.037, 0, h - 0.012, 0.015),
            (0.053, 0, h - 0.023, 0.014),
            (0.083, 0.029 * (style == 1), h - 0.019, 0.011),
            (0.096, 0.044 * (style == 1), h - 0.014, 0.009),
        ]
    else:
        sweep = [0.223, 0.104, 0.173, 0.154][style] * arm
        curve0 = [0, 0.179, -0.121, 0.051][style]
        stations = [
            (0.076, 0.018 * arm + 0.034 * (style == 1), h - 0.026, 0.0073),
            (0.097, 0.061 * arm + curve0 * 0.337, h - 0.015, 0.0075),
            (0.141, 0.785 * sweep + curve0 * 0.68, h - 0.007, 0.0058),
            (0.16, sweep + curve0, h - 0.004, 0.0053),
            (0.169, sweep + curve0, h - 0.004, 0.009),
        ]
    shape = [
        (-1, -0.016),
        (-1, -0.002),
        (-0.61, 0),
        (0.642, 0.0005),
        (1, -0.002),
        (1, -0.016),
        (0.671, -0.021),
        (-0.72, -0.021),
    ]

    def face(i, j):
        r, t, x, w = stations[j]
        a, d = shape[i]
        return radial(r, angle + t + a * w / r, x + d)

    surface(
        "Forged spoke",
        RIM,
        face,
        list(range(len(shape) + 1)),
        list(range(len(stations))),
        loop_u=True,
        flip=True,
    )


def spider(ax, style=0):
    for i in range([6, 5, 7, 8][style]):
        t = tau * i / [6, 5, 7, 8][style]
        for j in (0, -1, 1):
            spoke(ax, t, j, style)


def wheel(ax):
    h = ax.width * 0.5 - 0.013
    # Inner bead and outer bead capture the carcass. A contrasting line
    # of machining runs around the edge of the dark barrel.
    lathe(
        "Barrel",
        BLACK,
        O,
        X,
        [
            (0.166, h - 0.002),
            (0.161, h - 0.022),
            (0.16, 0.022),
            (0.162, -h + 0.011),
            (0.166, -h - 0.003),
            (0.175, -h - 0.003),
        ],
        48,
    )
    lathe(
        "Bead seat",
        RIM,
        O,
        X,
        [
            (0.172, h - 0.024),
            (0.18, h - 0.008),
            (0.183, h - 0.002),
            (0.182, h + 0.003),
            (0.177, h + 0.005),
            (0.17, h + 0.004),
            (0.166, h + 0.001),
            (0.164, h - 0.009),
            (0.167, h - 0.02),
        ],
        64,
    )
    ring("Turned lip", AL, 0.178, h + 0.004, 0.00177)
    ring("Enamel lip", SABLE, 0.172, h + 0.004, 0.00212)
    ring("Garter", AL, 0.176, -h - 0.001, 0.0031, 48, 4)
    # Only the wheel and swept friction surface rotate. A centre locking
    # nut, keyed drive pegs, stem and safety pin finish the outside face.
    t = ax.width * 0.5 - 0.093
    face = t + CAR.rotorWidth * 0.5
    cylinder(
        "Vented rotor", DISC, (t - CAR.rotorWidth * 0.5, 0, 0), (face, 0, 0), CAR.rotor * 0.5, 56, 0.0017
    )
    for k in range(2):
        ring("Rotor score", TI, 0.103 + 0.026 * k, face, 0.00062, 44, 3)
    for j in range(13):
        for k in range(2):
            p = radial(0.096 + 0.027 * k, tau * (j + 0.23 * k) / 13, face + 0.0007)
            circle("Through drilling", BLACK, p, X, 0.0033, 6)
    cylinder("Rotor hat", BUCKLE, (face - 0.001, 0, 0), (face + 0.009, 0, 0), 0.084, 28, 0.002)
    for j in range(9):
        p = radial(0.069, j * tau / 9, face + 0.011)
        circle("Bobbin", TI, p, X, 0.006, 7)
    cylinder("Spider boss", RIM, (face + 0.008, 0, 0), (h - 0.009, 0, 0), 0.049, 28, 0.005)
    cylinder("Centre seat", BLACK, (h - 0.011, 0, 0), (h - 0.004, 0, 0), 0.038, 24)
    cylinder("Wheel nut", BRONZE, (h - 0.005, 0, 0), (h + 0.004, 0, 0), 0.031, 12, 0.0016)
    circle("Axle hole", SEAL, (h + 0.0047, 0, 0), X, 0.021, 18)
    ring("Nut retainer", MINT, 0.0234, h + 0.005, 0.00198, 24, 5)
    cylinder("Safety pin", TI, (h + 0.006, -0.008, -0.024), (h + 0.006, 0.008, 0.024), 0.002, 6)
    stem = radial(0.164, 2.893, h - 0.006)
    cylinder("Stem", BLACK, stem, stem + X * 0.007, 0.005, 8)
    spider(ax)


def brake(ax):
    t = ax.width * 0.5 - 0.093
    cylinder("Hub carrier", BUCKLE, (-ax.width * 0.5 - 0.042, 0, 0), (t - 0.004, 0, 0), 0.054, 16)
    block("Outer upright", TI, (-ax.width * 0.5 - 0.016, 0, 0), (0.044, 0.081, 0.252), 0.013)
    pos = -1 if ax == FRONT else 1
    # A radial caliper with a pair of pistons, pad pins, stainless hard
    # line and a cold-air collector cantilevered off the upright.
    spin = Matrix.Rotation(-0.12 * pos, 3, "X")
    q = V((t, pos * 0.116, 0.012))
    block("Caliper", CALIPER, q, (0.069, 0.056, 0.132), 0.015, 2, rotation=spin)
    for j in [-1, 1]:
        p = q + V((0.032, -pos * 0.006, 0.037 * j))
        cylinder("Piston", RED, p, p + 0.007 * X, 0.018, 12, 0.002)
        cylinder("Bleeder", TI, p + 0.007 * X, p + 0.012 * X, 0.004, 6)
    p = q + V((-0.018, 0, 0.043))
    run(
        "Hard line",
        BRONZE,
        [p, p + Z * 0.036, p + V((-0.055, -0.011, 0.051)), (-0.138, 0.024, 0.083)],
        0.0035,
        n=5,
    )
    x = -ax.width * 0.5 - 0.057
    h = 0.019 if ax == FRONT else -0.034
    block("Brake scoop", CARBON, (x, 0.072, h), (0.071, 0.096, 0.088), 0.015, 2)
    block("Duct", GRILLE, (x, 0.12, h), (0.057, 0.003, 0.071), 0.0012)
    for j in (-1, 0, 1):
        rib(
            "Splitter",
            TI,
            (x - 0.024, 0.122, h + 0.018 * j),
            (x + 0.024, 0.122, h + 0.018 * j),
            0.004,
            0.0011,
            6,
        )
    rib("Brake outlet", BLACK, (x, 0.063, h), (-0.066, 0.031, 0), 0.044, 0.039, 12)


def build():
    for ax, spin, carrier in [(FRONT, "Wheel", "Brake"), (REAR, "Drive", "DriveBrake")]:
        batch(spin)
        tire(ax)
        wheel(ax)
        batch(carrier)
        brake(ax)
    batch("Body")
