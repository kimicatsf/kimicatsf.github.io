"""Dorsal air box and head protection, gearbox tail and diffuser."""

from jig import *

# Keep the back of the helmet clear. A separate fin has room for the
# paired race numbers and the inlet rolls back into the engine cover.
ROWS = [
    (-1.463, 0.131, 0.237, 0.488),
    (-1.417, 0.166, 0.197, 0.503),
    (-1.29, 0.201, 0.147, 0.534),
    (-1.043, 0.207, 0.104, 0.602),
    (-0.786, 0.226, 0.101, 0.691),
    (-0.616, 0.248, 0.098, 0.764),
    (-0.432, 0.27, 0.093, 0.848),
    (-0.243, 0.286, 0.101, 0.905),
    (-0.167, 0.281, 0.119, 0.928),
    (-0.102, 0.277, 0.168, 0.95),
    (-0.071, 0.271, 0.284, 0.963),
    (-0.045, 0.232, 0.385, 0.94),
    (-0.037, 0.183, 0.501, 0.919),
]
width, low, high = functions(ROWS)


def spine(a, y):
    sn, cs = sin(a), cos(a)
    t = signpow(cs, 0.751)
    r = width(y)
    taper = smooth(-0.93, -0.282, y)
    w = r * signpow(sn, 0.72) * (1 - 0.41 * taper * smooth(0.155, 0.91, t))
    z = mix(low(y), high(y), 0.5 + 0.5 * t)
    return V((w, y, z))


def half():
    def band(y):
        return 1.146 - 0.476 * smooth(-1.434, -0.166, y) + 0.064 * cos(7.4 * y)

    ringline(
        "Engine cover",
        ROWS,
        spine,
        [(SABLE, band, 12), (MINT, lambda y: band(y) + 0.032, 2), (SABLE, 1.711, 9), (CARBON, pi, 7)],
        chart=lambda a, y: ((-y - 0.037) / 1.426, -2.0 - a / pi),
    )
    for y in [-0.421, -0.944]:
        tube("Split line", INK, [spine(a, y) for a in seq(21, 0.06, 1.722)], 0.0016, 5)
    for y in [-0.137, -0.319, -0.547, -0.789, -1.079, -1.29]:
        button("Cover latch", spine(1.283, y), X, 0.008, AL)
    # Spark suppression blanket around the turbocharger outlet.
    for y in [-1.41, -1.325, -1.24]:
        path = [spine(a, y) for a in seq(26, 0.448, 1.405)]
        strip("Heat shield", CARBON, path, (0.74, 0, 0.67), 0.03, 0.0012)


def intake():
    # Rounded triangular aperture and a physically recessed black throat.
    pts = curve(
        [
            (0, -0.008, 0.999),
            (0.034, -0.008, 0.991),
            (0.06, -0.009, 0.962),
            (0.093, -0.005, 0.892),
            (0.101, 0.006, 0.85),
            (0.093, 0.008, 0.827),
            (0.058, 0.008, 0.812),
            (0, 0.008, 0.81),
            (-0.058, 0.008, 0.812),
            (-0.093, 0.008, 0.827),
            (-0.101, 0.006, 0.85),
            (-0.093, -0.005, 0.892),
            (-0.06, -0.009, 0.962),
            (-0.034, -0.008, 0.991),
        ],
        3,
        True,
    )
    center = V((0, 0, 0.897))

    def at(i, d, h):
        drop = 0.206 * smooth(0.014, 0.363, h) + 0.022 * smooth(0.002, 0.09, h)
        return center + (pts[i] - center) * d - Y * h - Z * drop

    contour = list(range(len(pts) + 1))
    stations = [
        (1.136, 0.339),
        (1.19, 0.192),
        (1.174, 0.091),
        (1.09, 0.025),
        (1.07, 0.005),
        (1.029, -0.008),
        (0.971, -0.008),
        (0.926, 0.005),
        (0.914, 0.017),
        (0.876, 0.047),
        (0.71, 0.091),
    ]
    for mat, a, b in [(SABLE, 0, 4), (MINT, 4, 6), (CARBON, 6, 8), (BLACK, 8, 10)]:
        surface("Air box", mat, lambda i, j: at(i, *stations[j]), contour, list(range(a, b + 1)), loop_u=True)
    ring = [at(i, 0.839, 0.035) for i in contour[:-1]]
    polygon("Inlet grille", SEAL, ring, Y)
    rib("Air splitter", CARBON, (0, -0.012, 0.821), (0, -0.02, 0.988), 0.017, 0.0038)
    # Collar finishes the front of the engine fairing behind the headrest.
    tail = [spine(a, ROWS[0][0]) for a in seq(40, 0, tau)[:-1]]
    polygon("Louvre behind turbo", GRILLE, tail, -Y)
    tube("Exhaust cowl", CARBON, tail, 0.007, n=6, closed=True)
    oval = [spine(a, -0.037) for a in seq(36, 0, tau)[:-1]]
    polygon("Impact foam", FLOCK, oval, Y)
    cradle = [
        (-0.071, 0.031, 0.567, 0.712),
        (-0.041, 0.048, 0.551, 0.765),
        (0.011, 0.049, 0.547, 0.77),
        (0.076, 0.047, 0.547, 0.747),
        (0.14, 0.044, 0.555, 0.706),
        (0.183, 0.038, 0.573, 0.686),
        (0.206, 0.025, 0.585, 0.675),
        (0.217, 0.002, 0.62, 0.645),
    ]
    pad = section(cradle, 0.62)

    def bolster():
        def rest(a, y):
            return pad(a, y) + X * 0.203

        cut_stations("Roll pad", SUEDE, rest, cradle, 24, 3, True)
        tube("Seat piping", PIPING, [rest(0.201, y) for y in detail(cradle, 3)], 0.0026, 6)
        button("Headrest latch", rest(1.431, 0.102), X, 0.0068)

    twins(bolster)
    block("Head pad", FLOCK, (0, -0.009, 0.731), (0.356, 0.064, 0.155), 0.028, 3)


def dorsal():
    # A thin dorsal stabiliser behind the intake.
    plan = [
        (-0.113, 0.922),
        (-0.171, 0.955),
        (-0.263, 0.943),
        (-0.429, 0.901),
        (-0.737, 0.826),
        (-1.019, 0.771),
        (-1.206, 0.752),
        (-1.268, 0.735),
        (-1.335, 0.621),
        (-1.379, 0.525),
        (-1.366, 0.495),
        (-1.252, 0.477),
        (-0.842, 0.572),
        (-0.385, 0.672),
        (-0.167, 0.811),
    ]
    roll_plate("Dorsal", SABLE, [(0, y, z) for y, z in plan], X, 0.033, 0.008, 3)
    for s in [-1, 1]:
        run(
            "Hairline",
            MINT,
            [
                (0.016 * s, -0.391, 0.89),
                (0.016 * s, -0.653, 0.825),
                (0.016 * s, -1.047, 0.746),
                (0.016 * s, -1.222, 0.73),
                (0.016 * s, -1.249, 0.72),
            ],
            0.0035,
            n=5,
        )
    # Sealed T camera with a pair of optical windows and the car identifier.
    block("T socket", CARBON, (0, -0.089, 1.004), (0.072, 0.112, 0.067), 0.023, 2)
    block("Helmet camera", BLACK, (0, -0.084, 1.035), (0.272, 0.077, 0.049), 0.02, 3)
    block("Team tape", HONEY, (0, -0.086, 1.056), (0.205, 0.036, 0.014), 0.0065, 2)
    for s in (-1, 1):
        cylinder("Optic shroud", TI, (s * 0.092, -0.057, 1.036), (s * 0.092, -0.038, 1.036), 0.017, 13)
        circle("Lens", VISOR, (s * 0.092, -0.037, 1.036), Y, 0.014, 14)
        circle("Blue flash", MINT, (s * 0.095, -0.036, 1.041), Y, 0.003, 7)


def diffuser():
    # Six rising channels: the floor ends in open passages between
    # skids. Bolted composite strakes bifurcate the outer passages.
    def ceiling(x, y):
        return 0.083 + 0.142 * smooth(-1.396, -1.936, y) + 0.018 * (x / 0.54) ** 2

    def at(x, y):
        return V((x, y, ceiling(x, y)))

    ys = seq(14, -1.948, -1.395)
    for s in [-1, 1]:
        surface(
            "Diffuser", CARBON, lambda x, y: at(x, y) + Z * (s * 0.0045), [-0.54, 0, 0.54], ys, face=Z * s
        )
    tube("Diffuser lip", BLACK, [at(x, ys[0]) for x in seq(21, -0.539, 0.539)], 0.007, 7)
    for x in [-0.536, -0.399, -0.19, 0, 0.19, 0.399, 0.536]:
        coords = [at(x, y) + 0.005 * Z for y in ys] + [
            V((x, y, z))
            for y, z in [(-1.48, 0.076), (-1.841, 0.071), (-1.931, 0.095), (-1.969, 0.139), (-1.971, 0.212)]
        ]
        roll_plate("Strake", CARBON, coords, X, 0.009, 0.002)
        cylinder("Skid shoe", TI, (x, -1.748, 0.075), (x, -1.881, 0.082), 0.006, 6)
    block("Lower beam", BLACK, (0, -1.659, 0.29), (1.039, 0.112, 0.057), 0.018, 2)


def powertrain():
    # Gearcase, hydraulic feed and rear crash structure.
    box = [
        (-1.962, 0.083, 0.271, 0.409),
        (-1.91, 0.098, 0.253, 0.411),
        (-1.486, 0.168, 0.138, 0.469),
        (-1.219, 0.167, 0.123, 0.482),
        (-0.996, 0.148, 0.133, 0.441),
    ]
    cut_stations("Transaxle", BLACK, section(box, 0.427), box, 32, 3, True)
    for s in [-1, 1]:
        for x in range(4):
            y = -1.553 - x * 0.047
            w = 0.157 - (x * 0.007)
            rib("Cooling rib", TI, (s * w, y, 0.237), (s * w, y, 0.392), 0.006, 0.006, 6)
        run(
            "Gear control",
            BLACK,
            [
                (s * 0.105, -1.898, 0.377),
                (s * 0.144, -1.742, 0.395),
                (s * 0.169, -1.493, 0.449),
                (s * 0.171, -1.333, 0.39),
            ],
            0.012,
        )
        for e in [-0.086, 0.083]:
            cylinder("Carrier", TI, (0, -1.26 + e, 0.297), (s * 0.202, -1.26 + e, 0.297), 0.044, 12, 0.004)
        cylinder("Differential", CARBON, (0, -1.26, 0.296), (s * 0.223, -1.26, 0.296), 0.104, 16)
    # Bellows and discoloured ring welds on the exhaust. A single exit
    # shared by the trail, heat haze and overrun flame.
    tip = V(jig.exhaust)
    lathe(
        "Inconel bell",
        TI,
        tip,
        -Y,
        [
            (0.072, -0.53),
            (0.063, -0.281),
            (0.059, -0.182),
            (0.063, -0.02),
            (0.066, -0.01),
            (0.066, 0),
            (0.061, 0.002),
            (0.06, -0.012),
        ],
        36,
    )
    lathe("Tail soot", SEAL, tip, -Y, [(0.059, -0.008), (0.055, -0.179)], 32)
    circle("Pipe interior", SEAL, tip + Y * 0.161, -Y, 0.056, 32)
    for d in [0.034, 0.123, 0.189]:
        lathe("Heat tide", BRONZE, tip, -Y, [(0.063, -d), (0.064, -d + 0.002), (0.063, -d + 0.006)], 32)
    block("Rear light surround", SEAL, (0, -1.986, 0.342), (0.171, 0.063, 0.136), 0.019, 2)
    block("Weather seal", CARBON, (0, -2.016, 0.342), (0.154, 0.014, 0.121), 0.006)
    block("Lens backing", RED_LENS, (0, -2.022, 0.342), (0.146, 0.011, 0.113), 0.005)
    for x in range(-3, 4):
        for z in range(-2, 3):
            p = V((0.019 * x, -2.029, 0.342 + 0.02 * z))
            cylinder("Rain lamp", STOP, p, p - Y * 0.004, 0.0078, 8, closed=False)
            circle("Lamp face", STOP, p - Y * 0.004, -Y, 0.0078, 8)
    for x in (-0.069, 0.069):
        for z in (0.302, 0.382):
            button("Bezel screw", (x, -2.03, z), -Y, 0.004)
    hoop = [(0, -1.983 + 0.036 * cos(a), 0.262 + 0.027 * sin(a)) for a in seq(18, 0, tau)[:-1]]
    tube("Recovery eye", RED, hoop, 0.008, 7, True)


def build():
    batch("Body")
    twins(half)
    intake()
    dorsal()
    powertrain()
    diffuser()
