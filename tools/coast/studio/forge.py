"""Run with Blender in background mode. See tools/coast/README.md."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import tub
import pods
import airfoils
import spine
import wheel
import linkage
import halo
import helmet
import graphics
import driver
import shelf
import cabin
from lod import scenery_car
from export import save_blender, save_game

args = argparse.ArgumentParser()
args.add_argument("output")
args.add_argument("--spec", required=True)
args.add_argument("--blend")
args.add_argument("--rivals", action="store_true")
args.add_argument("--rays", default=0, type=int)
opt = args.parse_args(sys.argv[sys.argv.index("--") + 1 :])
for piece in [tub, pods, airfoils, spine, wheel, linkage, halo, helmet, graphics, driver, shelf, cabin]:
    piece.build()

if opt.blend:
    save_blender(opt.blend)
occlusion = save_game(opt.output, opt.rays)
if opt.rivals:
    for mode in ("grid", "distant"):
        panels, ao = scenery_car(mode, occlusion, opt.rays)
        save_game(Path(opt.output).with_name(mode + ".glb"), surfaces=panels, shadows=ao)
