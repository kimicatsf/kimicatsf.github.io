"""Door skins, recesses, pressure relief behind the front arch, filler, mirrors."""
from shape import *
from finish import *
from shell import belt, edge, side, normal_side, cap_at
from glasshouse import window, screen


def shutlines():
    endpoints=[window(x,.032) for x in (.357,.936)]
    y0,y1=[p.y for p in endpoints]
    # The cuts travel over the shoulder and terminate under the window seal.
    corners=[(y0,0,belt(y0)),(y0-.018,0,.71),(y0-.041,0,.57),(-.653,0,.328),
        (-.6,0,.28),(-.5,0,.266),(.267,0,.264),(.411,0,.271),(.444,0,.293),
        (.463,0,.403),(y1-.016,0,.682),(y1,0,belt(y1))]
    guide=[side(p.x,p.z,.00175) for p in curve(corners,6)]
    for i,p in enumerate(endpoints):
        roll=[edge(p.y,t)+.0018*unit((t,0,1.-t)) for t in seq(10,.91,0)]
        roll+= [mix(roll[-1],p,u) for u in seq(5,.2,1.)]
        guide=guide+roll if i else list(reversed(roll))+guide
    tube('Door gap',SEAL,guide,.0037,n=6)
    tube('Lower fold',TI,[side(t,.277,.0015) for t in seq(21,-.535,.376)],.0015,n=5)
    # Subtle horizontal swage with a bright edge as it exits the front fender.
    def shoulder(y,s):
        h=.765+.032*y-.021*cos(y*3.6)
        return side(y,h+.024*s,.0007+.004*(1-s)*sin((y+.68)/1.21*pi)**2)
    surface('Character line',COAT,shoulder,seq(27,-.676,.524),3,face=X)
    # Return the inner door to the belt. No direct view of the unlit shell
    # from the driver's seat, even at the widest field of view.
    def sill(t,u):
        a=window(t,.042)
        q=cap_at(a.x+.014,a.y)
        return mix(a,q,u)
    surface('Window plinth',SABLE,sill,seq(34),3,face=X)
    batch('Cabin')
    surface('Inner lip',PAD,sill,seq(34),2,face=-X)
    def lining(t,v):
        a=window(t,.014)
        p=V((.652,a.y,.763))
        return mix(a,p,v)
    surface('Door ledge',SABLE,lining,seq(28),3,face=Z,shade=.52)
    tube('Door trim',MINT,[lining(t,.84) for t in seq(22,.11,.88)],.0036,6)
    batch('Body')


def pull():
    y,z=-.493,.712
    # Recessed release keyed flush into the door.
    def ring(a,r=.0,h=.0):
        return side(y+(.088+r)*cos(a),z+(.027+r)*sin(a),.003+h)
    angles=seq(26,0,tau)
    surface('Bowl',SEAL,lambda a,t:ring(a,-.023+.023*t),angles,3,face=X,loop_u=True)
    surface('Inset',SEAL,lambda a,t:mix(side(y,z,.003),ring(a,-.021),t),angles,1,face=X,loop_u=True)
    tube('Handle rim',TI,[ring(a,0,.0005) for a in angles[:-1]],.0023,6,True)
    path=[side(y+t*.076,z+.006+.0034*t,.007+.012*(1.-t**4)) for t in seq(14,-1,1)]
    tube('Pull',CARBON,path,.0104,n=8)
    tube('Pull rim',MINT,[p+Z*.0085 for p in path],.003,n=5)
    p=side(y-.112,z,.004)
    n=normal_side(y-.112,z)
    cylinder('Lock',TI,p,p+.004*n,.011,11)
    circle('Barrel',BLACK,p+.0041*n,n,.0078,11)


def vent():
    # Scalloped vertical outlet extracting air from the wheelhouse.
    def slot(u,v):
        y=mix(.533+.081*(1-v)**2,.704+.017*v,u)
        z=mix(.309+.132*(1-u),.66+.064*u,v)
        return side(y,z,.0048+.005*sin(v*pi))
    surface('Fender extractor',GRILLE,slot,seq(8),seq(11),face=X,shade=.65)
    for u in [0,1]:
        tube('Vent lip',CARBON,[slot(u,v) for v in seq(12)],.0085,n=7)
    for v in [0,1]:
        tube('Shoulder return',CARBON,[slot(u,v) for u in seq(8)],.0085,n=6)
    for j in range(4):
        t=.26+.189*j
        def slat(u,v):
            p=slot(u,t+.06*v)
            p.x+=.008+.011*v
            return p
        surface('Louvre',CARBON,slat,seq(5),1,face=X)
        tube('Louvre return',TI,[slat(u,1) for u in seq(6)],.0037,n=6)
    p=side(.624,.772,.004)
    tube('Side repeater',AMBER,[p-.041*Y,p+.038*Y],.007,7)
    tube('Flasher',MARKER,[p-.032*Y+.006*X,p+.032*Y+.006*X],.0029,5)


def filler():
    a,b=-.883,.728
    # One circular quick-fill neck just behind the passenger door.
    def ring(theta,r,d):
        return side(a+cos(theta)*r,b+sin(theta)*r,d)
    ts=seq(29,0,tau)
    for mat,r1,r2,d in [(BLACK,.0,.069,.003),(TI,.032,.064,.0046),
                        (CARBON,.0,.049,.007),(AL,.023,.032,.008)]:
        surface('Filler',mat,lambda t,u:ring(t,mix(r1,r2,u),d),ts,3,face=X,loop_u=True)
    for i in range(7):
        p=ring(tau*i/7,.056,.0049)
        cylinder('Cap bolt',SEAL,p,p+.0019*X,.0036,n=6)
    p=side(a,b,.009)
    cylinder('Dry break',TI,p,p+.008*X,.02,16,.003)
    cylinder('Socket',SABLE,p+.008*X,p+.011*X,.012,7)


def mirror_pod(sign):
    first=len(parts)
    # The blade is anchored at the hinge and follows a swan-neck bracket.
    mount=window(.847,.119)
    ellipsoid('Mirror foot',SEAL,mount,(.041,.085,.032),16,8)
    for j in range(2):
        arm=curve([mount+Y*(-.024+j*.052),
            (.86,.29+.036*j,.932),(.916,.274+.038*j,.976),(.97,.237+.041*j,1.012)],5)
        tube('Mirror bracket',CARBON,arm,[mix(.016,.009,u) for u in seq(len(arm)-1)],8)
    center=V((.985,.204,1.008))
    # Each optical axis bisects the direction to the driver's eye and
    # its own quarter of the road. Build in the positive half first.
    eye=V((-.327*sign,-.37,1.135))
    toward=unit(eye-center)
    rear=unit((.277,-1.,-.074))
    forward=-unit(toward+rear)
    horizontal=unit((1,0,.105))
    horizontal=unit(horizontal-horizontal.dot(forward)*forward)
    vertical=unit(horizontal.cross(forward))
    def oval(a):
        t=sin(a);s=cos(a)
        x=.119*s*pow(1.5-.5*s*s,.52)
        z=.054*t*pow(1.7-.7*t*t,.59)
        return horizontal*x+vertical*z*(1-.11*s)
    def body(a,t):
        f=t*pi/2
        return center+oval(a)*cos(f)+forward*(.149*sin(f))-X*(.022*t*t)
    ts=seq(28,0,tau)
    surface('Mirror upper',MINT,body,seq(16,-.04,pi+.04),seq(10),face=Z)
    surface('Mirror under',CARBON,body,seq(16,pi-.04,tau+.04),seq(10),face=-Z)
    radius=.812
    origin=center+forward*(radius-.0102)
    def silver(a,t):
        radial=oval(a)*(.93*t)
        return radial-forward*sqrt(radius*radius-radial.length_squared)
    def bezel(a,t):
        return mix(center+oval(a),origin+silver(a,1),t)-forward*(.006*sin(pi*t))
    surface('Mirror bezel',SEAL,bezel,ts,4,loop_u=True,face=-Y)
    tube('Sightline',SABLE,[body(.055,t) for t in seq(12,.018,.91)],.0053,6)
    batch('LeftMirror' if sign<0 else 'RightMirror')
    surface('Wing mirror',MIRROR,lambda a,t:origin+silver(a,t),ts,seq(5),
            norm=silver,uv=lambda a,t:(t,.5),face=-Y,loop_u=True)
    batch('Body')
    if sign<0:
        originals=parts[first:]
        del parts[first:]
        for part in originals:mirror(part)


def wipers():
    # A single reversible direct-drive wiper. Build in sweep coordinates
    # (radius, transverse offset, distance above the outer glass) and park
    # it on the actual surface. The runtime uses the same axes and chart.
    first=len(parts)
    batch('Wiper')
    cylinder('Drive',CARBON,(0,0,.001),(0,0,.036),.018,12)
    cylinder('Socket',TI,(0,0,.033),(0,0,.042),.012,9)
    cylinder('Nut',SEAL,(0,0,.039),(0,0,.046),.009,6)
    path=curve([(.004,.0,.031),(.079,.006,.036),(.184,.014,.041),(.317,.011,.037),(.354,.0,.03)],4)
    tube('Link',BLACK,path,[.009-.003*u for u in seq(len(path)-1)],7)
    tube('Tie',BUCKLE,[p+V((0,-.005,.004)) for p in path[2:]],.0022,5)
    tube('Supply',SEAL,[p+V((0,.007,-.005)) for p in path[2:]],.003,5)
    block('Connector',CARBON,(.352,0,.024),(.049,.019,.021),.004,2)
    cylinder('Pin',TI,(.352,-.011,.024),(.352,.011,.024),.0047,7)
    block('Catch',MINT,(.356,0,.036),(.019,.009,.004),.001)
    # A tapering rubber lip, spring steel spine and a pair of pressure
    # arms. An inline jet applies the wash just past the bend.
    def contact(t):return V((.078+.55*t,0,.004))
    ts=seq(40)
    tube('Blade',SEAL,[contact(t) for t in ts],.0042,6)
    tube('Rail',PAD,[contact(t)+.0075*Z for t in ts],.0058,7)
    tube('Spine',BUCKLE,[contact(t)+.0137*Z for t in ts[2:-2]],.0021,5)
    for sign in (-1,1):
        tube('Pressure arm',BLACK,[V((.352+sign*.166*t,0,.025-.01*t**2)) for t in seq(10)],.0042,6)
        for t in (.084,.207):
            p=V((.352+sign*t,0,.011))
            block('Clip',TI,p,(.009,.013,.014),.0016)
    cylinder('Jet',SEAL,(.34,.007,.029),(.342,.012,.029),.0046,6)

    def parked(r,t):
        x=-.014+r*cos(.09)-t*sin(.09)
        v=.045+(.021+r*sin(.09)+t*cos(.09))/.872
        return screen(x/screen(1,v).x,v)

    for part in parts[first:]:
        # In this chart the upward screen tangent crosses the transverse
        # direction to produce the outward glass normal. Reverse winding.
        part.faces=[tuple(reversed(f)) for f in part.faces]
        for i,point in enumerate(part.vertices):
            r,t,h=point
            a=parked(r,t)
            x=unit(parked(r+.0005,t)-parked(r-.0005,t))
            y=unit(parked(r,t+.0005)-parked(r,t-.0005))
            z=unit(y.cross(x))
            y=x.cross(z)
            n=part.normals[i]
            part.normals[i]=x*n.x+y*n.y+z*n.z
            part.uv[i]=(r+.1,t+.1)
            part.vertices[i]=a+z*h
    batch('Body')


def doors():
    for component in (shutlines,pull,vent):
        twins(component)
    for sign in (-1,1):mirror_pod(sign)
    filler()
    wipers()
