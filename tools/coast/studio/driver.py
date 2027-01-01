"""Cockpit controls and the helmeted driver. Local controls pivot at the hub."""
from shape import *
from finish import *
from cabin import DRIVER


def grip():
    # Right-hand glove, mirrored for the left hand. The thumb curls inside
    # the rim and each finger curls around its own slice of Alcantara.
    ellipsoid('Palm',SABLE,(.166,-.018,.003),(.041,.037,.064),n=17,rings=11)
    ellipsoid('Gauntlet',CLOTH,(.184,-.071,-.021),(.043,.065,.048),n=15,rings=10)
    for j in range(4):
        z=.039-.023*j
        ax=sqrt(.169**2-z*z)
        p=curve([(ax+.004,-.044,z),(ax+.035,-.028,z),(ax+.034,.009,z),
                 (ax+.009,.032,z),(ax-.013,.026,z-.003),(ax-.017,.008,z-.005)],3)
        tube('Finger',PAD,p,.0124 if j==3 else .013,7)
        tube('Stitch',MINT,p[3:7],.01345,7)
    thumb=curve([(.17,-.049,.016),(.139,-.039,.024),(.131,-.02,.037),
                 (.14,.009,.054),(.154,.019,.055)],4)
    tube('Thumb',SABLE,thumb,[.021-.009*(j/16) for j in range(17)],9)
    ellipsoid('Thumb pad',SEAL,thumb[-1],(.014,.014,.012),n=9,rings=6)
    # Milk and mint panels on the glove back.
    ellipsoid('Hand back',MILK,(.171,-.058,.013),(.033,.015,.043),n=14,rings=9)
    for y,r in [(-.085,.048),(-.092,.047),(-.104,.045)]:
        cylinder('Cuff',SABLE if y==-.092 else MINT,(.186,y,-.025),(.186,y-.006,-.025),r,14)
    for x,z in [(.164,.021),(.176,.026),(.187,.019)]:
        circle('Paw toe',SABLE,(x,-.074,z+.009),-Y,.0048,9)
    ellipsoid('Paw pad',SABLE,(.176,-.074,.012),(.011,.0025,.009),n=11,rings=6)


def controls_side():
    # Three-spoke rally wheel with back paddles and a braided control loom.
    p=[(.026,-.002,.044),(.083,-.003,.051),(.125,.0,.032),(.162,.0,.024),
       (.164,.0,-.017),(.096,-.006,-.032),(.024,-.003,-.036)]
    blade('Arm',CARBON,p,Y,.018)
    block('Control pack',BLACK,(.095,-.014,.011),(.077,.024,.062),.009,2)
    for j,(x,z,c) in enumerate([(.075,.019,RED),(.106,.019,GLOW),(.078,-.005,HONEY),(.108,-.005,TI)]):
        cylinder('Bezel',BUCKLE,(x,-.022,z),(x,-.03,z),.0096,n=10)
        cylinder('Switch',c,(x,-.026,z),(x,-.034,z),.0074,n=10,bevel=.0014)
    outline=[(.056,.047,.021),(.103,.047,.087),(.139,.047,.078),(.139,.047,-.061),(.107,.047,-.068),(.053,.047,-.022)]
    blade('Paddle',TI,outline,Y,.006)
    tube('Paddle grip',MINT,[(.13,.046,.073),(.13,.046,-.062)],.011,7)
    for z in (.053,-.061):
        cylinder('Slot',SEAL,(.132,.046,z),(.132,.049,z),.008,n=8)


def steering():
    batch('Steering')
    ring=[]
    for a in seq(80,0,tau)[:-1]:
        x=.17*cos(a);z=.171*sin(a)
        z+=(.034*smooth(-.115,-.171,z))
        ring.append((x,0,z))
    tube('Steering rim',CLOTH,ring,.017,12,True)
    tube('Centre band',MINT,ring[19:22],.0178,11)
    tube('Index',HONEY,ring[20:21]+[(0,-.0003,.1711)],.018,9)
    for a in (-.45,.45):
        theta=pi/2+a
        p=V((.17*cos(theta),0,.171*sin(theta)))
        tube('Marker',MILK,[p,p+V((.004,0,.002*(1 if a>0 else -1)))],.0173,9)
    twins(controls_side)
    blade('Lower arm',CARBON,[(-.041,0,-.023),(.041,0,-.023),(.024,0,-.147),(-.024,0,-.147)],Y,.018)
    cylinder('Release',BRONZE,(0,.067,0),(0,.001,0),.058,n=20,bevel=.004)
    cylinder('Mount',BLACK,(0,.007,0),(0,-.018,0),.065,n=26,bevel=.004)
    lathe('Hub ring',TI,(0,0,0),-Y,[(.035,.014),(.037,.019),(.034,.022),(.031,.022)],22)
    circle('Horn',INK,(0,-.022,0),-Y,.033,28)
    for j in range(6):
        a=j*pi/3
        p=V((.05*cos(a),-.018,.05*sin(a)))
        cylinder('Hub socket',TI,p,p-.004*Y,.0053,n=6)
    batch('Hands')
    twins(grip)
    batch('Body')


def suit():
    batch('Occupant')
    center=V((DRIVER,-.32,.752))
    lean=Matrix.Rotation(.119,3,'X')
    ellipsoid('Race suit',CLOTH,center,(.174,.152,.249),20,14,lean)
    cylinder('Collar',SEAL,(DRIVER,-.326,.902),(DRIVER,-.326,.985),.099,20,.011)
    for side in (-1,1):
        shoulder=V((DRIVER+side*.139,-.326,.885))
        ellipsoid('Epaulet',SABLE,shoulder,(.083,.107,.088),13,9)
        knee=V((DRIVER+.112*side,.047,.552))
        tube('Leg',PAD,curve([(DRIVER+side*.082,-.247,.548),knee,(DRIVER+side*.11,.527,.438)],4),
             [.091,.1,.1,.09,.075,.05,.055,.061,.068],10)
        p=[(DRIVER+side*.093,-.558,.938),(DRIVER+side*.098,-.346,.957),
           (DRIVER+side*.107,-.216,.912),(DRIVER+side*.088,-.153,.742),
           (DRIVER+side*.035,-.19,.62)]
        anchors=curve(p,4)
        surface('Harness',HARNESS,lambda u,i:anchors[i]+(.054*u-.027)*X,2,list(range(len(anchors))),face=Y)
        block('Harness buckle',AL,(DRIVER+side*.092,-.151,.798),(.06,.019,.063),.007)
        tube('Sleeve',CLOTH,curve([shoulder,(DRIVER+side*.22,-.226,.76),
             (DRIVER+side*.214,-.16,.709)],4),[.073]*4+[.058]*5,n=10)
    batch('Body')


def helmet():
    batch('Helmet')
    # Helmet shell and visor in head-local axes.
    ellipsoid('Helmet',HELMET,(0,-.01,0),(.142,.168,.166),36,23)
    ellipsoid('Chin',HELMET,(0,.067,-.078),(.124,.126,.067),23,13)
    def shell(a,b,dr=.0):
        return V(((.143+dr)*sin(a)*cos(b),(.169+dr)*cos(a)*cos(b)-.01,(.167+dr)*sin(b)))
    for region in [(-.82,-.698),(.49,.533)]:
        surface('Mint scallop',MINT,lambda a,b:shell(a,b,.002),seq(45,0,tau),seq(3,*region),flip=True)
    surface('Visor seal',SABLE,lambda a,b:shell(a,b,.003),seq(34,-1.4,1.4),seq(8,-.257,.372),face=Y)
    surface('Visor',VISOR,lambda a,b:shell(a,b,.005),seq(34,-1.248,1.248),seq(7,-.207,.284),face=Y)
    tube('Visor bead',MINT,[shell(a,.305,.005) for a in seq(26,-1.25,1.25)],.003,6)
    for sign in [-1,1]:
        p=shell(sign*1.375,.035,.004)
        cylinder('Visor axle',TI,p,p+X*sign*.007,.021,16)
        cylinder('Visor lock',SABLE,p,p+X*sign*.0085,.014,11)
        # Moulded helmet ears have their own rounded crown.
        def ear(t,v):
            b=max(0,cos(t*pi*.5))**.75
            return (sign*(.084+t*.045),.042-v*.094,.101+.086*b*(1-v**2)+.016*t)
        surface('Helmet ear',SABLE,ear,seq(12,-1,1),7,face=Z)
        surface('Ear patch',EAR,lambda t,v:mix(V(ear(t,0)),V((sign*(.08+t*.041),.044,.118)),v),
                seq(12,-.747,.87),2,face=Y)
        for h in [.037,.086,.118]:
            p=shell(sign*(1.424+2*h),-.039-h,.0028)
            ellipsoid('Freckle',FRECKLE,p,(.0036,.004,.004),7,4)
    batch('Body')
