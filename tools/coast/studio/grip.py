"""Knuckles, glove gussets, external seams and stitched microsuede."""
from shape import *
from finish import *
from controls import print_layer, WORDMARK, NUMBER77, SIGIL


def rim():
    def centre(a):
        x=.17*cos(a);z=.171*sin(a)
        return V((x,0,z+.035*smooth(-.102,-.171,z)))
    def handle(a,b,r=0):
        c=centre(a)
        h=unit((centre(a+.001)-centre(a-.001)).cross(-Y))
        bump=smooth(.191,.048,abs(c.z-.067))*smooth(.1,.157,abs(c.x))
        bead=.00047*cos(7*b+3*a)*bump
        grip=.0172+.0016*bump+bead+.0047*bump*smooth(-.1,-.85,cos(b))
        return c+h*((grip+r)*cos(b))-Y*((.0167+.0024*bump+r)*sin(b))
    surface('Steering rim',SUEDE,handle,seq(145,0,tau),seq(21,0,tau),
            uv=lambda a,b:(a/tau,b/tau))
    for m,w,a,h in [(HONEY,.057,0,.0009),(MINT,.019,-.092,.00068),(MINT,.019,.092,.00068),
                    (KID,.012,-.477,.00048),(KID,.012,.477,.00048)]:
        def stripe(s,b):
            return handle(pi/2+a+w*s+.0022*sin(b),b,h*(.25+.75*smooth(1,.65,abs(s))))
        surface('Index ribbon',m,stripe,seq(8,-1,1),seq(19,0,tau))
    # Bonded thread through staggered perforations on the inner flange.
    # Use real stitches where the back of the wheel is in clear view.
    for a0,a1,count in [(.535,pi-.535,69),(pi+.393,tau-.393,79)]:
        tube('Seam',PALM,[handle(a,2.393,.00041) for a in seq(count*2,a0,a1)],.00103,5)
        for j in range(count):
            a=mix(a0,a1,j/count)
            b=mix(a0,a1,(j+.839)/count)
            if abs(a-pi/2)<.101:continue
            for angle,t in [(2.56,2.21),(2.21,2.56)]:
                tube('Stitch',THREAD,[handle(a,angle),handle(mix(a,b,.48),2.384,.00113),handle(b,t)],.00051,4)
    for sign in (-1,1):
        a=sign*.133+pi/2
        tube('Marker seam',PALM,[handle(a,b,.00021) for b in seq(16,0,tau)[:-1]],.00062,5,True)


def finger(name,path,width,knuckle):
    n=11
    step=len(path)-1
    def sizes(i):
        u=i/step
        taper=1.-.146*u
        return width*taper*(1.-.86*smooth(.876,1,u))*(1.+.052*cos(6*pi*u))
    p=tube(name,PALM,path,[sizes(i) for i in range(step+1)],n)
    def weights(i):
        return (i/step,knuckle)
    p.uv=[weights(i//n) for i in range(len(p.vertices))]
    cap=circle('Tip',PALM,path[-1],unit(path[-1]-path[-2]),width*.13,10)
    cap.uv=[(1,knuckle)]*10
    for id,side in enumerate((-1,1)):
        # The external seams are beyond the pressure area of each finger.
        # Keep them attached while reaching off the rim or pulling a paddle.
        edges=[]
        for i in range(step+1):
            a=path[max(0,i-1)]
            b=path[min(step,i+1)]
            t=unit(b-a)
            away=unit(t.cross(Z))
            d=unit(.92*side*Z+away*.44)
            if knuckle<.3:d=unit(-Y*.615+X*.321+Z*.417*side)
            edges.append(path[i]+d*(sizes(i)*.964))
        strip=tube('Stitch',PIPING if id else KID,edges,.00095,5)
        strip.uv=[weights(i//5) for i in range(len(strip.vertices))]


def grip(sign):
    # Build one half and reflect the geometry at the end. The printed
    # letters use reversed UVs on the opposite glove to stay readable.
    batch('RightHand' if sign>0 else 'Hands')
    first=len(parts)
    # Profile along wrist-to-palm axis, X across, Y forward, Z up.
    knots=[
       (-.172,.187,-.027,.039,.037),(-.163,.188,-.028,.046,.043),
       (-.159,.188,-.029,.051,.048),(-.153,.188,-.029,.052,.048),(-.139,.187,-.027,.053,.047),
       (-.112,.187,-.022,.047,.044),(-.1,.187,-.019,.043,.042),
       (-.094,.186,-.017,.042,.042),(-.086,.184,-.013,.044,.044),
       (-.076,.182,-.008,.041,.045),(-.059,.179,.001,.039,.049),
       (-.043,.176,.005,.041,.053),(-.028,.171,.005,.039,.054),
       (-.015,.169,.002,.031,.05),(-.011,.166,.003,.015,.03)]
    x,z,w,h=[profile(*[(k[0],k[j]) for k in knots]) for j in range(1,5)]
    def loft(t,a,offset=0):
        # Folds gather just past the elastic, where the wrist flexes.
        r=1.+offset
        r+=.045*(.6*sin(t*417+a*3)+.56*cos(607*t-2*a))*smooth(.036,.004,abs(t+.092))
        r+=.035*sin(5*a+1.3)*smooth(-.109,-.02,t)
        return V((x(t)+w(t)*r*cos(a),t,z(t)+h(t)*r*sin(a)))
    surface('Gauntlet',PALM,loft,seq(46,-.172,-.011),seq(30,0,tau),loop_v=True)
    # Rolled cuff and a dark elastic liner underneath the suit sleeve.
    ellipsoid('Jersey lining',PALM,(.187,-.146,-.027),(.049,.048,.044),n=22,rings=14,shade=.48)
    edge=[loft(-.158,a,.014) for a in seq(37,0,tau)[:-1]]
    tube('Cuff welt',PIPING,edge,.0019,6,True)
    for i in range(4):
        t=-.159-.003*i
        tube('Elastic',PALM,[loft(t,a,.018) for a in seq(26,0,tau)[:-1]],.00155,5,True)
    ellipsoid('Palm support',PALM,(.171,-.021,.001),(.032,.017,.051),19,9)
    def welt(material,lower,width,cut=0):
        def fabric(t,a):
            v=lower+.0028*cos(a+cut)+.0032*sin(2*a)-.0029*cos(3*a-.1)
            return loft(v+t*width,a,.033+.024*sin(pi*t))
        surface('Gauntlet panel',material,fabric,4,seq(31,0,tau),loop_v=True)
    welt(PIPING,-.146,.0083)
    welt(KID,-.133,.0028)
    welt(PIPING,-.100,.013,.52)
    welt(PALM,-.085,.004)
    welt(KID,-.081,.003)
    # Small double chevron runs from the index knuckle down the back
    # of the glove, just above an embroidered Kimi signature.
    for angle,m,breadth in [(1.165,KID,.306),(1.01,PIPING,.113),(-.72,PIPING,.192)]:
        def stripe(t,s):
            return loft(t,angle+.114*sin(71*t)+breadth*s,.034)
        surface('Gusset',m,stripe,seq(15,-.076,-.022),4)
    def mark(u,v):
        return loft(-.076+u*.047, .719-.39*v+.118*u,.047)
    print_layer('Glove',WORDMARK,mark,X,14,6,reverse=sign<0)
    def number(u,v):
        return loft(-.116+.023*u, .57-.338*v,.068)
    print_layer('Cuff patch',NUMBER77,number,X,7,3,reverse=sign<0)

    def cheek(u,v):
        return loft(-.037-.031*v,2.86-1.11*u+.033*v,.054)
    print_layer('Cheek badge',SIGIL,cheek,Z-X,17,9)
    for a in [1.61,2.909]:
        p=[loft(t,a+.12*sin(t*53),.011) for t in seq(19,-.071,-.026)]
        tube('Top stitch',PIPING,p,.00073,5)

    for j in range(4):
        zz=.0392-.0236*j
        ax=sqrt(.17**2-zz**2)
        long=j<2
        p=curve([(ax+.007,-.047,zz+.006),(ax+.029,-.028,zz+.003),(ax+.033,.0,zz),
                 (ax+.022,.023,zz),(ax+.003,.032,zz),
                 (ax-.016,.032 if long else .027,zz-.003),
                 (ax-.027 if long else ax-.023,.024 if long else .012,zz-.004)],3)
        finger('Finger',p,.0123 if j==3 else .0131,1. if long else .5)
    thumb=curve([(.179,-.054,.018),(.154,-.042,.027),(.14,-.023,.038),
                 (.137,-.008,.055),(.146,.009,.065)],4)
    finger('Thumb',thumb,.0177,.25)
    if sign<0:
        originals=parts[first:]
        del parts[first:]
        for part in originals:mirror(part)
    batch('Body')
