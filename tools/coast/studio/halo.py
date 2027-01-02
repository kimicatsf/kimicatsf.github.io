"""Halo forged around the shoulders, pitot boom, deflector and convex mirrors."""

from jig import *
from tub import wall


def half_ring():
    path = curve(
        [
            (-0.059, 0.645, 0.929),
            (0, 0.654, 0.921),
            (0.059, 0.645, 0.929),
            (0.144, 0.602, 0.939),
            (0.207, 0.507, 0.939),
            (0.246, 0.381, 0.921),
            (0.256, 0.263, 0.887),
            (0.252, 0.141, 0.849),
            (0.239, 0.048, 0.789),
            (0.222, -0.041, 0.702),
        ],
        5,
    )[5:]
    # Flattened frontal section and rounded forging on the lower edge.
    span = range(len(path))

    def normal(i):
        tangent = path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)] if i else X
        c = unit(Z.cross(tangent))
        a = unit(tangent.cross(c))
        return c, a

    axes = [normal(i) for i in span]

    def rail(i, a):
        f, v = axes[i]
        t = i / (len(path) - 1)
        w = smooth(0.24, 0, t) + smooth(0.73, 1, t)
        return (
            path[i]
            + f * (0.027 + 0.011 * w) * signpow(sin(a), 0.826)
            + v * (0.025 + 0.009 * w) * signpow(cos(a), 0.854)
        )

    ring = surface("Halo", AERO, rail, list(span), seq(18, 0, tau), loop_v=True, face=-Z)
    # A tangent across the mirrored first span prevents a crease in the
    # reflection where the two halves join under the driver's sight line.
    for j in range(0, len(ring.normals), len(span)):
        n = ring.normals[j]
        ring.normals[j] = unit((0, n.y, n.z))
    # Narrow cream tracer and a small vortex fence on the top section.
    tube("Halo hairline", MINT, [rail(i, 1.09) for i in span], 0.003, 6)
    outer = list(range(1, len(path) - 7))
    surface(
        "Splitter",
        CARBON,
        lambda i, v: (
            rail(i, 0.267)
            + axes[i][0] * (0.012 * v)
            + axes[i][1] * (0.009 * v * sin(pi * (i - 1) / (len(outer) - 1)))
        ),
        outer,
        2,
        face=Z,
    )
    p = (0.237, -0.021, 0.728)
    block("Rear clevis", CARBON, p, (0.092, 0.163, 0.113), 0.025, 2)
    cylinder("Pivot", TI, (0.267, -0.01, 0.751), (0.286, -0.01, 0.751), 0.027, 20, 0.002)
    button("Fast pin", (0.286, -0.01, 0.751), X, 0.0135, BRONZE)
    for y in [0.025, -0.054]:
        button("Clevis screw", (0.283, y, 0.721), X, 0.0066)
    # A small wind deflector at the base of the pillar.
    batch("Glass")

    def deflector(a, t):
        return (
            0.263 * sin(a) * (1 - 0.048 * t),
            0.464 + 0.252 * cos(a) - 0.047 * t,
            0.538 + 0.058 * cos(a) + t * (0.133 - 0.031 * sin(a)),
        )

    surface("Aeroscreen", GLASS, deflector, seq(18, 0, 0.798), 6, face=Y)
    # The outer hem belongs to the removable part of the screen. Do
    # not leave a wire floating across the driver's view when it is off.
    batch("Pillar")
    tube("Ground edge", SABLE, [deflector(a, 1) for a in seq(19, 0, 0.798)], 0.002, 5)
    batch("Body")
    tube("Glazing strip", CARBON, [deflector(a, 0.226) for a in seq(19, 0, 0.798)], 0.009, 7)


def post():
    # Separate post mesh so the driver can get the binocular view.
    data = [
        (0.574, 0.779, 0.045, 0.061),
        (0.609, 0.757, 0.045, 0.066),
        (0.655, 0.73, 0.026, 0.05),
        (0.754, 0.697, 0.017, 0.041),
        (0.847, 0.664, 0.016, 0.041),
        (0.886, 0.655, 0.022, 0.035),
        (0.906, 0.654, 0.042, 0.034),
        (0.927, 0.655, 0.063, 0.03),
    ]
    fore, h, b = functions(data)

    def ring(a, z):
        return V((h(z) * sin(a), fore(z) + b(z) * cos(a), z))

    batch("Pillar")
    surface("Titanium strut", CARBON, ring, seq(20, 0, tau), detail(data, 3), loop_u=True, flip=True)
    for s in [-1, 1]:
        tube("Glint", SABLE, [ring(s * 0.733, z) for z in seq(18, 0.601, 0.913)], 0.0022, 6)
    batch("Body")
    for x in [-0.052, 0.052]:
        button("Halo socket", (x, 0.763, 0.599), Z, 0.0084)
    block("Mount", CARBON, (0, 0.765, 0.589), (0.143, 0.14, 0.037), 0.016, 2)
    button("Certification stamp", (0, 0.655, 0.951), Z, 0.014, TI)


def saddle(name, y, a, half_span, length):
    # Form the foot against the actual curved safety cell rather than
    # balancing a planar block on the rail's tangent.
    def sample(t, r, lift):
        x = a + half_span * r * signpow(cos(t), 0.65)
        u = y + length * r * signpow(sin(t), 0.65)
        lateral = wall(x + 0.001, u) - wall(x - 0.001, u)
        along = wall(x, u + 0.0002) - wall(x, u - 0.0002)
        normal = unit(lateral.cross(along))
        return wall(x, u) + normal * lift, normal

    profile = [(1, -0.01), (1, 0.003), (0.9, 0.007), (0.67, 0.008), (0, 0.01)]
    surface(
        name,
        CARBON,
        lambda t, p: sample(t, *p)[0],
        seq(16, 0, tau),
        profile,
        loop_u=True,
        face=X + Z,
    )
    for t in (-pi / 2, pi / 2):
        p, n = sample(t, 0.698, 0.008)
        button("Stay stud", p, n, 0.0039, TI)
    return sample(0, 0, 0.003)[0]


def mirror_side(s):
    first = len(parts)
    center = MIRROR_BASE
    foot = saddle("Mirror foot", 0.661, 0.99, 0.122, 0.04)
    # Two feet and the little fence behind the aero mirror.
    a = center + V((-0.04, 0.047, -0.024))
    path = curve([foot, (0.282, 0.737, 0.557), (0.332, 0.748, 0.642), a], 5)
    tube("Mirror stalk", CARBON, path, [0.013 - 0.004 * t for t in seq(len(path) - 1)], 8)
    b = center + V((0.04, 0.037, -0.014))
    # The stay ends in a flanged foot, just outboard of the coaming.
    joint = saddle("Stay pad", 0.469, 1.054, 0.112, 0.036)
    rib("Mirror stay", CARBON, joint, b, 0.014, 0.007, 8, X)
    toward = unit(V(jig.eyes) - center)
    rear = unit((0.267, -1, -0.059))
    front = -unit(toward + rear)
    x = unit(V((1, 0, 0.025)) - front * front.dot(V((1, 0, 0.025))))
    z = unit(x.cross(front))

    def outline(a):
        return x * 0.089 * signpow(cos(a), 0.697) + z * 0.044 * signpow(sin(a), 0.742)

    def casing(a, t):
        g = 0.5 * pi * t
        return center + outline(a) * cos(g) + front * (0.089 * sin(g)) - X * 0.008 * t * t

    surface("Cap", MINT, casing, seq(16, -0.07, pi + 0.07), seq(9), face=Z)
    surface("Housing", SABLE, casing, seq(16, pi + 0.07, tau - 0.07), seq(9), face=-Z)
    radius = 0.812
    origin = center + front * (radius - 0.008)

    def silver(a, t):
        radial = outline(a) * (0.921 * t)
        return radial - front * sqrt(radius**2 - radial.length_squared)

    def bezel(a, t):
        return mix(center + outline(a), origin + silver(a, 1), t) - front * (0.003 * sin(pi * t))

    angles = seq(32, 0, tau)
    surface("Flange", SEAL, bezel, angles, 3, loop_u=True, face=-Y)
    tube("Silver line", MILK, [casing(0.28, u) for u in seq(12, 0.03, 0.816)], 0.0026, 6)
    batch("LeftMirror" if s < 0 else "RightMirror")
    surface(
        "Convex glass",
        MIRROR,
        lambda a, t: origin + silver(a, t),
        angles,
        seq(5),
        norm=silver,
        uv=lambda a, t: (t, 0.5),
        face=-Y,
        loop_u=True,
    )
    batch("Body")
    if s < 0:
        made = parts[first:]
        del parts[first:]
        for part in made:
            mirror(part)


def build():
    batch("Body")
    twins(half_ring)
    post()
    for s in [-1, 1]:
        mirror_side(s)
