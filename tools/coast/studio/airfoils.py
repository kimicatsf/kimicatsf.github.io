"""Wing profiles, planes, flaps, adjusters and end fences."""

from jig import *


# Nose radius and the short, clipped trailing edge are integrated into
# each airfoil. Place the adjustable elements on overlapping chords.
def element(name, mat, pos, x0, x1, thick, bow, count=20, nx=18):
    xs = seq(nx, x0, x1)

    def skin(x, t, sign):
        y, z = pos(x, t)
        e = sqrt(max(0, t))
        height = 4 * bow * t * (1 - t)
        gauge = thick * (1.4845 * e - 0.63 * t - 1.758 * t * t + 1.4215 * t**3 - 0.5075 * t**4)
        axisY, axisZ = pos(x, 0)
        endY, endZ = pos(x, 1)
        normal = unit(V((0, endZ - axisZ, axisY - endY)))
        return V((x, y, z + height)) + normal * (gauge * sign)

    # Continuous rolled nose, separate sharp cutoff.
    t = [0.5 - 0.5 * cos(pi * a) for a in seq(count)]
    knots = list(range(count * 2 + 1))

    def at(x, i):
        return skin(x, t[abs(i - count)], 1 if i > count else -1)

    # Register the crew word on both sides with its top towards the
    # wicker. Reverse the up-facing print to face the nose of the car.
    uv = None
    if mat == PLANE:
        uv = lambda x, i: (x, (1 if i > count else -1) * t[abs(i - count)])
    side = SABLE if mat == PLANE else mat
    surface(name, mat, at, xs, knots, flip=True, uv=uv)
    surface(name + " edge", side, lambda x, v: skin(x, 1, v), xs, [-1, 1], face=-Y)
    for x in (x0, x1):
        polygon(name + " rib", side, [at(x, i) for i in knots], X if x == x1 else -X)
    return skin


def chord(a, b, c, d):
    return lambda x, t: (mix(a, b, t), mix(c, d, t))


def lip(name, mat, skin, x0, x1, lo, hi, sign=1):
    def at(x, t):
        p = skin(x, mix(lo, hi, t), sign)
        q = skin(x, mix(lo, hi, t), -sign)
        return p + unit(p - q) * 0.00067

    surface(name, mat, at, seq(18, x0, x1), 4, face=Z * sign, occlude=False)


def front(x, t):
    q = abs(x) / 0.868
    up = smooth(0.15, 0.576, q)
    down = smooth(0.56, 1, q)
    edge = CAR.nose - 0.126 * q**2
    chord = 0.235 + 0.023 * up - 0.02 * down
    return edge - chord * t, 0.119 + 0.006 * up + 0.009 * down + (0.009 + 0.023 * up - 0.017 * down) * t


def front_half():
    def at(i, x, t):
        w = smooth(0.14, 0.49, x)
        f = smooth(0.495, 0.87, x)
        xx = x / 0.87
        leading = [2.539, 2.403, 2.27][i] - 0.093 * xx**2
        trailing = [2.374, 2.24, 2.113][i] - 0.084 * xx**2
        z0 = [0.157, 0.202, 0.249][i] + (0.008 + i * 0.009) * w - (0.008 + i * 0.007) * f
        z1 = [0.192, 0.236, 0.281][i] + (0.024 + i * 0.011) * w - (0.019 + i * 0.015) * f
        return mix(leading, trailing, t), mix(z0, z1, t)

    for j, (start, mat) in enumerate([(0.102, SABLE), (0.153, COAT), (0.186, SABLE)]):
        flap = element(
            "Front flap " + str(j + 1),
            mat,
            lambda x, t: at(j, x, t),
            start,
            0.864,
            0.018 - j * 0.002,
            -0.009,
            13,
        )
        if j == 0:
            lip("Painted leading line", MINT, flap, 0.16, 0.86, 0.07, 0.215)
        if j == 2:
            lip("Anti glare band", MINT, flap, 0.192, 0.865, 0.845, 0.95)
        for x in [start + 0.015, 0.603, 0.806]:
            a = V((x, *at(j, x, 0.37)))
            b = V((x, *at(j, x, 0.24))) - Z * 0.041
            rib("Link", TI, a + Z * 0.005, b, 0.008, 0.003, 8)
            if x == 0.603:
                button("Witness mark", a + Z * 0.01, Z, 0.004)
    # Serrated inner stalk has two visible adjustment pins.
    for j in range(3):
        x = [0.108, 0.154, 0.188][j]
        a = V((x, *at(j, x, 0.24)))
        b = V((x, *at(j, x, 0.86)))
        rib("Flap pivot", CARBON, a, b, 0.01, 0.003, 8, Z)
        cylinder("Flap pivot pin", AL, a - 0.008 * X, a + 0.008 * X, 0.0048, 8)
    end = [
        (2.619, 0.106),
        (2.617, 0.14),
        (2.536, 0.182),
        (2.419, 0.229),
        (2.338, 0.284),
        (2.265, 0.324),
        (2.078, 0.333),
        (2.044, 0.318),
        (2.036, 0.286),
        (2.028, 0.187),
        (2.014, 0.143),
        (2.025, 0.126),
        (2.193, 0.107),
        (2.43, 0.105),
    ]
    p = lambda y, z: V((0.863, y, z))
    outline = curve([p(y, z) for y, z in end], 3, True)
    roll_plate("Bow fence", AERO, outline, X, 0.016, 0.003)
    run(
        "Vane coachline",
        MINT,
        [(0.872, 2.609, 0.132), (0.872, 2.429, 0.127), (0.872, 2.208, 0.126), (0.872, 2.047, 0.142)],
        0.0036,
        5,
    )
    path = [
        (0.863, 2.605, 0.111),
        (0.867, 2.489, 0.115),
        (0.87, 2.265, 0.134),
        (0.873, 2.14, 0.163),
        (0.878, 2.036, 0.184),
    ]
    pts = curve(path, 4)
    surface(
        "Footplate",
        CARBON,
        lambda i, t: pts[i] + X * t * 0.028 + Z * 0.018 * t * t,
        list(range(len(pts))),
        6,
        face=Z,
    )
    # A city circuit kit. The front lip has two small flush projectors,
    # a daytime signature and an amber outer marker on either side.
    for i in range(2):
        p = V((0.825 - i * 0.052, 2.533, 0.166))
        cylinder("Race lamp", CARBON, p - Y * 0.084, p, 0.025, 16, 0.0015)
        cylinder("Bezel", TI, p, p + Y * 0.005, 0.022, 16, 0.0015)
        circle("Dark lens", LENS, p + Y * 0.0051, Y, 0.019, 18)
        center = p + Y * 0.0051
        lens = ellipsoid("Projector", BEAM, center, (0.0145, 0.009, 0.0145), 16, 7)
        lens.uv = [(0.5 + (v.x - center.x) / 0.029, 0.5 + (v.z - center.z) / 0.029) for v in lens.vertices]
    a = V((0.865, 2.543, 0.16))
    b = V((0.865, 2.446, 0.196))
    cylinder("Amber guide", MARKER, a, b, 0.0058, 6)
    tube("Run light", DRL, [(0.841, 2.545, 0.195), (0.828, 2.548, 0.198), (0.738, 2.557, 0.192)], 0.0039, 6)
    for y, z in [(2.42, 0.146), (2.27, 0.17), (2.154, 0.226), (2.061, 0.281)]:
        button("End pin", (0.871, y, z), X, 0.004)
    for i in range(2):
        roll_plate(
            "Slipper",
            CARBON,
            [
                (0.513 + i * 0.22, 2.586, 0.112),
                (0.513 + i * 0.22, 2.447, 0.081),
                (0.513 + i * 0.22, 2.291, 0.129),
            ],
            X,
            0.004,
            0.001,
        )


def upper(x, t, version=0):
    # The rear face carries an unbroken race wordmark.
    return mix(-1.853, -2.028, t), mix(0.746, 0.968, t) - 0.005 * (1 - t) * (
        1 - smooth(0.20, 0.49, abs(x))
    ) + version * 0.003


def wing_panel(x, t):
    return mix(-1.477, -1.815, t), mix(0.738, 0.773, t) + 0.018 * smooth(0.338, 0.547, abs(x)) * (1 - t)


def front_wing():
    batch("Body")
    main = element("Bow plane", CARBON, front, -0.866, 0.866, 0.029, -0.0048, 16, 42)
    lip("Bumper stripe", MINT, main, -0.86, 0.86, 0.026, 0.088)
    twins(front_half)


def rear_fence(version):
    w = jig.wing[0] - 0.008

    def p(y, z):
        return V((w, y, z))

    configs = [
        [
            (-1.42, 0.963),
            (-1.541, 0.978),
            (-1.956, 0.986),
            (-2.034, 0.982),
            (-2.047, 0.963),
            (-2.045, 0.761),
            (-2.018, 0.698),
            (-1.89, 0.536),
            (-1.81, 0.436),
            (-1.664, 0.424),
            (-1.644, 0.469),
            (-1.605, 0.583),
            (-1.524, 0.681),
            (-1.413, 0.738),
            (-1.390, 0.784),
            (-1.389, 0.931),
        ],
        [
            (-1.452, 0.932),
            (-1.625, 0.986),
            (-2.037, 0.977),
            (-2.045, 0.956),
            (-2.045, 0.725),
            (-2.022, 0.671),
            (-1.857, 0.51),
            (-1.819, 0.428),
            (-1.771, 0.406),
            (-1.589, 0.449),
            (-1.557, 0.582),
            (-1.44, 0.693),
            (-1.413, 0.758),
            (-1.421, 0.91),
        ],
        [
            (-1.475, 0.944),
            (-1.812, 0.984),
            (-2.026, 0.988),
            (-2.044, 0.961),
            (-2.043, 0.719),
            (-1.978, 0.665),
            (-1.878, 0.587),
            (-1.779, 0.429),
            (-1.667, 0.435),
            (-1.59, 0.645),
            (-1.47, 0.685),
            (-1.433, 0.728),
            (-1.453, 0.899),
        ],
        [
            (-1.673, 0.983),
            (-2.035, 0.987),
            (-2.045, 0.968),
            (-2.037, 0.788),
            (-2.002, 0.725),
            (-1.882, 0.539),
            (-1.756, 0.392),
            (-1.571, 0.534),
            (-1.454, 0.699),
            (-1.422, 0.872),
            (-1.453, 0.927),
            (-1.599, 0.968),
        ],
    ]
    qs = configs[version]
    outline = curve([p(y, z) for y, z in qs], 3, True)
    roll_plate("Stern fence", AERO, outline, X, 0.016, 0.003)
    if version == 0:
        run(
            "Feather edge",
            MINT,
            [
                (w + 0.008, -1.411, 0.894),
                (w + 0.008, -1.431, 0.943),
                (w + 0.008, -1.568, 0.957),
                (w + 0.008, -2.012, 0.965),
            ],
            0.0041,
            7,
        )
    # Recessed end strip, nine LED segments and cover on the trailing edge.
    for z in [0.736, 0.952]:
        button("Flap socket", p(-1.997, z) + X * 0.008, X, 0.007, TI)
    block("End light socket", SEAL, (w, -2.043, 0.842), (0.029, 0.023, 0.194), 0.0055, 2)
    block("End light lens", RED_LENS, (w, -2.054, 0.842), (0.022, 0.005, 0.178), 0.0022)
    for i in range(9):
        z = 0.765 + i * 0.019
        polygon(
            "Marker array",
            TAIL,
            [
                V((w + x, -2.057, z + h))
                for x, h in [
                    (-0.0085, -0.004),
                    (-0.006, -0.006),
                    (0.006, -0.006),
                    (0.0085, -0.004),
                    (0.0085, 0.004),
                    (0.006, 0.006),
                    (-0.006, 0.006),
                    (-0.0085, 0.004),
                ]
            ],
            -Y,
        )
    for y, z in [(-1.541, 0.759), (-1.786, 0.811), (-1.786, 0.84), (-1.901, 0.899)]:
        button("Locking pin", p(y, z) + X * 0.008, X, 0.0045)
    # Slotted vanes ahead of the letter face and a swept heel channel.
    if version in (0, 1):
        for j in range(3):
            a = V((w, -1.49 - 0.011 * j, 0.759 + j * 0.048))
            b = a + V((0, 0.137, -0.005 * j))
            rib("Forward lip", SABLE, a, b, 0.0064, 0.0075, 7, Z)
            cylinder("Lip light", MINT, a + 0.006 * X, b + 0.006 * X, 0.0029, 6)
    for y, z in [(-1.693, 0.499), (-1.72, 0.571)]:
        button("End stay pin", p(y, z) + X * 0.008, X, 0.0055)
    rib("End stay", CARBON, p(-1.716, 0.513), (0.215, -1.743, 0.331), 0.023, 0.008)


def tail(version=0):
    lower = element("Main plane", SABLE, wing_panel, -0.537, 0.537, 0.044, -0.024, 21, 26)
    lip("Negative edge", MINT, lower, -0.534, 0.534, 0.037, 0.112)
    flap = element(
        "Upper flap", PLANE, lambda x, t: upper(x, t, version), -0.537, 0.537, 0.028, -0.008, 14, 24
    )
    lip("Sea line", MINT, flap, -0.533, 0.533, 0.913, 0.974, -1)
    lip("Counter line", MINT, flap, -0.532, 0.532, 0.91, 0.974, 1)
    # The trailing edge ends in a fine vertical wicker.
    block("Wicker", CARBON, (0, -2.027, 0.965), (1.077, 0.004, 0.009), 0.0012)
    twins(rear_fence, version)
    return flap


def support():
    coords = [
        (-1.294, 0.262),
        (-1.381, 0.484),
        (-1.479, 0.695),
        (-1.492, 0.741),
        (-1.574, 0.755),
        (-1.744, 0.765),
        (-1.761, 0.713),
        (-1.73, 0.659),
        (-1.615, 0.421),
        (-1.644, 0.283),
    ]
    roll_plate("Wing stay", CARBON, [(0.115, y, z) for y, z in coords], X, 0.022, 0.007)
    roll_plate(
        "Bracket",
        TI,
        [(0.126, -1.491, 0.724), (0.126, -1.657, 0.714), (0.126, -1.584, 0.652)],
        X,
        0.003,
        0.001,
    )
    for y in [-1.537, -1.611]:
        button("Anchor bolt", (0.129, y, 0.705), X, 0.009)
    rib("Gusset", CARBON, (0.116, -1.454, 0.639), (0.248, -1.671, 0.771), 0.012, 0.008)


def build():
    front_wing()
    batch("Body")
    twins(support)
    element("Beam wing", CARBON, chord(-1.67, -1.827, 0.288, 0.355), -0.526, 0.526, 0.021, -0.009, 12, 6)
    batch("Wing")
    tail()
    batch("Body")
