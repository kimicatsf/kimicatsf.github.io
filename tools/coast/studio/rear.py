"""Tail stampings, two-stripe optics, diffuser and wing."""
from shape import *
from finish import *
from shell import side, longitudinal, end_point, TAIL_END, cap_at


def end(x,z,depth=.011):
    return end_point(TAIL_END,x,z,depth)


def light_panel(t,v):
    # The dark rear light carrier tapers out into the two rear quarter panels.
    x=t*(.814+.006*v)
    a=abs(t)
    bottom=.612-.034*smooth(.18,.86,a)+.064*smooth(.945,1,a)
    top=.787+.063*smooth(.48,.972,a)-.006*smooth(.97,1,a)
    return end(x,mix(bottom,top,v),.013+.007*sin(pi*v))


def lamps():
    # The tracers converge into the point of the cheek on both sides.
    # An inset stop bar glows behind the independent running lights.
    upper=profile((0,.748),(.182,.749),(.312,.737),(.505,.764),(.66,.759),(.76,.748),(.87,.765),(1,.807))
    lower=profile((0,.648),(.12,.635),(.23,.642),(.45,.684),(.57,.671),(.69,.677),(.82,.708),(.934,.778),(1,.807))
    def route(t,line,q=.030):
        return end(.253+t*.523,line(t),q)
    for line in (upper,lower):
        ts=seq(38)
        tube('Light well',SEAL,[route(t,line,.024) for t in ts],[.016-.006*t**7 for t in ts],8)
        tube('Red prism',RED_LENS,[route(t,line,.033) for t in ts],[.012-.005*t**7 for t in ts],9)
        tube('Running light',TAIL,[route(t,line,.041) for t in ts],[.0068-.0035*t**6 for t in ts],7)
    for j in range(15):
        t=.036+j*.051
        base=route(t,lower,.028)+Z*.018
        top=route(t,upper,.028)-Z*.019
        base.x-=.012;top.x+=.008
        surface('Stop array',STOP,lambda u,v:mix(base,top,v)+X*(u-.5)*.0185,1,1,face=-Y)
        tube('Stop lens',RED_LENS,[base,top],.0055,5)
    for j in range(4):
        p=route(.025+j*.079,lower,.03)-Z*.024
        block('Reverse prism',DAYLIGHT,p,(.033,.007,.007),.002)
    # Wrap the smoked optics around the corner.
    def wrap(u,v):
        p=side(mix(-2.078,-1.752,u),mix(.625+.171*u,.841-.026*u,v),.0046)
        if u<.10:
            p=mix(light_panel(1,v),p,u/.10)
        return p
    surface('Outer lens',LENS,wrap,seq(16),seq(6),face=(1,-.5,0))
    tube('Amber return',AMBER,[wrap(t,.796)+X*.003 for t in seq(13,.08,.935)],.0085)
    tube('Pocket lid',COAT,[wrap(t,.991) for t in seq(17)],.009)


def bumper(x,z,bow=.034):
    return end(x,z,bow*(1.0-.34*(abs(x)/.875)**2))


def bumper_side():
    # Hexagonal intake, two splayed end fins and a horizontal reflector.
    def vent(u,v):
        x=mix(.492-.054*v,.751+.024*v,u)
        return bumper(x,.388+.137*v+.012*u,.064)
    surface('Pressure release',GRILLE,vent,seq(14),seq(5),face=-Y)
    for v in (0,1):
        tube('Aperture bead',BLACK,[vent(u,v) for u in seq(10)],.011,6)
    for u in (0,.34,.72,1):
        tube('Vent divider',CARBON,[vent(u,v)-.005*Y for v in seq(4)],.012 if u in [0,1] else .008,6)
    p=vent(.02,1)
    tube('Reflector',RED_LENS,[vent(u,1)+Z*.023 for u in seq(8,.4,.985)],.009,7)
    for x in (.359,.405):
        p=bumper(x,.514,.052)
        cylinder('Button fastener',TI,p,p-.005*Y,.0058,8)
    # Side blade closes the face to the wheelhouse.
    def corner(u,v):
        st=mix(-2.10,-1.82,u)
        z=.243+.39*v+.072*(1-u)*(1.-v)
        p=side(st,z,.013*(1-u))
        if u<.18:
            q=bumper(.856-.034*smooth(.47,.636,z),z,.051-.035*smooth(.54,.635,z))
            p=mix(q,p,u/.18)
        return p
    surface('Overrider',COAT,corner,seq(25),seq(13),face=(1,-.6,0))
    surface('Upper return',SABLE,lambda u,v:mix(corner(u,1),side(mix(-2.101,-1.82,u),.654,-.023),v),seq(25),3,face=Z)
    surface('Lower return',CARBON,lambda u,v:corner(u,0)-v*V((.12,0,.012)),seq(25),2,face=-Z)
    tube('Chamfer',CARBON,[corner(t,.09) for t in seq(16)],.029,9)
    def fade(u,v):
        p=corner(u,v)
        p.x+=.0075
        return p
    surface('Cover',CARBON,fade,seq(16),seq(4,.022,.192),face=X)
    for j in range(3):
        v=.235+.093*j
        tube('Louvres',SEAL,[fade(t,v) for t in seq(6,.355,.895)],.011,6)


def exhaust():
    center=V((.081,-2.185,.316))
    # The hot lip is rolled inside the tip with a visible liner and soot.
    lathe('Pipe',TI,center,-Y,[(.049,-.27),(.056,-.107),(.059,0),(.055,.026)],36)
    lathe('Burnished tip',CHROME,center,-Y,[(.056,.015),(.057,.022),(.054,.028),(.05,.028),(.048,.021)],36)
    lathe('Soot',SEAL,center,-Y,[(.048,.021),(.047,-.012),(.046,-.085)],36,shade=.29)
    circle('Inner',BLACK,center-.007*Y,-Y,.049,28,shade=.16)
    a=V((.46,-2.117,.369))
    cylinder('Reverse sensor',BLACK,a,a-.025*Y,.009,12)


def diffuser():
    # Pull up and forward behind the tire to show the returning tread.
    # A deeper centre saddle feeds the two exhaust cutouts. The profile
    # wraps over the top of the rear plank and tapers out to the fenders.
    side=[(.122,.236),(.153,.246),(.214,.263),(.317,.26),(.397,.247),
          (.45,.224),(.536,.219),(.591,.229),(.678,.286),(.765,.319),(.846,.334)]
    section=[(-x,z) for x,z in reversed(side)]+[(0,.235)]+side
    def form(i,v):
        x,z=section[i]
        return end(x,mix(z,.369+.049*smooth(.09,.28,abs(x)),v),.047+.007*sin(v*pi))
    grid=list(range(len(section)))
    surface('Venturi valance',CARBON,form,grid,6,face=-Y)
    def bottom(i,v):
        p=form(i,0)
        return p+Y*(mix(.43,.147,smooth(.57,.776,abs(p.x)))*v)-Z*(.049*v)
    surface('Valance return',CARBON,bottom,grid,5,face=-Z)
    tube('Lower lip',CARBON,[form(i,0) for i in grid],.009,7)
    for sign in (-1,1):
        for x in (.538,.442,.332,.226):
            p=end(sign*x,.148+.018*abs(x),.064)
            blade('Strake',CARBON,[p,p+V((0,.175,-.016)),p+V((0,.428,.043)),p+V((0,.428,.113)),
                              p+V((0,.024,.134)),p+V((0,.001,.084))],X,.019)
            # A fine wear strip along the leading bevel picks up the sky.
            tube('Strake trim',TI,[p-Y*.002,p+V((0,.001,.078))],.0038,5)
        outside=grid[:5] if sign<0 else grid[-5:]
        tube('Wake accent',MINT,[form(i,.12)-.006*Y for i in outside],.005,6)
    # Centre cut-out for the two exhausts.
    p=V((0,-2.148,.318))
    block('Heat shield',SEAL,p,(.365,.020,.158),.012,2)
    twins(exhaust)
    # Recessed red recovery strap.
    tube('Recovery loop',RED,curve([(-.52,-2.105,.32),(-.542,-2.16,.283),
       (-.524,-2.166,.244),(-.476,-2.164,.271),(-.477,-2.149,.313),(-.503,-2.103,.326)],3),.011)
    for u in (-.56,-.44):
        p=end(u,.351,.057)
        cylinder('Mount',AL,p,p-.007*Y,.009,8)


def rear():
    batch('Body')
    surface('Lamp surround',LENS,light_panel,seq(92,-1,1),7,face=-Y)
    for v in (0,1):
        tube('Fascia break',SEAL,[light_panel(t,v) for t in seq(53,-1,1)],.0065,7)
    twins(lamps)

    spec=[(.318,.832,.013),(.352,.853,.044),(.383,.851,.052),(.426,.843,.048),
          (.498,.864,.051),(.539,.858,.048),(.569,.842,.037),(.586,.821,.008)]
    def face(t,j):
        z,w,b=spec[j]
        return bumper(t*w,z+.035*(1-t*t)*smooth(.32,.56,z),b)
    grid=seq(64,-1,1)
    surface('Bumper',COAT,face,grid,list(range(len(spec))),face=-Y)
    surface('Bumper return',SABLE,lambda t,u:mix(face(t,7),light_panel(t,0),u),grid,3,face=-Y)
    def folded(u,j):
        a=face(1,j); b=bumper(.856-.034*smooth(.47,.636,a.z),a.z,.051-.035*smooth(.54,.635,a.z))
        return mix(a,b,u)
    twins(surface,'Return',COAT,folded,2,list(range(len(spec))),face=-Y)
    tube('Bumper seam',SEAL,[face(t,len(spec)-1) for t in seq(52,-1,1)],.0045,6)
    twins(bumper_side)
    diffuser()
    block('Plate recess',SEAL,(0,-2.148,.506),(.353,.022,.175),.01,2)
    block('Registration',INK,(0,-2.161,.506),(.334,.009,.155),.004,2)
    for x in (-.09,.09):
        for z in (.445,.562):
            cylinder('Plate pin',AL,(x,-2.164,z),(x,-2.168,z),.0048,8)



# Inverted aerofoil with a thin Gurney lip and two curved truss uprights.
def wing_surface(t,u):
    a=abs(t)
    x=t*.913
    y=mix(-2.155,-1.846,u)+.066*a*a
    z=1.181+.025*a*a+.022*a**9-.058*u-.018*sin(pi*u)
    return V((x,y,z))


def endplate():
    outline=[(-2.115,1.055),(-2.144,1.185),(-2.093,1.267),(-2.023,1.283),
            (-1.823,1.223),(-1.748,1.171),(-1.723,1.093),(-1.878,1.116)]
    shape=curve([(.919,y,z) for y,z in outline],3,loop=True)
    blade('Wing tip',AERO,shape,X,.016)
    tube('Endplate pinstripe',MINT,[p+X*.008 for p in shape[3:17]],.0062,6)
    for y,z in [(-2.067,1.213),(-1.914,1.174),(-1.79,1.173)]:
        cylinder('Wing nut',TI,(.925,y,z),(.931,y,z),.0075,n=8)
        circle('Hex',BLACK,(.9311,y,z),X,.0036,6)


def bracket():
    x=.543
    a=cap_at(x,-1.966)
    b=cap_at(x,-1.744)
    tube('Reinforcement',CARBON,[a,b],.027,n=9)
    p=curve([a+Z*.011,(x,-1.926,1.024),(x,-1.929,1.088),(x,-2.043,1.126)],5)
    q=curve([b,(x,-1.822,1.013),(x,-1.872,1.064),(x,-1.907,1.102)],5)
    outline=p+list(reversed(q))
    blade('Spoiler riser',CARBON,outline,X,.026)
    tube('Bracket return',SABLE,p,.016,7)
    tube('Bracket return',SABLE,q,.014,7)
    # Follow the underside of the foil. Both risers stop inside it.
    # Their top radius must clear the upper face and lettering.
    grip=[wing_surface(x/.913,u)-Z*(.019+.025*sin(pi*u)**.65) for u in seq(10,.231,.814)]
    tube('Blade socket',CARBON,grip,.011,9)
    for st,h in ((-2.005,1.101),(-1.921,1.087)):
        p=V((x,st,h))
        cylinder('Mount',TI,p-X*.022,p+X*.022,.009,n=8)
    for pin in [a,b]:
        cylinder('Anchor',TI,pin+Z*.021,pin+Z*.034,.0135,7)


def wing():
    us=[0,.035,.08,.15,.24,.35,.52,.69,.84,.938,.98,1.]
    ts=seq(40,-1,1)
    top=wing_surface
    def bottom(t,u):return top(t,u)-Z*(.015+.025*sin(pi*u)**.65)
    surface('Rear foil',PLANE,top,ts,us,face=Z,uv=lambda t,u:((1+t)*.5,u))
    surface('Wing underside',CARBON,bottom,ts,us,face=-Z)
    for v in (0,1):
        tube('Wing bead',MINT if v==0 else CARBON,
             [top(t,v)-Z*.009 for t in ts],.011,9)
    surface('Gurney',AERO,lambda t,u:top(t,0)+Z*.019*u,ts,1,face=-Y)
    surface('Gurney return',CARBON,lambda t,u:top(t,0)+Z*.019*u+.003*Y,ts,1,face=Y)
    surface('Racing stripe',MINT,lambda t,u:top(t,u)+Z*.0012,ts,seq(3,.022,.112),face=Z)
    twins(endplate)
    twins(bracket)
    # Raised ducktail follows the stamped boot lid and rear lamp arc.
    def lip(t,v):
        x=t*.8
        p=cap_at(x,-2.095+.118*v)
        return p+Z*(.036*(1-v)**2*(1-.42*t*t))
    surface('Kicker',COAT,lip,ts,6,face=Z)
    surface('Return edge',COAT,lambda t,v:lip(t,0)-Z*(.039*v),ts,1,face=-Y)
    tube('Deck lip',MINT,[lip(t,0) for t in ts],.005,7)
    for t in [-1,1]:
        surface('End stop',COAT,lambda u,v:mix(lip(t,u),cap_at(t*.8,-2.095+.118*u),v),6,1,face=t*X)
    p=cap_at(0,-2.089)
    block('Rain light carrier',SEAL,(0,p.y-.02,p.z-.032),(.281,.02,.05),.008)
    for j in range(18):
        block('Third lamp',STOP,((j-8.5)*.014,p.y-.031,p.z-.032),(.011,.003,.017),.001)
