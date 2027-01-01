"""Two less costly trims of the same chassis, made before simplification."""
from dataclasses import replace
from shape import *
from finish import *
from shell import AXLES
from rear import end

APERTURES={'Door and fender','Compound bonnet','Waist rail','Shoulder','Lower fascia',
    'Fascia crown','Floor','Firewall','Rolled arch lip','Wheelhouse liner','Wheel tub',
    'Gravel flap','Sill aero','Intercooler','Splitter','Headlight bezel','Brow',
    'Headlamp','Brake inlet','Rally pot','Bonnet outlet','Front cover','Lamp surround',
    'Outer lens','Red prism','Running light','Stop array','Bumper','Bumper return',
    'Overrider','Pressure release','Venturi valance','Heat shield','Rear foil','Wing underside',
    'Wing bead','Spoiler riser','Wing tip','Kicker','Roof','Windscreen','Backlight',
    'Side light','Ram inlet','Intake','Mirror upper','Mirror under','Tail','Plate',
    'Competition number','Team','Nose number','Roof number','Third lamp','Reverse prism',
    'Sun strip','Fender extractor','Rain light carrier','Front cap return','Lens shoulder',
    'Door gap','Pocket lid','End stop','Mirror foot','Gurney','Seat','Crossbar','Head rest','Diagonal'}
DASH={'Seat','Head rest','Shell','Base pad','Padded bolster','Main hoop','Crossbar','Harness bar',
    'Diagonal','Dash','Cluster hood','Door liner','Dashboard pad','Net panel','Door brace',
    'A pillar tube','A pillar padding','Headliner','Dash pad','Parcel shelf'}
BOLTS={'Rivet','Button fastener','Bonnet pin','Arch bolt','Stud pocket','Mould dimple',
    'Slide screw','Stitch','Door trim','Wing nut','Bracket return','Cap bolt','Rocker pin',
    'Fastener','Hex','Hex screw','Plate pin','Filler','Door ledge','Lock','Slider screw','Lock pin'}
WHEEL={'Mixed compound','Barrel','Rim','Forged spoke','Vented rotor','Hub','Pinstripe','Retainer',
       'Centre cap','Compound','Dimension','Floating bell','Rotor score','Stud pocket'}
DRIVER={'Helmet','Chin','Visor','Helmet ear','Helmet number','Mint scallop','Race suit','Collar','Harness'}


def scenery_car(mode,occlusion):
    far=mode=='distant'
    surfaces=[]
    ao={}
    def take(p,**changes):
        name=p.name.replace(' opposite','')
        if name in ('Competition number','Team','Tail','Plate','Nose number','Roof number',
                    'Sun strip','Bonnet outlet','Pressure release','Driver','Quarter light number',
                    'Inspection','Backlight number','Partners',
                    'Front cover','Side repeater','Class plate','Sponsor','Stop array','Fender extractor'):
            # Restore separation lost to a coarser triangulation of the curved
            # panel. Insufficient clearance turns a logo into blinking shards.
            pad=.021 if far else .004
            if name in ('Tail','Plate','Sun strip','Front cover'):pad*=.5
            changes['vertices']=[v+pad*n for v,n in zip(p.vertices,p.normals)]
        new=replace(p,**changes)
        surfaces.append(new)
        if id(p) in occlusion:ao[id(new)]=occlusion[id(p)]

    for p in parts:
        name=p.name.replace(' opposite','')
        if not far and name in BOLTS:continue
        if p.group=='Wheel':
            if name not in WHEEL:continue
            if far:
                if name not in ('Mixed compound','Vented rotor','Rim','Forged spoke'):continue
                for sign in (-1,1):
                    for y,offset in zip(AXLES,(.8115,.8035)):
                        verts=[V((sign*(v.x+offset),v.y+y,v.z+.324)) for v in p.vertices]
                        ns=[V((sign*n.x,n.y,n.z)) for n in p.normals]
                        faces=[tuple(reversed(f)) for f in p.faces] if sign<0 else p.faces
                        take(p,group='Body',vertices=verts,normals=ns,faces=faces)
            else:take(p)
        elif p.group=='Brake':
            if not far and name in {'Carrier','Caliper','Caliper chamber'}:take(p)
        elif p.group=='Wiper':
            if not far and name in ('Blade','Rail','Link','Drive'):take(p,group='Body')
        elif p.group=='Helmet':
            if not far and name in DRIVER:
                take(p,group='Body',vertices=[v+V((-.327,-.318,1.113)) for v in p.vertices])
        elif far:
            if name in APERTURES:
                take(p,group='Body')
        elif p.group=='Glass':
            take(p)
        elif p.group=='Body' or name in DASH or name in DRIVER or name=='Wing mirror':
            take(p,group='Body')
    if far:
        # Thin isolated lenses collapse under far decimation. A single
        # continuous stop strip preserves the visual braking signal.
        before=len(parts)
        batch('Body')
        top=profile((0,.747),(.3,.737),(.6,.76),(.79,.748),(1,.806))
        bottom=profile((0,.639),(.2,.638),(.46,.684),(.69,.679),(.85,.724),(1,.806))
        twins(surface,'Distant stop',STOP,
              lambda t,v:end(.256+.514*t,mix(top(t),bottom(t),v),.035),
              seq(12,0,.94),1,face=-Y)
        block('Stop repeater',STOP,(0,-2.133,.904),(.27,.019,.035),.003)
        surfaces.extend(parts[before:])
    return surfaces,ao
