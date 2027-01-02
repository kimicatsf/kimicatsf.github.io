"""Bake sunlight diffracted by the eight blades of the camera's iris.

Integrate the Fraunhofer transform of a regular octagon analytically.
For each wavelength add the intensity, then convolve with the finite disc
of the sun. Quadrant symmetry lets us sample at 31.25 microradians while
storing only 256² texels. Coordinates are slopes on the focal plane.
"""

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import fft

DIAMETER = 6.61  # mm across the outer corners of the entrance pupil
RADIUS = 0.00464
RANGE = 0.128
COUNT = 4096
PITCH = RANGE / COUNT
GROUP = 4
SIZE = COUNT // GROUP
SIGMA = np.sin(np.pi / 8)
HEIGHT = 0.5 * np.cos(np.pi / 8)
AREA = 4 * HEIGHT * SIGMA


def diffraction(wavelength):
    # Dimensionless spatial frequency, pupil diameter normalized to 1.
    unit = wavelength * 1e-6 / DIAMETER
    assert unit > 2 * PITCH
    grid = np.float32((np.arange(COUNT) + 0.5) * PITCH / unit)
    x = grid[None, :]
    samples = np.zeros((SIZE, SIZE), dtype=np.float64)

    def pair(axis, tangent):
        # Integrate along two opposite edges. Their imaginary contributions
        # cancel. Sigma is edge length and height is the edge midpoint.
        return axis * np.sin(axis * (2 * np.pi * HEIGHT)) * np.sinc(SIGMA * tangent)

    for index in range(0, COUNT, 128):
        y = grid[index : index + 128, None]
        u = (x + y) * np.float32(math.sqrt(0.5))
        v = (x - y) * np.float32(math.sqrt(0.5))
        amplitude = pair(x, y) + pair(y, x) + pair(u, v) + pair(v, u)
        amplitude *= np.float32(SIGMA / (np.pi * AREA)) / (x * x + y * y)
        flux = (amplitude * amplitude).reshape(128 // GROUP, GROUP, SIZE, GROUP)
        samples[index // GROUP : (index + 128) // GROUP] = flux.sum(
            axis=(1, 3), dtype=np.float64
        )
    normalization = 4 * samples.sum()
    integral = normalization * (PITCH / unit) ** 2 * AREA
    print(wavelength, "nm transmitted fraction", round(integral, 6), flush=True)
    if not 0.995 < integral <= 1.00001:
        raise ValueError("check sampling and pupil area")
    return samples / normalization


def disc():
    step = GROUP * PITCH
    x = np.arange(-SIZE, SIZE) * step
    r = x**2 + x[:, None] ** 2
    coverage = np.clip(0.5 + (RADIUS - np.sqrt(r)) / step, 0, 1)
    return fft.rfft2(fft.ifftshift(coverage), workers=6) / RADIUS**2


def convolve(channel, solar):
    half = np.hstack((channel[:, ::-1], channel))
    whole = np.vstack((half[::-1], half))
    pattern = fft.irfft2(fft.rfft2(whole, workers=6) * solar, workers=6)
    # The sky shader already carries the direct image of the source.
    # Bound the shoulder to keep the game's solar disc legible.
    corner = np.clip(pattern[SIZE:, SIZE:], 0, 16)
    return corner.reshape(256, 4, 256, 4).mean(axis=(1, 3))


def bake(file):
    solar = disc()
    # Overlapping sensitivity bands for an approximation of RGB.
    bands = (425, 451, 473, 496, 521, 548, 575, 603, 631, 662)
    weights = (
        np.asarray(
            [
                [0, 0, 0, 0, 0, 1, 4, 6, 6, 3],
                [0, 0, 0, 1, 4, 7, 5, 2, 1, 0],
                [3, 7, 6, 3, 1, 0, 0, 0, 0, 0],
            ]
        )
        / 20
    )
    density = np.zeros((3, SIZE, SIZE))
    for wavelength, weights_at_band in zip(bands, weights.T, strict=True):
        density += diffraction(wavelength) * weights_at_band[:, None, None]
    pixels = np.stack([convolve(c, solar) for c in density], axis=-1)
    for x in [8, 10, 14, 18, 22, 30, 40, 60, 80, 120, 160, 218]:
        print(
            round((x + 0.5) * RANGE / 256, 5),
            pixels[0, x].round(5),
            "between",
            pixels[round(x * 0.4142), x].round(5),
        )
    log_rgb = np.log2(1 + pixels * 256) / 12
    coded = np.uint8(np.round(np.clip(log_rgb, 0, 1) * 255))
    Image.fromarray(coded[::-1]).save(file, lossless=True, method=6)


if __name__ == "__main__":
    bake(
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(__file__).resolve().parents[2] / "coast/media/corona.webp"
    )
