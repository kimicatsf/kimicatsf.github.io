"""Bake the opt-in pit stop. Run from the repository root."""

import argparse
from pathlib import Path

import body
import coat
import face
import numpy as np
from forms import Mesh
from PIL import Image

SIZE = (2048, 1840)
RECTS = {
    0: (0, 0, 2048, 704),
    2: (0, 704, 768, 352),
    10: (768, 704, 1280, 424),
    11: (0, 1128, 512, 688),
    12: (512, 1128, 512, 688),
    13: (1024, 1128, 328, 224),
    14: (1024, 1128, 328, 224),
    16: (1352, 1128, 320, 696),
}


def skin(output):
    atlas = np.zeros((*SIZE[::-1], 3), np.uint8)

    def paste(x, y, rgb):
        h, w, _ = rgb.shape
        atlas[y : y + h, x : x + w] = np.clip(rgb, 0, 255).astype("u1")

    paste(0, 0, coat.cap())
    paste(0, 704, coat.pinnae())
    paste(768, 704, coat.bib())
    paste(0, 1128, coat.leg(True))
    paste(512, 1128, coat.leg(False))
    paste(1024, 1128, coat.toes())
    paste(1352, 1128, coat.tail())
    Image.fromarray(atlas).save(output / "hide.webp", "WEBP", quality=83, method=6)
    print("Atlas bytes", (output / "hide.webp").stat().st_size)


def build(output, size, rays):
    m = Mesh(size)
    face.portrait(m)
    face.ears(m)
    face.chin(m)
    face.vibrissae(m)
    face.ear_fringe(m)
    body.neck(m)
    body.forepaws(m)
    body.tail(m)
    (output / "snow.bin").write_bytes(m.output(RECTS, SIZE, rays))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", type=Path, default=coat.ROOT / "coast" / "media" / "pit")
    p.add_argument("--size", type=float, default=1.0)
    p.add_argument("--rays", type=int, default=128)
    p.add_argument("--shape", action="store_true")
    args = p.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    build(args.out, args.size, args.rays)
    if not args.shape:
        skin(args.out)
