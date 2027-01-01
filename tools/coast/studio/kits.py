"""Interchangeable parts for Kimi's one-make invitational.

Rival cars share the same running gear, safety cage, body and collision
volume. The wheels and attachments preserve the same clearances. The
four aerodynamic packages represent visually distinct homologated
fixtures with one equivalent force and balance in the simulation.
"""
from shape import *
from finish import *
from shell import cap_at
from dataclasses import replace
from wheel import radial
from graphics import print_on, MARK
from rear import wing_surface
from export import bake

# Widths are half-spans. All hardware stays inside the width of the arches.
SPAN=(.913,.831,.895,.928)


def wing(style,t,u):
    if style==0:return wing_surface(t,u)
    a=abs(t)
    if style==1:
        # Low satin glass-fibre arch with two blended feet.
        y=-2.136+.197*a**3+(.363-.061*a)*u
        z=1.088-.052*u-.017*sin(pi*u)-.011*a-.035*a**5
    elif style==2:
        # Kiki's upturned tips, like the outer petals on the family crest.
        y=-2.142+.117*a*a+(.315-.075*a*a)*u
        z=1.198-.066*u-.021*sin(pi*u)+.034*a*a+.121*a**8
    else:
        # High hung foil, straight central span and swept tips.
        y=-2.179+.057*a**3+(.312+.044*a)*u
        z=1.326-.061*u-.024*sin(pi*u)+.016*a**3
    return V((t*SPAN[style],y,z))


def socket(p,sign=1):
    cylinder('Button',TI,p,p+sign*.011*X,.009,8)
    cylinder('Keeper',SEAL,p+sign*.011*X,p+sign*.012*X,.0047,6)


def slab(key,mat,x,points,width):
    blade(key,mat,[(x,y,z) for y,z in points],X,width)


def foot(x,y0,y1,far):
    a=cap_at(x,y0);b=cap_at(x,y1)
    if not far:
        tube('Foot',CARBON,[a,b],.031,8)
        for p in (a,b):
            cylinder('Anchor',TI,p+Z*.022,p+Z*.037,.014,8)
    return a,b


def ducktail(far):
    # Form an arch with the outer uprights. On this one the two ends of
    # the blade itself roll down into the feet.
    def form(t,u):
        p=wing(1,1,t)
        toe=cap_at(.736+.028*t,-2.052+.303*t)
        q=mix(p,toe-.012*Z,u)
        q.x+=.047*sin(pi*u)
        return q
    def outer(t,u):return form(t,u)
    def inner(t,u):return form(t,u)-X*(.029+.033*u)
    us=2 if far else 9
    ts=4 if far else 13
    surface('Flying arch',AERO,outer,ts,us,face=X)
    surface('Flying return',CARBON,inner,ts,us,face=-X)
    for t in (0,1):
        surface('Arch rim',AERO,lambda u,v:mix(inner(t,u),outer(t,u),v),us,1,face=Y*(2*t-1))
    if far:return
    foot(.748,-2.049,-1.74,False)
    p=outer(.792,.479)-X*.001
    cylinder('End bolt',TI,p,p+X*.009,.007,7)
    for i in (.163,.728):
        tube('Seam',MINT,[outer(t,i)+X*.001 for t in seq(11)],.006,6)
    # The arch turns the cheek into a curved badge.
    print_on('Arch sign',MARK,lambda u,v:outer(.62-.407*u,.244+.381*v)+.0035*X,8,4,X)


def traditional(style,far):
    x=.543 if not style else .448
    a,b=foot(x,-1.962,-1.748,far)
    h=wing(style,x/SPAN[style],.3).z
    edge=[(a.y,a.z-.014),(-1.948,1.062),(-2.061,h-.021),(-1.918,h-.036),
          (-1.813,1.052),(b.y,b.z-.011)]
    slab('Slanted leg',CARBON,x,edge,.026)
    if far:return
    lip=[(x,y,z) for y,z in edge]
    tube('Leg trim',SABLE,lip[:3],.015,n=7)
    tube('Leg return',SABLE,lip[3:],.014,n=7)
    for y,z in [(-2.005,h-.065),(-1.941,h-.076)]:
        socket(V((x+.012,y,z)))

    # The two small fins follow the curling tips, tucked under the
    # pressure surface on a pair of hidden clips.
    v=SPAN[style]-.067
    fins=[]
    for t,h in ((.045,.024),(.069,.154),(.217,.104),(.802,.121),(.921,.056),(.871,.025)):
        edge=wing(style,v/SPAN[style],t)
        fins.append((edge.y,edge.z-h))
    slab('Petal',CARBON,v,fins,.016)
    tube('Guide',MINT,[(v+.009,y,z) for y,z in fins[1:5]],.0062,n=6)


def hung(far):
    # Fasteners sit on top of the wing. The cutout
    # clears the leading edge, leaving the underside uninterrupted.
    x=.547
    a,b=foot(x,-1.924,-1.707,far)
    # Inside edge returns along the leading radius then to the rear foot.
    profile=[(b.y,b.z-.01),(-1.698,1.092),(-1.706,1.246),(-1.736,1.319),
             (-1.806,1.354),(-1.982,1.372),(-2.043,1.345),(-2.069,1.294),
             (-1.981,1.281),(-1.949,1.305),(-1.831,1.315),(-1.784,1.278),
             (-1.782,1.221),(-1.839,1.076),(a.y,a.z-.01)]
    if far:profile=[profile[k] for k in (0,2,4,5,7,8,10,11,13,14)]
    slab('Hanger',CARBON,x,profile,.028)
    if not far:
        tube('Swan neck',AERO,[(x,y,z) for y,z in profile[:8]],.0157,8)
        for v in (.318,.542):
            p=wing(3,x/SPAN[3],v)
            pin=p+Z*.021
            block('Pad',CARBON,p+Z*.006,(.048,.098,.018),.005)
            cylinder('Lock',AL,p+Z*.011,pin,.009,9)
        for y,z in [(-1.756,1.304),(-1.919,1.34),(-1.782,1.104)]:
            socket(V((x+.014,y,z)))
    # Tall rear plates with a single return and a notch on the trailing
    # edge. They carry a sweeping cream cut of Kimi's nose stripe.
    x=SPAN[3]+.006
    edge=[(-2.185,1.412),(-1.967,1.412),(-1.677,1.319),(-1.65,1.241),
          (-1.777,1.161),(-2.121,1.07),(-2.154,1.174),(-2.131,1.201),(-2.173,1.233)]
    slab('Tall plate',AERO,x,edge,.016)
    if not far:
        tube('Leading return',MINT,[(x+.007,y,z) for y,z in edge[:4]],.007,n=7)
        tube('Lower return',CARBON,[(x,y,z) for y,z in edge[4:6]],.013,n=7)
        for y,z in [(-1.794,1.263),(-2.093,1.321),(-2.013,1.315)]:
            socket(V((x,y,z)))
        print_on('Blade sign',MARK,lambda u,v:(x+.0098,-1.862-.239*u,1.306-.133*v),6,3,X)


def aero(style,far=False):
    batch(('Far' if far else 'Wing')+str(style))
    ts=seq(12 if far else 30,-1,1)
    us=seq(3) if far else [0,.071,.162,.31,.5,.65,.822,.955,1.]
    def top(t,u):return wing(style,t,u)
    def bottom(t,u):return top(t,u)-Z*(.017+.019*sin(pi*u)**.77)
    surface('Wing skin',PLANE,top,ts,us,face=Z,uv=lambda t,u:((1+t)*.5,u))
    surface('Undersurface',CARBON,bottom,ts,us,face=-Z)
    rise=[.022,.032,.027,.019][style]
    for u in (0,1):
        def edge(t,v):
            return mix(bottom(t,u),top(t,u)+(rise*(1-u))*Z,v)
        face=Y if u else -Y
        surface('Trailing edge',MINT if not u else CARBON,edge,ts,1,face=face)
        if not u:
            # The lip projects above the pressure surface and is seen
            # from both directions, particularly in the player's mirror.
            def front(t,v):return top(t,0)+Z*(rise*v)+Y*.003
            surface('Gurney return',CARBON,front,ts,1,face=Y)
        if not far:
            tube('Trim ferrule',AERO if not u else CARBON,[edge(t,1) for t in ts],.006,6)
    def close(t,u):return mix(bottom(1,t),top(1,t),u)
    twins(surface,'Blade cap',AERO,close,us,1,face=X)
    if not far:
        surface('Braid',MINT,lambda t,u:top(t,.05+.058*u)+.0018*Z,ts,1,face=Z)
    if style==1:twins(ducktail,far)
    elif style==3:twins(hung,far)
    else:
        twins(traditional,style,far)
        if style==0:
            twins(slab,'Tip',AERO,.919,[(-2.112,1.052),(-2.13,1.20),(-2.048,1.28),
                  (-1.824,1.221),(-1.724,1.091),(-1.875,1.116)],.018)


def forged(style):
    batch('Spoke'+str(style))
    count=[6,12,5,8][style]
    # A dished rally fin, five broad fluted petals, and paired black
    # spokes that split close to the hub. The rim barrel is common.
    for i in range(count):
        a=tau*i/count
        if style==1:
            guides=[(.054,.0,.103,.012),(.102,.041,.093,.019),(.167,.106,.10,.029),
                    (.196,.147,.114,.036),(.217,.151,.104,.043)]
        elif style==2:
            guides=[(.057,0,.091,.024),(.101,.003,.107,.024),(.144,.016,.11,.029),
                    (.171,.026,.118,.023),(.189,.032,.119,.019),(.217,.057,.106,.04)]
        else:
            guides=[(.057,0,.094,.016),(.086,.032,.091,.012),(.177,.071,.106,.008),(.219,.119,.103,.014)]
        cross=[(-1,-.021),(-1,-.003),(-.79,0),(.74,.001),(1,-.003),(1,-.021),(-1,-.021)]
        def spoke(j,t):
            r,delta,d,width=guides[j]
            x,h=cross[t]
            return radial(r,a+delta+x*width/r,d+h)
        surface('Arm',RIM,spoke,list(range(len(guides))),list(range(len(cross))),loop_v=True,face=X)
        if style==1:
            surface('Light cut',AL,lambda u,v:radial(.172+.025*u,a+.127+v*.098+.035*u,.104+.013*u),2,1,face=X)
        elif style==2:
            def recess(t,u):
                r,delta,d,w=guides[t]
                return radial(r,a+delta+(u-.5)*w/r,d+.0017)
            surface('Flute',TI,recess,[1,2,3,4],1,face=X)
        else:
            guides=[(.063,0,.091,.013),(.134,-.148,.103,.008),(.211,-.169,.113,.011),(.218,-.19,.107,.013)]
            surface('Split',RIM,spoke,list(range(len(guides))),list(range(len(cross))),loop_v=True,face=X)


# Pick up the original detailed Kimi wing and forged wheel for Oscar.
# Ducktail and lamps are shared by all cars.
ACCESSORY={'Rear foil','Wing underside','Wing bead','Gurney','Gurney return','Racing stripe','Wing tip',
           'Endplate pinstripe','Wing nut','Reinforcement','Spoiler riser','Bracket return',
           'Blade socket','Anchor'}


def assembly(panels,ambient,far,rays):
    result=[]
    for p in panels:
        name=p.name.replace(' opposite','')
        if name in ACCESSORY or (name in ('Hex','Mount') and p.vertices[0].z>1.05 and p.vertices[0].y<-1.71):
            if far:continue
            p.group='Wing0'
        if not far and name=='Forged spoke':p.group='Spoke0'
        result.append(p)
    if not far:
        # Bake the common boot panel clear of the original 77 supports.
        # The shader adds local contact occlusion for each kit's feet.
        shell=[p for p in result if p.group=='Body']
        deck=[p for p in shell if p.name=='Compound bonnet' and p.vertices[0].y<0]
        ambient.update(bake(shell,rays,deck))
        # Only one copy of each attachment is packed. Assemble sets
        # once at load time, including the silhouettes used at a distance.
        def add(fn,*args):
            base=len(parts)
            fn(*args)
            sub=parts[base:]
            del parts[base:]
            result.extend(sub)
            if fn is forged or not args[-1]:
                ambient.update(bake(sub,min(rays,112)))
        for variant in range(4):
            add(aero,variant,True)
            if variant:
                add(aero,variant,False)
                add(forged,variant)
        batch('Body')
    return result
