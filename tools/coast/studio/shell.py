"""Sculpted panels of the No. 77. Surface stations in metres."""
from shape import *
from finish import *

FRONT=1.204
REAR=-1.371
AXLES=(FRONT,REAR)
NOSE=2.043
TAIL_END=-2.101
WIDTH=.945

# Waist, centre of the bonnet/deck, fender crest and the radius rolling
# over the shoulder. Extra material behind the B pillar forms the haunch.
waist=profile((TAIL_END,.823,.44),(-2,.879),(-1.75,.916),(-1.42,.944),(-1.21,.938),
    (-.91,.903),(-.59,.865),(-.14,.848),(.43,.853),(.8,.903),(1.173,.945),
    (1.465,.932),(1.79,.884),(1.97,.832),(NOSE,.772,-1.18))
deck=profile((TAIL_END,.938,-.22),(-1.98,.929),(-1.61,.961),(-1.30,.976),
    (-.7,.946),(-.3,.921),(.39,.879),(.748,.866),(1.05,.82),(1.56,.741),
    (1.909,.669),(NOSE,.628,-.48))
crest=profile((TAIL_END,.922,.13),(-1.96,.937),(-1.48,.984),(-1.255,.99),(-.98,.973),
    (-.585,.925),(-.14,.905),(.355,.893),(.684,.892),(1.036,.91),(1.21,.914),
    (1.5,.879),(1.795,.79),(NOSE,.668,-.73))
bead=profile((TAIL_END,.052),(-1.43,.103),(-.8,.084),(-.04,.069),(.77,.063),
    (1.22,.097),(1.69,.071),(NOSE,.055))
sill=profile((TAIL_END,.315),(-1.99,.295),(-1.82,.222),(-.72,.19),(.574,.188),
    (.765,.192),(1.78,.206),(1.94,.195),(NOSE,.186))


def belt(y):
    return crest(y)-bead(y)


def longitudinal(x,y):
    u=abs(x)/.925
    return y + (.116*smooth(-1.60,-2.11,y)-.206*smooth(1.64,2.073,y))*(.50*u**2+.50*u**6)


def width(y,z):
    # The door cuts back at the sill. The wheel-arch faces stay proud
    # below the fender shoulder and flatten towards their lower returns.
    t=clamp((belt(y)-z)/max(.02,belt(y)-sill(y)))
    pinch=smooth(-1.13,-.61,y)*smooth(1.06,.44,y)
    waistline=.033*smooth(0,.227,t)
    rolloff=.028*smooth(.02,.86,t)+(.038+pinch*.061)*smooth(.55,.99,t)
    return waist(y)-waistline*pinch-rolloff+.013*pinch*smooth(.73,1,t)


def wheel_cut(y):
    q=min(abs(y-axle) for axle in AXLES)
    if q<=.426:
        return .322+.441*sqrt(max(0,1-(q/.426)**2))
    return mix(.322,sill(y),smooth(.426,.438,q))


def side(y,z,pad=0):
    x=width(y,z)
    return V((x+pad,longitudinal(x,y),z))


def normal_side(y,z):
    a=side(y+.0004,z)-side(y-.0004,z)
    b=side(y,z+.0004)-side(y,z-.0004)
    return a.cross(b).normalized()


def cap(y,t):
    # t spans the deck from centre to the shoulder. Two sculpted channels
    # catch the sky along the outer edge of the bonnet.
    a=abs(t)
    x=(waist(y)-bead(y))*t
    l=smooth(.41,1.11,y)*smooth(2.063,1.936,y)
    dip=.022*l*smooth(.32,.53,a)*smooth(.804,.607,a)
    rib=.019*l*smooth(.61,.83,a)*smooth(.994,.83,a)
    c=mix(deck(y),crest(y),smooth(.02 if y<0 else .18,.99,a))
    z=c-dip+rib-.003*sin(pi*t)**2
    return V((x,longitudinal(x,y),z))


def edge(y,t):
    r=bead(y)
    angle=t*pi*.5
    x=waist(y)-r+r*sin(angle)
    return V((x,longitudinal(x,y),belt(y)+r*cos(angle)))


def cap_at(x,y):
    span=waist(y)-bead(y)
    if abs(x)<=span:return cap(y,x/span)
    a=clamp((abs(x)-span)/bead(y))
    return V((x,longitudinal(x,y),belt(y)+bead(y)*sqrt(max(0,1-a*a))))


def shell():
    batch('Body')
    ys=seq(96,TAIL_END,NOSE)
    ys.extend([-1.415,.615,TAIL_END+.009,TAIL_END+.026,NOSE-.023,NOSE-.007])
    for axle in AXLES:
        for r in [-1,1]:
            ys.extend(axle+r*t for t in [.44,.436,.431,.426,.4254,.421,.409,.398])
    ys=sorted(set(y for y in ys if TAIL_END<=y<=NOSE))
    def sheet(y,v):return side(y,mix(wheel_cut(y),belt(y),v))
    def sheet_normal(y,v):return normal_side(y,mix(wheel_cut(y),belt(y),v))
    twins(surface,'Door and fender',COAT,sheet,ys,[0,.05,.105,.165,.242,.342,.48,.665,.77,.855,.93,.98,1],
          face=X,norm=sheet_normal)
    half=seq(24)
    def cap_normal(t,y):
        return (cap(y,t+.0001)-cap(y,t-.0001)).cross(cap(y+.0001,t)-cap(y-.0001,t)).normalized()
    entire=[-t for t in reversed(half[1:])]+half
    for row in [[y for y in ys if y<=-1.415],[y for y in ys if y>=.615]]:
        surface('Compound bonnet',COAT,lambda t,y:cap(y,t),entire,row,face=Z,norm=cap_normal)
    twins(surface,'Waist rail',COAT,lambda t,y:cap(y,t),half[20:],
          [y for y in ys if -1.415<=y<=.615],face=Z,norm=cap_normal)
    def rolled(y,t):
        if t==0:return cap_normal(1,y)
        if t==1:return normal_side(y,belt(y))
        return (edge(y,t+.0001)-edge(y,t-.0001)).cross(edge(y+.0001,t)-edge(y-.0001,t)).normalized()
    twins(surface,'Shoulder',COAT,edge,ys,8,face=(1,0,1),norm=rolled)

    for end,sgn in [(TAIL_END,-1),(NOSE,1)]:
        surface('Lower fascia',COAT,
            lambda t,z: end_point(end, t*width(end,z),z),
            seq(44,-1,1),seq(14,sill(end),belt(end)),face=Y*sgn)
        ts=half+[1+u for u in seq(9)[1:]]
        def closing(t,v):
            a=abs(t)
            p=cap(end,a) if a<=1 else edge(end,a-1)
            p.x*=(-1 if t<0 else 1)
            p.z=mix(belt(end),p.z,v)
            return p
        surface('Fascia crown',COAT,closing,[-t for t in reversed(ts[1:])]+ts,3,face=Y*sgn)

    # Dark shell behind the wheel and a flat armoured floor.
    block('Floor',CARBON,(0,-.03,.239),(1.46,3.91,.096),.038)
    block('Footwell',BLACK,(0,-.02,.341),(1.20,3.85,.129),.043)
    for y in (1.26,-1.43):
        height=.278 if y>0 else .486
        block('Firewall',BLACK,(0,y,.478),(1.18,.85,height),.049)
    for front,y in enumerate(AXLES):
        twins(arch,y,front==0)
    twins(sills)


def end_point(y,x,z,depth=0):
    return V((x,longitudinal(x,y)+(depth if y>0 else -depth),z))


def arch(y,is_front):
    angles=seq(41,-.001,pi+.001)
    steps=[-.32,-.19,-.078,*angles,pi+.078,pi+.19,pi+.32]
    def ring(a,r):
        if a<0:
            return y+.426+r-.012*a,.322+a*.352
        if a>pi:
            return y-.426-r-.012*(a-pi),.322-(a-pi)*.352
        return y+cos(a)*(.426+r),.322+sin(a)*(.441+r)
    def rim(a,r,pad):
        st,z=ring(a,r)
        return side(st,z,pad)
    shape=[(-.006,-.028),(-.006,.003),(-.003,.011),(.003,.016),(.019,.016),(.029,.006),(.033,.001)]
    surface('Rolled arch lip',COAT,lambda a,i:rim(a,*shape[i]),steps,list(range(len(shape))),face=X)
    surface('Rubber welt',SEAL,lambda a,t:rim(a,.034+t*.003,.0023),steps,1,face=X)
    def inner(a,t):
        p= rim(a,-.007,-.009)
        p.x=mix(p.x,.548,t)
        return p
    surface('Wheelhouse liner',PAD,inner,steps,3,face=-Z,shade=.37)
    cylinder('Wheel tub',SEAL,(.56,y,.41),(.575,y,.41),.36,n=36,shade=.27)
    for a in [pi*.055,pi*.29,pi*.605,pi*.91]:
        p=rim(a,.014,.016)
        cylinder('Arch bolt',TI,p,p+.002*X,.0049,n=7)
    # Flexible protection follows the back of each opening.
    pad=y-.443
    # The flap flexes back below the curved clamp. Keep the tread and
    # shoulder visible past the inside and outside corners.
    bottom=.127 if is_front else .148
    steps=[(.706,.334),(.89,.334),(.899,.29),(.883,bottom+.028),
           (.874,bottom+.012),(.859,bottom+.005),(.739,bottom),
           (.726,bottom+.005),(.718,bottom+.019),(.706,.251)]
    blade('Gravel flap',TIRE,[(x,pad+(z-.334)*.223,z) for x,z in steps],Y,.012)
    block('Flap clamp',TI,(.809,pad-.018,.303),(.181,.012,.018),.003)
    for x in (.735,.78,.836,.881):
        cylinder('Rivet',AL,(x,pad-.031,.303),(x,pad-.023,.303),.0045,n=6)
    for x in (.753,.77,.787,.804,.821,.838):
        tube('Flap rib',PAD,[(x,pad+(z-.334)*.223-.006,z) for z in (bottom+.023,.281)],.0028,5)


def sills():
    stations=seq(20,REAR+.44,FRONT-.44)
    shape=[(.21,-.035),(.235,.005),(.207,.032),(.176,.048),(.157,.042),(.155,-.05)]
    def skirt(y,i):
        z,w=shape[i]
        return side(y,z,w)
    surface('Sill aero',CARBON,skirt,stations,list(range(len(shape))),face=X)
    surface('Blade accent',MINT,lambda y,t:side(y,.158+.009*t,.0475),stations,1,face=X)
    for y in stations[::5]:
        p=side(y,.199,.034)
        cylinder('Rocker pin',AL,p,p+.002*X,.0043,n=7)
