"""A fitted single-seat tub. Keel, knee roll, head restraint and suit."""

from jig import *
from controls import print_layer, CHART
from harness import belts, latch
from graphics import print_on, PLATE


def seat():
    # Layered bead insert with anti-chafe edging and room for the knees.
    block("Seat insert", PAD, (0, 0.283, 0.223), (0.443, 0.448, 0.1), 0.048, 3)
    block("Foam", PAD, (0, 0.105, 0.399), (0.461, 0.101, 0.475), 0.046, 3, Quaternion(X, 0.392))
    block("Shoulder roll", SUEDE, (0, 0.035, 0.598), (0.43, 0.121, 0.138), 0.051, 3)
    # The cockpit wall reaches the curved elbow shield.
    for s in (-1, 1):
        block("Liner", FLOCK, (s * 0.238, 0.332, 0.347), (0.052, 0.618, 0.212), 0.023, 2)
        block(
            "Heel rest", PAD, (s * 0.102, 0.604, 0.296), (0.143, 0.264, 0.063), 0.031, 2, Quaternion(X, 0.248)
        )
        p = [
            (s * 0.215, 0.608, 0.374),
            (s * 0.217, 0.567, 0.343),
            (s * 0.212, 0.357, 0.289),
            (s * 0.195, 0.226, 0.307),
            (s * 0.196, 0.16, 0.366),
            (s * 0.212, 0.078, 0.522),
        ]
        run("Insert edge", FLOCK, p, 0.021, 10)
        run("Seat seam", PIPING, [(x - s * 0.017, y, z + 0.009) for x, y, z in p], 0.0018, 5)
    block("Forward bulkhead", FLOCK, (0, 0.674, 0.411), (0.451, 0.087, 0.33), 0.044, 3)
    block("Column boot", SEAL, (0, 0.681, 0.558), (0.086, 0.081, 0.096), 0.028, 3)
    end = HUB + Quaternion(X, jig.tilt) @ (Y * 0.162)
    cylinder("Column", TI, HUB + Quaternion(X, jig.tilt) @ (Y * 0.049), end, 0.018, 18)
    for i in range(4):
        p = mix(HUB, end, 0.509 + 0.081 * i)
        cylinder("Isolator", BLACK, p, p + Y * 0.009, 0.027, 16, 0.0009)
    for s in (-1, 1):
        run(
            "Loom",
            SEAL,
            [
                (s * 0.018, 0.671, 0.579),
                (s * 0.056, 0.686, 0.529),
                (s * 0.145, 0.662, 0.521),
                (s * 0.207, 0.645, 0.476),
            ],
            0.008,
        )
    # The passenger is only a few cm tall. The rubber mounting plate
    # straddles the right elbow pad without sticking into the glass.
    p = V(jig.charm)
    cylinder("Mount", FLOCK, p - Z * 0.042, p - Z * 0.004, 0.03, 26, 0.002)
    # A tracker tucked under the mirror. The green position light
    # is registered to the same plot as the driver's route book.
    panel = Quaternion(Z, 0.647) @ Quaternion(X, -0.456)
    origin = V((-0.24, 0.589, 0.628))
    block("Tracking unit", CARBON, origin, (0.099, 0.014, 0.046), 0.005, 2, panel)
    block("Bezel", SEAL, origin - panel @ Y * 0.006, (0.095, 0.004, 0.041), 0.0019, 2, panel)

    def face(u, v):
        return origin + panel @ V((0.091 * (u - 0.5), -0.00861, 0.0376 * (0.5 - v)))

    print_layer("Track map", CHART, face, panel @ (-Y), material=NAV)
    block("Tracker foot", SEAL, (-0.241, 0.589, 0.562), (0.074, 0.043, 0.031), 0.009, 2)
    cylinder("Strut", TI, (-0.24, 0.597, 0.571), origin, 0.007, 10)
    plate = V((-0.244, 0.512, 0.555))
    block("Commemorative badge", BRONZE, plate, (0.056, 0.116, 0.011), 0.004, 2)
    block("Badge inlay", SEAL, plate + Z * 0.005, (0.053, 0.111, 0.003), 0.001)
    print_on(
        "California",
        PLATE,
        lambda u, v: plate + V((0.023 - 0.046 * v, 0.045 - 0.09 * u, 0.0067)),
        1,
        1,
        Z,
        ENTRY,
    )
    for k in (-1, 1):
        button("Badge screw", plate + V((0, 0.05 * k, 0.006)), Z, 0.0021)


def pilot():
    batch("Occupant")
    # Thorax leans back under the roll structure. The two shoulder
    # caps are the starts of the live, articulated sleeves.
    block("Suit", CLOTH, (0, 0.239, 0.425), (0.321, 0.169, 0.397), 0.081, 3, Quaternion(X, 0.601))
    for s in (-1, 1):
        sp = V(jig.shoulder)
        sp.x *= s
        ellipsoid("Sleeve root", CLOTH, sp, (0.072, 0.089, 0.064), 22, 14)
        thigh = curve(
            [
                (s * 0.086, 0.297, 0.25),
                (s * 0.091, 0.428, 0.278),
                (s * 0.091, 0.541, 0.298),
                (s * 0.096, 0.638, 0.36),
                (s * 0.078, 0.726, 0.393),
            ],
            3,
        )
        tube("Thigh", CLOTH, thigh, [0.078 - 0.011 * t for t in seq(len(thigh) - 1)], 16)
        tube("Racing stripe", PIPING, [v + 0.062 * Z + s * 0.033 * X for v in thigh], 0.006, 7)
        belts(s)
    block("Waist", CLOTH, (0, 0.392, 0.297), (0.215, 0.163, 0.089), 0.044, 3)
    latch()
    # HANS yoke and restraint straps, balaclava, rolled fireproof collar.
    block("Neck restraint", CARBON, (0, 0.062, 0.608), (0.313, 0.06, 0.161), 0.024, 3, Quaternion(X, 0.136))
    for s in [-1, 1]:
        rib("Rest", CARBON, (s * 0.124, 0.066, 0.602), (s * 0.109, 0.243, 0.544), 0.029, 0.021, 9, X)
    axis = unit((0, 0.367, 0.93))
    neck = V((0, 0.185, 0.592))
    section = [
        (0.089, 0),
        (0.1, 0.011),
        (0.104, 0.029),
        (0.102, 0.037),
        (0.092, 0.042),
        (0.087, 0.049),
        (0.084, 0.057),
        (0.092, 0.067),
        (0.096, 0.073),
        (0.092, 0.079),
        (0.101, 0.105),
    ]
    lathe("Balaclava", PAD, neck, axis, section, 28)
    lathe("Collar", MINT, neck, axis, [(0.101, 0.005), (0.107, 0.012), (0.108, 0.022), (0.104, 0.03)], 30)
    batch("Body")


def build():
    batch("Cabin")
    seat()
    pilot()
