"""Keel, front crash cone, cockpit rim and exposed composite floor."""

from jig import *

# The closing ring is forward of the front axle. A narrow beak hangs
# above the centre of the wing, bolted to the plane by two pylons.
RIDGE = [
    (0.704, 0.264, 0.128, 0.604),
    (0.791, 0.25, 0.137, 0.593),
    (1.035, 0.212, 0.201, 0.56),
    (1.354, 0.185, 0.257, 0.534),
    (1.594, 0.168, 0.259, 0.513),
    (1.79, 0.164, 0.233, 0.482),
    (1.978, 0.159, 0.192, 0.42),
    (2.174, 0.152, 0.153, 0.334),
    (2.38, 0.137, 0.14, 0.255),
    (2.551, 0.115, 0.136, 0.208),
    (2.621, 0.098, 0.138, 0.192),
    (2.655, 0.075, 0.141, 0.184),
    (2.671, 0.043, 0.145, 0.178),
    (2.676, 0.012, 0.156, 0.169),
]
prow = section(RIDGE, 0.684)
breadth, bottom, top = functions(RIDGE)
# Chassis walls are open to the cockpit. The front and back edges of
# the aperture roll into the padded liner instead of blanking the well.
MONO = [
    (-0.91, 0.199, 0.091, 0.341),
    (-0.632, 0.253, 0.084, 0.482),
    (-0.255, 0.285, 0.079, 0.564),
    (-0.095, 0.303, 0.081, 0.648),
    (0.022, 0.312, 0.082, 0.657),
    (0.207, 0.312, 0.082, 0.622),
    (0.338, 0.307, 0.085, 0.591),
    (0.49, 0.29, 0.09, 0.578),
    (0.616, 0.277, 0.107, 0.597),
    (0.704, 0.264, 0.128, 0.604),
]
width, low, high = functions(MONO)


def nose_half():
    tint = lambda y: 1.095 + 0.37 * smooth(0.916, 1.86, y) - 0.28 * smooth(2.36, 2.678, y)
    ringline(
        "Crash cone",
        RIDGE,
        prow,
        [
            (COAT, tint, 10),
            (MINT, lambda y: tint(y) + 0.234, 3),
            (SABLE, lambda y: tint(y) + 0.483, 3),
            (CARBON, pi, 11),
        ],
    )
    # Joint lines, two catches and an access cover over the dampers.
    for y in [1.228, 2.531]:
        part = [prow(a, y) for a in seq(32, 0, pi)]
        tube("Bonding strip", BLACK, part, 0.00135, 5)
    for y in [0.946, 1.661]:
        p = prow(0.81, y)
        button("Quarter turn latch", p, (0.42, 0.14, 1), 0.008)
    for y in [1.256, 1.315]:
        p = prow(1.364, y)
        button("Nose lock", p, (1, 0.14, 0.2), 0.012)
    # The pylon has an exposed lower edge on a wing change.
    roll_plate(
        "Wing post",
        CARBON,
        [(0.086, 2.295, 0.164), (0.086, 2.507, 0.144), (0.086, 2.547, 0.114), (0.086, 2.334, 0.109)],
        X,
        0.019,
        0.003,
    )
    for y in [2.391, 2.48]:
        button("Wing clamp", (0.096, y, 0.13), X, 0.005)


def shell_side():
    def wall(a, y):
        t = signpow(sin(a), 0.56)
        w = width(y) * mix(t, signpow(sin(a), 0.684), smooth(0.606, 0.704, y))
        l = low(y)
        h = high(y)
        z = mix(signpow(cos(a), 0.52), signpow(cos(a), 0.684), smooth(0.606, 0.704, y))
        return V((w, y, 0.5 * (h + l + (h - l) * z)))

    start = lambda y: mix(0, 0.81, smooth(-0.048, 0.016, y) * smooth(0.704, 0.562, y))
    ys = detail(MONO, 5)
    surface("Safety cell", SABLE, lambda t, y: wall(mix(start(y), pi, t), y), 23, ys)

    # A geometric inner lining, coaming and polished fasteners.
    def inner(y):
        return wall(start(y), y)

    def lip(t, y):
        a = inner(y)
        return V((a.x * (1 - 0.065 * t), a.y, a.z - 0.006 * t - 0.014 * t * t + 0.004 * sin(t * pi)))

    surface("Cockpit rolled edge", CARBON, lip, 5, ys, face=Z)
    surface("Shoulder padding", FLOCK, lambda u, y: lip(1, y) - u * Z * 0.166, 3, ys, face=-X)
    tube("Coaming", BLACK, [inner(y) - Z * 0.003 for y in ys], 0.0065, 6)
    body = [wall(1.31, y) for y in seq(23, 0.089, 0.697)]
    strip("Cell relief", MINT, body, X, 0.015, 0.001)
    for y in [0.101, 0.372, 0.583]:
        button("Cell insert", wall(1.22, y), (1, 0, 0.26), 0.005)


def deck():
    batch("Body")
    plan = [
        (0.0, 1.191),
        (0.177, 1.097),
        (0.304, 0.84),
        (0.655, 0.835),
        (0.764, 0.784),
        (0.779, 0.736),
        (0.779, 0.48),
        (0.766, -0.74),
        (0.737, -0.826),
        (0.582, -0.921),
        (0.514, -1.196),
        (0.491, -1.569),
        (0.424, -1.674),
        (0, -1.681),
    ]
    outline = [(x, y, CAR.floor + 0.015) for x, y in plan]
    outline += [(-x, y, CAR.floor + 0.015) for x, y in reversed(plan[1:-1])]
    roll_plate("Flat bottom", CARBON, outline, Z, 0.03, 0.004)
    block("Plank", BLACK, (0, -0.133, 0.066), (0.291, 2.776, 0.012), 0.005, 2)
    block("Cockpit well", FLOCK, (0, 0.29, 0.141), (0.491, 1.234, 0.128), 0.056, 2)
    for y in [0.91, 0.225, -0.787, -1.304]:
        for x in [-0.089, 0.089]:
            cylinder("Wear button", TI, (x, y, 0.059), (x, y, 0.064), 0.017, 12)
    twins(fences)


def fences():
    edge = [
        (0.754, 0.758, 0.098),
        (0.77, 0.58, 0.098),
        (0.766, -0.17, 0.098),
        (0.76, -0.55, 0.105),
        (0.737, -0.797, 0.136),
    ]
    path = curve(edge, 6)
    surface(
        "Floor upstand",
        CARBON,
        lambda i, t: path[i] + Z * 0.036 * t - X * 0.013 * t * t,
        list(range(len(path))),
        4,
        face=X,
    )
    tube("Sea line", MINT, [p + 0.032 * Z - 0.011 * X for p in path], 0.0032, 6)
    for x in (0.564, 0.601, 0.64):
        p = [(x, -0.7, 0.106), (x + 0.014, -0.763, 0.122), (x + 0.02, -0.827, 0.137)]
        curve0 = curve(p, 3)
        surface("Flick", SABLE, lambda i, t: curve0[i] - Z * t * 0.051, list(range(len(curve0))), 1, face=X)
    # Bargeboard, split foot and the opposite return vane.
    fin = [
        (0.758, 0.455, 0.102),
        (0.749, 0.608, 0.126),
        (0.737, 0.755, 0.208),
        (0.721, 0.867, 0.334),
        (0.715, 0.882, 0.361),
        (0.713, 0.881, 0.126),
        (0.72, 0.861, 0.104),
    ]
    board = [(0.736, y, z) for _, y, z in fin]
    roll_plate("Floor vane", AERO, board, X, 0.012, 0.003)
    tube("Vane edge", MINT, [V(p) for p in board[1:5]], 0.0038, 5)
    roll_plate(
        "Tunnel fence",
        CARBON,
        [(0.335, 1.09, 0.119), (0.335, 0.49, 0.096), (0.335, 0.6, 0.295), (0.335, 0.848, 0.354)],
        X,
        0.012,
    )
    run(
        "Front floor brace",
        TI,
        [(0.209, 0.853, 0.346), (0.33, 0.823, 0.288), (0.699, 0.77, 0.113)],
        0.0047,
        n=6,
    )
    for y in [0.59, -0.33, -0.677]:
        button("Skirt pin", (0.742, y, 0.099), Z, 0.006)


def build():
    batch("Body")
    deck()
    twins(shell_side)
    twins(nose_half)
    cylinder("Camera base", BLACK, (0, 0.949, 0.565), (0, 0.949, 0.583), 0.019, 12)
    needle = [((0, 0.949, 0.58), 0.006), ((0, 0.949, 0.621), 0.005), ((0, 0.938, 0.71), 0.0016)]
    profileTube("Telemetry aerial", INK, needle)
    for s in (-1, 1):
        block("Timing window", CARBON, (s * 0.019, 1.535, 0.511), (0.038, 0.099, 0.019), 0.008, 2)
    button("Transponder", (0, 1.534, 0.521), Z, 0.012, TI)
    # A narrow slot across the removable front bulkhead.
    tube("Cowl joint", SEAL, [prow(a, 0.705) for a in seq(38, -pi, pi)], 0.0021, 6)
