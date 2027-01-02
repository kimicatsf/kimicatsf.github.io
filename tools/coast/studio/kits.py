"""Four interchangeable foil and wheel designs for one class of car."""

from jig import *
from airfoils import tail
from graphics import tip
from wheel import spider
from export import bake


def record(name, fn):
    start = len(parts)
    batch(name)
    fn()
    built = parts[start:]
    del parts[start:]
    batch("Body")
    return built


def wing_group(style, far, rays):
    def build():
        tail(style)
        tip()

    variant = record("Wing" + str(style), build)
    for p in variant:
        if p.name.startswith(("End light lens", "Marker array")) and far:
            p.finish = TAIL
    # A single luminous end strip per side stays above the reduction limit.
    wanted = {
        "Main plane",
        "Upper flap",
        "Stern fence",
        "End stay",
        "End light lens",
        "Feather",
        "Forward lip",
        "Sea line",
        "Feather edge",
        "Counter line",
    }
    geometry = [p for p in variant if not far or p.name.removesuffix(" opposite") in wanted]
    return geometry, bake(geometry, min(48 if far else 112, rays))


def wheels(variant, rays):
    group = []
    ambient = {}
    for ax, name in [(FRONT, "Spoke"), (REAR, "DriveSpoke")]:
        cut = record(name + str(variant), lambda: spider(ax, variant))
        group.extend(cut)
        ambient.update(bake(cut, min(rays, 64)))
    return group, ambient


def silhouette():
    # One draw per distant rival. At these distances the rim covers
    # just a few pixels so roll the brakes and bare hubs into the shell.
    def build():
        for ax in (FRONT, REAR):
            half = ax.width * 0.5
            for s in (-1, 1):
                center = V((s * ax.x, ax.y, ax.z))
                axis = X * s
                lathe(
                    "Far rubber",
                    TIRE,
                    center,
                    axis,
                    [
                        (0.151, -half),
                        (0.273, -half),
                        (ax.free, -half * 0.736),
                        (ax.free, half * 0.736),
                        (0.273, half),
                        (0.154, half),
                    ],
                    18,
                )
                circle("Far barrel", BLACK, center - axis * half, -axis, 0.178, 14)
                lathe("Far rim", RIM, center, axis, [(0.176, half), (0.129, half)], 16)
                circle("Far rotor", DISC, center + axis * 0.92 * half, axis, 0.136, 14)
                cylinder("Far boss", RIM, center + axis * 0.921 * half, center + axis * half, 0.054, 8)

    return record("Body", build)
