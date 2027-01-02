"""Prints registered on the body in tools/coast/graphics.mjs."""

from jig import *
import helmet
import tub
import pods
from math import asin
from wheel import radial

# All bounds are in pixels, top left origin. Textures are loaded by Three,
# which flips the PNG rows. Geometry is parameterised left to right, top down.
WORD = (180, 164, 320, 104)
TOW = (9, 721, 124, 148)
PARTNERS = (148, 718, 365, 94)
CLASS = (152, 824, 134, 58)
TECH = (300, 820, 70, 68)
CITY = (538, 771, 518, 61)
MARK = (1071, 710, 264, 169)
STRIPE = (1344, 710, 264, 169)
HEAD = (1620, 710, 310, 174)
BAND = (8, 899, 1020, 116)
CUP = (1042, 906, 646, 108)
TIRE_TYPE = (1716, 906, 316, 108)
NO = (193, 9, 292, 146)
SHOP = (181, 276, 146, 65)
PLATE = (4, 7, 160, 338)
NAME = (345, 282, 159, 42)


def print_on(key, rect, pos, us, vs, normal, ink=DECAL, *, reverse=False):
    x, y, w, h = rect
    if rect == PLATE:
        uv = lambda t, v: ((x + (1 - v) * w) / 2048, 1 - (y + t * h) / 1024)
    else:
        uv = lambda t, v: ((x + (1 - t if reverse else t) * w) / 2048, 1 - (y + v * h) / 1024)
    return surface(key, ink, pos, us, vs, face=normal, uv=uv, occlude=False)


PAW = (1940, 755, 98, 68)


def racing_helmet():
    batch("Helmet")
    # Register each print to the viewer, separately from the mirrored
    # shell. On both sides the open ends are left of the joined tip.
    for s in (-1, 1):
        print_on(
            "Cheek",
            STRIPE,
            lambda u, v: helmet.coat(s * (1.642 + u * 0.996), 0.033 - 0.079 * v, 0.00137),
            22,
            11,
            s * X - Y,
            reverse=s > 0,
        )
        print_on(
            "Curl",
            PAW,
            lambda u, v: helmet.coat(s * (0.894 + 0.432 * u), -0.048 - 0.034 * v, 0.0013),
            9,
            5,
            s * X + Y,
            reverse=s > 0,
        )

        def mark(u, v):
            return helmet.coat(s * (0.859 + (0.5 - u) * 0.547 * s), 0.091 - 0.025 * v, 0.0023)

        print_on("Two sevens", NO, mark, 10, 6, X * s + Y + Z, DARK_NO)

    def tail_word(u, v):
        # Place at physical size along the blade, not in a rear projection
        # which would stretch the mark on the inclined centre of the lip.
        width = 0.111
        x = width * (u - 0.5)
        h = width * WORD[3] / WORD[2]
        t = 0.5
        for k in range(3):
            a = pi - asin(x / mix(0.119, 0.143, t))
            run = (helmet.lip(a, 1) - helmet.lip(a, 0)).length
            t = 0.46 + (v - 0.5) * h / run
        return helmet.lip(a, t) + V((0.0, -0.00089, 0.00089))

    print_on("Kimi on crown blade", WORD, tail_word, 18, 6, -Y + Z)
    batch("Body")


def registrations():
    batch("Body")

    # Unwrap the cone by horizontal distance, for straight numerals.
    def cap(x, y, h=0.0028):
        angle = asin(signpow(x / tub.breadth(y), 1 / 0.684))
        at = tub.prow(angle, y)
        n = unit(
            (tub.prow(angle + 0.002, y) - tub.prow(angle - 0.002, y)).cross(
                tub.prow(angle, y + 0.0001) - tub.prow(angle, y - 0.0001)
            )
        )
        return at + n * h

    def hood(u, v):
        return cap(0.224 * (0.5 - u), 1.787 + 0.144 * v)

    print_on("Nose number", NO, hood, 20, 9, Y + Z, DARK_NO)
    print_on("Cheek", STRIPE, lambda u, v: cap(0.171 * (0.5 - u), 2.214 + 0.117 * v), 16, 8, Y + Z)
    print_on("Inspection", TECH, lambda u, v: cap(0.068 * (0.5 - u), 2.398 + 0.066 * v), 8, 5, Y + Z)
    for s in (-1, 1):

        def blade(u, v):
            return V((s * 0.8729, 2.244 + s * (u - 0.5) * 0.191, 0.301 - 0.093 * v))

        print_on("Front number", NO, blade, 2, 2, s * X, NUMBER)

        def dorsal(u, v):
            d = s * (u - 0.5) * 0.241
            return V((s * 0.0182, -1.097 + d, 0.724 + 0.137 * d - 0.108 * v))

        print_on("Dorsal number", NO, dorsal, 2, 2, s * X, NUMBER)

        def team(u, v):
            y = -0.082 + 0.414 * (u - 0.5) * s
            z = 0.422 + 0.068 * (y + 0.082) - v * 0.126
            a, b = 0.717, 2.13
            # Keep the word horizontal as the surface flows under it.
            for _ in range(21):
                c = (a + b) * 0.5
                if pods.turn(c, y).z > z:
                    a = c
                else:
                    b = c
            p = pods.turn(c, y) + pods.normal(c, y) * 0.00245
            p.x *= s
            return p

        print_on("Team", WORD, team, 25, 10, X * s, ENTRY)

        # Coaming and an identifying label for the stewards.
        def driver(u, v):
            y = 0.36 + 0.184 * (u - 0.5) * s
            a = 0.837 + 0.367 * v
            x = tub.width(y) * signpow(sin(a), 0.56)
            z = mix(tub.low(y), tub.high(y), 0.5 + 0.5 * signpow(cos(a), 0.52))
            return V((s * (x + 0.0018), y, z + 0.0015))

        print_on("Driver", NAME, driver, 12, 6, X * s + Z, ENTRY)

        def along(u, v):
            return V((s * 0.7435, 0.804 + 0.086 * s * (u - 0.5), 0.177 - 0.036 * v))

        print_on("Minor partner", SHOP, along, 3, 3, s * X, ENTRY)
    print_on("City camera", CITY, lambda u, v: V(((u - 0.5) * 0.218, -0.1236, 1.047 - v * 0.025)), 2, 2, -Y)


def tip():
    for s in (-1, 1):

        def cap(u, v):
            return V((s * (jig.wing[0] + 0.002), -1.546 - 0.33 * u, 0.925 - 0.205 * v))

        print_on("Feather", MARK, cap, 2, 2, s * X, reverse=s > 0)


def stencil(ax):
    # Tread compound and rim diameter curve with the loaded sidewall.
    def mark(u, v, theta, span):
        radius = ax.free - 0.05 - 0.041 * v
        n = (radius - (ax.free - 0.083)) / 0.043
        return radial(
            radius, theta + (0.5 - u) * span, (0.999 - 0.009 * (n - 0.75) ** 2) * 0.5 * ax.width + 0.00142
        )

    for j in range(2):

        def letters(u, v):
            return mark(u, v, pi * (j + 0.5), 1.14)

        def size(u, v):
            return mark(u, v, pi * j, 0.532)

        print_on("Formula tyre", CUP, letters, 21, 3, X, CHALK)
        print_on("K-14", TIRE_TYPE, size, 11, 3, X, CHALK)


def livery():
    registrations()
    batch("Wing")
    tip()
    for name, ax in [("Wheel", FRONT), ("Drive", REAR)]:
        batch(name)
        stencil(ax)
    batch("Body")


def graphics():
    livery()
    racing_helmet()


def build():
    graphics()
