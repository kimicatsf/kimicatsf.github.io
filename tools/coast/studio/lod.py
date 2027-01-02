"""Keep high-contrast details at race distances. Ambient visibility is
transferred with every surface, including those merged into the chassis."""

from dataclasses import replace
from jig import *
from kits import silhouette, wheels, wing_group

WHEEL = {
    "K-14 casing",
    "Barrel",
    "Bead seat",
    "Vented rotor",
    "Spider boss",
    "Wheel nut",
    "Formula tyre",
    "Component trace",
    "K-14",
    "Enamel lip",
    "Centre seat",
}
RIDER = {
    "Carbon shell",
    "Ear ridge",
    "Lower sweep",
    "Iridium visor",
    "Lip",
    "Cheek",
    "Temple",
    "Wash",
    "Overhead spear",
    "Crown trim",
    "Bottom roll",
    "Two sevens",
}
FLIGHT = {
    "Crash cone",
    "Safety cell",
    "Cockpit rolled edge",
    "Flat bottom",
    "Floor vane",
    "Sidepod",
    "Inlet lip",
    "Ram duct",
    "Engine cover",
    "Dorsal",
    "Air box",
    "Headrest",
    "Transaxle",
    "Inconel bell",
    "Tail soot",
    "Diffuser",
    "Strake",
    "Lower beam",
    "Front flap 1",
    "Front flap 2",
    "Front flap 3",
    "Bow plane",
    "Bow fence",
    "Wing stay",
    "Dorsal number",
    "Team",
    "Nose number",
    "Four across",
    "Halo",
    "Housing",
    "Cap",
    "Weather seal",
    "Lens backing",
    "Run light",
    "Wing post",
    "T socket",
    "Helmet camera",
    "Mirror stalk",
    "Race lamp",
    "Projector",
    "Roll pad",
    "Flick",
    "End light socket",
}
SMALL = {
    "Screw",
    "Socket",
    "Pin",
    "Slot",
    "Welt",
    "Post",
    "Spring",
    "Antenna",
    "Cowl joint",
    "Camera base",
    "Gill leading lip",
    "Lip light",
    "Panel rivet",
    "Latch",
    "Isolator",
    "Mirror foot",
    "Loom",
    "Heat tide",
    "Split line",
    "Pilot",
    "Lip bolt",
}


def scenery_car(mode, occlusion, rays):
    far = mode == "distant"
    out = []
    ao = {}

    def take(p, group="Body", **kw):
        piece = replace(p, group=group, **kw)
        out.append(piece)
        if id(p) in occlusion:
            ao[id(piece)] = occlusion[id(p)]

    for p in parts:
        name = p.name.removesuffix(" opposite")
        if p.group == "Wing":
            continue
        if p.group in ("Wheel", "Drive"):
            if not far and name in WHEEL:
                take(p, p.group)
        elif p.group in ("Brake", "DriveBrake"):
            if not far and name in {"Outer upright", "Hub carrier", "Caliper", "Brake scoop"}:
                take(p, p.group)
        elif p.group == "Helmet":
            if name in RIDER and (not far or name in ("Carbon shell", "Iridium visor", "Ear ridge")):
                take(p, vertices=[v + HEAD for v in p.vertices])
        elif p.group == "Body":
            if far:
                if name == "Race lamp":
                    take(p, finish=BEAM)
                elif name == "Lens backing":
                    take(p, finish=STOP)
                elif name in FLIGHT:
                    take(p)
            elif name not in SMALL and not name.endswith(
                (" socket", " ferrule", " screw", " insert", " flange")
            ):
                take(p)
        elif p.group == "Pillar":
            take(p)
        elif p.group == "Rods":
            if not name.endswith(("rod end", "Pin", "bolt", "Splines", "Gaiter", "Ball joint")):
                if far:
                    take(p, uv=[(0, 0)] * len(p.vertices))
                else:
                    take(p, "Rods")
        elif p.group == "Glass":
            take(p, "Body" if far else "Glass")
        elif p.group == "Cabin" and name in ("Seat insert", "Forward bulkhead", "Shoulder roll"):
            take(p)
        elif p.group == "Occupant" and name in ("Suit", "Harness", "Balaclava"):
            take(p)
        elif far:
            continue
        elif p.group in ("LeftMirror", "RightMirror"):
            take(p)
        elif p.group in ("Hands", "RightHand", "Steering") and name in (
            "Gauntlet",
            "Carbon wheel",
            "Bridge",
            "Grip",
        ):
            q = Quaternion(X, jig.tilt)
            take(p, vertices=[HUB + q @ v for v in p.vertices], normals=[q @ v for v in p.normals])
    if far:
        out.extend(silhouette())
    for style in range(4):
        kit, shade = wing_group(style, far, rays)
        out.extend(kit)
        ao.update(shade)
        if not far:
            kit, shade = wheels(style, rays)
            out.extend(kit)
            ao.update(shade)
    return out, ao
