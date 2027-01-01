"""Printed trim, physical shift lamps, screen and rotary selectors."""

from jig import *

NUMBER77 = (812, 297, 190, 108)
WORDMARK = (743, 5, 274, 94)
SIGIL = (750, 103, 264, 177)
LABEL = (0, 405, 482, 102)
BRAKE = (520, 408, 240, 97)
CAST = (770, 407, 235, 100)
CHART = (0, 0, 736, 304)


def print_layer(name, cell, point, normal, us=1, vs=1, material=TEXTILE, reverse=False):
    x, y, w, h = cell

    def ink(t, v):
        return ((x + (1 - t if reverse else t) * w) / 1024, 1 - (y + v * h) / 512)

    surface(name, material, point, us, vs, face=normal, uv=ink, occlude=False)


def transfer(name, cell, p, w, h, reverse=False):
    print_layer(name, cell, lambda u, v: V(p) + V((w * (u - 0.5), 0, h * (0.5 - v))), -Y, reverse=reverse)


def icon(name, index, p, size):
    transfer(name, (4 + 80 * index, 320, 64, 64), p, size, size)


def bolt(p, r=0.003, axis=-Y):
    p = V(p)
    cylinder("Screw", TI, p, p + axis * r * 0.48, r, 10)
    circle("Socket", SEAL, p + axis * r * 0.54, axis, r * 0.56, 6)


def instruments():
    centre = V(jig.screen)
    w, h = jig.display
    block("TFT case", CARBON, centre + Y * 0.012, (w + 0.012, 0.021, h + 0.010), 0.004, 3)
    block("Screen seal", SEAL, centre + Y * 0.0045, (w + 0.005, 0.007, h + 0.005), 0.002)
    block("Bonded glass", LENS, centre + Y * 0.003, (w, 0.004, h), 0.0013)
    # Inset outside the display glass. The game fits a live
    # 16:9 TFT over the dark window, and lights the actual lens caps.
    y, z = -0.0215, jig.indicator
    block("Shift strip", SEAL, (0, y + 0.005, z), (0.115, 0.012, 0.016), 0.003, 2)
    for sign in (-1, 1):
        for k in range(7):
            px = sign * ((4.5 - k) * 0.00829 if k < 5 else 0.0468 + (k - 5) * 0.0074)
            r = 0.00312 if k < 5 else 0.00251
            start = V((px, y - 0.0017, z))
            cylinder("Lamp ring", BUCKLE, start + Y * 0.0015, start - Y * 0.00054, r + 0.00057, 10)
            surface(
                "Shifter",
                SHIFT,
                lambda a, t: start + V((r * t * cos(a), -0.0021 + 0.0014 * t * t, r * t * sin(a))),
                seq(12, 0, tau),
                4,
                face=-Y,
                loop_u=True,
                uv=lambda a, t: ((k + 1) / 8, t),
                shade=0.8,
            )
        bolt((sign * 0.0518, -0.022, 0.075), 0.0027)


def selector(index, x, z, material, position):
    # Twelve castellation notches, a fine pointer and a piano-key scale.
    axis = V((x, -0.022, z))
    size = 0.0118 if index != 1 else 0.0136
    finger = Quaternion(Y, position * tau / 12)
    circle("Scale", SEAL, axis, -Y, size + 0.0074, 26)
    for i in range(12):
        d = V((sin(tau * i / 12), 0, cos(tau * i / 12)))
        u = axis + d * (size + 0.0025) - Y * 0.00058
        cylinder(
            "Graduation", EAR if i == 5 else MILK, u, u + d * (0.0042 if i % 3 == 0 else 0.00254), 0.00058, 5
        )
    cylinder("Encoder heel", TI, axis, axis - Y * 0.0037, size, 24, 0.00077)
    cylinder("Rotary", BLACK, axis - Y * 0.003, axis - Y * 0.014, size * 0.89, 24, 0.00093)
    for j in range(12):
        angle = j * tau / 12
        p = axis + size * 0.87 * V((sin(angle), 0, cos(angle)))
        cylinder("Detent", CARBON, p - Y * 0.005, p - Y * 0.012, 0.0013, 5)
    circle("Anodised cap", material, axis - Y * 0.0141, -Y, size * 0.806, 22)
    block("Key", BLACK, axis - Y * 0.016, (0.0064, 0.008, size * 1.971), 0.002, 2, finger)
    block("Flag", MILK, axis - Y * 0.0202 + finger @ (Z * 0.005), (0.0027, 0.0005, 0.009), 0.00024, 1, finger)
    transfer(
        "Function", (48 + 156 * index, 463, 139, 46), axis + Z * (size + 0.011) - Y * 0.0002, 0.016, 0.0058
    )


def operating_panel():
    transfer("Maker", WORDMARK, (0, -0.0224, -0.01545), 0.025, 0.0087)
    for j, (x, z, m, p) in enumerate(
        [(-0.04, -0.053, MINT, 3), (0, -0.052, EAR, -1), (0.04, -0.053, HONEY, 0)]
    ):
        selector(j, x, z, m, p)
    for side in [-1, 1]:
        # Thumb switches at the edge of the plate leave room for each
        # index finger to operate its own sprung paddle from behind.
        for j, (x, z, c) in enumerate(
            [(0.074, 0.068, EAR), (0.064, 0.023, MINT), (0.064, 0.001, HONEY), (0.065, -0.021, MILK)]
        ):
            p = V((side * x, -0.015, z))
            cylinder("Bezel", BLACK, p, p - Y * 0.007, 0.0096, 14, 0.0012)
            cylinder("Anodised rim", AL, p - Y * 0.007, p - Y * 0.008, 0.0083, 16)
            cylinder("Momentary", c, p - Y * 0.008, p - Y * 0.012, 0.0074, 19, 0.00128)
            icon("Symbol", j + (4 if side > 0 else 0), p - Y * 0.0124, 0.0119)
        for x, z in [(0.094, 0.069), (0.092, -0.069), (0.063, 0.041), (0.063, -0.046)]:
            bolt((x * side, -0.0176, z), 0.0023)
        for k in range(6):
            cylinder(
                "Thumb roller",
                PIPING if k == 2 else BUCKLE,
                (0.0694 * side, -0.014, 0.047 + 0.0024 * k),
                (0.0784 * side, -0.014, 0.047 + 0.0024 * k),
                0.00158,
                8,
            )
