"""Kimi's portrait model. Domed forehead, narrow bridge and paired
whisker pads. The same surface is evaluated when painting the coat.
"""

import numpy as np
from forms import PI, TAU, blend, bump, curve, dome, sat, smooth, spline, stack

# Row height, half-width, centre profile at the front and back.
# Keep a little section around both poles for stable tangents.
skull = curve(
    [
        (-47, 0.21, 39.2, 38.9),
        (-46.5, 6.4, 45.1, 24),
        (-45.7, 10.6, 47.1, 16),
        (-43, 19.7, 48.5, 3.1),
        (-39, 27.3, 49.8, -11),
        (-33, 36.8, 49.7, -23),
        (-26, 45.6, 46.6, -31),
        (-18, 51.8, 45.6, -38.7),
        (-8, 54.2, 43.6, -45),
        (1, 54.3, 42, -48),
        (12, 52.7, 41, -49.6),
        (22, 50.6, 39.4, -49.3),
        (32, 45.2, 35.3, -46.4),
        (41, 36.3, 28.4, -39.8),
        (48, 24.6, 18.4, -32),
        (52, 14.1, 7.1, -21.6),
        (53.3, 7.8, 0.9, -14.7),
        (53.8, 3.9, -3.2, -10.2),
        (53.9, 0.33, -6.7, -7.21),
    ]
)
EYE_X = 21.64
EYE_Y = -0.763
RX, RY = 11.21, 10.54


def profile(y):
    return np.moveaxis(skull(np.clip(y, -47, 53.9)), -1, 0)


browline = curve(
    [
        (-47, 0, 12),
        (-30, 0, 12),
        (-24, 1.74, 12.6),
        (-19, 3.96, 12.6),
        (-14, 5.02, 11),
        (-9, 5.85, 10.5),
        (-3, 8.03, 12),
        (1, 10.08, 13.3),
        (5, 11.27, 16),
        (11, 11.34, 21.5),
        (17, 9.42, 27),
        (23, 7.92, 29),
        (30, 6.22, 29),
        (37, 4.52, 25),
        (46, 1.11, 19),
        (53.9, 0, 11),
    ]
)


def cheek(x, y, ca, front, back):
    s = np.abs(x)
    mid = (front + back) / 2
    # A broad, slightly flattened face falls away beside the temples.
    z = mid + ca * ((front - back) / 2) * (1 + 0.167 * sat(ca * 3) * (1 - ca * ca))
    u = s - EYE_X
    v = y - EYE_Y - 0.16 * u
    socket = dome(u, v, 13.7, 11.4)
    brow = dome(u + 1, v - 11.5, 19, 9.3)
    cheeks = dome(s - 28, y + 14, 15, 12)
    bridge = dome(x, y + 16, 8.8, 19)
    nose = dome(x, y + 24, 8.1, 8.4)
    high = dome(s - 9.2, y + 28.7, 12.1, 9.72)
    jowl = dome(s - 9.7, y + 32.4, 13.2, 6.15)
    cleft = dome(x, y + 32.6, 1.85, 6.2)
    chin = dome(x, y + 41, 12.9, 4.3)
    features = (
        1.7 * brow
        - 3.72 * socket
        + 2.6 * cheeks
        + 6.37 * bridge
        + 4.5 * nose
        + 7.19 * high
        + 3.66 * jowl
        - 1.64 * cleft
        + 3.41 * chin
    )
    h, w = np.moveaxis(browline(y), -1, 0)
    features += h * bump(x, w) + 2.61 * dome(s - 12, y + 35, 13.6, 6.3)
    z += features * smooth(0.02, 0.68, ca) * smooth(-47, -44, y)
    # Blend the rim around each cornea into the socket. The iris is
    # separate so we can close the lids over it on the same surface.
    a, b = window(x, y)
    rr = a * a + b * b
    gap = 41.61 - 5.15 * a + 0.72 * b + 4.55 * (1.0 - rr) - z
    return z + 0.5 * (gap + np.sqrt(gap * gap + 2.37)) * smooth(2.3, 1.31, rr) * smooth(
        0.2, 0.56, ca
    )


def point(a, y):
    r, f, b = profile(y)
    x = r * np.sin(a)
    return stack(x, y, cheek(x, y, np.cos(a), f, b))


def front(x, y, d=0):
    r, f, b = profile(y)
    return stack(x, y, d + cheek(x, y, np.sqrt(sat(1 - (x / r) ** 2)), f, b))


def lat(t):
    return 3.45 + 50.45 * np.sin(PI * (t - 0.5))


def face_uv(x, y):
    r = profile(y)[0]
    return 0.5 + np.arcsin(np.clip(x / r, -1, 1)) / TAU, (y + 47) / 100.9


# Eye coordinates have a small lift to the outside corner. Give the
# visible opening its own depth without punching through the temple.
def window(x, y):
    u = (np.abs(x) - EYE_X) / RX
    return u, (y - EYE_Y - 1.87 * u + 0.35 * u * u) / RY


def coat_flow(u, v, p=None):
    a = (u - 0.5) * TAU
    y = lat(v)
    q = np.abs(a) * 52
    s = np.sign(a)
    # Fur runs up the bridge and fans from each eye over the cheek.
    # At the crown it returns down behind the ears. Keep the texture
    # comb and the free-standing strands in this same local frame.
    cheeks = smooth(8, -13, y) * smooth(3, 15, q)
    side = smooth(9, 48, q)
    lower = smooth(-28, -40, y)
    pad = smooth(42, 22, q) * smooth(-18, -27, y)
    forehead = smooth(12, 24, y)
    back = smooth(86, 144, q)
    bridge = smooth(17, 5, q) * smooth(-19, -11, y)
    along = (
        0.812 * (0.9 + 0.1 * np.cos(y * 0.27)) * side
        + 0.635 * cheeks
        + 0.41 * forehead
        + 0.817 * pad
    )
    along *= s * smooth(0, 7, q) * smooth(164, 138, q)
    lift = (
        (1.0 - 0.534 * side) * (1.0 - 0.82 * cheeks)
        + 0.57 * bridge
        - 0.788 * pad
        - 0.72 * lower
        + 0.715 * forehead
    )
    lift -= 0.478 * smooth(-17, -42, y)
    lift = blend(lift, -0.84 - 0.67 * forehead, smooth(47, 133, q))
    length = (2.65 + 0.84 * side + 1.1 * back + 1.31 * lower) * (
        0.98 + 0.14 * np.sin(a * 13 + y * 0.17)
    )
    rise = 0.47 + 0.466 * side + 0.79 * back + 0.923 * lower
    # Keep the velvety nose and the edge of each eyelid unobstructed.
    x = profile(y[:, 0])[0][:, None].astype(y.dtype) * np.sin(a)
    ex, ey = window(x, y)
    trim = smooth(1.01, 1.346, np.sqrt(ex**2 + ey**2))
    muzzle = smooth(0.943, 1.332, np.sqrt((x / 8.25) ** 2 + ((y + 26) / 5.13) ** 2))
    mouth = 0.109 + 0.891 * smooth(
        0.87, 1.34, np.sqrt((x / 13.2) ** 2 + ((y + 34.8) / 3.51) ** 2)
    )
    size = blend(trim * muzzle * mouth, 1.0, smooth(41, 60, q))
    size *= 1.0 - 0.703 * dome(x, y + 17, 17, 10) * smooth(39, 17, q)
    top = smooth(29, 48, y)
    along = blend(along, 0.921 * np.sin(a), top)
    lift = blend(lift, np.cos(a), top)
    size *= smooth(-47, -45, y)
    return along, lift, length * size, rise * size


def portrait(m):
    m.grid(
        222,
        132,
        lambda u, v: point((u - 0.5) * TAU, lat(v)),
        0,
        wrap=True,
        groom=coat_flow,
    )


# Rows through the pinna. Roll the pale rim forwards, cup the pink
# interior back. The outer base joins the cheek just behind the eye.
ear = curve(
    [
        (0, 28.8, 11.2, 12.6, 3.1, 10.6),
        (0.13, 33, 20, 17.8, 6.9, 11.4),
        (0.27, 35.8, 30.3, 20.1, 13.48, 12.76),
        (0.5, 39.7, 44.7, 17.9, 14.1, 11.7),
        (0.68, 44.8, 57.1, 14.1, 12.2, 8.21),
        (0.83, 49.3, 66.2, 9.8, 12.4, 5.51),
        (0.94, 50.2, 72.7, 5.9, 12.8, 3.71),
        (0.985, 50.7, 74.5, 3.2, 13.0, 1.8),
        (1, 50.8, 75.1, 0.43, 13.0, 0.26),
    ]
)


def pinna(a, t):
    x, y, w, z, depth = np.moveaxis(ear(t), -1, 0)
    ca = np.cos(a)
    fx = np.sin(a)
    p = fx * w
    # Rounded tragus and the small return at the bottom of the pocket.
    notch = dome(fx - 0.561, t - 0.392, 0.292, 0.083)
    curl = dome(fx - 0.857, t - 0.288, 0.174, 0.048)
    pocket = dome(fx - 0.197, t - 0.414, 0.429, 0.142)
    shell = ca * depth + smooth(-0.7, 0.24, ca) * (
        1.47
        * depth
        * (fx * fx - 0.711)
        * smooth(0.124, 0.401, t)
        * smooth(0.987, 0.891, t)
        + 5.43 * notch
        - 3.3 * curl
        - 2.92 * pocket
    )
    return stack(
        x + 0.932 * p + 0.36 * shell,
        y - 4.99 * fx * (w / 17) + 0.97 * notch,
        z
        + shell * 0.932
        - 0.379 * p
        + 2.99 * fx * fx
        + 1.2 * bump(fx + 0.854, 0.135) * smooth(0.931, 0.676, t),
    )


def ear_flow(u, v, p=None):
    a = (u - 0.5) * TAU
    f = np.sin(a)
    depth = np.cos(a)
    rim = smooth(0.47, 0.99, np.abs(f)) * smooth(0.17, 0.563, v)
    patch = smooth(0.03, 0.571, depth)
    cross = patch * (0.134 - 1.18 * f) * (0.51 + rim)
    up = 0.734 - 0.41 * rim + 0.61 * (1.0 - patch)
    fine = smooth(0.37, 0.019, depth) + smooth(0.92, 1.0, v)
    length = 1.16 + 1.21 * fine + 1.18 * rim
    # The inside fringe fans across the darker pink cup.
    fringe = dome(f + 0.762, v - 0.533, 0.171, 0.234) * patch
    cross += 1.28 * fringe
    up -= 0.84 * fringe
    length += 5.7 * fringe
    size = 1 - 0.8 * smooth(0.832, 0.961, v)
    return (
        cross,
        up,
        length * size,
        (0.434 + 0.446 * rim + 0.38 * fine + 0.94 * fringe) * size,
    )


def ears(m):
    for s in (-1, 1):

        def patch(sx, sy, s=s):
            return pinna((sx - 0.5) * TAU, sy) * [s, 1, 1]

        m.grid(
            77,
            53,
            patch,
            2,
            wrap=True,
            reverse=s < 0,
            blend_to=lambda u, v, s=s: (1 if s < 0 else 2, smooth(0.07, 0.45, v)),
            groom=ear_flow,
        )


# Lobed rhinarium. Round the upper wings into the bridge and recess
# the two nostrils just ahead of the pale pads that carry the whiskers.
tip = curve(
    [
        (0, 0.26),
        (0.035, 1.4),
        (0.14, 2.67),
        (0.37, 4.04),
        (0.51, 6.1),
        (0.62, 8.18),
        (0.77, 8.47),
        (0.91, 7.49),
        (1, 5.83),
    ]
)


def nose(u, v):
    w = u * 2 - 1
    a = np.abs(w)
    x = w * tip(v)
    y = (
        -31.98
        + 9.89 * v
        + smooth(0.43, 1, v) * (0.813 * bump(a - 0.73, 0.37) - 0.21)
        + 0.62 * a * a * bump(v - 0.5, 0.3)
    )
    d = 1.44 + 1.87 * bump(v - 0.475, 0.371)
    d *= smooth(1.06, 0.43, a) * smooth(1.18, 0.863, v) * smooth(-0.05, 0.21, v)
    d += 1.42 * dome(a - 0.78, v - 0.74, 0.196, 0.156)
    d += 0.437 * dome(a - 0.38, v - 0.31, 0.24, 0.27)
    d -= 0.34 * dome(a, v - 0.28, 0.12, 0.293)
    d -= 1.66 * dome(a - 0.692, v - 0.569 - 0.152 * (a - 0.675), 0.192, 0.127)
    return front(x, y, 0.22 + d)


def chin(m):
    m.grid(47, 31, nose, 3)

    def patch(u, v):
        p = nose(u, v)
        return p

    for s in (-1, 1):

        def crease(t, s=s):
            a = 0.498 + 0.469 * t
            b = 0.349 + 0.278 * np.sin(t * 1.98)
            return patch(0.5 + 0.5 * a * s, b) + [0, 0, 0.09]

        m.strand(
            crease,
            lambda t: 0.11 + 0.361 * np.sin(PI * t) ** 0.636,
            4,
            edges=7,
            steps=18,
            depth=0.41,
        )
        smile = spline(
            [
                (0, -33.8),
                (1.41, -35.22),
                (4.17, -36.44),
                (6.9, -36.84),
                (9.82, -36.38),
                (13.7, -34.28),
            ]
        )

        def lip(t, s=s, smile=smile):
            a, b = smile(t).T
            return front(a * s, b, 0.146)

        m.strand(
            lip,
            lambda t: 0.098 + 0.624 * (1 - t) ** 0.72,
            5,
            edges=7,
            steps=32,
            depth=0.56,
        )

    def cleft(t):
        return front(0 * t, -30.41 - 3.51 * t, 0.328 + t * 0.094)

    m.strand(cleft, lambda t: 0.423 + 0.084 * t, 5, edges=8, steps=12)


def follicle(j, i):
    x = i * 3.12 + 12.8 + j * 0.164 + (1 if j == 0 else 0)
    y = -23.4 - 3.17 * j + i * 0.57
    return x, y


def vibrissae(m):
    # Upper leads stay dark over the pale pads. The longer white
    # whiskers fan down, forwards and outwards by different amounts.
    fan = [
        # row, root, crest rise, reach X, tip Y, reach Z, material
        (0, 0, 5.4, 45.0, -27.0, 26.0, 6),
        (0, 1, 6.9, 57.0, -18.0, 15.0, 7),
        (1, 0, 1.3, 29.0, -44.0, 29.0, 8),
        (1, 1, 2.4, 49.0, -42.0, 26.0, 6),
        (1, 2, 4.1, 61.0, -34.0, 17.0, 7),
        (1, 3, 5.3, 54.0, -29.0, 4.0, 8),
        (2, 0, -1.3, 17.0, -56.0, 27.0, 8),
        (2, 1, -1.5, 37.0, -59.0, 23.0, 7),
        (2, 2, 0.4, 57.0, -51.0, 14.0, 8),
        (2, 3, 3.7, 57.0, -38.0, 3.0, 8),
        (1, 3, 1.4, 72.0, -44.0, -12.0, 7),
        (2, 1, 0.2, 43.0, -67.0, -1.0, 8),
    ]
    rng = np.random.default_rng(707)
    for side in (-1, 1):
        for row, i, rise, reach, tip, forward, style in fan:
            x, y = follicle(row, i)
            start = front(x, y, -0.27)
            dx = reach * rng.uniform(0.957, 1.075)
            dy = tip - y + rng.uniform(-1.8, 1.9)
            dz = forward + rng.uniform(-4.0, 4.0)
            elevation = rise * rng.uniform(0.87, 1.1)

            def curve(
                t, start=start, dx=dx, dy=dy, dz=dz, elevation=elevation, side=side
            ):
                s = 1 - t
                return (
                    start
                    + stack(
                        dx * t * (1.0 + 0.083 * t * s),
                        elevation * 3.0 * t * s
                        + 0.166 * dy * 3.0 * t * t * s
                        + dy * t**3,
                        15.2 * 3 * t * s * s
                        + (dz * 0.79 + 7.4) * 3 * t * t * s
                        + dz * t**3,
                    )
                ) * [side, 1, 1]

            m.ribbon(curve, style)
        for x, y, dx, dy, dz in [
            (24.0, 15.2, 26.1, 15.1, 14.0),
            (28.0, 17.7, 21.8, 25.0, 18.0),
            (30.6, 16.0, 26.0, 10.3, 21.0),
        ]:
            start = front(x, y, -0.11)

            def arc(t, start=start, dx=dx, dy=dy, dz=dz, side=side):
                return (
                    start
                    + stack(
                        dx * t,
                        dy * t + 11.7 * t * (1.0 - t),
                        dz * t + 9.3 * t * (1.0 - t),
                    )
                ) * [side, 1, 1]

            m.ribbon(arc, 8, steps=18)


def ear_fringe(m):
    # Fine white fans from the leading fold into the ear cup.
    for side in (-1, 1):
        rng = np.random.default_rng(129 - 12 * side)
        for f, height, drift, rise, reach, count in (
            (-0.766, 0.441, 11.0, 5.6, 1.9, 15),
            (-0.835, 0.493, 14.0, 4.6, 1.3, 14),
            (-0.794, 0.573, 15.4, 1.4, -1.81, 20),
            (-0.84, 0.627, 12.6, 1.7, -1.21, 16),
            (-0.814, 0.686, 10.3, -1.9, -2.31, 13),
            (0.641, 0.361, -3.0, 5.6, 3.11, 10),
        ):
            for _i in range(count):
                root = np.arcsin(f + rng.uniform(-0.072, 0.114))
                v = height + rng.uniform(-0.036, 0.046)
                start = pinna(root, v)
                dx = drift * rng.uniform(0.57, 1.06)
                dy = rise + rng.uniform(-2.72, 1.66)
                dz = reach + rng.uniform(-1.22, 1.97)

                def path(t, start=start, dx=dx, dy=dy, dz=dz, side=side):
                    return (
                        start
                        + stack(
                            dx * t,
                            dy * t + 5.1 * t * (1.0 - t),
                            dz * t + 5.02 * t * (1.0 - t),
                        )
                    ) * [side, 1, 1]

                m.ribbon(
                    path,
                    9,
                    steps=9,
                    blend_to=(1 if side < 0 else 2, smooth(0.07, 0.45, v)),
                )
