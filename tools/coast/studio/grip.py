"""Knuckles, glove gussets, external seams and stitched microsuede."""

from jig import *
from controls import print_layer, WORDMARK, NUMBER77, SIGIL


def handle():
    # The hand sewn cover flows into machined shoulders at the controls.
    # A short flat on the outside locates the knuckles without looking.
    def centre(z):
        return V(
            (
                jig.grip + 0.0054 * smooth(0.018, 0.047, abs(z)) - 0.022 * smooth(0.047, 0.077, abs(z)),
                -0.003 * smooth(-0.014, 0.061, z),
                z,
            )
        )

    def leather(z, a, r=0):
        d = centre(z + 0.00032) - centre(z - 0.00032)
        h = unit(d.cross(-Y))
        bead = 0.0005 * cos(5 * a + 127 * z)
        extra = 0.0034 * smooth(0.03, 0.054, z) * smooth(0.078, 0.054, z)
        bump = smooth(-0.076, -0.046, z) * smooth(0.077, 0.04, z)
        return (
            centre(z)
            + h * (0.0151 + r + extra + (bead + 0.0015) * bump) * signpow(cos(a), 0.817)
            + Y * (0.0172 + r + extra * 0.65 + (bead + 0.0014) * bump) * sin(a)
        )

    surface(
        "Grip",
        SUEDE,
        leather,
        seq(36, -0.078, 0.076),
        seq(18, 0, tau),
        loop_v=True,
        flip=True,
        uv=lambda z, a: ((z + 0.079) / 0.155, a / tau),
    )
    for a, m in [(2.447, KID), (4.057, PIPING)]:
        edge = [leather(z, a, 0.00065) for z in seq(25, -0.071, 0.066)]
        tube("Welt", m, edge, 0.00092, 5)
        stitch("Top thread", THREAD, edge, 0.0042, 0.0028, 0.00043)
    for s in (-1, 1):
        p = centre(0.069 * s)
        block("Retainer", CARBON, p, (0.032, 0.044, 0.034), 0.013, 3, Quaternion(Y, s * -0.813))
        tube("Flash", MINT, [leather(0.061 * s, a, 0.001) for a in seq(23, 0, tau)], 0.00155, 5, True)


def finger(name, path, width, knuckle):
    n = 11
    step = len(path) - 1

    def sizes(i):
        u = i / step
        taper = 1.0 - 0.146 * u
        return width * taper * (1.0 - 0.86 * smooth(0.876, 1, u)) * (1.0 + 0.052 * cos(6 * pi * u))

    p = tube(name, PALM, path, [sizes(i) for i in range(step + 1)], n)

    def weights(i):
        return (i / step, knuckle)

    p.uv = [weights(i // n) for i in range(len(p.vertices))]
    cap = circle("Tip", PALM, path[-1], unit(path[-1] - path[-2]), width * 0.13, 10)
    cap.uv = [(1, knuckle)] * 10
    for id, side in enumerate((-1, 1)):
        # The external seams are beyond the pressure area of each finger.
        # Keep the seam attached as the fingers draw in a paddle.
        edges = []
        for i in range(step + 1):
            a = path[max(0, i - 1)]
            b = path[min(step, i + 1)]
            t = unit(b - a)
            away = unit(t.cross(Z))
            d = unit(0.92 * side * Z + away * 0.44)
            if knuckle < 0.3:
                d = unit(-Y * 0.615 + X * 0.321 + Z * 0.417 * side)
            edges.append(path[i] + d * (sizes(i) * 0.964))
        strip = tube("Stitch", PIPING if id else KID, edges, 0.00095, 5)
        strip.uv = [weights(i // 5) for i in range(len(strip.vertices))]


def grip(sign):
    # Build one half and reflect the geometry at the end. The printed
    # letters use reversed UVs on the opposite glove to stay readable.
    batch("RightHand" if sign > 0 else "Hands")
    first = len(parts)
    # Profile along wrist-to-palm axis, X across, Y forward, Z up.
    knots = [
        (-0.172, 0.187, -0.027, 0.039, 0.037),
        (-0.163, 0.188, -0.028, 0.046, 0.043),
        (-0.159, 0.188, -0.029, 0.051, 0.048),
        (-0.153, 0.188, -0.029, 0.052, 0.048),
        (-0.139, 0.187, -0.027, 0.053, 0.047),
        (-0.112, 0.187, -0.022, 0.047, 0.044),
        (-0.1, 0.187, -0.019, 0.043, 0.042),
        (-0.094, 0.186, -0.017, 0.042, 0.042),
        (-0.086, 0.184, -0.013, 0.044, 0.044),
        (-0.076, 0.182, -0.008, 0.041, 0.045),
        (-0.059, 0.179, 0.001, 0.039, 0.049),
        (-0.043, 0.176, 0.005, 0.041, 0.053),
        (-0.028, 0.171, 0.005, 0.039, 0.054),
        (-0.015, 0.169, 0.002, 0.031, 0.05),
        (-0.011, 0.166, 0.003, 0.015, 0.03),
    ]
    x, z, w, h = [profile(*[(k[0], k[j]) for k in knots]) for j in range(1, 5)]

    def loft(t, a, offset=0):
        # Folds gather just past the elastic, where the wrist flexes.
        r = 1.0 + offset
        r += (
            0.045
            * (0.6 * sin(t * 417 + a * 3) + 0.56 * cos(607 * t - 2 * a))
            * smooth(0.036, 0.004, abs(t + 0.092))
        )
        r += 0.035 * sin(5 * a + 1.3) * smooth(-0.109, -0.02, t)
        return V((x(t) + w(t) * r * cos(a), t, z(t) + h(t) * r * sin(a)))

    surface("Gauntlet", PALM, loft, seq(46, -0.172, -0.011), seq(30, 0, tau), loop_v=True)
    # Rolled cuff and a dark elastic liner underneath the suit sleeve.
    ellipsoid(
        "Jersey lining", PALM, (0.187, -0.146, -0.027), (0.049, 0.048, 0.044), n=22, rings=14, shade=0.48
    )
    edge = [loft(-0.158, a, 0.014) for a in seq(37, 0, tau)[:-1]]
    tube("Cuff welt", PIPING, edge, 0.0019, 6, True)
    for i in range(4):
        t = -0.159 - 0.003 * i
        tube("Elastic", PALM, [loft(t, a, 0.018) for a in seq(26, 0, tau)[:-1]], 0.00155, 5, True)
    ellipsoid("Palm support", PALM, (0.171, -0.032, 0.001), (0.031, 0.014, 0.051), 19, 9)

    def welt(material, lower, width, cut=0):
        def fabric(t, a):
            v = lower + 0.0028 * cos(a + cut) + 0.0032 * sin(2 * a) - 0.0029 * cos(3 * a - 0.1)
            return loft(v + t * width, a, 0.033 + 0.024 * sin(pi * t))

        surface("Gauntlet panel", material, fabric, 4, seq(31, 0, tau), loop_v=True)

    welt(PIPING, -0.146, 0.0083)
    welt(KID, -0.133, 0.0028)
    welt(PIPING, -0.100, 0.013, 0.52)
    welt(PALM, -0.085, 0.004)
    welt(KID, -0.081, 0.003)
    # Small double chevron runs from the index knuckle down the back
    # of the glove, just above an embroidered Kimi signature.
    for angle, m, breadth in [(1.165, KID, 0.306), (1.01, PIPING, 0.113), (-0.72, PIPING, 0.192)]:

        def stripe(t, s):
            return loft(t, angle + 0.114 * sin(71 * t) + breadth * s, 0.034)

        surface("Gusset", m, stripe, seq(15, -0.076, -0.022), 4)

    def mark(u, v):
        return loft(-0.076 + u * 0.047, 0.719 - 0.39 * v + 0.118 * u, 0.047)

    print_layer("Glove", WORDMARK, mark, X, 14, 6, reverse=sign < 0)

    def number(u, v):
        return loft(-0.116 + 0.023 * u, 0.57 - 0.338 * v, 0.068)

    print_layer("Cuff patch", NUMBER77, number, X, 7, 3, reverse=sign < 0)

    def cheek(u, v):
        return loft(-0.037 - 0.031 * v, 2.86 - 1.11 * u + 0.033 * v, 0.054)

    print_layer("Cheek badge", SIGIL, cheek, Z - X, 17, 9, reverse=sign < 0)
    for a in [1.61, 2.909]:
        p = [loft(t, a + 0.12 * sin(t * 53), 0.011) for t in seq(19, -0.071, -0.026)]
        tube("Top stitch", PIPING, p, 0.00073, 5)

    for j in range(4):
        zz = 0.0392 - 0.0236 * j
        ax = 0.17 + 0.0018 * smooth(0.016, 0.047, abs(zz))
        long = j < 2
        p = curve(
            [
                (ax + 0.007, -0.047, zz + 0.006),
                (ax + 0.029, -0.028, zz + 0.003),
                (ax + 0.034, 0.0, zz),
                (ax + 0.022, 0.023, zz),
                (ax + 0.003, 0.032, zz),
                (ax - 0.016, 0.033 if long else 0.029, zz - 0.003),
                (ax - 0.027 if long else ax - 0.023, 0.024 if long else 0.021, zz - 0.004),
            ],
            3,
        )
        finger("Finger", p, 0.0123 if j == 3 else 0.0131, 1.0 if long else 0.5)
    thumb = curve(
        [
            (0.179, -0.054, 0.018),
            (0.157, -0.049, 0.026),
            (0.146, -0.043, 0.037),
            (0.138, -0.039, 0.046),
            (0.126, -0.035, 0.047),
        ],
        4,
    )
    finger("Thumb", thumb, 0.0177, 0.25)
    # Keep actual glove and finger dimensions. Location measured
    # across the pair of handles, not from a circular rim diameter.
    for part in parts[first:]:
        for v in part.vertices:
            v.x += jig.grip - 0.17
    if sign < 0:
        originals = parts[first:]
        del parts[first:]
        for part in originals:
            mirror(part)
    batch("Body")
