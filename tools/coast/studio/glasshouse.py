"""Wraparound screen, flying buttresses, roof scoops and sealed side lights."""
from shape import *
from finish import *
from shell import cap_at


def roof(u,v):
    t=u*u
    nose=.148-.061*t-.086*t**4
    back=-.868+.063*t+.046*t**4
    x=u*(.573-.017*v+.018*sin(pi*v))
    return V((x,mix(back,nose,v),1.37+.034*sin(pi*v)-.032*t-.031*t**4-.014*v))


def screen(u,v,front=True):
    a=abs(u)
    if front:
        base=cap_at(.749*u,.867-.185*a*a-.09*a**7)
        dest=roof(u,1)
        bow=V((.024*u,.039,.031))
    else:
        base=cap_at(.762*u,-1.746+.14*a*a+.186*a**5)
        dest=roof(u,0)
        bow=V((.033*u,-.027,.013))
        # Outboard pillars sweep into the rear deck to feed the intake.
        bow.z+=.053*smooth(.64,1,a)
    base.z-=.009
    return mix(base,dest,v)+bow*sin(pi*v)


def window(t,v):
    a=screen(1,v,False);b=screen(1,v)
    p=mix(a,b,t)
    bow=sin(pi*t)
    q=roof(1,t)
    bottom=mix(screen(1,0,False),screen(1,0),t)
    base=cap_at(bottom.x,bottom.y)
    p.x+=bow*(.018+.011*sin(pi*v))
    p.z+=(q.z-mix(roof(1,0).z,roof(1,1).z,t))*v
    p.z+=(base.z-.016-bottom.z)*(1-v)
    return p


def panes(name,pos,normal,cols,rows,glass,frames=COAT,opening=True):
    for i,(x0,x1) in enumerate(zip(cols,cols[1:])):
        for j,(y0,y1) in enumerate(zip(rows,rows[1:])):
            clear=glass(i,j)
            mat=GLASS if clear else frames(i,j) if callable(frames) else frames
            batch('Glass' if clear else 'Body')
            u=seq(max(3,round(24*(x1-x0))),x0,x1)
            v=seq(max(3,round(17*(y1-y0))),y0,y1)
            # Only the interior of the front windshield has positive UVs.
            # These regular rows also register the flexible wiper blade.
            tex=(lambda t,s:(.5+.5*t,s)) if clear and name=='Windscreen' else None
            surface(name,mat,pos,u,v,face=normal,uv=tex)
    batch('Body')


def side_parts():
    # Fixed quarter light, narrow pillar and a cut-down pull window.
    xs=[0,.125,.344,.386,.936,1]
    zs=[0,.073,.918,1]
    def trim(i,j):
        if i in (0,4):return COAT
        if i==2:return LENS
        return SABLE if j==0 else COAT
    panes('Side light',window,X,xs,zs,lambda i,j:j==1 and i in (1,3),trim)
    for v in [.072,.918]:
        tube('Window gasket',SEAL,[window(t,v) for t in seq(29,.125,.936)],.0075)
    for t in xs[1:-1]:
        tube('Divider bead',SEAL,[window(t,v) for v in seq(15,.073,.918)],.0085)
    tube('Bright belt',TI,[window(t,.036) for t in seq(30,.08,.956)],.0055)
    # Polycarbonate slider, latch and a thin perimeter.
    loop=[window(u,.18) for u in seq(10,.427,.594)]
    loop.extend(window(.594,v) for v in seq(6,.2,.66))
    loop.extend(window(u,.674) for u in seq(10,.594,.427))
    loop.extend(window(.427,v) for v in seq(6,.65,.196))
    tube('Slider',BUCKLE,[p+.003*X for p in loop],.0032,6,True)
    for u in (.439,.579):
        for v in (.215,.631):
            p=window(u,v)
            cylinder('Slider screw',AL,p,p+.005*X,.005,n=8)
    # Three inset rear pillar exit slots, individually trimmed.
    for j in range(3):
        v=.19+j*.115
        a=.017+.014*j
        b=.114
        def lip(t,r):
            p=window(t,r)
            return p+X*(.005+.009*smooth(v,v+.042,r))
        surface('Cooling slot',SEAL,lip,seq(6,a,b),seq(3,v,v+.069),face=X)
        tube('Cowl',CARBON,[lip(t,v+.063) for t in seq(7,a,b)],.007,6)

    tube('Gutter',SABLE,[roof(.978,v)+Z*.001 for v in seq(22)],.005)


def ears():
    def scoop(t,v):
        # A swept, rounded edge. Keep both apertures functional from ahead.
        y=.035-.415*v-.04*t*t
        x=.312+t*(.141-.027*v)+.035*v
        q=roof(x/.577,clamp((y+.865)/.985))
        q.y=y;q.x=x;q.z-=.012
        q.z+=(.148+.032*t)*max(0,cos(t*pi*.5))**.8*(1-smooth(.045,.94,v))
        return q
    surface('Ram inlet',SABLE,scoop,seq(28,-1,1),seq(16),face=Z)
    def face(t,v):
        top=scoop(t,0)
        base=top+V((0,-.008,1.365-top.z))
        return mix(base,top,v)
    surface('Intake',GRILLE,face,seq(27,-.86,.86),5,face=Y,shade=.49)
    surface('Intake blade',EAR,lambda t,v:face(t,v)+Y*.0045,seq(20,-.57,.667),seq(3,.12,.44),face=Y)
    tube('Intake piping',MINT,[scoop(t,0) for t in seq(28,-.973,.973)],.011,10)
    surface('Inlet stripe',MINT,lambda t,v:scoop(t,v)+Z*.002,seq(6,.59,.72),seq(12,.01,.82),face=Z)


def glasshouse():
    batch('Body')
    surface('Roof',COAT,roof,seq(40,-1,1),seq(25),face=Z)
    for front in (True,False):
        def glass(u,v):return screen(u,v,front)
        edge=.931 if front else .766
        base=.045 if front else .09
        top=.953 if front else .914
        def frames(i,j):
            if i!=1:return COAT
            return LENS
        panes('Windscreen' if front else 'Backlight',glass, Y+Z if front else Z-Y,
              [-1,-edge,edge,1],[0,base,top,1],lambda i,j:i==1 and j==1,frames)
        for u in [-edge,edge]:
            tube('Screen seal',SEAL,[glass(u,v) for v in seq(21,base,top)],.0095)
        for v in [base,top]:
            tube('Screen seal',SEAL,[glass(u,v) for u in seq(37,-edge,edge)],.0085)
    twins(side_parts)
    twins(ears)
    # Centre whip and coupler on the rear roof.
    mount=roof(0,.19)
    cylinder('Comms base',CARBON,mount-Z*.004,mount+Z*.038,.036,20,.004)
    cylinder('Gland',AL,mount+Z*.034,mount+Z*.062,.014,12,.003)
    tube('Antenna',BLACK,[mount+Z*.05,mount+Z*.157-Y*.017,mount+Z*.291-Y*.072],
         [.006,.004,.0028],8)



def liner():
    # Passenger compartment has its own dark surfaces inside the sheet.
    sheet=[p for p in parts if p.name.split(' opposite')[0] in
           ('Roof','Windscreen','Backlight','Side light') and p.group!='Glass']
    batch('Cabin')
    for p in sheet:
        patch('Headliner',PAD,[v-n*.013 for v,n in zip(p.vertices,p.normals)],
              [tuple(reversed(f)) for f in p.faces],[-n for n in p.normals],shade=.44)
    for y0,front in [(.425,True),(-1.19,False)]:
        def tray(u,v):
            a=screen(u,.033,front)
            b=V((u*.71,y0,.855 if front else .945))
            return mix(a,b,v)
        surface('Dash pad' if front else 'Parcel shelf',PAD,tray,seq(28,-1,1),seq(5),face=Z,shade=.46)
    def rail(t,v):
        a=window(t,.038)
        return mix(a,V((.624,a.y,a.z-.039)),v)
    twins(surface,'Door card',BLACK,rail,seq(20),4,face=Z,shade=.53)
    batch('Body')
