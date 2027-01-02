"""Double wishbones, pushrods and steering links with moving outer joints."""

from jig import *


def axle(i):
    front = i < 2
    f = FRONT if front else REAR
    s = 1 if i & 1 else -1

    def p(x, forward, h):
        return V((s * x, forward, h))

    hub = V((s * f.x, f.y, f.z))

    def joint(x, y, z):
        return hub + V((s * x, y, z))

    # UV 0 is 2 plus the corner index and the weight along a rigid link. Both
    # outboard ends follow the upright. Inboard ends stay on the tub.
    def blend(start, a, b):
        axis = b - a
        for part in parts[start:]:
            part.uv = [(2 + i, clamp((v - a).dot(axis) / axis.length_squared)) for v in part.vertices]

    def on_hub(start):
        for part in parts[start:]:
            part.uv = [(2 + i, 1)] * len(part.vertices)

    def link(name, a, b, size, mat=CARBON, guide=Y):
        batch("Body")
        cylinder(name + " insert", TI, a - s * 0.018 * X, a + s * 0.018 * X, 0.021, 9, 0.002)
        cylinder(name + " flange", BLACK, a - s * 0.026 * X, a + s * 0.008 * X, 0.029, 10)
        batch("Rods")
        n = len(parts)
        axis = unit(b - a)
        rib(name, mat, a, b, size, 0.01152, 10, guide)
        cylinder(name + " rod end", TI, b - axis * 0.058, b, 0.01042, 9, closed=False)
        blend(n, a, b)
        n = len(parts)
        if name.startswith("Trailing"):
            ellipsoid("Ball joint", BUCKLE, b, (0.023, 0.022, 0.017), 10, 7)
            cylinder("Pin", TI, b - Z * 0.023, b + Z * 0.023, 0.008, 6)
        on_hub(n)

    x = -f.width * 0.5 - 0.019
    bot = joint(x, 0, -0.102)
    top = joint(x - 0.002, -0.007, 0.089)
    if front:
        link("Leading lower", p(0.14, 1.802, 0.282), bot, 0.028)
        link("Trailing lower", p(0.185, 1.147, 0.252), bot, 0.027)
        link("Leading upper", p(0.149, 1.824, 0.402), top, 0.027)
        link("Trailing upper", p(0.181, 1.301, 0.412), top, 0.026)
        nod = joint(x - 0.001, 0.067, 0.021)
        link("Rack", p(0.145, 1.696, 0.358), nod, 0.0165, BLACK)
        n = len(parts)
        rib("Steering arm", TI, nod, bot + Z * 0.108, 0.011, 0.012, 7, X)
        cylinder("Tie rod bolt", AL, nod - Z * 0.013, nod + Z * 0.013, 0.009, 8)
        on_hub(n)
        link("Damper rod", p(0.108, 1.422, 0.495), bot, 0.0155)
        batch("Body")
        for k in (1.351, 1.693):
            button("Witness", p(0.166, k, 0.427), s * X, 0.007)
    else:
        link("Leading lower", p(0.232, -0.904, 0.178), bot, 0.034)
        link("Trailing lower", p(0.139, -1.532, 0.213), bot, 0.031)
        link("Leading upper", p(0.203, -0.843, 0.402), top, 0.033)
        link("Trailing upper", p(0.128, -1.526, 0.393), top, 0.029)
        link("Toe link", p(0.137, -1.543, 0.269), joint(x - 0.011, -0.042, -0.043), 0.013, BLACK)
        link("Damper rod", p(0.108, -1.095, 0.54), bot, 0.0145)
        start = p(0.19, f.y, f.z)
        n = len(parts)
        cylinder("Half shaft", CARBON, start, joint(-0.042, 0, 0), 0.026, 14)
        cylinder("Splines", TI, joint(-0.269, 0, 0), joint(-0.153, 0, 0), 0.033, 12)
        for k in range(5):
            a = start + s * X * (0.026 + 0.014 * k)
            b = joint(-0.19 - 0.01 * k, 0, 0)
            for v in [a, b]:
                cylinder("Gaiter", BLACK, v, v + s * X * 0.009, 0.051, 12, 0.002)
        blend(n, start, joint(-0.042, 0, 0))
    batch("Body")


def build():
    for i in range(4):
        axle(i)
