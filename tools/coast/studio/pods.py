"""Deep radiator inlets and raised sidepods, including Kimi's winding flank."""

from jig import *

# Duct axes run back over the floor and pinch in ahead of the rear
# wishbones. Only the outside shoulder is undercut.
POD = [
    (-1.155, 0.136, 0.237, 0.246, 0.326),
    (-1.121, 0.131, 0.271, 0.218, 0.353),
    (-1.033, 0.104, 0.317, 0.177, 0.379),
    (-0.901, 0.102, 0.368, 0.148, 0.389),
    (-0.714, 0.119, 0.447, 0.138, 0.401),
    (-0.517, 0.13, 0.551, 0.123, 0.432),
    (-0.318, 0.226, 0.657, 0.113, 0.486),
    (-0.125, 0.248, 0.719, 0.132, 0.532),
    (0.067, 0.284, 0.754, 0.154, 0.551),
    (0.264, 0.275, 0.762, 0.186, 0.55),
    (0.431, 0.268, 0.75, 0.222, 0.537),
    (0.519, 0.268, 0.736, 0.251, 0.53),
    (0.57, 0.261, 0.728, 0.27, 0.522),
    (0.588, 0.268, 0.72, 0.281, 0.514),
]
inside, outside, low, high = functions(POD)
END = POD[-1][0]
# The ribbon rounds the front lip, bows down and runs along the undercut.
edge = profile(
    (-1.155, 0.999),
    (-0.863, 0.834),
    (-0.626, 0.788),
    (-0.28, 0.862),
    (-0.106, 0.903),
    (0.148, 1.068),
    (0.352, 1.219),
    (0.48, 1.145),
    (0.588, 0.723),
)
wave = profile(
    (-1.155, 1.925),
    (-0.896, 1.985),
    (-0.609, 2.095),
    (-0.291, 2.055),
    (0.012, 1.994),
    (0.157, 1.838),
    (0.304, 1.447),
    (0.424, 1.231),
    (0.588, 0.781),
)
stripe = profile(
    (-1.155, 0.023),
    (-0.807, 0.045),
    (-0.441, 0.079),
    (-0.118, 0.126),
    (0.09, 0.222),
    (0.237, 0.414),
    (0.402, 0.394),
    (0.532, 0.238),
    (0.588, 0.179),
)


def turn(a, y):
    t = signpow(sin(a), 0.593)
    z = signpow(cos(a), 0.628)
    x0 = inside(y)
    f = smooth(-1, -0.05, y)
    cut = f * smooth(0.16, -0.951, z) * (0.054 + 0.101 * smooth(-0.025, 0.529, y))
    sweep = 0.066 * smooth(0.386, END, y)
    x1 = outside(y) - cut
    x = mix(x0, x1, (1 + t) * 0.5)
    return V(
        (
            x,
            y + sweep * ((0.36 + 0.58 * z) - 0.68 * t),
            mix(low(y), high(y), 0.5 + 0.5 * z) - 0.016 * (1 - t) * f,
        )
    )


def normal(a, y):
    return unit((turn(a + 0.002, y) - turn(a - 0.002, y)).cross(turn(a, y + 0.0001) - turn(a, y - 0.0001)))


def inlet():
    # Rolled admission lip, a recessed throat and a backward-canted radiator.
    # The lower edge runs aft, leaving the two horns visible in head-on view.
    def inner(a):
        t = signpow(sin(a), 0.626)
        return V(
            (
                0.475 + 0.181 * t - 0.037 * smooth(1.45, 2.96, a % tau) * smooth(4.281, 3.33, a % tau),
                0.529 - 0.023 * t + 0.026 * cos(a),
                0.393 + 0.087 * signpow(cos(a), 0.727),
            )
        )

    def path(a, t):
        s = turn(a, END)
        e = inner(a)
        q = s.lerp(e, t)
        return q + Y * (0.048 * sin(t * pi) * (0.64 + 0.27 * cos(a)))

    surface("Inlet lip", SABLE, path, seq(56, 0, tau), 8, loop_u=True, face=Y)
    tube("Paint return", MINT, [path(a, 0.22) for a in seq(61, 0, tau)[:-1]], 0.0033, 7, True)

    def back(a):
        x, _, z = inner(a)
        return V((x, 0.464 - (z - 0.375) * 0.797, z))

    surface(
        "Ram duct",
        CARBON,
        lambda a, t: inner(a).lerp(back(a), t),
        seq(48, 0, tau),
        3,
        loop_u=True,
        flip=False,
    )
    pts = [back(a) for a in seq(40, 0, tau)[:-1]]
    polygon("Heat exchanger", GRILLE, pts, (0, 1, 0.797))
    for i in range(1, 15):
        a = i * pi / 15
        p = back(a)
        q = back(tau - a)
        rib("Cooling fin", TI, p + 0.002 * Y, q + 0.002 * Y, 0.00132, 0.00091, 5, Z, shade=0.58)
    # The oil cooler is a separate aperture in the lower shoulder.
    for j in range(3):
        p = back(0.83 + j * 0.467)
        rib(
            "Tension stay",
            BLACK,
            p + 0.012 * Y,
            V((0.36, 0.471, 0.393)) - 0.072 * Z + 0.064 * Y,
            0.005,
            0.003,
            6,
        )


def breach():
    # Cooling louvres and raised lips set into the sides of the engine.
    for j in range(6):
        y = -0.233 - 0.056 * j

        def face(u, v):
            a = mix(-1.28, -0.503, u)
            yy = y - 0.027 * v + 0.051 * u
            return turn(a, yy) + normal(a, yy) * (0.002 + 0.005 * sin(v * pi))

        surface("Gill aperture", SEAL, face, 9, 3, face=Z)
        tube("Gill leading lip", SABLE, [face(t, 0.53) for t in seq(9)], 0.0049, 5)
    # The dark return at the trailing cut-off reveals a short tunnel.
    a = POD[0][0]
    p = [turn(t, a) for t in seq(32, 0, tau)[:-1]]
    polygon("Vent exit", SEAL, p, -Y)
    tube("Vent seal", CARBON, p, 0.004, 6, True)


def marks():
    # Four tapering cheek accents on the upper surface. The lightest
    # interruption echoes the thin continuation that closes the lap.
    for j, y in enumerate([0.289, 0.097, -0.096, -0.274]):
        sign = 1 if j < 2 else -1

        def ink(u, t):
            a = mix(-1.26, 0.964, u)
            w = (0.026 + 0.003 * j) * smooth(0.0, 0.192, u) * smooth(1, 0.844, u) + 0.0011
            y0 = y + 0.109 * u - 0.038 * u * u + 0.01 * sign * sin(u * tau) + w * (2 * t - 1)
            return turn(a, y0) + normal(a, y0) * 0.00136

        surface("Four across", SABLE if j != 2 else AERO, ink, 32, 4, face=Z, occlude=False)


# A two-dimensional chart cut along the carbon underside. Negative V
# reserves an unambiguous wrap channel for rigid panels. Inlet and rear
# carry over the tongue of the artwork instead of smearing the last pixel.
# Across the tight radius parameterise the side by physical height.
# Using angle here gives the paint a zigzag at the superellipse equator.
above = profile((-1.536, 0.014), (-0.324, 0.082), (0, 0.121), (0.67, 0.272), (1.05, 0.433, 0.335))
down = profile(
    (-0.643, 0.433, 0.336),
    (-0.467, 0.505),
    (-0.129, 0.615),
    (0.296, 0.778),
    (0.613, 0.895),
    (0.861, 0.988),
    (0.99, 0.988),
)
along = profile(
    (-1.155, 0.991),
    (-0.716, 0.917),
    (-0.39, 0.734),
    (-0.054, 0.476),
    (0.226, 0.245),
    (0.427, 0.101),
    (0.588, 0.012),
)


def wrap(a, y):
    a = a - tau if a > 3.681 else a
    v = above(a) if a < 1.05 else down(-signpow(cos(a), 0.628))
    return (along(y), -0.125 - v)


def pod():
    ringline(
        "Sidepod",
        POD,
        turn,
        [
            (COAT, edge, 13),
            (SABLE, wave, 14),
            (MINT, lambda y: wave(y) + stripe(y), 7),
            (SABLE, 2.481, 10),
            (CARBON, 3.682, 6),
            (SABLE, 4.747, 4),
            (COAT, tau, 8),
        ],
        5,
        chart=wrap,
        exponent=0.603,
    )
    inlet()
    breach()
    marks()
    # Socket and fasteners of the detachable panel.
    for y in (-0.8, -0.637, -0.424, -0.125, 0.069, 0.282, 0.438):
        a = 2.364
        button("Panel rivet", turn(a, y), normal(a, y), 0.0041, TI, False)
    for a in (2.431,):
        tube("Flush joint", BLACK, [turn(a, y) for y in seq(46, -1.108, 0.511)], 0.0014, 4)
    for y in [-0.307, 0.222]:
        p = turn(0.762, y)
        button("Deck fastening", p, normal(0.762, y), 0.0067, TI)


def build():
    batch("Body")
    twins(pod)
