"""Paint the kitten in its own unwrapped coordinates, never from a
photograph. Mark positions refer to the surfaces in face.py."""

import json
import re
from pathlib import Path

import numpy as np
from face import coat_flow, ear_flow, follicle, lat, profile, window
from forms import TAU, bump, dome, sat, smooth, spline
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[3]


def colour(ink):
    return np.frombuffer(bytes.fromhex(ink), np.uint8).astype("f")


def grain(x, y, wavelength, seed):
    src = np.random.default_rng(seed).standard_normal((256, 256), dtype="f")
    return nd.map_coordinates(
        src, (y / wavelength, x / wavelength), order=1, mode="grid-wrap"
    )


def sample(w, h):
    return np.meshgrid(
        (np.arange(w, dtype="f") + 0.5) / w, (np.arange(h, dtype="f") + 0.5) / h
    )


class Paint:
    def __init__(self, x, base):
        self.rgb = np.empty((*x.shape, 3), "f")
        self.rgb[:] = colour(base)

    def tint(self, ink, t):
        self.rgb += (colour(ink) - self.rgb) * sat(t)[..., None]

    def lift(self, x):
        self.rgb += x[..., None]


# Soft, pressure-sensitive contours. A millimetre grid lets narrower
# lines survive the final combing without increasing the atlas size.
class Ink:
    px = 9

    def __init__(self, width=180, height=104, offset=48):
        self.offset = offset
        self.im = Image.new("L", (round(width * self.px), round(height * self.px)))
        self.draw = ImageDraw.Draw(self.im)

    def line(self, points, w=1.0, value=1.0):
        nodes = np.array(points)
        curve = spline(nodes)
        path = curve(
            np.linspace(
                0,
                1,
                int(np.sum(np.linalg.norm(np.diff(nodes[:, :2], axis=0), axis=1)) * 6)
                + 6,
            )
        )
        for p in path:
            x, y = p[:2]
            r = (
                w
                * (p[2] if len(p) > 2 else 1)
                * self.px
                * (0.737 if getattr(self, "thin", False) else 0.85)
            )
            if r < 0.2:
                continue
            x *= self.px
            y = (y + self.offset) * self.px
            self.draw.ellipse((x - r, y - r, x + r, y + r), round(value * 255))
        return self

    def at(self, x, y, blur=0.0):
        a = np.asarray(self.im, dtype="f") / 255
        if blur > 0:
            a = nd.gaussian_filter(a, blur * self.px)
        return nd.map_coordinates(
            a, ((y + self.offset) * self.px, x * self.px), order=1
        )


def road():
    code = (ROOT / "coast" / "core" / "route.mjs").read_text()
    match = re.search(r"export const stripes = (\[.*?\]);", code, re.DOTALL)
    data = np.array(json.loads(re.sub(r",\s*\]", "]", match[1])))
    # Remove the radius made for the cars inside the pointed tip.
    return np.concatenate((data[:20], data[26:]))


def forehead():
    p = Ink()
    p.thin = True
    p.line(
        [
            (1.7, 12, 0.03),
            (2.3, 16, 0.93),
            (1.2, 20, 1.12),
            (1, 24, 1.01),
            (3.4, 29, 1.57),
            (2.3, 35, 1.1),
            (2.16, 39, 1.02),
            (5.7, 45, 0.87),
            (6.7, 51, 0.47),
            (5.3, 53.6, 0.0),
        ]
    )
    p.line([(3.2, 10, 0.1), (4.8, 13, 1.12), (4.2, 18, 0.86), (4.8, 21, 0.42)], 1, 0.88)
    p.line(
        [
            (5.3, 16, 0.12),
            (6.05, 23, 1.16),
            (6.5, 27, 1.47),
            (10.4, 33, 1.16),
            (9.8, 37, 0.85),
            (13.3, 44, 1.3),
            (16.7, 49, 0.67),
            (21, 51, 0.2),
        ],
        1.16,
    )
    p.line(
        [(6.5, 32, 0.2), (7.2, 35, 0.81), (6.86, 39, 0.98), (7.86, 42, 0.13)], 1, 0.8
    )
    p.line(
        [
            (14, 7, 0.08),
            (15.3, 10, 0.9),
            (14.7, 14, 1.37),
            (11.1, 19, 1.09),
            (10.1, 24, 0.93),
            (12.8, 29, 0.97),
            (15.7, 33, 0.12),
        ],
        1.33,
        0.95,
    )
    p.line(
        [(16.7, 12, 0.1), (17.8, 15.2, 1.11), (17.1, 19, 0.48), (15.1, 22, 0.1)],
        1.18,
        0.7,
    )
    p.line(
        [(15.8, 26, 0.31), (17, 29.8, 1.2), (20, 33, 1.31), (27, 39.9, 0.3)], 1.45, 0.79
    )
    p.line([(21, 16, 0.12), (22, 20, 0.83), (24.4, 22, 0.35)], 1, 0.41)
    return p


def cheeks():
    path = Ink()
    # Express the profile in arc length on the cheek. The visible
    # near eye is left of the open tips as in the guide's side view.
    coords = road()
    q = 33.5 + coords[:, 0] * 0.137
    h = 6.42 - 0.162 * coords[:, 1] + 0.0149 * coords[:, 0]
    r = np.interp(
        np.arange(len(q)),
        [0, 3, 7, 13, 16, 19, 24, 29, 34, len(q) - 1],
        [0.54, 1.31, 1.6, 1.71, 1.63, 0.53, 1.55, 2.02, 1.47, 0.5],
    )
    main = list(zip(q, h, r, strict=True))
    path.line(main[:20], 1)
    path.line(main[19:], 1.07)
    # The faint curl by the eye, continuous only at a distance.
    path.line(
        [
            (q[-1], h[-1], 0.42),
            (30, -21.4, 0.91),
            (28, -17.4, 0.65),
            (30.6, -11.2, 0.37),
            (32, -8.9, 0.57),
            (31, -4.1, 0.51),
            (32.4, 0, 0.44),
            (q[0], h[0], 0.25),
        ],
        1.29,
        0.32,
    )
    path.line(
        [
            (33.5, -17.6, 0.1),
            (38, -17.8, 0.7),
            (42, -15, 0.83),
            (49, -14.2, 0.47),
            (53, -12.5, 0.18),
        ],
        1,
        0.64,
    )
    path.line([(32, -9, 0.22), (34.2, -10.4, 0.87), (36.3, -10.7, 0.23)], 1, 0.72)
    path.line([(26, -13, 0.01), (29, -13.2, 0.64), (32, -11.8, 0.32)], 1, 0.44)
    return path


def nape():
    p = Ink()
    p.line([(45, 21, 0.0), (57, 24, 1.51), (65, 20, 1.21), (74, 22, 0.07)], 0.93, 0.53)
    p.line([(59, 4, 0.14), (65, 8, 1.76), (74, 10.1, 1.1), (80, 6.6, 0.12)], 1.0, 0.38)
    p.line([(76, -19, 0.08), (90, -12, 1.18), (92, -5, 1.6), (91, 2, 0.56)], 1.0, 0.42)
    p.line(
        [(44, -26, 0.17), (51, -27, 1.47), (61, -26.5, 1.0), (69, -23, 0.04)], 1.0, 0.41
    )
    p.line(
        [
            (82, -24, 0.16),
            (91, -22, 1.71),
            (103, -16, 2.1),
            (105, -9, 1.11),
            (101, -6, 0.12),
        ],
        1.21,
        0.6,
    )
    p.line(
        [(85, 4, 0.11), (88, 9, 1.17), (96, 8, 2.13), (107, 11, 1.49), (111, 9, 0.02)],
        1.0,
        0.58,
    )
    p.line(
        [
            (105, 1, 0.02),
            (106, 5, 1.43),
            (112, 5, 1.66),
            (119, 1, 1.78),
            (114, -6, 0.92),
            (113, -10, 0.18),
        ],
        1.43,
        0.43,
    )
    p.line(
        [
            (119, -14, 0.06),
            (121, -12, 1.97),
            (129, -14, 2.3),
            (139, -11, 1.54),
            (136, -6, 1.12),
            (129, -4, 0.07),
        ],
        1.21,
        0.57,
    )
    p.line(
        [
            (138, 1, 0.12),
            (128, 3, 1.38),
            (125, 9, 1.98),
            (136, 15, 2.22),
            (141, 13, 0.08),
        ],
        1.0,
        0.57,
    )
    p.line(
        [
            (151, -19, 0.1),
            (148, -13, 2.89),
            (150, -7, 2.15),
            (155, -5, 1.47),
            (149, 4, 0.09),
        ],
        1.56,
        0.53,
    )
    p.line(
        [(166, 6, 0.35), (157, 9, 2.1), (159, 16, 1.45), (151, 18, 0.22)], 1.19, 0.32
    )
    p.line(
        [
            (166, -23, 0.83),
            (155, -26, 2.6),
            (145, -24, 2.4),
            (139, -23, 1.69),
            (128, -27, 0.02),
        ],
        1.0,
        0.38,
    )
    # Dark runs at the back of the head, between the ear bases.
    p.line(
        [
            (156, 8, 0.27),
            (145, 18, 2.82),
            (149, 26, 2.52),
            (140, 36, 3.74),
            (145, 45, 4.02),
            (128, 51, 1.54),
            (94, 53.4, 0.04),
        ],
        1.25,
        0.75,
    )
    p.line(
        [
            (121, 12, 0.1),
            (124, 18, 1.76),
            (119, 29, 1.73),
            (117, 34, 2.16),
            (108, 40, 0.53),
            (94, 45, 0.1),
        ],
        1.26,
        0.53,
    )
    p.line(
        [
            (99, 12, 0.2),
            (101, 21, 1.92),
            (109, 28, 1.48),
            (97, 33, 1.52),
            (84, 34, 0.43),
            (75, 41, 0.14),
        ],
        1.0,
        0.46,
    )
    p.line(
        [(44, 45, 0.06), (65, 48, 1.16), (105, 49, 1.46), (123, 46, 0.24)], 1.07, 0.38
    )
    return p


def brush(paint, flow, seed=77, amplitude=12.0, scale=6.4):
    # Trace back a short way through the local comb. One noise field
    # breaks the edge of each spot, a finer one varies individual hairs.
    h, w, _ = paint.shape
    u, v, length, _ = flow
    yy, xx = np.indices((h, w), dtype="f")
    amount = scale * np.minimum(2.43, length) / np.maximum(0.0001, np.hypot(u, v))
    angle = grain(xx, yy, 4.921, seed + 1) * 0.162
    dx, dy = (u + angle * v) * amount, (v - angle * u) * amount
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal((h, w), dtype="f")
    light = np.zeros_like(noise)
    for t in np.linspace(-0.161, 0.794, 9):
        light += nd.map_coordinates(
            noise, (yy - t * dy, xx - t * dx), order=1, mode="nearest"
        )
    light *= sat(length * 3) / 2.52
    streak = 0.24 + np.clip(light * 0.271, -0.25, 1.04)
    sample = (yy - dy * streak, xx - dx * streak)
    coat = np.empty_like(paint)
    for i in range(3):
        coat[..., i] = nd.map_coordinates(
            paint[..., i], sample, order=1, mode="nearest"
        )
    result = 0.512 * paint + 0.488 * coat
    t = light * amplitude + sat(length) * noise * (amplitude * 0.234)
    return result + t[..., None] * np.clip(result * 0.012, 0.626, 1.0)


def cap(w=2048, h=704):
    u, v = sample(w, h)
    y = lat(v)
    a = (u - 0.5) * TAU
    q = np.abs(a) * 52
    r = profile(y[:, 0])[0].astype("f")[:, None]
    x = r * np.sin(a)
    s = np.abs(x)
    f = smooth(84, 37, q)
    coat = Paint(u, "D8BC98")
    coat.tint("B79775", smooth(-14, 27, y) * 0.47 + smooth(35, 133, q) * 0.51)
    coat.tint(
        "FFF2DA",
        0.78 * smooth(-4, -26, y) + 0.46 * smooth(31, 17, abs(s - 23) + abs(y - 5)),
    )
    coat.tint("FFFAF1", smooth(-18, -39, y) * 0.96)
    coat.tint("FDF2DF", 0.79 * dome(x, y - 15, 13, 19) * f)
    coat.tint("9C7053", 0.39 * dome(x, y + 14, 11, 16) * f)
    coat.tint("BC855C", 0.68 * dome(s - 11, y + 25, 11, 7) * f)
    coat.tint(
        "FFFBF2",
        0.987 * dome(s - 11, y + 33, 16, 8) * f + 0.61 * smooth(-24, -32, y) * f,
    )
    coat.tint("FFF9F0", 0.552 * dome(s - 11.6, y + 15, 2.63, 9) * f)
    coat.tint("FFF4E4", 0.37 * dome(s - 9, y - 10.0, 11.0, 16.0) * f)
    dx = (
        0.472 * grain(a * 52, y, 4.1, 701)
        + 0.317 * grain(a * 52, y, 1.15, 702)
        + 0.193 * grain(a * 52, y, 0.61, 713)
    )
    dy = (
        0.395 * grain(a * 52, y, 4.5, 718)
        + 0.267 * grain(a * 52, y, 1.5, 719)
        + 0.209 * grain(a * 52, y, 0.51, 720)
    )
    # Warm guard hairs against the dark tabby lines, with pale trim.
    edges = np.maximum(
        cheeks().at(q + dx, y + dy, 0.138), nape().at(q + dx, y + dy, 0.237)
    )
    crown = forehead().at(q + dx * 0.89, y + dy, 0.277) * (
        0.82 - 0.303 * smooth(44, 53.5, y)
    )
    markings = np.maximum(crown, edges)
    top = smooth(36.2, 43, y)
    live = y[:, 0] > 36.0
    _, fore, rear = profile(y[live, 0])
    z = (fore + rear)[:, None] / 2 + (fore - rear)[:, None] * np.cos(a[live]) / 2
    zz = z.astype("f")
    xx = x[live]
    xx = xx + 0.438 * grain(xx, zz, 2.43, 634) + 0.376 * grain(xx, zz, 1.31, 635)
    zz += 0.42 * grain(xx, zz, 1.37, 636)
    dorsal = crown_back().at(np.abs(xx), zz, 0.248)
    markings[live] += top[live] * (dorsal - markings[live])
    coat.tint("F3DDBB", 0.46 * nd.gaussian_filter(markings, max(2.0, w / 290)))
    spot = nd.gaussian_filter(markings, w / 401)
    coat.tint("724934", sat(spot * 1.516))
    coat.tint("38281E", 0.738 * markings)
    m = sat(f * 1.2)
    # Pale spectacle, inner-corner tear and a dark line at the rim.
    du, dv = window(x, y)
    lens = np.sqrt(du**2 + dv**2)
    coat.tint("FFF3DA", 0.86 * bump(lens - 1.012, 0.539) * m)
    tear = dome(s - (12.6 - 0.181 * (-y)), y + 9, 1.46, 6.57) * m
    coat.tint("715035", 0.79 * tear)
    coat.tint("FAE7CD", 0.63 * smooth(1.23, 0.67, lens) * m)
    coat.tint("9C765B", smooth(16, 8, q) * dome(x, y + 24, 6.21, 3.3))
    # Six dots on the bridge sit above the separate whisker roots.
    for cx, cy, rx, ry in [
        (10.25, -16.68, 0.757, 0.765),
        (13.59, -16.07, 0.843, 0.826),
        (12.69, -19.53, 0.811, 0.782),
    ]:
        d = ((s - dx * 0.14 - cx - 0.197 * np.sign(x)) / rx) ** 2 + (
            (y + dy * 0.147 - cy - 0.163 * np.sign(x)) / ry
        ) ** 2
        coat.tint("785337", m * smooth(2.05, 0.39, d))
    for j in range(3):
        for i in range(4 if j != 0 else 2):
            xx, yy = follicle(j, i)
            spot = dome(s - xx - 0.53 * dx, y - yy + 0.41 * dy, 1.02, 0.93) * m
            coat.tint("7B5339", sat(spot * 1.281) * (1 - 0.085 * i))
    coat.lift(5.34 * grain(a * 52, y, 2.53, 553) + 3.63 * grain(a * 52, y, 1.08, 411))
    du, dv, size, rise = coat_flow(u, v)
    return brush(coat.rgb, (du, dv, np.maximum(0.743, size), rise), amplitude=10.2)


def pinnae(w=768, h=352):
    u, v = sample(w, h)
    a = (u - 0.5) * TAU
    x = np.sin(a)
    inside = smooth(-0.29, 0.16, np.cos(a))
    p = Paint(u, "C09A79")
    p.tint("9B674E", sat(v + 0.275))
    p.tint("EFE2C7", 0.986 * dome(x, v - 0.51, 0.493, 0.37) * (1 - inside))
    p.tint("ECD0AA", inside * 0.76)
    rim = (
        smooth(0.97, 0.71, abs(x))
        * smooth(0.193, 0.44, v)
        * smooth(1, 0.921, v)
        * inside
    )
    p.tint("CB8480", rim)
    p.tint("8F5244", 0.8 * dome(x - 0.014, v - 0.451, 0.814, 0.229) * rim)
    p.tint("F9AEA0", 0.841 * dome(x - 0.192, v - 0.76, 0.773, 0.291) * rim)
    p.tint("683B32", 0.911 * dome(x - 0.245, v - 0.419, 0.354, 0.124) * inside)
    p.tint("9D6C53", 0.739 * dome(x - 0.857, v - 0.31, 0.155, 0.069) * inside)
    p.tint("FFF2E1", 0.772 * dome(abs(x) - 0.888, v - 0.51, 0.163, 0.32) * inside)
    p.tint("F7EADC", 0.93 * dome(x - 0.59, v - 0.371, 0.258, 0.085) * inside)
    p.lift(
        4.7 * grain(a * 15, v * 55, 1.31, 198) + 4.21 * grain(a * 15, v * 55, 0.51, 622)
    )
    return brush(p.rgb, ear_flow(u, v), 116, 9.8, 6.9)


def bib(w=1280, h=424):
    from body import bib_flow

    u, v = sample(w, h)
    y = v * 177 - 161
    a = (u - 0.5) * TAU
    s = 52 * a
    q = np.abs(s)
    p = Paint(u, "D6B795")
    p.tint("AF8053", smooth(19, 113, q) * 0.867)
    p.tint("FFF2DD", smooth(91, 5, q) * 0.809)
    p.tint("FFF8EC", dome(q, y + 72, 31, 58) * 0.979)
    dx = grain(s, y, 4.1, 102) * 1.3 + grain(s, y, 1.42, 103) * 0.619
    dy = grain(s, y, 6.13, 104) * 1.24 + grain(s, y, 1.81, 105) * 0.544
    # Crescent collar and broken spotting down the chest.
    ink = Ink(178, 182, 161)
    ink.line(
        [
            (0, -59, 1.6),
            (11, -58, 2.19),
            (24, -55, 2.46),
            (31, -53, 2.72),
            (44, -50, 1.57),
            (56, -41, 1.9),
            (64, -37, 1.0),
            (86, -22, 0.05),
        ],
        1.4,
        0.84,
    )
    ink.line(
        [
            (0, -76, 0.21),
            (17, -74, 1.29),
            (29, -74, 1.5),
            (40, -70, 2.84),
            (61, -62, 2.57),
            (64, -59, 2.7),
            (88, -44, 0.42),
        ],
        1.1,
        0.56,
    )
    ink.line(
        [
            (74, -68, 0.26),
            (92, -55, 2.19),
            (100, -48, 3.57),
            (99, -36, 2.0),
            (91, -26, 0.13),
        ],
        1.1,
        0.59,
    )
    ink.line(
        [
            (27, -88, 0.07),
            (44, -80, 2.8),
            (51, -78, 4.01),
            (68, -88, 2.47),
            (81, -87, 0.76),
        ],
        1.27,
        0.78,
    )
    ink.line(
        [
            (74, -97, 0.61),
            (84, -98, 3.84),
            (92, -92, 4.78),
            (109, -91, 2.13),
            (124, -86, 0.19),
        ],
        1,
        0.59,
    )
    for i in range(4):
        for j in range(3):
            x = 11 + i * 21 + (j % 2) * 7
            yy = -94 - j * 26 - (i % 2) * 5
            ink.line(
                [
                    (x - 2, yy, 0.56),
                    (x, yy + 3, 2.63),
                    (x + 4, yy, 2.15),
                    (x + 3, yy - 4, 0.2),
                ],
                1.28,
                0.48,
            )
    dark = ink.at(q + dx, y + dy, 0.524)
    p.tint("65442D", dark)
    p.tint("39261E", dark**2 * 0.769)
    p.lift(6.31 * grain(s, y, 1.8, 605))
    return brush(p.rgb, bib_flow(u, v), 94, 9.3, 3.1)


def leg_spots(left):
    # Curled markings in the rug portrait and the guide's front view.
    ink = Ink(164, 229, 187)

    def stroke(nodes, w=1.0, v=1.0):
        ink.line([(x + 80, y, z) for x, y, z in nodes], w, v)

    stroke(
        [
            (-70, -93, 0.37),
            (-42, -89, 2.47),
            (-18, -92, 4.06),
            (-8, -86, 5.47),
            (2, -88, 3.94),
            (14, -95, 4.34),
            (34, -93, 5.08),
            (51, -99, 0.57),
        ],
        1.36,
    )
    stroke(
        [
            (-48, -70, 0.16),
            (-36, -75, 2.14),
            (-24, -76, 3.84),
            (-17, -71, 4.7),
            (-7, -67, 3.94),
            (1, -63, 4.06),
            (16, -61, 4.15),
            (26, -64, 1.86),
            (30, -67, 0.22),
        ],
        1.14,
    )
    stroke(
        [
            (14, -71, 0.43),
            (23, -79, 2.6),
            (31, -78, 3.7),
            (40, -84, 2.15),
            (56, -89, 0.32),
        ],
        1.2,
        0.94,
    )
    stroke(
        [
            (-43, -108, 0.17),
            (-17, -112, 3.91),
            (2, -116, 4.6),
            (20, -113, 5.17),
            (42, -108, 0.62),
        ],
        1.16,
        0.73,
    )
    stroke(
        [(12, -38, 0.45), (17, -43, 3.0), (26, -44, 4.5), (31, -47, 0.43)], 1.0, 0.64
    )
    if left:
        stroke(
            [
                (-11, -51, 0.21),
                (-3, -54, 1.73),
                (3, -53, 3.18),
                (10, -50, 2.76),
                (15, -49, 1.43),
                (19, -50, 0.25),
            ]
        )
        stroke(
            [
                (-3, -34, 0.68),
                (-9, -38, 2.05),
                (-6, -42, 4.74),
                (-4, -39, 4.36),
                (-4, -35, 2.67),
                (-8, -31, 0.34),
            ],
            1.02,
            0.93,
        )
        stroke(
            [
                (13, -28, 0.07),
                (8, -31, 3.83),
                (8, -39, 4.86),
                (12, -40, 4.88),
                (12, -36, 3.66),
                (14, -33, 2.45),
            ],
            1.28,
        )
        stroke(
            [
                (-3, -21, 0.1),
                (-6, -25, 2.14),
                (-4, -28, 3.24),
                (-1, -28, 3.16),
                (1, -26, 1.14),
            ]
        )
        stroke([(-12, -21, 0.23), (-15, -23, 1.97), (-16, -17, 0.42)], 1.13, 0.78)
        stroke(
            [(-9, -14, 0.17), (-5, -16, 1.86), (-3, -15, 2.06), (-2, -13, 0.14)],
            1.22,
            0.92,
        )
        stroke([(2, -8, 0.32), (6, -12, 2.64), (9, -11, 1.36), (10, -9, 0.19)])
    else:
        stroke(
            [
                (-18, -49, 0.21),
                (-10, -50, 1.59),
                (-2, -54, 2.6),
                (7, -49, 3.06),
                (17, -51, 0.16),
            ],
            1.12,
            0.72,
        )
        stroke(
            [
                (1, -32, 0.04),
                (4, -36, 3.29),
                (9, -38, 4.71),
                (12, -34, 6.15),
                (17, -32, 4.91),
                (24, -33, 0.42),
            ],
            1.2,
        )
        stroke(
            [(-3, -28, 0.08), (-7, -33, 4.08), (-9, -34, 3.29), (-12, -32, 1.19)],
            1.0,
            0.89,
        )
        stroke([(-14, -44, 0.06), (-9, -41, 2.24), (-4, -43, 1.84), (-3, -46, 0.42)])
        stroke([(13, -18, 0.13), (9, -22, 2.91), (4, -20, 2.2), (3, -17, 0.41)])
        stroke([(-12, -18, 1.13), (-8, -17, 1.51), (-6, -18, 0.14)])
        stroke([(-6, -13, 0.14), (-4, -12, 1.73), (1, -11, 0.2)], 1.37, 0.74)
    # The last two short bands sit just above the toes.
    stroke(
        [(-12, -3, 0.26), (-7, -5, 2.41), (-2, -4, 3.07), (4, -2, 2.51), (8, -3, 0.22)],
        1.0,
        0.91,
    )
    stroke([(-6, 8, 0.17), (-3, 5, 2.23), (0, 6, 2.01), (3, 7, 0.21)], 1.06, 0.78)
    stroke([(11, -3, 0.14), (13, -5, 1.56), (17, -7, 0.09)], 1.0, 0.49)
    return ink


def leg(left, w=512, h=688):
    from body import claw_flow

    u, v = sample(w, h)
    s = (u - 0.5) * TAU * 19.0
    z = v * 225 - 187
    p = Paint(u, "EDCFAC")
    p.tint("C3966D", smooth(0, -95, z) * 0.837)
    p.tint("FDF7E8", smooth(-47, 32, z) * 0.78)
    p.tint("FFFBEE", smooth(-4, -32, s) * 0.762)
    p.tint("FFF6E5", 0.8 * dome(s - 24, z + 73, 16, 36))
    seed = 677 if left else 488
    dx = grain(s, z, 4.2, seed) * 0.891 + grain(s, z, 1.07, seed + 1) * 0.461
    dy = grain(s, z, 4.8, seed + 2) * 1.04 + grain(s, z, 1.34, seed + 3) * 0.562
    fringe = leg_spots(left).at(s + 80 + dx, z + dy, 0.632)
    p.tint("936449", sat(2.27 * nd.gaussian_filter(fringe, 5.64)) * 0.967)
    p.tint("39271F", fringe * 0.878)
    p.lift(5.84 * grain(s, z, 2.1, seed + 4))
    return brush(p.rgb, claw_flow(u, v), seed + 5, 9.1, 3.6)


def toes(w=328, h=224):
    from body import finger_flow

    u, v = sample(w, h)
    p = Paint(u, "FAEFDA")
    p.tint("CB9569", 0.41 * smooth(0.56, 0.14, v))
    p.tint("FDF9F0", 0.78 * smooth(0.5, 0.85, v))
    p.lift(5.2 * grain(u * 53, v * 42, 1.13, 793))
    return brush(p.rgb, finger_flow(u, v), 777, 10.0, 6.0)


def crown_back():
    p = Ink(62, 120, 56)
    p.line(
        [
            (1.8, 36, 0.31),
            (1.8, 31, 0.53),
            (2.5, 26, 0.82),
            (1.9, 21.0, 0.84),
            (2.3, 16, 0.29),
            (2, 9, 0.972),
            (3.2, 2, 1.57),
            (2.1, -6, 1.18),
            (2.3, -8, 0.2),
        ],
        1.0,
        0.79,
    )
    p.line(
        [
            (6.4, 36, 0.42),
            (6.1, 31, 0.67),
            (6.0, 26, 1.21),
            (7.0, 22, 1.15),
            (6.8, 14, 1.01),
            (9, 8, 1.56),
            (10.0, -2, 1.21),
            (8.4, -6, 1.66),
            (9, -14, 0.14),
        ],
        1.21,
        0.893,
    )
    p.line([(5.71, 6, 0.06), (5.2, -1, 0.79), (6.43, -8, 0.25)], 1.0, 0.71)
    p.line(
        [
            (13, 32, 0.04),
            (17, 25, 1.2),
            (16, 20, 1.09),
            (14, 13, 1.41),
            (16, 9, 1.02),
            (16, 4.2, 0.09),
        ],
        1.15,
        0.64,
    )
    p.line(
        [
            (20, 14, 0.03),
            (22, 10, 1.1),
            (21, 5, 1.92),
            (16.0, -1, 1.01),
            (15, -5, 0.12),
        ],
        1.42,
        0.597,
    )
    p.line(
        [
            (6, -10, 0.13),
            (3, -15, 1.2),
            (4, -21, 2.29),
            (6.3, -27, 1.71),
            (5, -35, 2.63),
            (6, -48, 0.37),
        ],
        1.14,
        0.74,
    )
    p.line(
        [
            (17, -7, 0.6),
            (12, -11, 2.07),
            (14, -18, 1.53),
            (21, -24, 2.02),
            (24, -29, 1.31),
            (22, -36, 0.23),
        ],
        1.28,
        0.687,
    )
    p.line(
        [
            (27, 3, 0.02),
            (23, -2, 1.87),
            (22, -8, 1.27),
            (25, -11, 1.06),
            (27, -16, 0.11),
        ],
        1.21,
        0.51,
    )
    p.line(
        [(30, -5, 0.06), (32, -11, 1.93), (30, -19, 1.27), (24, -22, 0.17)], 1.27, 0.38
    )
    return p


def tail(w=320, h=696):
    from body import tail_flow

    u, v = sample(w, h)
    a = (u - 0.5) * TAU
    s = np.sin(a) * 10
    q = np.cos(a) * 10
    h = v * 269
    p = Paint(u, "D2B38E")
    p.tint("FFEBCB", 0.6 * sat((s + 5) / 16.0))
    p.tint("B99163", 0.73 * smooth(0.54, 0.14, v))
    d = grain(s, h, 4.11, 712) * 0.983 + grain(q, h, 2.18, 713) * 0.793
    # The pale breaks narrow as the bands darken into a black hook.
    center = h + d + 1.42 * np.sin(2.0 * a - v * 35.0)
    spots = np.zeros_like(v)
    for i, (y, r) in enumerate(
        [
            (31, 6.0),
            (69, 6.2),
            (100, 7.3),
            (135, 9.2),
            (169, 10.7),
            (202, 11.2),
            (231, 11.3),
            (261, 16.1),
        ]
    ):
        arc = bump(s + 8, 6.6)
        rad = r + 1.33 * arc
        spots += smooth(rad + 2, np.maximum(1.0, rad - 1.0), abs(center - y)) * (
            0.67 + 0.09 * min(3, i)
        )
    p.tint("654732", 0.73 * sat(spots) * smooth(0.97, 0.07, v) + 0.21 * arc)
    p.tint("2A201B", sat(spots + smooth(242, 249, center)))
    p.lift(4.31 * grain(s, h, 1.22, 117))
    return brush(p.rgb, tail_flow(u, v), 962, 10.3, 2.92)
