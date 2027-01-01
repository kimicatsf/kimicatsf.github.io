"""Eighteen-inch split-spoke rim, tread blocks, brake and hub."""
from shape import *
from finish import *


def radial(radius, angle, depth):
    return V((depth,radius*cos(angle),radius*sin(angle)))


def hoop(name,mat,radius,depth,r,n=72,m=5):
    section=[(radius+r*cos(theta),depth+r*sin(theta)) for theta in seq(m,0,tau)]
    lathe(name,mat,(0,0,0),X,section,n)


def spoke(angle,sign,root=False):
    # Hollowed Y spokes with a chamfer on each edge. A small twist gives
    # each outside face a moving highlight as the rim rotates.
    if root:
        guide=[(.053,0,.093,.023),(.085,.014,.091,.016),(.124,.045,.102,.013)]
    else:
        guide=[(.095,.025,.083,.013),(.13,.054+.09*sign,.089,.0095),
               (.175,.068+.151*sign,.1,.0075),(.208,.075+.165*sign,.109,.0095),
               (.218,.08+.158*sign,.105,.014)]
    bevel=[(-1,-.023),(-1,-.003),(-.68,0),(.63,.0008),(1,-.003),(1,-.021),(.79,-.027),(-.81,-.027),(-1,-.023)]
    def form(t,j):
        r,b,d,w=guide[j]
        h,z=bevel[t]
        return radial(r,angle+b+h*w/r,d+z)
    surface('Forged spoke',RIM,form,list(range(len(bevel))),list(range(len(guide))),loop_u=True,flip=True)


def tire():
    # Groove floor is below the tread. Shoulders blend into two moulded
    # sidewall ribs and a bead that is captured behind the rim.
    profile=[(.216,-.099),(.224,-.11),(.286,-.119),(.315,-.115),(.329,-.105),
             (.333,-.088),(.334,0),(.333,.086),(.33,.103),(.317,.114),
             (.294,.12),(.273,.121),(.245,.118),(.224,.114),(.22,.106)]
    lathe('Mixed compound',TIRE,(0,0,0),X,profile,72)
    hoop('Sidewall rib',TIRE,.239,.118,.0028,72,4)
    hoop('Shoulder cord',TIRE,.302,.119,.002,72,4)
    # Left and right blocks run in opposite directions and alternate in
    # length, with continuous channels for water and loose material.
    count=53
    for j in range(count):
        for lane in range(4):
            outside=lane in (0,3)
            side=1 if lane>=2 else -1
            mid=.080 if outside else .027
            phase=tau*(j+.42*(lane%2))/count
            pts=[]
            for r in [.331,.339]:
                for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                    a=phase+(u*.045+v*.012*side)
                    z=side*mid+v*(.024 if outside else .0215)
                    rr=r-(.004 if abs(z)>.093 else 0)
                    pts.append(radial(rr,a,z))
            patch('Tread',TIRE,pts,[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    for j in range(20):
        a=tau*j/20
        p=radial(.309,a,.116)
        cylinder('Mould dimple',SEAL,p,p+X*.0018,.0024,5,closed=False)


def brake():
    batch('Brake')
    # The upright and caliper steer but do not spin with the rotor.
    cylinder('Carrier',BUCKLE,(-.18,0,0),(.012,0,0),.056,n=16)
    block('Caliper',CALIPER,(.038,-.146,.014),(.082,.058,.164),.017,steps=2,
          rotation=Matrix.Rotation(-.09,3,'X'))
    for z in (.055,-.026):
        cylinder('Caliper chamber',RED,(.049,-.142,z),(.082,-.142,z),.026,n=12,bevel=.005)
        cylinder('Bleed nipple',TI,(.079,-.142,z),(.084,-.142,z),.006,n=6)


def wheels():
    batch('Wheel')
    tire()
    # Machined lip and the deep, darker barrel.
    lathe('Barrel',TI,(0,0,0),X,[(.209,.103),(.208,.075),(.205,.012),(.211,-.055),(.214,-.111)],64)
    lathe('Rim',RIM,(0,0,0),X,[(.215,.078),(.226,.098),(.23,.107),(.229,.114),
          (.224,.117),(.219,.115),(.213,.112),(.208,.102),(.207,.077)],72)
    hoop('Cut lip',AL,.227,.1155,.002,72,5)
    hoop('Pinstripe',MINT,.215,.112,.0026,72,4)
    for i in range(6):
        angle=i*tau/6
        spoke(angle,0,True)
        for branch in (-1,1):spoke(angle,branch)
    # Rotor, grooved swept surface, drillings and the bolted hat.
    cylinder('Vented rotor',DISC,(.014,0,0),(.042,0,0),.172,48,.002)
    for i in range(4):
        hoop('Rotor score',TI,.11+i*.016,.042,.001,42,3)
    for j in range(14):
        for i in range(3):
            p=radial(.118+i*.019,tau*(j+.183*i)/14,.0426)
            circle('Drilling',BLACK,p,X,.0042,6)
    cylinder('Floating bell',BUCKLE,(.04,0,0),(.062,0,0),.096,32,.005)
    cylinder('Hub',RIM,(.06,0,0),(.098,0,0),.0635,32,.008)
    for i in range(6):
        p=radial(.049,(i+.48)*tau/6,.098)
        circle('Stud pocket',BLACK,p,X,.0105,10)
        cylinder('Lug',TI,p,p+X*.007,.0072,6)
    cylinder('Retainer',BRONZE,(.096,0,0),(.111,0,0),.035,12,.003)
    cylinder('Centre cap',SABLE,(.111,0,0),(.114,0,0),.027,24)
    hoop('Cap accent',MINT,.018,.114,.0028,24,4)
    p=radial(.209,2.82,.09)
    cylinder('Valve',BLACK,p,p-.013*Y,.0045,6)
    brake()
    batch('Body')
