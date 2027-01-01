"""Single seater wheel, sprung shift controls and a separate rear brake."""

from jig import *
from grip import handle, grip
from controls import instruments, operating_panel, icon, transfer


def sidepack(sign):
    def point(x, y, z):
        return V((x * sign, y, z))

    # A magnetic catch and return spring behind the carbon shifter.
    x, y, _ = jig.paddle
    cylinder("Pin", BRONZE, point(x, y, -0.012), point(x, y, 0.047), 0.00365, 10, 0.00089)
    for z in (-0.007, 0.043):
        block("Yoke", SEAL, point(x, 0.031, z), (0.016, 0.044, 0.006), 0.002)
    for j in range(2):
        rib(
            "Connector",
            BLACK,
            point(0.054, 0.017, 0.025 + j * 0.008),
            point(0.054, 0.04, 0.014 + j * 0.008),
            0.004,
            0.004,
            6,
            X,
        )
    batch("Upshift" if sign > 0 else "Downshift")
    outline = [
        point(a, y, b)
        for a, b in [
            (0.041, 0.032),
            (0.091, 0.070),
            (0.104, 0.070),
            (0.108, 0.06),
            (0.108, 0.004),
            (0.103, -0.018),
            (0.073, -0.018),
            (0.041, 0.003),
        ]
    ]
    roll_plate("Shift paddle", CARBON, curve(outline, 2, True), Y, 0.005, 0.0014)
    tube("Paddle grip", PIPING, [point(0.106, y, 0.061), point(0.106, y, 0.004)], 0.0026, 7)
    icon("Shift", 9 if sign > 0 else 8, point(0.089, y - 0.0028, 0.047), 0.015)
    for z in (-0.006, 0.006, 0.018, 0.030):
        tube("Slot", SEAL, [point(0.079, y - 0.0027, z - 0.004), point(0.098, y - 0.0027, z)], 0.0011, 5)
    batch("Steering")


def rear_brake():
    # Left third and little fingers take up the secondary paddle,
    # independent of the gearshift, to operate the rear brake circuit.
    x, y, z = jig.lever
    p = V((-x, y, z))
    cylinder("Trunnion", BRONZE, p - Z * 0.016, p + Z * 0.016, 0.0037, 12, 0.00072)
    for drop in (-0.013, 0.013):
        block("Bracket", CARBON, p + Z * drop - Y * 0.015, (0.018, 0.04, 0.005), 0.001)
    batch("Hydraulic")
    points = [
        (0.032, -0.048),
        (0.032, -0.032),
        (0.077, -0.026),
        (0.107, -0.025),
        (0.108, -0.054),
        (0.092, -0.065),
        (0.068, -0.064),
    ]
    roll_plate("Rear paddle", CARBON, curve([(-u, y, h) for u, h in points], 2, True), Y, 0.0055, 0.0014)
    block("Safety stripe", HONEY, (-0.101, y, -0.04), (0.009, 0.006, 0.027), 0.0025, 2)
    transfer("Brake", (520, 408, 240, 97), (-0.078, y - 0.0031, -0.044), 0.038, 0.0117)
    batch("Steering")


def wheel():
    batch("Steering")
    footprint = [
        (0, 0.081),
        (0.056, 0.081),
        (0.082, 0.086),
        (0.1, 0.088),
        (0.118, 0.077),
        (0.12, 0.058),
        (0.091, 0.059),
        (0.077, 0.053),
        (0.077, 0.034),
        (0.072, -0.012),
        (0.08, -0.057),
        (0.116, -0.061),
        (0.109, -0.082),
        (0.091, -0.09),
        (0.062, -0.088),
        (0, -0.083),
    ]
    edge = footprint + [(-x, z) for x, z in reversed(footprint[1:-1])]
    plan = curve([(x, 0, z) for x, z in edge], 2, True)
    roll_plate("Carbon wheel", CARBON, plan, Y, 0.033, 0.005, 3)
    roll_plate("Instrument panel", PAD, [p * 0.891 - Y * 0.014 for p in plan], Y, 0.015, 0.003)
    for s in [-1, 1]:
        block("Bridge", SUEDE, (s * 0.095, 0, -0.013), (0.064, 0.027, 0.022), 0.009, 2)
    twins(handle)
    instruments()
    operating_panel()
    lathe(
        "Release",
        BRONZE,
        (0, 0.019, 0),
        Y,
        [
            (0.036, 0),
            (0.034, 0.008),
            (0.026, 0.013),
            (0.026, 0.037),
            (0.03, 0.04),
            (0.03, 0.05),
            (0.024, 0.053),
        ],
        23,
    )
    cylinder("Hub", BLACK, (0, 0.017, 0), (0, 0.069, 0), 0.024, 24, 0.003)
    for s in (-1, 1):
        sidepack(s)
    rear_brake()
    batch("Body")


def build():
    wheel()
    for s in (-1, 1):
        grip(s)
