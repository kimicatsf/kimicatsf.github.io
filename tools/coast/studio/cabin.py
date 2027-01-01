"""Untrimmed race interior and a gravel-spec safety cell."""
from shape import *
from finish import *
from glasshouse import screen,window,liner

DRIVER=-.327


def bucket():
    x=.327
    guide=[(.406,.185,-.399),(.454,.211,-.472),(.534,.207,-.493),(.648,.175,-.521),
           (.776,.184,-.555),(.879,.201,-.583),(.944,.211,-.61),(1.015,.165,-.62),
           (1.063,.167,-.632),(1.17,.165,-.643),(1.211,.123,-.651)]
    def seat(u,i):
        z,r,y=guide[i]
        return V((x+u*r,y+(.052+.076*smooth(.583,.927,z))*u**4,z))
    surface('Seat',CLOTH,seat,seq(18,-1,1),list(range(len(guide))),face=-Y,shade=.62)
    surface('Shell',CARBON,lambda u,i:seat(u,i)-Y*.031,seq(14,-1,1),
            list(range(len(guide))),face=Y,shade=.63)
    for sign in (-1,1):
        tube('Padded bolster',PAD,curve([seat(sign,j) for j in range(len(guide))],3),.031,8)
        tube('Seat piping',HARNESS,curve([seat(sign,j)+V((-.018*sign,.021,0)) for j in range(len(guide))],3),.005,6)
    block('Head rest',CLOTH,(x,-.584,1.102),(.275,.115,.217),.056,2)
    block('Base pad',CLOTH,(x,-.187,.452),(.398,.52,.114),.052,2)
    for sign in (-1,1):
        block('Wing pad',PAD,(x+sign*.177,-.482,1.097),(.052,.212,.144),.021,2)
        block('Shoulder eyelet',BUCKLE,(x+sign*.093,-.576,.94),(.092,.078,.052),.017)
        block('Eyelet',SEAL,(x+sign*.093,-.572,.94),(.074,.082,.028),.009)
        strap=[V((x+sign*.108,-1.103,.881)),V((x+sign*.091,-.597,.94)),V((x+sign*.093,-.532,.934))]
        surface('Harness straps',HARNESS,lambda i,j:strap[i]+(.06*j-.03)*X,[0,1,2],1,face=Z)
    for sign in (-1,1):
        tube('Lap harness',HARNESS,[V((x+sign*.226,-.347,.407)),V((x+sign*.153,-.177,.534))],.018,8)


def cage_side():
    main=curve([(.633,-.6,.364),(.638,-.591,.868),(.617,-.584,1.076),
                (.548,-.57,1.235),(.455,-.568,1.28),(.31,-.567,1.296)],4)
    tube('Main hoop',MINT,main,.024,9)
    for i in range(2):
        p=main[9+i*4]
        cylinder('Wrap',BLACK,p,p+(main[12+i*4]-p),.027,10)
    a=curve([(.649,.64,.38),(.657,.588,.836),(.632,.47,.973),(.516,.066,1.247),
             (.478,-.091,1.267),(.493,-.524,1.264),(.511,-.641,1.24),(.557,-1.291,.827)],5)
    tube('A pillar tube',MINT,a,.021,9)
    tube('A pillar padding',PAD,a[10:23],.027,10)
    tube('Door brace',CARBON,[(.63,-.57,.46),(.62,.548,.754)],.024)
    tube('Door brace',MINT,[(.633,-.566,.759),(.656,.557,.501)],.021)
    block('Door liner',BLACK,(.689,-.115,.618),(.08,1.503,.523),.031)
    block('Arm pad',CLOTH,(.645,.012,.82),(.105,1.292,.096),.029)
    tube('Grab loop',RED,curve([(.655,.15,.718),(.575,.107,.669),(.64,.004,.704)],4),.01)
    for y in (.53,-.575):
        block('Mounting foot',BUCKLE,(.636,y,.406),(.123,.128,.044),.009)


def crossbars():
    cylinder('Crossbar',MINT,(-.319,-.567,1.296),(.319,-.567,1.296),.024,n=10)
    cylinder('Crossbar',MINT,(-.529,.032,1.277),(.529,.032,1.277),.02,n=10)
    cylinder('Harness bar',MINT,(-.645,-1.1,.881),(.645,-1.1,.881),.027,n=10)
    cylinder('Diagonal',MINT,(-.591,-.655,1.218),(.573,-1.155,.819),.023,n=9)
    cylinder('Diagonal',MINT,(.591,-.705,1.218),(-.573,-1.216,.834),.023,n=9)
    cylinder('Torsion bar',MINT,(-.641,-.584,.805),(.628,-.586,.798),.021,n=9)
    block('Net panel',CARBON,(0,-.998,.636),(1.363,.09,.472),.044)
    tube('Rear hoop',SABLE,[(-.556,-1.306,.804),(0,-1.327,.911),(.556,-1.298,.805)],.029)


def dash():
    # Edge of the screen and carbon cap over the switch box.
    def surface_point(t,v):
        a=screen(t,.052,True)
        p=V((t*.735,.261+.116*t*t,.819-.023*t*t))
        return mix(p,a,v)+Z*(.024*sin(pi*v))
    surface('Dashboard pad',CLOTH,surface_point,seq(33,-1,1),seq(10),face=Z,shade=.48)
    block('Dash',CARBON,(0,.487,.734),(1.46,.42,.183),.06,2)
    tube('Dash seam',MINT,[surface_point(t,0) for t in seq(34,-.98,.98)],.0048,6)
    # Cluster is a separate screen updated by the same telemetry as the HUD.
    x=DRIVER
    block('Cluster hood',PAD,(x,.417,.874),(.429,.211,.203),.03,2)
    block('Surround',BLACK,(x,.31,.88),(.39,.029,.161),.012,2)
    block('Glass',LENS,(x,.295,.881),(.359,.009,.144),.004)
    block('Shade',CARBON,(x,.314,.978),(.426,.168,.017),.006)
    for sign in (-1,1):
        block('Binnacle',BLACK,(x+sign*.2,.309,.91),(.014,.114,.13),.006)
        for h in (.83,.925):
            p=V((x+sign*.186,.288,h))
            cylinder('Screw',TI,p,p+Y*.016,.0046,n=7)
    for j,xv in enumerate([-.597,-.046,.059,.32,.574]):
        p=V((xv,.276,.755))
        cylinder('Eyeball',SEAL,p,p-Y*.025,.049,18)
        lathe('Vent rim',TI,p,-Y,[(.048,.02),(.052,.024),(.05,.028),(.045,.027)],20)
        for z in [-.025,-.012,0,.012,.025]:
            radius=sqrt(.041**2-z**2)
            a=p+V((radius,-.026,z));b=p+V((-radius,-.026,z))
            cylinder('Slat',BLACK,a,b,.0036,n=6,closed=False)
    block('Console',BLACK,(.003,.29,.553),(.226,.126,.315),.022,rotation=Matrix.Rotation(-.15,3,'X'))
    for row in range(3):
        for i in range(4):
            p=V((-.076+.05*i,.201-.015*row,.649-.058*row))
            cylinder('Button well',TI,p,p+Y*.031,.017,10)
            cylinder('Switch',([GLASS,GLASS,RED,GLOW,HONEY][(i+row)%5]),p,p-Y*.019,.011,n=8)
    cylinder('Column',BLACK,(x,.434,.728),(x,.171,.795),.053,n=15)
    for j in range(4):
        p=V((x,.207+j*.02,.784-j*.005))
        cylinder('Column gasket',TI if j==0 else SEAL,p,p+Y*.009,.066,18)
    # Hydraulic hand brake, gear lever and fire bottle.
    block('Transmission tunnel',CARBON,(0,-.114,.463),(.188,.693,.155),.04)
    cylinder('Handbrake base',TI,(-.033,-.018,.527),(-.039,.095,.663),.017,10)
    cylinder('Pull lever',PAD,(-.039,.095,.659),(-.048,.107,.816),.018,10)
    cylinder('Gear lever',TI,(.023,.024,.509),(.027,-.018,.703),.014,10)
    ellipsoid('Gear knob',MILK,(.027,-.018,.707),(.028,.032,.041))
    cylinder('Extinguisher',RED,(.247,.094,.46),(.247,.464,.46),.062,16,.018)
    for y in (.162,.37):
        cylinder('Clamp',TI,(.247,y,.46),(.247,y+.019,.46),.065,14)
    # Rear-view mirror.
    cylinder('Mirror foot',(BLACK),(.008,.092,1.295),(.011,.139,1.188),.012,n=8)
    block('Mirror casing',PAD,(.01,.135,1.192),(.295,.051,.078),.021,2)
    block('Mirror',MIRROR,(.01,.108,1.192),(.274,.009,.066),.004,2)


def cabin():
    batch('Cabin')
    twins(bucket)
    twins(cage_side)
    crossbars()
    dash()
    liner()
    batch('Body')
