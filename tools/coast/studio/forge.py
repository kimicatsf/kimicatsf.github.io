"""Run with Blender in background mode. See tools/coast/README.md."""
import argparse
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))

from shell import shell
from lod import scenery_car
from kits import assembly
from graphics import graphics
from doors import doors
from driver import steering, suit, helmet
from cabin import cabin
from shelf import lucky
from nose import nose
from rear import rear, wing
from wheel import wheels
from glasshouse import glasshouse
from export import save_blender, save_game

args=argparse.ArgumentParser()
args.add_argument('output')
args.add_argument('--blend')
args.add_argument('--rivals',action='store_true')
args.add_argument('--rays',default=0,type=int)
opt=args.parse_args(sys.argv[sys.argv.index('--')+1:])
shell()
nose()
rear()
wing()
glasshouse()
doors()
wheels()
cabin()
suit()
helmet()
steering()
graphics()
lucky()
if opt.blend:save_blender(opt.blend)
occlusion=save_game(opt.output,opt.rays)
if opt.rivals:
    for mode in ('grid','distant'):
        panels,ao=scenery_car(mode,occlusion)
        panels=assembly(panels,ao,mode=='distant',opt.rays)
        save_game(Path(opt.output).with_name(mode+'.glb'),surfaces=panels,shadows=ao)
