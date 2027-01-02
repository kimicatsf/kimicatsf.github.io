"""Print the game terrain as contour tints beneath the SVG circuit plate."""

import argparse
import io
from pathlib import Path
from subprocess import check_output

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

# Artwork in the same coordinates as the cheek drawing, including sea.
ROOT = Path(__file__).resolve().parents[2]
VIEW = (-88, -34, 458, 280)
DOTS = 3
HEIGHT = """
import {decodeTerrain} from './coast/world/height.mjs';
import {SCALE} from './coast/core/route.mjs';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
const field=decodeTerrain(gunzipSync(readFileSync('coast/media/headlands.bin')));
const [l,t,w,h,dots]=process.argv.slice(1).map(Number);
const out=new Float32Array(w*h*dots*dots);
for(let i=0;i<out.length;i++){
 const x=(l-13+(i%(w*dots)+.5)/dots)*SCALE;
 const z=(t-34+(Math.floor(i/(w*dots))+.5)/dots)*SCALE;
 out[i]=field.at(x,z);
}
process.stdout.write(Buffer.from(out.buffer));
"""


def relief():
    raw = check_output(
        ["node", "--input-type=module", "-e", HEIGHT, "--", *map(str, VIEW + (DOTS,))],
        cwd=ROOT,
    )
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, DOTS * VIEW[2])


def ink(rgb):
    return np.array(list(bytes.fromhex(rgb)), dtype=np.float32)


def paper(h):
    random = np.random.default_rng(777)
    y, x = np.indices(h.shape, dtype=np.float32)
    alpha = random.normal(0, 1, h.shape).astype(np.float32)
    noise = gaussian_filter(alpha, 1.18) * 0.53
    # Choke the coast before the second pass, leaving an edge of unprinted stock.
    contour = gaussian_filter(h, 4.2)
    outside = contour < 0
    water = distance_transform_edt(outside).astype(np.float32) / DOTS
    tint = np.digitize(contour + noise, [3.5, 17, 35, 52, 69, 85, 101])
    inks = np.array(
        [
            ink(c)
            for c in (
                "ffefd2",
                "f4dfb4",
                "e4d8a7",
                "d7d3a1",
                "c7c89a",
                "b9c099",
                "aeb794",
                "a2ae93",
            )
        ]
    )
    land = inks[tint]
    bands = np.digitize(water + noise, [1.75, 4.5, 9.0, 14.5, 20.0])
    sea = np.array(
        [ink(c) for c in ("fff2da", "dbe3cc", "cadfd0", "b5d7cd", "a4cfc7", "97c6bf")]
    )[bands]
    # Parallel glints on the water and oblique relief hatch on the headlands.
    stipple = gaussian_filter(alpha, (2, 28))
    fleck = ((y % 10 < 1.9) & (stipple > 0.009)).astype(np.float32)
    sea += np.minimum(1.0, water[:, :, None] / 14) * fleck[:, :, None] * 16
    z, e = np.gradient(contour)
    slope = e * 0.82 + z * 0.58
    hatch = np.mod(x + y * 0.52 + noise, 7) < 2
    shadow = np.minimum(1, np.maximum(0, -slope * 3))
    cast = slope.clip(-0.28, 0.28) * 50 + shadow * hatch * (-18)
    land += cast[:, :, None]
    height = contour + noise * 0.6
    edges = np.minimum(height % 10, 10 - height % 10)
    mask = edges < np.minimum(1.0, np.hypot(e, z) * 0.93)
    land -= mask[:, :, None] * np.array([22, 19, 14], np.float32)
    printout = np.where(outside[:, :, None], sea, land)
    # Ease back the ink towards the edge of the fold-out.
    dist = np.minimum(np.minimum(x, x.shape[1] - x), np.minimum(y, y.shape[0] - y))
    fade = (dist / (9 * DOTS)).clip(0, 1)
    fade = fade * fade * (3 - 2 * fade)
    printout += alpha[:, :, None] * 1.4
    base = ink("fff6e5")
    return np.uint8(
        np.round((base + (printout - base) * fade[:, :, None]).clip(0, 255))
    )


def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("--check", action="store_true")
    args = arg.parse_args()
    buf = io.BytesIO()
    Image.fromarray(paper(relief())).save(buf, format="WEBP", quality=76, method=6)
    path = ROOT / "coast" / "art" / "relief.webp"
    blob = buf.getvalue()
    if args.check:
        if blob != path.read_bytes():
            raise SystemExit("Stale map")
    else:
        path.write_bytes(blob)
    print(path.relative_to(ROOT), len(blob))


if __name__ == "__main__":
    main()
