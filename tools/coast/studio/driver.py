"""Cockpit controls and the helmeted driver. Local controls pivot at the hub."""
from shape import *
from finish import *
from cabin import DRIVER


from grip import rim, grip
from controls import icon, bolt


def controls_side(sign):
    # The two banks of weather-sealed momentaries have different legends.
    def point(p):return V((sign*p[0],p[1],p[2]))
    p=[(.026,-.002,.044),(.083,-.003,.051),(.125,.0,.032),(.162,.0,.024),
       (.164,.0,-.017),(.096,-.006,-.032),(.024,-.003,-.036)]
    blade('Arm',CARBON,list(map(point,p)),Y,.018)
    block('Control pack',CARBON,point((.095,-.014,.011)),(.077,.024,.062),.009,2)
    for j,(x,z,c) in enumerate([(.075,.021,RED),(.106,.021,GLOW),(.078,-.005,HONEY),(.108,-.005,MILK)]):
        cylinder('Bezel',SEAL,point((x,-.022,z)),point((x,-.031,z)),.0104,n=16)
        cylinder('Anodised rim',TI,point((x,-.031,z)),point((x,-.032,z)),.009,n=15)
        cylinder('Switch',c,point((x,-.026,z)),point((x,-.036,z)),.0077,n=17,bevel=.0015)
        icon('Symbol',j+(4 if sign>0 else 0),point((x,-.0364,z)),.0121)
    for u in (.061,.128):
        for v in (-.011,.034):
            bolt(point((u,-.025,v)),.0025)
    for k in range(3):
        base=point((.087,-.014,.042))
        tube('Signal wire',(SEAL,BLACK,RED)[k],curve([base+X*k*.003,point((.072+k*.003,.025,.047)),
            point((.053,.033,.039+k*.004)),point((.032,.018,.012+k*.003))],3),.0022,6)
    # Independent paddle meshes pivot on small vertical pins.
    x=.055*sign
    cylinder('Pin',BRONZE,(x,.058,-.026),(x,.058,.026),.0056,12,.0012)
    for z in (-.022,.022):
        block('Paddle bracket',SEAL,(x,.031,z),(.023,.07,.008),.002)
    batch('Upshift' if sign>0 else 'Downshift')
    outline=[(.052,.058,.021),(.112,.058,.09),(.147,.058,.088),
             (.15,.058,-.065),(.117,.058,-.077),(.052,.058,-.022)]
    blade('Paddle',CARBON,list(map(point,outline)),Y,.006)
    tube('Paddle grip',PIPING,[point((.148,.057,.086)),point((.148,.057,-.064))],.0046,7)
    for z in (.075,-.057):
        icon('Paddle mark',9 if sign>0 else 8,point((.127,.0543,z)),.021)
    for h in [-.038,-.016,.006,.028,.05]:
        tube('Slot',SEAL,[point((.126,.054,h-.005)),point((.138,.054,h))],.0016,5)
    batch('Steering')


def steering():
    batch('Steering')
    rim()
    for sign in [-1,1]:
        controls_side(sign)
    blade('Lower arm',CARBON,[(-.041,0,-.023),(.041,0,-.023),(.024,0,-.147),(-.024,0,-.147)],Y,.018)
    cylinder('Release',BRONZE,(0,.067,0),(0,.001,0),.058,n=26,bevel=.004)
    cylinder('Mount',BLACK,(0,.007,0),(0,-.018,0),.064,n=32,bevel=.003)
    lathe('Hub ring',TI,(0,0,0),-Y,[(.035,.014),(.037,.019),(.034,.022),(.031,.022)],28)
    circle('Horn',INK,(0,-.022,0),-Y,.033,36)
    for j in range(6):
        a=j*pi/3
        p=V((.05*cos(a),-.018,.05*sin(a)))
        cylinder('Hub socket',TI,p,p-.004*Y,.0062,n=12,bevel=.001)
        circle('Hex pin',SEAL,p-.0045*Y,-Y,.0036,6)
    for sign in [-1,1]:
        grip(sign)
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
