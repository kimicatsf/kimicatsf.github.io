"""Tileable horizontal weather chart for the marine layer.
The local vertical extent and its turbulent edges are evaluated in 3D in the game.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

SIZE = 1024
Y, X = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)
SEED = np.random.default_rng(775147)


def standardized(a):
    return (a - a.mean()) / a.std()


def fractal(start, octaves):
    r = np.zeros((SIZE, SIZE), dtype=np.float32)
    for i in range(octaves):
        f = gaussian_filter(
            SEED.normal(size=r.shape).astype(np.float32), start / (2**i), mode="wrap"
        )
        r += standardized(f) * (0.62**i)
    return standardized(r)


def curls(field, scale, offset):
    # Displace the chart along contours of the larger cells.
    potential = gaussian_filter(field, scale, mode="wrap")
    dx = np.roll(potential, 1, axis=1) - np.roll(potential, -1, axis=1)
    dy = np.roll(potential, 1, axis=0) - np.roll(potential, -1, axis=0)
    speed = np.hypot(dx, dy).mean()
    return map_coordinates(
        field,
        [Y + dx * offset / speed, X - dy * offset / speed],
        mode="grid-wrap",
        order=3,
    )


def cells(n):
    sites = SEED.uniform(0, SIZE, size=(n * n, 2))
    tree = cKDTree(sites, boxsize=SIZE)
    dist = tree.query(np.stack([X, Y], axis=2), workers=6)[0]
    return standardized(np.exp(-((dist * n * 0.953 / SIZE) ** 2)))


def chart():
    bank = fractal(100, 5)
    soft = cells(9) + cells(22) * 0.67 + cells(54) * 0.379 + cells(116) * 0.15
    fog = 0.57 * bank + 0.43 * standardized(soft) + 0.29 * fractal(18, 5)
    warped = curls(fog, 27, 15)
    warped = curls(warped, 8, 3.5)
    top = standardized(warped)
    return np.uint8(np.clip(np.round(128 + top * 46), 0, 255))


if __name__ == "__main__":
    target = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parents[2] / "coast/media/stratus.webp"
    )
    Image.fromarray(chart()).convert("RGB").save(target, quality=91, method=6)
