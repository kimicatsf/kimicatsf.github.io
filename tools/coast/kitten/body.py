"""Reach over the pit wall. The two forelegs are deliberately different.
Near side is +Z. All 'left' and 'right' in this module face the camera.
"""

import numpy as np
from forms import PI, TAU, blend, curve, smooth, spline, stack

SILL = -81


# Shoulder pivot, wrist and knuckle offsets, in the same units as face.
def stance(s):
    return 47 * s, -67, -72, 59 * s, -66, 69 - 6 * s


# Height, width at the ribs, front, back.
torso = curve(
    [
        (-161, 59, -26, -184),
        (-131, 67, -8, -167),
        (-99, 70, 4, -149),
        (-76, 70, 12, -126),
        (-59, 63, 22, -108),
        (-49, 53, 29, -94),
        (-37, 45, 29, -78),
        (-26, 42, 27, -67),
        (-13, 39, 21, -59),
        (3, 32, 10, -47),
        (13, 21, -4, -35),
        (16, 0.3, -19, -19.4),
    ]
)


def mantle(u, v):
    a = (u - 0.5) * TAU
    y = v * 177 - 161
    x, f, b = np.moveaxis(torso(y), -1, 0)
    c = np.cos(a)
    ruff = 1.31 * np.sin((y + 57) * 0.264 - 0.651 * c) * smooth(-127, -33, y)
    x = (x + ruff) * np.sin(a)
    z = (f + b) * 0.5 + ((f - b) * 0.5 + ruff) * c
    return stack(x, y, z)


def bib_flow(u, v, p=None):
    q = (u - 0.5) * TAU
    y = v * 177 - 161
    s = np.sin(q)
    t = smooth(-81, -49, y)
    length = 4.6 + 1.7 * t
    rise = 1.9 + 0.61 * t
    return (0.46 + 0.417 * t) * s, -0.813 + 0.238 * s * s, length, rise


def neck(m):
    # The top of the ruff follows the neck as the head tilts.
    m.grid(
        107,
        50,
        mantle,
        10,
        3,
        wrap=True,
        groom=bib_flow,
        blend_to=lambda u, v: (0, smooth(0.586, 1.0, v)),
    )


# Axial distance from the wrist, centre (X, height above the base),
# width and depth radii. The bend at the elbow stays behind the sill.
section = curve(
    [
        (-187, 43, -12, 0.37, 0.37),
        (-182, 43, -7, 15, 12),
        (-169, 45, 1, 23.7, 23),
        (-151, 46, 7, 25.8, 26.2),
        (-131, 47, 14, 25.5, 24.3),
        (-114, 49.4, 19.5, 24.9, 21.0),
        (-85, 54, 21.21, 22.4, 19.43),
        (-61, 56.8, 19.1, 19.63, 18.7),
        (-42, 58.5, 17.5, 18.3, 17.48),
        (-21, 60.1, 15.53, 16.9, 15.94),
        (-5, 59.4, 14.63, 16.5, 14.55),
        (5, 58.34, 14.76, 17.79, 14.46),
        (17, 56.9, 14.04, 20.61, 14.76),
        (26, 55.3, 13.97, 21.3, 13.88),
        (31, 54.19, 13.17, 19.51, 12.63),
        (36, 53.39, 12.7, 14.73, 9.0),
        (38, 53.0, 12.47, 0.23, 0.21),
    ]
)


def foreleg(s, u, v):
    a = (u - 0.5) * TAU
    z = v * 225 - 187
    x, y, w, h = np.moveaxis(section(z), -1, 0)
    x = s * (x + w * np.sin(a))
    y = SILL + y + h * np.cos(a)
    # Flatten the supporting side, round the leading edge of the pad.
    y = blend(y, np.maximum(SILL + 0.03, y), smooth(-96, -53, z))
    return stack(x, y, z + stance(s)[-1])


def claw_flow(u, v, p=None):
    a = (u - 0.5) * TAU
    z = v * 225 - 187
    size = 1.0 - 0.573 * smooth(3, 36, z)
    return (
        np.sin(a) * (0.32 + 0.141 * np.sin(7.1 * v)),
        0.88 + 0.12 * np.cos(a),
        3.21 * size,
        1.14 * size,
    )


def digit(s, i, u, v):
    # Four toes, centre pair longer. Make a gentle hollow between
    # the knuckles, including a slight taper towards the inside.
    row = [
        (-14.35, 9.97, 29.1, 6.01, 8.76, 11.3),
        (-5.73, 11.02, 32.6, 7.35, 10.39, 13.38),
        (4.25, 11.46, 33.66, 7.78, 10.97, 13.53),
        (13.9, 10.43, 29.1, 6.46, 9.33, 12.29),
    ]
    x, h, z, w, r, d = row[i]
    a = (u - 0.5) * TAU
    b = 0.99 * PI * (v - 0.5)
    f = np.cos(b)
    t = d * np.sin(b)
    pos = 54.21 - t * 0.091 + x + 0.052 * t * np.sign(x) + w * f * np.sin(a)
    y = SILL + h + r * np.cos(a) * f - t * 0.023
    return stack(s * pos, y, z + t + stance(s)[-1] - 0.145 * (y - SILL - h))


def finger_flow(u, v, p=None):
    a = (u - 0.5) * TAU
    return (
        np.sin(a) * 0.37,
        0.876 + 0.217 * np.cos(a),
        1.79 - 0.52 * v,
        0.487 + 0.21 * u,
    )


def forepaws(m):
    for s in (-1, 1):
        left = s < 0
        arm = 4 if left else 5
        paw = arm + 2
        # One weight pair per row. Split at a ring where the foreleg
        # has full influence so both sides deform to the same seam.
        for start, end, rows, bone, joint in [
            (-187, -72, 26, 3, arm),
            (-72, 38, 50, arm, paw),
        ]:

            def curve_z(u, v, start=start, end=end):
                return u, (start + (end - start) * v + 187) / 225

            def point(u, v, s=s, curve_z=curve_z):
                return foreleg(s, *curve_z(u, v))

            def joint_at(u, v, start=start, end=end, bone=bone, joint=joint):
                z = start + (end - start) * v
                return joint, smooth(-167, -79, z) if bone == 3 else smooth(-25, 14, z)

            m.grid(
                53,
                rows,
                point,
                11 if left else 12,
                bone,
                reverse=s > 0,
                wrap=True,
                uv=curve_z,
                blend_to=joint_at,
                groom=claw_flow,
            )
        for i in range(4):
            m.grid(
                25,
                19,
                lambda u, v, s=s, i=i: digit(s, i, u, v),
                13 if left else 14,
                paw,
                wrap=True,
                reverse=s > 0,
                groom=finger_flow,
            )

        # Four digital pads and one scalloped palm. Most visible on
        # the backswing before the paw comes back to rest.
        for x, z, r, h, d in [
            (-14.97, 29.0, 3.54, 2.41, 4.79),
            (-5.91, 33.4, 4.11, 2.34, 5.21),
            (4.0, 34.2, 4.32, 2.47, 5.52),
            (13.3, 29.8, 3.98, 2.51, 4.55),
            (0.1, 17.43, 10.2, 3.39, 8.62),
        ]:

            def pad(u, v, s=s, x=x, z=z, r=r, h=h, d=d):
                a = u * TAU
                b = (v - 0.5) * 0.99 * PI
                palm = r > 6
                f = np.cos(b) * (
                    1.0 + 0.209 * np.cos(3 * a) * np.cos(b) if palm else 1.0
                )
                dx = np.sin(a) * r * f
                dz = np.cos(a) * d * f
                return stack(
                    s * (54.21 + x + dx),
                    SILL + (2.84 if palm else 1.97) + np.sin(b) * h,
                    z + stance(s)[-1] + dz,
                )

            m.grid(23 if r > 6 else 15, 10, pad, 15, paw, wrap=True, reverse=s < 0)


tail_curve = spline(
    [
        (-20, -118, -149),
        (-39, -91, -181),
        (-57, -55, -183),
        (-71, -17, -178),
        (-92, 18, -164),
        (-122, 39, -147),
        (-145, 37, -129),
        (-154, 23, -116),
        (-151, 6, -109),
    ]
)
hook = curve(
    [
        (0, 10.4),
        (0.24, 11.67),
        (0.65, 10.28),
        (0.866, 9.2),
        (0.932, 8.98),
        (0.962, 8.23),
        (0.985, 6.33),
        (0.997, 3.64),
        (1, 0.23),
    ]
)


def tail_flow(u, v, p=None):
    a = (u - 0.5) * TAU
    taper = 1.0 - 0.77 * smooth(0.933, 0.997, v)
    return 0.14 * np.sin(a), np.ones_like(u), 4.87 * taper, 2.2 * taper


def tail(m):
    from forms import unit

    def twist(u, v):
        a = u * TAU
        p = tail_curve(v)
        norm = unit(tail_curve(v, nu=1))
        lateral = unit(np.cross(np.array([0.41, 0.61, 1.0]), norm))
        other = np.cross(norm, lateral)
        return (
            p
            + (np.cos(a) * hook(v))[..., None] * lateral
            + (np.sin(a) * hook(v))[..., None] * other
        )

    for i in range(4):

        def param(u, v, i=i):
            return u, (v + i) * 0.25

        m.grid(
            26,
            21 + (7 if i == 3 else 0),
            lambda u, v, param=param: twist(*param(u, v)),
            16,
            3 if i == 0 else i + 7,
            wrap=True,
            groom=tail_flow,
            uv=param,
            blend_to=lambda u, v, i=i: (8 + i, smooth(-0.15, 1.15, v) * 1.08 - 0.04),
        )
