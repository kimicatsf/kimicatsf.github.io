"""Projector optics, intercooler, splitter and louvred bonnet."""
from shape import *
from finish import *
from shell import NOSE, cap_at, end_point, side, width


def end(x,z,depth=.014):
    return end_point(NOSE,x,z,depth)


def beam_mask(u,v):
    x=.307+u*.471
    z=mix(.507+.024*u+.035*u**4,.538+.091*smooth(-.09,.67,u)+.018*u,v)
    depth=.021+.009*sin(pi*v)
    return end(x,z,depth)


def lamps():
    surface('Headlight bezel',LENS,beam_mask,seq(26),seq(7),face=Y)
    for v in (0,1):
        tube('Light gasket',SEAL,[beam_mask(u,v) for u in seq(22)],.010,6)
    for j,u in enumerate([.357,.552,.748]):
        base=beam_mask(u,.516)
        n=unit((.35+.175*j,1,.076))
        cylinder('Projector cup',CHROME,base,base+n*.017,.0345,16,.003)
        circle('Reflector',MIRROR,base+n*.018,n,.028,16)
        cylinder('Headlamp',BEAM,base+n*.018,base+n*.026,.019,16,.005)
    upper=[beam_mask(u,.952)+Y*.014+Z*.002 for u in seq(23,.035,1)]
    lower=[beam_mask(u,.075)+Y*.016 for u in seq(19,.051,.95)]
    tube('Brow',DRL,upper,.0072,8)
    tube('Daylight sliver',DRL,lower,.0049,7)
    # Outboard nose follows the upper seam back over the front wheel arch.
    def corner(u,v):
        st=mix(2.037,1.712,u)
        z=mix(.571+.146*u,.653+.081*u,v)
        p=side(st,z,.008)
        if u<.15:p=mix(beam_mask(1,v),p,u/.15)
        return p
    surface('Lens shoulder',LENS,corner,seq(26),seq(5),face=X)
    tube('Return',DRL,[corner(t,.919)+X*.007 for t in seq(22,0,.71)],.006,7)
    tube('Marker',MARKER,[corner(t,.849)+X*.005 for t in seq(10,.705,.96)],.0065,7)


def inlet(t,v,pad=0):
    x=t*mix(.477,.335,smooth(-.24,1.14,v))
    z=.232+.235*v-.032*t*t*v
    return end(x,z,.024+.005*sin(pi*v)+pad)


def vents():
    def intake(t,v):
        x=mix(.52-.087*v,.748+.014*v,t)
        z=.249+.184*v+.048*t*v
        return end(x,z,.028+.007*sin(pi*v))
    surface('Brake inlet',GRILLE,intake,seq(10),seq(5),face=Y)
    for t in (0,1):
        tube('Duct wall',CARBON,[intake(t,v) for v in seq(6)],.018,6)
    for v in (0,1):
        tube('Leading vane',BLACK,[intake(t,v) for t in seq(14)],.014,7)
    for z in (.262,.296,.33):
        tube('Air guide',BUCKLE,[end(x,z,.041) for x in seq(9,.537,.721)],.007,5)
    p=end(.632,.393,.033)
    n=unit((.458,1,.01))
    cylinder('Rally pot',BLACK,p,p+n*.028,.057,22,.009)
    cylinder('Fog lamp bezel',TI,p+n*.02,p+n*.031,.048,20,.006)
    cylinder('Amber fog glass',AMBER,p+n*.028,p+n*.039,.041,22,.006)
    for f in [-1,0,1]:
        tube('Fog beam',MARKER,[p+n*.04+V((x,-x*.458,f*.018)) for x in (-.026,.026)],.0046,7)

    def endcap(t,v):
        y=mix(NOSE,1.65,t)
        z=mix(.197,.491,v)
        p=side(y,z,.014*(1-t))
        if t<.16:p=mix(end(.764,z,.036),p,t/.16)
        return p
    surface('Front cover',COAT,endcap,seq(16),seq(6),face=X)
    def low(t,v):
        p=endcap(t,0)
        return mix(p, V((p.x-.096,p.y-.014,.157)),v)
    surface('Front cap return',CARBON,low,seq(16),4,face=unit((1,0,-1)))
    tube('Splitter return',MINT,[low(t,.4)+X*.028 for t in seq(12)],.004,6)
    for v in [.145,.4]:
        a=[endcap(t,v-.03*t)+X*.024 for t in seq(12,0,.81)]
        tube('Front vane',CARBON,a,.015)
    # Quick-release fasteners and amber side repeater.
    for y in [1.818,1.858,1.902]:
        p=side(y,.523,.007)
        cylinder('Freckle',BLACK,p,p+.005*X,.009,8)
    tube('Lip return',CARBON,[endcap(t,.005) for t in seq(18)],.035,9)


def bonnet():
    def slot(u,v):
        y=mix(1.164,1.643,v)+.034*u*v
        x=mix(.109+.115*v,.423+.022*v,u)
        return cap_at(x,y)+Z*.006
    surface('Bonnet outlet',GRILLE,slot,seq(14),seq(14),face=Z)
    for u in (0,1):
        tube('NACA edge',CARBON,[slot(u,t) for t in seq(16)],.006,6)
    for k in range(5):
        def slat(u,v):
            t=k*.2+v*.134
            return slot(u,t)+Z*(.009+.014*v)
        surface('Heat exchanger slat',CARBON,slat,seq(11),2,face=Z)
        tube('Bent return',TI,[slat(t,1) for t in seq(10)],.0023,5)
    # Fasteners are flush to the bonnet rather than drawn on the paint.
    p=cap_at(.481,1.739)
    n=unit((.0,.126,1))
    cylinder('Bonnet catch',BLACK,p,p+n*.012,.031,20,.004)
    cylinder('Bonnet pin',AL,p+n*.011,p+n*.016,.013,12)
    tube('Pull pin',TI,[p+Z*.016,p+V((.016,-.005,.018)),p+V((.022,-.024,.017))],.003)
    path=[cap_at(.518+.031*sin(t*2.5),mix(.822,1.936,t))+Z*.001 for t in seq(34)]
    tube('Bonnet gap',SEAL,path,.0028,5)


def nose():
    batch('Body')
    surface('Intercooler',GRILLE,inlet,seq(35,-1,1),8,face=Y)
    for t in (-1,1):
        tube('Corner',CARBON,[inlet(t,v) for v in seq(12)],.018,8)
    for v in (0,1):
        tube('Radiator rim',CARBON,[inlet(t,v) for t in seq(31,-1,1)],.014,8)
    for k in range(13):
        v=(k+1)/14
        tube('Intercooler fin',BUCKLE,[inlet(t,v,.003) for t in seq(16,-.92,.92)],.0021,5)
    for t in (-.27,.27):
        tube('Intercooler support',BLACK,[inlet(t,v,.01) for v in seq(8)],.015,6)

    def lip(u,v):
        x=.83*u
        return end(x,.165-.01*abs(u),.065-.167*v)
    surface('Splitter',CARBON,lip,seq(32,-1,1),4,face=Z)
    tube('Belly blade',CARBON,[lip(u,0) for u in seq(32,-1,1)],.025,9)
    tube('Splitter piping',MINT,[lip(u,0)+Y*.024 for u in seq(32,-.961,.961)],.0065,7)
    surface('Splitter return',CARBON,lambda u,v:mix(lip(u,0),end(u*.741,.207),v),seq(32,-1,1),3,face=Y)
    for x in (-.37,.37):
        cylinder('Splitter tensioner',TI,end(x,.259,.049),end(x,.173,.068),.0065,n=8)
    twins(vents)
    twins(lamps)
    twins(bonnet)
