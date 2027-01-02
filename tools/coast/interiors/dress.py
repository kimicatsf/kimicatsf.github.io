"""Prop library for stocking the rooms beside the track."""

from room import *
from window import visitor, framed_art


def palette(i):
    global walnut, oak, brass, iron, milk, honey, teal, glass, sage, fawn, ear, ink
    global terra, blue, poster, books, china, bottles, leaf, lights, fruit, linen
    walnut = material("Walnut", "653e2b", 0.42)
    oak = material("Oak", "c6955a", 0.53)
    brass = material("Brass", "e5ad55", 0.39, 0.88)
    iron = material("Iron", "303238", 0.52, 0.75)
    milk = material("Milk", "fff6e5")
    honey = material("Honey", "f0b650", 0.52)
    teal = material("Petrol", "174345", 0.37)
    glass = material("Off black", "141119", 0.29, 0.62)
    sage = material("Seafoam", "a5cfbd", 0.51)
    fawn = material("Fawn", "c59a6f", 0.64)
    ear = material("Ear", "efa2af", 0.63)
    ink = material("Sable", "32241b", 0.49)
    terra = material("Clay", "c34f32", 0.5)
    blue = material("Indigo", "273a50")
    china = material("China", "f5eee5", 0.21)
    linen = material("Linen", "f6e4cd")
    lights = material("Opal", "ffe5bc", 0.21, 0, 5.8)
    books = [
        material("Cover", c)
        for c in (
            "8a2413",
            "ee9842",
            "238478",
            "34525f",
            "661d18",
            "9e8765",
            "ceba8b",
            "f9edce",
            "202431",
            "81658a",
        )
    ]
    poster = [choice(books), terra, blue, sage, teal, ear, honey]
    leaf = [
        material("Leaf", c, 0.66)
        for c in ("326238", "038661", "628549", "224933", "54722e")
    ]
    fruit = [
        material("Fruit", c, 0.51)
        for c in ("ec5629", "c6cc50", "ff9c29", "9a2635", "719133", "dcb45b")
    ]
    bottles = [
        material("Bottle", c, 0.163, 0.37)
        for c in ("365033", "18332e", "633419", "799595")
    ]


def pendant(x, y, z, r, shade, watts=52, round=False):
    rod(iron, (x, y, z), (x, y, H - 0.03), 0.013, 7)
    rod(brass, (x, y, z + 0.04), (x, y, z + 0.236), 0.053)
    if round:
        sphere(lights, x, y, z, r, (1, 1, 1.06), 16, 12)
    else:
        rod(shade, (x, y, z), (x, y, z + r * 1.041), r, 18, r * 0.31)
        rod(brass, (x, y, z - 0.009), (x, y, z + 0.023), r * 1.02, 19)
        rod(lights, (x, y, z - 0.034), (x, y, z), r * 0.924, 16)
        sphere(lights, x, y, z - 0.038, 0.08, (1, 1, 0.762))
    light(x, y, z - r * (1.19 if round else 0.523), watts, size=max(0.138, r))


def envelope(i):
    palette(i)
    color = [
        "9a5a44",
        "315149",
        "dbcdab",
        "e5d9c0",
        "36454c",
        "87b4ab",
        "e9cfb8",
        "546e74",
        "decdb6",
        "275452",
        "ebe0d1",
        "e7d6cf",
        "bf8548",
        "6b7c85",
        "cdb4a7",
        "dfd8c9",
    ][i]
    wall = material("Wall", color)
    accent = [
        terra,
        teal,
        milk,
        teal,
        iron,
        sage,
        honey,
        blue,
        sage,
        teal,
        blue,
        ear,
        walnut,
        blue,
        milk,
        sage,
    ][i]
    wood = oak if i % 3 else walnut
    ceiling = milk if i % 4 != 0 else ink
    box(ceiling, 0, D * 0.5, H + 0.09, W + 0.18, D + 0.14, 0.18)
    box(wall, 0, D + 0.07, H / 2, W + 0.18, 0.141, H + 0.08)
    floor = material("Floor", "867665", 0.34)
    box(floor, 0, D * 0.5, -0.145, W + 0.2, D + 0.14, 0.25)
    if i in (1, 3, 5, 6):
        for j in range(11):
            for k in range(12):
                box(
                    linen if (j + k) % 2 else blue,
                    (j - 5) * 0.44,
                    0.22 + k * 0.44,
                    -0.02,
                    0.435,
                    0.435,
                    0.039,
                )
    else:
        for j in range(30):
            box(
                wood if j % 6 else walnut,
                -2.32 + 0.16 * j,
                2.62,
                -0.031,
                0.157,
                5.24,
                0.062,
            )
    for sign in (-1, 1):
        x = W / 2 * sign
        box(wall, x + 0.073 * sign, D / 2, H / 2, 0.146, D + 0.14, H + 0.11)
        box(accent, x - 0.028 * sign, D / 2, 0.457, 0.068, D, 0.89)
        for z in [0.82, 0.945, H - 0.15]:
            box(wood, x - 0.077 * sign, D / 2, z, 0.073, D, 0.072)
        for j in range(13):
            box(wood, x - 0.061 * sign, 0.203 + 0.4 * j, 0.416, 0.033, 0.047, 0.792)
        box(wood, x - 0.06 * sign, D * 0.5, 0.068, 0.133, D, 0.121)
        box(wood, x - 0.09 * sign, D * 0.5 + 0.087, H - 0.164, 0.179, D - 0.174, 0.117)
    for z in [0.085, 0.943, H - 0.155]:
        box(wood, 0, D - 0.087, z, W, 0.176, 0.102)
    if i % 4 in (0, 2):
        for j in range(5):
            box(wood, 0, 0.53 + 1.094 * j, H - 0.156, W, 0.139, 0.316)
    if i in (0, 2, 7):
        for j in range(14):
            box(iron, -2.22 + 0.34 * j, D / 2 + 0.08, H - 0.018, 0.024, D - 0.16, 0.043)
    # Cool daylight from the display window. Warm fixtures below establish
    # the interior depth cues in addition to the geometry buffer.
    light(
        0.46,
        -1.76,
        2.63,
        242 if i < 8 else 355,
        "cdddfa",
        4.28,
        (-0.44, 3.8, 1.25),
        3.12,
    )
    light(-0.71, 1.6, 3.48, 72, "fff2da", 2.1, (0.45, 4, 0.27), 1.26)


def plant(x, y, z, s, pot=None, blossom=False):
    pot = pot if pot is not None else choice([china, terra, fawn])
    r = 0.18 * s
    vase(
        pot,
        x,
        y,
        z,
        [(0, r * 0.69), (1.58 * r, r), (1.58 * r, r * 1.15), (1.78 * r, r * 1.15)],
    )
    rod(ink, (x, y, z + r * 1.78), (x, y, z + r * 1.79), r * 0.94)
    bottom = z + r * 1.69
    for j in range(14):
        a = 2.4 * j
        f = Vector((cos(a), sin(a), 0))
        w = Vector((-sin(a), cos(a), 0))
        level = s * (1.0 - j * 0.046) * uniform(0.71, 1.12)
        reach = s * uniform(0.193, 0.605)
        base = Vector((x, y, bottom)) + f * uniform(0, r * 0.74)
        start = base + level * 0.73 * Z + f * reach * 0.16
        rod(choice(leaf), base, start, s * 0.01, 5)
        mid = start + f * reach * 0.36 + level * 0.19 * Z
        tip = start + f * reach * 0.72 + level * uniform(-0.12, 0.44) * Z
        wide = s * uniform(0.05, 0.15)
        m = choice(leaf)
        add(
            [start, mid - w * wide, mid + Z * wide * 0.412, mid + w * wide, tip],
            [(0, 1, 2), (2, 3, 0), (1, 4, 2), (4, 3, 2)],
            m,
        )
        if blossom and j % 2 == 1:
            for k in range(4):
                p = tip + Vector((cos(k * 1.57), sin(k * 1.57), 0.21)) * s * 0.062
                sphere(
                    choice([ear, honey, milk, terra]), *p, s * 0.055, (1, 1, 0.83), 6, 4
                )


def still_life(x, y, z, w, h, palette=None):
    p = palette or choice(poster)
    box(ink, x, y, z, w, 0.05, h)
    box(oak, x, y - 0.036, z, w - 0.05, 0.047, h - 0.05)
    box(linen, x, y - 0.058, z, w - 0.09, 0.029, h - 0.09)
    box(p, x, y - 0.079, z, w * 0.81, 0.025, h * 0.79)
    r = 0.127 * min(w, h)
    sphere(honey, x - 0.159 * w, y - 0.11, z + 0.143 * h, r, (1, 0.092, 1), 16, 9)
    for j in range(3):
        width = uniform(0.21, 0.331) * w
        h0 = h * uniform(0.16, 0.29)
        x0 = x + uniform(-0.064, 0.064) * w
        y0 = y - 0.104 - j * 0.007
        add(
            [
                (x - 0.405 * w, y0, z - h * 0.393),
                (x + 0.405 * w, y0, z - h * 0.393),
                (x0 + width, y0, z - 0.393 * h + h0),
                (x0, y0, z - 0.395 * h + h0 * uniform(1.1, 1.712)),
                (x0 - width, y0, z - 0.394 * h + h0 * 0.838),
            ],
            [(0, 1, 2, 3, 4)],
            choice([teal, blue, sage, terra]),
        )


def bookcase(x, y, w, z0, count, objects="books"):
    interval = 0.392 if objects == "books" else 0.486
    h = count * interval
    box(ink, x, y + 0.172, z0 + h * 0.5, w, 0.074, h)
    for k in [-1, 1]:
        box(walnut, x + k * 0.5 * w, y, z0 + h * 0.5, 0.047, 0.361, h)
    for j in range(count + 1):
        z = z0 + j * interval
        box(oak, x, y, z, w + 0.071, 0.369, 0.049)
        if j == count:
            continue
        if objects == "bottles":
            for k in range(int(w / 0.136)):
                item = choice(bottles)
                a = x - w * 0.5 + 0.079 + k * 0.136
                height = uniform(0.24, 0.393)
                vase(
                    item,
                    a,
                    y,
                    z + 0.03,
                    [
                        (0, 0.052),
                        (height * 0.61, 0.052),
                        (height * 0.79, 0.024),
                        (height, 0.023),
                    ],
                    8,
                )
                rod(
                    choice([linen, ink, honey]),
                    (a, y, z + 0.049),
                    (a, y, z + 0.133),
                    0.053,
                    7,
                )
            continue
        if objects == "vases":
            for k in range(int(w / 0.498)):
                a = x - w * 0.5 + 0.231 + k * 0.498
                size = uniform(0.064, 0.177)
                vase(
                    choice([milk, sage, terra]),
                    a,
                    y,
                    z + 0.03,
                    [(0, 0.087), (0.13, size), (0.226, 0.057), (0.31, 0.06)],
                )
            continue
        a = x - w * 0.5 + 0.032
        while a < x + w * 0.5 - 0.133:
            length = uniform(0.047, 0.111)
            height = uniform(0.207, 0.339)
            cover = choice(books)
            b = y - uniform(0.011, 0.051)
            box(
                cover,
                a + 0.5 * length,
                b,
                z + 0.026 + height * 0.5,
                length,
                0.241,
                height,
            )
            stripe = choice([milk, brass, ink])
            for z1 in [0.73, 0.82]:
                box(
                    stripe,
                    a + 0.5 * length,
                    b - 0.122,
                    z + 0.027 + height * z1,
                    length * 0.8,
                    0.007,
                    0.011,
                )
            a += length + 0.005


def studio():
    for k in [-1, 0, 1]:
        bookcase(k * 1.416, 4.942, 1.368, 0.14, 8)
    plane(3)
    framed_art(-1.55, 3.191, 2.237, 1.193, 1.283, 13)
    for x in (-1.95, -1.15):
        box(oak, x, 3.26, 1.522, 0.056, 0.052, 0.71)
    plane(2)
    box(walnut, -0.79, 3, 0.61, 2.785, 0.64, 1.222)
    box(oak, -0.79, 3, 1.247, 2.99, 0.814, 0.095)
    for k in range(8):
        box(
            choice(books),
            -0.88,
            2.916,
            1.321 + 0.056 * k,
            0.327,
            0.421,
            0.053,
            uniform(-0.18, 0.18),
        )
    plane(1)
    bookcase(1.617, 1.465, 1.165, 0, 3)
    box(oak, 1.616, 1.736, 1.208, 1.214, 0.997, 0.067)
    visitor(0, 1.504, 1.576, 1.24, 0.00269)
    plane(0)
    plant(-1.969, 0.738, 0, 1.45)
    plane(2)
    plant(0.187, 2.931, 1.292, 0.62)
    plane(3)
    pendant(0.39, 3.14, 2.723, 0.373, honey, 72)
    plane(1)
    pendant(1.718, 1.34, 2.86, 0.207, brass, 27, True)
    light(-1.321, 3.741, 3.151, 54, "ffcb97", 1.774, (0.1, 4.965, 1.52), 0.31)


def pedestal(x, y, z, r, finish):
    rod(iron, (x, y, 0), (x, y, z - 0.07), r * 0.103)
    vase(iron, x, y, 0, [(0, r * 0.601), (0.052, r * 0.55), (0.094, r * 0.267)])
    rod(finish, (x, y, z - 0.087), (x, y, z), r, 22)


def chair(x, y, direction, finish):
    q = Matrix.Rotation(direction, 3, "Z")
    centre = Vector((x, y, 0))
    at = lambda a, b, z: centre + q @ Vector((a, b, z))
    for s in [-1, 1]:
        for k in [-1, 1]:
            rod(
                walnut,
                at(s * 0.193, k * 0.192, 0.024),
                at(s * 0.161, k * 0.165, 0.48),
                0.021,
            )
        rod(walnut, at(s * 0.174, 0.172, 0.412), at(s * 0.206, 0.225, 0.887), 0.021)
    block(finish, at(0, 0, 0.452), (0.437, 0.416, 0.086), q)
    block(finish, at(0, 0.231, 0.791), (0.446, 0.082, 0.226), q)


def bench(x, y, w, h, finish, trim):
    box(finish, x, y, h * 0.5, w, 0.782, h)
    box(ink, x, y - 0.367, 0.109, w - 0.15, 0.116, 0.182)
    box(trim, x, y, h - 0.039, w + 0.072, 0.918, 0.077)
    box(brass, x, y - 0.426, h - 0.119, w, 0.071, 0.039)
    n = int(w / 0.123)
    for j in range(n):
        box(
            trim,
            x + w * ((j + 0.5) / n - 0.5),
            y - 0.403,
            h * 0.5,
            0.031,
            0.031,
            h - 0.277,
        )


def bar(wine):
    for i in (-1, 0, 1):
        bookcase(1.33 * i, 4.86, 1.259, 1.27, 4, "bottles")
        light(1.39 * i, 4.249, 3.216, 31, "ffc567", 1.036, (1.31 * i, 4.89, 1.29), 0.26)
    plane(3)
    bench(0, 3.575, 4.3, 1.17, teal, oak)
    for i in range(4):
        x = 1.53 * (i - 0.5 * 3) / 1.5
        plane(1)
        pedestal(x, 2.612, 0.77, 0.24, honey if wine else terra)
        plane(2)
        pendant(
            x,
            3.094,
            2.527,
            0.174 if wine else 0.226,
            brass if wine else teal,
            32,
            not wine,
        )
    plane(0)
    for k in [-1, 1]:
        table = (-1) ** (int(wine)) * k * 1.33
        y = uniform(0.715, 1.421)
        pedestal(table, y, 0.74, 0.533, walnut)
        chair(table + 0.66, y, -1.49, sage)
        chair(table - 0.66, y, 1.43, terra)
        if wine:
            vase(
                bottles[0],
                table,
                y,
                0.747,
                [(0, 0.073), (0.182, 0.072), (0.25, 0.029), (0.37, 0.028)],
            )
            rod(linen, (table, y, 0.79), (table, y, 0.895), 0.074)
        else:
            plant(table, y, 0.753, 0.367, china, True)
        for s in [-1, 1]:
            rod(
                china,
                (table + 0.282 * s, y, 0.749),
                (table + 0.282 * s, y, 0.765),
                0.122,
                11,
            )
            rod(
                china,
                (table + 0.282 * s, y, 0.762),
                (table + 0.282 * s, y, 0.85),
                0.056,
                11,
                0.073,
            )
    plane(3)
    if not wine:
        box(iron, 0.978, 3.71, 1.422, 1.12, 0.49, 0.476)
        box(terra, 0.978, 3.46, 1.508, 1.208, 0.114, 0.226)
        for j in range(6):
            x = 0.561 + j * 0.16
            rod(china, (x, 3.547, 1.659), (x, 3.547, 1.773), 0.059, 12, 0.071)
    plant(-1.826, 3.661, 1.191, 0.77, terra)


def market():
    box(ink, 0, 4.97, 1.51, 4.3, 0.29, 2.92)
    for sign in [-1, 1]:
        plane(-1)
        bookcase(1.08 * sign, 4.58, 2.0, 0.48, 4, "vases" if sign < 0 else "bottles")
        plane(3)
        pendant(1.187 * sign, 3.38, 2.89, 0.34, terra, 62)
    plane(1)
    pendant(0, 1.472, 2.756, 0.29, honey, 46)
    for j in range(3):
        plane(j)
        y = 0.845 + j * 0.949
        z = 0.625 + 0.398 * j
        for i in range(4):
            x = (i - 1.5) * 0.984
            box(walnut, x, y, z * 0.5, 0.933, 0.744, z)
            for k in range(3):
                box(oak, x, y - 0.393, z - 0.089 * k, 0.942, 0.056, 0.067)
            a = choice(fruit)
            for row in range(3):
                for col in range(6):
                    px = x - 0.367 + col * 0.145 + uniform(-0.017, 0.017)
                    py = y - 0.248 + row * 0.223 + uniform(-0.043, 0.043)
                    pz = z + 0.059 + uniform(0.011, 0.106) + 0.018 * row
                    sphere(a, px, py, pz, 0.094, (1.0, 1.0, 0.92), 7, 4)
            box(ink, x - 0.193, y - 0.405, z + 0.19, 0.298, 0.053, 0.181)
            box(milk, x - 0.19, y - 0.438, z + 0.17, 0.186, 0.018, 0.026)
    for i in range(3):
        plane(i + 1)
        plant(-2.102, 1.314 + i * 0.971, 0, 1.7, walnut)
    light(-1.01, 1.16, 3.48, 74, "fff0b9", 1.739, (0.9, 1.62, 0.642), 1.25)


def flowers():
    bookcase(-0.488, 4.941, 2.99, 0.115, 5, "vases")
    plane(3)
    bench(-0.261, 3.23, 3.08, 1.011, sage, walnut)
    plant(0.167, 3.266, 1.018, 1.062, terra, True)
    for sign in [-1, 1]:
        for j in range(7):
            s = uniform(0.852, 1.86)
            x = sign * uniform(1.172, 1.896)
            y = 0.67 + 3.31 * j / 7
            z = uniform(0.13, 0.661)
            plane(1 if j == 1 else 0 if j == 0 else 2 if j < 5 else 3)
            box(wood_color(j), x, y, z * 0.5, 0.605, 0.533, z)
            plant(x, y, z, s, choice([terra, fawn, china]), True)
    plane(0)
    for j in range(7):
        x = -1.95 + 0.616 * j
        z = uniform(2.126, 3.04)
        y = uniform(0.635, 1.377)
        rod(ink, (x, y, z), (x, y, 4), 0.01)
        plant(x, y, z, 0.421, brass)
    plane(2)
    pendant(-0.339, 2.343, 2.971, 0.231, milk, 70, True)
    light(1.51, 2.837, 3.08, 96, "ffc771", 2.061, (-0.245, 1.465, 0.508))


def wood_color(j):
    return [walnut, oak, teal][j % 3]


def garage():
    red = material("Tool chest", "a22b26", 0.4, 0.393)
    rubber = material("Rubber", "242326", 0.736)
    jack = material("Steel", "909696", 0.359, 0.68)
    for x in (-1.734, 1.26):
        box(iron, x, 4.63, 1.382, 1.146, 0.86, 2.724)
        for j in range(8):
            box(red, x, 4.17, 0.237 + 0.278 * j, 1.096, 0.226, 0.241)
            box(jack, x, 4.038, 0.289 + 0.278 * j, 0.864, 0.066, 0.048)
        box(walnut, x, 4.61, 2.682, 1.24, 1.12, 0.14)
        for j in range(4):
            box(
                choice([milk, red, blue, terra]),
                x - 0.41 + 0.27 * j,
                4.52,
                2.922,
                0.167,
                0.238,
                0.341,
            )
    framed_art(-0.221, 5.044, 2.36, 1.237, 1.617, 12)
    plane(2)
    for x in (-1.313, 1.564):
        box(iron, x, 2.33, 1.733, 0.177, 0.207, 3.47)
        box(honey, x, 2.33, 0.348, 0.258, 0.339, 0.711)
        box(honey, x, 2.177, 0.627, 0.142, 0.081, 0.079)
    box(jack, 0.117, 2.381, 3.391, 2.997, 0.211, 0.224)
    for i in range(5):
        plane(1)
        x, y = 1.331, 1.191
        vase(
            rubber,
            x,
            y,
            0.25 * i,
            [(0.01, 0.301), (0.046, 0.337), (0.2, 0.337), (0.232, 0.306)],
            24,
        )
        rod(milk, (x, y, 0.083 + 0.25 * i), (x, y, 0.112 + 0.25 * i), 0.338, 24)
    for w in (-1.671, -0.887):
        rod(rubber, (w, 1.113, 0.34), (w, 1.396, 0.34), 0.337, 24)
        rod(jack, (w, 1.108, 0.34), (w, 1.094, 0.34), 0.235, 24)
        for j in range(6):
            a = tau * j / 6
            xx, zz = w + 0.157 * cos(a), 0.34 + 0.157 * sin(a)
            rod(ink, (xx, 1.092, zz), (xx, 1.085, zz), 0.068, 9)
    for y in [0.61, 3.46]:
        plane(0 if y < 1 else 3)
        box(lights, 0, y, 3.562, 3.77, 0.126, 0.067)
        light(0, y, 3.404, 136, "def7ff", 3.73, (0, y, 0.572), 0.226)


def arcade(i):
    tile = material("Tile", "607570", 0.358)
    for j in range(12):
        box(iron, 0, 0.245 + j * 0.441, H - 0.123, W, 0.05, 0.213)
    for sign in [-1, 1]:
        x = 1.83 * sign
        for y in [1.112, 3.842]:
            plane(0 if y < 2 else 3)
            rod(milk, (x, y, 0.0), (x, y, H), 0.193, 12, 0.146)
            box(fawn, x, y, 0.289, 0.417, 0.415, 0.6)
            box(fawn, x, y, 3.713, 0.455, 0.465, 0.36)
            box(iron, x, y, 3.519, 0.473, 0.48, 0.08)
    plane(-1)
    box(sage, 0, 5.061, 1.752, 3.06, 0.139, 3.51)
    for j in range(6):
        box(tile, -1.27 + 0.506 * j, 4.953, 1.752, 0.419, 0.134, 3.472)
    box(lights, 0, 4.863, 3.281, 3.251, 0.066, 0.244)
    for x, y in [(-0.8, 1.441), (0.81, 1.441), (-0.8, 3.826), (0.81, 3.826)]:
        plane(0 if y < 2 else 3)
        pendant(x, y, 2.738, 0.209, brass, 57, True)
    if i == 7:
        for k in [-1, 1]:
            plane(1)
            plant(1.436 * k, 2.312, 0, 1.675, fawn)
    else:
        for j in range(21):
            x = uniform(-1.39, 1.423)
            y = uniform(1.78, 4.38)
            plane(1 if y < 2.56 else 2 if y < 3.4 else 3)
            z = uniform(1.974, 3.157)
            pendant(
                x,
                y,
                z,
                uniform(0.076, 0.215),
                choice([terra, teal, brass]),
                8,
                j % 3 == 1,
            )
        plane(1)
        bench(0.134, 2.214, 2.881, 1.047, ink, oak)
        for i in range(5):
            plant(-0.949 + i * 0.457, 2.16, 1.053, 0.4, china)


def dress(i):
    envelope(i)
    if i == 0:
        studio()
    elif i == 1 or i == 5:
        bar(i == 5)
    elif i == 2:
        market()
    elif i == 3:
        flowers()
    elif i == 4:
        garage()
    elif i in (6, 7):
        arcade(i)
    else:
        home(i)
    plane(-1)
    wall_display(i)


def wall_display(i):
    # The side walls are more visible to a passing car than the rear wall.
    for sign in (-1, 1):
        start = len(positions)
        spacing = 2.123
        for k in range(2):
            x = spacing * (k - 0.5)
            if i == 0 or i == 5 and k:
                bookcase(x, -0.185, 1.899, 0.927, 5, "bottles" if i == 5 else "books")
            elif i in (1, 5) and k:
                box(brass, x, 0, 2.092, 1.39, 0.077, 1.736)
                box(teal, x, -0.048, 2.092, 1.324, 0.043, 1.671)
                box(linen, x, -0.073, 2.649, 0.919, 0.009, 0.082)
                for j in range(7):
                    box(
                        linen,
                        x + uniform(-0.118, 0.117),
                        -0.076,
                        2.413 - j * 0.139,
                        uniform(0.44, 0.893),
                        0.01,
                        0.036,
                    )
            elif i == 4:
                box(iron, x, -0.026, 2.193, 1.628, 0.103, 1.321)
                for j in range(6):
                    a = x - 0.612 + 0.242 * j
                    rod(
                        choice([terra, milk, honey]),
                        (a, -0.108, 2.613),
                        (a, -0.108, 2.364),
                        0.047,
                    )
                    rod(
                        brass,
                        (a, -0.111, 2.381),
                        (a, -0.111, uniform(1.66, 2.121)),
                        0.019,
                    )
            elif i in (2, 3, 6, 7):
                box(walnut, x, -0.162, 1.537, 1.567, 0.311, 0.084)
                box(oak, x, -0.141, 2.36, 1.461, 0.294, 0.079)
                for j in range(3):
                    a = x + (j - 1) * 0.442
                    plant(a, -0.172, 1.589, 0.416)
                    vase(
                        choice([milk, sage, terra]),
                        a,
                        -0.14,
                        2.414,
                        [(0, 0.117), (0.123, 0.15), (0.281, 0.036), (0.337, 0.074)],
                    )
            else:
                side, tile, aspect = (
                    (-1, 6, 1),
                    (1, 13, 1.09),
                    (-1, 9, 0.452),
                    (1, 4, 0.435),
                    (-1, 13, 1.09),
                    (1, 6, 1),
                    (-1, 3, 0.823),
                    (1, 5, 1),
                )[i - 8]
                if sign == side and k == int(sign > 0):
                    framed_art(x, 0, 2.268, 1.616, 1.423 * aspect + 0.193, tile)
                else:
                    still_life(x, 0, 2.176, 1.441, 1.636)
        q = Matrix.Rotation(-pi * 0.5 * sign, 3, "Z")
        offset = Vector((sign * 2.349, 2.57, 0))
        for j in range(start, len(positions)):
            positions[j] = tuple(q @ Vector(positions[j]) + offset)


def drapery(color, amount, shift=0):
    # Pleated curtains just inside the bay. Cloth is two-sided in Cycles.
    for s in [-1, 1]:
        p = []
        quads = []
        for j in range(61):
            u = j / 60
            x = (W / 2 - u * amount) * s + shift
            for k in range(9):
                a = k / 8
                h = 0.12 + a * 3.721
                yy = 0.156 + 0.091 * sin(61 * u + 0.81 * a) + 0.034 * cos(6 * u + 2 * a)
                p.append((x - s * u * 0.164 * cos(5 * a), yy, h))
                if k and j:
                    b = j * 9 + k
                    quads.append((b - 10, b - 9, b, b - 1))
        add(p, quads, color, True)
    rod(brass, (-2.384, 0.139, 3.827), (2.384, 0.139, 3.827), 0.035)


def couch(x, y, tone, w=2.1):
    for s in [-1, 1]:
        for j in [-1, 1]:
            box(walnut, x + 0.397 * w * s, y + 0.272 * j, 0.156, 0.082, 0.082, 0.313)
    box(tone, x, y, 0.362, w, 0.796, 0.317)
    box(tone, x, y + 0.304, 0.67, w, 0.273, 0.688)
    for s in [-1, 1]:
        box(tone, x + s * (w - 0.181) * 0.5, y, 0.613, 0.188, 0.866, 0.45)
        cushion(
            tone,
            (x + s * 0.218 * w, y + 0.064, 0.835),
            w * 0.417,
            0.691,
            0.275,
            1.379,
            0.032 * s,
            piping=tone,
        )
        accent = choice([honey, ear, teal, linen])
        cushion(
            accent,
            (x + s * 0.283 * w, y - 0.159, 0.723),
            0.515,
            0.481,
            0.169,
            1.23,
            -s * 0.246,
            piping=linen,
        )
        cushion(
            tone,
            (x + s * 0.217 * w, y - 0.073, 0.523),
            w * 0.422,
            0.645,
            0.137,
            0,
            0,
            piping=tone,
        )


def rug(x, y, w, d, col):
    box(col, x, y, 0.011, w, d, 0.023)
    box(linen, x, y, 0.026, w - 0.173, d - 0.169, 0.014)
    box(col, x, y, 0.039, w - 0.194, d - 0.198, 0.013)
    for s in [-1, 1]:
        for j in range(12):
            box(
                linen,
                x + s * w * 0.411,
                y + (j - 5.5) * d * 0.071,
                0.053,
                0.082,
                0.086,
                0.017,
                pi / 4,
            )


def reading_lamp(x, y, h, base=0):
    rod(brass, (x, y, base), (x, y, h), 0.022)
    rod(ink, (x, y, base), (x, y, base + 0.039), 0.134, 16)
    vase(
        material("Shade", "ffddb0", 0.48, 0, 0.69),
        x,
        y,
        h - 0.117,
        [(0, 0.252), (0.383, 0.149)],
    )
    light(x, y, h - 0.225, 21 if base else 38, "ffcc92", 0.183)


def home(i):
    if i in (9, 14):
        bookcase(-1.01, 4.913, 2.27, 0, 8)
        bookcase(1.26, 4.917, 1.997, 0, 8)
        plane(2)
        pendant(0.47, 2.728, 3.115, 0.291, brass, 43)
    else:
        if i in (8, 12, 15):
            print_id = {8: 9, 12: 2, 15: 7}[i]
            framed_art(-0.38, 5.081, 2.315, 2.228, 1.239, print_id)
            still_life(1.399, 5.087, 2.087, 0.965, 1.278)
        else:
            still_life(-0.659, 5.09, 2.311, 1.853, 1.637)
            framed_art(1.23, 5.086, 2.087, 1.359, 1.225, 10 if i == 10 else 3)
        plane(3 if i in (10, 12) else 2)
        pendant(-0.42, 3.21, 2.944, 0.236, honey, 84, i % 2 == 1)
    if i in (8, 9, 13, 14):
        tone = {8: blue, 9: terra, 13: ear, 14: sage}[i]
        plane(3)
        couch(-0.13, 3.711, tone, 2.6)
        plane(-1)
        rug(-0.087, 2.667, 3.112, 2.129, tone)
        plane(2)
        pedestal(-0.023, 2.034, 0.48, 0.736, oak)
        for k in range(3):
            cover = choice(books)
            angle = uniform(-0.08, 0.173)
            height = 0.509 + k * 0.063
            for t in [-1, 1]:
                box(cover, -0.263, 2.06, height + 0.027 * t, 0.372, 0.242, 0.008, angle)
            box(linen, -0.263, 2.06, height, 0.36, 0.235, 0.047, angle)
            block(
                cover,
                (-0.264 - 0.182 * cos(angle), 2.06 - 0.182 * sin(angle), height),
                (0.014, 0.242, 0.058),
                Matrix.Rotation(angle, 3, "Z"),
            )
        if i in (8, 13):
            visitor(i, 0.143, 2.005, 0.484, 0.002635)
        chair(-1.617, 2.146, 1.859, sage)
        plane(3)
        reading_lamp(1.694, 3.921, 1.659)
        plane(2 if i in (9, 14) else 1)
        plant(1.81, 1.831, 0, 1.292, terra)
    elif i in (10, 12):
        plane(2 if i == 10 else 3)
        box(walnut, 0, 2.826, 0.751, 2.493, 1.229, 0.12)
        for s in [-1, 1]:
            for k in [-1, 1]:
                box(ink, s * 1.101, 2.826 + k * 0.482, 0.401, 0.076, 0.076, 0.776)
                chair(s * 0.777, 2.826 + k * 0.932, 0.0 if k == 1 else pi, teal)
                rod(
                    china,
                    (s * 0.722, 2.826 + k * 0.352, 0.811),
                    (s * 0.722, 2.826 + k * 0.352, 0.841),
                    0.18,
                    13,
                )
            chair(s * 1.505, 2.826, -s * 1.57, ink)
        plant(0, 2.826, 0.836, 0.628, terra, True)
        plane(1 if i == 10 else 2)
        plant(-1.669, 1.207, 0, 1.42)
        plane(-1)
        reading_lamp(1.808, 4.731, 1.877)
    else:
        plane(2)
        box(walnut, 0, 3.671, 0.311, 2.21, 2.367, 0.453)
        plane(3)
        box(walnut, 0, 4.897, 0.871, 2.34, 0.224, 1.439)
        plane(2)
        box(linen, 0, 3.627, 0.598, 2.21, 2.397, 0.331)
        cover = ear if i == 11 else blue
        box(cover, 0, 3.159, 0.72, 2.23, 1.689, 0.126)
        box(cover, 0, 2.364, 0.642, 2.249, 0.081, 0.273)
        for hand in (-1, 1):
            box(cover, 1.115 * hand, 3.164, 0.62, 0.068, 1.647, 0.292)
            box(brass, 1.121 * hand, 2.363, 0.523, 0.069, 0.074, 0.022)
        box(linen, 0, 2.326, 0.561, 2.236, 0.014, 0.017)
        box(linen, 0, 2.333, 0.583, 2.236, 0.014, 0.004)
        plane(3)
        for s in (-1, 1):
            cushion(
                material("Sand", "cbb996"),
                (s * 0.497, 4.512, 0.866),
                0.959,
                0.533,
                0.252,
                0.289,
                -0.057 * s,
                piping=cover,
            )
            cushion(
                material("Washed cotton", "b5a482"),
                (s * 0.49, 4.652, 1.071),
                0.914,
                0.65,
                0.197,
                1.24,
                -0.013 * s,
                piping=cover,
            )
            box(oak, s * 1.545, 4.388, 0.317, 0.604, 0.66, 0.621)
            reading_lamp(s * 1.554, 4.418, 1.199, 0.63)
        plane(2)
        box(linen, 0, 3.952, 0.779, 2.218, 0.294, 0.049)
        for t in (0.063, 0.105):
            box(cover, 0, 3.811 + t, 0.805, 2.218, 0.016, 0.003)
        visitor(i, -0.328, 2.924, 0.782, 0.003265)
        plane(-1)
        rug(0, 1.54, 3.66, 1.231, cover)
    if i in (9, 12, 14):
        plane(0)
        box(walnut, 0, 0.792, 0.849, 4.76, 1.14, 0.171)
        bay_seat(i)
        x = (1 if i == 14 else -1) * 0.38
        visitor(i, x, 0.66, 0.934, 0.003187)
        if i in (12, 14):
            hand = 1 if i == 12 else -1
            chaser(x + hand * 0.154, 0.4 if hand > 0 else 0.376, 0.936, hand)
            sitter["end"] = len(faces)
        plane(1)
        pot_x = (-1.63, 1.53, 1.922, -1.2)
        for k in range(4):
            if (k == 3 and i == 12) or (k == 1 and i == 14):
                continue
            plant(pot_x[k], 0.573 + k * 0.059, 0.934, 0.562 if k > 1 else 0.699)
    plane(0)
    if i % 2 or i == 8:
        drapery(linen if i != 11 else ear, 0.39 if i == 9 else 0.682)
    else:
        for j in range(6):
            block(
                oak,
                (0, 0.119, 3.89 - j * 0.092),
                (W, 0.143, 0.029),
                Matrix.Rotation(0.423, 3, "X"),
            )


def chaser(x, y, z, hand):
    """A striped felt Cat Dancer with twin cord loops, below the lifted paw."""

    def point(t, v, h):
        return x + hand * (t + 0.21 * v), y + 0.21 * t - v, z + h

    cord = material("Hemp", "b49167", 0.917)
    for sign in (-1, 1):
        prev = None
        for j in range(23):
            a = tau * j / 22
            at = point(
                0.063 + 0.045 * sin(a),
                sign * (0.07 + 0.056 * cos(a)),
                0.009 + 0.016 * (1 + sin(a)),
            )
            if prev:
                rod(cord, prev, at, 0.009, 7)
            prev = at
    for j, rgb in enumerate(
        ["43478b", "8a4ca4", "de3258", "ef691e", "ffc836", "97cf40"]
    ):
        fabric = material("Felt", rgb, 0.88)
        t = 0.109 - 0.041 * j
        profile = []
        faces = []
        for k, r in enumerate([0.981, 1, 0.974]):
            for i in range(24):
                a = tau * i / 24
                profile.append(
                    point(t - 0.021 * k, r * 0.063 * cos(a), 0.037 + r * 0.037 * sin(a))
                )
                if k:
                    h = (k - 1) * 24 + i
                    g = (k - 1) * 24 + (i + 1) % 24
                    ring = (h, g, g + 24, h + 24)
                    faces.append(ring if hand < 0 else ring[::-1])
        add(profile, faces, fabric, True)
        if j == 0:
            add(profile, [tuple(range(24))], fabric)
        if j == 5:
            add(profile, [tuple(range(48, 72))], fabric)


def cushion(c, center, w, d, h, tilt=0, yaw=0, piping=None):
    """A pair of bowed fabric panels, pinched at the seam and corded."""
    origin = Vector(center)
    axes = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(tilt, 3, "X")

    def panel(u, v, sign):
        a = 0.48 * w * u * (1 + 0.054 * v * v - 0.045 * v**8)
        b = 0.472 * d * v * (1 + 0.061 * u * u - 0.054 * u**8)
        belly = (max(0, (1 - v * v) * (1 - u * u))) ** 0.417
        fold = (
            1
            - 0.086 * abs(u) ** 5 * sin(12 * v + u) ** 4
            - 0.085 * abs(v) ** 5 * sin(16 * u - v) ** 4
        )
        y = 0.012 * sin(2 * u + v) * d
        return origin + axes @ Vector(
            (a, b, y + sign * (0.003 + 0.49 * h * belly * fold))
        )

    n = 22
    ts = [-cos(pi * i / n) for i in range(n + 1)]
    for sign in [-1, 1]:
        pts = []
        faces = []
        for i, u in enumerate(ts):
            for j, v in enumerate(ts):
                a = len(pts)
                pts.append(panel(u, v, sign))
                if i and j:
                    ring = (a - n - 2, a - 1, a, a - n - 1)
                    faces.append(ring if sign == 1 else ring[::-1])
        add(pts, faces, c, True)
    for s in [-1, 1]:
        for horizontal in [False, True]:

            def stitch(t):
                return panel(t, s, 0) if horizontal else panel(s, t, 0)

            for a, b in zip(ts[:-1], ts[1:]):
                rod(piping or c, stitch(a), stitch(b), 0.009, 6, closed=False)


def bay_seat(i):
    # The five-door cabinet supports the deep redwood counter.
    tone = teal if i == 12 else blue if i == 9 else material("Olive", "607462")
    box(walnut, 0, 0.681, 0.389, 4.737, 0.708, 0.739)
    box(oak, 0, 0.33, 0.084, 4.726, 0.11, 0.097)
    box(oak, 0, 0.281, 0.77, 4.728, 0.053, 0.083)
    for j in range(-2, 3):
        x = 0.936 * j
        box(tone, x, 0.292, 0.425, 0.908, 0.078, 0.61)
        box(walnut, x, 0.239, 0.416, 0.793, 0.031, 0.509)
        box(tone, x, 0.22, 0.419, 0.773, 0.013, 0.487)
        for end in [-1, 1]:
            rod(
                brass,
                (x + 0.109 * end, 0.254, 0.628),
                (x + 0.109 * end, 0.148, 0.628),
                0.016,
            )
        rod(brass, (x - 0.137, 0.157, 0.628), (x + 0.137, 0.157, 0.628), 0.02)
