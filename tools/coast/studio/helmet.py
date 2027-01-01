"""Driver's lid. The stripes and paw curls are printed separately from the same
outlines as the July 7 identity drawing. Coordinates relative to the neck pivot.
"""

from jig import *


# Height, half breadth, tail, chin. The eye port sweeps away at the temples.
DOME = [
    (-0.146, 0.103, -0.082, 0.165),
    (-0.143, 0.116, -0.093, 0.173),
    (-0.133, 0.12, -0.105, 0.175),
    (-0.101, 0.125, -0.133, 0.179),
    (-0.077, 0.129, -0.151, 0.179),
    (-0.054, 0.134, -0.164, 0.172),
    (-0.036, 0.138, -0.169, 0.165),
    (-0.018, 0.141, -0.172, 0.156),
    (0.016, 0.142, -0.172, 0.141),
    (0.04, 0.141, -0.164, 0.132),
    (0.061, 0.135, -0.151, 0.119),
    (0.079, 0.126, -0.137, 0.106),
    (0.097, 0.114, -0.119, 0.09),
    (0.114, 0.095, -0.1, 0.068),
    (0.127, 0.074, -0.083, 0.046),
    (0.137, 0.045, -0.059, 0.02),
    (0.142, 0.024, -0.041, 0.002),
    (0.1437, 0.001, -0.021, -0.019),
]
breadth, tail, chin = functions(DOME)


def shell(a, z):
    s, c = sin(a), cos(a)
    # Narrow section under the chin and a generous occipital lobe.
    w = breadth(z)
    r = (chin(z) - tail(z)) * 0.5
    return V((w * s * (1 - 0.158 * max(0, c) ** 2 * smooth(-0.005, -0.086, z)), tail(z) + r * (1 + c), z))


def normal(a, z):
    da, dz = 0.001, 0.0002
    return unit((shell(a, z + dz) - shell(a, z - dz)).cross(shell(a + da, z) - shell(a - da, z)))


def coat(a, z, h=0.0009):
    return shell(a, z) + normal(a, z) * h


def band(name, mat, start, end, low, high, thickness=0.00095, n=30, k=3):
    def h(u, v):
        return mix(low(u), high(u), v)

    surface(
        name,
        mat,
        lambda a, v: coat(a, h(a, v), thickness),
        seq(n, start, end),
        k,
        norm=lambda a, v: normal(a, h(a, v)),
        flip=True,
        occlude=False,
    )


def side_emulsion():
    low = profile(
        (0, -0.116),
        (0.347, -0.131),
        (0.661, -0.114),
        (1.096, -0.098),
        (1.62, -0.091),
        (2.19, -0.084),
        (2.67, -0.069),
        (pi, -0.025),
    )
    accent = profile(
        (0.37, 0.0001),
        (0.773, 0.010),
        (1.18, 0.004),
        (1.625, 0.009),
        (2.068, 0.014),
        (2.811, 0.019),
        (pi, 0.021),
    )
    band("Lower sweep", SABLE, 0, pi, lambda a: -0.143, low, n=36, k=8)
    band("Wash", MINT, 0.37, pi, low, lambda a: low(a) + accent(a), n=36, k=4)
    band("Lower pinstripe", MINT, 0.26, pi, lambda a: -0.141, lambda a: -0.1375, 0.00161, k=1)
    band(
        "Flash",
        HELMET,
        0.777,
        2.322,
        lambda a: low(a) - 0.016 - 0.004 * sin(4 * a),
        lambda a: low(a) - 0.016 - 0.004 * sin(4 * a) + 0.0064 * sin(pi * (a - 0.777) / 1.545),
        0.00187,
        k=2,
    )
    arch = profile((0.622, 0.055), (1.175, 0.059), (1.746, 0.074), (2.32, 0.08), (2.867, 0.057), (pi, 0.05))
    band(
        "Temple",
        MINT,
        0.622,
        2.39,
        arch,
        lambda a: arch(a) + 0.023 * clamp(sin(pi * (a - 0.622) / 1.768)) ** 0.876,
        n=32,
        k=4,
    )
    band(
        "Underscore",
        SABLE,
        1.057,
        2.39,
        lambda a: arch(a) - 0.006 - 0.010 * sin(pi * (a - 1.057) / 1.333),
        lambda a: arch(a) - 0.006,
        k=3,
    )
    # Not paired dots. Three freckles in a small right-angle constellation.
    for a, z, r in [(0.716, -0.053, 0.00398), (0.817, -0.054, 0.00314), (0.732, -0.0644, 0.0036)]:
        circle("Chestnut freckle", CHESTNUT, coat(a, z, 0.0008), normal(a, z), r, 12, occlude=False)


def crown():
    # Two coachlines visible over the top of the cockpit protection.
    def path(x, z):
        a = atan2(x, sqrt(max(1e-9, breadth(z) ** 2 - x * x)))
        return a, z

    def inlay(name, mat, x0, x1, lo=0.038, hi=0.1423):
        def uv(t, z):
            s = smooth(0.056, 0.145, z)
            x = mix(x0, x1, t) * (1 - 0.944 * s)
            return path(x, z)

        surface(
            name,
            mat,
            lambda t, z: coat(*uv(t, z), 0.00105),
            4,
            seq(28, lo, hi),
            norm=lambda t, z: normal(*uv(t, z)),
            flip=True,
            occlude=False,
        )

    twins(inlay, "Overhead spear", MINT, 0.008, 0.048)
    twins(inlay, "Crown trim", SABLE, 0, 0.008, 0.041, 0.1423)


def ridge():
    # A softly rolled ceramic flange around the inlet. Tip pitches forward.
    x = unit((0.766, -0.643, 0))
    y = Z.cross(x)
    root = V((0.077, -0.039, 0.094))
    profile2d = curve(
        [
            (-0.064, -0.017),
            (-0.056, 0.012),
            (-0.026, 0.04),
            (-0.005, 0.073),
            (0.006, 0.079),
            (0.020, 0.0725),
            (0.039, 0.057),
            (0.057, 0.022),
            (0.066, -0.012),
            (0.043, -0.022),
            (-0.008, -0.02),
        ],
        3,
        True,
    )

    def cap(i, u):
        r, d = u
        a, b = profile2d[i]
        v = 0.024 + r * (b - 0.024)
        return root + x * (a * r + 0.002) + y * (d + 0.019 * sin(v * 21) + 0.003 * cos(a * 26)) + Z * v

    # Behind each ear is a fairing, forward face carries the pink insert.
    stages = [
        (0, -0.042),
        (0.28, -0.04),
        (0.66, -0.035),
        (0.9, -0.025),
        (0.98, -0.011),
        (1, 0.002),
        (0.988, 0.011),
        (0.92, 0.0165),
        (0.855, 0.016),
        (0.772, 0.0155),
        (0.722, 0.014),
        (0.66, 0.009),
        (0.5, 0.007),
        (0.22, 0.005),
        (0, 0.004),
    ]
    for i, j, mat in [(0, 8, HELMET), (8, 11, SABLE), (11, len(stages) - 1, EAR)]:
        surface(
            "Ear ridge",
            mat,
            cap,
            list(range(len(profile2d))),
            stages[i : j + 1],
            loop_u=True,
            uv=lambda k, v: (-1, 0),
        )
    ivory = [
        cap(j, (r, 0.01)) for j, r in [(3, 0.56), (4, 0.48), (5, 0.38), (6, 0.337), (7, 0.36), (8, 0.422)]
    ]
    strip("Petal", HELMET, ivory, y, lambda j, p: 0.004 * sin(pi * j / 5))


def eye_port():
    # Rim overlaps the shell. Iridium face has a continuous, curved reflection.
    bottom = profile(
        (0, -0.041),
        (0.68, -0.0416),
        (1.195, -0.042),
        (1.32, -0.037),
        (1.465, -0.029),
        (1.568, -0.017),
        (1.592, -0.003),
    )
    top = profile(
        (0, 0.046),
        (0.46, 0.044),
        (0.95, 0.03),
        (1.285, 0.025),
        (1.443, 0.031),
        (1.537, 0.025),
        (1.583, 0.014),
        (1.592, -0.0029),
    )

    def shield(a, z, h):
        return coat(a, z, h + 0.0018 * cos(a) + 0.003 * sin(pi * (z + 0.042) / 0.088))

    def insert(name, mat, end, lo, hi, h, k):
        def z(a, v):
            return mix(lo(abs(a)), hi(abs(a)), v)

        surface(
            name,
            mat,
            lambda a, v: shield(a, z(a, v), h),
            seq(54, -end, end),
            k,
            flip=True,
            uv=lambda a, v: (0.5 + 0.5 * a / end, v),
        )

    insert("Sight gasket", SEAL, 1.592, lambda a: bottom(a) - 0.0025, lambda a: top(a) + 0.0025, 0.004, 12)
    insert("Lip", SABLE, 1.592, bottom, top, 0.0052, 12)
    insert(
        "Iridium visor",
        VISOR,
        1.296,
        lambda a: bottom(a) + 0.005,
        lambda a: top(a) - 0.019 - 0.012 * smooth(0.95, 1.296, a),
        0.0064,
        10,
    )
    insert("Visor welt", MINT, 1.224, lambda a: top(a) - 0.0185, lambda a: top(a) - 0.0155, 0.0066, 2)

    # Hinges, tear-off pin and the little HANS anchorage.
    def hardware(a, z, r, h, mat):
        n = normal(a, z)
        p = coat(a, z, h)
        cylinder("Tattoo socket", mat, p - n * 0.007, p, r, 20, 0.001)
        return p, n

    def fittings():
        p, n = hardware(1.431, 0.012, 0.013, 0.011, HELMET)
        button("Pivot", p, n, 0.0081, SABLE, False)
        circle("Pivot dot", MINT, p + n * 0.0033, n, 0.0033, 10)
        p, n = hardware(1.205, -0.017, 0.009, 0.014, MINT)
        button("Film stud", p, n, 0.005, TI)
        p, n = hardware(2.326, -0.098, 0.016, 0.0075, HELMET)
        button("HANS post", p, n, 0.011, SABLE, False)
        cylinder("Pin", TI, p + n * 0.004, p + n * 0.011, 0.0062, 16, 0.0009)
        circle("Collet", MINT, p + n * 0.0115, n, 0.0051, 14)
        circle("Button", BLACK, p + n * 0.012, n, 0.0023, 12)

    twins(fittings)


# Crown kick above the exit slot. Stop the painted sweeps beneath
# this moulding. They previously broke through where it met the shell.
def lip(a, v):
    span = smooth(0.794, 0, abs(pi - a))
    top = coat(a, 0.078 + 0.011 * span, 0.0024)
    bottom = coat(a, 0.044 - 0.005 * span, 0.0019)
    p = mix(top, bottom, v)
    p -= Y * 0.035 * (v + 0.075 * sin(pi * v)) * span
    return p


def build():
    batch("Helmet")
    surface(
        "Carbon shell",
        HELMET,
        shell,
        seq(72, 0, tau),
        detail(DOME, 3),
        flip=True,
        loop_u=True,
        norm=normal,
        uv=lambda a, z: (1, 0),
    )
    circle("Crown cap", HELMET, (0, -0.020, 0.14371), Z, 0.0012, 16)
    tube("Bottom roll", SEAL, [shell(a, -0.144) for a in seq(60, 0, tau)], 0.005, 8, True)
    ellipsoid("Seal", CLOTH, (0, 0.022, -0.143), (0.114, 0.132, 0.018), 20, 6)
    twins(side_emulsion)
    crown()
    twins(ridge)
    eye_port()
    # Chin vent, two cross bars and a small projecting intake.
    for mat, end, h, l, t in [(SABLE, 0.557, 0.002, -0.14, -0.066), (SEAL, 0.428, 0.0032, -0.127, -0.078)]:
        band("Chin", mat, -end, end, lambda a: l, lambda a: t - 0.014 * smooth(0.25, 0, abs(a)), h, n=25, k=9)
    for z in [-0.1155, -0.104]:
        tube("Intake slat", MILK, [coat(a, z, 0.005) for a in seq(15, -0.405, 0.405)], 0.00185, 5)
    rib("Splitter", SABLE, (-0.049, 0.174, -0.086), (0.049, 0.174, -0.086), 0.014, 0.005)

    # Rear trailing edge, aft of the ear flanges.
    span = seq(34, pi - 0.78, pi + 0.78)
    surface("Crown blade", SABLE, lip, span, 5, face=Z)
    for a in [span[0], span[-1]]:
        surface(
            "Finial",
            SABLE,
            lambda t, v: mix(lip(a, v), shell(a, 0.078 - 0.034 * v), t),
            1,
            5,
            face=-X if a > pi else X,
        )

    def return_lip(a, v):
        return mix(lip(a, 1), shell(a, 0.032), v)
    surface("Air dam", HELMET, return_lip, span, 2, face=-Z)
    tube("Blade hem", MINT, [lip(a, 1) for a in span], 0.0021, 6)
    band("Outflow", SEAL, pi - 0.302, pi + 0.302, lambda a: 0.021, lambda a: 0.031, 0.0013, n=11, k=2)
    for a in seq(4, pi - 0.301, pi + 0.301):
        rib("Vent", SABLE, coat(a, 0.019), coat(a, 0.032), 0.0023, 0.0018, n=7)
    batch("Body")
