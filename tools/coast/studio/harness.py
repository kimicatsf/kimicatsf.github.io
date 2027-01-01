"""Webbing and rotary catch for the seated driver.
Lengths and clearances are tailored to the seat and thighs of the game mesh.
"""

from jig import *
from controls import print_layer, NUMBER77


def ribbon(name, path, width, face, upright=False):
    # The shoulder run is ruled across the chest. For the lap belt the
    # ruling rolls around the outside of the leg. v is across the webbing.
    n, w, arc = [], [], [0]
    for i in range(len(path)):
        tangent = unit(path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)])
        out = unit(X.cross(tangent)) if upright else unit(tangent.cross(Y))
        if not upright and out.z < 0:
            out = -out
        n.append(out)
        w.append(unit(tangent.cross(out)))
        if i:
            arc.append(arc[-1] + (path[i] - path[i - 1]).length)

    def belt(i, t):
        roll = 0.00117 * sin(t * pi) + 0.00027 * sin(t * 14 + i * 1.2)
        return path[i] + w[i] * ((t - 0.5) * width) + n[i] * roll

    surface(
        name,
        HARNESS,
        belt,
        list(range(len(path))),
        6,
        face=face,
        uv=lambda i, t: (t, arc[i] + 0.02),
    )
    # A shallow folded edge catches the light at a low driver eye.
    for v in (0, 1):
        tube("Welting", HARNESS, [belt(i, v) for i in range(len(path))], 0.0012, 4)


def belts(s):
    # The shoulder run clears the suit under both edges, including beside
    # the tighter curve of the collar. Terminate on the upper steel tab.
    path = curve(
        [
            (s * 0.097, -0.052, 0.55),
            (s * 0.097, 0.019, 0.612),
            (s * 0.12, 0.119, 0.627),
            (s * 0.123, 0.201, 0.607),
            (s * 0.112, 0.252, 0.578),
            (s * 0.104, 0.284, 0.531),
            (s * 0.097, 0.329, 0.468),
            (s * 0.079, 0.378, 0.414),
            (s * 0.049, 0.422, 0.387),
            (s * 0.024, 0.455, 0.381),
        ],
        4,
    )
    ribbon("Harness", path, 0.050, Y + Z, True)

    # Two bars of an alloy shoulder-height adjuster, a dark rebate and
    # the webbing wrapping back over the second bar.
    q = Quaternion(X, 0.668)
    p = V((s * 0.097, 0.331, 0.469))
    block("Webbing clasp", BUCKLE, p, (0.064, 0.013, 0.052), 0.005, 2, q)
    block("Slot", BLACK, p + q @ (Y * 0.007), (0.053, 0.004, 0.039), 0.002, 1, q)
    block("Webbing", HARNESS, p + q @ (Y * 0.009), (0.049, 0.006, 0.033), 0.002, 1, q)
    block("Bar", TI, p + q @ (Y * 0.012), (0.059, 0.005, 0.007), 0.002, 1, q)
    for side in (-1, 1):
        button("Adjuster", p + q @ V((0.029 * side, 0.014, 0)), q @ Y, 0.0024, BRONZE)

    lap = curve(
        [
            (s * 0.18, 0.367, 0.259),
            (s * 0.174, 0.42, 0.303),
            (s * 0.151, 0.447, 0.342),
            (s * 0.12, 0.464, 0.361),
            (s * 0.087, 0.479, 0.366),
            (s * 0.051, 0.484, 0.368),
            (s * 0.036, 0.484, 0.368),
        ],
        3,
    )
    ribbon("Lap strap", lap, 0.05, Z)
    block("Lap tab", TI, (s * 0.033, 0.483, 0.368), (0.042, 0.042, 0.005), 0.002, 1)
    block("Lap loop", BUCKLE, (s * 0.046, 0.483, 0.369), (0.011, 0.054, 0.007), 0.002, 1)

    # Narrow pair return from below the seat through the lap rings.
    forking = curve(
        [
            (s * 0.019, 0.336, 0.248),
            (s * 0.009, 0.473, 0.292),
            (s * 0.011, 0.528, 0.338),
            (s * 0.022, 0.517, 0.364),
            (s * 0.027, 0.486, 0.378),
            (s * 0.026, 0.454, 0.378),
        ],
        3,
    )
    ribbon("Loop", forking, 0.016, Y + Z, True)
    lug = V((s * 0.021, 0.461, 0.380))
    q = Quaternion(Z, s * 0.481)
    block("Shoulder tongue", TI, lug, (0.043, 0.04, 0.006), 0.002, 2, q)
    block("Bail", BUCKLE, lug - q @ (Y * 0.014), (0.052, 0.01, 0.008), 0.002, 1, q)


def latch():
    # The catch stands above the two sets of tabs. The pointer is proud of
    # the drum, above the seven teeth of the bronze setting ring.
    p = V((0, 0.486, 0.362))
    lathe(
        "Catch",
        BUCKLE,
        p,
        Z,
        [(0.031, 0), (0.033, 0.003), (0.033, 0.020), (0.031, 0.022), (0.023, 0.022), (0.023, 0.024)],
        24,
    )
    cylinder("Drum", BLACK, p + Z * 0.021, p + Z * 0.027, 0.0232, 24, 0.0015)
    for a in seq(6, 0.21, pi - 0.21):
        q = Quaternion(Z, a)
        block("Tooth", BRONZE, p + q @ V((0.027, 0, 0.022)), (0.005, 0.002, 0.002), 0.0007, 1, q)
    block("Latch", RED, p + V((0, -0.006, 0.028)), (0.057, 0.013, 0.007), 0.002, 2)
    cylinder("Catch insert", SABLE, p + Z * 0.026, p + Z * 0.032, 0.0145, 20, 0.001)
    print_layer(
        "Racing number", NUMBER77, lambda u, v: p + V(((u - 0.5) * 0.02, (0.5 - v) * 0.0114, 0.0325)), Z
    )
