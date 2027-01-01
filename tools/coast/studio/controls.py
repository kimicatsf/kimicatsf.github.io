"""Replaceable printed trim, physical shift lamps and the hydraulic pull."""
from shape import *
from finish import *

NUMBER77=(812,297,190,108)
WORDMARK=(743,5,274,94)
SIGIL=(750,103,264,177)
LABEL=(0,405,482,102)
BRAKE=(520,408,240,97)
CAST=(770,407,235,100)
CHART=(0,0,736,304)


def print_layer(name,cell,point,normal,us=1,vs=1,material=TEXTILE,reverse=False):
    x,y,w,h=cell
    def ink(t,v):
        return ((x+(1-t if reverse else t)*w)/1024,1-(y+v*h)/512)
    surface(name,material,point,us,vs,face=normal,uv=ink,occlude=False)


def transfer(name,cell,p,w,h,reverse=False):
    print_layer(name,cell,lambda u,v:V(p)+V((w*(u-.5),0,h*(.5-v))),-Y,reverse=reverse)


def icon(name,index,p,size):
    transfer(name,(4+80*index,320,64,64),p,size,size)


def bolt(p,r=.003,axis=-Y):
    p=V(p)
    cylinder('Screw',TI,p,p+axis*r*.48,r,10)
    circle('Socket',SEAL,p+axis*r*.54,axis,r*.56,6)


def instruments(x):
    # Compact ten-lamp shift strip with two independent warning pairs,
    # angled forward on a carbon shade to clear the steering rim.
    y=.265
    z=1.0136
    block('LED rail',CARBON,(x,y,z),(.209,.027,.023),.005,2)
    block('Lens gasket',SEAL,(x,y-.014,z),(.179,.0034,.0168),.0016)
    for sign in (-1,1):
        bolt((x+.0962*sign,y-.0137,z))
        for k in range(7):
            px=x+sign*((4.5-k)*.0132 if k<5 else .0707+(k-5)*.012)
            r=.00455 if k<5 else .00368
            start=V((px,y-.0155,z))
            cylinder('Lamp ring',BUCKLE,start+Y*.001,start-Y*.0009,r+.0008,11)
            # The UV encodes which pair of lamps the controller drives.
            # V measures radius for the falloff through each clear cap.
            surface('Shifter',SHIFT,lambda a,t:start+V((r*t*cos(a),-.0033+.002*t*t,r*t*sin(a))),
                    seq(14,0,tau),4,face=-Y,loop_u=True,
                    uv=lambda a,t:((k+1)/8,t),shade=.8)
    for sign in (-1,1):
        block('Bracket',BLACK,(x+sign*.074,.281,.997),(.014,.032,.029),.004,2)
        block('Base',CARBON,(x+sign*.074,.301,.99),(.018,.064,.008),.002)
        bolt((x+sign*.074,.323,.994),.0034,Z)


def plaque():
    # A recessed navigator's panel with an anodised edge and a silk-
    # screened course. The route points share the game's coordinate map.
    center=V((.256,.261,.746))
    turn=Matrix.Rotation(-.087,3,'Z')
    def at(x,y,z):return center+turn@V((x,y,z))
    block('Survey unit',BLACK,at(0,.013,0),(.287,.055,.126),.012,2,turn)
    block('Anodised trim',BUCKLE,at(0,-.0141,0),(.279,.004,.118),.002,rotation=turn)
    block('Mask',SEAL,at(0,-.016,0),(.276,.004,.115),.002,rotation=turn)
    print_layer('Pilotage',CHART,lambda u,v:at(.247*(u-.5),-.0187,.102*(.5-v)),turn@(-Y),3,2,NAV)
    for dx in (-.13,.13):
        for dz in (-.043,.043):
            bolt(at(dx,-.0183,dz),.0032,turn@(-Y))
    for x in (-.062,-.028,.012,.056):
        pin=at(x,0,-.054)
        tube('Signal lead',BLACK,curve([pin,pin-Z*.017,pin+V((.017,.049,-.096))],3),.0024,6)


def hydraulic():
    # Pull assembly mounted alongside the wheel. The moving parts are
    # authored in car coordinates and rotate about this lower cross pin.
    x,y,z=-.05,.089,.552
    p=V((x,y,z))
    block('Mount',CARBON,(x,.047,.541),(.071,.194,.016),.004)
    for sign in (-1,1):
        px=x+sign*.0156
        lb=[(px,y-.053,z-.011),(px,y-.021,z+.022),
            (px,y+.023,z+.018),(px,y+.036,z-.011)]
        blade('Bracket',BUCKLE,lb,X,.006)
        bolt((x+sign*.027,y-.037,.549),.0036,Z)
        bolt((x+sign*.027,y+.03,.549),.0036,Z)
    cylinder('Actuator',SEAL,(x,y-.137,z),(x,y-.047,z),.016,14,.003)
    cylinder('Slave collar',TI,(x,y-.068,z),(x,y-.052,z),.018,15,.002)
    cylinder('Return rod',CHROME,(x,y-.059,z),(x,y-.005,z+.018),.005,10)
    cylinder('Cross pin',TI,p-X*.024,p+X*.024,.008,12,.001)
    bolt(p+X*.024,.007,X)
    bolt(p-X*.024,.007,-X)
    batch('Hydraulic')
    lever=[(x-.002,y-.018,z),(x-.002,y+.013,z),
           (x-.002,y+.043,z+.185),(x-.002,y+.022,z+.185)]
    blade('Machined blade',TI,lever,X,.017)
    for i in range(5):
        d=.041+.026*i
        q=p+V((-.002,.175*d,d))
        cylinder('Recess',SEAL,q-X*.009,q+X*.009,.0066,12,.001)
    for r,h,d,m in [(.018,.17,.187,BRONZE),(.0185,.182,.339,SUEDE),
                    (.019,.329,.338,HONEY),(.020,.338,.343,TI)]:
        v=p+V((0,.032,h))
        cylinder('Pull grip',m,v,v+Z*(d-h),r,17,.002)
    for i in range(11):
        a=p+V((0,.032,.199+i*.011))
        cylinder('Traction band',SEAL,a,a+.0018*Z,.019,16,.0006,False)
    circle('Button',RED,p+V((0,.032,.3435)),Z,.011,14)
    batch('Cabin')
    # A gated reverse selector, lower than the pull grip.
    block('Gear gate',TI,(.037,.003,.532),(.067,.145,.022),.01)
    block('Slot',SEAL,(.037,.003,.543),(.023,.107,.005),.002)
    cylinder('Selector',TI,(.037,.024,.538),(.037,-.006,.656),.0095,14)
    cylinder('Knob',PALM,(.037,-.008,.639),(.037,-.022,.699),.022,18,.007)
    cylinder('Band',HONEY,(.037,-.017,.68),(.037,-.018,.684),.02235,16)
    transfer('Selector tag',CAST,(.037,-.041,.676),.031,.012)
