"""Run the offline room bakes in one Blender process."""

from pathlib import Path
import sys
import argparse

sys.path.insert(0, str(Path(__file__).resolve().parent))
import room
from dress import dress
from portraits import portraits

parser = argparse.ArgumentParser()
parser.add_argument("directory")
parser.add_argument("--size", type=int, default=320)
parser.add_argument("--samples", type=int, default=60)
parser.add_argument("frames", nargs="*", type=int)
cfg = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
out = Path(cfg.directory)
for idx in cfg.frames or range(16):
    room.reset(idx)
    dress(idx)
    print(
        "Set", idx, len(room.positions), "corners", len(room.faces), "faces", flush=True
    )
    room.mesh_and_depth(cfg.size, out / f"{idx}.depth")
    room.render(cfg.size, cfg.samples, out / f"{idx}.png")
    room.furniture(idx, out / str(idx))
    portraits(out / str(idx))
